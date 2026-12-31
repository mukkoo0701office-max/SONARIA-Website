-- 月ごとの収益（2027-01-01 運営者の指示「レッスン当日が過ぎたら、その月の収益としてダッシュボードで分かるように」。決定 0042）
--   1) レッスンは、終わる時刻を過ぎたら自動でその月の収益に入る（「実施済みにする」を押さなくてよい）。まだ来ていない予約は入れない
--   2) カード・振込の支払いと Web・AI 顧問などの支払いは、入金を確かめた日の月に入る（返金は引く）
--   3) サイトの外で受けた分は、手で足せる（revenue_entries）
--   4) 「収益」と「そのうち入金の記録がある分」を分けて返す。レッスンは管理人が入金済みの印を付ける（lesson_bookings.paid_on）
--   5) 日が決まらないまま希望日が過ぎた申請を、「レッスンをした」として記録できる（生徒へのメールは送らない）
-- 数え方の正本は private.revenue_rows の 1 つだけ。管理画面と月の数字の報告（metrics-summary）が同じものを使う。
-- 表・行を消す変更や、データが失われる変更はしない（列 2 つ・表 1 つ・関数を足すだけ。既存の予約の金額 booked_amount は書き換えない）

-- ── 1. 列と表 ─────────────────────────────────────────────
-- revenue_amount: 実際に受け取る額が予約の金額と違うときだけ入れる（null = 自動）。paid_on: 入金を確かめた日（null = 記録なし）
alter table public.lesson_bookings add column if not exists revenue_amount integer check (revenue_amount is null or revenue_amount between 0 and 10000000);
alter table public.lesson_bookings add column if not exists paid_on date;

create table if not exists public.revenue_entries (
  id uuid primary key default gen_random_uuid(),
  day date not null,                                             -- この日の月の収益に入る
  category text not null check (category in ('lesson', 'bowing', 'recording', 'performance', 'web', 'advisory', 'other')),
  title text not null check (char_length(title) between 1 and 100),
  amount integer not null check (amount between 1 and 100000000), -- 税込みの円
  paid_on date,
  request_key uuid not null unique,                              -- 二重に足さないための送信 ID
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz                                         -- 消しても行は残す
);
create index if not exists revenue_entries_day_idx on public.revenue_entries (day) where deleted_at is null;
alter table public.revenue_entries enable row level security;
revoke all on public.revenue_entries from public, anon, authenticated;
grant select on public.revenue_entries to authenticated;
create policy revenue_entries_admin_read on public.revenue_entries for select to authenticated using (public.is_admin() and deleted_at is null);

