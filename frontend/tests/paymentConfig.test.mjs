import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConfig } from "../src/lib/orders/paymentConfigRules.ts";
import { cardReadiness, keyMode, missingEvents, REQUIRED_EVENTS } from "../../supabase/functions/_shared/stripe.ts";

test("カードを出せるのは、秘密鍵と公開可能キーがそろい、テスト／本番が一致するときだけ", () => {
  assert.deepEqual(cardReadiness("sk_test_a1", "pk_test_b2", false), { ok: true, publishableKey: "pk_test_b2" });
  assert.deepEqual(cardReadiness("", "pk_test_b2", false), { ok: false, reason: "no_secret_key" });
  assert.deepEqual(cardReadiness("sk_test_a1", "", false), { ok: false, reason: "no_publishable_key" });
  assert.deepEqual(cardReadiness("sk_test_a1", "pk_live_b2", true), { ok: false, reason: "mode_mismatch" });
  assert.deepEqual(cardReadiness("sk_live_a1", "pk_live_b2", false), { ok: false, reason: "live_blocked" });
  assert.deepEqual(cardReadiness("sk_live_a1", "pk_live_b2", true), { ok: true, publishableKey: "pk_live_b2" });
  assert.deepEqual(cardReadiness("sk_test_a1", "sk_test_b2", false), { ok: false, reason: "bad_key" });
  assert.equal(keyMode("rk_test_x"), "test");
  assert.equal(keyMode("whsec_x"), null);
});

test("Webhook の通知の過不足（* はすべて）", () => {
  assert.deepEqual(missingEvents(["*"]), []);
  assert.deepEqual(missingEvents([...REQUIRED_EVENTS]), []);
  assert.deepEqual(missingEvents(REQUIRED_EVENTS.filter((e) => !e.startsWith("payment_intent"))), ["payment_intent.succeeded", "payment_intent.canceled"]);
});

test("フォームが受け取る設定: キーの形が違えばカードは使えない扱い", () => {
  assert.deepEqual(parseConfig({ card: { available: true, publishableKey: "pk_test_abc" }, bankTransfer: { available: true } }), { card: { available: true, publishableKey: "pk_test_abc" }, bankTransfer: { available: true } });
  assert.deepEqual(parseConfig({ card: { available: true, publishableKey: "sk_test_abc" }, bankTransfer: { available: false } }).card, { available: false });
  assert.deepEqual(parseConfig({ card: { available: true } }).card, { available: false });
  assert.deepEqual(parseConfig(null), { card: { available: false }, bankTransfer: { available: false } });
});
