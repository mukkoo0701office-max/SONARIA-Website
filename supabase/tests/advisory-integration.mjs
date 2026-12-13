// Web・AI 顧問と広告枠の結合テスト（CI 専用。ローカルの Supabase に対して動かす。本番には接続しない）
// - Stripe にはつながない（CI の関数はわざと本番の形のダミー鍵で動く）。Webhook は同じ形の通知を署名つきで送って確かめる
// - お客さまの名前・連絡先は架空のもの
// 必要な環境変数: API_URL, DB_URL, ANON_KEY, ORIGIN
// 設計: docs/payments/ADVISORY_DESIGN.md
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";

const { API_URL, DB_URL, ANON_KEY, ORIGIN } = process.env;
for (const [k, v] of Object.entries({ API_URL, DB_URL, ANON_KEY, ORIGIN })) if (!v) throw new Error(`${k} is not set`);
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
const webhook = (type, object) => {
  const body = JSON.stringify({ id: `evt_ci_${crypto.randomUUID().replace(/-/g, "")}`, type, data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", "whsec_ci_test_secret").update(`${t}.${body}`).digest("hex");
  return fetch(`${API_URL}/functions/v1/stripe-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
};
const rpc = (fn, args = {}) => fetch(`${API_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) });
const ads = (body, ip = "198.51.100.10") => fetch(`${API_URL}/functions/v1/ads`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, "X-Forwarded-For": ip }, body: JSON.stringify(body) });
const now = Math.floor(Date.now() / 1000);
const MONTH = 31 * 24 * 3600;

// 価格と受付は管理画面の関数を経ずに直接入れる（管理画面の関数は下で別に確かめる）
psql("update public.advisory_config set accepting = false, ad_unit_per_mille = null, ad_monthly_cap = null where id = 1");

await check("移行（20261213000030）で入れた価格：3つの払い方の1か月あたり・総額・月払いとの差額。受付は停止のまま", async () => {
  const j = await (await rpc("advisory_offer")).json();
  assert.equal(j.accepting, false);
  assert.deepEqual(j.plans.map((p) => [p.plan, p.amount, p.perMonth, p.saving]), [["monthly", 22000, 22000, 0], ["semiannual", 118800, 19800, 13200], ["annual", 211200, 17600, 52800]]);
  assert.equal(j.minMonths, 3);
});

// 「価格が未設定」を確かめるため、CI のローカルのデータベースでだけ、移行で入れた価格の有効日を先へずらす（本番のデータには触れない）
psql("update public.advisory_prices set effective_from = effective_from + 3650");

await check("価格が未設定の間は、申込ページの表に数字を出さず受け付けない", async () => {
  const r = await rpc("advisory_offer");
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.accepting, false);
  assert.deepEqual(j.plans, []);
});

psql(`insert into public.advisory_prices (plan, months, amount_jpy, effective_from) values
  ('monthly', 1, 22000, current_date - 1), ('semiannual', 6, 118800, current_date - 1), ('annual', 12, 211200, current_date - 1)`);

await check("申込ページの表: 3つの払い方の1か月あたり・総額・月払いとの差額", async () => {
  const j = await (await rpc("advisory_offer")).json();
  assert.equal(j.accepting, false); // 価格がそろっても、受付を始めるまでは受け付けない
  assert.deepEqual(j.plans.map((p) => [p.plan, p.amount, p.perMonth, p.saving]), [["monthly", 22000, 22000, 0], ["semiannual", 118800, 19800, 13200], ["annual", 211200, 17600, 52800]]);
  assert.equal(j.minMonths, 3);
});

await check("契約・価格の表は一般利用者には読めない", async () => {
  for (const t of ["advisory_contracts", "advisory_prices", "advisory_invoices", "ad_placements", "ad_monthly"]) {
    const r = await fetch(`${API_URL}/rest/v1/${t}?select=*`, { headers: { apikey: ANON_KEY } });
    const body = await r.text();
    assert.ok(r.status !== 200 || body === "[]", `${t}: ${body.slice(0, 60)}`);
  }
});

