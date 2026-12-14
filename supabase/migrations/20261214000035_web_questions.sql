-- ホームページ制作の「事前の質問フォーム」（docs/web-business/12-questionnaire.md・決定 docs/decisions/0018-web-questionnaire-20261213.md）
-- 方針:
--   - 申込（submissions の kind = 'web_order'）ごとに 1 行。申込を削除すると一緒に消える（保存期間は申込と同じ）[提案]
--   - お客さまは「その人だけが開けるリンク」（合言葉）で開く。データベースには合言葉の SHA-256 だけを保存する
--   - 出し直し・再送では、今の合言葉を prev_token_hash に移してから新しいものを入れる（直前の 1 つまで使える）。
--     完了画面のリンクと、メールに載せる出し直したリンクの両方が使える。2 回出し直すと最初のものは使えない
--   - 合言葉が使えるのは枠（web_campaign_slots）が held・confirmed のあいだ。回答を直せるのは held（期限内）のときだけ。confirmed は読むだけ [提案]
--   - お客さまに返すのは受付番号・回答済みか・前回の回答・直せるかだけ。氏名・メール・事業者名・価格は返さない
--   - 表は管理人だけが読める。書き込みは下の関数からだけ
--   - 回答は OpenAI（ChatGPT）に渡さない [確定 2026-12-13]。この移行は外部へ何も送らない

-- ── 表 ───────────────────────────────────────────────
create table if not exists public.web_questionnaires (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- 直前の合言葉のハッシュ（出し直す前のリンクも使えるようにする。直前の 1 つだけ）
  prev_token_hash text unique check (prev_token_hash is null or prev_token_hash ~ '^[0-9a-f]{64}$'),
  token_issued_at timestamptz not null default now(),
  -- 検査済みの回答（supabase/functions/_shared/webQuestions.ts の形）。未回答なら null
  answers jsonb check (answers is null or (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 20000)),
  answered_at timestamptz,            -- 最初に回答した日時
  updated_at timestamptz not null default now(),
  answer_version integer not null default 0 check (answer_version >= 0),  -- 保存のたびに 1 増える
  created_at timestamptz not null default now()
);

alter table public.web_questionnaires enable row level security;
create policy "web_questionnaires_admin_read" on public.web_questionnaires for select to authenticated using (public.is_admin());
revoke all on public.web_questionnaires from public, anon, authenticated;
grant select on public.web_questionnaires to authenticated;

