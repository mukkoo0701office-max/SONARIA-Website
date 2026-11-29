-- レッスン予約・生徒管理（2026-11-29 運営者の指示書「レッスン予約・生徒管理・Apple カレンダー連携システム」）
-- 設計: docs/lessons/LESSON_BOOKING_DESIGN.md
-- 方針:
--   - SONARIA のデータベースを正本にする。Apple カレンダーは同期先（calendar_events に「あるべき状態」を持ち、同期は別の処理）
--   - 一般利用者は表を直接読めない。書き込みは Edge Function（lesson）が private の関数を通して行う
--   - 予約の照合は「氏名＋電話番号の中 4 桁または下 4 桁」（運営者決定）。照合できたかどうかは利用者に返さない（第三者が生徒かどうか確かめられないように）
--   - 照合できない申請は「未照合」として管理人にだけ見せる。カレンダーには入れない（いたずらで予定が埋まらないように）
--   - 申請は必ず管理人の承認待ち。生徒の個人情報・契約・履歴はどの公開 API からも返さない
--   - 同じ操作の再送で、申請・予約・予定・メールが重複しない（送信 ID・操作 ID を一意にする）

-- ── 生徒台帳 ───────────────────────────────────────────
create sequence private.student_no_seq start 1;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  student_no text unique, -- ST-0001（承認時に発行）
  status text not null default 'pending' check (status in ('pending', 'active', 'archived', 'rejected')),
  full_name text not null check (char_length(full_name) between 1 and 100),
  name_key text not null check (char_length(name_key) between 1 and 100), -- 照合用（空白を除き、全角・半角・大小文字をそろえた形）
  email text not null check (char_length(email) between 3 and 254),
  phone text not null check (char_length(phone) between 6 and 30),
  phone_digits text not null check (phone_digits ~ '^[0-9]{8,15}$'), -- 照合用（数字だけ。+81 は 0 に）
  instrument text not null check (instrument in ('violin', 'viola', 'cello', 'bass', 'piano', 'other')),
  applicant_note text check (applicant_note is null or char_length(applicant_note) <= 2000),
  admin_note text check (admin_note is null or char_length(admin_note) <= 4000),
  locale text not null default 'ja' check (locale in ('ja', 'en')),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);
create index students_match_idx on public.students (name_key) where status = 'active';

-- ── 契約（上書きしない。変更のたびに新しい版を足し、古い版に superseded_at を入れる → 料金の変更履歴） ──
create table public.lesson_contracts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  version integer not null,
  plan_type text not null check (plan_type in ('single', 'monthly', 'ticket', 'custom')), -- 単発・都度払い／月額・定額／回数券／個別契約
  unit_price integer check (unit_price is null or unit_price between 0 and 10000000),
  monthly_fee integer check (monthly_fee is null or monthly_fee between 0 and 10000000),
  discount integer not null default 0 check (discount between 0 and 10000000),
  discount_reason text check (discount_reason is null or char_length(discount_reason) <= 500),
  lesson_minutes integer not null check (lesson_minutes between 15 and 480),
  monthly_count integer check (monthly_count is null or monthly_count between 0 and 31),
  ticket_count integer check (ticket_count is null or ticket_count between 0 and 1000),
  start_date date not null,
  note text check (note is null or char_length(note) <= 2000),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  superseded_at timestamptz,
  unique (student_id, version)
);
create unique index lesson_contracts_current_idx on public.lesson_contracts (student_id) where superseded_at is null;

-- ── 予約申請と希望日時 ─────────────────────────────────────
create table public.lesson_requests (
  id uuid primary key default gen_random_uuid(),
  request_no text not null unique, -- LR-YYMMDD-XXXXX
  student_id uuid references public.students (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'unmatched', 'confirmed', 'reschedule', 'cancelled', 'closed')),
  entered_name text not null check (char_length(entered_name) between 1 and 100),
  entered_digits text not null check (entered_digits ~ '^[0-9]{4}$'),
  locale text not null default 'ja' check (locale in ('ja', 'en')),
  parent_request_id uuid references public.lesson_requests (id) on delete set null, -- 再調整後の申し直し
  admin_note text check (admin_note is null or char_length(admin_note) <= 4000),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lesson_requests_status_idx on public.lesson_requests (status, created_at desc);

