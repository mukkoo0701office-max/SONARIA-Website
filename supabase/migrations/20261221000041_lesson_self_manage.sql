-- 生徒が自分でレッスンの取り消しと日程の変更の依頼をする（2026-12-21 運営者の指示）
-- 運営者の言葉: 「その生徒がレッスンをキャンセルとかレッスンを変更したいときにあるリンクをしたら、またこうレッスンキャンセルだったり
--   希望日を出し直したりできるようなものをつけてほしい。手で変更っていうのはやめたい。」
-- 仕組み:
--   1) 確定した予約ごとに、推測できない合言葉（manage_token）を持つ。確定・日時の変更のお知らせのメールに、その予約の管理ページへの
--      リンク（/lessons/manage/?t=<合言葉>）を入れる。合言葉はリンクにだけ使い、管理人への通知・一覧には出さない
--   2) 生徒はリンクから「取り消し」か「希望日の出し直し（変更の依頼）」ができる（公開の Edge Function lesson から、下の private の関数だけで）
--      - 取り消し: 日本時間でレッスンの日になっていたら（その日の 0:00 以降）キャンセル料あり（1 回分として扱う）。それより前は料金なし
--        （確定メールの文「日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。」）
--      - 変更の依頼: レッスンの日の前日まで [提案]。新しい予約申請（replaces_booking に元の予約）を回答待ちで作る。元の予約は承認まで残す
--   3) 管理人が変更の依頼を確定すると、同じ処理の中で元の予約をキャンセル料なしで取り消してから、新しい予約を確定する
-- 設計: docs/lessons/LESSON_BOOKING_DESIGN.md・docs/decisions/0020-lesson-flow-20261219.md
-- 表・行を消す変更や、データが失われる変更はしない（列と関数を足し、通知の関数を置き換えるだけ）

-- ── 1) 列 ───────────────────────────────────────────────
-- 既存の予約にも 1 つずつ合言葉が入る（列の既定値で行ごとに作る）
alter table public.lesson_bookings add column if not exists manage_token uuid not null default gen_random_uuid();
create unique index if not exists lesson_bookings_manage_token_key on public.lesson_bookings (manage_token);

-- どの予約の変更の依頼か（生徒がリンクから出した申請だけに入る）。
-- 制約の名前を決めておく（PostgREST の埋め込みで lesson_bookings_request_id_fkey と区別して指定するため）
alter table public.lesson_requests add column if not exists replaces_booking uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'lesson_requests_replaces_booking_fkey') then
    alter table public.lesson_requests add constraint lesson_requests_replaces_booking_fkey
      foreign key (replaces_booking) references public.lesson_bookings (id) on delete set null;
  end if;
end $$;
create index if not exists lesson_requests_replaces_idx on public.lesson_requests (replaces_booking) where replaces_booking is not null;

-- ── 通知の文言（管理人へのメール。個人情報・合言葉は載せない）──────────────
insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('lesson_change_new', 'normal', '生徒からレッスン日の変更の依頼が届きました',
    array['リンクを開き、元の予約と新しい希望日を確認する', '日を選び、開始時刻を回して「確定する」（元の予約は自動で取り消され、生徒には日時の変更のお知らせが届く）', '合わなければ「再調整を依頼」（元の予約はそのまま残る）'],
    'Lesson change request', 'Confirm a new day or ask to reschedule'),
  ('lesson_cancelled_by_student', 'normal', '生徒がリンクからレッスンを取り消しました',
    array['リンクを開き、取り消されたレッスンを確認する（当日の取り消しは、キャンセル料あり＝1 回分として記録済み）', '「生徒へのメール」に「メールアプリで送る分」が出ていれば、取り消しのお知らせを送って記録する'],
    'A student cancelled a lesson', 'Check the cancelled lesson')
on conflict (code) do update set title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- 予約申請が届いたときの通知: 変更の依頼は別の文言にする（それ以外は今までと同じ）
create or replace function private.notify_on_lesson_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then return new; end if;
  perform private.enqueue_admin_notify('req:' || new.id || ':new',
    case when new.replaces_booking is not null then 'lesson_change_new' when new.student_id is null then 'lesson_request_unmatched' else 'lesson_request_new' end,
    'lesson_request', new.id, new.request_no, '/admin/lessons/detail/?id=' || new.id, new.is_test);
  return new;
