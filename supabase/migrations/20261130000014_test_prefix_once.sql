-- テストの予定のタイトルで【テスト】が二重になる問題の修正（2026-11-30）
-- テストの生徒の氏名にすでに【テスト】が入っているときは、予定の先頭に付け足さない
create or replace function private.calendar_test_prefix()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.request_id is not null and position('【テスト】' in new.summary) = 0
     and exists (select 1 from public.lesson_requests r where r.id = new.request_id and r.is_test) then
    new.summary := '【テスト】' || new.summary;
  end if;
  return new;
end;
$$;

-- 受付時の印付けも同じ条件にする（氏名に【テスト】があれば付け足さない）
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
    update public.calendar_events e set summary = '【テスト】' || e.summary where e.request_id = v_req.id and position('【テスト】' in e.summary) = 0;
  end if;
  return jsonb_build_object(
    'submission_id', v_sub.id, 'receipt_no', v_sub.receipt_no,
    'student_id', v_st.id,
    'request_id', v_req.id, 'request_no', v_req.request_no, 'matched', v_req.student_id is not null, 'request_status', v_req.status);
end;
$$;

-- すでに二重になった予定を直す（先頭の【テスト】を外す）
update public.calendar_events
   set summary = substr(summary, length('【テスト】') + 1)
 where summary like '【テスト】%【テスト】%';
