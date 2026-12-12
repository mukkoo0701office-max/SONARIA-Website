-- Web・AI 顧問（月額・カード）と、顧問のオプションの楽譜ページの広告枠
-- 設計: docs/payments/ADVISORY_DESIGN.md（依頼: claude-hub Issue #175、2026-12-13 運営者の指示）
-- 方針:
--   - 価格はコードに書かない。advisory_prices（履歴・行を足すだけ）と advisory_config（1 行）を管理画面の「料金」で設定する
--   - 未設定・受付停止の間は申込を受けない（private.advisory_offer が accepting = false を返す）
--   - 有効・失敗・解約は Stripe の通知（Webhook）だけで変える。手で変える操作は払い方の変更の予約と広告の停止・再開だけ
--   - 解約しても契約・請求の行は残す。削除の関数は作らない。外部キーは restrict
--   - 広告は 1 分野 3 社まで、1 社は分野の表示の 3 分の 1 まで（表示の番号 mod 3 で順番に回す）。残りは AdSense
--   - このファイルには、表・行を消す文は無い（外部キーの on delete は、消すときの扱いの宣言だけ）

-- ── 設定（1 行だけ） ─────────────────────────────────────
create table public.advisory_config (
  id integer primary key default 1 check (id = 1),
  accepting boolean not null default false,                              -- 受付中か（初期は停止中）
  min_months integer not null default 3 check (min_months between 0 and 12),  -- 月払いの最低月数（0 = なし）
  portal_url text check (portal_url is null or portal_url ~ '^https://billing\.stripe\.com/[A-Za-z0-9/_-]{1,200}$'),  -- カスタマーポータルの入口
  ad_unit_per_mille integer check (ad_unit_per_mille is null or ad_unit_per_mille between 1 and 100000),   -- 表示 1,000 回あたりの単価（円）
  ad_monthly_cap integer check (ad_monthly_cap is null or ad_monthly_cap between 1000 and 10000000),       -- 1 か月の表示回数の上限
  stripe_product_advisory text check (stripe_product_advisory is null or stripe_product_advisory ~ '^prod_[A-Za-z0-9_]{1,60}$'),
  stripe_product_ad text check (stripe_product_ad is null or stripe_product_ad ~ '^prod_[A-Za-z0-9_]{1,60}$'),
  updated_at timestamptz not null default now()
);
insert into public.advisory_config (id) values (1);

-- ── 価格の履歴（払い方ごと。1 期間の請求額） ──────────────────────
create table public.advisory_prices (
  id uuid primary key default gen_random_uuid(),
  plan text not null check (plan in ('monthly', 'semiannual', 'annual')),
  months integer not null,
  amount_jpy integer not null check (amount_jpy between 50 and 10000000),  -- 税込み。1 期間（1・6・12 か月）の請求額
  effective_from date not null,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (plan, effective_from),
  check ((plan = 'monthly' and months = 1) or (plan = 'semiannual' and months = 6) or (plan = 'annual' and months = 12))
);

