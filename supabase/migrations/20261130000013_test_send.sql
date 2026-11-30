-- テスト送信の仕組み（2026-11-30 運営者決定: 本番にテストの印・テストの生徒のメールは運営者のアドレス・ボタンで消すまで残す）
-- 設計: docs/testing/TEST_SEND.md
-- - テストの印は、合言葉（TEST_SUBMIT_TOKEN）を付けた送信にだけ受付関数が付ける。一般の送信はテストにならない
-- - テストの生徒の番号は TS-0001 から（本物の ST-0001 からの連番を消費しない）
-- - Apple カレンダーの予定のタイトルに【テスト】を付ける（本物の予定と見分ける）
-- - 削除は管理人がボタンを押したときだけ（admin_delete_test_data）

alter table public.submissions add column is_test boolean not null default false;
alter table public.students add column is_test boolean not null default false;
alter table public.lesson_requests add column is_test boolean not null default false;

create sequence private.test_student_no_seq start 1;

-- 受付関数から: 送信 ID で特定した行にテストの印を付け、管理画面のリンク用の ID を返す
create or replace function private.mark_test(p_key uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_st public.students;
  v_req public.lesson_requests;
begin
  update public.submissions s set is_test = true where s.idempotency_key = p_key returning * into v_sub;
  update public.students s set is_test = true where s.idempotency_key = p_key returning * into v_st;
  update public.lesson_requests r set is_test = true where r.idempotency_key = p_key returning * into v_req;
  if v_req.id is not null then
    update public.calendar_events e set summary = '【テスト】' || e.summary where e.request_id = v_req.id and e.summary not like '【テスト】%';
  end if;
  return jsonb_build_object(
    'submission_id', v_sub.id, 'receipt_no', v_sub.receipt_no,
    'student_id', v_st.id,
    'request_id', v_req.id, 'request_no', v_req.request_no, 'matched', v_req.student_id is not null, 'request_status', v_req.status);
end;
$$;
revoke all on function private.mark_test(uuid) from public, anon, authenticated;

-- テストの申請に後から作られる予定（確定など）にも【テスト】を付ける
create or replace function private.calendar_test_prefix()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.request_id is not null and new.summary not like '【テスト】%'
     and exists (select 1 from public.lesson_requests r where r.id = new.request_id and r.is_test) then
    new.summary := '【テスト】' || new.summary;
  end if;
  return new;
end;
$$;
create trigger calendar_events_test_prefix before insert or update of summary on public.calendar_events
  for each row execute function private.calendar_test_prefix();

-- テストの生徒の承認: 番号を TS-xxxx にする（本物の番号を消費しない）。それ以外は従来と同じ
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
    student_no = case when s.is_test then 'TS-' || lpad(nextval('private.test_student_no_seq')::text, 4, '0')
                      else 'ST-' || lpad(nextval('private.student_no_seq')::text, 4, '0') end
  where s.id = p_student returning * into v_row;
  insert into public.lesson_activities (student_id, kind, note, recorded_by) values (p_student, 'approved', '承認（' || v_row.student_no || '）', auth.uid());
  return v_row;
end;
$$;

-- テストの状態の要約（テスト送信の手順の「確認」から。合言葉つきの受付関数だけが呼ぶ）。テストの行だけを返す
create or replace function private.test_summary()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'no', s.student_no, 'name', s.full_name, 'status', s.status) order by s.created_at) from public.students s where s.is_test), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'no', r.request_no, 'status', r.status, 'name', r.entered_name,
        'candidates', (select jsonb_agg(jsonb_build_object('day', c.day, 'from', to_char(c.from_time, 'HH24:MI'), 'to', to_char(c.to_time, 'HH24:MI')) order by c.day) from public.lesson_candidates c where c.request_id = r.id),
        'booking', (select jsonb_build_object('starts_at', b.starts_at, 'ends_at', b.ends_at, 'status', b.status, 'amount', b.booked_amount) from public.lesson_bookings b where b.request_id = r.id),
        'calendar', (select jsonb_agg(jsonb_build_object('summary', e.summary, 'starts_at', e.starts_at, 'desired', e.desired, 'sync', e.sync_status) order by e.starts_at) from public.calendar_events e where e.request_id = r.id),
        'mails', (select jsonb_agg(jsonb_build_object('subject', n.subject, 'status', n.status, 'error', n.error) order by n.created_at) from public.email_notifications n where n.request_id = r.id)
      ) order by r.created_at) from public.lesson_requests r where r.is_test), '[]'::jsonb),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'receipt', s.receipt_no, 'kind', s.kind, 'status', s.status,
        'payments', (select jsonb_agg(jsonb_build_object('method', p.method, 'status', p.status, 'amount', p.amount, 'currency', p.currency) order by p.created_at) from public.payments p where p.submission_id = s.id)
      ) order by s.created_at) from public.submissions s where s.is_test), '[]'::jsonb));
$$;
revoke all on function private.test_summary() from public, anon, authenticated;

-- 管理人: テストデータの件数と削除（削除は管理人がボタンを押したときだけ）
-- TODO: Apple カレンダーの同期を作ったら、削除の前に予定を「消すべき」にして iCloud からも消す
create or replace function public.admin_test_data_counts()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'submissions', (select count(*) from public.submissions where is_test),
    'students', (select count(*) from public.students where is_test),
    'requests', (select count(*) from public.lesson_requests where is_test));
end;
$$;
revoke all on function public.admin_test_data_counts() from public, anon;
grant execute on function public.admin_test_data_counts() to authenticated;

create or replace function public.admin_delete_test_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_counts jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  v_counts := public.admin_test_data_counts();
  -- 申請に付いたメールの記録・予定・予約などは、申請・生徒の削除で一緒に消える（on delete cascade）
  delete from public.email_notifications n where n.request_id in (select id from public.lesson_requests where is_test)
    or n.student_id in (select id from public.students where is_test);
  delete from public.lesson_requests where is_test;
  delete from public.students where is_test;
  -- 決済の記録は申込の削除を止める（restrict）ので先に消す
  delete from public.payments p where p.submission_id in (select id from public.submissions where is_test);
  delete from public.submissions where is_test;
  return v_counts;
end;
$$;
revoke all on function public.admin_delete_test_data() from public, anon;
grant execute on function public.admin_delete_test_data() to authenticated;
