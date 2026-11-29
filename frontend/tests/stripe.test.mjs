import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { changeFromEvent, intentParams, isLiveKey, sessionParams, verifySignature } from "../../supabase/functions/_shared/stripe.ts";

const base = { submissionId: "s1", paymentId: "p1", receiptNo: "SN-261129-AAAAA", productName: "SONARIA", customerEmail: "a@example.com", successUrl: "https://x/ok", cancelUrl: "https://x/ng", nowSeconds: 1_800_000_000 };

test("決済リンク: 円は最小単位＝円、ドルはセント。案件・請求の ID をメタデータに入れる", () => {
  const jp = sessionParams({ ...base, amount: 5000, currency: "JPY" });
  assert.equal(jp.get("line_items[0][price_data][currency]"), "jpy");
  assert.equal(jp.get("line_items[0][price_data][unit_amount]"), "5000");
  assert.equal(jp.get("metadata[payment_id]"), "p1");
  assert.equal(jp.get("payment_intent_data[metadata][submission_id]"), "s1");
  assert.equal(jp.get("expires_at"), String(1_800_000_000 + 23 * 3600));
  const us = sessionParams({ ...base, amount: 7500, currency: "USD" });
  assert.equal(us.get("line_items[0][price_data][currency]"), "usd");
  assert.equal(us.get("line_items[0][price_data][unit_amount]"), "7500");
  assert.throws(() => sessionParams({ ...base, amount: 0, currency: "JPY" }));
});

test("本番の鍵を見分ける", () => {
  assert.equal(isLiveKey("sk_live_abc"), true);
  assert.equal(isLiveKey("rk_live_abc"), true);
  assert.equal(isLiveKey("sk_test_abc"), false);
});

test("Webhook の署名: 正しい署名だけを受け付け、5 分より古い通知は拒否", async () => {
  const body = '{"id":"evt_1"}';
  const t = 1_800_000_000;
  const sig = createHmac("sha256", "whsec_x").update(`${t}.${body}`).digest("hex");
  assert.equal(await verifySignature(`t=${t},v1=${sig}`, body, "whsec_x", t + 10), true);
  assert.equal(await verifySignature(`t=${t},v1=${sig}`, body + " ", "whsec_x", t + 10), false);
  assert.equal(await verifySignature(`t=${t},v1=${sig}`, body, "whsec_y", t + 10), false);
  assert.equal(await verifySignature(`t=${t},v1=${sig}`, body, "whsec_x", t + 400), false);
  assert.equal(await verifySignature(null, body, "whsec_x", t), false);
});

test("通知の読み取り: 支払い完了・未払い・返金・チャージバック", () => {
  const paid = changeFromEvent({ type: "checkout.session.completed", data: { object: { id: "cs_1", amount_total: 5000, currency: "jpy", payment_status: "paid", payment_intent: "pi_1", metadata: { payment_id: "p1" } } } });
  assert.deepEqual(paid, { kind: "paid", session: "cs_1", intent: "pi_1", amount: 5000, currency: "JPY", paymentId: "p1" });
  assert.equal(changeFromEvent({ type: "checkout.session.completed", data: { object: { id: "cs_1", amount_total: 5000, currency: "jpy", payment_status: "unpaid" } } }), null);
  assert.deepEqual(changeFromEvent({ type: "charge.refunded", data: { object: { payment_intent: "pi_1", amount: 5000, amount_refunded: 2000 } } }), { kind: "refund", intent: "pi_1", refunded: 2000, amount: 5000 });
  assert.equal(changeFromEvent({ type: "charge.dispute.closed", data: { object: { payment_intent: "pi_1", status: "won" } } }).status, "won");
  assert.equal(changeFromEvent({ type: "customer.created", data: { object: {} } }), null);
});

test("フォーム内のカード入力: PaymentIntent の通知を入金・取り消しに変換する", () => {
  const ok = changeFromEvent({ type: "payment_intent.succeeded", data: { object: { id: "pi_123", amount: 5000, amount_received: 5000, currency: "jpy", metadata: { payment_id: "p1" } } } });
  assert.deepEqual(ok, { kind: "paid", session: null, intent: "pi_123", amount: 5000, currency: "JPY", paymentId: "p1" });
  const cancel = changeFromEvent({ type: "payment_intent.canceled", data: { object: { id: "pi_9", metadata: {} } } });
  assert.deepEqual(cancel, { kind: "failed", session: null, intent: "pi_9", paymentId: null });
  assert.equal(changeFromEvent({ type: "payment_intent.succeeded", data: { object: { id: "x", amount: 1, currency: "jpy" } } }), null);
  assert.equal(changeFromEvent({ type: "payment_intent.succeeded", data: { object: { id: "pi_1", amount: 1, currency: "eur" } } }), null);
});

test("PaymentIntent のパラメーター: カードのみ・金額は最小単位・控えのメール", () => {
  const p = intentParams({ submissionId: "s1", paymentId: "p1", receiptNo: "SN-261129-ABCDE", amount: 5000, currency: "JPY", description: "SONARIA 運指・運弓付け (SN-261129-ABCDE)", receiptEmail: "a@example.com" });
  assert.equal(p.get("amount"), "5000");
  assert.equal(p.get("currency"), "jpy");
  assert.equal(p.get("allowed_payment_method_types[0]"), "card");
  assert.equal(p.has("payment_method_types[0]"), false);
  assert.equal(p.get("receipt_email"), "a@example.com");
  assert.equal(p.get("metadata[payment_id]"), "p1");
  assert.equal(p.has("automatic_payment_methods[enabled]"), false);
  assert.throws(() => intentParams({ submissionId: "s", paymentId: "p", receiptNo: "r", amount: 10, currency: "JPY", description: "", receiptEmail: null }));
});

test("Checkout も payment_method_types を使わない（API の版 endive で廃止）・画面と API の版がそろっている", async () => {
  const { STRIPE_API_VERSION, STRIPE_JS_URL } = await import("../../supabase/functions/_shared/stripe.ts");
  const p = sessionParams({ submissionId: "s", paymentId: "p", receiptNo: "r", amount: 5000, currency: "JPY", productName: "x", customerEmail: null, successUrl: "https://e/s", cancelUrl: "https://e/c", nowSeconds: 1 });
  assert.equal(p.get("allowed_payment_method_types[0]"), "card");
  assert.equal(p.has("payment_method_types[0]"), false);
  assert.equal(p.get("managed_payments[enabled]"), "false");
  assert.match(STRIPE_API_VERSION, /\.endive$/);
  assert.equal(STRIPE_JS_URL, "https://js.stripe.com/endive/stripe.js");
  const { readFileSync } = await import("node:fs");
  assert.ok(readFileSync(new URL("../src/lib/orders/stripeClient.ts", import.meta.url), "utf8").includes(STRIPE_JS_URL), "画面の Stripe.js の版がサーバーと違う");
});