end;
$$;
revoke all on function private.notify_on_lesson_request() from public, anon, authenticated;

-- ── 2) 生徒用の関数（公開の Edge Function lesson からだけ呼ぶ）──────────────
-- 合言葉から予約を探す共通の条件: 申請・生徒が削除されていないこと。見つからなければ、理由を分けずに not_found

-- 読む: 日時・長さ・状態・生徒の表示名・楽器・言語・レッスンの日か・変更の依頼が回答待ちか、だけ。連絡先・契約・料金は返さない
create or replace function private.lesson_manage_get(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
  v_s public.students;
  v_state text;
begin
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select * into v_s from public.students s where s.id = v_b.student_id;
  v_state := case
    -- 変更の依頼が確定して、新しい予約に移ったもの
    when v_b.status = 'cancelled' and exists (
      select 1 from public.lesson_requests q where q.replaces_booking = v_b.id and q.status = 'confirmed' and q.deleted_at is null) then 'replaced'
    when v_b.status = 'cancelled' then 'cancelled'
    when v_b.status = 'held' or v_b.starts_at <= now() then 'past'
    else 'booked' end;
  return jsonb_build_object(
    'result', 'ok',
    'state', v_state,
    'starts_at', v_b.starts_at,
    'ends_at', v_b.ends_at,
    'minutes', (extract(epoch from (v_b.ends_at - v_b.starts_at)) / 60)::int,
    'name', v_s.full_name,
    'instrument', v_s.instrument,
    'locale', v_s.locale,
    'lesson_day', (now() at time zone 'Asia/Tokyo')::date >= (v_b.starts_at at time zone 'Asia/Tokyo')::date,
    'charged', v_b.cancel_charged,
    'change_pending', exists (
      select 1 from public.lesson_requests q where q.replaces_booking = v_b.id and q.status = 'pending' and q.deleted_at is null));
end;
$$;
revoke all on function private.lesson_manage_get(uuid) from public, anon, authenticated;

-- 取り消し: まだ始まっていない確定の予約だけ。日本時間でレッスンの日になっていたらキャンセル料あり（金額は残す）、前なら料金なし（0）。
-- 後始末は管理人の取り消し（private.lesson_cancel_with）と同じ。記録者は無し（生徒の操作）。回答待ちの変更の依頼は閉じる。
-- 同じ合言葉で 2 回呼んでも壊れない（2 回目は already_cancelled）
create or replace function private.lesson_manage_cancel(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
  v_req public.lesson_requests;
  v_charge boolean;
  v_closed uuid[];
begin
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null
   for update of b;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  if v_b.status = 'cancelled' then
    return jsonb_build_object('result', 'already_cancelled', 'charged', v_b.cancel_charged);
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    return jsonb_build_object('result', 'past');
  end if;
  -- 「日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。」（日本時間の日付で比べる）
  v_charge := (now() at time zone 'Asia/Tokyo')::date >= (v_b.starts_at at time zone 'Asia/Tokyo')::date;
  select * into v_req from public.lesson_requests r where r.id = v_b.request_id for update;

  update public.lesson_requests r set status = 'cancelled', updated_at = now()
   where r.id = v_b.request_id and r.status in ('pending', 'confirmed', 'reschedule', 'unmatched');
  update public.lesson_bookings b set status = 'cancelled', cancel_charged = v_charge, cancel_reason = 'student',
    booked_amount = case when v_charge then b.booked_amount else 0 end, updated_at = now()
   where b.id = v_b.id;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = v_b.request_id and e.desired = 'present';
  -- 回答待ち（再調整のお願い中も含む）の変更の依頼を閉じ、【希望】の予定も消す
  with c as (
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.replaces_booking = v_b.id and r.status in ('pending', 'reschedule') and r.deleted_at is null
    returning r.id)
  select coalesce(array_agg(c.id), '{}') into v_closed from c;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = any (v_closed) and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, v_b.request_id, 'cancelled',
          '取り消し（生徒がリンクから）' || case when v_charge then '・キャンセル料あり（当日）' else '' end,
          jsonb_build_object('charged', v_charge, 'reason', 'student', 'by', 'student', 'closed_changes', to_jsonb(v_closed)), null);
  perform private.enqueue_admin_notify('bk:' || v_b.id || ':student_cancel', 'lesson_cancelled_by_student', 'lesson_request', v_b.request_id,
    v_req.request_no, '/admin/lessons/detail/?id=' || v_b.request_id, v_req.is_test);
  return jsonb_build_object('result', 'cancelled', 'charged', v_charge, 'request_id', v_b.request_id, 'starts_at', v_b.starts_at, 'ends_at', v_b.ends_at);
end;
$$;
revoke all on function private.lesson_manage_cancel(uuid) from public, anon, authenticated;

-- 変更の依頼（希望日の出し直し）: レッスンの日の前日まで [提案]。レッスンの日になったら取り消しだけ。
-- 同じ生徒の新しい予約申請を回答待ちで作り、replaces_booking に元の予約を入れる。元の予約はそのまま残す（承認されるまで）。
-- 前の回答待ちの変更の依頼は閉じる。【希望】の予定・管理人への通知（insert のトリガー）は、今の予約申請と同じ。
-- p_candidates: [{ "day": "2026-12-08", "from": "10:00", "to": "20:00" }, ...]（1〜5 件。形の検査は Edge Function の checkCandidates でも行う）
create or replace function private.lesson_manage_change(p_token uuid, p_key uuid, p_candidates jsonb, p_max_days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_b public.lesson_bookings;
  v_old public.lesson_requests;
  v_student public.students;
  v_req public.lesson_requests;
  v_closed uuid[];
  v_no text;
  c jsonb;
  v_day date;
  v_from time;
  v_to time;
  v_n integer := 0;
begin
  -- 同じ送信の送り直し（連打・通信エラーのあとの再試行）は 1 件にまとめる
  select * into v_req from public.lesson_requests r where r.idempotency_key = p_key;
  if found then
    return jsonb_build_object('result', 'duplicate', 'request_id', v_req.id);
  end if;
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null
   for update of b;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  if v_b.status = 'cancelled' then
    return jsonb_build_object('result', 'already_cancelled');
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    return jsonb_build_object('result', 'past');
  end if;
  if v_today >= (v_b.starts_at at time zone 'Asia/Tokyo')::date then
    return jsonb_build_object('result', 'too_late');
  end if;
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) not between 1 and 5 then
    return jsonb_build_object('result', 'invalid');
  end if;
  select * into v_student from public.students s where s.id = v_b.student_id;
  select * into v_old from public.lesson_requests r where r.id = v_b.request_id;

  -- 前の変更の依頼（回答待ち・再調整のお願い中）を閉じ、【希望】の予定も消す
  with x as (
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.replaces_booking = v_b.id and r.status in ('pending', 'reschedule') and r.deleted_at is null
    returning r.id)
  select coalesce(array_agg(x.id), '{}') into v_closed from x;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = any (v_closed) and e.desired = 'present';

  loop
    v_no := 'LR-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.lesson_requests r where r.request_no = v_no);
  end loop;
  -- テストの申請から出た依頼はテストのまま（通知の件名の【テスト】・テストデータの削除の対象）
  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, locale, idempotency_key, replaces_booking, is_test)
  values (v_no, v_student.id, 'pending', left(v_student.full_name, 100), coalesce(private.phone_middle(v_student.phone_digits), '0000'),
          case when v_student.locale = 'en' then 'en' else 'ja' end, p_key, v_b.id, coalesce(v_old.is_test, false))
  on conflict (idempotency_key) do nothing
  returning * into v_req;
  if v_req.id is null then
    return jsonb_build_object('result', 'duplicate');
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
    -- 【希望】の予定（今の予約申請と同じ。変更の依頼と分かるように末尾に印）
    insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at)
    values (v_req.id, 'tentative', 'sonaria-' || v_req.request_no || '-' || to_char(v_day, 'YYYYMMDD') || '@sonaria',
            '【希望】' || v_student.full_name || '｜レッスン（日程の変更）',
            (v_day + v_from) at time zone 'Asia/Tokyo', (v_day + v_to) at time zone 'Asia/Tokyo')
    on conflict (uid) do nothing;
  end loop;

  insert into public.lesson_activities (student_id, request_id, kind, note, data)
  values (v_student.id, v_req.id, 'requested', '日程の変更の依頼（生徒がリンクから）', jsonb_build_object('candidates', v_n, 'replaces_booking', v_b.id, 'from_request', v_old.request_no));
  return jsonb_build_object('result', 'accepted', 'request_id', v_req.id, 'request_no', v_req.request_no);