create table public.lesson_candidates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.lesson_requests (id) on delete cascade,
  day date not null,
  from_time time not null,
  to_time time not null,
  check (from_time < to_time),
  unique (request_id, day)
);

-- ── 確定予約・実施 ───────────────────────────────────────
-- booked_amount: 予約済み金額。月額・回数券はレッスンごとに計上しない（0）。単発・個別は単価−割引
create table public.lesson_bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.lesson_requests (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  contract_id uuid references public.lesson_contracts (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'held', 'cancelled')),
  booked_amount integer not null default 0 check (booked_amount >= 0),
  currency text not null default 'JPY' check (currency = 'JPY'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at)
);
create index lesson_bookings_time_idx on public.lesson_bookings (starts_at) where status <> 'cancelled';

-- ── Apple カレンダーの同期（あるべき状態）──────────────────────
-- desired = present（あるべき）／absent（消すべき）。sync_status は同期処理が更新する。uid は送り直しても同じ（重複防止）
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.lesson_requests (id) on delete cascade,
  booking_id uuid references public.lesson_bookings (id) on delete cascade,
  kind text not null check (kind in ('tentative', 'confirmed')),
  uid text not null unique,
  summary text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  desired text not null default 'present' check (desired in ('present', 'absent')),
  sync_status text not null default 'pending' check (sync_status in ('pending', 'synced', 'error')),
  attempts integer not null default 0,
  last_error text,
  remote_href text,
  remote_etag text,
  updated_at timestamptz not null default now()
);
create index calendar_events_pending_idx on public.calendar_events (updated_at) where sync_status <> 'synced';

