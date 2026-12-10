-- ホームページ制作の販売（キャンペーン枠・仮受付・カードのみ）
-- 設計: docs/web-business/02-pricing-campaign.md（§2.1〜2.9）、決定: docs/decisions/0013-web-service-redesign-20261210.md
-- 方針:
--   - 申込は submissions（kind = 'web_order'）に入れ、枠は web_campaign_slots に 1 件ずつ持つ。独立した案件管理は作らない
--   - 価格の正本は web_campaign_tiers。申込の金額は枠のスナップショット（web_campaign_slots.price_jpy）で固定する
--   - 枠の割り当ては 1 つの関数（private.accept_web_order）の中で、キャンペーンの行をロックして行う（同時の申込でも定員を超えない）
--   - 画面で示した段階・価格とサーバーで選んだ段階・価格が違えば、申込を作らずに price_changed を返す
--   - 公開するのは集計だけ（public.web_campaign_status。個人情報なし）。表はどれも管理人だけが読める
--   - 仮受付は 7 日。管理人が 1 回だけ延長できる。期限切れは毎時の定期処理（.github/workflows/web-campaign-expire.yml）と、
--     申込の受付時・管理画面の表示時にも行う。表示用の集計は期限を過ぎた仮受付を数えない（定期処理の遅れで人数がずれない）
--   - Web 制作の支払いはカードのみ。銀行振込の請求はトリガーで作れないようにする（受付関数・管理画面のどこから来ても止まる）
--   - テスト送信（is_test）の枠は、定員・公開の人数に数えない
--   - 初期状態は「停止中」。Stripe の本番化と利用規約の公開のあと、運営者が管理画面の「料金」で受付を始める

-- ── 申込の種類に web_order を足す ──────────────────────────────
alter table public.submissions drop constraint if exists submissions_kind_check;
alter table public.submissions add constraint submissions_kind_check
  check (kind in ('lesson', 'bowing', 'recording', 'performance_quote', 'teacher_application', 'contact', 'web_order'));

-- ── キャンペーン ─────────────────────────────────────────
create table public.web_campaigns (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  status text not null check (status in ('open', 'paused', 'closed')),
  hold_days integer not null default 7 check (hold_days between 1 and 30),
  updated_at timestamptz not null default now()
);

-- 段階（第1期・第2期・通常）。価格を変えるときは行を書き換えず、新しい行を足して古い行を閉じる（active = false）
create table public.web_campaign_tiers (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  campaign text not null references public.web_campaigns (id),
  sort integer not null,
  label_ja text not null check (char_length(label_ja) between 1 and 40),
  label_en text not null check (char_length(label_en) between 1 and 40),
  price_jpy integer not null check (price_jpy between 1 and 10000000),
  capacity integer check (capacity is null or capacity between 0 and 1000),  -- null = 上限なし（通常価格）
  active boolean not null default true,
  closed_at timestamptz,
  updated_at timestamptz not null default now()
);
-- 同じ順番の有効な段階は 1 つだけ
create unique index web_campaign_tiers_one_active_per_sort on public.web_campaign_tiers (campaign, sort) where active;

