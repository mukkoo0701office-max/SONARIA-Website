-- レッスンの流れの作り直し（2026-12-19 運営者の指示）
-- 体験レッスンの入り口をなくし、「生徒登録 → 予約システム」だけにする。
--   1) 生徒登録で「新規の生徒」か「STRAURA の前から習っている生徒（既存）」かを選ぶ（students.student_type）
--   2) 新規の生徒の初回のレッスンは 1,000 円。2 回目からは承認のときに決めた契約の値段（lesson_bookings.first_lesson）
--   3) レッスンを確定するときに、レッスン場所（自宅／その他）を選んでメールで送る。その他に打った場所は覚えて、次から選べる
--   4) 生徒登録への返事の文例（登録のお礼と予約の案内）を管理画面に保存する
-- 自宅の住所・電話番号などは公開リポジトリに置かない（private.settings。メールの署名・振込先と同じ扱い）
-- 表・行を消す変更や、データが失われる変更はしない（列と表と関数を足し、確定の関数を置き換えるだけ）

-- ── 1) 新規／既存 ─────────────────────────────────────────────
-- null は「この仕組みの前に登録した生徒（選んでいない）」。初回の料金は付けない
alter table public.students add column if not exists student_type text check (student_type is null or student_type in ('new', 'existing'));

create or replace function public.admin_lesson_set_student_type(p_id uuid, p_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('new', 'existing') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.students s set student_type = p_type, updated_at = now()
   where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.admin_lesson_set_student_type(uuid, text) from public, anon;
grant execute on function public.admin_lesson_set_student_type(uuid, text) to authenticated;

-- ── 2)・3) 予約の列 ────────────────────────────────────────────
alter table public.lesson_bookings add column if not exists first_lesson boolean not null default false;
alter table public.lesson_bookings add column if not exists place_kind text check (place_kind is null or place_kind in ('home', 'other'));
alter table public.lesson_bookings add column if not exists place_text text check (place_text is null or char_length(place_text) <= 300);

-- 初回のレッスンの料金（円・税込み）。公開ページの表示（frontend の料金表 lesson.trial）と同じ額
create or replace function private.lesson_first_price()
returns integer
language sql
immutable
as $$ select 1000 $$;
revoke all on function private.lesson_first_price() from public, anon, authenticated;

-- 確定: 新規の生徒で、これまでに数えるレッスン（確定・実施・キャンセル料あり）が無ければ初回（1,000 円）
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
  v_first boolean;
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
    return jsonb_build_object('already', true, 'booking_id', v_booking.id, 'starts_at', v_booking.starts_at, 'ends_at', v_booking.ends_at, 'first_lesson', v_booking.first_lesson, 'amount', v_booking.booked_amount);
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
  v_first := coalesce(v_student.student_type = 'new', false) and not exists (
    select 1 from public.lesson_bookings b
     where b.student_id = v_student.id and (b.status in ('booked', 'held') or (b.status = 'cancelled' and b.cancel_charged)));
  -- 予約済み金額: 初回は 1,000 円。月額・回数券はレッスンごとに計上しない
  v_amount := case
    when v_first then private.lesson_first_price()
    when v_contract.plan_type in ('single', 'custom') then greatest(coalesce(v_contract.unit_price, 0) - v_contract.discount, 0)
    else 0 end;

  insert into public.lesson_bookings (request_id, student_id, contract_id, starts_at, ends_at, booked_amount, first_lesson)
  values (p_request, v_student.id, v_contract.id, v_starts, v_ends, v_amount, v_first)
  returning * into v_booking;
  update public.lesson_requests r set status = 'confirmed', updated_at = now() where r.id = p_request;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
    where e.request_id = p_request and e.kind = 'tentative' and e.desired = 'present';
  insert into public.calendar_events (request_id, booking_id, kind, uid, summary, starts_at, ends_at)
  values (p_request, v_booking.id, 'confirmed', 'sonaria-' || v_req.request_no || '-confirmed@sonaria',
          '【確定】' || v_student.full_name || '｜' || case v_student.instrument when 'violin' then 'ヴァイオリン' when 'viola' then 'ヴィオラ' when 'cello' then 'チェロ' when 'bass' then 'コントラバス' when 'piano' then 'ピアノ' else '' end || 'レッスン' || case when v_first then '（初回）' else '' end,
          v_starts, v_ends)
  on conflict (uid) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, desired = 'present', sync_status = 'pending', updated_at = now(), booking_id = excluded.booking_id, summary = excluded.summary;
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_student.id, p_request, 'confirmed', case when v_first then '予約確定（初回）' else '予約確定' end, jsonb_build_object('starts_at', v_starts, 'ends_at', v_ends, 'amount', v_amount, 'first_lesson', v_first), p_user);
  return jsonb_build_object('already', false, 'booking_id', v_booking.id, 'starts_at', v_starts, 'ends_at', v_ends, 'minutes', v_contract.lesson_minutes, 'amount', v_amount, 'first_lesson', v_first);
