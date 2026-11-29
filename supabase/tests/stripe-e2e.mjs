// Stripe のテスト環境に実際につないで、お客さんのカード払いの流れを通しで確かめる（CI 専用）
// - 本物の Stripe（テストモード）で PaymentIntent を作り、テスト用のカード（pm_card_visa など）で確定する。お金は動かない
// - Webhook は Stripe から CI に届かないので、同じ形の通知を署名つきで送って反映を確かめる
// - 決済の設定チェック（管理画面と同じもの）の結果を表示する。運営者の Stripe の設定の不足は CI の注意として出す
// 必要な環境変数: API_URL, DB_URL, ANON_KEY, SERVICE_ROLE_KEY, ORIGIN, STRIPE_KEY（sk_test_…）
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";

const { API_URL, DB_URL, ANON_KEY, SERVICE_ROLE_KEY, ORIGIN, STRIPE_KEY } = process.env;
for (const [k, v] of Object.entries({ API_URL, DB_URL, ANON_KEY, SERVICE_ROLE_KEY, ORIGIN, STRIPE_KEY })) if (!v) throw new Error(`${k} is not set`);
if (!/^(sk|rk)_test_/.test(STRIPE_KEY)) throw new Error("test key only");

const psql = (q) => execFileSync("psql", [DB_URL, "-tAc", q], { encoding: "utf8" }).trim().split("\n")[0].trim();
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`OK   ${name}`);
  } catch (e) {
    failed++;
    console.log(`NG   ${name}\n     ${e instanceof Error ? e.message : e}`);
  }
}
const post = (body, { key = crypto.randomUUID(), ip }) =>
  fetch(`${API_URL}/functions/v1/submit`, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, "Idempotency-Key": key, Origin: ORIGIN, "X-Forwarded-For": ip }, body: JSON.stringify(body) });
const bowing = { service: "bowing", locale: "ja", pageLocale: "ja", billingRegion: "jp", paymentMethod: "card", estimateTotal: 5000,
  bowing: { type: "bowing", pages: 5, score: "e2e", delivery: "threePlus" }, customer: { name: "E2E Test", email: "e2e@example.com", remarks: "" } };