-- 申込ごとの枠
create table public.web_campaign_slots (
  id uuid primary key default gen_random_uuid(),
  -- 申込を削除（ゴミ箱から完全削除・テストデータの削除）したら枠も消える。支払いのある申込は削除できない（payments が restrict）
  submission_id uuid not null unique references public.submissions (id) on delete cascade,
  tier_id text not null references public.web_campaign_tiers (id),
  price_jpy integer not null check (price_jpy between 1 and 10000000),  -- 割り当てた時点の価格（スナップショット）
  email_norm text not null check (char_length(email_norm) between 3 and 254),  -- 小文字・前後の空白を除いたメール（二重申込の検出）
  status text not null check (status in ('held', 'confirmed', 'expired', 'withdrawn', 'cancelled', 'consumed')),
  held_until timestamptz,
  extended boolean not null default false,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index web_campaign_slots_tier_idx on public.web_campaign_slots (tier_id, status);
create index web_campaign_slots_held_idx on public.web_campaign_slots (held_until) where status = 'held';
-- 同じメールで有効な枠は 1 つだけ（テスト送信は除く）
create unique index web_slots_one_active_per_email on public.web_campaign_slots (email_norm)
  where status in ('held', 'confirmed') and not is_test;

-- キャンペーン全体の操作の履歴（停止・再開・定員・価格）。枠ごとの操作は案件の対応記録（case_activities）に残す
create table public.web_campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign text not null references public.web_campaigns (id),
  action text not null check (action in ('status', 'capacity', 'price')),
  data jsonb not null default '{}'::jsonb,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.web_campaigns enable row level security;
alter table public.web_campaign_tiers enable row level security;
alter table public.web_campaign_slots enable row level security;
alter table public.web_campaign_events enable row level security;
create policy "web_campaigns_admin_read" on public.web_campaigns for select to authenticated using (public.is_admin());
create policy "web_campaign_tiers_admin_read" on public.web_campaign_tiers for select to authenticated using (public.is_admin());
create policy "web_campaign_slots_admin_read" on public.web_campaign_slots for select to authenticated using (public.is_admin());
create policy "web_campaign_events_admin_read" on public.web_campaign_events for select to authenticated using (public.is_admin());
revoke all on public.web_campaigns, public.web_campaign_tiers, public.web_campaign_slots, public.web_campaign_events from public, anon, authenticated;
grant select on public.web_campaigns, public.web_campaign_tiers, public.web_campaign_slots, public.web_campaign_events to authenticated;

-- 初期データ [確定 2026-12-10 運営者の決定]。仮受付の日数は frontend/src/data/webSales.ts の webHoldDays と同じ値（tests/webSales.test.mjs で確認）。価格・定員は画面に写さず、web_campaign_status() から読む
-- 受付は停止中で始める（Stripe の本番化・利用規約の公開のあと、運営者が管理画面で「受付を始める」を押す）
insert into public.web_campaigns (id, status, hold_days) values ('start-2026', 'paused', 7);
insert into public.web_campaign_tiers (id, campaign, sort, label_ja, label_en, price_jpy, capacity) values
  ('tier1', 'start-2026', 1, '第1期', 'Phase 1', 6000, 5),
  ('tier2', 'start-2026', 2, '第2期', 'Phase 2', 12000, 5),
  -- 通常価格は暫定（docs/web-business/08 の検証のあとに見直す）
  ('regular', 'start-2026', 3, '通常価格', 'Regular price', 19800, null);

-- いまのキャンペーン（キャンペーンを増やすときはここを変える）
create or replace function private.web_campaign_id()
returns text
language sql
immutable
set search_path = ''
as $$ select 'start-2026'::text $$;
revoke all on function private.web_campaign_id() from public, anon, authenticated;

-- ── 集計 ─────────────────────────────────────────────
-- 段階ごとの 受付済み（confirmed + consumed）／お手続き中（期限内の held）。テスト送信は数えない
create or replace function private.web_tier_counts(p_campaign text)
returns table (tier_id text, confirmed integer, pending integer)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id,
    (count(s.id) filter (where s.status in ('confirmed', 'consumed')))::integer,
    (count(s.id) filter (where s.status = 'held' and s.held_until > now()))::integer
  from public.web_campaign_tiers t
  left join public.web_campaign_slots s on s.tier_id = t.id and not s.is_test
  where t.campaign = p_campaign
  group by t.id;
$$;
revoke all on function private.web_tier_counts(text) from public, anon, authenticated;

-- いま申し込むと割り当てる段階（有効な段階を順番に見て、空きのある最初の段階）。無ければ行なし
create or replace function private.web_current_tier(p_campaign text)
returns setof public.web_campaign_tiers
language sql
stable
security definer
set search_path = ''
as $$
  select t.*
  from public.web_campaign_tiers t
  left join private.web_tier_counts(p_campaign) c on c.tier_id = t.id
  where t.campaign = p_campaign and t.active
    and (t.capacity is null or coalesce(c.confirmed, 0) + coalesce(c.pending, 0) < t.capacity)
  order by t.sort
  limit 1;
$$;
revoke all on function private.web_current_tier(text) from public, anon, authenticated;

-- 公開の受付状況（販売ページ・申込フォームが表示に使う）。個人情報は含めない。実数だけを返す
create or replace function public.web_campaign_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.web_campaigns;
  v_cur public.web_campaign_tiers;
begin
  select * into v_c from public.web_campaigns c where c.id = private.web_campaign_id();
  if not found then
    return null;
  end if;
  select * into v_cur from private.web_current_tier(v_c.id);
  return jsonb_build_object(
    'campaign', v_c.id,
    'status', v_c.status,
    'hold_days', v_c.hold_days,
    'tiers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'sort', t.sort, 'label_ja', t.label_ja, 'label_en', t.label_en, 'price_jpy', t.price_jpy, 'capacity', t.capacity,
        'confirmed', coalesce(c.confirmed, 0), 'pending', coalesce(c.pending, 0)) order by t.sort)
      from public.web_campaign_tiers t left join private.web_tier_counts(v_c.id) c on c.tier_id = t.id
      where t.campaign = v_c.id and t.active), '[]'::jsonb),
    'current', case when v_cur.id is null then null else
      jsonb_build_object('tier', v_cur.id, 'label_ja', v_cur.label_ja, 'label_en', v_cur.label_en, 'price_jpy', v_cur.price_jpy) end
  );