end;
$$;
revoke all on function private.lesson_manage_change(uuid, uuid, jsonb, integer) from public, anon, authenticated;

-- ── 3) 管理人が変更の依頼を確定する（lesson-admin の confirm から）──────────────
-- 1 つのトランザクションで: 元の予約をキャンセル料なしで取り消す（メールは送らない）→ 新しい予約を確定する。
-- 取り消してから private.lesson_confirm を呼ぶので、元の予約が初回（1,000 円）なら、新しい予約も初回になる。
-- 途中で失敗したら（希望日の外・契約が無いなど）、元の予約は残る
create or replace function private.lesson_confirm_change(p_request uuid, p_user uuid, p_day date, p_start time)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_old public.lesson_bookings;
  v_old_req public.lesson_requests;
  v_r jsonb;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_req from public.lesson_requests r where r.id = p_request for update;
  if not found or v_req.replaces_booking is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_old from public.lesson_bookings b where b.id = v_req.replaces_booking for update;
  if v_req.status = 'pending' and v_old.id is not null then
    if v_old.status = 'held' then
      -- 元のレッスンが実施済みなら、変更はできない（新しい申請として扱うなら、管理人が「再調整を依頼」などで対応する）
      raise exception 'invalid_state' using errcode = '22023';
    end if;
    if v_old.status = 'booked' then
      update public.lesson_requests r set status = 'cancelled', updated_at = now()
       where r.id = v_old.request_id and r.status in ('pending', 'confirmed', 'reschedule', 'unmatched')
      returning * into v_old_req;
      update public.lesson_bookings b set status = 'cancelled', cancel_charged = false, cancel_reason = 'student', booked_amount = 0, updated_at = now()
       where b.id = v_old.id;
      update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
       where e.request_id = v_old.request_id and e.desired = 'present';
      insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
      values (v_old.student_id, v_old.request_id, 'cancelled', '日程の変更で取り消し（' || v_req.request_no || ' に移した・キャンセル料なし）',
              jsonb_build_object('charged', false, 'reason', 'student', 'moved_to', p_request), p_user);
    end if;
  end if;
  -- 確定（初回の判定・予定・記録は今までの確定と同じ）。同じ操作の送り直しは already を返す
  v_r := private.lesson_confirm(p_request, p_user, p_day, p_start);
  return v_r || jsonb_build_object('old_starts_at', v_old.starts_at, 'old_ends_at', v_old.ends_at, 'old_request_id', v_old.request_id);
