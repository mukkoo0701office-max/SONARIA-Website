-- 生徒管理を実用的に（2026-12-01 運営者の要望）
-- 1. 確定したレッスンの日時を変える（先生からのリスケ）。予約・Apple カレンダーの確定の予定を同じ行のまま動かす
-- 2. 確定したレッスンの取り消しで、理由（生徒の都合・先生の都合）とキャンセル料の有無を記録する（その都度先生が選ぶ）
-- 3. 生徒への領収書（発行者: SONARIA＋運営者の氏名・住所。管理画面で登録し、リポジトリには置かない）
--    PDF は管理画面の印刷画面から作り、メールに添付して送る（生徒側には公開しない）

-- ── 1. 日時の変更 ───────────────────────────────────────
-- レッスンの長さは今の予約のまま。確定の予定（calendar_events）は同じ行・同じ UID のまま動かす（iCloud の予定も同じものが動く）
create or replace function private.lesson_move(p_request uuid, p_user uuid, p_day date, p_start time)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_b public.lesson_bookings;
  v_old_s timestamptz;
  v_old_e timestamptz;
  v_s timestamptz;
  v_e timestamptz;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_req from public.lesson_requests r where r.id = p_request for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_b from public.lesson_bookings b where b.request_id = p_request and b.status = 'booked' for update;
  if v_req.status <> 'confirmed' or v_b.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  v_old_s := v_b.starts_at;
  v_old_e := v_b.ends_at;
  v_s := (p_day + p_start) at time zone 'Asia/Tokyo';
  v_e := v_s + (v_old_e - v_old_s);
  if v_s = v_old_s then
    return jsonb_build_object('unchanged', true, 'starts_at', v_s, 'ends_at', v_e, 'old_starts_at', v_old_s, 'old_ends_at', v_old_e);
  end if;
  update public.lesson_bookings b set starts_at = v_s, ends_at = v_e, updated_at = now() where b.id = v_b.id;
  update public.calendar_events e set starts_at = v_s, ends_at = v_e, desired = 'present', sync_status = 'pending', updated_at = now()
    where e.request_id = p_request and e.kind = 'confirmed';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, p_request, 'moved', '日時を変更',
          jsonb_build_object('from', v_old_s, 'to', v_s), p_user);
  return jsonb_build_object('unchanged', false, 'starts_at', v_s, 'ends_at', v_e, 'old_starts_at', v_old_s, 'old_ends_at', v_old_e,
                            'minutes', extract(epoch from (v_e - v_s))::int / 60);
end;
$$;
revoke all on function private.lesson_move(uuid, uuid, date, time) from public, anon, authenticated;

-- 日時の変更のお知らせ（move）もメールの記録に残す
alter table public.email_notifications drop constraint if exists email_notifications_kind_check;
alter table public.email_notifications add constraint email_notifications_kind_check check (kind in ('confirm', 'reschedule', 'message', 'cancel', 'move'));

-- ── 2. 取り消しの理由とキャンセル料 ───────────────────────────
alter table public.lesson_bookings add column if not exists cancel_charged boolean not null default false;
alter table public.lesson_bookings add column if not exists cancel_reason text check (cancel_reason in ('student', 'teacher'));

-- 理由・キャンセル料つきの取り消し。キャンセル料ありは「1 回分として扱う」（回数券・月の回数に数える。単発は予約済み金額を残す）
create or replace function private.lesson_cancel_with(p_request uuid, p_user uuid, p_charge boolean, p_reason text)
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
  update public.lesson_bookings b set status = 'cancelled', cancel_charged = coalesce(p_charge, false),
    cancel_reason = case when p_reason in ('student', 'teacher') then p_reason end,
    booked_amount = case when coalesce(p_charge, false) then b.booked_amount else 0 end, updated_at = now()
  where b.request_id = p_request and b.status = 'booked';
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now() where e.request_id = p_request and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_req.student_id, p_request, 'cancelled',
          '取り消し' || case p_reason when 'student' then '（生徒の都合）' when 'teacher' then '（先生の都合）' else '' end || case when coalesce(p_charge, false) then '・キャンセル料あり' else '' end,
          jsonb_build_object('charged', coalesce(p_charge, false), 'reason', p_reason), p_user);
end;
$$;
revoke all on function private.lesson_cancel_with(uuid, uuid, boolean, text) from public, anon, authenticated;

-- ── 3. 領収書 ────────────────────────────────────────────
create sequence if not exists private.lesson_receipt_seq;