end;
$$;
revoke all on function public.web_campaign_status() from public;
grant execute on function public.web_campaign_status() to anon, authenticated;

-- ── 期限切れ ───────────────────────────────────────────
-- 期限（held_until）を過ぎた仮受付を expired にして枠を戻す。未払いの請求（決済リンク）も期限切れにする。
-- Stripe 側の決済リンクは最長 23 時間で失効する。期限切れのあとに支払われた場合は、トリガー（web_slot_on_payment）が「要確認」を記録する
create or replace function private.web_campaign_expire()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in
    update public.web_campaign_slots s set status = 'expired', updated_at = now()
    where s.status = 'held' and s.held_until <= now()
    returning s.id, s.submission_id, s.held_until
  loop
    update public.payments p set status = 'expired', updated_at = now(),
      note = left(concat_ws(' / ', p.note, '仮受付の期限切れにより失効'), 2000)
    where p.submission_id = r.submission_id and p.purpose = 'initial' and p.status in ('pending', 'link_sent');
    insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
    values (r.submission_id, 'other', null, '仮受付の期限切れ（枠を戻しました）',
            jsonb_build_object('web_slot', r.id, 'held_until', r.held_until), true, gen_random_uuid());
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function private.web_campaign_expire() from public, anon, authenticated;

-- 毎時の定期処理（GitHub Actions。公開キーで呼ぶ）の入口。期限を過ぎたものだけを処理するので、誰が呼んでも結果は同じ。件数だけ返す
create or replace function public.web_campaign_expire_due()
returns integer
language sql
security definer
set search_path = ''
as $$ select private.web_campaign_expire() $$;
revoke all on function public.web_campaign_expire_due() from public;
grant execute on function public.web_campaign_expire_due() to anon, authenticated;

-- ── 送信回数制限（名前空間つき）。accept_submission と同じ方式・同じソルト ─────
create or replace function private.rate_ok_ns(p_ip text, p_ns text, p_max integer)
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
  select encode(sha256(convert_to(coalesce(p_ip, '') || coalesce(p_ns, '') || st.value, 'UTF8')), 'hex') into v_hash
    from private.settings st where st.key = 'rate_limit_salt';
  insert into private.rate_limits as rl (ip_hash, bucket, hits) values (v_hash, v_bucket, 1)
    on conflict (ip_hash, bucket) do update set hits = rl.hits + 1
    returning rl.hits into v_hits;
  return v_hits <= p_max;
end;
$$;
revoke all on function private.rate_ok_ns(text, text, integer) from public, anon, authenticated;