end;
$$;
revoke all on function private.lesson_confirm(uuid, uuid, date, time) from public, anon, authenticated;

-- ── 3) レッスン場所 ─────────────────────────────────────────────
-- その他の場所（管理人が打ったもの）を覚えておく。次から選べるように、新しく使った順に出す。
-- 打ち間違いは「一覧から外す」（hidden。行は残す。同じ場所をまた打てば一覧に戻る）
create table if not exists public.lesson_places (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (char_length(label) between 1 and 300),
  use_count integer not null default 1 check (use_count >= 0),
  hidden boolean not null default false,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- 権限: 管理人だけが読める。書き込みは関数だけ（ほかのレッスンの表と同じ）
alter table public.lesson_places enable row level security;
revoke all on public.lesson_places from public, anon, authenticated;
grant select on public.lesson_places to authenticated;
create policy lesson_places_admin_read on public.lesson_places for select to authenticated using (public.is_admin());

-- 確定した予約に場所を記録する（lesson-admin から。管理人の確認はそこで済んでいる）。その他なら覚える
create or replace function private.lesson_set_place(p_request uuid, p_kind text, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_text, '')), '');
begin
  if p_kind is null or p_kind not in ('home', 'other') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if p_kind = 'other' and (v is null or char_length(v) > 300) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.lesson_bookings b set place_kind = p_kind, place_text = case when p_kind = 'other' then v end, updated_at = now()
   where b.request_id = p_request;
  if p_kind = 'other' then
    insert into public.lesson_places (label) values (v)
      on conflict (label) do update set use_count = public.lesson_places.use_count + 1, last_used_at = now(), hidden = false;
  end if;
end;
$$;
revoke all on function private.lesson_set_place(uuid, text, text) from public, anon, authenticated;

create or replace function public.admin_lesson_hide_place(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.lesson_places p set hidden = true where p.id = p_id;
end;
$$;
revoke all on function public.admin_lesson_hide_place(uuid) from public, anon;
grant execute on function public.admin_lesson_hide_place(uuid) to authenticated;

-- 自宅のレッスン場所（場所の名前と住所の文章。確定のメールにそのまま入れる）
create or replace function public.admin_get_lesson_home()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value from private.settings st where st.key = 'lesson_home_place');
end;
$$;
revoke all on function public.admin_get_lesson_home() from public, anon;
grant execute on function public.admin_get_lesson_home() to authenticated;

create or replace function public.admin_set_lesson_home(p_text text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := btrim(coalesce(p_text, ''), E' \t\r\n');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if length(v) > 300 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  insert into private.settings (key, value) values ('lesson_home_place', v)
    on conflict (key) do update set value = excluded.value;
  return v;
end;
$$;
revoke all on function public.admin_set_lesson_home(text) from public, anon;
grant execute on function public.admin_set_lesson_home(text) to authenticated;

-- ── 4) 生徒登録への返事の文例 ──────────────────────────────────
-- 生徒の詳しい画面から、件名と本文を入れたメールアプリを開いて送る（送った記録は付けない）
-- private.settings の lesson_welcome（JSON: subject, body）。本文の「{お名前}」「○○ ○○○」は画面が生徒の氏名に置き換える
create or replace function public.admin_get_lesson_welcome()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value::jsonb from private.settings st where st.key = 'lesson_welcome');
end;
$$;
revoke all on function public.admin_get_lesson_welcome() from public, anon;
grant execute on function public.admin_get_lesson_welcome() to authenticated;

create or replace function public.admin_set_lesson_welcome(p_subject text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if length(v_subject) > 200 or length(v_body) > 4000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  v := jsonb_build_object('subject', v_subject, 'body', v_body);
  insert into private.settings (key, value) values ('lesson_welcome', v::text)
    on conflict (key) do update set value = excluded.value;
  return v;
end;
$$;
revoke all on function public.admin_set_lesson_welcome(text, text) from public, anon;
grant execute on function public.admin_set_lesson_welcome(text, text) to authenticated;

-- ── 5) 生徒ごとのレッスン場所（2026-12-19 運営者の指示）──────────────
-- 管理人が生徒の情報に「自宅」か「出張（場所を記入）」を入れておく。確定のときの初期値になる。
-- place_kind の other は出張（画面の表記）。出張先は lesson_places に覚えて、次から選べる
alter table public.students add column if not exists place_kind text check (place_kind is null or place_kind in ('home', 'other'));
alter table public.students add column if not exists place_text text check (place_text is null or char_length(place_text) <= 300);