await check("カード決済が使えない（本番の鍵が未承認）ときは、申込を作らない", async () => {
  psql("update public.advisory_config set accepting = true where id = 1");
  const before = psql("select count(*) from public.advisory_contracts");
  const r = await fetch(`${API_URL}/functions/v1/advisory`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ plan: "monthly", amountShown: 22000, business: "架空の楽器店", contact: "テスト 担当", email: "ci-a@example.com", locale: "ja", consent: true }),
  });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, "card_unavailable");
  assert.equal(psql("select count(*) from public.advisory_contracts"), before);
});

await check("申込: 画面の金額が今の価格と違えば作らない（price_changed）", async () => {
  const r = psql(`select private.advisory_apply(gen_random_uuid(), '198.51.100.1', 50, 'annual', 200000, '架空の工房', 'テスト', 'ci-x@example.com', 'ja', false) ->> 'result'`);
  assert.equal(r, "price_changed");
});

const apply = (plan, amount, email) =>
  JSON.parse(psql(`select private.advisory_apply(gen_random_uuid(), '198.51.100.2', 50, '${plan}', ${amount}, '架空の事業者', 'テスト 担当', '${email}', 'ja', false)::text`));
const c1 = apply("monthly", 22000, "ci-monthly@example.com");
const c2 = apply("semiannual", 118800, "ci-semi@example.com");
const c3 = apply("annual", 211200, "ci-annual@example.com");
const status = (id) => psql(`select status from public.advisory_contracts where id = '${id}'`);

await check("3つの払い方それぞれで 申込→支払い（Webhook）→有効", async () => {
  for (const [c, months, amount, n] of [[c1, 1, 22000, 1], [c2, 6, 118800, 2], [c3, 12, 211200, 3]]) {
    assert.equal(c.result, "accepted");
    assert.equal(status(c.contract_id), "applied");
    const meta = { kind: "advisory", contract_id: c.contract_id };
    let r = await webhook("checkout.session.completed", { id: `cs_ci${n}`, mode: "subscription", payment_status: "paid", customer: `cus_ci${n}`, subscription: `sub_ci${n}`, metadata: meta });
    assert.equal(r.status, 200);
    r = await webhook("invoice.paid", { id: `in_ci${n}`, customer: `cus_ci${n}`, amount_paid: amount, attempt_count: 1,
      parent: { subscription_details: { subscription: `sub_ci${n}`, metadata: meta } }, lines: { data: [{ period: { start: now, end: now + months * MONTH } }] } });
    assert.equal(r.status, 200);
    assert.equal(status(c.contract_id), "active");
    assert.equal(psql(`select count(*) from public.advisory_invoices where contract_id = '${c.contract_id}' and status = 'paid'`), "1");
  }
  // 月払いだけ最低期間（3か月）が付く
  assert.notEqual(psql(`select coalesce(min_until::text, '') from public.advisory_contracts where id = '${c1.contract_id}'`), "");
  assert.equal(psql(`select coalesce(min_until::text, '') from public.advisory_contracts where id = '${c3.contract_id}'`), "");
});