-- ── 申込の受付と枠の割り当て（受付関数 submit からだけ呼ぶ） ───────────────
-- 戻り値 result:
--   accepted       新しく受け付け、枠を仮受付にした（receipt_no・tier・price_jpy・held_until）
--   duplicate      同じ送信 ID の再送。最初の受付の内容を返す
--   duplicate_email 同じメールで有効な枠がある
--   price_changed  画面の段階・価格とサーバーの段階・価格が違う（申込は作らない。新しい段階と価格を返す）
--   paused         受付を停止中
--   closed         割り当てられる段階が無い
--   rate_limited   送信回数の上限
create or replace function private.accept_web_order(
  p_ip text, p_key uuid, p_name text, p_email text, p_payload jsonb, p_max_per_hour integer,
  p_expected_tier text, p_expected_price integer, p_test boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign public.web_campaigns;
  v_tier public.web_campaign_tiers;
  v_sub public.submissions;
  v_slot public.web_campaign_slots;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_result text;
  v_receipt text;
begin
  -- 同じ送信 ID の再送（通信の再試行）: 最初の受付の内容を返す
  select * into v_sub from public.submissions s where s.idempotency_key = p_key;
  if found then
    select * into v_slot from public.web_campaign_slots w where w.submission_id = v_sub.id;
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    return jsonb_build_object('result', 'duplicate', 'receipt_no', v_sub.receipt_no, 'tier', v_slot.tier_id, 'label_ja', v_tier.label_ja,
      'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
  end if;

  -- 送信回数（断った申込も数える。二重申込の確かめを総当たりで使わせない）
  if not private.rate_ok_ns(p_ip, 'web_order', p_max_per_hour) then
    return jsonb_build_object('result', 'rate_limited');
  end if;

  -- キャンペーンの行をロックする（同時の申込はここで順番待ちになる）
  select * into v_campaign from public.web_campaigns c where c.id = private.web_campaign_id() for update;
  if not found or v_campaign.status <> 'open' then
    return jsonb_build_object('result', 'paused');
  end if;

  -- 期限を過ぎた仮受付を先に戻す（定期処理が遅れても、空いた枠を次の申込者に引き継ぐ）
  perform private.web_campaign_expire();

  if not coalesce(p_test, false) and exists (
    select 1 from public.web_campaign_slots w where w.email_norm = v_email and w.status in ('held', 'confirmed') and not w.is_test
  ) then
    return jsonb_build_object('result', 'duplicate_email');
  end if;

  select * into v_tier from private.web_current_tier(v_campaign.id);
  if v_tier.id is null then
    return jsonb_build_object('result', 'closed');
  end if;
  -- 表示した価格とサーバーで確定する価格が違えば、申込を作らない
  if v_tier.id is distinct from p_expected_tier or v_tier.price_jpy is distinct from p_expected_price then
    return jsonb_build_object('result', 'price_changed', 'tier', v_tier.id, 'label_ja', v_tier.label_ja, 'price_jpy', v_tier.price_jpy);
  end if;

  select a.result, a.receipt_no into v_result, v_receipt
  from private.accept_submission(p_ip, p_key, 'web_order', 'ja', p_name, p_email, p_payload, null, p_max_per_hour) a;
  if v_result = 'rate_limited' then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into v_sub from public.submissions s where s.receipt_no = v_receipt;
  if v_result = 'duplicate' then
    -- 同じ送信 ID が同時に届いた場合（先に保存された方の内容を返す。段階の名前は枠の段階から引く）
    select * into v_slot from public.web_campaign_slots w where w.submission_id = v_sub.id;
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    return jsonb_build_object('result', 'duplicate', 'receipt_no', v_sub.receipt_no, 'tier', v_slot.tier_id, 'label_ja', v_tier.label_ja,
      'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
  end if;

  insert into public.web_campaign_slots (submission_id, tier_id, price_jpy, email_norm, status, held_until, is_test)
  values (v_sub.id, v_tier.id, v_tier.price_jpy, v_email, 'held', now() + make_interval(days => v_campaign.hold_days), coalesce(p_test, false))
  returning * into v_slot;

  -- Web 制作は日本国内・円・カードのみ。テスト送信の印もここで付ける（受付関数の mark_test より前に、枠と申込の印をそろえる）
  update public.submissions s set region = 'jp', currency = 'JPY', payment_method = 'card',
    is_test = s.is_test or coalesce(p_test, false), updated_at = now()
  where s.id = v_sub.id;

  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_sub.id, 'other', null,
          '仮受付（' || v_tier.label_ja || ' ' || to_char(v_tier.price_jpy, 'FM999,999,999') || '円・期限 '
            || to_char(v_slot.held_until at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') || '）',
          v_tier.price_jpy, jsonb_build_object('web_slot', v_slot.id, 'tier', v_tier.id, 'held_until', v_slot.held_until), true, gen_random_uuid());

  return jsonb_build_object('result', 'accepted', 'receipt_no', v_sub.receipt_no, 'tier', v_tier.id, 'label_ja', v_tier.label_ja,
    'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
exception
  when unique_violation then
    -- 同じメールの申込が同時に届いた場合（一意の索引で止まる）。この関数の中で保存したものは取り消される
    return jsonb_build_object('result', 'duplicate_email');
end;
$$;
revoke all on function private.accept_web_order(text, uuid, text, text, jsonb, integer, text, integer, boolean) from public, anon, authenticated;

-- ── 支払いの制約（トリガー） ─────────────────────────────────
-- 1) Web 制作の案件では銀行振込の請求を作らない（カードのみ。0013）
-- 2) 初回の請求は、枠が仮受付（期限内）のときだけ作れる
create or replace function private.web_payment_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_slot public.web_campaign_slots;
begin
  select s.kind into v_kind from public.submissions s where s.id = new.submission_id;
  if v_kind is distinct from 'web_order' then
    return new;
  end if;
  if new.method <> 'card' then
    raise exception 'card_only' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and new.purpose = 'initial' then
    select * into v_slot from public.web_campaign_slots w where w.submission_id = new.submission_id;
    if v_slot.id is null or v_slot.status <> 'held' or v_slot.held_until <= now() then
      raise exception 'web_slot_not_held' using errcode = '22023';
    end if;
    if new.currency <> 'JPY' or new.amount <> v_slot.price_jpy then
      raise exception 'web_price_mismatch' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.web_payment_guard() from public, anon, authenticated;
drop trigger if exists payments_web_guard on public.payments;
create trigger payments_web_guard before insert or update of method on public.payments
  for each row execute function private.web_payment_guard();

-- 3) 入金（Webhook の記録）で枠を正式受付（confirmed）にする。stripe_apply を書き換えずに済むようトリガーで行う
create or replace function private.web_slot_on_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_tier public.web_campaign_tiers;
  v_used integer;
begin
  if new.purpose <> 'initial' or new.status not in ('paid', 'overpaid') or old.status in ('paid', 'overpaid') then
    return new;
  end if;
  select * into v_slot from public.web_campaign_slots w where w.submission_id = new.submission_id for update;
  if v_slot.id is null then
    return new;
  end if;
  if v_slot.status = 'held' then
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    -- 期限を過ぎてからの支払いは、その間に枠が次の申込者に移っていなければ正式受付にする
    select coalesce(c.confirmed, 0) + coalesce(c.pending, 0) into v_used from private.web_tier_counts(v_tier.campaign) c where c.tier_id = v_tier.id;
    if v_slot.held_until > now() or v_tier.capacity is null or coalesce(v_used, 0) < v_tier.capacity then
      update public.web_campaign_slots w set status = 'confirmed', updated_at = now() where w.id = v_slot.id;
      return new;
    end if;
  end if;
  if v_slot.status <> 'confirmed' then
    insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
    values (new.submission_id, 'other', null,
            '要確認: 枠が仮受付ではない状態（' || v_slot.status || '）で支払われました。枠の状態を確かめ、必要なら返金してください',
            jsonb_build_object('web_slot', v_slot.id, 'payment_id', new.id), true, gen_random_uuid());
  end if;
  return new;
end;
$$;
revoke all on function private.web_slot_on_payment() from public, anon, authenticated;
drop trigger if exists payments_web_slot on public.payments;
create trigger payments_web_slot after update of status on public.payments
  for each row execute function private.web_slot_on_payment();

-- 4) Web 制作の案件の確定金額は、枠のスナップショットの価格（円）だけにする（追加の見積もりは purpose = additional の別の請求）
create or replace function private.web_order_price_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price integer;
begin
  if new.kind <> 'web_order' or new.confirmed_amount is null then
    return new;
  end if;
  if new.confirmed_amount is not distinct from old.confirmed_amount and new.confirmed_currency is not distinct from old.confirmed_currency then
    return new;
  end if;
  select w.price_jpy into v_price from public.web_campaign_slots w where w.submission_id = new.id;
  if v_price is null or new.confirmed_amount <> v_price or new.confirmed_currency <> 'JPY' then
    raise exception 'web_price_mismatch' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function private.web_order_price_guard() from public, anon, authenticated;