-- ── 契約 ─────────────────────────────────────────────
create table public.advisory_contracts (
  id uuid primary key default gen_random_uuid(),
  contract_no text not null unique,                                      -- お客さまに見せる番号（AD-YYMMDD-XXXX）
  business_name text not null check (char_length(business_name) between 1 and 120),  -- 管理画面だけで使う
  contact_name text not null check (char_length(contact_name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 254),
  locale text not null check (locale in ('ja', 'en', 'de', 'fr', 'es', 'it')),
  plan text not null check (plan in ('monthly', 'semiannual', 'annual')),
  months integer not null check (months in (1, 6, 12)),
  amount_jpy integer not null check (amount_jpy between 50 and 10000000),  -- 申込時の 1 期間の金額（スナップショット）
  min_until date,                                                        -- 月払いの最低期間の終わり（この日より前には解約にならない）
  status text not null default 'applied' check (status in ('applied', 'active', 'payment_failed', 'cancelled', 'abandoned')),
  stripe_customer text check (stripe_customer is null or stripe_customer ~ '^cus_[A-Za-z0-9_]+$'),
  stripe_subscription text unique check (stripe_subscription is null or stripe_subscription ~ '^sub_[A-Za-z0-9_]+$'),
  stripe_checkout_session text check (stripe_checkout_session is null or stripe_checkout_session ~ '^cs_[A-Za-z0-9_]+$'),
  current_period_start timestamptz,
  current_period_end timestamptz,                                        -- 次の更新日
  cancel_at timestamptz,                                                 -- 解約が決まっている日（期間の終わり・最低期間の終わり）
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or cancel_reason in ('customer', 'payment_failed', 'admin', 'abandoned')),
  pending_plan text check (pending_plan is null or pending_plan in ('monthly', 'semiannual', 'annual')),  -- 次の期間から切り替える払い方
  pending_amount_jpy integer check (pending_amount_jpy is null or pending_amount_jpy between 50 and 10000000),
  email_norm text not null check (char_length(email_norm) between 3 and 254),
  idempotency_key uuid not null unique,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index advisory_contracts_status_idx on public.advisory_contracts (status, created_at desc);
create index advisory_contracts_email_idx on public.advisory_contracts (email_norm);

-- ── 支払いの履歴（Stripe の請求書 1 件 = 1 行。顧問と広告の両方） ─────────────
create table public.advisory_invoices (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.advisory_contracts (id) on delete restrict,
  placement_id uuid,                                                     -- 広告枠の請求なら広告枠（下で外部キーを付ける）
  stripe_invoice text not null unique check (stripe_invoice ~ '^in_[A-Za-z0-9_]+$'),
  status text not null check (status in ('paid', 'failed')),
  amount_jpy integer not null check (amount_jpy >= 0),
  attempt_count integer not null default 0,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index advisory_invoices_contract_idx on public.advisory_invoices (contract_id, created_at desc);

-- ── 出来事の記録（契約の状態の変化・設定の変更） ─────────────────────
create table public.advisory_events (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid references public.advisory_contracts (id) on delete restrict,  -- null = 設定の変更
  placement_id uuid,
  action text not null check (char_length(action) between 1 and 40),
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index advisory_events_contract_idx on public.advisory_events (contract_id, created_at desc);

-- ── 広告枠（顧問のオプション） ──────────────────────────────────
create table public.ad_placements (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.advisory_contracts (id) on delete restrict,
  category text not null check (category ~ '^[a-z0-9-]{1,40}$'),        -- 楽譜ライブラリの分野（frontend/src/data/scores/categories.ts の id）
  status text not null default 'pending' check (status in ('pending', 'active', 'paused', 'stopped')),
  monthly_cap integer not null check (monthly_cap between 1000 and 10000000),     -- 作った時点の上限（スナップショット）
  unit_per_mille integer not null check (unit_per_mille between 1 and 100000),    -- 作った時点の単価
  amount_jpy integer not null check (amount_jpy between 50 and 100000000),        -- 月額 = 上限 / 1,000 × 単価（切り上げ）
  title text check (title is null or char_length(title) between 1 and 60),
  body text check (body is null or char_length(body) between 1 and 140),
  link_url text check (link_url is null or (char_length(link_url) <= 500 and link_url ~ '^https://[^\s"<>]+$')),
  image_path text check (image_path is null or image_path ~ '^[a-f0-9-]{36}/[A-Za-z0-9_-]{1,60}\.(png|jpg|jpeg|webp)$'),
  stripe_subscription text unique check (stripe_subscription is null or stripe_subscription ~ '^sub_[A-Za-z0-9_]+$'),
  stripe_checkout_session text check (stripe_checkout_session is null or stripe_checkout_session ~ '^cs_[A-Za-z0-9_]+$'),
  activated_at timestamptz,
  stopped_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ad_placements_serve_idx on public.ad_placements (category, status, created_at, id);
alter table public.advisory_invoices add constraint advisory_invoices_placement_fk foreign key (placement_id) references public.ad_placements (id) on delete restrict;
alter table public.advisory_events add constraint advisory_events_placement_fk foreign key (placement_id) references public.ad_placements (id) on delete restrict;

-- 月ごと・分野ごとの楽譜ページの表示回数（served = 枠を出した回数。direct = 直販の広告を出した回数）
create table public.ad_monthly (
  month date not null,
  category text not null check (category ~ '^[a-z0-9-]{1,40}$'),
  served bigint not null default 0,
  direct bigint not null default 0,
  primary key (month, category)
);
-- 月ごと・広告枠ごとの表示回数とクリック数
create table public.ad_placement_monthly (
  month date not null,
  placement_id uuid not null references public.ad_placements (id) on delete restrict,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  primary key (month, placement_id)
);

-- ── 読める人（管理人だけ。価格の履歴は公開しない。公開は advisory_offer の集計だけ） ─────────
alter table public.advisory_config enable row level security;
alter table public.advisory_prices enable row level security;
alter table public.advisory_contracts enable row level security;
alter table public.advisory_invoices enable row level security;
alter table public.advisory_events enable row level security;
alter table public.ad_placements enable row level security;
alter table public.ad_monthly enable row level security;
alter table public.ad_placement_monthly enable row level security;
create policy "advisory_config_admin_read" on public.advisory_config for select to authenticated using (public.is_admin());
create policy "advisory_prices_admin_read" on public.advisory_prices for select to authenticated using (public.is_admin());
create policy "advisory_contracts_admin_read" on public.advisory_contracts for select to authenticated using (public.is_admin());
create policy "advisory_invoices_admin_read" on public.advisory_invoices for select to authenticated using (public.is_admin());
create policy "advisory_events_admin_read" on public.advisory_events for select to authenticated using (public.is_admin());
create policy "ad_placements_admin_read" on public.ad_placements for select to authenticated using (public.is_admin());
create policy "ad_monthly_admin_read" on public.ad_monthly for select to authenticated using (public.is_admin());
create policy "ad_placement_monthly_admin_read" on public.ad_placement_monthly for select to authenticated using (public.is_admin());
revoke all on public.advisory_config, public.advisory_prices, public.advisory_contracts, public.advisory_invoices, public.advisory_events,
  public.ad_placements, public.ad_monthly, public.ad_placement_monthly from public, anon, authenticated;
grant select on public.advisory_config, public.advisory_prices, public.advisory_contracts, public.advisory_invoices, public.advisory_events,
  public.ad_placements, public.ad_monthly, public.ad_placement_monthly to authenticated;

-- ── 広告の画像（公開のバケット。書き込みは管理人だけ。消す権限は作らない） ─────────────
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('ad-creatives', 'ad-creatives', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];
    if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'ad_creatives_admin_insert') then
      execute $p$create policy "ad_creatives_admin_insert" on storage.objects for insert to authenticated
               with check (bucket_id = 'ad-creatives' and public.is_admin())$p$;
    end if;
  end if;
end;
$$;

-- ════════════════════════════════════════════════════════
-- 価格・受付
-- ════════════════════════════════════════════════════════

-- いまの価格（払い方ごとに、今日（日本時間）までに有効になった最新の行）
create or replace function private.advisory_current_prices()
returns table (plan text, months integer, amount_jpy integer)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (p.plan) p.plan, p.months, p.amount_jpy
  from public.advisory_prices p
  where p.effective_from <= (now() at time zone 'Asia/Tokyo')::date
  order by p.plan, p.effective_from desc;
$$;
revoke all on function private.advisory_current_prices() from public, anon, authenticated;

-- 申込ページの表（誰でも読める。個人情報なし）
-- accepting = 受付中・3 つの価格がそろっている。どちらかが欠けたら plans は空（数字を出さない）
-- 1 か月あたり = 総額 / 月数（円未満は四捨五入）。差額 = 月払いを同じ月数続けた額 − 総額
create or replace function public.advisory_offer()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg public.advisory_config;
  v_monthly integer;
  v_count integer;
  v_plans jsonb;
begin
  select * into v_cfg from public.advisory_config where id = 1;
  select count(*)::integer into v_count from private.advisory_current_prices();
  if v_count < 3 then
    return jsonb_build_object('accepting', false, 'reason', 'prices_not_set', 'plans', '[]'::jsonb, 'minMonths', v_cfg.min_months, 'portalUrl', v_cfg.portal_url);
  end if;
  select c.amount_jpy into v_monthly from private.advisory_current_prices() c where c.plan = 'monthly';
  select jsonb_agg(jsonb_build_object(
      'plan', c.plan, 'months', c.months, 'amount', c.amount_jpy,
      'perMonth', round(c.amount_jpy::numeric / c.months)::integer,
      'saving', v_monthly * c.months - c.amount_jpy
    ) order by c.months)
    into v_plans from private.advisory_current_prices() c;
  return jsonb_build_object('accepting', v_cfg.accepting, 'reason', case when v_cfg.accepting then null else 'paused' end,
    'plans', v_plans, 'minMonths', v_cfg.min_months, 'portalUrl', v_cfg.portal_url);
end;
$$;
revoke all on function public.advisory_offer() from public;
grant execute on function public.advisory_offer() to anon, authenticated;

-- 価格を足す（管理画面の「料金」。今日から有効な行は上書きしない。price_items と同じ規則）
create or replace function public.admin_advisory_add_price(p_plan text, p_amount integer, p_effective_from date, p_note text default null)
returns public.advisory_prices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_row public.advisory_prices;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_plan not in ('monthly', 'semiannual', 'annual') or p_amount is null or p_amount < 50 or p_amount > 10000000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_effective_from is null or p_effective_from < v_today then
    raise exception 'past_effective_date' using errcode = '22023';
  end if;
  insert into public.advisory_prices (plan, months, amount_jpy, effective_from, note, created_by)
  values (p_plan, case p_plan when 'monthly' then 1 when 'semiannual' then 6 else 12 end, p_amount, p_effective_from,
          nullif(left(coalesce(p_note, ''), 500), ''), auth.uid())
  on conflict (plan, effective_from) do update set amount_jpy = excluded.amount_jpy, note = excluded.note,
    created_by = excluded.created_by, created_at = now()
    where public.advisory_prices.effective_from > v_today
  returning * into v_row;
  if v_row.id is null then
    raise exception 'effective_today_locked' using errcode = '22023';
  end if;
  insert into public.advisory_events (action, data, created_by)
  values ('price', jsonb_build_object('plan', p_plan, 'amount', p_amount, 'effective_from', p_effective_from), auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_advisory_add_price(text, integer, date, text) from public, anon;
grant execute on function public.admin_advisory_add_price(text, integer, date, text) to authenticated;

-- 設定を変える（受付・最低月数・ポータルの入口・広告の単価と上限）。指定したキーだけ変える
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
    if k not in ('accepting', 'min_months', 'portal_url', 'ad_unit_per_mille', 'ad_monthly_cap') then
      raise exception 'invalid_key' using errcode = '22023';
    end if;
  end loop;
  -- 受付を始めるのは、3 つの価格がそろってから
  if (p_patch ->> 'accepting')::boolean is true and (select count(*) from private.advisory_current_prices()) < 3 then
    raise exception 'prices_not_set' using errcode = '22023';
  end if;
  update public.advisory_config c set
    accepting = case when p_patch ? 'accepting' then (p_patch ->> 'accepting')::boolean else c.accepting end,
    min_months = case when p_patch ? 'min_months' then (p_patch ->> 'min_months')::integer else c.min_months end,
    portal_url = case when p_patch ? 'portal_url' then nullif(btrim(p_patch ->> 'portal_url'), '') else c.portal_url end,
    ad_unit_per_mille = case when p_patch ? 'ad_unit_per_mille' then (p_patch ->> 'ad_unit_per_mille')::integer else c.ad_unit_per_mille end,
    ad_monthly_cap = case when p_patch ? 'ad_monthly_cap' then (p_patch ->> 'ad_monthly_cap')::integer else c.ad_monthly_cap end,
    updated_at = now()
  where c.id = 1
  returning * into v_row;
  insert into public.advisory_events (action, data, created_by) values ('config', p_patch, auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_advisory_set_config(jsonb) from public, anon;
grant execute on function public.admin_advisory_set_config(jsonb) to authenticated;

-- Stripe の商品 ID を覚える（関数が初回に作って保存する。秘密ではない）
create or replace function private.advisory_set_product(p_kind text, p_product text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.advisory_config set
    stripe_product_advisory = case when p_kind = 'advisory' then p_product else stripe_product_advisory end,
    stripe_product_ad = case when p_kind = 'ad' then p_product else stripe_product_ad end,
    updated_at = now()
  where id = 1;
$$;
revoke all on function private.advisory_set_product(text, text) from public, anon, authenticated;

-- 送信元ごとの回数の制限（申込・広告で別に数える。IP はソルト付きハッシュだけ保存）
create or replace function private.tagged_rate_ok(p_tag text, p_ip text, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_hits integer;
  v_bucket timestamptz := date_trunc('hour', now());
begin
  select encode(sha256(convert_to(p_tag || ':' || coalesce(p_ip, '') || st.value, 'UTF8')), 'hex') into v_hash
    from private.settings st where st.key = 'rate_limit_salt';
  insert into private.rate_limits as rl (ip_hash, bucket, hits) values (v_hash, v_bucket, 1)
    on conflict (ip_hash, bucket) do update set hits = rl.hits + 1
    returning rl.hits into v_hits;
  return v_hits <= p_max;
end;
$$;
revoke all on function private.tagged_rate_ok(text, text, integer) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- 申込（Edge Function advisory から）
-- ════════════════════════════════════════════════════════
-- 戻り値 result: accepted / duplicate（同じ送信 ID の再送）/ rate_limited / closed（受付停止・価格未設定）/
--               price_changed（画面の金額と今の価格が違う）/ already_active（同じメールで有効な契約がある）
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
  if not p_test and exists (select 1 from public.advisory_contracts c where c.email_norm = v_email and c.status in ('active', 'payment_failed') and not c.is_test) then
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

-- 決済画面の ID を契約に結ぶ（申込の直後）
create or replace function private.advisory_attach_checkout(p_contract uuid, p_session text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.advisory_contracts set stripe_checkout_session = p_session, updated_at = now()
  where id = p_contract and status = 'applied';
$$;
revoke all on function private.advisory_attach_checkout(uuid, text) from public, anon, authenticated;

-- 決済画面を作れなかった申込は「取りやめ」にする（記録は残す）
create or replace function private.advisory_abandon(p_contract uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.advisory_contracts set status = 'abandoned', cancel_reason = 'abandoned', cancelled_at = now(), updated_at = now()
  where id = p_contract and status = 'applied';
  insert into public.advisory_events (contract_id, action, data) values (p_contract, 'abandoned', jsonb_build_object('reason', left(coalesce(p_reason, ''), 300)));
end;
$$;
revoke all on function private.advisory_abandon(uuid, text) from public, anon, authenticated;

-- ── Stripe への操作の待ち行列（最低期間の適用・解約）。失敗しても記録に残り、次の通知のときにやり直す ─────────
create table public.advisory_stripe_ops (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid references public.advisory_contracts (id) on delete restrict,
  placement_id uuid references public.ad_placements (id) on delete restrict,
  op text not null check (op in ('set_cancel_at', 'cancel_now')),
  subscription text not null check (subscription ~ '^sub_[A-Za-z0-9_]+$'),
  at bigint,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  attempts integer not null default 0,
  last_error text check (last_error is null or char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index advisory_stripe_ops_due_idx on public.advisory_stripe_ops (status, created_at) where status <> 'done';
alter table public.advisory_stripe_ops enable row level security;
create policy "advisory_stripe_ops_admin_read" on public.advisory_stripe_ops for select to authenticated using (public.is_admin());
revoke all on public.advisory_stripe_ops from public, anon, authenticated;
grant select on public.advisory_stripe_ops to authenticated;

-- 1 回に試す上限（これを超えた失敗は管理画面に「要対応」として残す）
create or replace function private.advisory_queue_op(p_contract uuid, p_placement uuid, p_op text, p_sub text, p_at bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_sub is null then
    return;
  end if;
  -- 同じサブスクへの同じ操作がまだ済んでいなければ、増やさない
  if exists (select 1 from public.advisory_stripe_ops o where o.subscription = p_sub and o.op = p_op and o.status <> 'done'
             and o.at is not distinct from p_at) then
    return;
  end if;
  insert into public.advisory_stripe_ops (contract_id, placement_id, op, subscription, at) values (p_contract, p_placement, p_op, p_sub, p_at);
end;
$$;
revoke all on function private.advisory_queue_op(uuid, uuid, text, text, bigint) from public, anon, authenticated;

-- まだ済んでいない操作を取り出す（古い順・試した回数が 8 回未満）。取り出すたびに回数を数える
create or replace function private.advisory_take_ops(p_limit integer)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with due as (
    select o.id from public.advisory_stripe_ops o
    where o.status <> 'done' and o.attempts < 8
    order by o.created_at
    limit p_limit
    for update skip locked
  ), upd as (
    update public.advisory_stripe_ops o set attempts = o.attempts + 1, updated_at = now()
    from due where o.id = due.id
    returning o.id, o.op, o.subscription, o.at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', upd.id, 'type', upd.op, 'subscription', upd.subscription, 'at', upd.at)), '[]'::jsonb) from upd;
$$;
revoke all on function private.advisory_take_ops(integer) from public, anon, authenticated;

create or replace function private.advisory_finish_op(p_id uuid, p_ok boolean, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.advisory_stripe_ops set status = case when p_ok then 'done' else 'failed' end,
    last_error = case when p_ok then null else left(coalesce(p_error, ''), 300) end, updated_at = now()
  where id = p_id;
$$;
revoke all on function private.advisory_finish_op(uuid, boolean, text) from public, anon, authenticated;

-- ════════════════════════════════════════════════════════
-- Stripe の通知の反映（Edge Function stripe-webhook から）
-- ════════════════════════════════════════════════════════
-- p は関数が通知から取り出した値（_shared/advisory.ts の advisoryChangeFromEvent）。
-- 戻り値: { result, actions: [...] }。actions は関数が Stripe に対して行う操作
--   { type: 'set_cancel_at', subscription, at }   月払いの最低期間より前の解約を、最低期間の終わりに合わせる
--   { type: 'cancel_now', subscription }          未払いのまま残ったサブスク・顧問の解約に連動した広告のサブスクを解約する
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

  -- 対象を探す: 広告枠（metadata.placement_id かサブスク ID）→ 顧問（metadata.contract_id かサブスク ID）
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

  -- ── 広告枠 ──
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

  -- ── 顧問 ──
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
    -- 月払いの最低期間より前の解約は、最低期間の終わりに合わせる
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
                       when p ->> 'reason' = 'cancellation_requested' then 'customer'
                       when exists (select 1 from public.advisory_events e where e.contract_id = v_c.id and e.action = 'admin_cancel') then 'admin'
                       else 'customer' end;
      update public.advisory_contracts set status = 'cancelled', cancelled_at = now(), cancel_reason = v_reason,
        cancel_at = coalesce(cancel_at, now()), pending_plan = null, pending_amount_jpy = null, updated_at = now()
      where id = v_c.id;
      insert into public.advisory_events (contract_id, action, data) values (v_c.id, 'cancelled', jsonb_build_object('reason', v_reason));
    end if;
    -- 顧問が終わったら広告も止める（Stripe のサブスクも解約する）
    for r in select * from public.ad_placements where contract_id = v_c.id and status in ('pending', 'active', 'paused') for update loop
      update public.ad_placements set status = 'stopped', stopped_at = now(), updated_at = now() where id = r.id;
      insert into public.advisory_events (contract_id, placement_id, action, data) values (v_c.id, r.id, 'ad_stopped', jsonb_build_object('by', 'advisory_cancelled'));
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

-- ════════════════════════════════════════════════════════
-- 管理画面
-- ════════════════════════════════════════════════════════

-- 一覧（新しい順）。事業者名は管理画面だけで使う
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
      'id', c.id, 'contractNo', c.contract_no, 'businessName', c.business_name, 'contactName', c.contact_name, 'email', c.email,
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

-- 詳細（支払いの履歴・出来事・広告枠）
create or replace function public.admin_advisory_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.advisory_contracts;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_c from public.advisory_contracts where id = p_id;
  if v_c.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'contract', to_jsonb(v_c) - 'idempotency_key' - 'email_norm',
    'invoices', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at desc) from public.advisory_invoices i where i.contract_id = p_id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from public.advisory_events e where e.contract_id = p_id), '[]'::jsonb),
    'ads', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from public.ad_placements a where a.contract_id = p_id), '[]'::jsonb),
    'stripeOps', coalesce((select jsonb_agg(to_jsonb(o) order by o.created_at desc) from public.advisory_stripe_ops o where o.contract_id = p_id), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_advisory_detail(uuid) from public, anon;
grant execute on function public.admin_advisory_detail(uuid) to authenticated;

-- 払い方の変更を予約する（今の期間の終わりから）。Stripe の操作は Edge Function が行い、成功したら記録する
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

create or replace function private.advisory_record_switch(p_contract uuid, p_user uuid, p_plan text, p_amount integer, p_schedule text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.advisory_contracts set pending_plan = p_plan, pending_amount_jpy = p_amount, updated_at = now() where id = p_contract;
  insert into public.advisory_events (contract_id, action, data, created_by)
  values (p_contract, 'switch_scheduled', jsonb_build_object('plan', p_plan, 'amount', p_amount, 'schedule', p_schedule), p_user);
end;
$$;
revoke all on function private.advisory_record_switch(uuid, uuid, text, integer, text) from public, anon, authenticated;

-- ── 広告枠 ─────────────────────────────────────────────
-- 作る（顧問が有効な契約だけ。1 分野 3 社まで）。月額 = 上限 / 1,000 × 単価（切り上げ）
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

create or replace function private.ad_attach_checkout(p_placement uuid, p_session text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ad_placements set stripe_checkout_session = p_session, updated_at = now() where id = p_placement and status = 'pending';
$$;
revoke all on function private.ad_attach_checkout(uuid, text) from public, anon, authenticated;

-- 決済画面を作れなかった広告枠は止める（記録は残す）
create or replace function private.ad_abandon(p_placement uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ad_placements set status = 'stopped', stopped_at = now(), updated_at = now() where id = p_placement and status = 'pending';
$$;
revoke all on function private.ad_abandon(uuid) from public, anon, authenticated;

-- 中身を変える（画像・文・リンク）・止める・再開する。止めた広告枠は表示から外れる（支払いは Stripe の側で続く）
create or replace function public.admin_ad_update(p_id uuid, p_patch jsonb)
returns public.ad_placements
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.ad_placements;
  k text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('title', 'body', 'link_url', 'image_path', 'status') then
      raise exception 'invalid_key' using errcode = '22023';
    end if;
  end loop;
  select * into v_row from public.ad_placements where id = p_id for update;
  if v_row.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_patch ? 'status' and not ((v_row.status = 'active' and p_patch ->> 'status' = 'paused') or (v_row.status = 'paused' and p_patch ->> 'status' = 'active')) then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  update public.ad_placements a set
    title = case when p_patch ? 'title' then nullif(btrim(p_patch ->> 'title'), '') else a.title end,
    body = case when p_patch ? 'body' then nullif(btrim(p_patch ->> 'body'), '') else a.body end,
    link_url = case when p_patch ? 'link_url' then nullif(btrim(p_patch ->> 'link_url'), '') else a.link_url end,
    image_path = case when p_patch ? 'image_path' then nullif(btrim(p_patch ->> 'image_path'), '') else a.image_path end,
    status = coalesce(p_patch ->> 'status', a.status),
    updated_at = now()
  where a.id = p_id
  returning * into v_row;
  insert into public.advisory_events (contract_id, placement_id, action, data, created_by) values (v_row.contract_id, p_id, 'ad_updated', p_patch, auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_ad_update(uuid, jsonb) from public, anon;
grant execute on function public.admin_ad_update(uuid, jsonb) to authenticated;

-- 値段を決めるための数字（前月・今月の楽譜ページの表示回数、広告枠ごとの表示回数とクリック数）
create or replace function public.admin_ad_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_this date := date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
  v_prev date := (date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '1 month')::date;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'thisMonth', v_this, 'prevMonth', v_prev,
    'categories', coalesce((select jsonb_agg(jsonb_build_object('month', m.month, 'category', m.category, 'served', m.served, 'direct', m.direct)
                       order by m.month desc, m.category) from public.ad_monthly m where m.month in (v_this, v_prev)), '[]'::jsonb),
    'placements', coalesce((select jsonb_agg(jsonb_build_object('month', s.month, 'placementId', s.placement_id, 'impressions', s.impressions, 'clicks', s.clicks)
                       order by s.month desc) from public.ad_placement_monthly s), '[]'::jsonb),
    'config', (select jsonb_build_object('unitPerMille', c.ad_unit_per_mille, 'monthlyCap', c.ad_monthly_cap) from public.advisory_config c where c.id = 1),
    -- AdSense の実績は API が未接続のため返さない（推定の数字を作らない）
    'adsense', jsonb_build_object('connected', false));
end;
$$;
revoke all on function public.admin_ad_stats() from public, anon;
grant execute on function public.admin_ad_stats() to authenticated;

-- ════════════════════════════════════════════════════════
-- 楽譜ページへの配信（Edge Function ads から）
-- ════════════════════════════════════════════════════════
-- その月・その分野の表示の番号 n を進め、k = n mod 3 番目の広告枠（古い順）が今月の上限に達していなければ返す。
-- それ以外は null（画面は AdSense を出す）。これで 1 社は分野の表示の 3 分の 1 まで、同じ分野の会社の表示回数はそろう
create or replace function private.ad_serve(p_category text, p_ip text, p_max integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
  v_n bigint;
  v_pl public.ad_placements;
  v_used bigint;
begin
  if p_category !~ '^[a-z0-9-]{1,40}$' then
    return null;
  end if;
  if not private.tagged_rate_ok('ads', p_ip, p_max) then
    return null;
  end if;
  insert into public.ad_monthly as m (month, category, served) values (v_month, p_category, 1)
    on conflict (month, category) do update set served = m.served + 1
    returning m.served - 1 into v_n;
  select a.* into v_pl
  from public.ad_placements a
  join public.advisory_contracts c on c.id = a.contract_id and c.status = 'active'
  where a.category = p_category and a.status = 'active'
    and a.title is not null and a.link_url is not null
  order by a.activated_at nulls last, a.created_at, a.id
  offset (v_n % 3) limit 1;
  if v_pl.id is null then
    return null;
  end if;
  -- 今月の上限に達していたら、この表示は AdSense に回す
  select s.impressions into v_used from public.ad_placement_monthly s where s.month = v_month and s.placement_id = v_pl.id for update;
  if coalesce(v_used, 0) >= v_pl.monthly_cap then
    return null;
  end if;
  insert into public.ad_placement_monthly as s (month, placement_id, impressions) values (v_month, v_pl.id, 1)
    on conflict (month, placement_id) do update set impressions = s.impressions + 1;
  update public.ad_monthly set direct = direct + 1 where month = v_month and category = p_category;
  return jsonb_build_object('id', v_pl.id, 'title', v_pl.title, 'body', v_pl.body, 'link', v_pl.link_url, 'image', v_pl.image_path);
end;
$$;
revoke all on function private.ad_serve(text, text, integer) from public, anon, authenticated;

create or replace function private.ad_click(p_placement uuid, p_ip text, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
begin
  if not private.tagged_rate_ok('adclick', p_ip, p_max) then
    return false;
  end if;
  update public.ad_placement_monthly set clicks = clicks + 1 where month = v_month and placement_id = p_placement;
  return found;
end;
$$;
revoke all on function private.ad_click(uuid, text, integer) from public, anon, authenticated;