end;
$$;
revoke all on function private.lesson_confirm_change(uuid, uuid, date, time) from public, anon, authenticated;

-- ── 4) 生徒の操作で送るメールの記録（取り消しのお知らせ）──────────────────
-- 管理人の操作の記録（private.lesson_mail_record）と同じ。管理人の確認が無い代わりに、公開の Edge Function lesson からだけ呼ぶ。
-- 同じ操作 ID なら同じ行を返す（二重に送らない）
create or replace function private.lesson_mail_record_system(p_key uuid, p_request uuid, p_kind text, p_to text, p_subject text, p_body text)
returns public.email_notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.email_notifications;
  v_student uuid;
begin
  select * into v_row from public.email_notifications n where n.request_key = p_key;
  if found then
    return v_row;
  end if;
  select r.student_id into v_student from public.lesson_requests r where r.id = p_request;
  insert into public.email_notifications (request_key, request_id, student_id, kind, to_email, subject, body, created_by)
  values (p_key, p_request, v_student, p_kind, p_to, p_subject, p_body, null)
  on conflict (request_key) do nothing
  returning * into v_row;
  if v_row.id is null then
    select * into v_row from public.email_notifications n where n.request_key = p_key;
  end if;
  return v_row;
end;
$$;
revoke all on function private.lesson_mail_record_system(uuid, uuid, text, text, text, text) from public, anon, authenticated;
