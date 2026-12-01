-- 管理画面の簡素化（2026-12-01 運営者の指示）
-- 1. 予約申請・生徒の削除（ソフトデリート）。これまで予約申請（LR-…）と生徒を消す方法が無かった（テストデータの一括削除だけ）
--    削除すると一覧・カレンダー・やることから外れる。これからの確定レッスンは取り消し、Apple カレンダーの予定も消す（生徒へのメールは送らない）。
--    実施済みのレッスン・領収書・決済の記録は残す（会計の記録）
-- 2. 予約のときの照合: 氏名（登録したフルネーム。ふりがなでも可）＋電話番号の中 4 桁。一致しなければ申請を作らない
--    （画面にエラーを出す。運営者の決定で、失敗の回数制限は設けない）

alter table public.lesson_requests add column if not exists deleted_at timestamptz;
alter table public.students add column if not exists deleted_at timestamptz;
-- ふりがな（予約のときの照合に使う。新しい登録で入力。既存の生徒は管理画面で入れられる）
alter table public.students add column if not exists name_kana text check (name_kana is null or char_length(name_kana) between 1 and 100);

-- 削除したものは管理画面に出さない（読み取りの権限で外す。一覧・詳細・カレンダーの名前などすべて）
drop policy if exists students_admin_read on public.students;
create policy students_admin_read on public.students for select to authenticated using (public.is_admin() and deleted_at is null);
drop policy if exists lesson_requests_admin_read on public.lesson_requests;
create policy lesson_requests_admin_read on public.lesson_requests for select to authenticated using (public.is_admin() and deleted_at is null);

