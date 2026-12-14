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

// ── Web・AI 顧問（サブスク）と広告枠（docs/payments/ADVISORY_DESIGN.md） ──────────────
// 本物の Stripe（テストモード）でサブスクを作り、Stripe が作った通知を Webhook に流して確かめる。お金は動かない
const advFn = (body, key = crypto.randomUUID()) =>
  fetch(`${API_URL}/functions/v1/advisory`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, "Idempotency-Key": key, "X-Forwarded-For": "198.51.100.70" }, body: JSON.stringify(body) });
const advAdmin = (body) => fetch(`${API_URL}/functions/v1/advisory-admin`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
// 価格（結合テストで入っていなければ入れる）と受付
psql(`insert into public.advisory_prices (plan, months, amount_jpy, effective_from) values
  ('monthly', 1, 22000, current_date - 1), ('semiannual', 6, 118800, current_date - 1), ('annual', 12, 211200, current_date - 1)
  on conflict (plan, effective_from) do nothing`);
psql("update public.advisory_config set accepting = true, ad_unit_per_mille = 300, ad_monthly_cap = 1000 where id = 1");
const PLAN_AMOUNT = { monthly: [22000, 1], semiannual: [118800, 6], annual: [211200, 12] };

let advProduct = null;
await check("顧問の申込: 3つの払い方それぞれで、Stripe のサブスクの決済画面が作られる", async () => {
  for (const [plan, [amount, months]] of Object.entries(PLAN_AMOUNT)) {
    const r = await advFn({ plan, amountShown: amount, business: "架空の楽器店 E2E", contact: "E2E 担当", email: `e2e-${plan}@example.com`, locale: "ja", consent: true });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.match(j.url, /^https:\/\/checkout\.stripe\.com\//);
    const cs = psql(`select stripe_checkout_session from public.advisory_contracts where contract_no = '${j.contractNo}'`);
    const s = await stripeApi(`checkout/sessions/${cs}?expand[]=line_items`, null, "GET");
    assert.equal(s.data.mode, "subscription");
    const li = s.data.line_items.data[0];
    assert.equal(li.price.unit_amount, amount);
    assert.equal(li.price.recurring.interval_count, months);
    assert.equal(s.data.metadata.kind, "advisory");
    advProduct = li.price.product;
    // 使わない決済画面は失効させる（このあと API でサブスクを作って確かめる）
    await stripeApi(`checkout/sessions/${cs}/expire`, {});
  }
});

// お客さまが決済画面で払ったのと同じ状態を、API でサブスクを作って再現する（テスト用のカード）
async function subscribeLike(contract, plan, pm) {
  const [amount, months] = PLAN_AMOUNT[plan];
  const cus = await stripeApi("customers", { email: `e2e-${plan}@example.com`, "metadata[e2e]": "true" });
  // テスト用のカード（pm_card_visa は成功、pm_card_chargeCustomerFail は登録はできて請求で失敗する）
  const att = await stripeApi(`payment_methods/${pm}/attach`, { customer: cus.data.id });
  assert.equal(att.status, 200, JSON.stringify(att.data.error ?? {}));
  await stripeApi(`customers/${cus.data.id}`, { "invoice_settings[default_payment_method]": att.data.id });
  return stripeApi("subscriptions", {
    customer: cus.data.id, "items[0][price_data][currency]": "jpy", "items[0][price_data][product]": advProduct,
    "items[0][price_data][unit_amount]": String(amount), "items[0][price_data][recurring][interval]": "month",
    "items[0][price_data][recurring][interval_count]": String(months), "metadata[kind]": "advisory", "metadata[contract_id]": contract,
    payment_behavior: "allow_incomplete",
  });
}
const newContract = (plan, email) => {
  const [amount] = PLAN_AMOUNT[plan];
  return JSON.parse(psql(`select private.advisory_apply(gen_random_uuid(), '198.51.100.71', 50, '${plan}', ${amount}, '架空の事業者 E2E', 'E2E 担当', '${email}', 'ja', false)::text`));
};

const subs = {};
await check("顧問: 3つの払い方それぞれで 支払い → 本物の通知（invoice.paid）で有効", async () => {
  assert.ok(advProduct, "商品がない");
  for (const plan of Object.keys(PLAN_AMOUNT)) {
    const c = newContract(plan, `e2e-sub-${plan}@example.com`);
    const s = await subscribeLike(c.contract_id, plan, "pm_card_visa");
    assert.equal(s.data.status, "active", JSON.stringify(s.data.error ?? {}));
    const ev = await findEvent("invoice.paid", (o) => (o.parent?.subscription_details?.subscription ?? o.subscription) === s.data.id);
    assert.equal((await (await webhookEvent(ev)).json()).result, "applied");
    assert.equal(psql(`select status from public.advisory_contracts where id = '${c.contract_id}'`), "active");
    assert.notEqual(psql(`select coalesce(current_period_end::text, '') from public.advisory_contracts where id = '${c.contract_id}'`), "");
    subs[plan] = { contract: c.contract_id, sub: s.data.id };
  }
});

await check("顧問（月払い）: ポータルで最低期間より前に止めても、解約日は最低期間の終わりになる", async () => {
  const { contract, sub } = subs.monthly;
  const up = await stripeApi(`subscriptions/${sub}`, { cancel_at_period_end: "true" });
  assert.equal(up.status, 200);
  const ev = await findEvent("customer.subscription.updated", (o) => o.id === sub && o.cancel_at_period_end === true);
  assert.equal((await (await webhookEvent(ev)).json()).result, "applied");
  const after = await stripeApi(`subscriptions/${sub}`, null, "GET");
  const minUntil = psql(`select extract(epoch from (min_until::timestamp at time zone 'Asia/Tokyo'))::bigint from public.advisory_contracts where id = '${contract}'`);
  assert.equal(String(after.data.cancel_at), minUntil);
});

await check("顧問（6か月払い）: 払い方の変更（12か月払い）を、今の期間の終わりからに予約できる", async () => {
  const { contract, sub } = subs.semiannual;
  const r = await advAdmin({ action: "switch_plan", contractId: contract, plan: "annual" });
  assert.equal(r.status, 200, await r.clone().text());
  const s = await stripeApi(`subscriptions/${sub}`, null, "GET");
  assert.match(String(s.data.schedule), /^sub_sched_/);
  const sched = await stripeApi(`subscription_schedules/${s.data.schedule}`, null, "GET");
  assert.equal(sched.data.phases.length, 2);
  assert.equal(psql(`select pending_plan from public.advisory_contracts where id = '${contract}'`), "annual");
});

await check("広告枠: 顧問のオプションの広告枠はもう作れない（決定 0019。ad_option_closed）", async () => {
  const { contract } = subs.annual;
  const r = await advAdmin({ action: "ad_create", contractId: contract, category: "cello-solo" });
  const j = await r.json();
  assert.equal(r.status, 409, JSON.stringify(j));
  assert.equal(j.error, "ad_option_closed");
});

// 広告枠だけの申込（決定 0019）。料金はまだ決まっていない（#50）ので、CI のローカルのデータベースにだけ仮の値を入れる
psql("insert into public.ad_prices (amount_jpy, monthly_cap, effective_from, note) values (5500, 3000, current_date - 1, 'CI の仮の値') on conflict (effective_from) do nothing");
psql("update public.advisory_config set ad_accepting = true where id = 1");
const adAmount = Number(psql("select amount_jpy from public.ad_prices where effective_from <= current_date order by effective_from desc limit 1"));

await check("広告枠だけ: 申込で、広告枠の商品・月払い・データベースの料金の決済画面が作られる（契約に結ぶ印）", async () => {
  const r = await advFn({ service: "ad", amountShown: adAmount, business: "架空の楽器店 E2E", contact: "E2E 担当", email: "e2e-ad@example.com", locale: "ja", consent: true,
    category: "double-bass-solo", title: "架空の広告 E2E", body: "架空の本文", link: "https://example.com/e2e" });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.match(j.contractNo, /^SA-/);
  assert.match(j.url, /^https:\/\/checkout\.stripe\.com\//);
  const cs = psql(`select stripe_checkout_session from public.advisory_contracts where contract_no = '${j.contractNo}'`);
  const s = await stripeApi(`checkout/sessions/${cs}?expand[]=line_items`, null, "GET");
  const li = s.data.line_items.data[0];
  assert.equal(li.price.unit_amount, adAmount);
  assert.equal(li.price.recurring.interval_count, 1);
  assert.equal(s.data.metadata.kind, "advisory");
  assert.equal(s.data.metadata.service, "ad");
  assert.equal(s.data.metadata.placement_id, undefined);
  // 顧問のオプションの商品とは別の商品
  assert.notEqual(li.price.product, advProduct);
  assert.match(String(s.data.custom_text?.submit?.message ?? ""), /STRAURA が広告の中身を確かめ/);
  await stripeApi(`checkout/sessions/${cs}/expire`, {});
});

await check("広告枠だけ: 支払い済みの申込の不合格 → Stripe のサブスクが即時解約になる（返金はしない）", async () => {
  const c = JSON.parse(psql(`select private.ad_apply(gen_random_uuid(), '198.51.100.72', 50, 'harp-solo', ${adAmount}, '架空の事業者 E2E', 'E2E 担当', 'e2e-ad2@example.com', 'ja',
    '架空の広告 E2E 2', null, 'https://example.com/e2e2', false)::text`));
  assert.equal(c.result, "accepted");
  const s = await subscribeLike(c.contract_id, "monthly", "pm_card_visa");
  assert.equal(s.data.status, "active", JSON.stringify(s.data.error ?? {}));
  const ev = await findEvent("invoice.paid", (o) => (o.parent?.subscription_details?.subscription ?? o.subscription) === s.data.id);
  assert.equal((await (await webhookEvent(ev)).json()).result, "applied");
  assert.equal(psql(`select status from public.advisory_contracts where id = '${c.contract_id}'`), "active");
  const r = await advAdmin({ action: "ad_reject", placementId: c.placement_id, reason: "E2E の確認" });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.stripe, "cancelled");
  assert.equal(j.refund, "manual_stripe");
  const after = await stripeApi(`subscriptions/${s.data.id}`, null, "GET");
  assert.equal(after.data.status, "canceled");
});

await check("顧問: 支払いの失敗 → 本物の通知で「支払いの失敗」→ 解約（再請求が尽きたのと同じ）で「解約」", async () => {
  const c = newContract("monthly", "e2e-fail@example.com");
  const s = await subscribeLike(c.contract_id, "monthly", "pm_card_chargeCustomerFail");
  assert.equal(s.data.status, "incomplete");
  const ev = await findEvent("invoice.payment_failed", (o) => (o.parent?.subscription_details?.subscription ?? o.subscription) === s.data.id);
  assert.equal((await (await webhookEvent(ev)).json()).result, "applied");
  assert.equal(psql(`select status from public.advisory_contracts where id = '${c.contract_id}'`), "payment_failed");
  const del = await stripeApi(`subscriptions/${s.data.id}`, null, "DELETE");
  assert.equal(del.status, 200);
  const dv = await findEvent("customer.subscription.deleted", (o) => o.id === s.data.id);
  assert.equal((await (await webhookEvent(dv)).json()).result, "applied");
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${c.contract_id}'`), "cancelled:payment_failed");
  assert.equal(psql(`select count(*) from public.advisory_invoices where contract_id = '${c.contract_id}'`), "1");
});

// テストのサブスクは止めておく（お金は動かないが、テスト環境に残さない）
for (const { sub } of Object.values(subs)) await stripeApi(`subscriptions/${sub}`, null, "DELETE").catch(() => null);
psql("update public.advisory_config set accepting = false, ad_accepting = false where id = 1");

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