-- ── 2. 数え方（ここが正本）──────────────────────────────────────
-- 1 行 = 収益 1 件。month の判定は日本時間の日付（day）で行う
-- レッスンの金額:
--   管理人が直した額（revenue_amount）→ 初回は予約の金額（1,000 円）→ 月額は、その月に済んだ最初のレッスンに月謝 1 か月分（残りは 0）
--   → 回数券は 1 回分の単価 − 割引 → 単発・個別は予約の金額（単価 − 割引）
-- 数えないもの: テスト・キャンセル料なしの取り消し・まだ終わっていないレッスン・「実施済み」にしないまま削除した予約
create or replace function private.revenue_rows()
returns table (
  source text, ref uuid, day date, category text, title text, amount integer, currency text,
  paid boolean, paid_on date, paid_by text, note text, auto_amount integer, link_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with lessons as (
    select b.id, b.request_id, b.student_id, b.status, b.first_lesson, b.booked_amount, b.revenue_amount, b.paid_on, b.starts_at,
           (b.starts_at at time zone 'Asia/Tokyo')::date as day, s.full_name,
           c.plan_type, greatest(coalesce(c.monthly_fee, 0) - coalesce(c.discount, 0), 0) as monthly_fee,
           case when c.unit_price is not null then greatest(c.unit_price - coalesce(c.discount, 0), 0) end as unit
      from public.lesson_bookings b
      join public.students s on s.id = b.student_id
      join public.lesson_requests r on r.id = b.request_id
      left join public.lesson_contracts c on c.id = b.contract_id
     where not s.is_test and not r.is_test
       and ((b.status = 'held' and b.starts_at <= now())
         or (b.status = 'booked' and b.ends_at <= now() and r.deleted_at is null)
         or (b.status = 'cancelled' and b.cancel_charged and b.ends_at <= now()))
  ), numbered as (
    select l.*, coalesce(l.plan_type = 'monthly', false) and not l.first_lesson as is_monthly,
           row_number() over (partition by l.student_id, date_trunc('month', l.day), coalesce(l.plan_type = 'monthly', false) and not l.first_lesson
                              order by l.starts_at, l.id) as n
      from lessons l
  ), priced as (
    select n.*, case
             when n.first_lesson then n.booked_amount
             when n.is_monthly then case when n.n = 1 then n.monthly_fee else 0 end
             when n.plan_type = 'ticket' then coalesce(n.unit, 0)
             else n.booked_amount end as auto_amount
      from numbered n
  )
  select 'lesson', p.id, p.day, 'lesson', p.full_name, coalesce(p.revenue_amount, p.auto_amount), 'JPY',
         p.paid_on is not null or rc.paid_on is not null, coalesce(p.paid_on, rc.paid_on),
         case when p.paid_on is not null then 'mark' when rc.paid_on is not null then 'receipt' end,
         case when p.status = 'cancelled' then 'cancel_charged'
              when p.first_lesson then 'first'
              when p.is_monthly then case when p.n = 1 then 'monthly' else 'monthly_included' end
              when p.plan_type = 'ticket' then 'ticket' end,
         p.auto_amount, p.request_id
    from priced p
    -- 入金日の入った領収書に、このレッスンが入っていれば入金済み
    left join lateral (
      select min(x.paid_on) as paid_on from public.lesson_receipts x where x.voided_at is null and x.paid_on is not null and p.id = any (x.booking_ids)
    ) rc on true
  union all
  -- 案件の支払い（カード・振込）。返金した分は引く。全額返金・未払い・異議申し立て中は入れない
  select 'payment', x.id, (x.paid_at at time zone 'Asia/Tokyo')::date,
         case s.kind when 'performance_quote' then 'performance' when 'web_order' then 'web' when 'bowing' then 'bowing' when 'recording' then 'recording' when 'lesson' then 'lesson' else 'other' end,
         s.contact_name, coalesce(x.received_amount, x.amount) - x.refunded_amount, x.currency,
         true, (x.paid_at at time zone 'Asia/Tokyo')::date, 'payment', case when x.refunded_amount > 0 then 'refunded_part' end, null, s.id
    from public.payments x
    join public.submissions s on s.id = x.submission_id
   where not s.is_test and x.paid_at is not null
     and x.status in ('paid', 'underpaid', 'overpaid', 'partially_refunded', 'refunded')
     and coalesce(x.received_amount, x.amount) - x.refunded_amount > 0
  union all
  -- Web・AI 顧問、更新サポート、広告枠（Stripe の請求書）
  select 'invoice', i.id, (i.paid_at at time zone 'Asia/Tokyo')::date, 'advisory', c.business_name, i.amount_jpy, 'JPY',
         true, (i.paid_at at time zone 'Asia/Tokyo')::date, 'payment', null, null, c.id
    from public.advisory_invoices i
    join public.advisory_contracts c on c.id = i.contract_id
   where not c.is_test and i.status = 'paid' and i.paid_at is not null and i.amount_jpy > 0
  union all
  -- 手で足した分（サイトの外で受けた分）
  select 'manual', e.id, e.day, e.category, e.title, e.amount, 'JPY', e.paid_on is not null, e.paid_on, case when e.paid_on is not null then 'mark' end, null, null, null
    from public.revenue_entries e
   where e.deleted_at is null;
$$;
revoke all on function private.revenue_rows() from public, anon, authenticated;

-- 新規の生徒の初回か（private.lesson_confirm の判定とそろえる）
create or replace function private.lesson_is_first(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.student_type = 'new' from public.students s where s.id = p_student), false) and not exists (
    select 1 from public.lesson_bookings b
     where b.student_id = p_student and (b.status in ('booked', 'held') or (b.status = 'cancelled' and b.cancel_charged)));
$$;
revoke all on function private.lesson_is_first(uuid) from public, anon, authenticated;