-- ── メールの送信履歴（操作ごとの ID を一意にして二重送信を防ぐ）────────────
create table public.email_notifications (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  request_id uuid references public.lesson_requests (id) on delete set null,
  student_id uuid references public.students (id) on delete set null,
  kind text not null check (kind in ('confirm', 'reschedule', 'message', 'cancel')),
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  provider_id text,
  error text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- ── 管理人の操作履歴 ─────────────────────────────────────
create table public.lesson_activities (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students (id) on delete cascade,
  request_id uuid references public.lesson_requests (id) on delete cascade,
  kind text not null,
  note text,
  data jsonb not null default '{}'::jsonb,
  recorded_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- ── 権限: 管理人だけが読める。書き込みは関数だけ ────────────────────
do $$
declare t text;
begin
  foreach t in array array['students', 'lesson_contracts', 'lesson_requests', 'lesson_candidates', 'lesson_bookings', 'calendar_events', 'email_notifications', 'lesson_activities'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin())', t || '_admin_read', t);
  end loop;
end $$;

-- ── 共通: 送信回数制限（送信元ごと・1 時間あたり）。accept_submission と同じ方式 ─────
create or replace function private.rate_ok(p_ip text, p_max integer)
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
  select encode(sha256(convert_to(coalesce(p_ip, '') || 'lesson' || st.value, 'UTF8')), 'hex') into v_hash
    from private.settings st where st.key = 'rate_limit_salt';
  insert into private.rate_limits as rl (ip_hash, bucket, hits) values (v_hash, v_bucket, 1)
    on conflict (ip_hash, bucket) do update set hits = rl.hits + 1
    returning rl.hits into v_hits;
  return v_hits <= p_max;
end;
$$;
revoke all on function private.rate_ok(text, integer) from public, anon, authenticated;

-- ── 新規生徒の登録申請（Edge Function lesson から）──────────────────
create or replace function private.lesson_register(
  p_ip text, p_key uuid, p_name text, p_name_key text, p_email text, p_phone text, p_phone_digits text,
  p_instrument text, p_note text, p_locale text, p_max integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if exists (select 1 from public.students s where s.idempotency_key = p_key) then
    return 'duplicate';
  end if;
  if not private.rate_ok(p_ip, p_max) then
    return 'rate_limited';
  end if;
  insert into public.students (full_name, name_key, email, phone, phone_digits, instrument, applicant_note, locale, idempotency_key)
  values (p_name, p_name_key, p_email, p_phone, p_phone_digits, p_instrument, nullif(p_note, ''), p_locale, p_key)
  on conflict (idempotency_key) do nothing
  returning id into v_id;
  if v_id is null then
    return 'duplicate';
  end if;
  insert into public.lesson_activities (student_id, kind, note) values (v_id, 'registered', '登録申請を受け付け');
  return 'accepted';
end;
$$;
revoke all on function private.lesson_register(text, uuid, text, text, text, text, text, text, text, text, integer) from public, anon, authenticated;

-- 電話番号の照合（中 4 桁または下 4 桁）。数字が 8 桁以上の番号だけ
create or replace function private.phone_matches(p_digits text, p_four text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select length(p_digits) >= 8 and (right(p_digits, 4) = p_four or substr(p_digits, length(p_digits) - 7, 4) = p_four);
$$;

-- ── 予約申請（Edge Function lesson から）──────────────────────────
-- p_candidates: [{ "day": "2026-12-08", "from": "10:00", "to": "20:00" }, ...]（1〜5 件。検査は Edge Function でも行う）
-- 戻り値: accepted / duplicate / rate_limited / invalid（利用者には照合の結果を返さない）
create or replace function private.lesson_request(
  p_ip text, p_key uuid, p_name text, p_name_key text, p_four text, p_candidates jsonb, p_locale text, p_max integer, p_max_days integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_student public.students;
  v_matches integer;
  v_req public.lesson_requests;
  v_parent uuid;
  v_no text;
  c jsonb;
  v_day date;
  v_from time;
  v_to time;
  v_n integer := 0;
begin
  if exists (select 1 from public.lesson_requests r where r.idempotency_key = p_key) then
    return 'duplicate';
  end if;
  if not private.rate_ok(p_ip, p_max) then
    return 'rate_limited';
  end if;
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) not between 1 and 5 then
    return 'invalid';
  end if;

  -- 照合: 有効な生徒で、氏名が一致し、電話番号の中 4 桁または下 4 桁が一致する人がちょうど 1 人
  select count(*) into v_matches from public.students s
    where s.status = 'active' and s.name_key = p_name_key and private.phone_matches(s.phone_digits, p_four);
  if v_matches = 1 then
    select * into v_student from public.students s
      where s.status = 'active' and s.name_key = p_name_key and private.phone_matches(s.phone_digits, p_four);
    -- 再調整を頼んだ申請があれば、その申し直しとしてつなぐ
    select r.id into v_parent from public.lesson_requests r
      where r.student_id = v_student.id and r.status = 'reschedule' order by r.created_at desc limit 1;
  end if;

  loop
    v_no := 'LR-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.lesson_requests r where r.request_no = v_no);
  end loop;

  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, locale, parent_request_id, idempotency_key)
  values (v_no, v_student.id, case when v_student.id is null then 'unmatched' else 'pending' end, p_name, p_four, p_locale, v_parent, p_key)
  on conflict (idempotency_key) do nothing
  returning * into v_req;
  if v_req.id is null then
    return 'duplicate';
  end if;

  for c in select * from jsonb_array_elements(p_candidates) loop
    v_day := (c ->> 'day')::date;
    v_from := (c ->> 'from')::time;
    v_to := (c ->> 'to')::time;
    if v_day < v_today or v_day > v_today + p_max_days or v_from >= v_to then
      raise exception 'invalid_candidate' using errcode = '22023';
    end if;
    insert into public.lesson_candidates (request_id, day, from_time, to_time) values (v_req.id, v_day, v_from, v_to);
    v_n := v_n + 1;
    -- 照合できた申請だけ、Apple カレンダーに【希望】の予定を作る（希望時間帯をそのまま）
    if v_student.id is not null then
      insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at)
      values (v_req.id, 'tentative', 'sonaria-' || v_req.request_no || '-' || to_char(v_day, 'YYYYMMDD') || '@sonaria',
              '【希望】' || v_student.full_name || '｜レッスン',
              (v_day + v_from) at time zone 'Asia/Tokyo', (v_day + v_to) at time zone 'Asia/Tokyo');
    end if;
  end loop;

  if v_parent is not null then
    update public.lesson_requests set status = 'closed', updated_at = now() where id = v_parent;
  end if;
  insert into public.lesson_activities (student_id, request_id, kind, note, data)
  values (v_student.id, v_req.id, 'requested', case when v_student.id is null then '予約申請（未照合）' else '予約申請' end, jsonb_build_object('candidates', v_n));
  return 'accepted';
end;
$$;
revoke all on function private.lesson_request(text, uuid, text, text, text, jsonb, text, integer, integer) from public, anon, authenticated;

-- ── 管理人: 生徒の承認（生徒番号の発行＋最初の契約）・却下・契約の変更 ─────────────
create or replace function public.admin_lesson_save_contract(
  p_student uuid, p_plan text, p_unit_price integer, p_monthly_fee integer, p_discount integer, p_discount_reason text,
  p_minutes integer, p_monthly_count integer, p_ticket_count integer, p_start date, p_note text
)
returns public.lesson_contracts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_row public.lesson_contracts;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from public.students s where s.id = p_student and s.status in ('pending', 'active')) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select coalesce(max(c.version), 0) + 1 into v_version from public.lesson_contracts c where c.student_id = p_student;
  update public.lesson_contracts c set superseded_at = now() where c.student_id = p_student and c.superseded_at is null;
  insert into public.lesson_contracts (student_id, version, plan_type, unit_price, monthly_fee, discount, discount_reason, lesson_minutes, monthly_count, ticket_count, start_date, note, created_by)
  values (p_student, v_version, p_plan, p_unit_price, p_monthly_fee, coalesce(p_discount, 0), nullif(p_discount_reason, ''), p_minutes, p_monthly_count, p_ticket_count, p_start, nullif(p_note, ''), auth.uid())
  returning * into v_row;
  insert into public.lesson_activities (student_id, kind, note, data, recorded_by)
  values (p_student, 'contract', '契約 第' || v_version || '版', to_jsonb(v_row) - 'id' - 'student_id' - 'created_by', auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_lesson_save_contract(uuid, text, integer, integer, integer, text, integer, integer, integer, date, text) from public, anon;
grant execute on function public.admin_lesson_save_contract(uuid, text, integer, integer, integer, text, integer, integer, integer, date, text) to authenticated;

create or replace function public.admin_lesson_approve_student(
  p_student uuid, p_plan text, p_unit_price integer, p_monthly_fee integer, p_discount integer, p_discount_reason text,
  p_minutes integer, p_monthly_count integer, p_ticket_count integer, p_start date, p_note text
)
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.students;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_row from public.students s where s.id = p_student for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  perform public.admin_lesson_save_contract(p_student, p_plan, p_unit_price, p_monthly_fee, p_discount, p_discount_reason, p_minutes, p_monthly_count, p_ticket_count, p_start, p_note);
  update public.students s set status = 'active', approved_at = now(), updated_at = now(),
    student_no = 'ST-' || lpad(nextval('private.student_no_seq')::text, 4, '0')
  where s.id = p_student returning * into v_row;
  insert into public.lesson_activities (student_id, kind, note, recorded_by) values (p_student, 'approved', '承認（' || v_row.student_no || '）', auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_lesson_approve_student(uuid, text, integer, integer, integer, text, integer, integer, integer, date, text) from public, anon;
grant execute on function public.admin_lesson_approve_student(uuid, text, integer, integer, integer, text, integer, integer, integer, date, text) to authenticated;

create or replace function public.admin_lesson_set_student_status(p_student uuid, p_status text, p_note text)
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.students;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_status not in ('rejected', 'archived', 'active') then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  update public.students s set status = p_status, updated_at = now(),
    admin_note = coalesce(nullif(p_note, ''), s.admin_note)
  where s.id = p_student and (p_status <> 'active' or s.status = 'archived')
  returning * into v_row;
  if v_row.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  insert into public.lesson_activities (student_id, kind, note, recorded_by) values (p_student, 'status', p_status, auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_lesson_set_student_status(uuid, text, text) from public, anon;
grant execute on function public.admin_lesson_set_student_status(uuid, text, text) to authenticated;

-- 未照合の申請を、管理人が生徒につなぐ（本人と確認できたとき）
create or replace function public.admin_lesson_link_request(p_request uuid, p_student uuid)
returns public.lesson_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_student public.students;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_student from public.students s where s.id = p_student and s.status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.lesson_requests r set student_id = p_student, status = 'pending', updated_at = now()
  where r.id = p_request and r.status = 'unmatched' returning * into v_req;
  if v_req.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at)
  select v_req.id, 'tentative', 'sonaria-' || v_req.request_no || '-' || to_char(c.day, 'YYYYMMDD') || '@sonaria',
         '【希望】' || v_student.full_name || '｜レッスン', (c.day + c.from_time) at time zone 'Asia/Tokyo', (c.day + c.to_time) at time zone 'Asia/Tokyo'
  from public.lesson_candidates c where c.request_id = v_req.id
  on conflict (uid) do nothing;
  insert into public.lesson_activities (student_id, request_id, kind, note, recorded_by) values (p_student, p_request, 'linked', '未照合の申請を生徒につないだ', auth.uid());
  return v_req;
end;
$$;
revoke all on function public.admin_lesson_link_request(uuid, uuid) from public, anon;
grant execute on function public.admin_lesson_link_request(uuid, uuid) to authenticated;

-- ── 管理人の回答（Edge Function lesson-admin から。メールの送信と一緒に行う）──────────────
-- 確定: 希望日と開始時刻。終了＝開始＋契約の標準時間。希望時間帯に収まらなければ拒否。仮の予定はすべて消し、確定の予定を 1 件
create or replace function private.lesson_confirm(p_request uuid, p_user uuid, p_day date, p_start time)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_student public.students;
  v_contract public.lesson_contracts;
  v_cand public.lesson_candidates;
  v_starts timestamptz;
  v_ends timestamptz;
  v_amount integer;
  v_booking public.lesson_bookings;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_req from public.lesson_requests r where r.id = p_request for update;
  if not found or v_req.student_id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_req.status = 'confirmed' then
    select * into v_booking from public.lesson_bookings b where b.request_id = p_request;
    return jsonb_build_object('already', true, 'booking_id', v_booking.id, 'starts_at', v_booking.starts_at, 'ends_at', v_booking.ends_at);
  end if;
  if v_req.status <> 'pending' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  select * into v_student from public.students s where s.id = v_req.student_id;
  select * into v_contract from public.lesson_contracts c where c.student_id = v_student.id and c.superseded_at is null;
  if v_contract.id is null then
    raise exception 'no_contract' using errcode = '22023';
  end if;
  select * into v_cand from public.lesson_candidates c where c.request_id = p_request and c.day = p_day;
  if not found then
    raise exception 'not_candidate' using errcode = '22023';
  end if;
  -- 日付をまたがないよう、時刻ではなく日時で比べる
  if p_start < v_cand.from_time or (p_day + p_start) + make_interval(mins => v_contract.lesson_minutes) > (p_day + v_cand.to_time) then
    raise exception 'outside_range' using errcode = '22023';
  end if;
  v_starts := (p_day + p_start) at time zone 'Asia/Tokyo';
  v_ends := v_starts + make_interval(mins => v_contract.lesson_minutes);
  -- 予約済み金額: 月額・回数券はレッスンごとに計上しない
  v_amount := case when v_contract.plan_type in ('single', 'custom') then greatest(coalesce(v_contract.unit_price, 0) - v_contract.discount, 0) else 0 end;

  insert into public.lesson_bookings (request_id, student_id, contract_id, starts_at, ends_at, booked_amount)
  values (p_request, v_student.id, v_contract.id, v_starts, v_ends, v_amount)
  returning * into v_booking;
  update public.lesson_requests r set status = 'confirmed', updated_at = now() where r.id = p_request;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
    where e.request_id = p_request and e.kind = 'tentative' and e.desired = 'present';
  insert into public.calendar_events (request_id, booking_id, kind, uid, summary, starts_at, ends_at)
  values (p_request, v_booking.id, 'confirmed', 'sonaria-' || v_req.request_no || '-confirmed@sonaria',
          '【確定】' || v_student.full_name || '｜' || case v_student.instrument when 'violin' then 'ヴァイオリン' when 'viola' then 'ヴィオラ' when 'cello' then 'チェロ' when 'bass' then 'コントラバス' when 'piano' then 'ピアノ' else '' end || 'レッスン',
          v_starts, v_ends)
  on conflict (uid) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, desired = 'present', sync_status = 'pending', updated_at = now(), booking_id = excluded.booking_id;
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_student.id, p_request, 'confirmed', '予約確定', jsonb_build_object('starts_at', v_starts, 'ends_at', v_ends, 'amount', v_amount), p_user);
  return jsonb_build_object('already', false, 'booking_id', v_booking.id, 'starts_at', v_starts, 'ends_at', v_ends, 'minutes', v_contract.lesson_minutes, 'amount', v_amount);
end;
$$;
revoke all on function private.lesson_confirm(uuid, uuid, date, time) from public, anon, authenticated;

-- 再調整の依頼: 申請は「再調整待ち」、仮の予定はすべて消す。元の希望日時は残す（lesson_candidates）
create or replace function private.lesson_reschedule(p_request uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.lesson_requests r set status = 'reschedule', updated_at = now()
  where r.id = p_request and r.status in ('pending', 'reschedule') and r.student_id is not null returning * into v_req;
  if v_req.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
    where e.request_id = p_request and e.kind = 'tentative' and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, recorded_by) values (v_req.student_id, p_request, 'reschedule', '再調整を依頼', p_user);
end;
$$;
revoke all on function private.lesson_reschedule(uuid, uuid) from public, anon, authenticated;

-- 確定予約の取り消し: 予約は取り消し、確定の予定を消す
create or replace function private.lesson_cancel(p_request uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.lesson_requests r set status = 'cancelled', updated_at = now()
  where r.id = p_request and r.status in ('pending', 'confirmed', 'reschedule', 'unmatched') returning * into v_req;
  if v_req.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  update public.lesson_bookings b set status = 'cancelled', updated_at = now() where b.request_id = p_request and b.status = 'booked';
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now() where e.request_id = p_request and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, recorded_by) values (v_req.student_id, p_request, 'cancelled', '取り消し', p_user);
end;
$$;
revoke all on function private.lesson_cancel(uuid, uuid) from public, anon, authenticated;

-- 実施済みにする（予約済み金額を売上へ。月額・回数券は 0 のまま）
create or replace function public.admin_lesson_mark_held(p_request uuid)
returns public.lesson_bookings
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
  update public.lesson_bookings b set status = 'held', updated_at = now() where b.request_id = p_request and b.status = 'booked' returning * into v_b;
  if v_b.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, p_request, 'held', 'レッスン実施', jsonb_build_object('amount', v_b.booked_amount), auth.uid());
  return v_b;
end;
$$;
revoke all on function public.admin_lesson_mark_held(uuid) from public, anon;
grant execute on function public.admin_lesson_mark_held(uuid) to authenticated;

-- メールの記録（Edge Function lesson-admin から）。同じ操作 ID なら最初の記録を返す
create or replace function private.lesson_mail_record(
  p_key uuid, p_user uuid, p_request uuid, p_kind text, p_to text, p_subject text, p_body text
)
returns public.email_notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.email_notifications;
  v_student uuid;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_row from public.email_notifications n where n.request_key = p_key;
  if found then
    return v_row;
  end if;
  select r.student_id into v_student from public.lesson_requests r where r.id = p_request;
  insert into public.email_notifications (request_key, request_id, student_id, kind, to_email, subject, body, created_by)
  values (p_key, p_request, v_student, p_kind, p_to, p_subject, p_body, p_user)
  on conflict (request_key) do nothing
  returning * into v_row;
  if v_row.id is null then
    select * into v_row from public.email_notifications n where n.request_key = p_key;
  end if;
  return v_row;
end;
$$;
revoke all on function private.lesson_mail_record(uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;

create or replace function private.lesson_mail_result(p_id uuid, p_ok boolean, p_provider text, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_notifications n set status = case when p_ok then 'sent' else 'failed' end,
    provider_id = p_provider, error = left(p_error, 500), sent_at = case when p_ok then now() else n.sent_at end
  where n.id = p_id;
$$;
revoke all on function private.lesson_mail_result(uuid, boolean, text, text) from public, anon, authenticated;

-- ── メールの署名（管理画面の設定。リポジトリには置かない）─────────────────
create or replace function public.admin_get_setting(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_key not in ('mail_signature') then
    raise exception 'invalid_key' using errcode = '22023';
  end if;
  return (select st.value from private.settings st where st.key = p_key);
end;
$$;
revoke all on function public.admin_get_setting(text) from public, anon;
grant execute on function public.admin_get_setting(text) to authenticated;

create or replace function public.admin_set_setting(p_key text, p_value text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_value, '')), '');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_key not in ('mail_signature') then
    raise exception 'invalid_key' using errcode = '22023';
  end if;
  if v is not null and length(v) > 1000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  if v is null then
    delete from private.settings where key = p_key;
  else
    insert into private.settings (key, value) values (p_key, v) on conflict (key) do update set value = excluded.value;
  end if;
  return v;
end;
$$;
revoke all on function public.admin_set_setting(text, text) from public, anon;
grant execute on function public.admin_set_setting(text, text) to authenticated;