await check("同じ通知の再送は1回だけ反映する", async () => {
  const body = { id: "evt_ci_dup_1", type: "invoice.paid", data: { object: { id: "in_ci_dup", customer: "cus_ci1", amount_paid: 22000, attempt_count: 1,
    parent: { subscription_details: { subscription: "sub_ci1", metadata: { kind: "advisory", contract_id: c1.contract_id } } }, lines: { data: [{ period: { start: now, end: now + MONTH } }] } } } };
  for (let i = 0; i < 2; i++) {
    const raw = JSON.stringify(body);
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", "whsec_ci_test_secret").update(`${t}.${raw}`).digest("hex");
    const r = await fetch(`${API_URL}/functions/v1/stripe-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body: raw });
    assert.equal((await r.json()).result, i === 0 ? "applied" : "duplicate");
  }
});

await check("月払い: 最低期間より前の解約の予約は、最低期間の終わりに合わせる（記録に残る）", async () => {
  await webhook("customer.subscription.updated", { id: "sub_ci1", customer: "cus_ci1", status: "active", cancel_at: null, cancel_at_period_end: true,
    metadata: { kind: "advisory", contract_id: c1.contract_id }, items: { data: [{ current_period_start: now, current_period_end: now + MONTH, price: { unit_amount: 22000, recurring: { interval: "month", interval_count: 1 } } }] } });
  assert.equal(psql(`select count(*) from public.advisory_events where contract_id = '${c1.contract_id}' and action = 'min_term_applied'`), "1");
  // Stripe への操作は待ち行列に残る（CI は本番の形のダミー鍵なので、Stripe には送らず「失敗・やり直し待ち」になる）
  assert.equal(psql(`select op || ':' || status from public.advisory_stripe_ops where subscription = 'sub_ci1'`), "set_cancel_at:failed");
  assert.equal(status(c1.contract_id), "active");
});

await check("支払いの失敗 → 再請求中 → 自動で解約（理由: 支払いが止まった）→ 広告も止まる → 記録は残る", async () => {
  // 広告枠を付けて有効にする
  psql("update public.advisory_config set ad_unit_per_mille = 300, ad_monthly_cap = 1000 where id = 1");
  // 管理人は結合テスト（integration.mjs）が先に作っている
  const userId = psql("select user_id from public.admins limit 1");
  assert.match(userId, /^[0-9a-f-]{36}$/);
  const pl = JSON.parse(psql(`select private.ad_prepare('${c2.contract_id}', '${userId}', 'string-quartet')::text`));
  await webhook("checkout.session.completed", { id: "cs_ci_ad2", mode: "subscription", payment_status: "paid", customer: "cus_ci2", subscription: "sub_ci_ad2", metadata: { kind: "ad", contract_id: c2.contract_id, placement_id: pl.placement_id } });
  assert.equal(psql(`select status from public.ad_placements where id = '${pl.placement_id}'`), "active");

  await webhook("invoice.payment_failed", { id: "in_ci_f2", customer: "cus_ci2", amount_due: 118800, attempt_count: 1,
    parent: { subscription_details: { subscription: "sub_ci2", metadata: { kind: "advisory", contract_id: c2.contract_id } } }, lines: { data: [{ period: { start: now, end: now + 6 * MONTH } }] } });
  assert.equal(status(c2.contract_id), "payment_failed");
  // Stripe の再請求が尽きて解約になった
  await webhook("customer.subscription.deleted", { id: "sub_ci2", customer: "cus_ci2", status: "canceled", cancellation_details: { reason: "payment_failed" },
    metadata: { kind: "advisory", contract_id: c2.contract_id }, items: { data: [] } });
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${c2.contract_id}'`), "cancelled:payment_failed");
  assert.equal(psql(`select status from public.ad_placements where id = '${pl.placement_id}'`), "stopped");
  // 広告のサブスクの解約は待ち行列に入る（失敗しても記録に残り、次の通知でやり直す）
  assert.equal(psql("select op from public.advisory_stripe_ops where subscription = 'sub_ci_ad2'"), "cancel_now");
  assert.equal(psql(`select count(*) from public.advisory_invoices where contract_id = '${c2.contract_id}'`), "2");
  assert.ok(Number(psql(`select count(*) from public.advisory_events where contract_id = '${c2.contract_id}'`)) >= 4);
});

await check("お客さまがポータルで止めた（期間の終わりで解約）→ 解約・理由: お客さま・記録は残る", async () => {
  await webhook("customer.subscription.deleted", { id: "sub_ci3", customer: "cus_ci3", status: "canceled", cancellation_details: { reason: "cancellation_requested" },
    metadata: { kind: "advisory", contract_id: c3.contract_id }, items: { data: [] } });
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${c3.contract_id}'`), "cancelled:customer");
  assert.equal(psql(`select count(*) from public.advisory_invoices where contract_id = '${c3.contract_id}'`), "1");
});

