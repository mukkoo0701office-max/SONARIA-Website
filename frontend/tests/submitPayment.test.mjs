import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePayment } from "../src/lib/orders/submit.ts";

test("カード: 移動先は Stripe の決済画面だけを許す", () => {
  assert.deepEqual(parsePayment({ mode: "card", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1" }), { mode: "card", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1" });
  assert.deepEqual(parsePayment({ mode: "card", checkoutUrl: "https://evil.example.com/checkout.stripe.com/" }), { mode: "none" });
  assert.deepEqual(parsePayment({ mode: "card", checkoutUrl: "javascript:alert(1)" }), { mode: "none" });
  assert.deepEqual(parsePayment({ mode: "card", checkoutUrl: "https://checkout.stripe.com.evil.example/" }), { mode: "none" });
});

test("振込: 振込先・整数の金額がそろっているときだけ", () => {
  const ok = parsePayment({ mode: "bank_transfer", amount: 5000, currency: "JPY", bank: "テスト銀行", payBy: "2026-12-06" });
  assert.deepEqual(ok, { mode: "bank_transfer", amount: 5000, currency: "JPY", bank: "テスト銀行", payBy: "2026-12-06" });
  assert.equal(parsePayment({ mode: "bank_transfer", amount: 5000, currency: "JPY", bank: " " }).mode, "none");
  assert.equal(parsePayment({ mode: "bank_transfer", amount: "5000", currency: "JPY", bank: "x" }).mode, "none");
});

test("不明・欠落は none（運営者の確認後の案内に戻る）", () => {
  assert.equal(parsePayment(undefined).mode, "none");
  assert.equal(parsePayment(null).mode, "none");
  assert.equal(parsePayment({ mode: "other" }).mode, "none");
});

test("フォーム内のカード入力: client_secret の形と金額を検査する", () => {
  const ok = parsePayment({ mode: "card_intent", clientSecret: "pi_3Abc_secret_XyZ", amount: 5000, currency: "JPY" });
  assert.deepEqual(ok, { mode: "card_intent", clientSecret: "pi_3Abc_secret_XyZ", amount: 5000, currency: "JPY" });
  assert.equal(parsePayment({ mode: "card_intent", clientSecret: "seti_1_secret_x", amount: 5000, currency: "JPY" }).mode, "none");
  assert.equal(parsePayment({ mode: "card_intent", clientSecret: "pi_1_secret_x", amount: 5000, currency: "EUR" }).mode, "none");
  assert.deepEqual(parsePayment({ mode: "paid" }), { mode: "paid" });
});
