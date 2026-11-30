-- 「次にやること」と管理人への通知の送り出し口（2026-11-30。docs/admin/ADMIN_UX_PLAN.md）
-- 原則:
-- - 案件が「管理人の番」に入った瞬間だけ、管理人へメールを 1 通（同じ状態で更新されても重複しない = dedupe_key）
-- - 管理人自身の操作（管理画面からの更新）では通知しない（auth.uid() があるとき）
-- - 自動で片付く結果（期限切れ・返金など）はメールしない（管理画面のホームで見る）
-- - メール・ホームの「やること」は同じ表（next_action_rules）から作る。メールに個人情報を載せない
-- 送信は Edge Functions が受付のあとに送り出す（_shared/adminNotify.ts）。失敗したものは次の受付・ホームを開いたときに再送する

-- ── やることの表（1 か所で文言を管理する） ─────────────────────────
create table if not exists private.next_action_rules (
  code text primary key,
  urgency text not null default 'normal' check (urgency in ('urgent', 'normal')),
  title_ja text not null,
  steps_ja text[] not null,
  title_en text not null,
  action_en text not null
);

insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('submission_new', 'normal', '新しい申込が届きました',
    array['リンクを開き、申込の内容を確認する', '「返信文をつくる」で最初の返信（見積もり・日程の確認など）を送る', '必要なら金額を確定し、状態を進める'],
    'New request received', 'Check the request and send the first reply'),
  ('teacher_new', 'normal', '講師登録の申請が届きました',
    array['リンクを開き、申請の内容を確認する', '審査を始め、掲載するか決める'],
    'New teacher application', 'Review the application'),
  ('submission_paid', 'normal', '入金がありました',
    array['リンクを開き、入金を確認する', '作業を始める（日程の連絡・制作・納品）'],
    'Payment received', 'Start the work'),
  ('payment_disputed', 'urgent', '【至急】カードの支払いに異議申し立てがありました',
    array['リンクを開き、どの支払いか確認する', 'Stripe のダッシュボードで証拠を提出する（期限があります）'],
    'Card payment disputed (urgent)', 'Submit evidence in Stripe before the deadline'),
  ('lesson_request_new', 'normal', 'レッスンの予約申請が届きました',
    array['リンクを開き、希望日を確認する', '日を選び、開始時刻を回して「確定する」', '合わなければ「再調整を依頼」'],
    'Lesson booking request', 'Confirm a day or ask to reschedule'),
  ('lesson_request_unmatched', 'normal', '照合できない予約申請が届きました',
    array['リンクを開き、氏名と電話番号の 4 桁を確認する', '承認済みの生徒なら「この生徒につなぐ」、違えば対応を決める'],
    'Unmatched booking request', 'Link it to a student or decide what to do'),
  ('student_new', 'normal', '新規生徒の登録申請が届きました',
    array['リンクを開き、氏名・連絡先・楽器を確認する', '契約（プラン・単価・標準の時間）を入れる', '「承認して生徒番号を発行」を押す'],
    'New student sign-up', 'Set the contract and approve')