create or replace function public.admin_lesson_set_student_place(p_id uuid, p_kind text, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_text, '')), '');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('home', 'other') or (p_kind = 'other' and (v is null or char_length(v) > 300)) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.students s set place_kind = p_kind, place_text = case when p_kind = 'other' then v end, updated_at = now()
   where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_kind = 'other' then
    insert into public.lesson_places (label) values (v)
      on conflict (label) do update set use_count = public.lesson_places.use_count + 1, last_used_at = now(), hidden = false;
  end if;
end;
$$;
revoke all on function public.admin_lesson_set_student_place(uuid, text, text) from public, anon;
grant execute on function public.admin_lesson_set_student_place(uuid, text, text) to authenticated;

-- ── 6) 生徒登録と一緒に希望日を受け付ける（2026-12-19 運営者の指示）──────
-- 登録したらそのまま予約へ。照合（氏名＋中 4 桁）は要らない（登録した本人の送信のため）。生徒は承認待ちのまま、
-- 管理人は予約申請の画面で承認と確定を 1 度にする。公開の Edge Function（lesson）からだけ呼ぶ。
-- 送り直し（同じ登録の送信 ID）では申請を増やさない。【希望】の予定は承認のときに作る
create or replace function private.lesson_request_for_student(p_student uuid, p_key uuid, p_candidates jsonb, p_locale text, p_max_days integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  -- 登録の送信 ID から、予約申請の送信 ID を決める（送り直しで申請が増えない）
  v_key uuid := md5(p_key::text || ':request')::uuid;
  v_student public.students;
  v_req public.lesson_requests;
  v_no text;
  c jsonb;
  v_day date;
  v_from time;
  v_to time;
  v_n integer := 0;
begin
  if exists (select 1 from public.lesson_requests r where r.idempotency_key = v_key) then
    return 'duplicate';
  end if;
  select * into v_student from public.students s where s.id = p_student and s.deleted_at is null;
  if not found then
    return 'not_found';
  end if;
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) not between 1 and 5 then
    return 'invalid';
  end if;
  loop
    v_no := 'LR-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.lesson_requests r where r.request_no = v_no);
  end loop;
  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, locale, idempotency_key)
  values (v_no, v_student.id, 'pending', left(v_student.full_name, 100), coalesce(private.phone_middle(v_student.phone_digits), '0000'), case when p_locale = 'en' then 'en' else 'ja' end, v_key)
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
    -- 【希望】の予定は、承認したときに作る（承認前の人の名前をカレンダーに入れない。7) のトリガー）
  end loop;
  insert into public.lesson_activities (student_id, request_id, kind, note, data)
  values (v_student.id, v_req.id, 'requested', '生徒登録と一緒に予約申請', jsonb_build_object('candidates', v_n));
  return 'accepted';
end;
$$;
revoke all on function private.lesson_request_for_student(uuid, uuid, jsonb, text, integer) from public, anon, authenticated;

-- ── 7) 承認・却下のとき（2026-12-19）────────────────────────────
-- 承認したら、承認前に届いた希望日（6) の申請）を【希望】の予定にする（照合できた申請だけを予定にする今までの決まりと同じ）。
-- 却下したら、その生徒の回答待ちの申請を閉じる（やることに残さない）
create or replace function private.lesson_student_status_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'active' then
    insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at)
    select r.id, 'tentative', 'sonaria-' || r.request_no || '-' || to_char(c.day, 'YYYYMMDD') || '@sonaria',
           -- テストの印（【テスト】）は既存のトリガー calendar_test_prefix が 1 回だけ付ける
           '【希望】' || new.full_name || '｜レッスン',
           (c.day + c.from_time) at time zone 'Asia/Tokyo', (c.day + c.to_time) at time zone 'Asia/Tokyo'
      from public.lesson_requests r
      join public.lesson_candidates c on c.request_id = r.id
     where r.student_id = new.id and r.status = 'pending' and r.deleted_at is null
    on conflict (uid) do nothing;
  elsif old.status = 'pending' and new.status = 'rejected' then
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.student_id = new.id and r.status = 'pending';
  end if;
  return new;
end;
$$;
revoke all on function private.lesson_student_status_changed() from public, anon, authenticated;
create trigger students_lesson_status_changed
  after update of status on public.students
  for each row when (old.status is distinct from new.status)
  execute function private.lesson_student_status_changed();