drop trigger if exists submissions_web_price on public.submissions;
create trigger submissions_web_price before update of confirmed_amount, confirmed_currency on public.submissions
  for each row execute function private.web_order_price_guard();

-- ── 管理画面（「料金」のキャンペーンの欄・案件の枠） ─────────────────────
-- 一覧と集計。表示のたびに期限切れの処理も行う（定期処理の遅れを画面に出さない）
create or replace function public.admin_web_campaign()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.web_campaigns;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  perform private.web_campaign_expire();
  select * into v_c from public.web_campaigns c where c.id = private.web_campaign_id();
  return jsonb_build_object(
    'campaign', v_c.id, 'status', v_c.status, 'hold_days', v_c.hold_days,
    'tiers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'sort', t.sort, 'label_ja', t.label_ja, 'price_jpy', t.price_jpy, 'capacity', t.capacity, 'active', t.active,
        'closed_at', t.closed_at, 'confirmed', coalesce(c.confirmed, 0), 'pending', coalesce(c.pending, 0)) order by t.active desc, t.sort, t.updated_at desc)
      from public.web_campaign_tiers t left join private.web_tier_counts(v_c.id) c on c.tier_id = t.id
      where t.campaign = v_c.id), '[]'::jsonb),
    -- 売上: Web 制作の案件の入金額から返金額を引いた合計（テストを除く・円）
    'revenue_jpy', (
      select coalesce(sum(case
        when p.status in ('paid', 'overpaid', 'partially_refunded', 'refunded') then coalesce(p.received_amount, p.amount) - p.refunded_amount
        when p.status = 'underpaid' then coalesce(p.received_amount, 0) - p.refunded_amount
        else 0 end), 0)::integer
      from public.payments p join public.submissions s on s.id = p.submission_id
      where s.kind = 'web_order' and not s.is_test and p.currency = 'JPY'),
    'slots', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object(
          'id', w.id, 'submission_id', w.submission_id, 'receipt_no', s.receipt_no, 'name', s.contact_name, 'tier_id', w.tier_id,
          'tier_label', t.label_ja, 'price_jpy', w.price_jpy, 'status', w.status, 'held_until', w.held_until, 'extended', w.extended,
          'is_test', w.is_test, 'created_at', w.created_at) as x
        from public.web_campaign_slots w
        join public.submissions s on s.id = w.submission_id
        join public.web_campaign_tiers t on t.id = w.tier_id
        where t.campaign = v_c.id
        order by w.created_at desc
        limit 200) q), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object('action', e.action, 'data', e.data, 'note', e.note, 'created_at', e.created_at) as x
        from public.web_campaign_events e where e.campaign = v_c.id order by e.created_at desc limit 20) q), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_web_campaign() from public, anon;
