-- 楽譜ページの広告枠を Web・AI 顧問から切り離し、広告枠だけで申し込めるようにする
-- 2026-12-14 向山さんの YES／NO（claude-hub #8 の親玉の振り分け。決定 docs/decisions/0019-ad-slot-standalone-20261214.md）
-- 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」「10. 広告枠だけの申込」
-- 方針:
--   - 契約は顧問・更新サポートと同じ表 advisory_contracts に service = 'ad' で入れる（1 申込 = 1 分野 = 1 契約。番号は SA-。月払いだけ・最低期間なし）
--   - 料金は履歴の表 ad_prices（月額と月の表示回数の上限）から読む。値は未定（#50）なので行は入れない。行が無い間は受け付けない
--   - 申込と同時に Stripe Checkout（月払いのサブスク）で支払う。支払っても広告は「審査待ち」で表示しない。
--     管理人の承認（private.ad_approve。Edge Function advisory-admin の ad_approve）で初めて表示する。
--     期間は掲載を始めた日から数える（2026-12-14 向山さんの答え）。承認のとき、Stripe の次の請求日を承認の日の1か月後へ動かす（待ち行列の set_trial_end。日割りの返金・請求はしない）。
--     不合格（private.ad_reject）はサブスクを即時解約する。返金は向山さんが Stripe で行う（返金の処理は作らない）
--   - 顧問に付ける広告枠（private.ad_prepare）はもう作らない。既にある顧問付きの枠は今の条件のまま動く
-- このファイルの注意（supabase-deploy の前に向山さんの YES が要る）:
--   - advisory_contracts の service の check を付け直す（DROP CONSTRAINT → ADD CONSTRAINT。行・列のデータは消えない）
--   - advisory_stripe_ops の op の check も付け直す（DROP CONSTRAINT → ADD CONSTRAINT。set_trial_end を足すだけ。行のデータは消えない）
--   - ad_placements.unit_per_mille の NOT NULL を外す（広告枠だけの申込は単価を持たないため。データは消えない）
--   - 表・行・列を消す文は無い

-- ── 契約の種類に「広告枠だけ」を足す ────────────────────────────
alter table public.advisory_contracts drop constraint if exists advisory_contracts_service_check;
alter table public.advisory_contracts add constraint advisory_contracts_service_check check (service in ('advisory', 'support', 'ad'));
-- 広告枠だけの契約は月払いだけ（顧問だけが 6・12 か月払いを持つ）。今の check（service = 'advisory' or plan = 'monthly'）がそのまま効く
-- Stripe の操作の待ち行列に「次の請求日を動かす」を足す（広告の承認のとき）
alter table public.advisory_stripe_ops drop constraint if exists advisory_stripe_ops_op_check;
alter table public.advisory_stripe_ops add constraint advisory_stripe_ops_op_check check (op in ('set_cancel_at', 'cancel_now', 'set_trial_end'));

-- ── 設定（受付・Stripe の商品 ID） ────────────────────────────
alter table public.advisory_config add column if not exists ad_accepting boolean not null default false;
alter table public.advisory_config add column if not exists stripe_product_ad_only text
  check (stripe_product_ad_only is null or stripe_product_ad_only ~ '^prod_[A-Za-z0-9_]{1,60}$');