await check("決済画面の期限切れ（支払われなかった申込）は「取りやめ」", async () => {
  const c = apply("monthly", 22000, "ci-expire@example.com");
  await webhook("checkout.session.expired", { id: "cs_ci_exp", mode: "subscription", payment_status: "unpaid", metadata: { kind: "advisory", contract_id: c.contract_id } });
  assert.equal(status(c.contract_id), "abandoned");
});

await check("広告: 1つの分野で1社が表示の3分の1を超えない／当たらない表示は AdSense／上限で止まる", async () => {
  const userId = psql("select user_id from public.admins limit 1");
  // 顧問が有効な2社（月払い・12か月払いのうち有効なもの）を作り直す
  const a = apply("monthly", 22000, "ci-ad-a@example.com");
  const b = apply("monthly", 22000, "ci-ad-b@example.com");
  for (const [c, n] of [[a, "a"], [b, "b"]]) {
    await webhook("checkout.session.completed", { id: `cs_ci_${n}`, mode: "subscription", payment_status: "paid", customer: `cus_ci_${n}`, subscription: `sub_ci_${n}`, metadata: { kind: "advisory", contract_id: c.contract_id } });
    const pl = JSON.parse(psql(`select private.ad_prepare('${c.contract_id}', '${userId}', 'violin-solo')::text`));
    await webhook("checkout.session.completed", { id: `cs_ci_ad${n}`, mode: "subscription", payment_status: "paid", customer: `cus_ci_${n}`, subscription: `sub_ci_ad${n}`, metadata: { kind: "ad", contract_id: c.contract_id, placement_id: pl.placement_id } });
    // 管理人として中身を登録する（auth.uid() が読む値を同じ接続の中で設定する）
    psql(`select set_config('request.jwt.claim.sub', '${userId}', false); select public.admin_ad_update('${pl.placement_id}', '{"title":"架空の店 ${n}","link_url":"https://example.com/${n}"}'::jsonb)`);
  }
  const counts = {};
  for (let i = 0; i < 90; i++) {
    const j = await (await ads({ action: "serve", category: "violin-solo" }, `198.51.100.${(i % 50) + 20}`)).json();
    const k = j.ad ? j.ad.title : "AdSense";
    counts[k] = (counts[k] ?? 0) + 1;
  }
  assert.equal(counts["架空の店 a"], 30);
  assert.equal(counts["架空の店 b"], 30);
  assert.equal(counts.AdSense, 30);
  assert.equal(psql("select served || ':' || direct from public.ad_monthly where category = 'violin-solo'"), "90:60");
});

await check("広告: 1社が同じ分野に持てるのは1枠だけ・1つの分野は最大3社", async () => {
  const userId = psql("select user_id from public.admins limit 1");
  // a 社の2つ目の枠は断る（1社は分野の表示の3分の1まで）
  const a = psql("select id from public.advisory_contracts where email = 'ci-ad-a@example.com'");
  assert.throws(() => psql(`select private.ad_prepare('${a}', '${userId}', 'violin-solo')`), /ad_already_in_category/);
  const activate = async (email, n) => {
    const c = apply("monthly", 22000, email);
    await webhook("checkout.session.completed", { id: `cs_ci_${n}`, mode: "subscription", payment_status: "paid", customer: `cus_ci_${n}`, subscription: `sub_ci_${n}`, metadata: { kind: "advisory", contract_id: c.contract_id } });
    return c.contract_id;
  };
  // 3社目は別の会社なら作れる。4社目は断る
  const c = await activate("ci-ad-c@example.com", "c");
  psql(`select private.ad_prepare('${c}', '${userId}', 'violin-solo')`);
  const d = await activate("ci-ad-d@example.com", "d");
  assert.throws(() => psql(`select private.ad_prepare('${d}', '${userId}', 'violin-solo')`), /category_full/);
});

await check("広告: クリックを数える（個人情報は保存しない）", async () => {
  const id = psql("select placement_id from public.ad_placement_monthly order by impressions desc limit 1");
  const r = await ads({ action: "click", id });
  assert.equal(r.status, 200);
  assert.equal(psql(`select clicks from public.ad_placement_monthly where placement_id = '${id}'`), "1");
});