const stripeApi = async (path, params, method = "POST") => {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2026-09-30.endive" }, body: method === "GET" ? undefined : new URLSearchParams(params).toString() });
  return { status: r.status, data: await r.json() };
};
// 本物の通知（Stripe が作った Event）をそのまま Webhook に送る。通知の形が変わっても気づける
const webhookEvent = (event) => {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", "whsec_ci_test_secret").update(`${t}.${body}`).digest("hex");
  return fetch(`${API_URL}/functions/v1/stripe-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
};
async function findEvent(type, match) {
  for (let i = 0; i < 15; i++) {
    const r = await stripeApi(`events?type=${type}&limit=20`, null, "GET");
    const e = (r.data.data ?? []).find((x) => match(x.data.object));
    if (e) return e;
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error(`Stripe の通知が見つからない: ${type}`);
}
const webhook = (type, object) => {
  const body = JSON.stringify({ id: `evt_e2e_${crypto.randomUUID().replace(/-/g, "")}`, type, data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", "whsec_ci_test_secret").update(`${t}.${body}`).digest("hex");
  return fetch(`${API_URL}/functions/v1/stripe-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
};

// 管理人（結合テストで作った人がいれば使う）
async function adminToken() {
  const email = "e2e-admin@example.com";
  const password = "e2e-admin-pass-123456";
  const c = await fetch(`${API_URL}/auth/v1/admin/users`, { method: "POST", headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ email, password, email_confirm: true }) });
  const cj = await c.json();
  if (c.ok) psql(`insert into public.admins (user_id) values ('${cj.id}') on conflict do nothing`);
  const r = await fetch(`${API_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (await r.json()).access_token;
}
const token = await adminToken();
const adminFn = (body) => fetch(`${API_URL}/functions/v1/admin-checkout`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });

await check("決済の設定チェック: 鍵・アカウント・試しの決済・試しの決済画面が通る（Webhook の登録は注意として表示）", async () => {
  const r = await adminFn({ action: "health" });
  assert.equal(r.status, 200);
  const j = await r.json();
  for (const i of j.items) {
    console.log(`     ${i.status === "ok" ? "✓" : i.status === "warn" ? "!" : "✗"} ${i.id}${i.detail ? `: ${i.detail}` : ""}`);
    // 運営者の Stripe 側の設定（表示名・Webhook）は CI を止めず、注意として出す
    if (i.status !== "ok" && ["account", "webhook_endpoint", "webhook_events", "bank_info"].includes(i.id)) console.log(`::warning::決済の設定: ${i.id} ${i.detail ?? ""}`);
  }
  const byId = Object.fromEntries(j.items.map((i) => [i.id, i]));
  assert.equal(byId.secret_key.status, "ok");
  assert.equal(byId.publishable_key.status, "ok");
  assert.notEqual(byId.account.status, "ng", byId.account.detail);
  assert.equal(byId.intent_trial.status, "ok", byId.intent_trial.detail);
  assert.equal(byId.checkout_trial.status, "ok", byId.checkout_trial.detail);
});

await check("画面が読む Stripe.js（版を固定した URL）が存在する", async () => {
  const r = await fetch("https://js.stripe.com/endive/stripe.js");
  assert.equal(r.status, 200);
});

await check("payment-config: カードが使える（公開可能キーを返す）", async () => {
  const c = await (await fetch(`${API_URL}/functions/v1/payment-config`, { headers: { Origin: ORIGIN, apikey: ANON_KEY } })).json();
  assert.equal(c.card.available, true);
  assert.match(c.card.publishableKey, /^pk_test_/);
});

let paidIntent = null;
await check("カード払い: 申込で決済が作られ、テストカードで確定でき、通知で入金済みになる", async () => {
  const r = await (await post(bowing, { ip: "198.51.100.1" })).json();
  assert.equal(r.payment?.mode, "card_intent", JSON.stringify(r));
  assert.equal(r.payment.amount, 5000);
  assert.match(r.payment.clientSecret, /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/);
  const pi = r.payment.clientSecret.split("_secret_")[0];
  const got = await stripeApi(`payment_intents/${pi}`, null, "GET");
  assert.equal(got.data.amount, 5000);
  assert.equal(got.data.currency, "jpy");
  assert.equal(got.data.metadata.receipt_no, r.receipt);
  assert.deepEqual(got.data.payment_method_types, ["card"]);
  // 画面の Stripe.js がする確定を、テスト用のカードでサーバーから行う
  const conf = await stripeApi(`payment_intents/${pi}/confirm`, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
  assert.equal(conf.status, 200, JSON.stringify(conf.data.error ?? {}));
  assert.equal(conf.data.status, "succeeded");
  assert.equal(psql(`select status from public.submissions where receipt_no = '${r.receipt}'`), "awaiting_payment");
  // Stripe が実際に作った通知（payment_intent.succeeded）で反映を確かめる
  const ev = await findEvent("payment_intent.succeeded", (o) => o.id === pi);
  const w = await webhookEvent(ev);
  assert.equal((await w.json()).result, "applied");
  assert.equal(psql(`select status from public.submissions where receipt_no = '${r.receipt}'`), "paid");
  paidIntent = { pi, receipt: r.receipt };
});

await check("カード払い: 拒否されたカードのあと、同じ申込のまま別のカードで払える（申込は増えない）", async () => {
  const key = crypto.randomUUID();
  const r = await (await post(bowing, { key, ip: "198.51.100.2" })).json();
  const pi = r.payment.clientSecret.split("_secret_")[0];
  const bad = await stripeApi(`payment_intents/${pi}/confirm`, { payment_method: "pm_card_chargeDeclined", return_url: "https://example.com/return" });
  assert.equal(bad.status, 402);
  assert.equal(bad.data.error.code, "card_declined");
  // 通信の再試行（同じ送信 ID）では同じ決済を返す
  const again = await (await post(bowing, { key, ip: "198.51.100.2" })).json();
  assert.equal(again.receipt, r.receipt);
  assert.equal(again.payment.mode, "card_intent");
  assert.equal(again.payment.clientSecret.split("_secret_")[0], pi);
  const ok = await stripeApi(`payment_intents/${pi}/confirm`, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
  assert.equal(ok.data.status, "succeeded");
  assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${r.receipt}'`), "1");
});

await check("管理人の決済リンク（Checkout）を作れて、無効にできる", async () => {
  const r = await (await post({ ...bowing, paymentMethod: "bank_transfer" }, { ip: "198.51.100.3" })).json();
  const sid = psql(`select id from public.submissions where receipt_no = '${r.receipt}'`);
  psql(`update public.submissions set confirmed_amount = 5000, confirmed_currency = 'JPY' where id = '${sid}'`);
  const c = await adminFn({ action: "create", submissionId: sid });
  const j = await c.json();
  assert.equal(c.status, 200, JSON.stringify(j));
  assert.match(j.url, /^https:\/\/checkout\.stripe\.com\//);
  assert.equal((await adminFn({ action: "cancel", paymentId: j.paymentId })).status, 200);
});

await check("返金: 管理画面から Stripe の返金ができる", async () => {
  assert.ok(paidIntent, "前のテストの支払いがない");
  const pid = psql(`select id from public.payments where stripe_payment_intent = '${paidIntent.pi}'`);
  const r = await adminFn({ action: "refund", paymentId: pid, requestId: crypto.randomUUID() });
  assert.equal(r.status, 200, await r.clone().text());
  const refunds = await stripeApi(`refunds?payment_intent=${paidIntent.pi}`, null, "GET");
  assert.equal(refunds.data.data[0]?.amount, 5000);
  // 本物の通知（charge.refunded）で「返金済み」になる
  const ev = await findEvent("charge.refunded", (o) => o.payment_intent === paidIntent.pi);
  assert.equal((await (await webhookEvent(ev)).json()).result, "applied");
  assert.equal(psql(`select status from public.payments where id = '${pid}'`), "refunded");
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