-- ── 料金の履歴（月額と月の表示回数の上限。行を足すだけ） ─────────────────
create table if not exists public.ad_prices (
  id uuid primary key default gen_random_uuid(),
  amount_jpy integer not null check (amount_jpy between 50 and 10000000),        -- 税込みの月額
  monthly_cap integer not null check (monthly_cap between 1000 and 10000000),    -- 1 か月の表示回数の上限
  effective_from date not null unique,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.ad_prices enable row level security;
create policy "ad_prices_admin_read" on public.ad_prices for select to authenticated using (public.is_admin());
revoke all on public.ad_prices from public, anon, authenticated;
grant select on public.ad_prices to authenticated;

-- ── 広告枠に審査と下書きを足す ─────────────────────────────────
-- review_status: null = 顧問のオプションの枠（審査なし）／waiting = 審査待ち／approved = 合格（表示）／rejected = 不合格
-- draft_*: 申込の中身。表示用の列（title・body・link_url）には、承認のときに初めて写す
alter table public.ad_placements alter column unit_per_mille drop not null;
alter table public.ad_placements add column if not exists review_status text
  check (review_status is null or review_status in ('waiting', 'approved', 'rejected'));
alter table public.ad_placements add column if not exists draft_title text check (draft_title is null or char_length(draft_title) between 1 and 60);
alter table public.ad_placements add column if not exists draft_body text check (draft_body is null or char_length(draft_body) between 1 and 140);
alter table public.ad_placements add column if not exists draft_link_url text
  check (draft_link_url is null or (char_length(draft_link_url) <= 500 and draft_link_url ~ '^https://[^\s"<>]+$'));
alter table public.ad_placements add column if not exists reject_reason text check (reject_reason is null or char_length(reject_reason) between 1 and 500);
alter table public.ad_placements add column if not exists reviewed_at timestamptz;
alter table public.ad_placements add column if not exists reviewed_by uuid references auth.users (id) on delete set null;

-- ════════════════════════════════════════════════════════
-- 料金・受付
-- ════════════════════════════════════════════════════════

-- いまの料金（今日（日本時間）までに有効になった最新の行。無ければ行なし）
create or replace function private.ad_current_price()
returns table (amount_jpy integer, monthly_cap integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.amount_jpy, p.monthly_cap from public.ad_prices p
  where p.effective_from <= (now() at time zone 'Asia/Tokyo')::date
  order by p.effective_from desc limit 1;
$$;
revoke all on function private.ad_current_price() from public, anon, authenticated;

-- 広告枠だけの申込で選べる分野（楽譜ライブラリの分野の一覧 frontend/src/data/scores/categories.ts の id と同じ。
-- _shared/advisory.ts の AD_CATEGORIES と同じ並び。食い違いは supabase/tests/advisory.test.mts が見つける）
create or replace function private.ad_categories()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['violin-solo', 'violin-piano', 'violin-duo', 'string-trio', 'string-quartet', 'string-orchestra', 'piano-chamber', 'concerto', 'viola', 'cello', 'etudes'];
$$;
revoke all on function private.ad_categories() from public, anon, authenticated;

-- 分野の枠をふさいでいる広告枠か
-- 表示中・一時停止は数える。pending は、支払い済み（契約が有効・支払いの失敗中）か、顧問のオプションの枠なら数える。
-- 支払い前の申込（広告枠だけの契約が applied）は、作ってから 1 時間以内だけ数える。
-- 決済画面の期限（30 分）を過ぎた申込が、期限切れの通知が届かないままでも分野をふさぎ続けないため（§10.2「支払い前の申込で分野がふさがる危険」）
create or replace function private.ad_holds_slot(p_status text, p_created timestamptz, p_service text, p_contract_status text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_status in ('active', 'paused')
      or (p_status = 'pending' and (p_service <> 'ad' or p_contract_status in ('active', 'payment_failed') or p_created > now() - interval '1 hour'));
$$;
revoke all on function private.ad_holds_slot(text, timestamptz, text, text) from public, anon, authenticated;

-- 分野の枠をふさいでいる広告枠の数（p_exclude の枠は数えない。承認のときの確かめ直し用）
create or replace function private.ad_category_used(p_category text, p_exclude uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.ad_placements a join public.advisory_contracts c on c.id = a.contract_id
  where a.category = p_category and a.id is distinct from p_exclude
    and private.ad_holds_slot(a.status, a.created_at, c.service, c.status);
$$;
revoke all on function private.ad_category_used(text, uuid) from public, anon, authenticated;

-- 申込ページの料金（誰でも読める）。返すのは「受付中か・月額・上限・満枠の分野」だけ（個人情報・他社の数は返さない）
create or replace function public.ad_offer()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg public.advisory_config;
  v_price record;
begin
  select * into v_cfg from public.advisory_config where id = 1;
  select * into v_price from private.ad_current_price();
  return jsonb_build_object(
    'accepting', v_cfg.ad_accepting and v_price.amount_jpy is not null,
    'reason', case when v_price.amount_jpy is null then 'prices_not_set' when not v_cfg.ad_accepting then 'paused' end,
    'amount', v_price.amount_jpy, 'monthlyCap', v_price.monthly_cap, 'portalUrl', v_cfg.portal_url,
    -- 分野ごとの前の月の表示回数（広告の位置が出た回数。数え方は規約の「表示回数とクリック数の数え方」と同じ。2026-12-14 向山さんの「はい」）。
    -- 申込ページに載せる。数えた記録が無い分野は入れない（画面は「記録なし」と出す）
    'lastMonth', to_char(date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '1 month', 'YYYY-MM'),
    'lastMonthServed', coalesce((select jsonb_object_agg(m.category, m.served)
        from public.ad_monthly m where m.month = (date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '1 month')::date), '{}'::jsonb),
    'full', coalesce((select jsonb_agg(x.category order by x.category) from (
        select a.category from public.ad_placements a join public.advisory_contracts c on c.id = a.contract_id
        where private.ad_holds_slot(a.status, a.created_at, c.service, c.status)
        group by a.category having count(*) >= 3) x), '[]'::jsonb));
end;
$$;
revoke all on function public.ad_offer() from public;
grant execute on function public.ad_offer() to anon, authenticated;

-- 料金を足す（管理画面の「料金と受付」。今日から有効な行は上書きしない。顧問・更新サポートの価格と同じ規則）
create or replace function public.admin_ad_add_price(p_amount integer, p_cap integer, p_effective_from date, p_note text default null)
returns public.ad_prices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_row public.ad_prices;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 50 or p_amount > 10000000 or p_cap is null or p_cap < 1000 or p_cap > 10000000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_effective_from is null or p_effective_from < v_today then
    raise exception 'past_effective_date' using errcode = '22023';
  end if;
  insert into public.ad_prices (amount_jpy, monthly_cap, effective_from, note, created_by)
  values (p_amount, p_cap, p_effective_from, nullif(left(coalesce(p_note, ''), 500), ''), auth.uid())
  on conflict (effective_from) do update set amount_jpy = excluded.amount_jpy, monthly_cap = excluded.monthly_cap, note = excluded.note,
    created_by = excluded.created_by, created_at = now()
    where public.ad_prices.effective_from > v_today
  returning * into v_row;
  if v_row.id is null then
    raise exception 'effective_today_locked' using errcode = '22023';
  end if;
  insert into public.advisory_events (action, data, created_by)
  values ('ad_price', jsonb_build_object('amount', p_amount, 'cap', p_cap, 'effective_from', p_effective_from), auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_ad_add_price(integer, integer, date, text) from public, anon;
grant execute on function public.admin_ad_add_price(integer, integer, date, text) to authenticated;

-- 設定を変える（広告枠だけの申込の受付を足した）
create or replace function public.admin_advisory_set_config(p_patch jsonb)
returns public.advisory_config
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.advisory_config;
  k text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('accepting', 'min_months', 'portal_url', 'ad_unit_per_mille', 'ad_monthly_cap', 'support_accepting', 'support_min_months', 'ad_accepting') then
      raise exception 'invalid_key' using errcode = '22023';
    end if;
  end loop;
  -- 受付を始めるのは、3 つの価格がそろってから
  if (p_patch ->> 'accepting')::boolean is true and (select count(*) from private.advisory_current_prices()) < 3 then
    raise exception 'prices_not_set' using errcode = '22023';
  end if;
  -- 更新サポートの受付を始めるのは、価格が入ってから
  if (p_patch ->> 'support_accepting')::boolean is true and private.support_current_price() is null then
    raise exception 'support_price_not_set' using errcode = '22023';
  end if;
  -- 広告枠だけの申込の受付を始めるのは、料金が入ってから
  if (p_patch ->> 'ad_accepting')::boolean is true and not exists (select 1 from private.ad_current_price()) then
    raise exception 'ad_price_not_set' using errcode = '22023';
  end if;
  update public.advisory_config c set
    accepting = case when p_patch ? 'accepting' then (p_patch ->> 'accepting')::boolean else c.accepting end,
    min_months = case when p_patch ? 'min_months' then (p_patch ->> 'min_months')::integer else c.min_months end,
    portal_url = case when p_patch ? 'portal_url' then nullif(btrim(p_patch ->> 'portal_url'), '') else c.portal_url end,
    ad_unit_per_mille = case when p_patch ? 'ad_unit_per_mille' then (p_patch ->> 'ad_unit_per_mille')::integer else c.ad_unit_per_mille end,
    ad_monthly_cap = case when p_patch ? 'ad_monthly_cap' then (p_patch ->> 'ad_monthly_cap')::integer else c.ad_monthly_cap end,
    support_accepting = case when p_patch ? 'support_accepting' then (p_patch ->> 'support_accepting')::boolean else c.support_accepting end,
    support_min_months = case when p_patch ? 'support_min_months' then (p_patch ->> 'support_min_months')::integer else c.support_min_months end,
    ad_accepting = case when p_patch ? 'ad_accepting' then (p_patch ->> 'ad_accepting')::boolean else c.ad_accepting end,
    updated_at = now()
  where c.id = 1
  returning * into v_row;
  insert into public.advisory_events (action, data, created_by) values ('config', p_patch, auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_advisory_set_config(jsonb) from public, anon;
grant execute on function public.admin_advisory_set_config(jsonb) to authenticated;

-- Stripe の商品 ID を覚える（広告枠だけの商品 ad_only を足した。顧問のオプションの商品 ad はそのまま）
create or replace function private.advisory_set_product(p_kind text, p_product text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.advisory_config set
    stripe_product_advisory = case when p_kind = 'advisory' then p_product else stripe_product_advisory end,
    stripe_product_ad = case when p_kind = 'ad' then p_product else stripe_product_ad end,
    stripe_product_support = case when p_kind = 'support' then p_product else stripe_product_support end,
    stripe_product_ad_only = case when p_kind = 'ad_only' then p_product else stripe_product_ad_only end,
    updated_at = now()
  where id = 1;
$$;
revoke all on function private.advisory_set_product(text, text) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- 申込（Edge Function advisory に service = 'ad' で送る）
-- ════════════════════════════════════════════════════════
-- 戻り値 result: accepted / duplicate / rate_limited / closed（受付停止・料金未設定）/ price_changed（画面の金額と今の料金が違う）/
--               category_full（その分野は 3 社で満枠）/ already_active（同じメールでその分野に枠がある）
-- 申込の中身（分野・見出し・本文・リンク先）は、表示用とは別の下書きの列に入れる。画像はフォームで受けない
create or replace function private.ad_apply(
  p_key uuid, p_ip text, p_max integer, p_category text, p_amount_shown integer,
  p_business text, p_contact text, p_email text, p_locale text,
  p_title text, p_body text, p_link text, p_test boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cfg public.advisory_config;
  v_price record;
  v_row public.advisory_contracts;
  v_pl public.ad_placements;
  v_email text := lower(btrim(p_email));
  v_no text;
begin
  select * into v_row from public.advisory_contracts c where c.idempotency_key = p_key;
  if v_row.id is not null and v_row.service <> 'ad' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if v_row.id is not null then
    return jsonb_build_object('result', 'duplicate', 'contract_id', v_row.id, 'contract_no', v_row.contract_no, 'status', v_row.status,
      'session', v_row.stripe_checkout_session, 'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy,
      'email', v_row.email, 'locale', v_row.locale);
  end if;
  -- 楽譜ライブラリの分野の一覧にある分野だけ
  if p_category is null or not (p_category = any (private.ad_categories())) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if not private.tagged_rate_ok('ad_apply', p_ip, p_max) then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into v_cfg from public.advisory_config where id = 1 for update;
  select * into v_price from private.ad_current_price();
  if not v_cfg.ad_accepting or v_price.amount_jpy is null then
    return jsonb_build_object('result', 'closed');
  end if;
  if p_amount_shown is distinct from v_price.amount_jpy then
    return jsonb_build_object('result', 'price_changed', 'amount', v_price.amount_jpy);
  end if;
  -- 同じ分野の申込・承認を順番にする（同時に申し込んでも 3 社を超えない）
  perform pg_advisory_xact_lock(hashtext('ad_category:' || p_category));
  if private.ad_category_used(p_category) >= 3 then
    return jsonb_build_object('result', 'category_full');
  end if;
  -- 1 社が同じ分野に持てるのは 1 枠だけ（会社は契約のメールで見分ける。顧問のオプションの枠も数える。数え方は満枠と同じ）
  if not p_test and exists (select 1 from public.ad_placements a join public.advisory_contracts c on c.id = a.contract_id
                            where a.category = p_category and private.ad_holds_slot(a.status, a.created_at, c.service, c.status)
                              and c.email_norm = v_email and not c.is_test) then
    return jsonb_build_object('result', 'already_active');
  end if;
  v_no := 'SA-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
  insert into public.advisory_contracts (contract_no, service, business_name, contact_name, email, email_norm, locale, plan, months, amount_jpy,
    min_until, idempotency_key, is_test)
  values (v_no, 'ad', btrim(p_business), btrim(p_contact), btrim(p_email), v_email, p_locale, 'monthly', 1, v_price.amount_jpy,
    null, p_key, coalesce(p_test, false))
  returning * into v_row;
  insert into public.ad_placements (contract_id, category, status, monthly_cap, unit_per_mille, amount_jpy, review_status,
    draft_title, draft_body, draft_link_url)
  values (v_row.id, p_category, 'pending', v_price.monthly_cap, null, v_price.amount_jpy, 'waiting',
    btrim(p_title), nullif(btrim(coalesce(p_body, '')), ''), btrim(p_link))
  returning * into v_pl;
  insert into public.advisory_events (contract_id, placement_id, action, data)
  values (v_row.id, v_pl.id, 'applied', jsonb_build_object('service', 'ad', 'plan', 'monthly', 'amount', v_price.amount_jpy,
    'cap', v_price.monthly_cap, 'category', p_category));
  return jsonb_build_object('result', 'accepted', 'contract_id', v_row.id, 'placement_id', v_pl.id, 'contract_no', v_row.contract_no,
    'status', v_row.status, 'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy, 'cap', v_pl.monthly_cap,
    'email', v_row.email, 'locale', v_row.locale, 'product', v_cfg.stripe_product_ad_only, 'min_until', null);
end;
$$;
revoke all on function private.ad_apply(uuid, text, integer, text, integer, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;

-- 決済画面を作れなかった申込は「取りやめ」にし、広告枠も止める（記録は残す）
create or replace function private.ad_apply_abandon(p_contract uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.advisory_contracts c where c.id = p_contract and c.service = 'ad') then
    return;
  end if;
  perform private.advisory_abandon(p_contract, p_reason);
  update public.ad_placements set status = 'stopped', stopped_at = now(), updated_at = now()
  where contract_id = p_contract and status = 'pending';
end;
$$;
revoke all on function private.ad_apply_abandon(uuid, text) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- 顧問のオプションの広告枠は、もう作らない（2026-12-14 向山さんの YES。関数は残して断る）
-- ════════════════════════════════════════════════════════
create or replace function private.ad_prepare(p_contract uuid, p_user uuid, p_category text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  -- 顧問のお客さまも、広告枠だけの申込（公開の申込ページ）から別に申し込む
  raise exception 'ad_option_closed' using errcode = '22023';
end;
$$;
revoke all on function private.ad_prepare(uuid, uuid, text) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- 審査（管理画面）
-- ════════════════════════════════════════════════════════

-- 合格: 分野の満枠を確かめ直し、下書きを表示用の列に写して表示を始める（支払い済み＝契約が有効なときだけ）。
-- 期間は掲載を始めた日から数えるので、Stripe の次の請求日を「今日の1か月後」へ動かす操作を待ち行列に入れ、その操作を返す
-- （Edge Function advisory-admin が実行する。失敗しても承認の記録は残り、待ち行列に残って次の Stripe の通知のときにやり直す。8 回失敗したら「要対応」）。
-- 日割りの請求・返金はしない（proration_behavior = none）。すでに払った1か月分が、掲載を始めた日から1か月分になる
create or replace function private.ad_approve(p_id uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pl public.ad_placements;
  v_c public.advisory_contracts;
  v_at bigint := extract(epoch from (now() + interval '1 month'))::bigint;
  v_ops jsonb;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_pl from public.ad_placements where id = p_id;
  if v_pl.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext('ad_category:' || v_pl.category));
  select * into v_pl from public.ad_placements where id = p_id for update;
  select * into v_c from public.advisory_contracts where id = v_pl.contract_id for update;
  if v_c.service <> 'ad' or v_pl.review_status is distinct from 'waiting' or v_pl.status <> 'pending' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if v_c.status <> 'active' then
    raise exception 'not_paid' using errcode = '22023';
  end if;
  -- 満枠の確かめ直し（数え方は申込と同じ。この枠は数えない）
  if private.ad_category_used(v_pl.category, v_pl.id) >= 3 then
    raise exception 'category_full' using errcode = '22023';
  end if;
  update public.ad_placements set
    title = draft_title, body = draft_body, link_url = draft_link_url,
    status = 'active', activated_at = now(), review_status = 'approved', reviewed_at = now(), reviewed_by = p_user, updated_at = now()
  where id = p_id
  returning * into v_pl;
  insert into public.advisory_events (contract_id, placement_id, action, data, created_by)
  values (v_c.id, p_id, 'ad_approved', jsonb_build_object('category', v_pl.category, 'next_billing_at', v_at), p_user);
  perform private.advisory_queue_op(v_c.id, p_id, 'set_trial_end', v_c.stripe_subscription, v_at);
  -- この契約の操作だけを取り出す（回数を数える）
  with due as (
    select o.id from public.advisory_stripe_ops o
    where o.subscription = v_c.stripe_subscription and o.op = 'set_trial_end' and o.status <> 'done' and o.attempts < 8
    for update skip locked
  ), upd as (
    update public.advisory_stripe_ops o set attempts = o.attempts + 1, updated_at = now()
    from due where o.id = due.id
    returning o.id, o.op, o.subscription, o.at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', upd.id, 'type', upd.op, 'subscription', upd.subscription, 'at', upd.at)), '[]'::jsonb)
    into v_ops from upd;
  return jsonb_build_object('contract_id', v_c.id, 'contract_no', v_c.contract_no, 'placement_id', v_pl.id, 'actions', v_ops);
end;
$$;
revoke all on function private.ad_approve(uuid, uuid) from public, anon, authenticated;

-- 不合格: 理由を残して枠を止め、Stripe のサブスクを即時解約する（待ち行列に入れ、その操作を返す。Edge Function advisory-admin が行う）。
-- 返金はしない（向山さんが Stripe の画面で行う）。出来事に「返金は Stripe で手動」と、支払いを特定できる情報（請求書・サブスク・顧客の ID）を残す
create or replace function private.ad_reject(p_id uuid, p_user uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pl public.ad_placements;
  v_c public.advisory_contracts;
  v_reason text := nullif(btrim(left(coalesce(p_reason, ''), 500)), '');
  v_ops jsonb;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select * into v_pl from public.ad_placements where id = p_id for update;
  if v_pl.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_c from public.advisory_contracts where id = v_pl.contract_id for update;
  if v_c.service <> 'ad' or v_pl.review_status is distinct from 'waiting' or v_pl.status <> 'pending' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  -- 支払い前（決済画面が開いたまま）の申込は断れない（決済画面の期限切れで自動で取りやめになる）
  if v_c.status not in ('active', 'payment_failed') or v_c.stripe_subscription is null then
    raise exception 'not_paid' using errcode = '22023';
  end if;
  update public.ad_placements set status = 'stopped', stopped_at = now(), review_status = 'rejected', reject_reason = v_reason,
    reviewed_at = now(), reviewed_by = p_user, updated_at = now()
  where id = p_id;
  insert into public.advisory_events (contract_id, placement_id, action, data, created_by)
  values (v_c.id, p_id, 'ad_rejected', jsonb_build_object(
    'reason', v_reason, 'refund', 'manual_stripe',
    'subscription', v_c.stripe_subscription, 'customer', v_c.stripe_customer,
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('invoice', i.stripe_invoice, 'amount', i.amount_jpy, 'paidAt', i.paid_at) order by i.created_at)
                          from public.advisory_invoices i where i.contract_id = v_c.id and i.status = 'paid'), '[]'::jsonb)), p_user);
  perform private.advisory_queue_op(v_c.id, null, 'cancel_now', v_c.stripe_subscription, null);
  -- この契約の解約の操作だけを取り出す（回数を数える。失敗しても次の通知のときにやり直す）
  with due as (
    select o.id from public.advisory_stripe_ops o
    where o.subscription = v_c.stripe_subscription and o.op = 'cancel_now' and o.status <> 'done' and o.attempts < 8
    for update skip locked
  ), upd as (
    update public.advisory_stripe_ops o set attempts = o.attempts + 1, updated_at = now()
    from due where o.id = due.id
    returning o.id, o.op, o.subscription, o.at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', upd.id, 'type', upd.op, 'subscription', upd.subscription, 'at', upd.at)), '[]'::jsonb)
    into v_ops from upd;
  return jsonb_build_object('contract_id', v_c.id, 'contract_no', v_c.contract_no, 'actions', v_ops);
end;
$$;
revoke all on function private.ad_reject(uuid, uuid, text) from public, anon, authenticated;

-- 管理人の「月の終わりで止める」（広告枠だけの契約。Stripe の cancel_at_period_end は Edge Function advisory-admin が行う）
create or replace function private.ad_cancel_prepare(p_contract uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.advisory_contracts;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_c from public.advisory_contracts where id = p_contract;
  if v_c.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_c.service <> 'ad' then
    raise exception 'not_ad' using errcode = '22023';
  end if;
  if v_c.status not in ('active', 'payment_failed') or v_c.stripe_subscription is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  return jsonb_build_object('subscription', v_c.stripe_subscription, 'contract_id', v_c.id, 'cancel_at', v_c.cancel_at);
end;
$$;
revoke all on function private.ad_cancel_prepare(uuid, uuid) from public, anon, authenticated;

create or replace function private.ad_cancel_record(p_contract uuid, p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.advisory_events (contract_id, action, data, created_by)
  values (p_contract, 'ad_admin_cancel', jsonb_build_object('at', 'period_end'), p_user);
$$;
revoke all on function private.ad_cancel_record(uuid, uuid) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- Stripe の通知の反映（20261213000028 の関数を置き換え。足したのは service = 'ad' の内側だけ）
-- ════════════════════════════════════════════════════════
--   - 決済画面の期限切れ: 広告枠だけの申込なら、広告枠も止める
--   - 解約: 広告枠だけの契約で、管理人が止めた（不合格・月の終わりで止める）ときは理由を admin にする
--   - 解約に連動して止める広告枠は、その契約に付いた枠だけ（顧問の解約で、広告枠だけの契約は止まらない）
create or replace function private.advisory_stripe(p_event_id text, p_type text, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := p ->> 'kind';
  v_c public.advisory_contracts;
  v_pl public.ad_placements;
  v_sub text := p ->> 'subscription';
  v_status text;
  v_cancel_at timestamptz;
  v_reason text;
  r record;
begin
  insert into private.stripe_events (id, type) values (p_event_id, p_type) on conflict (id) do nothing;
  if not found then
    -- 再送でも、まだ済んでいない Stripe の操作は渡す（前回の失敗のやり直し）
    return jsonb_build_object('result', 'duplicate', 'actions', private.advisory_take_ops(10));
  end if;

  -- 対象を探す: 広告枠（metadata.placement_id かサブスク ID）→ 契約（metadata.contract_id かサブスク ID）
  -- 広告枠だけの契約は、サブスクを契約に結ぶ（広告枠の stripe_subscription は使わない）ので、契約として扱う
  if (p ->> 'placement_id') ~ '^[0-9a-f-]{36}$' then
    select * into v_pl from public.ad_placements where id = (p ->> 'placement_id')::uuid for update;
  elsif v_sub is not null then
    select * into v_pl from public.ad_placements where stripe_subscription = v_sub for update;
  end if;
  if v_pl.id is null then
    if (p ->> 'contract_id') ~ '^[0-9a-f-]{36}$' then
      select * into v_c from public.advisory_contracts where id = (p ->> 'contract_id')::uuid for update;
    elsif v_sub is not null then
      select * into v_c from public.advisory_contracts where stripe_subscription = v_sub for update;
    end if;
  else
    select * into v_c from public.advisory_contracts where id = v_pl.contract_id for update;
  end if;
  if v_c.id is null then
    update private.stripe_events set result = 'unknown' where id = p_event_id;
    return jsonb_build_object('result', 'unknown', 'actions', private.advisory_take_ops(10));
  end if;

  -- ── 顧問のオプションの広告枠（今までどおり） ──
  if v_pl.id is not null then
    if v_kind = 'checkout_completed' then
      update public.ad_placements set stripe_subscription = coalesce(v_sub, stripe_subscription),
        status = case when status = 'pending' and p ->> 'paid' = 'true' then 'active' else status end,
        activated_at = case when status = 'pending' and p ->> 'paid' = 'true' then now() else activated_at end,
        updated_at = now()
      where id = v_pl.id;
    elsif v_kind = 'checkout_expired' then
      update public.ad_placements set stripe_checkout_session = null, updated_at = now() where id = v_pl.id and status = 'pending';
    elsif v_kind = 'invoice_paid' then
      insert into public.advisory_invoices (contract_id, placement_id, stripe_invoice, status, amount_jpy, attempt_count, period_start, period_end, paid_at)
      values (v_c.id, v_pl.id, p ->> 'invoice', 'paid', coalesce((p ->> 'amount')::integer, 0), coalesce((p ->> 'attempt_count')::integer, 0),
              to_timestamp((p ->> 'period_start')::bigint), to_timestamp((p ->> 'period_end')::bigint), now())
      on conflict (stripe_invoice) do update set status = 'paid', amount_jpy = excluded.amount_jpy, attempt_count = excluded.attempt_count, paid_at = now(), updated_at = now();
      -- 顧問が有効なときだけ広告を出す
      update public.ad_placements set status = case when status = 'pending' and v_c.status = 'active' then 'active' else status end,
        activated_at = case when status = 'pending' and v_c.status = 'active' then now() else activated_at end, updated_at = now()
      where id = v_pl.id;
    elsif v_kind = 'invoice_failed' then
      insert into public.advisory_invoices (contract_id, placement_id, stripe_invoice, status, amount_jpy, attempt_count, period_start, period_end)
      values (v_c.id, v_pl.id, p ->> 'invoice', 'failed', coalesce((p ->> 'amount')::integer, 0), coalesce((p ->> 'attempt_count')::integer, 0),
              to_timestamp((p ->> 'period_start')::bigint), to_timestamp((p ->> 'period_end')::bigint))
      on conflict (stripe_invoice) do update set status = case when public.advisory_invoices.status = 'paid' then 'paid' else 'failed' end,
        attempt_count = excluded.attempt_count, updated_at = now();
    elsif v_kind = 'subscription_updated' then
      if p ->> 'status' = 'unpaid' then
        perform private.advisory_queue_op(v_c.id, v_pl.id, 'cancel_now', v_sub, null);
      end if;
    elsif v_kind = 'subscription_deleted' then
      update public.ad_placements set status = 'stopped', stopped_at = coalesce(stopped_at, now()), updated_at = now() where id = v_pl.id;
      insert into public.advisory_events (contract_id, placement_id, action, data) values (v_c.id, v_pl.id, 'ad_stopped', jsonb_build_object('by', 'stripe'));
    end if;
    update private.stripe_events set result = 'applied' where id = p_event_id;
    return jsonb_build_object('result', 'applied', 'actions', private.advisory_take_ops(10));
  end if;

  -- ── 契約（顧問・更新サポート・広告枠だけ） ──
  if v_kind = 'checkout_completed' then
    update public.advisory_contracts set
      stripe_customer = coalesce(p ->> 'customer', stripe_customer),
      stripe_subscription = coalesce(v_sub, stripe_subscription),
      status = case when status = 'applied' and p ->> 'paid' = 'true' then 'active' else status end,
      updated_at = now()
    where id = v_c.id;
    insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'checkout_completed', jsonb_build_object('paid', p ->> 'paid'));

  elsif v_kind = 'checkout_expired' then
    if v_c.status = 'applied' and v_c.stripe_subscription is null then
      update public.advisory_contracts set status = 'abandoned', cancel_reason = 'abandoned', cancelled_at = now(), updated_at = now() where id = v_c.id;
      insert into public.advisory_events (contract_id, action) values (v_c.id, 'abandoned');
      -- 広告枠だけの申込: 支払われなかった枠を止め、分野の枠を空ける
      if v_c.service = 'ad' then
        for r in select * from public.ad_placements where contract_id = v_c.id and status = 'pending' for update loop
          update public.ad_placements set status = 'stopped', stopped_at = now(), updated_at = now() where id = r.id;
          insert into public.advisory_events (contract_id, placement_id, action, data) values (v_c.id, r.id, 'ad_stopped', jsonb_build_object('by', 'abandoned'));
        end loop;
      end if;
    end if;

  elsif v_kind = 'invoice_paid' then
    insert into public.advisory_invoices (contract_id, stripe_invoice, status, amount_jpy, attempt_count, period_start, period_end, paid_at)
    values (v_c.id, p ->> 'invoice', 'paid', coalesce((p ->> 'amount')::integer, 0), coalesce((p ->> 'attempt_count')::integer, 0),
            to_timestamp((p ->> 'period_start')::bigint), to_timestamp((p ->> 'period_end')::bigint), now())
    on conflict (stripe_invoice) do update set status = 'paid', amount_jpy = excluded.amount_jpy, attempt_count = excluded.attempt_count, paid_at = now(), updated_at = now();
    if v_c.status in ('applied', 'active', 'payment_failed') then
      update public.advisory_contracts set status = 'active',
        stripe_customer = coalesce(p ->> 'customer', stripe_customer),
        stripe_subscription = coalesce(v_sub, stripe_subscription),
        current_period_start = coalesce(to_timestamp((p ->> 'period_start')::bigint), current_period_start),
        current_period_end = coalesce(to_timestamp((p ->> 'period_end')::bigint), current_period_end),
        updated_at = now()
      where id = v_c.id;
      if v_c.status <> 'active' then
        insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'active', jsonb_build_object('invoice', p ->> 'invoice'));
      end if;
    end if;

  elsif v_kind = 'invoice_failed' then
    insert into public.advisory_invoices (contract_id, stripe_invoice, status, amount_jpy, attempt_count, period_start, period_end)
    values (v_c.id, p ->> 'invoice', 'failed', coalesce((p ->> 'amount')::integer, 0), coalesce((p ->> 'attempt_count')::integer, 0),
            to_timestamp((p ->> 'period_start')::bigint), to_timestamp((p ->> 'period_end')::bigint))
    on conflict (stripe_invoice) do update set status = case when public.advisory_invoices.status = 'paid' then 'paid' else 'failed' end,
      attempt_count = excluded.attempt_count, updated_at = now();
    if v_c.status in ('applied', 'active') then
      update public.advisory_contracts set status = 'payment_failed', updated_at = now() where id = v_c.id;
      insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'payment_failed', jsonb_build_object('attempt', p ->> 'attempt_count'));
    end if;

  elsif v_kind = 'subscription_updated' then
    v_status := p ->> 'status';
    v_cancel_at := case when (p ->> 'cancel_at') is not null then to_timestamp((p ->> 'cancel_at')::bigint)
                        when p ->> 'cancel_at_period_end' = 'true' then to_timestamp((p ->> 'period_end')::bigint) end;
    update public.advisory_contracts set
      stripe_subscription = coalesce(v_sub, stripe_subscription),
      stripe_customer = coalesce(p ->> 'customer', stripe_customer),
      current_period_start = coalesce(to_timestamp((p ->> 'period_start')::bigint), current_period_start),
      current_period_end = coalesce(to_timestamp((p ->> 'period_end')::bigint), current_period_end),
      cancel_at = v_cancel_at,
      status = case when status in ('cancelled', 'abandoned') then status
                    when v_status = 'past_due' or v_status = 'unpaid' then 'payment_failed'
                    when v_status = 'active' and status in ('applied', 'payment_failed') then 'active'
                    else status end,
      -- 払い方の変更の予約が効いた（新しい期間の金額・月数が予約と同じ）
      plan = case when pending_plan is not null and (p ->> 'interval_months')::integer = case pending_plan when 'monthly' then 1 when 'semiannual' then 6 else 12 end
                       and (p ->> 'unit_amount')::integer = pending_amount_jpy then pending_plan else plan end,
      months = case when pending_plan is not null and (p ->> 'interval_months')::integer = case pending_plan when 'monthly' then 1 when 'semiannual' then 6 else 12 end
                         and (p ->> 'unit_amount')::integer = pending_amount_jpy then (p ->> 'interval_months')::integer else months end,
      amount_jpy = case when pending_plan is not null and (p ->> 'interval_months')::integer = case pending_plan when 'monthly' then 1 when 'semiannual' then 6 else 12 end
                         and (p ->> 'unit_amount')::integer = pending_amount_jpy then pending_amount_jpy else amount_jpy end,
      updated_at = now()
    where id = v_c.id
    returning * into v_c;
    if v_c.pending_plan is not null and v_c.plan = v_c.pending_plan and v_c.amount_jpy = v_c.pending_amount_jpy then
      update public.advisory_contracts set pending_plan = null, pending_amount_jpy = null where id = v_c.id;
      insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'plan_switched', jsonb_build_object('plan', v_c.plan, 'amount', v_c.amount_jpy));
    end if;
    -- 月払いの最低期間より前の解約は、最低期間の終わりに合わせる（広告枠だけの契約は min_until が無いので当たらない）
    if v_cancel_at is not null and v_c.min_until is not null and v_c.status not in ('cancelled', 'abandoned')
       and v_cancel_at < (v_c.min_until::timestamp at time zone 'Asia/Tokyo') then
      perform private.advisory_queue_op(v_c.id, null, 'set_cancel_at', v_c.stripe_subscription,
        extract(epoch from (v_c.min_until::timestamp at time zone 'Asia/Tokyo'))::bigint);
      insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'min_term_applied', jsonb_build_object('requested', v_cancel_at, 'min_until', v_c.min_until));
    end if;
    -- 未払いのまま残ったら解約する（Stripe の設定が「未払いのまま」になっていても止める）
    if v_status = 'unpaid' and v_c.stripe_subscription is not null then
      perform private.advisory_queue_op(v_c.id, null, 'cancel_now', v_c.stripe_subscription, null);
    end if;

  elsif v_kind = 'subscription_deleted' then
    if v_c.status not in ('cancelled', 'abandoned') then
      v_reason := case when v_c.status = 'payment_failed' or p ->> 'reason' in ('payment_failed', 'payment_disputed') then 'payment_failed'
                       -- 広告枠だけの契約を管理人が止めた（不合格・月の終わりで止める）。Stripe の理由は API の解約でも cancellation_requested になるため先に見る
                       when v_c.service = 'ad' and exists (select 1 from public.advisory_events e where e.contract_id = v_c.id and e.action in ('ad_rejected', 'ad_admin_cancel')) then 'admin'
                       when p ->> 'reason' = 'cancellation_requested' then 'customer'
                       when exists (select 1 from public.advisory_events e where e.contract_id = v_c.id and e.action = 'admin_cancel') then 'admin'
                       else 'customer' end;
      update public.advisory_contracts set status = 'cancelled', cancelled_at = now(), cancel_reason = v_reason,
        cancel_at = coalesce(cancel_at, now()), pending_plan = null, pending_amount_jpy = null, updated_at = now()
      where id = v_c.id;
      insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'cancelled', jsonb_build_object('reason', v_reason));
    end if;
    -- 契約が終わったら、その契約に付いた広告枠を止める（顧問のオプションの枠は Stripe のサブスクも解約する）。
    -- ほかの契約（同じお客さまの広告枠だけの契約など）の枠には触れない
    for r in select * from public.ad_placements where contract_id = v_c.id and status in ('pending', 'active', 'paused') for update loop
      update public.ad_placements set status = 'stopped', stopped_at = now(), updated_at = now() where id = r.id;
      insert into public.advisory_events (contract_id, placement_id, action, data)
      values (v_c.id, r.id, 'ad_stopped', jsonb_build_object('by', case when v_c.service = 'ad' then 'contract_cancelled' else 'advisory_cancelled' end));
      if r.stripe_subscription is not null then
        perform private.advisory_queue_op(v_c.id, r.id, 'cancel_now', r.stripe_subscription, null);
      end if;
    end loop;
  end if;

  update private.stripe_events set result = 'applied' where id = p_event_id;
  return jsonb_build_object('result', 'applied', 'actions', private.advisory_take_ops(10));
end;
$$;
revoke all on function private.advisory_stripe(text, text, jsonb) from public, anon, authenticated;

-- 一覧に「審査待ちの広告枠の数」を足した（支払い済みで、まだ承認・不合格にしていない枠）
create or replace function public.admin_advisory_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'contractNo', c.contract_no, 'service', c.service, 'businessName', c.business_name, 'contactName', c.contact_name, 'email', c.email,
      'plan', c.plan, 'months', c.months, 'amount', c.amount_jpy, 'status', c.status, 'minUntil', c.min_until,
      'periodStart', c.current_period_start, 'periodEnd', c.current_period_end, 'cancelAt', c.cancel_at,
      'cancelledAt', c.cancelled_at, 'cancelReason', c.cancel_reason, 'pendingPlan', c.pending_plan, 'pendingAmount', c.pending_amount_jpy,
      'isTest', c.is_test, 'createdAt', c.created_at,
      'ads', (select count(*) from public.ad_placements a where a.contract_id = c.id and a.status in ('active', 'paused')),
      'adReview', (select count(*) from public.ad_placements a where a.contract_id = c.id and a.status = 'pending' and a.review_status = 'waiting'
                   and c.status in ('active', 'payment_failed')),
      'opsFailed', (select count(*) from public.advisory_stripe_ops o where o.contract_id = c.id and o.status = 'failed')
    ) order by c.created_at desc) from public.advisory_contracts c), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_advisory_list() from public, anon;
grant execute on function public.admin_advisory_list() to authenticated;

-- ════════════════════════════════════════════════════════
-- 管理人の「やること」（ホームの一覧。メールは送らない）
-- ════════════════════════════════════════════════════════
-- 支払い済みで確認待ちの広告枠を、ホームの「やること」に出す（確認の結果は、お支払いから3営業日以内に知らせる。決定 0019 #5）。
-- ほかの申込の「やること」の定義（admin_next_actions）は書き直さず、今の関数を private に移して包む（ほかの PR が定義を変えても食い違わない）
insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('ad_review_waiting', 'normal', '楽譜ページの広告の確認待ちがあります（お支払い済み）',
    array['リンクを開き、広告の分野・見出し・本文・リンク先を読む',
          'お支払いから3営業日以内に、合格（掲載を始める）か不合格（理由を入れる）を決める',
          '決めたら、お客さまに結果をメールで知らせる'],
    'Ad awaiting review (paid)', 'Review the ad and approve or reject within 3 business days')
on conflict (code) do update set urgency = excluded.urgency, title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

alter function public.admin_next_actions() set schema private;
alter function private.admin_next_actions() rename to admin_next_actions_base;
revoke all on function private.admin_next_actions_base() from public, anon, authenticated;

create or replace function public.admin_next_actions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(y.j order by (y.j ->> 'urgent')::boolean desc, (y.j ->> 'since')::timestamptz asc)
    from (
      select e.j from jsonb_array_elements(coalesce(private.admin_next_actions_base(), '[]'::jsonb)) as e(j)
      union all
      -- 広告枠だけの申込: 支払い済み（契約が有効・支払いの失敗中）で、確認がまだのもの。お支払いから3営業日以内に結果を知らせる
      select to_jsonb(z) from (
        select r.code, false as urgent, r.title_ja, r.steps_ja, r.title_en, r.action_en,
               c.business_name as name, c.contract_no as ref, '/admin/advisory/' as path, c.created_at as since, c.is_test
          from public.ad_placements a
          join public.advisory_contracts c on c.id = a.contract_id
          join private.next_action_rules r on r.code = 'ad_review_waiting'
         where c.service = 'ad' and c.status in ('active', 'payment_failed') and a.status = 'pending' and a.review_status = 'waiting'
      ) z
    ) y
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
