// Web・AI 顧問と広告枠の純粋関数の単体テスト（node --experimental-strip-types --test）
// 設計: docs/payments/ADVISORY_DESIGN.md
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adMonthlyAmount, advisoryChangeFromEvent, parseActions, planRow, subscriptionCheckoutParams, switchScheduleParams, validateApply,
} from "../functions/_shared/advisory.ts";
import { REQUIRED_EVENTS } from "../functions/_shared/stripe.ts";

const ok = { plan: "semiannual", amountShown: 118800, business: "架空の楽器店", contact: "テスト 担当", email: "test@example.com", locale: "ja", consent: true };

test("申込の検査: 正しい入力は通る（前後の空白は除く）", () => {
  const r = validateApply({ ...ok, business: "  架空の楽器店 " });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.value.business, "架空の楽器店");
});

test("申込の検査: 払い方・金額・メール・同意・言語が違えば通らない", () => {
  for (const [k, v] of [["plan", "weekly"], ["amountShown", 1.5], ["amountShown", 10], ["email", "x"], ["consent", false], ["locale", "zh"], ["business", ""], ["contact", "a".repeat(81)]] as const) {
    const r = validateApply({ ...ok, [k]: v });
    assert.equal(r.ok, false, `${k}=${String(v)}`);
  }
  assert.equal(validateApply(null).ok, false);
  assert.equal(validateApply([]).ok, false);
});

test("申込の検査: service が無ければ顧問。更新サポートは月払いだけ通る", () => {
  const a = validateApply(ok);
  assert.equal(a.ok && a.value.service, "advisory");
  const s = validateApply({ ...ok, service: "support", plan: "monthly", amountShown: 3300 });
  assert.equal(s.ok && s.value.service, "support");
  assert.equal(validateApply({ ...ok, service: "support", plan: "annual" }).ok, false);
  assert.equal(validateApply({ ...ok, service: "lessons" }).ok, false);
});

test("申込ページの表: 1か月あたり・月払いとの差額（案の価格）", () => {
  assert.deepEqual(planRow("monthly", 22000, 22000), { plan: "monthly", months: 1, amount: 22000, perMonth: 22000, saving: 0 });
  assert.deepEqual(planRow("semiannual", 118800, 22000), { plan: "semiannual", months: 6, amount: 118800, perMonth: 19800, saving: 13200 });
  assert.deepEqual(planRow("annual", 211200, 22000), { plan: "annual", months: 12, amount: 211200, perMonth: 17600, saving: 52800 });
});

test("広告の月額 = 上限 / 1,000 × 単価（切り上げ）", () => {
  assert.equal(adMonthlyAmount(10000, 300), 3000);
  assert.equal(adMonthlyAmount(1500, 333), 500); // 499.5 → 500
});

test("サブスクの決済画面: 払い方の月数・金額・印（契約 ID）がそろう", () => {
  const p = subscriptionCheckoutParams({
    kind: "advisory", id: "c1", contractId: "c1", product: "prod_ABC", amount: 211200, months: 12, customer: null, email: "test@example.com",
    locale: "ja", successUrl: "https://example.com/s", cancelUrl: "https://example.com/c", nowSeconds: 1000,
  });
  assert.equal(p.get("mode"), "subscription");
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "211200");
  assert.equal(p.get("line_items[0][price_data][recurring][interval]"), "month");
  assert.equal(p.get("line_items[0][price_data][recurring][interval_count]"), "12");
  assert.equal(p.get("subscription_data[metadata][contract_id]"), "c1");
  assert.equal(p.get("subscription_data[metadata][kind]"), "advisory");
  assert.equal(p.get("customer_email"), "test@example.com");
  assert.equal(p.get("managed_payments[enabled]"), "false");
  assert.equal(p.get("expires_at"), String(1000 + 23 * 3600));
});

test("広告枠の決済画面: 顧問と同じ顧客・広告枠の印・月払い", () => {
  const p = subscriptionCheckoutParams({
    kind: "ad", id: "p1", contractId: "c1", product: "prod_AD", amount: 3000, months: 1, customer: "cus_X", email: "x@example.com",
    locale: "ja", successUrl: "https://example.com/s", cancelUrl: "https://example.com/c", nowSeconds: 0,
  });
  assert.equal(p.get("customer"), "cus_X");
  assert.equal(p.get("customer_email"), null);
  assert.equal(p.get("subscription_data[metadata][placement_id]"), "p1");
  assert.equal(p.get("subscription_data[metadata][contract_id]"), "c1");
});