-- ── 合言葉の発行・出し直し（受付関数 submit と管理人の出し直しから呼ぶ） ─────────────
-- 戻り値: issued（発行した・置き換えた）／not_web_order／closed（ゴミ箱の申込・枠が held・confirmed でない）
-- 回答は消さない。今の合言葉は prev_token_hash に移し、直前の 1 つまで使えるようにする（それより前のものは使えなくなる）
create or replace function private.web_questions_issue(p_submission uuid, p_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_trashed timestamptz;
  v_status text;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_hash' using errcode = '22023';
  end if;
  select s.kind, s.trashed_at into v_kind, v_trashed from public.submissions s where s.id = p_submission;
  if v_kind is distinct from 'web_order' then
    return 'not_web_order';
  end if;
  if v_trashed is not null then
    return 'closed';
  end if;
  select w.status into v_status from public.web_campaign_slots w where w.submission_id = p_submission;
  if v_status is null or v_status not in ('held', 'confirmed') then
    return 'closed';
  end if;
  insert into public.web_questionnaires as q (submission_id, token_hash, token_issued_at)
  values (p_submission, p_hash, now())
  -- 既にあれば、今の合言葉を直前の合言葉に移す（右辺の q.token_hash は置き換える前の値）
  on conflict (submission_id) do update set
    prev_token_hash = case when q.token_hash = excluded.token_hash then q.prev_token_hash else q.token_hash end,
    token_hash = excluded.token_hash, token_issued_at = now(), updated_at = now();
  return 'issued';
end;
$$;
revoke all on function private.web_questions_issue(uuid, text) from public, anon, authenticated;

-- ── お客さまの読み込み（質問フォームの受け口 web-questions から呼ぶ） ─────────────
-- 戻り値 result:
--   ok         受付番号・回答済みか・前回の回答・直せるか（editable）
--   closed     枠が held・confirmed でない（期限切れ・辞退・キャンセルなど）。中身は返さない
--   not_found  合言葉が違う（2 回以上前の出し直しで古くなったものを含む）
create or replace function private.web_questions_load(p_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q public.web_questionnaires;
  v_receipt text;
  v_status text;
  v_until timestamptz;
  v_editable boolean;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- 今の合言葉か、直前の合言葉のどちらかに一致すれば通す
  select q.* into v_q from public.web_questionnaires q where q.token_hash = p_hash or q.prev_token_hash = p_hash;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select s.receipt_no, w.status, w.held_until into v_receipt, v_status, v_until
  from public.submissions s join public.web_campaign_slots w on w.submission_id = s.id
  where s.id = v_q.submission_id and s.trashed_at is null;
  -- 期限を過ぎた仮受付（定期処理の前）は期限切れとして扱う
  if v_status = 'held' and v_until > now() then
    v_editable := true;
  elsif v_status = 'confirmed' then
    v_editable := false;
  else
    return jsonb_build_object('result', 'closed');
  end if;
  return jsonb_build_object(
    'result', 'ok',
    'receipt_no', v_receipt,
    'answered', v_q.answered_at is not null,
    'answers', v_q.answers,
    'editable', v_editable,
    'answered_at', v_q.answered_at,
    'updated_at', case when v_q.answered_at is null then null else v_q.updated_at end,
    'version', v_q.answer_version
  );
end;
$$;
revoke all on function private.web_questions_load(text) from public, anon, authenticated;

-- ── お客さまの保存（受け口で検査済みの回答だけを渡す） ─────────────────
-- 戻り値 result: saved（answered_at・version）／locked（枠が confirmed。読むだけ）／closed／not_found
create or replace function private.web_questions_save(p_hash text, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.web_questionnaires;
  v_status text;
  v_until timestamptz;
  v_first boolean;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- 形の最終確認（受け口の検査をすり抜けた値を保存しない）
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text) > 20000 then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  select q.* into v_q from public.web_questionnaires q where q.token_hash = p_hash or q.prev_token_hash = p_hash for update;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select w.status, w.held_until into v_status, v_until
  from public.submissions s join public.web_campaign_slots w on w.submission_id = s.id
  where s.id = v_q.submission_id and s.trashed_at is null;
  if v_status = 'confirmed' then
    return jsonb_build_object('result', 'locked');
  end if;
  if v_status is distinct from 'held' or v_until <= now() then
    return jsonb_build_object('result', 'closed');
  end if;
  v_first := v_q.answered_at is null;
  update public.web_questionnaires q set
    answers = p_answers,
    answered_at = coalesce(q.answered_at, now()),
    updated_at = now(),
    answer_version = q.answer_version + 1
  where q.id = v_q.id
  returning q.* into v_q;
  -- 対応記録には回答の中身を書かない（管理画面の質問フォームの欄で読む）
  insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
  values (v_q.submission_id, 'other', null,
          case when v_first then '事前の質問フォームの回答が届きました' else '事前の質問フォームの回答が直されました' end,
          jsonb_build_object('web_questionnaire', v_q.id, 'version', v_q.answer_version), v_first, gen_random_uuid());
  return jsonb_build_object('result', 'saved', 'answered_at', v_q.answered_at, 'updated_at', v_q.updated_at, 'version', v_q.answer_version);
end;
$$;
revoke all on function private.web_questions_save(text, jsonb) from public, anon, authenticated;

-- ── 管理画面 ───────────────────────────────────────────
-- 案件の質問フォームの状態と回答。unanswered_warning は「未回答のまま日程を決めようとしている」ときの警告に使う（止めない。決定 0018 #3）
create or replace function public.admin_web_questions(p_submission uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q public.web_questionnaires;
  v_kind text;
  v_status text;
  v_until timestamptz;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select s.kind into v_kind from public.submissions s where s.id = p_submission;
  if v_kind is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_kind <> 'web_order' then
    raise exception 'not_web_order' using errcode = '22023';
  end if;
  select w.status, w.held_until into v_status, v_until from public.web_campaign_slots w where w.submission_id = p_submission;
  select q.* into v_q from public.web_questionnaires q where q.submission_id = p_submission;
  return jsonb_build_object(
    'issued', v_q.id is not null,
    'token_issued_at', v_q.token_issued_at,
    'answered', v_q.answered_at is not null,
    'answers', v_q.answers,
    'answered_at', v_q.answered_at,
    'updated_at', case when v_q.answered_at is null then null else v_q.updated_at end,
    'version', coalesce(v_q.answer_version, 0),
    'slot_status', v_status,
    'held_until', v_until,
    -- お客さまがいま直せるか（枠が期限内の held）
    'editable', coalesce(v_status = 'held' and v_until > now(), false),
    'unanswered_warning', v_q.answered_at is null,
    -- 催促の目安: リンクを出してから 3 日たって未回答 [提案]（行が無い＝この機能より前の申込は false）
    'reminder_due', coalesce(v_q.answered_at is null and v_q.token_issued_at < now() - interval '3 days', false)
  );
end;
$$;
revoke all on function public.admin_web_questions(uuid) from public, anon;
grant execute on function public.admin_web_questions(uuid) to authenticated;

-- リンクの出し直し: 管理画面が新しい合言葉を作り、そのハッシュだけを渡す（合言葉そのものはデータベースに来ない）。
-- 回答済みでも出し直せる。回答は消さない。直前のリンク（完了画面のリンクなど）も使えるまま残し、それより前のものは使えなくなる。
-- この機能より前の申込（行が無い）にも発行できる。ゴミ箱の申込・終わった枠には出せない（invalid_state）
create or replace function public.admin_web_questions_reissue(p_submission uuid, p_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result text;
  v_q public.web_questionnaires;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from public.submissions s where s.id = p_submission) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_result := private.web_questions_issue(p_submission, p_hash);
  if v_result = 'not_web_order' then
    raise exception 'not_web_order' using errcode = '22023';
  elsif v_result = 'closed' then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  select q.* into v_q from public.web_questionnaires q where q.submission_id = p_submission;
  insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
  values (p_submission, 'other', auth.uid(), '事前の質問フォームのリンクを出し直しました（直前のリンクも使えます。それより前のものは使えません）',
          jsonb_build_object('web_questionnaire', v_q.id), false, gen_random_uuid());
  return jsonb_build_object('token_issued_at', v_q.token_issued_at, 'answered', v_q.answered_at is not null);
end;
$$;
revoke all on function public.admin_web_questions_reissue(uuid, text) from public, anon;
grant execute on function public.admin_web_questions_reissue(uuid, text) to authenticated;

-- ── やること（ホームの一覧。メールは送らない） ─────────────────────────
-- 日程が決まったら、案件の状態を「予約確定」（またはその先）にすると一覧から消える
insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('web_questions_answered', 'normal', '質問フォームの回答が届きました',
    array['リンクを開き、事前の質問フォームの回答を読む', 'ヒアリングの日程を決めて連絡する', '日程が決まったら、案件の状態を「予約確定」にする'],
    'Questionnaire answered', 'Read the answers and schedule the hearing'),
  ('web_questions_reminder', 'normal', '質問フォームが未回答のままです（3 日）',
    array['リンクを開き、質問フォームのリンクを出し直す', '出し直したリンクをメールで送り、回答をお願いする'],
    'Questionnaire not answered (3 days)', 'Reissue the link and send a reminder')
on conflict (code) do update set urgency = excluded.urgency, title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- 20261201000024_simple_manage.sql の定義に、質問フォームの 2 つを足したもの（ほかは同じ）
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
       where q.status in ('pending', 'unmatched') and q.deleted_at is null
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
       where n.status = 'manual' and q.deleted_at is null
      union all
      -- 生徒の登録（承認待ち）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, st.full_name, null, '/admin/students/detail/?id=' || st.id, st.created_at, st.is_test
        from public.students st join private.next_action_rules r on r.code = 'student_new'
       where st.status = 'pending' and st.deleted_at is null
      union all
      -- ホームページ制作: 質問フォームの回答が届いた → ヒアリングの日程を決める（日程が決まる前の案件だけ）
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id, wq.answered_at, s.is_test
        from public.web_questionnaires wq
        join public.submissions s on s.id = wq.submission_id
        join public.web_campaign_slots w on w.submission_id = s.id
        join private.next_action_rules r on r.code = 'web_questions_answered'
       where wq.answered_at is not null and s.trashed_at is null and s.archived_at is null
         and s.status in ('new', 'scheduling') and w.status = 'held' and w.held_until > now()
      union all
      -- ホームページ制作: リンクを出してから 3 日たって未回答 → リンクを出し直して催促 [提案]
      -- 対象は質問フォームの行がある申込（この機能のあとの申込・出し直した申込）だけ
      select r.code, false, r.title_ja, r.steps_ja, r.title_en, r.action_en, s.contact_name, s.receipt_no, '/admin/inquiries/detail/?id=' || s.id,
             wq.token_issued_at + interval '3 days', s.is_test
        from public.web_questionnaires wq
        join public.submissions s on s.id = wq.submission_id
        join public.web_campaign_slots w on w.submission_id = s.id
        join private.next_action_rules r on r.code = 'web_questions_reminder'
       where s.kind = 'web_order' and s.trashed_at is null and s.archived_at is null
         and s.status in ('new', 'scheduling') and w.status = 'held' and w.held_until > now()
         and wq.answered_at is null
         and wq.token_issued_at < now() - interval '3 days'
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