-- ── 3. 管理画面から読む ───────────────────────────────────────
-- rows: 収益の明細（新しい日が上）。upcoming: 今月のこれからの確定レッスンの数（収益には入れていない）
-- waiting: 日が決まらないまま、希望日が全部過ぎた申請（suggested は契約からの金額の目安。無ければ null。monthly は月謝の生徒＝0 円のままで月謝が入る）
create or replace function public.admin_revenue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'today', v_today,
    'rows', coalesce((select jsonb_agg(to_jsonb(r) order by r.day desc, r.source, r.ref) from private.revenue_rows() r), '[]'::jsonb),
    'upcoming', (
      select count(*) from public.lesson_bookings b
        join public.students s on s.id = b.student_id
        join public.lesson_requests q on q.id = b.request_id
       where not s.is_test and not q.is_test and q.deleted_at is null and b.status = 'booked' and b.ends_at > now()
         and date_trunc('month', b.starts_at at time zone 'Asia/Tokyo') = date_trunc('month', v_today::timestamp)),
    'waiting', coalesce((
      select jsonb_agg(jsonb_build_object('request_id', w.id, 'name', w.full_name, 'days', w.days, 'suggested', w.suggested, 'monthly', w.monthly) order by w.last_day desc, w.id)
        from (
          select q.id, s.full_name, d.days, d.last_day,
                 case when private.lesson_is_first(s.id) then private.lesson_first_price()
                      when c.plan_type = 'monthly' then 0
                      when c.unit_price is not null then greatest(c.unit_price - c.discount, 0) end as suggested,
                 coalesce(c.plan_type = 'monthly', false) and not private.lesson_is_first(s.id) as monthly
            from public.lesson_requests q
            join public.students s on s.id = q.student_id
            left join public.lesson_contracts c on c.student_id = s.id and c.superseded_at is null
            cross join lateral (select jsonb_agg(k.day order by k.day) as days, max(k.day) as last_day from public.lesson_candidates k where k.request_id = q.id) d
           where q.status in ('pending', 'reschedule') and q.deleted_at is null and s.deleted_at is null
             and not q.is_test and not s.is_test and q.replaces_booking is null and d.last_day < v_today) w), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_revenue() from public, anon;
grant execute on function public.admin_revenue() to authenticated;

-- ── 4. 管理画面から直す ───────────────────────────────────────
-- レッスンの収益の額（null で自動に戻す）と入金日（null で記録なし）
create or replace function public.admin_revenue_set_lesson(p_booking uuid, p_amount integer, p_paid_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_amount is not null and p_amount not between 0 and 10000000 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  if not exists (select 1 from private.revenue_rows() r where r.source = 'lesson' and r.ref = p_booking) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.lesson_bookings b set revenue_amount = p_amount, paid_on = p_paid_on, updated_at = now() where b.id = p_booking returning * into v_b;
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, v_b.request_id, 'revenue', '収益の記録を変更', jsonb_build_object('amount', p_amount, 'paid_on', p_paid_on), auth.uid());
end;
$$;
revoke all on function public.admin_revenue_set_lesson(uuid, integer, date) from public, anon;
grant execute on function public.admin_revenue_set_lesson(uuid, integer, date) to authenticated;

-- 手で足す（p_id が null）・直す
create or replace function public.admin_revenue_save_entry(p_id uuid, p_key uuid, p_day date, p_category text, p_title text, p_amount integer, p_paid_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_day is null or p_amount is null or p_amount not between 1 and 100000000 or char_length(btrim(coalesce(p_title, ''))) not between 1 and 100
     or p_category is null or p_category not in ('lesson', 'bowing', 'recording', 'performance', 'web', 'advisory', 'other') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  -- まだ来ていない日の分は収益に入れない
  if p_day > (now() at time zone 'Asia/Tokyo')::date then
    raise exception 'future_day' using errcode = '22023';
  end if;
  if p_id is null then
    if p_key is null then
      raise exception 'invalid' using errcode = '22023';
    end if;
    insert into public.revenue_entries (day, category, title, amount, paid_on, request_key, created_by)
    values (p_day, p_category, btrim(p_title), p_amount, p_paid_on, p_key, auth.uid())
    on conflict (request_key) do nothing
    returning id into v_id;
    if v_id is null then
      select e.id into v_id from public.revenue_entries e where e.request_key = p_key;
    end if;
    return v_id;
  end if;
  update public.revenue_entries e set day = p_day, category = p_category, title = btrim(p_title), amount = p_amount, paid_on = p_paid_on, updated_at = now()
   where e.id = p_id and e.deleted_at is null returning e.id into v_id;
  if v_id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_id;
end;
$$;
revoke all on function public.admin_revenue_save_entry(uuid, uuid, date, text, text, integer, date) from public, anon;
grant execute on function public.admin_revenue_save_entry(uuid, uuid, date, text, text, integer, date) to authenticated;

create or replace function public.admin_revenue_delete_entry(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.revenue_entries e set deleted_at = now(), updated_at = now() where e.id = p_id and e.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.admin_revenue_delete_entry(uuid) from public, anon;
grant execute on function public.admin_revenue_delete_entry(uuid) to authenticated;

-- その月の、入金の記録がまだ無い分をまとめて入金済みにする（入金日はそれぞれの日）。印を付けた件数を返す
create or replace function public.admin_revenue_mark_month_paid(p_month date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_refs uuid[];
  v_manual uuid[];
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_month is null then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select coalesce(array_agg(r.ref) filter (where r.source = 'lesson'), '{}'), coalesce(array_agg(r.ref) filter (where r.source = 'manual'), '{}')
    into v_refs, v_manual
    from private.revenue_rows() r
   where not r.paid and r.amount > 0 and date_trunc('month', r.day) = date_trunc('month', p_month);
  update public.lesson_bookings b set paid_on = (b.starts_at at time zone 'Asia/Tokyo')::date, updated_at = now() where b.id = any (v_refs);
  update public.revenue_entries e set paid_on = e.day, updated_at = now() where e.id = any (v_manual);
  return cardinality(v_refs) + cardinality(v_manual);
end;
$$;
revoke all on function public.admin_revenue_mark_month_paid(date) from public, anon;
grant execute on function public.admin_revenue_mark_month_paid(date) to authenticated;

-- 日が決まらないまま過ぎた申請を「レッスンをした」として記録する。予約は実施済みで作り、生徒へのメールは送らない・作らない
create or replace function public.admin_revenue_record_lesson(p_request uuid, p_day date, p_amount integer, p_paid_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_contract public.lesson_contracts;
  v_start timestamptz;
  v_first boolean;
  v_plan text; -- 金額の自動の決まりが違う契約（monthly・ticket）。初回と単発・個別は null
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_day is null or p_day > (now() at time zone 'Asia/Tokyo')::date or p_amount is null or p_amount not between 0 and 10000000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select * into v_req from public.lesson_requests r where r.id = p_request for update;
  if not found or v_req.student_id is null or v_req.deleted_at is not null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_req.status not in ('pending', 'reschedule') then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  select * into v_contract from public.lesson_contracts c where c.student_id = v_req.student_id and c.superseded_at is null;
  v_first := private.lesson_is_first(v_req.student_id);
  v_plan := case when not v_first and v_contract.plan_type in ('monthly', 'ticket') then v_contract.plan_type end;
  -- 開始の時刻は希望の時間帯の始まり（分からなければ 0:00）。今日の分でも、記録したらすぐ収益に入るように、いまより先にはしない
  v_start := least((p_day + coalesce((select k.from_time from public.lesson_candidates k where k.request_id = p_request and k.day = p_day), time '00:00')) at time zone 'Asia/Tokyo', now());
  insert into public.lesson_bookings (request_id, student_id, contract_id, starts_at, ends_at, status, booked_amount, first_lesson, revenue_amount, paid_on)
  values (p_request, v_req.student_id, v_contract.id, v_start, v_start + make_interval(mins => coalesce(v_contract.lesson_minutes, 60)), 'held',
          -- 月額・回数券はレッスンごとの金額を 0 にしておく（ほかの予約と同じ）。違う額を入れたときだけ、直した額として残す
          case when v_plan is null then p_amount else 0 end, v_first,
          case v_plan when 'monthly' then nullif(p_amount, 0) when 'ticket' then p_amount end, p_paid_on)
  returning id into v_id;
  update public.lesson_requests r set status = 'confirmed', updated_at = now() where r.id = p_request;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now() where e.request_id = p_request and e.kind = 'tentative' and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_req.student_id, p_request, 'held', 'レッスン実施（あとから記録）', jsonb_build_object('day', p_day, 'amount', p_amount, 'first_lesson', v_first), auth.uid());
  return v_id;
end;
$$;
revoke all on function public.admin_revenue_record_lesson(uuid, date, integer, date) from public, anon;
grant execute on function public.admin_revenue_record_lesson(uuid, date, integer, date) to authenticated;