test("サブスクの決済画面: 金額・月数・商品が不正なら作らない", () => {
  const base = { kind: "advisory" as const, id: "c", contractId: "c", product: "prod_A", amount: 22000, months: 1, customer: null, email: null, locale: "ja", successUrl: "s", cancelUrl: "c", nowSeconds: 0 };
  assert.throws(() => subscriptionCheckoutParams({ ...base, amount: 10 }));
  assert.throws(() => subscriptionCheckoutParams({ ...base, months: 3 }));
  assert.throws(() => subscriptionCheckoutParams({ ...base, product: "x" }));
});

test("払い方の変更: 今の期間の終わりから新しい払い方（日割りなし）", () => {
  const p = switchScheduleParams({ currentPrice: "price_1", phaseStart: 100, phaseEnd: 200, product: "prod_A", amount: 211200, months: 12 });
  assert.equal(p.get("phases[0][end_date]"), "200");
  assert.equal(p.get("phases[1][items][0][price_data][unit_amount]"), "211200");
  assert.equal(p.get("phases[1][items][0][price_data][recurring][interval_count]"), "12");
  assert.equal(p.get("proration_behavior"), "none");
  assert.equal(p.get("end_behavior"), "release");
  assert.throws(() => switchScheduleParams({ currentPrice: "price_1", phaseStart: 200, phaseEnd: 100, product: "prod_A", amount: 22000, months: 1 }));
});

const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub_1", customer: "cus_1", status: "active", cancel_at: null, cancel_at_period_end: false, metadata: { kind: "advisory", contract_id: "c1" },
  items: { data: [{ current_period_start: 100, current_period_end: 200, price: { unit_amount: 118800, recurring: { interval: "month", interval_count: 6 } } }] },
  ...over,
});

test("通知: 顧問の決済画面の完了（サブスク）を取り出す。単発の決済の完了は取り出さない", () => {
  const c = advisoryChangeFromEvent({ type: "checkout.session.completed", data: { object: { id: "cs_1", mode: "subscription", payment_status: "paid", customer: "cus_1", subscription: "sub_1", metadata: { kind: "advisory", contract_id: "c1" } } } });
  assert.deepEqual(c?.p, { kind: "checkout_completed", contract_id: "c1", placement_id: null, customer: "cus_1", subscription: "sub_1", session: "cs_1", paid: true });
  assert.equal(advisoryChangeFromEvent({ type: "checkout.session.completed", data: { object: { id: "cs_2", mode: "payment", payment_status: "paid", metadata: { payment_id: "x" } } } }), null);
  assert.equal(advisoryChangeFromEvent({ type: "checkout.session.completed", data: { object: { id: "cs_3", mode: "subscription", metadata: {} } } }), null);
});

test("通知: サブスクの更新（新しい形の期間・払い方の月数・解約の予約）", () => {
  const c = advisoryChangeFromEvent({ type: "customer.subscription.updated", data: { object: sub({ cancel_at_period_end: true }) } });
  assert.equal(c?.p.kind, "subscription_updated");
  assert.equal(c?.p.period_end, 200);
  assert.equal(c?.p.interval_months, 6);
  assert.equal(c?.p.unit_amount, 118800);
  assert.equal(c?.p.cancel_at_period_end, true);
  // 古い形（期間がサブスクの直下・年単位）も読む
  const old = advisoryChangeFromEvent({ type: "customer.subscription.updated", data: { object: sub({ current_period_end: 300, items: { data: [{ price: { unit_amount: 211200, recurring: { interval: "year", interval_count: 1 } } }] } }) } });
  assert.equal(old?.p.period_end, 300);
  assert.equal(old?.p.interval_months, 12);
});

test("通知: サブスクの解約（理由つき）", () => {
  const c = advisoryChangeFromEvent({ type: "customer.subscription.deleted", data: { object: sub({ status: "canceled", cancellation_details: { reason: "payment_failed" } }) } });
  assert.equal(c?.p.kind, "subscription_deleted");
  assert.equal(c?.p.reason, "payment_failed");
});