create table if not exists public.lesson_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,                      -- 例: R2026-0001
  student_id uuid not null references public.students (id) on delete cascade,
  issued_on date not null,
  payer_name text not null check (length(payer_name) between 1 and 200), -- 宛名
  amount integer not null check (amount > 0 and amount <= 10000000), -- 税込みの円
  description text not null check (length(description) between 1 and 300), -- 但し書き
  paid_on date,
  paid_method text check (paid_method in ('cash', 'transfer', 'card', 'other')),
  booking_ids uuid[] not null default '{}',             -- 対象のレッスン（同じレッスンの重ね発行を防ぐ目安）
  issuer jsonb not null,                                -- 発行時点の発行者（あとで登録を変えても、出した領収書は変わらない）
  request_id uuid not null unique,                      -- 二重発行の防止
  created_by uuid,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text
);
create index if not exists lesson_receipts_student_idx on public.lesson_receipts (student_id, issued_on desc);
alter table public.lesson_receipts enable row level security;
drop policy if exists "lesson_receipts_admin_read" on public.lesson_receipts;
create policy "lesson_receipts_admin_read" on public.lesson_receipts for select to authenticated using (public.is_admin());
revoke all on public.lesson_receipts from public, anon, authenticated;
grant select on public.lesson_receipts to authenticated;

-- 発行者（屋号・氏名・住所）。private.settings の receipt_issuer（JSON）。リポジトリには置かない
create or replace function public.admin_get_receipt_issuer()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value::jsonb from private.settings st where st.key = 'receipt_issuer');
end;
$$;
revoke all on function public.admin_get_receipt_issuer() from public, anon;
grant execute on function public.admin_get_receipt_issuer() to authenticated;

create or replace function public.admin_set_receipt_issuer(p_issuer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  v := jsonb_build_object(
    'name', left(btrim(coalesce(p_issuer ->> 'name', '')), 100),
    'owner', left(btrim(coalesce(p_issuer ->> 'owner', '')), 100),
    'address', left(btrim(coalesce(p_issuer ->> 'address', '')), 300),
    'contact', left(btrim(coalesce(p_issuer ->> 'contact', '')), 200));
  if v ->> 'name' = '' or v ->> 'owner' = '' or v ->> 'address' = '' then
    raise exception 'issuer_incomplete' using errcode = '22023';
  end if;
  insert into private.settings (key, value) values ('receipt_issuer', v::text)
  on conflict (key) do update set value = excluded.value;
  return v;
end;
$$;
revoke all on function public.admin_set_receipt_issuer(jsonb) from public, anon;
grant execute on function public.admin_set_receipt_issuer(jsonb) to authenticated;

create or replace function public.admin_create_receipt(
  p_student uuid, p_payer text, p_amount integer, p_description text, p_issued_on date,
  p_paid_on date, p_paid_method text, p_booking_ids uuid[], p_request_id uuid)
returns public.lesson_receipts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_issuer jsonb;
  v_row public.lesson_receipts;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'request_id_required' using errcode = '22023';
  end if;
  select * into v_row from public.lesson_receipts r where r.request_id = p_request_id;
  if found then
    return v_row;
  end if;
  select st.value::jsonb into v_issuer from private.settings st where st.key = 'receipt_issuer';
  if v_issuer is null then
    raise exception 'issuer_missing' using errcode = '22023';
  end if;
  if not exists (select 1 from public.students s where s.id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.lesson_receipts (receipt_no, student_id, issued_on, payer_name, amount, description, paid_on, paid_method, booking_ids, issuer, request_id, created_by)
  values ('R' || to_char(coalesce(p_issued_on, (now() at time zone 'Asia/Tokyo')::date), 'YYYY') || '-' || lpad(nextval('private.lesson_receipt_seq')::text, 4, '0'),
          p_student, coalesce(p_issued_on, (now() at time zone 'Asia/Tokyo')::date), btrim(p_payer), p_amount, btrim(p_description), p_paid_on,
          case when p_paid_method in ('cash', 'transfer', 'card', 'other') then p_paid_method end,
          coalesce(p_booking_ids, '{}'), v_issuer, p_request_id, auth.uid())
  returning * into v_row;
  insert into public.lesson_activities (student_id, kind, note, data, recorded_by)
  values (p_student, 'receipt', '領収書を発行（' || v_row.receipt_no || '）', jsonb_build_object('receipt_id', v_row.id, 'amount', p_amount), auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_create_receipt(uuid, text, integer, text, date, date, text, uuid[], uuid) from public, anon;
grant execute on function public.admin_create_receipt(uuid, text, integer, text, date, date, text, uuid[], uuid) to authenticated;

-- 取り消し（消さずに「無効」にする。番号は欠番にしない）
create or replace function public.admin_void_receipt(p_id uuid, p_reason text)
returns public.lesson_receipts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.lesson_receipts;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.lesson_receipts r set voided_at = coalesce(r.voided_at, now()), void_reason = coalesce(r.void_reason, nullif(left(btrim(coalesce(p_reason, '')), 300), ''))
  where r.id = p_id returning * into v_row;
  if v_row.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.lesson_activities (student_id, kind, note, recorded_by) values (v_row.student_id, 'receipt_void', '領収書を無効にした（' || v_row.receipt_no || '）', auth.uid());
  return v_row;
end;
$$;
revoke all on function public.admin_void_receipt(uuid, text) from public, anon;
grant execute on function public.admin_void_receipt(uuid, text) to authenticated;