grant execute on function public.admin_web_campaign() to authenticated;

-- 受付の停止・再開
create or replace function public.admin_web_campaign_set_status(p_status text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_status not in ('open', 'paused') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  select c.status into v_old from public.web_campaigns c where c.id = private.web_campaign_id() for update;
  if v_old is distinct from p_status then
    update public.web_campaigns c set status = p_status, updated_at = now() where c.id = private.web_campaign_id();
    insert into public.web_campaign_events (campaign, action, data, note, created_by)
    values (private.web_campaign_id(), 'status', jsonb_build_object('from', v_old, 'to', p_status), nullif(left(coalesce(p_note, ''), 500), ''), auth.uid());
  end if;
  return p_status;
end;
$$;
revoke all on function public.admin_web_campaign_set_status(text, text) from public, anon;
grant execute on function public.admin_web_campaign_set_status(text, text) to authenticated;

-- 段階の定員の変更（受付済み＋お手続き中の人数より下げられない。上限なしの段階には定員を付けない）
create or replace function public.admin_web_tier_set_capacity(p_tier text, p_capacity integer, p_note text default null)
returns public.web_campaign_tiers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tier public.web_campaign_tiers;
  v_used integer;
  v_old integer;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  -- キャンペーンの行を先にロックし、申込の割り当てと同時に動かない
  perform 1 from public.web_campaigns c where c.id = private.web_campaign_id() for update;
  select * into v_tier from public.web_campaign_tiers t where t.id = p_tier and t.active for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_tier.capacity is null or p_capacity is null or p_capacity < 0 or p_capacity > 1000 then
    raise exception 'invalid_capacity' using errcode = '22023';
  end if;
  select coalesce(c.confirmed, 0) + coalesce(c.pending, 0) into v_used from private.web_tier_counts(v_tier.campaign) c where c.tier_id = v_tier.id;
  if p_capacity < coalesce(v_used, 0) then
    raise exception 'below_used' using errcode = '22023';
  end if;
  v_old := v_tier.capacity;
  update public.web_campaign_tiers t set capacity = p_capacity, updated_at = now() where t.id = v_tier.id returning * into v_tier;
  insert into public.web_campaign_events (campaign, action, data, note, created_by)
  values (v_tier.campaign, 'capacity', jsonb_build_object('tier', v_tier.id, 'from', v_old, 'to', p_capacity), nullif(left(coalesce(p_note, ''), 500), ''), auth.uid());
  return v_tier;
end;
$$;
revoke all on function public.admin_web_tier_set_capacity(text, integer, text) from public, anon;
grant execute on function public.admin_web_tier_set_capacity(text, integer, text) to authenticated;

-- 通常価格（上限なしの段階）の改定。行を書き換えず、新しい行を足して古い行を閉じる。すでに割り当てた枠の価格は変わらない。
-- キャンペーンの段階（第1期・第2期）の価格は運営者の決定で固定しているため、ここでは変えられない
create or replace function public.admin_web_regular_price(p_price integer, p_note text default null)
returns public.web_campaign_tiers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.web_campaign_tiers;
  v_new public.web_campaign_tiers;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_price is null or p_price < 1 or p_price > 10000000 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  perform 1 from public.web_campaigns c where c.id = private.web_campaign_id() for update;
  select * into v_old from public.web_campaign_tiers t
  where t.campaign = private.web_campaign_id() and t.active and t.capacity is null
  order by t.sort desc limit 1 for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_old.price_jpy = p_price then
    return v_old;
  end if;
  update public.web_campaign_tiers t set active = false, closed_at = now(), updated_at = now() where t.id = v_old.id;
  insert into public.web_campaign_tiers (id, campaign, sort, label_ja, label_en, price_jpy, capacity)
  values ('regular-' || to_char(clock_timestamp() at time zone 'Asia/Tokyo', 'YYYYMMDDHH24MISSMS'), v_old.campaign, v_old.sort, v_old.label_ja, v_old.label_en, p_price, null)
  returning * into v_new;
  insert into public.web_campaign_events (campaign, action, data, note, created_by)
  values (v_old.campaign, 'price', jsonb_build_object('from_tier', v_old.id, 'to_tier', v_new.id, 'from', v_old.price_jpy, 'to', p_price),
          nullif(left(coalesce(p_note, ''), 500), ''), auth.uid());
  return v_new;
end;
$$;
revoke all on function public.admin_web_regular_price(integer, text) from public, anon;
grant execute on function public.admin_web_regular_price(integer, text) to authenticated;

-- 仮受付の延長（1 回だけ・期限内だけ。キャンペーンの日数だけ延ばす）
create or replace function public.admin_web_slot_extend(p_slot uuid, p_note text default null)
returns public.web_campaign_slots
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_days integer;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_slot from public.web_campaign_slots w where w.id = p_slot for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_slot.status <> 'held' or v_slot.held_until <= now() then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if v_slot.extended then
    raise exception 'already_extended' using errcode = '22023';
  end if;
  select c.hold_days into v_days from public.web_campaigns c join public.web_campaign_tiers t on t.campaign = c.id where t.id = v_slot.tier_id;
  update public.web_campaign_slots w set held_until = w.held_until + make_interval(days => v_days), extended = true, updated_at = now()
  where w.id = p_slot returning * into v_slot;
  insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
  values (v_slot.submission_id, 'other', auth.uid(),
          concat_ws(' / ', '仮受付を延長（期限 ' || to_char(v_slot.held_until at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') || '）', nullif(left(coalesce(p_note, ''), 500), '')),
          jsonb_build_object('web_slot', v_slot.id, 'held_until', v_slot.held_until), true, gen_random_uuid());
  return v_slot;
end;
$$;
revoke all on function public.admin_web_slot_extend(uuid, text) from public, anon;
grant execute on function public.admin_web_slot_extend(uuid, text) to authenticated;

-- 枠の状態の変更（手動）。理由は必須（辞退・キャンセル）
--   held      → withdrawn（支払い前の取りやめ・範囲が合わず不成立。未払いの請求も取り消す）
--   confirmed → cancelled（支払い後・制作開始前の取りやめ。返金は管理画面の「返金」で別に行う）
--   confirmed → consumed （納品済み、または制作開始後の取りやめ。人数に数えたまま）
create or replace function public.admin_web_slot_set_status(p_slot uuid, p_status text, p_note text default null)
returns public.web_campaign_slots
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_note text := nullif(btrim(left(coalesce(p_note, ''), 500)), '');
  v_label text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_slot from public.web_campaign_slots w where w.id = p_slot for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not ((v_slot.status = 'held' and p_status = 'withdrawn')
          or (v_slot.status = 'confirmed' and p_status in ('cancelled', 'consumed'))) then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if p_status in ('withdrawn', 'cancelled') and v_note is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.web_campaign_slots w set status = p_status, updated_at = now() where w.id = p_slot returning * into v_slot;
  if p_status = 'withdrawn' then
    update public.payments p set status = 'cancelled', updated_at = now(),
      note = left(concat_ws(' / ', p.note, '枠の辞退により取り消し'), 2000)
    where p.submission_id = v_slot.submission_id and p.purpose = 'initial' and p.status in ('pending', 'link_sent');
  end if;
  v_label := case p_status when 'withdrawn' then '辞退（枠を戻しました）' when 'cancelled' then 'キャンセル（枠を戻しました。返金は別に行う）' else '完了・制作開始後の取りやめ（人数に数えたまま）' end;
  insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
  values (v_slot.submission_id, case when p_status = 'consumed' then 'completed' else 'cancelled' end, auth.uid(),
          concat_ws(' / ', v_label, v_note), jsonb_build_object('web_slot', v_slot.id, 'status', p_status), true, gen_random_uuid());
  return v_slot;
end;
$$;
revoke all on function public.admin_web_slot_set_status(uuid, text, text) from public, anon;
grant execute on function public.admin_web_slot_set_status(uuid, text, text) to authenticated;

-- 範囲の確認済み: 枠の価格（スナップショット）を確定金額にする。このあと「決済リンクを作る」で同じ金額の請求を作る
create or replace function public.admin_web_slot_confirm_scope(p_slot uuid, p_note text default null)
returns public.submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_slot from public.web_campaign_slots w where w.id = p_slot for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_slot.status <> 'held' or v_slot.held_until <= now() then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  return public.admin_confirm_price(v_slot.submission_id, v_slot.price_jpy, 'JPY',
    coalesce(nullif(btrim(left(coalesce(p_note, ''), 500)), ''), '範囲の確認済み（キャンペーン枠の価格）'));
end;
$$;
revoke all on function public.admin_web_slot_confirm_scope(uuid, text) from public, anon;
grant execute on function public.admin_web_slot_confirm_scope(uuid, text) to authenticated;