test("通知: 請求書の支払い・失敗（親のサブスクの印から契約を見つける）", () => {
  const inv = { id: "in_1", customer: "cus_1", amount_paid: 22000, amount_due: 22000, attempt_count: 2,
    parent: { subscription_details: { subscription: "sub_1", metadata: { kind: "advisory", contract_id: "c1" } } },
    lines: { data: [{ period: { start: 100, end: 200 } }] } };
  const paid = advisoryChangeFromEvent({ type: "invoice.paid", data: { object: inv } });
  assert.deepEqual(paid?.p, { kind: "invoice_paid", contract_id: "c1", placement_id: null, subscription: "sub_1", customer: "cus_1", invoice: "in_1", amount: 22000, attempt_count: 2, period_start: 100, period_end: 200 });
  const failed = advisoryChangeFromEvent({ type: "invoice.payment_failed", data: { object: inv } });
  assert.equal(failed?.p.kind, "invoice_failed");
  // 顧問・広告でない請求書は扱わない
  assert.equal(advisoryChangeFromEvent({ type: "invoice.paid", data: { object: { ...inv, parent: { subscription_details: { metadata: {} } } } } }), null);
});

test("データベースが返す操作: 形の正しいものだけを通す", () => {
  const id1 = "11111111-1111-1111-1111-111111111111";
  const id2 = "22222222-2222-2222-2222-222222222222";
  const a = parseActions([{ id: id1, type: "set_cancel_at", subscription: "sub_1", at: 123 }, { id: id2, type: "cancel_now", subscription: "sub_test_2" },
    { id: id2, type: "cancel_now", subscription: "x" }, { type: "cancel_now", subscription: "sub_3" }, { type: "other" }, null]);
  assert.deepEqual(a, [{ id: id1, type: "set_cancel_at", subscription: "sub_1", at: 123 }, { id: id2, type: "cancel_now", subscription: "sub_test_2" }]);
  // 広告枠の承認: 次の請求日を動かす操作（時刻が整数のときだけ通す）
  assert.deepEqual(parseActions([{ id: id1, type: "set_trial_end", subscription: "sub_9", at: 1790000000 }, { id: id2, type: "set_trial_end", subscription: "sub_9", at: 1.5 }, { id: id2, type: "set_trial_end", subscription: "sub_9" }]),
    [{ id: id1, type: "set_trial_end", subscription: "sub_9", at: 1790000000 }]);
  assert.deepEqual(parseActions(null), []);
});

test("Webhook で受け取る通知にサブスクの通知が入っている（決済の設定チェックで足りないと出る）", () => {
  for (const e of ["customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed"]) {
    assert.ok((REQUIRED_EVENTS as readonly string[]).includes(e), e);
  }
});

test("決済画面の契約の要点: 金額・更新・最初の契約期間・解約・返金・規約を書き、1,200 文字に収める", async () => {
  const { checkoutTermsMessage } = await import("../functions/_shared/advisory.ts");
  const url = "https://straura.jp/ja/legal/advisory/";
  const m = checkoutTermsMessage({ service: "advisory", amount: 22000, months: 1, minUntil: "2027-03-13", termsUrl: url });
  for (const s of ["今回 22,000円", "毎月、同じ日に22,000円", "2027年3月12日まで", "次の請求日の前日までに", "返金しません", url]) assert.ok(m.includes(s), s);
  const y = checkoutTermsMessage({ service: "advisory", amount: 211200, months: 12, minUntil: null, termsUrl: url });
  assert.ok(y.includes("12か月分を一括で前払い") && y.includes("12か月ごと") && !y.includes("最初の契約期間"));
  // 月の初めの日の前の日は、前の月の末日
  assert.ok(checkoutTermsMessage({ service: "advisory", amount: 22000, months: 1, minUntil: "2027-03-01", termsUrl: url }).includes("2027年2月28日まで"));
  const ad = checkoutTermsMessage({ service: "ad_option", amount: 5500, months: 1, termsUrl: url });
  assert.ok(ad.includes("最低の表示回数を保証するものではありません") && ad.includes("今の期間の最後の日で止めます") && ad.includes("Web・AI 顧問"));
  for (const x of [m, y, ad]) assert.ok(x.length <= 1200);
  assert.throws(() => checkoutTermsMessage({ service: "advisory", amount: 0, months: 1, termsUrl: url }));
  const p = subscriptionCheckoutParams({
    kind: "advisory", id: "c1", contractId: "c1", product: "prod_X1", amount: 22000, months: 1, customer: null, email: "test@example.com",
    locale: "ja", successUrl: "https://x/s", cancelUrl: "https://x/c", nowSeconds: 1_800_000_000, termsMessage: m,
  });
  assert.equal(p.get("custom_text[submit][message]"), m);
});

