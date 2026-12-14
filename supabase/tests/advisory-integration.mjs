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
// 顧問のオプションの広告枠は 2026-12-14 から新しく作れない（決定 0019）。「既にある枠」を確かめるため、CI のローカルのデータベースにだけ直接入れる
const legacyAd = (contractId, category) =>
  psql(`insert into public.ad_placements (contract_id, category, monthly_cap, unit_per_mille, amount_jpy) values ('${contractId}', '${category}', 1000, 300, 300) returning id`);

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
  // 既にある顧問のオプションの枠（今の条件のまま動く）
  const pl = { placement_id: legacyAd(c2.contract_id, "string-quartet") };
  assert.match(pl.placement_id, /^[0-9a-f-]{36}$/);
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
    const pl = { placement_id: legacyAd(c.contract_id, "violin-solo") };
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

await check("広告: 顧問のオプションの広告枠はもう作れない（ad_option_closed。顧問のお客さまも広告枠だけの申込から申し込む）", async () => {
  const userId = psql("select user_id from public.admins limit 1");
  const a = psql("select id from public.advisory_contracts where email = 'ci-ad-a@example.com'");
  const before = psql("select count(*) from public.ad_placements");
  assert.throws(() => execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-tAc", `select private.ad_prepare('${a}', '${userId}', 'piano-chamber')`], { stdio: "pipe" }), /ad_option_closed/);
  assert.equal(psql("select count(*) from public.ad_placements"), before);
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

await check("更新サポート: 広告枠・払い方の変更は付けられない（広告枠は誰にも付けない・払い方の変更は顧問だけ）", async () => {
  const admin = psql("select user_id from public.admins limit 1");
  for (const [q, re] of [[`select private.ad_prepare('${us.contract_id}', '${admin}', 'violin-solo')`, /ad_option_closed/],
                         [`select private.advisory_prepare_switch('${us.contract_id}', '${admin}', 'annual')`, /not_advisory/]]) {
    assert.throws(() => execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-tAc", q], { stdio: "pipe" }), re);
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

// ── 楽譜ページの広告枠だけの申込（決定 0019。移行 20261214000036。設計 §10） ──────────────
const ADMIN = psql("select user_id from public.admins limit 1");
const psqlAll = (q) => execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-tAc", q], { encoding: "utf8", stdio: "pipe" }).trim().split("\n").map((x) => x.trim()).filter(Boolean);
// 管理人として呼ぶ（auth.uid() が読む値を同じ接続の中で設定する）。最後の結果の行を返す
// 広告枠の合格（Edge Function advisory-admin の ad_approve が呼ぶ関数）。戻りに Stripe へ行う操作（次の請求日を動かす）が入る
const approveAd = (id) => JSON.parse(psql(`select private.ad_approve('${id}', '${ADMIN}')::text`));
const placementOf = (id) => JSON.parse(psql(`select to_jsonb(p)::text from public.ad_placements p where p.id = '${id}'`));
const asAdmin = (q) => psqlAll(`select set_config('request.jwt.claim.sub', '${ADMIN}', false); ${q}`).at(-1);
let adIp = 0;
const adApply = (o = {}) => {
  const v = { category: "violin-piano", amount: 5500, email: "ci-sa1@example.com", title: "架空の店の広告", body: "架空の本文", link: "https://example.com/sa", test: false, ...o };
  const body = v.body === null ? "null" : `'${v.body}'`;
  return JSON.parse(psql(`select private.ad_apply(gen_random_uuid(), '198.51.100.${100 + (adIp++ % 100)}', 50, '${v.category}', ${v.amount}, '架空の楽器店', 'テスト 担当',
    '${v.email}', 'ja', '${v.title}', ${body}, '${v.link}', ${v.test})::text`));
};
const adStatus = (placementId) => psql(`select status || ':' || coalesce(review_status, '') from public.ad_placements where id = '${placementId}'`);
// 楽譜ページの表示を n 回呼んで、出た直販の広告の見出しを返す（出なければ AdSense）
const serveTitles = async (category, n) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = await (await ads({ action: "serve", category }, `203.0.113.${(i % 50) + 10}`)).json();
    out.push(j.ad ? j.ad.title : null);
  }
  return out;
};
const payAd = async (contractId, n) => {
  const meta = { kind: "advisory", contract_id: contractId, service: "ad" };
  let r = await webhook("checkout.session.completed", { id: `cs_ci_sa${n}`, mode: "subscription", payment_status: "paid", customer: `cus_ci_sa${n}`, subscription: `sub_ci_sa${n}`, metadata: meta });
  assert.equal(r.status, 200);
  r = await webhook("invoice.paid", { id: `in_ci_sa${n}`, customer: `cus_ci_sa${n}`, amount_paid: 5500, attempt_count: 1,
    parent: { subscription_details: { subscription: `sub_ci_sa${n}`, metadata: meta } }, lines: { data: [{ period: { start: now, end: now + MONTH } }] } });
  assert.equal(r.status, 200);
};

await check("広告枠だけ: 料金が無い間は、受付中にしても受け付けない（申込ページに数字を出さない・closed・受付を始められない）", async () => {
  let j = await (await rpc("ad_offer")).json();
  assert.equal(j.accepting, false);
  assert.equal(j.reason, "prices_not_set");
  assert.equal(j.amount, null);
  assert.deepEqual(j.full, []);
  assert.throws(() => asAdmin(`select public.admin_advisory_set_config('{"ad_accepting": true}'::jsonb)`), /ad_price_not_set/);
  psql("update public.advisory_config set ad_accepting = true where id = 1");
  const before = psql("select count(*) from public.advisory_contracts");
  assert.equal(adApply().result, "closed");
  assert.equal(psql("select count(*) from public.advisory_contracts"), before);
  psql("update public.advisory_config set ad_accepting = false where id = 1");
});

// 料金はまだ決まっていない（#50）。CI のローカルのデータベースにだけ仮の値を入れる
psql("insert into public.ad_prices (amount_jpy, monthly_cap, effective_from, note) values (5500, 3000, current_date - 1, 'CI の仮の値')");

await check("広告枠だけ: 料金があっても受付停止の間は closed。申込ページは月額と上限だけを出す", async () => {
  const j = await (await rpc("ad_offer")).json();
  assert.equal(j.accepting, false);
  assert.equal(j.reason, "paused");
  assert.equal(j.amount, 5500);
  assert.equal(j.monthlyCap, 3000);
  assert.equal(adApply().result, "closed");
  // 料金の改定は行を足すだけ（今日より前の日付は断る）。先の日付の料金は、その日まで今の料金に効かない
  asAdmin("select public.admin_ad_add_price(6600, 3000, current_date + 30, 'CI')");
  assert.throws(() => asAdmin("select public.admin_ad_add_price(6600, 3000, current_date - 3, 'CI')"), /past_effective_date/);
  assert.equal((await (await rpc("ad_offer")).json()).amount, 5500);
  // 料金の表は一般利用者には読めない
  const r = await fetch(`${API_URL}/rest/v1/ad_prices?select=*`, { headers: { apikey: ANON_KEY } });
  const body = await r.text();
  assert.ok(r.status !== 200 || body === "[]", body.slice(0, 60));
});

await check("広告枠だけ: 受付を始める → 申込フォームの入口（Edge Function）は、カード決済が使えないときは作らない", async () => {
  asAdmin(`select public.admin_advisory_set_config('{"ad_accepting": true}'::jsonb)`);
  assert.equal((await (await rpc("ad_offer")).json()).accepting, true);
  const before = psql("select count(*) from public.advisory_contracts");
  const r = await fetch(`${API_URL}/functions/v1/advisory`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ service: "ad", amountShown: 5500, business: "架空の店", contact: "テスト 担当", email: "ci-sa0@example.com", locale: "ja", consent: true,
      category: "violin-piano", title: "架空の広告", body: "架空の本文", link: "https://example.com/" }),
  });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, "card_unavailable");
  assert.equal(psql("select count(*) from public.advisory_contracts"), before);
});

await check("広告枠だけ: 画面の金額が今の料金と違えば作らない（price_changed）", async () => {
  const r = adApply({ amount: 5000 });
  assert.equal(r.result, "price_changed");
  assert.equal(r.amount, 5500);
});

const sa1 = adApply();
await check("広告枠だけ: 申込 → 契約（SA-・月払い・最低期間なし）と、審査待ちの枠（中身は下書きだけ）。支払い前は表示しない", async () => {
  assert.equal(sa1.result, "accepted");
  assert.match(sa1.contract_no, /^SA-/);
  assert.equal(psql(`select service || ':' || plan || ':' || months || ':' || amount_jpy || ':' || status || ':' || coalesce(min_until::text, '') from public.advisory_contracts where id = '${sa1.contract_id}'`),
    "ad:monthly:1:5500:applied:");
  assert.equal(adStatus(sa1.placement_id), "pending:waiting");
  assert.equal(psql(`select coalesce(title, '-') || ':' || draft_title || ':' || draft_link_url || ':' || monthly_cap || ':' || amount_jpy from public.ad_placements where id = '${sa1.placement_id}'`),
    "-:架空の店の広告:https://example.com/sa:3000:5500");
  assert.deepEqual(await serveTitles("violin-piano", 3), [null, null, null]);
});

await check("広告枠だけ: 支払い（Webhook）で契約は有効。枠は審査待ちのままで表示しない。管理画面の一覧に審査待ちが出る", async () => {
  await payAd(sa1.contract_id, 1);
  assert.equal(status(sa1.contract_id), "active");
  assert.equal(adStatus(sa1.placement_id), "pending:waiting");
  assert.equal(psql(`select stripe_subscription || ':' || coalesce((select a.stripe_subscription from public.ad_placements a where a.id = '${sa1.placement_id}'), '') from public.advisory_contracts where id = '${sa1.contract_id}'`), "sub_ci_sa1:");
  assert.deepEqual(await serveTitles("violin-piano", 3), [null, null, null]);
  const list = JSON.parse(asAdmin("select public.admin_advisory_list()::text"));
  const row = list.find((x) => x.id === sa1.contract_id);
  assert.equal(row.service, "ad");
  assert.equal(row.adReview, 1);
  assert.equal(row.ads, 0);
});

await check("広告枠だけ: 管理人の承認で下書きが表示用に写り、楽譜ページに出る（分野の表示の3分の1）。2回目の承認は断る", async () => {
  // 確認待ちは、管理人のホームの「やること」に出る（承認すると消える）
  const refNo = psql(`select c.contract_no from public.advisory_contracts c join public.ad_placements a on a.contract_id = c.id where a.id = '${sa1.placement_id}'`);
  const todo = () => JSON.parse(asAdmin("select public.admin_next_actions()::text")).filter((x) => x.code === "ad_review_waiting" && x.ref === refNo);
  assert.equal(todo().length, 1);
  assert.equal(todo()[0].path, "/admin/advisory/");
  const t0 = Math.floor(Date.now() / 1000);
  const ap = approveAd(sa1.placement_id);
  assert.equal(todo().length, 0);
  const pl = placementOf(sa1.placement_id);
  assert.equal(pl.status, "active");
  assert.equal(pl.review_status, "approved");
  assert.equal(pl.title, "架空の店の広告");
  assert.equal(pl.link_url, "https://example.com/sa");
  const t = await serveTitles("violin-piano", 3);
  assert.equal(t.filter((x) => x === "架空の店の広告").length, 1);
  assert.equal(t.filter((x) => x === null).length, 2);
  // 期間は掲載を始めた日から数える: 次の請求日を「承認の日の1か月後」へ動かす操作が待ち行列に入り、返る（日割りはしない）
  assert.equal(ap.actions.length, 1);
  assert.equal(ap.actions[0].type, "set_trial_end");
  assert.match(ap.actions[0].subscription, /^sub_/);
  const month = 28 * 86400;
  assert.ok(ap.actions[0].at >= t0 + month && ap.actions[0].at <= t0 + 32 * 86400, "承認の日の1か月後");
  assert.equal(psql(`select op || ':' || status from public.advisory_stripe_ops where placement_id = '${sa1.placement_id}'`), "set_trial_end:pending");
  assert.throws(() => psql(`select private.ad_approve('${sa1.placement_id}', '${ADMIN}')`), /invalid_state/);
  assert.throws(() => psql(`select private.ad_approve('${sa1.placement_id}', '00000000-0000-0000-0000-000000000009')`), /not_admin/);
});

await check("広告枠だけ: 支払いの失敗中は表示から外れ、支払われたら戻る", async () => {
  const meta = { kind: "advisory", contract_id: sa1.contract_id };
  await webhook("invoice.payment_failed", { id: "in_ci_sa1f", customer: "cus_ci_sa1", amount_due: 5500, attempt_count: 1,
    parent: { subscription_details: { subscription: "sub_ci_sa1", metadata: meta } }, lines: { data: [{ period: { start: now + MONTH, end: now + 2 * MONTH } }] } });
  assert.equal(status(sa1.contract_id), "payment_failed");
  assert.deepEqual(await serveTitles("violin-piano", 3), [null, null, null]);
  await webhook("invoice.paid", { id: "in_ci_sa1f", customer: "cus_ci_sa1", amount_paid: 5500, attempt_count: 2,
    parent: { subscription_details: { subscription: "sub_ci_sa1", metadata: meta } }, lines: { data: [{ period: { start: now + MONTH, end: now + 2 * MONTH } }] } });
  assert.equal(status(sa1.contract_id), "active");
  assert.equal((await serveTitles("violin-piano", 3)).filter((x) => x === "架空の店の広告").length, 1);
});

await check("広告枠だけ: 同じお客さまの顧問が解約になっても、広告枠だけの契約は止まらない", async () => {
  const c = apply("monthly", 22000, "ci-sa1@example.com");
  assert.equal(c.result, "accepted");
  await webhook("checkout.session.completed", { id: "cs_ci_sa1adv", mode: "subscription", payment_status: "paid", customer: "cus_ci_sa1", subscription: "sub_ci_sa1adv", metadata: { kind: "advisory", contract_id: c.contract_id } });
  assert.equal(status(c.contract_id), "active");
  await webhook("customer.subscription.deleted", { id: "sub_ci_sa1adv", customer: "cus_ci_sa1", status: "canceled", cancellation_details: { reason: "cancellation_requested" },
    metadata: { kind: "advisory", contract_id: c.contract_id }, items: { data: [] } });
  assert.equal(status(c.contract_id), "cancelled");
  assert.equal(status(sa1.contract_id), "active");
  assert.equal(adStatus(sa1.placement_id), "active:approved");
  assert.equal(psql("select count(*) from public.advisory_stripe_ops where subscription = 'sub_ci_sa1' and op <> 'set_trial_end'"), "0");
});

await check("広告枠だけ: 管理人の「月の終わりで止める」→ 期間の終わりの解約の通知で解約（理由: 管理人）・枠は止まる・その月の分は返さない", async () => {
  // 顧問の契約には使えない（月の終わりで止める操作は広告枠だけの契約）
  const adv = psql("select id from public.advisory_contracts where service = 'advisory' and status = 'active' limit 1");
  assert.throws(() => psqlAll(`select private.ad_cancel_prepare('${adv}', '${ADMIN}')`), /not_ad/);
  const p = JSON.parse(psql(`select private.ad_cancel_prepare('${sa1.contract_id}', '${ADMIN}')::text`));
  assert.equal(p.subscription, "sub_ci_sa1");
  // Stripe の cancel_at_period_end は Edge Function が行う（CI は Stripe につながないので、記録と通知だけを確かめる）
  psql(`select private.ad_cancel_record('${sa1.contract_id}', '${ADMIN}')`);
  await webhook("customer.subscription.updated", { id: "sub_ci_sa1", customer: "cus_ci_sa1", status: "active", cancel_at: null, cancel_at_period_end: true,
    metadata: { kind: "advisory", contract_id: sa1.contract_id }, items: { data: [{ current_period_start: now + MONTH, current_period_end: now + 2 * MONTH, price: { unit_amount: 5500, recurring: { interval: "month", interval_count: 1 } } }] } });
  assert.equal(psql(`select status || ':' || (cancel_at is not null) from public.advisory_contracts where id = '${sa1.contract_id}'`), "active:true");
  // 最低期間が無いので、解約日を動かす操作は入らない
  assert.equal(psql("select count(*) from public.advisory_stripe_ops where subscription = 'sub_ci_sa1' and op <> 'set_trial_end'"), "0");
  await webhook("customer.subscription.deleted", { id: "sub_ci_sa1", customer: "cus_ci_sa1", status: "canceled", cancellation_details: { reason: "cancellation_requested" },
    metadata: { kind: "advisory", contract_id: sa1.contract_id }, items: { data: [] } });
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${sa1.contract_id}'`), "cancelled:admin");
  assert.equal(adStatus(sa1.placement_id), "stopped:approved");
  assert.deepEqual(await serveTitles("violin-piano", 3), [null, null, null]);
  assert.equal(psql(`select count(*) from public.advisory_invoices where contract_id = '${sa1.contract_id}' and status = 'paid'`), "2");
});

await check("広告枠だけ: お客さまがポータルで止めた解約は、理由: お客さま", async () => {
  const c = adApply({ category: "viola", email: "ci-sa3@example.com" });
  await payAd(c.contract_id, 3);
  await webhook("customer.subscription.deleted", { id: "sub_ci_sa3", customer: "cus_ci_sa3", status: "canceled", cancellation_details: { reason: "cancellation_requested" },
    metadata: { kind: "advisory", contract_id: c.contract_id }, items: { data: [] } });
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${c.contract_id}'`), "cancelled:customer");
  assert.equal(adStatus(c.placement_id), "stopped:waiting");
});

await check("広告枠だけ: 不合格 → 枠は止まり表示しない・Stripe のサブスクの即時解約が待ち行列に入る・返金は Stripe で手動（記録に支払いの情報）", async () => {
  const c = adApply({ category: "cello", email: "ci-sa2@example.com", title: "架空の不合格の広告", body: null });
  assert.equal(c.result, "accepted");
  assert.equal(psql(`select coalesce(draft_body, '-') from public.ad_placements where id = '${c.placement_id}'`), "-");
  // 支払い前は断れない（決済画面の期限切れで自動で取りやめになる）
  assert.throws(() => psqlAll(`select private.ad_reject('${c.placement_id}', '${ADMIN}', '架空の理由')`), /not_paid/);
  await payAd(c.contract_id, 2);
  assert.throws(() => psqlAll(`select private.ad_reject('${c.placement_id}', '${ADMIN}', '  ')`), /invalid/);
  const r = JSON.parse(psql(`select private.ad_reject('${c.placement_id}', '${ADMIN}', '架空の理由（リンク先が開けない）')::text`));
  assert.equal(r.actions.length, 1);
  assert.equal(r.actions[0].type, "cancel_now");
  assert.equal(r.actions[0].subscription, "sub_ci_sa2");
  assert.equal(adStatus(c.placement_id), "stopped:rejected");
  assert.equal(psql(`select reject_reason from public.ad_placements where id = '${c.placement_id}'`), "架空の理由（リンク先が開けない）");
  assert.equal(psql(`select data ->> 'refund' || ':' || (data -> 'invoices' -> 0 ->> 'invoice') || ':' || (data ->> 'subscription') from public.advisory_events
    where placement_id = '${c.placement_id}' and action = 'ad_rejected'`), "manual_stripe:in_ci_sa2:sub_ci_sa2");
  assert.equal(psql("select op || ':' || status from public.advisory_stripe_ops where subscription = 'sub_ci_sa2'"), "cancel_now:pending");
  assert.deepEqual(await serveTitles("cello", 3), [null, null, null]);
  assert.throws(() => psql(`select private.ad_approve('${c.placement_id}', '${ADMIN}')`), /invalid_state/);
  // Stripe の解約の通知で契約も解約（理由: 管理人）
  await webhook("customer.subscription.deleted", { id: "sub_ci_sa2", customer: "cus_ci_sa2", status: "canceled", cancellation_details: { reason: "cancellation_requested" },
    metadata: { kind: "advisory", contract_id: c.contract_id }, items: { data: [] } });
  assert.equal(psql(`select status || ':' || cancel_reason from public.advisory_contracts where id = '${c.contract_id}'`), "cancelled:admin");
});

await check("広告枠だけ: 1つの分野は3社まで・同じ会社は1枠まで。満枠は申込ページに出る。決済画面の期限切れで枠が空く", async () => {
  const xs = ["ci-sa-x1@example.com", "ci-sa-x2@example.com", "ci-sa-x3@example.com"].map((email) => adApply({ category: "string-trio", email }));
  for (const x of xs) assert.equal(x.result, "accepted");
  assert.equal(adApply({ category: "string-trio", email: "ci-sa-x1@example.com" }).result, "category_full");
  assert.deepEqual((await (await rpc("ad_offer")).json()).full, ["string-trio"]);
  // 支払われなかった申込（決済画面の期限切れ）は取りやめ・枠も止まり、分野が空く
  await webhook("checkout.session.expired", { id: "cs_ci_sa_x3", mode: "subscription", payment_status: "unpaid", metadata: { kind: "advisory", contract_id: xs[2].contract_id } });
  assert.equal(status(xs[2].contract_id), "abandoned");
  assert.equal(adStatus(xs[2].placement_id), "stopped:waiting");
  assert.deepEqual((await (await rpc("ad_offer")).json()).full, []);
  // 同じ会社（同じメール）が同じ分野にもう1枠は断る。別の分野なら申し込める
  assert.equal(adApply({ category: "string-trio", email: "ci-sa-x1@example.com" }).result, "already_active");
  assert.equal(adApply({ category: "string-orchestra", email: "ci-sa-x1@example.com" }).result, "accepted");
  assert.equal(adApply({ category: "string-trio", email: "ci-sa-x4@example.com" }).result, "accepted");
});

await check("広告枠だけ: 支払い前の申込が1時間を過ぎると満枠に数えない（期限切れの通知が届かなくても分野がふさがらない）。支払い済みの審査待ちは数える", async () => {
  // piano-chamber に3社。1社は支払い済み（審査待ち）、2社は支払い前
  const paid = adApply({ category: "piano-chamber", email: "ci-sa-h1@example.com" });
  await payAd(paid.contract_id, "h1");
  const u1 = adApply({ category: "piano-chamber", email: "ci-sa-h2@example.com" });
  const u2 = adApply({ category: "piano-chamber", email: "ci-sa-h3@example.com" });
  assert.equal(adApply({ category: "piano-chamber", email: "ci-sa-h4@example.com" }).result, "category_full");
  // 支払い前の2社を「作ってから1時間を過ぎた」ことにする（CI のローカルのデータベースだけ。期限切れの通知は送らない）
  assert.ok((await (await rpc("ad_offer")).json()).full.includes("piano-chamber"));
  psql(`update public.ad_placements set created_at = now() - interval '61 minutes' where id in ('${u1.placement_id}', '${u2.placement_id}')`);
  // 前の確認の string-trio は3社のまま。piano-chamber は満枠の一覧から外れる
  assert.deepEqual((await (await rpc("ad_offer")).json()).full, ["string-trio"]);
  // 支払い済みの審査待ちは古くても数える
  psql(`update public.ad_placements set created_at = now() - interval '3 hours' where id = '${paid.placement_id}'`);
  assert.equal(psql("select private.ad_category_used('piano-chamber')"), "1");
  // 同じ会社の判定も同じ数え方（1時間を過ぎた支払い前の申込があっても、同じメールで申し込み直せる）
  assert.equal(adApply({ category: "piano-chamber", email: "ci-sa-h2@example.com" }).result, "accepted");
  assert.equal(adApply({ category: "piano-chamber", email: "ci-sa-h4@example.com" }).result, "accepted");
  // 承認の確かめ直しも同じ数え方: 3社がふさいでいても、承認する枠そのものは数えない
  assert.equal(psql("select private.ad_category_used('piano-chamber')"), "3");
  approveAd(paid.placement_id);
  assert.equal(placementOf(paid.placement_id).status, "active");
});

await check("広告枠だけ: 申込ページの提示に、分野ごとの前の月の表示回数が入る（数えた記録が無い分野は入らない）", async () => {
  psql(`insert into public.ad_monthly (month, category, served) values ((date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '1 month')::date, 'cello', 4321)
        on conflict (month, category) do update set served = 4321`);
  const j = await (await rpc("ad_offer")).json();
  assert.match(j.lastMonth, /^\d{4}-\d{2}$/);
  assert.equal(j.lastMonthServed.cello, 4321);
  assert.equal(j.lastMonthServed["no-such-category"], undefined);
});

await check("広告枠だけ: 楽譜ライブラリの分野の一覧に無い分野は断る", async () => {
  for (const c of ["piano-solo", "flute-solo"]) {
    assert.throws(() => psqlAll(`select private.ad_apply(gen_random_uuid(), '198.51.100.250', 50, '${c}', 5500, '架空の店', 'テスト', 'ci-sa-z@example.com', 'ja', '架空', null, 'https://example.com/', false)`), /invalid/);
  }
});

// 後片付けはしない（CI のローカル環境は毎回作り直す）。受付は止めておく
psql("update public.advisory_config set accepting = false, support_accepting = false, ad_accepting = false where id = 1");

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