await check("広告: 分野の形が違えば断る・許可されていない Origin は断る", async () => {
  assert.equal((await ads({ action: "serve", category: "../x" })).status, 400);
  const r = await fetch(`${API_URL}/functions/v1/ads`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://evil.example", apikey: ANON_KEY }, body: JSON.stringify({ action: "serve", category: "violin-solo" }) });
  assert.equal(r.status, 403);
});

// ── ホームページの更新サポート（月3,300円。移行 20261213000031。設計 §9） ──────────────
await check("更新サポート: 移行で入れた月額 3,300円が料金に出る。受付は停止のまま", async () => {
  const r = await rpc("support_offer");
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.amount, 3300);
  assert.equal(j.accepting, false);
  assert.equal(j.reason, "paused");
  assert.equal(j.minMonths, 0);
});

await check("更新サポート: 受付停止の間は申込を作らない（closed）", async () => {
  const before = psql("select count(*) from public.advisory_contracts");
  const r = psql(`select private.support_apply(gen_random_uuid(), '198.51.100.30', 50, 3300, '架空の店', 'テスト', 'ci-us0@example.com', 'ja', false) ->> 'result'`);
  assert.equal(r, "closed");
  assert.equal(psql("select count(*) from public.advisory_contracts"), before);
});

psql("update public.advisory_config set support_accepting = true where id = 1");
const us = JSON.parse(psql(`select private.support_apply(gen_random_uuid(), '198.51.100.31', 50, 3300, '架空の店', 'テスト 担当', 'ci-monthly@example.com', 'ja', false)::text`));

await check("更新サポート: 顧問の契約があるメールでも申し込める。月払い・3,300円・番号は US-・最低期間なし", async () => {
  assert.equal(us.result, "accepted");
  assert.match(us.contract_no, /^US-/);
  assert.equal(psql(`select service || ':' || plan || ':' || amount_jpy || ':' || coalesce(min_until::text, '') from public.advisory_contracts where id = '${us.contract_id}'`), "support:monthly:3300:");
});

await check("更新サポート: 画面の金額が違えば作らない・同じメールの2つ目は断る", async () => {
  assert.equal(psql(`select private.support_apply(gen_random_uuid(), '198.51.100.32', 50, 3000, '架空の店', 'テスト', 'ci-us2@example.com', 'ja', false) ->> 'result'`), "price_changed");
  await webhook("checkout.session.completed", { id: "cs_ci_us", mode: "subscription", payment_status: "paid", customer: "cus_ci_us", subscription: "sub_ci_us", metadata: { kind: "advisory", contract_id: us.contract_id } });
  assert.equal(status(us.contract_id), "active");
  assert.equal(psql(`select private.support_apply(gen_random_uuid(), '198.51.100.33', 50, 3300, '架空の店', 'テスト', 'ci-monthly@example.com', 'ja', false) ->> 'result'`), "already_active");
});

await check("更新サポート: 広告枠・払い方の変更は付けられない（顧問だけ）", async () => {
  const admin = psql("select user_id from public.admins limit 1");
  for (const q of [`select private.ad_prepare('${us.contract_id}', '${admin}', 'violin-solo')`, `select private.advisory_prepare_switch('${us.contract_id}', '${admin}', 'annual')`]) {
    assert.throws(() => execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-tAc", q], { stdio: "pipe" }), /not_advisory/);
  }
});

await check("更新サポート: 申込フォームの入口（Edge Function）も、カード決済が使えないときは作らない", async () => {
  const before = psql("select count(*) from public.advisory_contracts");
  const r = await fetch(`${API_URL}/functions/v1/advisory`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ service: "support", plan: "monthly", amountShown: 3300, business: "架空の店", contact: "テスト 担当", email: "ci-us3@example.com", locale: "ja", consent: true }),
  });
  assert.equal(r.status, 503);
  assert.equal(psql("select count(*) from public.advisory_contracts"), before);
});

// 後片付けはしない（CI のローカル環境は毎回作り直す）。受付は止めておく
psql("update public.advisory_config set accepting = false, support_accepting = false where id = 1");

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