test("決済画面の契約の要点: 前払いの話は 6か月・12か月払いのときだけ", async () => {
  const { checkoutTermsMessage } = await import("../functions/_shared/advisory.ts");
  const url = "https://straura.jp/ja/legal/support/";
  assert.ok(!checkoutTermsMessage({ service: "support", amount: 3300, months: 1, termsUrl: url }).includes("前払い"));
  assert.ok(checkoutTermsMessage({ service: "advisory", amount: 118800, months: 6, termsUrl: url }).includes("前払いの残りの期間"));
});

// ── 広告枠だけの申込（決定 0019。設計 §10） ──────────────
const adOk = { service: "ad", amountShown: 5500, business: "架空の楽器店", contact: "テスト 担当", email: "test@example.com", locale: "ja", consent: true,
  category: "violin-solo", title: "架空の弦楽器店の弓の調整", body: "毛替えと調整を承ります。", link: "https://example.com/bow" };

test("広告枠の申込の検査: 正しい入力は通り、払い方は月払い・中身は下書きとして返す", () => {
  const r = validateApply(adOk);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.service, "ad");
    assert.equal(r.value.plan, "monthly");
    assert.deepEqual(r.value.ad, { category: "violin-solo", title: "架空の弦楽器店の弓の調整", body: "毛替えと調整を承ります。", link: "https://example.com/bow" });
  }
  // 本文は空でもよい（null にする）
  const e = validateApply({ ...adOk, body: "  " });
  assert.equal(e.ok && e.value.ad?.body, null);
  // 顧問・更新サポートには ad が付かない
  const a = validateApply(ok);
  assert.equal(a.ok && a.value.ad, undefined);
});

test("広告枠の申込の検査: 分野・見出し・本文・リンク先・払い方が違えば通らない", () => {
  const bad: [string, unknown][] = [
    ["category", "../x"], ["category", ""], ["category", undefined], ["category", "piano-solo"], ["category", "Violin-solo"],
    ["title", ""], ["title", "あ".repeat(61)], ["title", "改行\nあり"],
    ["body", "あ".repeat(141)], ["body", "タブ\tあり"],
    ["link", "http://example.com/"], ["link", "https://example.com/a b"], ["link", 'https://example.com/"x'], ["link", "javascript:alert(1)"],
    ["link", "https://user:pass@example.com/"], ["link", "https://localhost/"], ["link", "https://example.com/" + "a".repeat(500)],
    ["plan", "annual"],
  ];
  for (const [k, v] of bad) {
    const r = validateApply({ ...adOk, [k]: v });
    assert.equal(r.ok, false, `${k}=${String(v)}`);
  }
  // 見出しはちょうど 60 字・本文は 140 字・改行は本文だけ許す
  assert.equal(validateApply({ ...adOk, title: "あ".repeat(60), body: "あ".repeat(139) + "\n" }).ok, true);
  // 絵文字などはデータベースと同じくコードポイントで数える（60 字ちょうどは通る）
  assert.equal(validateApply({ ...adOk, title: "🎻".repeat(60) }).ok, true);
});

test("広告枠だけの決済画面: 契約に結ぶ（広告枠の印は付けない）・商品の種類の印・月払い", () => {
  const p = subscriptionCheckoutParams({
    kind: "advisory", service: "ad", id: "c9", contractId: "c9", product: "prod_ADONLY", amount: 5500, months: 1, customer: null, email: "x@example.com",
    locale: "ja", successUrl: "https://example.com/s", cancelUrl: "https://example.com/c", nowSeconds: 0,
  });
  assert.equal(p.get("subscription_data[metadata][kind]"), "advisory");
  assert.equal(p.get("subscription_data[metadata][contract_id]"), "c9");
  assert.equal(p.get("subscription_data[metadata][service]"), "ad");
  assert.equal(p.get("subscription_data[metadata][placement_id]"), null);
  assert.equal(p.get("line_items[0][price_data][recurring][interval_count]"), "1");
  // 顧問の決済画面には service の印を付けない（今までと同じ）
  const q = subscriptionCheckoutParams({
    kind: "advisory", id: "c1", contractId: "c1", product: "prod_A", amount: 22000, months: 1, customer: null, email: null,
    locale: "ja", successUrl: "s", cancelUrl: "c", nowSeconds: 0,
  });
  assert.equal(q.get("metadata[service]"), null);
});

