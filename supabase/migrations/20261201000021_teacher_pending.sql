-- やること: 講師登録の申請を「審査が終わっていないもの」で数える（読んだ・返信したでは消えない）。7 日以上放置は至急（2026-12-01）
-- 画面のバッジ（ホーム・案件・カレンダー・生徒・講師）は、この一覧から数える

create or replace function public.admin_next_actions()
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
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.urgent desc, x.since asc)
    from (
      -- 申込: 未読・未返信（受け付けたまま）
      select r.code, r.urgency = 'urgent' as urgent, r.title_ja, r.steps_ja, r.title_en, r.action_en,
             s.contact_name as name, s.receipt_no as ref, '/admin/inquiries/detail/?id=' || s.id as path, s.created_at as since, s.is_test
        from public.submissions s
        join private.next_action_rules r on r.code = 'submission_new'
       where s.kind <> 'teacher_application' and s.trashed_at is null and s.archived_at is null
         and s.status not in ('completed', 'cancelled', 'spam')
         and (s.read_at is null or s.replied_at is null)
      union all
      -- 講師登録の申請（審査が終わっていないもの）。7 日以上そのままなら至急
      select r.code, s.created_at < now() - interval '7 days', r.title_ja, r.steps_ja, r.title_en, r.action_en,
             coalesce(nullif(s.payload #>> '{public,displayName}', ''), s.contact_name), s.receipt_no, '/admin/teachers/', s.created_at, s.is_test
        from public.submissions s
        join private.next_action_rules r on r.code = 'teacher_new'
       where s.kind = 'teacher_application' and s.trashed_at is null and s.status in ('new', 'submitted', 'under_review')
      union all
      -- 申込: 入金済みで作業待ち（返信済み）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id, s.updated_at, s.is_test
        from public.submissions s join private.next_action_rules r on r.code = 'submission_paid'
       where s.trashed_at is null and s.archived_at is null and s.status = 'paid' and s.read_at is not null and s.replied_at is not null
      union all
      -- 異議申し立て（至急）
      select r.code, true, r.title_ja, r.steps_ja, r.title_en, r.action_en, s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id, p.updated_at, s.is_test
        from public.payments p join public.submissions s on s.id = p.submission_id join private.next_action_rules r on r.code = 'payment_disputed'
       where p.status = 'disputed'
      union all
      -- 予約申請（回答待ち・未照合）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, coalesce(st.full_name, q.entered_name), q.request_no, '/admin/lessons/detail/?id=' || q.id, q.created_at, q.is_test
        from public.lesson_requests q
        left join public.students st on st.id = q.student_id
        join private.next_action_rules r on r.code = case when q.status = 'unmatched' then 'lesson_request_unmatched' else 'lesson_request_new' end
       where q.status in ('pending', 'unmatched')
      union all
      -- 支払い期限を過ぎて未入金（管理人が案内し直すか、取り消すか決める。メールはしない）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id,
             (case when (s.admin_data #>> '{payment,dueDate}') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data #>> '{payment,dueDate}')::date end)::timestamptz, s.is_test
        from public.submissions s join private.next_action_rules r on r.code = 'payment_overdue'
       where s.trashed_at is null and s.archived_at is null and s.status not in ('completed', 'cancelled', 'spam', 'paid', 'in_progress', 'delivered')
         and coalesce(s.admin_data #>> '{payment,status}', '') not in ('paid', 'refunded')
         and (case when (s.admin_data #>> '{payment,dueDate}') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data #>> '{payment,dueDate}')::date end) < (now() at time zone 'Asia/Tokyo')::date
         and not exists (select 1 from public.payments p where p.submission_id = s.id and p.status in ('paid', 'overpaid'))
      union all
      -- 納期が 2 日以内（過ぎたものも）。納品前のもの
      select r.code, coalesce((case when (s.admin_data ->> 'dueDate') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data ->> 'dueDate')::date end) < (now() at time zone 'Asia/Tokyo')::date, false), r.title_ja, r.steps_ja, r.title_en, r.action_en,
             s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id, (case when (s.admin_data ->> 'dueDate') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data ->> 'dueDate')::date end)::timestamptz, s.is_test
        from public.submissions s join private.next_action_rules r on r.code = 'delivery_due_soon'
       where s.trashed_at is null and s.archived_at is null and s.status not in ('completed', 'cancelled', 'spam', 'delivered')
         and (case when (s.admin_data ->> 'dueDate') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data ->> 'dueDate')::date end) <= (now() at time zone 'Asia/Tokyo')::date + 2
      union all
      -- 生徒へのメール（送信元が未設定の間は、管理人がメールアプリで送る）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, coalesce(st.full_name, q.entered_name), q.request_no,
             '/admin/lessons/detail/?id=' || q.id, n.created_at, q.is_test
        from public.email_notifications n
        join public.lesson_requests q on q.id = n.request_id
        left join public.students st on st.id = q.student_id
        join private.next_action_rules r on r.code = 'student_mail_manual'
       where n.status = 'manual'
      union all
      -- 生徒の登録（承認待ち）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, st.full_name, null, '/admin/students/detail/?id=' || st.id, st.created_at, st.is_test
        from public.students st join private.next_action_rules r on r.code = 'student_new'
       where st.status = 'pending'
    ) x
  ), '[]'::jsonb);
end;
$$;
