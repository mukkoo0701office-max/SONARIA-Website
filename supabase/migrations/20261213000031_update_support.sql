-- ホームページの更新サポート（月額 3,300円・税込み）を、Web・AI 顧問と同じ月額の仕組み（Stripe のサブスク）に別の商品として足す
-- 2026-12-13 向山さんの YES（claude-hub Issue #206）。ホームページ制作パッケージで作ったお客さま向け。docs/web-business/08 §8.4
-- 設計: docs/payments/ADVISORY_DESIGN.md「9. ホームページの更新サポート」
-- - 契約・支払いの履歴・出来事・Stripe の操作の待ち行列・Webhook は、顧問と同じ表と関数を使う（契約の service 列で見分ける）
-- - 価格は別の表 support_prices（行を足すだけ。月払いだけ）。顧問の価格の表と関数は変えない
-- - 受付は別の設定 support_accepting（初期は停止）。開けるのは向山さんの YES のあと
-- - 広告枠・払い方の変更は顧問だけ（更新サポートの契約には付けられない）
-- - このファイルには、表・行・列を消す文は無い（列を足す・関数を置き換える・行を足すだけ）

-- ── 契約に「どの商品か」を足す（いまある行はすべて顧問） ─────────────
alter table public.advisory_contracts add column if not exists service text not null default 'advisory'
  check (service in ('advisory', 'support'));
alter table public.advisory_contracts add constraint advisory_contracts_support_monthly check (service = 'advisory' or plan = 'monthly');

-- ── 設定（受付・最低月数・Stripe の商品 ID） ────────────────────
alter table public.advisory_config add column if not exists support_accepting boolean not null default false;
alter table public.advisory_config add column if not exists support_min_months integer not null default 0 check (support_min_months between 0 and 12);
alter table public.advisory_config add column if not exists stripe_product_support text
  check (stripe_product_support is null or stripe_product_support ~ '^prod_[A-Za-z0-9_]{1,60}$');