-- ── 照合 ────────────────────────────────────────────────
-- 照合用の文字列: 全角・半角をそろえ（NFKC）、空白と中黒を除き、英字は小文字、ひらがなはカタカナに
create or replace function private.match_key(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(regexp_replace(lower(normalize(coalesce(p, ''), NFKC)), '[[:space:]・･]', '', 'g'),
                   'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ',
                   'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ');
$$;
revoke all on function private.match_key(text) from public, anon, authenticated;

-- 電話番号の中 4 桁（090-1234-5678 なら 1234。数字 8 桁以上の番号だけ）
create or replace function private.phone_middle(p_digits text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when length(coalesce(p_digits, '')) >= 8 then substr(p_digits, length(p_digits) - 7, 4) end;
$$;
revoke all on function private.phone_middle(text) from public, anon, authenticated;

-- 照合: 有効な生徒（削除していない）で、氏名かふりがなが一致し、電話番号の中 4 桁が一致する人がちょうど 1 人なら、その生徒
create or replace function private.lesson_find_student(p_name text, p_four text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_key text := private.match_key(p_name);
  v_ids uuid[];
begin
  if v_key = '' or coalesce(p_four, '') !~ '^[0-9]{4}$' then
    return null;
  end if;
  select array_agg(s.id) into v_ids from public.students s
   where s.status = 'active' and s.deleted_at is null
     and (private.match_key(s.full_name) = v_key or (s.name_kana is not null and private.match_key(s.name_kana) = v_key))
     and private.phone_middle(s.phone_digits) = p_four;
  if coalesce(array_length(v_ids, 1), 0) = 1 then
    return v_ids[1];
  end if;
  return null;
end;
$$;
revoke all on function private.lesson_find_student(text, text) from public, anon, authenticated;

-- 入力の確認（予約フォームで「入力内容を確認する」を押したとき）。一致するかどうかだけを返す
create or replace function private.lesson_verify(p_name text, p_four text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.lesson_find_student(p_name, p_four) is not null;
$$;
revoke all on function private.lesson_verify(text, text) from public, anon, authenticated;

-- 予約申請: 照合できなければ 'no_match'（申請を作らない）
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
  v_sid uuid;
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
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) not between 1 and 5 then
    return 'invalid';
  end if;

  -- 照合（2026-12-01 運営者の決定）: 有効な生徒で、氏名（フルネーム。ふりがなでも可）と電話番号の中 4 桁が一致する人がちょうど 1 人。
  -- 一致しなければ申請を作らない（画面に「氏名または電話番号の確認コードが正しくありません」と出す）。失敗は回数制限に数えない
  v_sid := private.lesson_find_student(p_name, p_four);
  if v_sid is null then
    return 'no_match';
  end if;
  if not private.rate_ok(p_ip, p_max) then
    return 'rate_limited';
  end if;
  select * into v_student from public.students s where s.id = v_sid;
  -- 再調整を頼んだ申請があれば、その申し直しとしてつなぐ
  select r.id into v_parent from public.lesson_requests r
    where r.student_id = v_student.id and r.status = 'reschedule' and r.deleted_at is null order by r.created_at desc limit 1;

  loop
    v_no := 'LR-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.lesson_requests r where r.request_no = v_no);
  end loop;

  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, locale, parent_request_id, idempotency_key)
  values (v_no, v_student.id, 'pending', p_name, p_four, p_locale, v_parent, p_key)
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

-- ── 削除（ソフトデリート）────────────────────────────────────
-- 予約申請を削除する。これからの確定レッスンは取り消し（キャンセル料なし・メールなし）、Apple カレンダーの予定は消す
create or replace function private.lesson_soft_delete_request(p_id uuid, p_user uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lesson_requests;
  v_n integer;
begin
  update public.lesson_requests r set deleted_at = now(), updated_at = now()
   where r.id = p_id and r.deleted_at is null returning * into v_req;
  if v_req.id is null then
    return 0;
  end if;
  with c as (
    update public.lesson_bookings b set status = 'cancelled', cancel_charged = false, cancel_reason = null, booked_amount = 0, updated_at = now()
     where b.request_id = p_id and b.status = 'booked' and b.starts_at > now() returning 1)
  select count(*) into v_n from c;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = p_id and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_req.student_id, p_id, 'deleted', '予約申請を削除（' || v_req.request_no || '）', jsonb_build_object('cancelled_future', v_n), p_user);
  return v_n;
end;
$$;
revoke all on function private.lesson_soft_delete_request(uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_lesson_delete_request(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from public.lesson_requests r where r.id = p_id and r.deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_n := private.lesson_soft_delete_request(p_id, auth.uid());
  return jsonb_build_object('cancelled', v_n);
end;
$$;
revoke all on function public.admin_lesson_delete_request(uuid) from public, anon;
grant execute on function public.admin_lesson_delete_request(uuid) to authenticated;

-- 生徒を削除する。その生徒の予約申請もすべて削除する（これからの確定レッスンは取り消し）。領収書・実施済みの記録は残す
create or replace function public.admin_lesson_delete_student(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r record;
  v_n integer := 0;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.students s set deleted_at = now(), updated_at = now() where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  for v_r in select r.id from public.lesson_requests r where r.student_id = p_id and r.deleted_at is null loop
    v_n := v_n + private.lesson_soft_delete_request(v_r.id, auth.uid());
  end loop;
  insert into public.lesson_activities (student_id, kind, note, data, recorded_by)
  values (p_id, 'deleted', '生徒を削除', jsonb_build_object('cancelled_future', v_n), auth.uid());
  return jsonb_build_object('cancelled', v_n);
end;
$$;
revoke all on function public.admin_lesson_delete_student(uuid) from public, anon;
grant execute on function public.admin_lesson_delete_student(uuid) to authenticated;

-- 削除の確認画面に出す「これからの確定レッスン」（p_kind: request / student）
create or replace function public.admin_delete_impact(p_kind text, p_id uuid)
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
    select jsonb_agg(jsonb_build_object('starts_at', b.starts_at, 'ends_at', b.ends_at) order by b.starts_at)
      from public.lesson_bookings b
      join public.lesson_requests r on r.id = b.request_id and r.deleted_at is null
     where b.status = 'booked' and b.starts_at > now()
       and ((p_kind = 'request' and b.request_id = p_id) or (p_kind = 'student' and b.student_id = p_id))
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_delete_impact(text, uuid) from public, anon;
grant execute on function public.admin_delete_impact(text, uuid) to authenticated;

-- ふりがなの登録・修正（既存の生徒の分。空にすると消す）
create or replace function public.admin_lesson_set_student_kana(p_id uuid, p_kana text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if char_length(coalesce(p_kana, '')) > 100 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.students s set name_kana = nullif(btrim(coalesce(p_kana, '')), ''), updated_at = now()
   where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.admin_lesson_set_student_kana(uuid, text) from public, anon;
grant execute on function public.admin_lesson_set_student_kana(uuid, text) to authenticated;

-- ── やること: 削除したものは出さない ─────────────────────────────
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
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