on conflict (code) do update set urgency = excluded.urgency, title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- ── 送り出し口（outbox） ─────────────────────────────────────
create table if not exists private.admin_notify_outbox (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  code text not null references private.next_action_rules (code),
  entity text not null check (entity in ('submission', 'lesson_request', 'student', 'payment')),
  entity_id uuid not null,
  ref text,                      -- 受付番号・申請番号（個人情報ではない）
  path text not null,            -- 管理画面のパス（/admin/...）
  is_test boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists admin_notify_outbox_pending_idx on private.admin_notify_outbox (created_at) where status in ('pending', 'failed');

create or replace function private.enqueue_admin_notify(p_key text, p_code text, p_entity text, p_id uuid, p_ref text, p_path text, p_test boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.admin_notify_outbox (dedupe_key, code, entity, entity_id, ref, path, is_test)
  values (p_key, p_code, p_entity, p_id, p_ref, p_path, coalesce(p_test, false))
  on conflict (dedupe_key) do nothing;
$$;

-- 申込: 届いたとき（管理人の番）。入金: 届いてから時間がたって入金されたとき（申込と同時のカード払いは「届いた」の 1 通で足りる）
create or replace function private.notify_on_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then return new; end if; -- 管理人自身の操作では通知しない
  if tg_op = 'INSERT' then
    perform private.enqueue_admin_notify('sub:' || new.id || ':new', case when new.kind = 'teacher_application' then 'teacher_new' else 'submission_new' end,
      'submission', new.id, new.receipt_no, case when new.kind = 'teacher_application' then '/admin/teachers/' else '/admin/inquiries/detail/?id=' || new.id end, new.is_test);
  elsif new.status = 'paid' and old.status is distinct from 'paid' and new.created_at < now() - interval '30 minutes' then
    perform private.enqueue_admin_notify('sub:' || new.id || ':paid', 'submission_paid', 'submission', new.id, new.receipt_no, '/admin/inquiries/detail/?id=' || new.id, new.is_test);
  end if;
  return new;
end;
$$;
drop trigger if exists submissions_notify on public.submissions;
create trigger submissions_notify after insert or update of status on public.submissions
  for each row execute function private.notify_on_submission();

create or replace function private.notify_on_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receipt text;
  v_test boolean;
begin
  if auth.uid() is not null then return new; end if;
  if new.status = 'disputed' and (tg_op = 'INSERT' or old.status is distinct from 'disputed') then
    select receipt_no, is_test into v_receipt, v_test from public.submissions where id = new.submission_id;
    perform private.enqueue_admin_notify('pay:' || new.id || ':disputed', 'payment_disputed', 'payment', new.id, v_receipt, '/admin/inquiries/detail/?id=' || new.submission_id, v_test);
  end if;
  return new;
end;
$$;
drop trigger if exists payments_notify on public.payments;
create trigger payments_notify after insert or update of status on public.payments
  for each row execute function private.notify_on_payment();

create or replace function private.notify_on_lesson_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then return new; end if;
  perform private.enqueue_admin_notify('req:' || new.id || ':new', case when new.student_id is null then 'lesson_request_unmatched' else 'lesson_request_new' end,
    'lesson_request', new.id, new.request_no, '/admin/lessons/detail/?id=' || new.id, new.is_test);
  return new;
end;
$$;
drop trigger if exists lesson_requests_notify on public.lesson_requests;
create trigger lesson_requests_notify after insert on public.lesson_requests
  for each row execute function private.notify_on_lesson_request();

create or replace function private.notify_on_student()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null or new.status <> 'pending' then return new; end if;
  perform private.enqueue_admin_notify('stu:' || new.id || ':new', 'student_new', 'student', new.id, null, '/admin/students/detail/?id=' || new.id, new.is_test);
  return new;
end;
$$;
drop trigger if exists students_notify on public.students;
create trigger students_notify after insert on public.students
  for each row execute function private.notify_on_student();

-- テストの印は受付のあとに付く（private.mark_test）。送り出し口の行にも写す
create or replace function private.outbox_follow_test()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_test and not old.is_test then
    update private.admin_notify_outbox set is_test = true where entity_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists submissions_outbox_test on public.submissions;
create trigger submissions_outbox_test after update of is_test on public.submissions for each row execute function private.outbox_follow_test();
drop trigger if exists students_outbox_test on public.students;
create trigger students_outbox_test after update of is_test on public.students for each row execute function private.outbox_follow_test();
drop trigger if exists lesson_requests_outbox_test on public.lesson_requests;
create trigger lesson_requests_outbox_test after update of is_test on public.lesson_requests for each row execute function private.outbox_follow_test();

-- 送る分を取り出す（同時に動いても二重に送らない）。失敗は 5 回まで・3 日以内のものだけ再送
create or replace function private.claim_admin_notify(p_limit integer)
returns table (id uuid, code text, ref text, path text, is_test boolean, created_at timestamptz, urgency text, title_ja text, steps_ja text[])
language sql
security definer
set search_path = ''
as $$
  with picked as (
    select o.id from private.admin_notify_outbox o
     where o.status in ('pending', 'failed') and o.attempts < 5 and o.created_at > now() - interval '3 days'
     order by o.created_at
     limit greatest(1, least(p_limit, 50))
     for update skip locked
  ), bumped as (
    update private.admin_notify_outbox o set attempts = o.attempts + 1 from picked where o.id = picked.id
    returning o.id, o.code, o.ref, o.path, o.is_test, o.created_at
  )
  select b.id, b.code, b.ref, b.path, b.is_test, b.created_at, r.urgency, r.title_ja, r.steps_ja
    from bumped b join private.next_action_rules r on r.code = b.code;
$$;

create or replace function private.finish_admin_notify(p_id uuid, p_status text, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.admin_notify_outbox
     set status = p_status, last_error = left(p_error, 500), sent_at = case when p_status = 'sent' then now() else sent_at end
   where id = p_id;
$$;

-- ── ホームの「やること」（いまの状態から作る。メールと同じ表の文言） ──────────────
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
             s.contact_name as name, s.receipt_no as ref,
             case when s.kind = 'teacher_application' then '/admin/teachers/' else '/admin/inquiries/detail/?id=' || s.id end as path, s.created_at as since, s.is_test
        from public.submissions s
        join private.next_action_rules r on r.code = case when s.kind = 'teacher_application' then 'teacher_new' else 'submission_new' end
       where s.trashed_at is null and s.archived_at is null
         and s.status not in ('completed', 'cancelled', 'spam', 'approved', 'published', 'unpublished', 'rejected')
         and (s.read_at is null or s.replied_at is null)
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
      -- 生徒の登録（承認待ち）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, st.full_name, null, '/admin/students/detail/?id=' || st.id, st.created_at, st.is_test
        from public.students st join private.next_action_rules r on r.code = 'student_new'
       where st.status = 'pending'
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