-- ── 価格の履歴（月払いだけ。税込みの月額） ───────────────────────
create table if not exists public.support_prices (
  id uuid primary key default gen_random_uuid(),
  amount_jpy integer not null check (amount_jpy between 50 and 10000000),
  effective_from date not null unique,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.support_prices enable row level security;
create policy "support_prices_admin_read" on public.support_prices for select to authenticated using (public.is_admin());
revoke all on public.support_prices from public, anon, authenticated;
grant select on public.support_prices to authenticated;

insert into public.support_prices (amount_jpy, effective_from, note)
values (3300, date '2026-12-13', '2026-12-13 向山さんの YES（claude-hub #206）')
on conflict (effective_from) do nothing;

-- いまの月額（今日（日本時間）までに有効になった最新の行。無ければ null）
create or replace function private.support_current_price()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select p.amount_jpy from public.support_prices p
  where p.effective_from <= (now() at time zone 'Asia/Tokyo')::date
  order by p.effective_from desc limit 1;
$$;
revoke all on function private.support_current_price() from public, anon, authenticated;

-- 申込ページの料金（誰でも読める。個人情報なし）。価格が無ければ amount は null で受け付けない
create or replace function public.support_offer()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg public.advisory_config;
  v_amount integer := private.support_current_price();
begin
  select * into v_cfg from public.advisory_config where id = 1;
  return jsonb_build_object('accepting', v_cfg.support_accepting and v_amount is not null,
    'reason', case when v_amount is null then 'prices_not_set' when not v_cfg.support_accepting then 'paused' end,
    'amount', v_amount, 'minMonths', v_cfg.support_min_months, 'portalUrl', v_cfg.portal_url);
end;
$$;
revoke all on function public.support_offer() from public;
grant execute on function public.support_offer() to anon, authenticated;

-- 価格を足す（管理画面の「料金と受付」。今日から有効な行は上書きしない。顧問の価格と同じ規則）
create or replace function public.admin_support_add_price(p_amount integer, p_effective_from date, p_note text default null)
returns public.support_prices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_row public.support_prices;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 50 or p_amount > 10000000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_effective_from is null or p_effective_from < v_today then
    raise exception 'past_effective_date' using errcode = '22023';
  end if;
  insert into public.support_prices (amount_jpy, effective_from, note, created_by)
  values (p_amount, p_effective_from, nullif(left(coalesce(p_note, ''), 500), ''), auth.uid())
  on conflict (effective_from) do update set amount_jpy = excluded.amount_jpy, note = excluded.note,
    created_by = excluded.created_by, created_at = now()
    where public.support_prices.effective_from > v_today
  returning * into v_row;
  if v_row.id is null then
    raise exception 'effective_today_locked' using errcode = '22023';
  end if;
  insert into public.advisory_events (action, data, created_by)
  values ('support_price', jsonb_build_object('amount', p_amount, 'effective_from', p_effective_from), auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_support_add_price(integer, date, text) from public, anon;
grant execute on function public.admin_support_add_price(integer, date, text) to authenticated;

-- 設定を変える（更新サポートの受付・最低月数を足した）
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
    if k not in ('accepting', 'min_months', 'portal_url', 'ad_unit_per_mille', 'ad_monthly_cap', 'support_accepting', 'support_min_months') then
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
  update public.advisory_config c set
    accepting = case when p_patch ? 'accepting' then (p_patch ->> 'accepting')::boolean else c.accepting end,
    min_months = case when p_patch ? 'min_months' then (p_patch ->> 'min_months')::integer else c.min_months end,
    portal_url = case when p_patch ? 'portal_url' then nullif(btrim(p_patch ->> 'portal_url'), '') else c.portal_url end,
    ad_unit_per_mille = case when p_patch ? 'ad_unit_per_mille' then (p_patch ->> 'ad_unit_per_mille')::integer else c.ad_unit_per_mille end,
    ad_monthly_cap = case when p_patch ? 'ad_monthly_cap' then (p_patch ->> 'ad_monthly_cap')::integer else c.ad_monthly_cap end,
    support_accepting = case when p_patch ? 'support_accepting' then (p_patch ->> 'support_accepting')::boolean else c.support_accepting end,
    support_min_months = case when p_patch ? 'support_min_months' then (p_patch ->> 'support_min_months')::integer else c.support_min_months end,
    updated_at = now()
  where c.id = 1
  returning * into v_row;
  insert into public.advisory_events (action, data, created_by) values ('config', p_patch, auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_advisory_set_config(jsonb) from public, anon;
grant execute on function public.admin_advisory_set_config(jsonb) to authenticated;

-- Stripe の商品 ID を覚える（更新サポートを足した）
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
    updated_at = now()
  where id = 1;
$$;
revoke all on function private.advisory_set_product(text, text) from public, anon, authenticated;

-- 顧問の申込（同じメールの有効な契約を数えるのは顧問の契約だけにした。更新サポートの契約があっても顧問は申し込める）
create or replace function private.advisory_apply(
  p_key uuid, p_ip text, p_max integer, p_plan text, p_amount_shown integer,
  p_business text, p_contact text, p_email text, p_locale text, p_test boolean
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
  v_email text := lower(btrim(p_email));
  v_no text;
begin
  select * into v_row from public.advisory_contracts c where c.idempotency_key = p_key;
  if v_row.id is not null and v_row.service <> 'advisory' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if v_row.id is not null then
    return jsonb_build_object('result', 'duplicate', 'contract_id', v_row.id, 'contract_no', v_row.contract_no, 'status', v_row.status,
      'session', v_row.stripe_checkout_session, 'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy,
      'email', v_row.email, 'locale', v_row.locale);
  end if;
  if not private.tagged_rate_ok('advisory', p_ip, p_max) then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into v_cfg from public.advisory_config where id = 1 for update;
  if not v_cfg.accepting or (select count(*) from private.advisory_current_prices()) < 3 then
    return jsonb_build_object('result', 'closed');
  end if;
  select * into v_price from private.advisory_current_prices() c where c.plan = p_plan;
  if v_price.plan is null then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_amount_shown is distinct from v_price.amount_jpy then
    return jsonb_build_object('result', 'price_changed', 'amount', v_price.amount_jpy);
  end if;
  if not p_test and exists (select 1 from public.advisory_contracts c where c.email_norm = v_email and c.service = 'advisory' and c.status in ('active', 'payment_failed') and not c.is_test) then
    return jsonb_build_object('result', 'already_active');
  end if;
  v_no := 'AD-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
  insert into public.advisory_contracts (contract_no, business_name, contact_name, email, email_norm, locale, plan, months, amount_jpy,
    min_until, idempotency_key, is_test)
  values (v_no, btrim(p_business), btrim(p_contact), btrim(p_email), v_email, p_locale, p_plan, v_price.months, v_price.amount_jpy,
    case when p_plan = 'monthly' and v_cfg.min_months > 0
         then ((now() at time zone 'Asia/Tokyo')::date + make_interval(months => v_cfg.min_months))::date end,
    p_key, coalesce(p_test, false))
  returning * into v_row;
  insert into public.advisory_events (contract_id, action, data) values (v_row.id, 'applied', jsonb_build_object('plan', p_plan, 'amount', v_price.amount_jpy));
  return jsonb_build_object('result', 'accepted', 'contract_id', v_row.id, 'contract_no', v_row.contract_no, 'status', v_row.status,
    'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy, 'email', v_row.email, 'locale', v_row.locale,
    'product', v_cfg.stripe_product_advisory, 'min_until', v_row.min_until);
end;
$$;
revoke all on function private.advisory_apply(uuid, text, integer, text, integer, text, text, text, text, boolean) from public, anon, authenticated;

-- 更新サポートの申込（Edge Function advisory から。顧問の申込と同じ流れ。月払いだけ・番号は US-）
create or replace function private.support_apply(
  p_key uuid, p_ip text, p_max integer, p_amount_shown integer,
  p_business text, p_contact text, p_email text, p_locale text, p_test boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cfg public.advisory_config;
  v_amount integer;
  v_row public.advisory_contracts;
  v_email text := lower(btrim(p_email));
  v_no text;
begin
  select * into v_row from public.advisory_contracts c where c.idempotency_key = p_key;
  if v_row.id is not null and v_row.service <> 'support' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if v_row.id is not null then
    return jsonb_build_object('result', 'duplicate', 'contract_id', v_row.id, 'contract_no', v_row.contract_no, 'status', v_row.status,
      'session', v_row.stripe_checkout_session, 'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy,
      'email', v_row.email, 'locale', v_row.locale);
  end if;
  if not private.tagged_rate_ok('support', p_ip, p_max) then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into v_cfg from public.advisory_config where id = 1 for update;
  v_amount := private.support_current_price();
  if not v_cfg.support_accepting or v_amount is null then
    return jsonb_build_object('result', 'closed');
  end if;
  if p_amount_shown is distinct from v_amount then
    return jsonb_build_object('result', 'price_changed', 'amount', v_amount);
  end if;
  if not p_test and exists (select 1 from public.advisory_contracts c where c.email_norm = v_email and c.service = 'support' and c.status in ('active', 'payment_failed') and not c.is_test) then
    return jsonb_build_object('result', 'already_active');
  end if;
  v_no := 'US-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
  insert into public.advisory_contracts (contract_no, service, business_name, contact_name, email, email_norm, locale, plan, months, amount_jpy,
    min_until, idempotency_key, is_test)
  values (v_no, 'support', btrim(p_business), btrim(p_contact), btrim(p_email), v_email, p_locale, 'monthly', 1, v_amount,
    case when v_cfg.support_min_months > 0
         then ((now() at time zone 'Asia/Tokyo')::date + make_interval(months => v_cfg.support_min_months))::date end,
    p_key, coalesce(p_test, false))
  returning * into v_row;
  insert into public.advisory_events (contract_id, action, data) values (v_row.id, 'applied', jsonb_build_object('service', 'support', 'plan', 'monthly', 'amount', v_amount));
  return jsonb_build_object('result', 'accepted', 'contract_id', v_row.id, 'contract_no', v_row.contract_no, 'status', v_row.status,
    'plan', v_row.plan, 'months', v_row.months, 'amount', v_row.amount_jpy, 'email', v_row.email, 'locale', v_row.locale,
    'product', v_cfg.stripe_product_support, 'min_until', v_row.min_until);
end;
$$;
revoke all on function private.support_apply(uuid, text, integer, integer, text, text, text, text, boolean) from public, anon, authenticated;

-- 払い方の変更の予約は顧問だけ（更新サポートは月払いだけ）
create or replace function private.advisory_prepare_switch(p_contract uuid, p_user uuid, p_plan text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.advisory_contracts;
  v_price record;
  v_product text;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_c from public.advisory_contracts where id = p_contract for update;
  if v_c.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_c.service <> 'advisory' then
    raise exception 'not_advisory' using errcode = '22023';
  end if;
  if v_c.status <> 'active' or v_c.stripe_subscription is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if p_plan = v_c.plan then
    raise exception 'same_plan' using errcode = '22023';
  end if;
  select * into v_price from private.advisory_current_prices() c where c.plan = p_plan;
  if v_price.plan is null then
    raise exception 'prices_not_set' using errcode = '22023';
  end if;
  select stripe_product_advisory into v_product from public.advisory_config where id = 1;
  return jsonb_build_object('subscription', v_c.stripe_subscription, 'plan', p_plan, 'months', v_price.months, 'amount', v_price.amount_jpy,
    'current_amount', v_c.amount_jpy, 'current_months', v_c.months, 'product', v_product, 'contract_id', v_c.id);
end;
$$;
revoke all on function private.advisory_prepare_switch(uuid, uuid, text) from public, anon, authenticated;

-- 広告枠は顧問の契約だけに付けられる
create or replace function private.ad_prepare(p_contract uuid, p_user uuid, p_category text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.advisory_contracts;
  v_cfg public.advisory_config;
  v_row public.ad_placements;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_category !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select * into v_c from public.advisory_contracts where id = p_contract for update;
  if v_c.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_c.service <> 'advisory' then
    raise exception 'not_advisory' using errcode = '22023';
  end if;
  if v_c.status <> 'active' then
    raise exception 'advisory_not_active' using errcode = '22023';
  end if;
  select * into v_cfg from public.advisory_config where id = 1;
  if v_cfg.ad_unit_per_mille is null or v_cfg.ad_monthly_cap is null then
    raise exception 'ad_price_not_set' using errcode = '22023';
  end if;
  -- 同じ分野の広告枠の作成を順番にする（同時に作っても 3 社を超えない）
  perform pg_advisory_xact_lock(hashtext('ad_category:' || p_category));
  -- 1 社が同じ分野に持てるのは 1 枠だけ（1 社は分野の表示の 3 分の 1 まで）。会社は契約のメールで見分ける（同じメールの別の契約も同じ会社）
  if exists (select 1 from public.ad_placements a join public.advisory_contracts c on c.id = a.contract_id
             where a.category = p_category and a.status in ('pending', 'active', 'paused') and c.email_norm = v_c.email_norm) then
    raise exception 'ad_already_in_category' using errcode = '22023';
  end if;
  if (select count(*) from public.ad_placements a where a.category = p_category and a.status in ('pending', 'active', 'paused')) >= 3 then
    raise exception 'category_full' using errcode = '22023';
  end if;
  insert into public.ad_placements (contract_id, category, monthly_cap, unit_per_mille, amount_jpy, created_by)
  values (p_contract, p_category, v_cfg.ad_monthly_cap, v_cfg.ad_unit_per_mille,
          ceil(v_cfg.ad_monthly_cap::numeric * v_cfg.ad_unit_per_mille / 1000)::integer, p_user)
  returning * into v_row;
  insert into public.advisory_events (contract_id, placement_id, action, data, created_by)
  values (p_contract, v_row.id, 'ad_created', jsonb_build_object('category', p_category, 'amount', v_row.amount_jpy, 'cap', v_row.monthly_cap), p_user);
  return jsonb_build_object('placement_id', v_row.id, 'contract_id', p_contract, 'amount', v_row.amount_jpy, 'cap', v_row.monthly_cap,
    'category', p_category, 'customer', v_c.stripe_customer, 'email', v_c.email, 'locale', v_c.locale, 'contract_no', v_c.contract_no,
    'product', v_cfg.stripe_product_ad);
end;
$$;
revoke all on function private.ad_prepare(uuid, uuid, text) from public, anon, authenticated;

-- 一覧に「どの商品か」を足した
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
      'opsFailed', (select count(*) from public.advisory_stripe_ops o where o.contract_id = c.id and o.status = 'failed')
    ) order by c.created_at desc) from public.advisory_contracts c), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_advisory_list() from public, anon;
grant execute on function public.admin_advisory_list() to authenticated;