test("決済画面の契約の要点（広告枠だけ）: 支払いのあとの審査・不合格なら返す・月の終わりで止める・管理画面から止められる", async () => {
  const { checkoutTermsMessage } = await import("../functions/_shared/advisory.ts");
  const url = "https://straura.jp/ja/legal/ads/";
  const m = checkoutTermsMessage({ service: "ad", amount: 5500, months: 1, termsUrl: url });
  for (const s of ["今回 5,500円", "掲載を始めた日の1か月後から、毎月同じ日に5,500円", "最低の表示回数を保証するものではありません", "STRAURA が広告の中身を確かめ",
    "お支払いから3営業日以内に結果をメールでお知らせします", "1か月の期間は掲載を始めた日から数えます（確認にかかった日数は含めません）",
    "料金をお返しします", "お支払いの管理画面（Stripe）かお問い合わせ", "今の1か月の期間の最後の日で止めます", "返金しません", url]) assert.ok(m.includes(s), s);
  // 顧問のことは書かない（顧問と関係なく続く）
  assert.ok(!m.includes("顧問"));
  assert.ok(m.length <= 1200);
  // 広告枠は月払いだけ
  assert.throws(() => checkoutTermsMessage({ service: "ad", amount: 33000, months: 6, termsUrl: url }));
});

test("広告枠の分野: 楽譜ライブラリの分野の一覧（frontend）・データベースの一覧と同じ", async () => {
  const { AD_CATEGORIES } = await import("../functions/_shared/advisory.ts");
  const { adCategoryDefs } = await import("../../frontend/src/data/scores/categories.ts");
  assert.deepEqual([...AD_CATEGORIES], adCategoryDefs.map((c: { id: string }) => c.id));
  // データベースの private.ad_categories()（移行の中の配列）も同じ並び
  const { readFileSync, readdirSync } = await import("node:fs");
  const dir = new URL("../migrations/", import.meta.url);
  const latest = readdirSync(dir).filter((f) => /\.sql$/.test(f)).sort()
    .map((f) => readFileSync(new URL(f, dir), "utf8"))
    .filter((t) => t.includes("function private.ad_categories()")).at(-1);
  assert.ok(latest, "private.ad_categories() が見つからない");
  const m = /function private\.ad_categories\(\)[\s\S]*?select array\[([^\]]*)\]/.exec(latest!);
  assert.ok(m);
  assert.deepEqual(m![1].split(",").map((x) => x.trim().replace(/^'|'$/g, "")), [...AD_CATEGORIES]);
});

test("広告枠だけの決済画面の有効期限は約 30 分（Stripe の下限 30 分を割らない）。顧問は今のまま 23 時間", async () => {
  const { AD_CHECKOUT_TTL_SECONDS, SUB_CHECKOUT_TTL_SECONDS } = await import("../functions/_shared/advisory.ts");
  const base = { kind: "advisory" as const, id: "c", contractId: "c", product: "prod_A", amount: 5500, months: 1, customer: null, email: null, locale: "ja", successUrl: "s", cancelUrl: "c", nowSeconds: 1000 };
  assert.ok(AD_CHECKOUT_TTL_SECONDS >= 30 * 60 && AD_CHECKOUT_TTL_SECONDS <= 32 * 60);
  // データベースは支払い前の申込を 1 時間まで満枠に数えるので、決済画面はそれより先に切れる
  assert.ok(AD_CHECKOUT_TTL_SECONDS < 60 * 60);
  assert.equal(subscriptionCheckoutParams({ ...base, service: "ad", ttlSeconds: AD_CHECKOUT_TTL_SECONDS }).get("expires_at"), String(1000 + AD_CHECKOUT_TTL_SECONDS));
  assert.equal(subscriptionCheckoutParams(base).get("expires_at"), String(1000 + SUB_CHECKOUT_TTL_SECONDS));
  assert.throws(() => subscriptionCheckoutParams({ ...base, ttlSeconds: 60 }));
});
