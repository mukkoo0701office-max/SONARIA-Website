-- 講師ディレクトリ（20261213000032_teacher_directory.sql）のデータベースの検査。
-- すべてのマイグレーションを当てたデータベースで実行する（失敗すると例外で止まる）。最後に ROLLBACK するのでデータは残らない。
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/teacher_directory.test.sql
begin;

create temp table tctx (k text primary key, v text);
grant all on tctx to anon, authenticated;

-- 申請を作るための補助（受付関数と同じ private.accept_submission を通す）
create or replace function pg_temp.apply(p_email text, p_test boolean default false) returns text language plpgsql as $$
declare
  r record;
  v_key uuid := gen_random_uuid();
begin
  select * into r from private.accept_submission('203.0.113.9', v_key, 'teacher_application', 'ja', '山田 花子', p_email,
    '{"kind":"teacher_application"}'::jsonb, null, 1000);
  if p_test then
    update public.submissions s set is_test = true where s.receipt_no = r.receipt_no;
  end if;
  return r.receipt_no;
end $$;

create or replace function pg_temp.pub(p_intro text default '子どもから大人まで教えています。', p_school text default '桐朋学園大学') returns jsonb language sql as $$
  select jsonb_build_object(
    'displayName', '山田 花子', 'nameKana', 'やまだ はなこ', 'instruments', jsonb_build_array('violin', 'viola'),
    'prefectureCode', '13', 'municipalityCode', '13104', 'station', '新宿', 'travelMinutes', 30, 'formats', jsonb_build_array('in_person', 'online'),
    'audiences', jsonb_build_array('beginner', 'children'), 'ageGroup', '20s', 'gender', 'female',
    'education', jsonb_build_object('school', p_school, 'enrollment', 'graduate', 'department', null),
    'intro', p_intro, 'externalLinks', jsonb_build_array('https://example.com/hanako'))
$$;

do $$
declare
  v_receipt text;
  r jsonb;
  v_id uuid;
  v_claim jsonb;
  v_list jsonb;
  v_keys text[];
begin
  -- 1) 申請から講師を作る
  v_receipt := pg_temp.apply('Hanako@Example.com');
  r := private.teacher_from_submission(v_receipt, pg_temp.pub(), '09012345678', null);
  assert r ->> 'result' = 'created', 'created: ' || r::text;
  v_id := (r ->> 'id')::uuid;
  insert into tctx values ('id', v_id::text);
  -- 同じ申請をもう一度: exists
  assert private.teacher_from_submission(v_receipt, pg_temp.pub(), null, null) ->> 'result' = 'exists', 'idempotent';
  -- 同じメール（大文字小文字違い）の別の申請: duplicate_email
  assert private.teacher_from_submission(pg_temp.apply('hanako@example.com '), pg_temp.pub(), null, null) ->> 'result' = 'duplicate_email', 'dup email';
  -- テスト送信は重複に数えず、作れる（公開の一覧には出ない）
  assert private.teacher_from_submission(pg_temp.apply('hanako@example.com', true), pg_temp.pub(), null, null) ->> 'result' = 'created', 'test row';

  -- 2) 確認前は公開の一覧に出ない
  assert jsonb_array_length(public.published_teachers()) = 0, 'not published before check';

  -- 3) AI の確認: 在籍・卒業を確認できなかった → 管理人の判断待ち（公開しない）
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  assert v_claim ->> 'id' = v_id::text, 'claimed';
  assert (v_claim -> 'current' ->> 'displayName') = '山田 花子', 'current json';
  -- AI の確認に渡す中身に、本名・メール・電話を入れない
  assert not (v_claim ? 'legal_name') and not (v_claim ? 'email') and not (v_claim ? 'phone'), 'no private keys in claim';
  assert v_claim::text !~* '(hanako@example|09012345678)', 'no contact in claim';
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"needs_admin","content_reason":"not_verified"}');
  assert r ->> 'content_review' = 'needs_admin' and r ->> 'status' = 'pending', 'needs admin: ' || r::text;
  assert jsonb_array_length(public.published_teachers()) = 0, 'still unpublished';

  -- 4) 確認できていないのに approve が来ても公開しない（データベース側の守り）
  update public.teacher_profiles set check_state = 'queued', check_after = now(), content_review = 'pending' where id = v_id;
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":false,"publish":true}');
  assert r ->> 'status' = 'pending' and r ->> 'content_review' = 'needs_admin', 'guard: ' || r::text;

  -- 5) 確認できた → 自動公開。申請の状態も「公開中」になる
  update public.teacher_profiles set check_state = 'queued', check_after = now(), content_review = 'pending' where id = v_id;
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int,
    '{"content":"approve","verified":true,"publish":true,"evidence":{"url":"https://example.com/hanako","quote":"桐朋学園大学卒業 山田花子"}}');
  assert r ->> 'status' = 'published', 'published: ' || r::text;
  assert (select s.status from public.submissions s join public.teacher_profiles t on t.submission_id = s.id where t.id = v_id) = 'published', 'submission synced';
  assert (select verification from public.teacher_profiles where id = v_id) = 'ai_verified', 'ai_verified';

  -- 5b) 掲載のスイッチが止まっている間は、公開の状態でもサイトに出ない（掲載待ちとして数える。2026-12-13 運営者の決定）
  assert jsonb_array_length(public.published_teachers()) = 0, 'listing closed hides teachers';
  assert private.teacher_waiting_count() = 1, 'waiting count';
  assert not exists (select 1 from private.teacher_listing_notify_targets(10)), 'no notify while closed';
  assert not private.teacher_listing_ready(), 'not ready below threshold';
  update private.teacher_directory_config set listing_threshold = 1 where id = 1;
  assert private.teacher_listing_ready(), 'ready at threshold';
  update private.teacher_directory_config set listing_threshold = 20 where id = 1;
  update private.teacher_directory_config set listing_open = true where id = 1;
  assert not private.teacher_listing_ready(), 'not ready once open';
  assert (select count(*) from private.teacher_listing_notify_targets(10)) = 1, 'notify waiting teacher after opening';
  perform private.teacher_listing_notified(v_id);
  assert not exists (select 1 from private.teacher_listing_notify_targets(10)), 'notified once';

  -- 6) 公開の一覧: 公開項目だけ（本名・メール・電話・根拠を含まない）
  v_list := public.published_teachers();
  assert jsonb_array_length(v_list) = 1, 'one published (test row excluded)';
  select array_agg(k order by k) into v_keys from jsonb_object_keys(v_list -> 0) k;
  assert v_keys = array['age_group','audiences','department','display_name','enrollment','external_links','formats','gender','id','instruments','intro','municipality_code','name_kana','photo','prefecture_code','school','station','travel_minutes','verification'],
    'public keys: ' || v_keys::text;
  assert v_list::text !~* '(hanako@example|09012345678|山田 花子@|evidence|legal)', 'no PII in public list';
  assert v_list -> 0 ->> 'verification' = 'page', 'verification kind page';
  assert v_list -> 0 ->> 'municipality_code' = '13104', 'municipality code published';
end $$;

-- 7) 公開キー（anon）は表を読めず、公開の関数だけ使える
set local role anon;
do $$
begin
  begin
    perform 1 from public.teacher_profiles;
    raise exception 'anon must not read teacher_profiles';
  exception when insufficient_privilege then null;
  end;
  assert jsonb_array_length(public.published_teachers()) = 1, 'anon can call published_teachers';
  begin
    perform private.teacher_claim(null, 1);
    raise exception 'anon must not call private functions';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 8) 講師本人の変更: コードの発行・照合・トークン・保存
do $$
declare
  v_id uuid := (select v::uuid from tctx where k = 'id');
  r jsonb;
  v_token text := repeat('ab', 32);
  v_claim jsonb;
  i int;
begin
  -- 登録のないメール: none（呼び出し側は同じ応答を返す）
  assert private.teacher_code_request('198.51.100.1', 'nobody@example.com', '123456', 10, 3) ->> 'result' = 'none', 'none';
  r := private.teacher_code_request('198.51.100.1', ' HANAKO@example.com', '123456', 10, 3);
  assert r ->> 'result' = 'issued' and r ->> 'email' = 'Hanako@Example.com', 'issued: ' || r::text;
  -- 5 回まちがえるとコードは使えなくなる（正しいコードでも通らない）
  for i in 1..5 loop
    assert private.teacher_code_verify('198.51.100.1', 'hanako@example.com', '000000', v_token, 50) ->> 'result' = 'invalid', 'wrong code';
  end loop;
  assert private.teacher_code_verify('198.51.100.1', 'hanako@example.com', '123456', v_token, 50) ->> 'result' = 'invalid', 'locked after 5';
  -- 新しいコード（メールごとの上限 3 回の 2 回目）
  assert private.teacher_code_request('198.51.100.1', 'hanako@example.com', '654321', 10, 3) ->> 'result' = 'issued', 'issued 2';
  -- 期限切れは通らない
  update private.teacher_edit_codes set expires_at = now() - interval '1 second' where consumed_at is null;
  assert private.teacher_code_verify('198.51.100.1', 'hanako@example.com', '654321', v_token, 50) ->> 'result' = 'invalid', 'expired';
  assert private.teacher_code_request('198.51.100.1', 'hanako@example.com', '111222', 10, 3) ->> 'result' = 'issued', 'issued 3';
  -- メールごとの上限（1 時間 3 回）
  assert private.teacher_code_request('198.51.100.2', 'hanako@example.com', '333444', 10, 3) ->> 'result' = 'rate_limited', 'email rate limit';
  assert private.teacher_code_verify('198.51.100.1', 'hanako@example.com', '111222', v_token, 50) ->> 'result' = 'ok', 'verified';
  -- 同じコードは 2 度使えない
  assert private.teacher_code_verify('198.51.100.1', 'hanako@example.com', '111222', repeat('cd', 32), 50) ->> 'result' = 'invalid', 'code reused';
  -- コードはハッシュだけを保存している
  assert not exists (select 1 from private.teacher_edit_codes where code_hash in ('111222', '123456')), 'hashed codes';
  assert not exists (select 1 from private.teacher_edit_tokens where token_hash = v_token), 'hashed token';

  r := private.teacher_edit_get(v_token);
  assert r ->> 'result' = 'ok' and r ->> 'phone' = '09012345678' and (r -> 'public' ->> 'intro') = '子どもから大人まで教えています。', 'get: ' || r::text;
  assert private.teacher_edit_get('ff' || repeat('0', 62)) ->> 'result' = 'invalid', 'unknown token';

  -- 自己紹介だけの変更 → 保留中。公開中の内容はまだ古いまま
  r := private.teacher_edit_save(v_token, pg_temp.pub('基礎を大切にしたレッスンです。'), '0312345678', null, false);
  assert r ->> 'result' = 'saved' and (r ->> 'queued')::boolean, 'saved: ' || r::text;
  assert (public.published_teachers() -> 0 ->> 'intro') = '子どもから大人まで教えています。', 'old intro still public';
  assert (select phone from public.teacher_profiles where id = v_id) = '0312345678', 'phone applied now';
  -- トークンは 1 回の保存で使い終わる
  assert private.teacher_edit_save(v_token, pg_temp.pub('x'), null, null, false) ->> 'result' = 'invalid', 'token single use';

  -- 確認中に次の変更が来た（revision が変わった）→ 古い結果は捨てて、もう一度確認
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  update public.teacher_profiles set revision = revision + 1 where id = v_id;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":false}');
  assert r ->> 'check_state' = 'queued', 'stale requeued: ' || r::text;
  assert (public.published_teachers() -> 0 ->> 'intro') = '子どもから大人まで教えています。', 'stale not applied';

  -- 在籍・卒業に関わらない変更は、文面の確認だけで反映する
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":false}');
  assert r ->> 'content_review' = 'none', 'applied: ' || r::text;
  assert (public.published_teachers() -> 0 ->> 'intro') = '基礎を大切にしたレッスンです。', 'new intro public';
  assert (select verification from public.teacher_profiles where id = v_id) = 'ai_verified', 'verification kept';
end $$;

-- 9) 大学名の変更は確認し直すまで反映しない
do $$
declare
  v_id uuid := (select v::uuid from tctx where k = 'id');
  v_token text := repeat('ef', 32);
  r jsonb;
  v_claim jsonb;
begin
  perform private.teacher_code_request('198.51.100.3', 'hanako@example.com', '555666', 10, 10);
  assert private.teacher_code_verify('198.51.100.3', 'hanako@example.com', '555666', v_token, 50) ->> 'result' = 'ok', 'verified 2';
  r := private.teacher_edit_save(v_token, pg_temp.pub('基礎を大切にしたレッスンです。', '東京藝術大学 音楽学部'), null, null, false);
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":false}');
  assert r ->> 'content_review' = 'needs_admin', 'sensitive guard: ' || r::text;
  assert (public.published_teachers() -> 0 ->> 'school') = '桐朋学園大学', 'old school still public';
  assert r ->> 'status' = 'published', 'stays published';
end $$;

-- 10) 管理人の操作: 保留中の変更の反映（大学名が変わったので自己申告に戻る）・非公開・写真
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000aa', 'admin@example.com');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000aa');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000aa';
do $$
declare
  v_id uuid := (select v::uuid from tctx where k = 'id');
  v_sub uuid;
begin
  select submission_id into v_sub from public.teacher_profiles where id = v_id;
  perform public.admin_teacher_apply_pending(v_id);
  assert (select school from public.teacher_profiles where id = v_id) = '東京藝術大学 音楽学部', 'admin applied';
  assert (select verification from public.teacher_profiles where id = v_id) = 'self_declared', 'back to self-declared';
  -- 自己申告に戻った講師は非公開になり、サイトから消える（自己申告だけでは載せない）
  assert (select status from public.teacher_profiles where id = v_id) = 'unpublished', 'unpublished after sensitive change';
  assert jsonb_array_length(public.published_teachers()) = 0, 'self-declared not listed';
  -- 自己申告のまま公開しようとしても止まる
  begin
    perform public.admin_update_submission(v_sub, '{"status":"published"}'::jsonb, null);
    raise exception 'self-declared publish must fail';
  exception when others then
    assert sqlerrm = 'teacher_not_verified', 'publish guard: ' || sqlerrm;
  end;
  -- 管理人の確認は、確認書類が「確認済み」のときだけ
  begin
    perform public.admin_teacher_verification(v_id, 'admin_verified');
    raise exception 'admin verify without docs must fail';
  exception when others then
    assert sqlerrm = 'docs_not_verified', 'docs guard: ' || sqlerrm;
  end;
  perform public.admin_teacher_docs(v_id, 'requested');
  perform public.admin_teacher_docs(v_id, 'received');
  perform public.admin_teacher_docs(v_id, 'verified');
  perform public.admin_teacher_verification(v_id, 'admin_verified');
  perform public.admin_update_submission(v_sub, '{"status":"published"}'::jsonb, null);
  assert (public.published_teachers() -> 0 ->> 'school') = '東京藝術大学 音楽学部', 'republished after docs';
  assert public.published_teachers() -> 0 ->> 'verification' = 'admin', 'admin verified';
  assert (public.admin_teacher_directory() ->> 'waiting')::int = 1, 'admin directory waiting';

  -- 写真: 確認待ちの写真を承認 → 複製の順番待ちに入る（公開の写真は複製が終わるまで出ない）
  update public.teacher_profiles set photo_upload_path = 'pending/2026-12-10/11111111-1111-4111-8111-111111111111.jpg', photo_review = 'needs_admin' where id = v_id;
  perform public.admin_teacher_photo(v_id, 'approved');
  assert (select photo_review || '/' || check_state from public.teacher_profiles where id = v_id) = 'approved/queued', 'photo queued';
  assert public.published_teachers() -> 0 -> 'photo' = 'null'::jsonb, 'no photo before copy';

  -- 管理人が非公開にする（申請の状態を変える既存の操作）→ 一覧から消える
  perform public.admin_update_submission(v_sub, '{"status":"unpublished"}'::jsonb, null);
  assert jsonb_array_length(public.published_teachers()) = 0, 'unpublished';
  -- 非公開の講師にはコードを送らない
  assert private.teacher_code_request('198.51.100.4', 'hanako@example.com', '777888', 10, 10) ->> 'result' = 'none', 'no code when unpublished';
  -- 再公開 → 戻る
  perform public.admin_update_submission(v_sub, '{"status":"published"}'::jsonb, null);
  assert jsonb_array_length(public.published_teachers()) = 1, 'republished';
  -- ゴミ箱に入れたら非公開
  update public.submissions set trashed_at = now() where id = v_sub;
  assert jsonb_array_length(public.published_teachers()) = 0, 'trashed -> unpublished';
  -- ゴミ箱から戻しても非公開のまま。申請の状態も「非公開」にそろう（M1）
  update public.submissions set trashed_at = null where id = v_sub;
  assert jsonb_array_length(public.published_teachers()) = 0, 'restored stays unpublished';
  assert (select status from public.teacher_profiles where id = v_id) = 'unpublished', 'profile unpublished after restore';
  assert (select status from public.submissions where id = v_sub) = 'unpublished', 'submission unpublished after restore';
end $$;
reset request.jwt.claim.sub;

-- 11) 管理人でなければ管理の関数は使えない
do $$
begin
  begin
    perform public.admin_teacher_verification((select v::uuid from tctx where k = 'id'), 'admin_verified');
    raise exception 'non-admin must be rejected';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 12) 確認の延期（1 日の上限）と、3 回続いたら管理人へ
do $$
declare
  v_receipt text := pg_temp.apply('taro@example.com');
  v_id uuid;
  v_claim jsonb;
  r jsonb;
  i int;
begin
  v_id := (private.teacher_from_submission(v_receipt, pg_temp.pub(), null, null) ->> 'id')::uuid;
  for i in 1..3 loop
    update public.teacher_profiles set check_after = now() where id = v_id;
    select c into v_claim from private.teacher_claim(v_id, 1) c;
    assert v_claim is not null, 'claim ' || i;
    r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, jsonb_build_object('content', 'defer', 'defer_until', now() + interval '1 day'));
  end loop;
  assert r ->> 'content_review' = 'needs_admin' and r ->> 'check_state' = 'idle', 'give up after 3: ' || r::text;
  -- 期限前は取り出さない
  update public.teacher_profiles set check_state = 'deferred', check_after = now() + interval '1 hour' where id = v_id;
  assert not exists (select 1 from private.teacher_claim(v_id, 1)), 'deferred not claimed early';

  -- AI の月の利用額（上限 5 ドル = 5,000,000。1 回分の余裕 2 万）
  delete from private.ai_usage;
  assert private.ai_take(5000000, 20000), 'first call allowed';
  perform private.ai_record(4970000);
  assert private.ai_take(5000000, 20000), 'just under the cap';
  perform private.ai_record(20000);
  assert not private.ai_take(5000000, 20000), 'cap reached: no more calls this month';
  assert (select calls from private.ai_usage where month = private.ai_month()) = 2, 'calls counted only when allowed';
  assert private.ai_next_reset() > now(), 'next reset in future';
end $$;

-- 13) 列の制約: http のリンク・範囲外の値は保存できない
do $$
begin
  begin
    perform private.teacher_from_submission(pg_temp.apply('bad@example.com'), jsonb_set(pg_temp.pub(), '{externalLinks}', '["http://example.com"]'), null, null);
    raise exception 'http link must be rejected';
  exception when check_violation then null;
  end;
  begin
    perform private.teacher_from_submission(pg_temp.apply('bad2@example.com'), pg_temp.pub(), '12345', null);
    raise exception 'bad phone must be rejected';
  exception when check_violation then null;
  end;
end $$;

-- 14) 順番待ち: テスト・却下・非公開の講師は取り出さない（L5）
do $$
declare
  v_test uuid := (select id from public.teacher_profiles where is_test limit 1);
  v_unpub uuid := (select v::uuid from tctx where k = 'id');
begin
  update public.teacher_profiles set check_state = 'queued', check_after = now() - interval '1 minute' where id in (v_test, v_unpub);
  assert not exists (select 1 from private.teacher_claim(v_test, 1)), 'test row not claimed';
  assert not exists (select 1 from private.teacher_claim(v_unpub, 1)), 'unpublished row not claimed';
end $$;

-- 15) 管理人が審査を始めた申請は、AI が記載を確かめても自動公開しない（L1）
do $$
declare
  v_receipt text := pg_temp.apply('jiro@example.com');
  v_id uuid;
  v_claim jsonb;
  r jsonb;
begin
  v_id := (private.teacher_from_submission(v_receipt, pg_temp.pub(), null, null) ->> 'id')::uuid;
  update public.submissions set status = 'under_review' where receipt_no = v_receipt;
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":true,"publish":true,"evidence":{"url":"u","quote":"q"}}');
  assert r ->> 'status' = 'pending' and r ->> 'content_review' = 'needs_admin', 'no auto publish while under review: ' || r::text;
  assert (select content_reason from public.teacher_profiles where id = v_id) = 'admin_reviewing', 'reason admin_reviewing';
  assert (select status from public.submissions where receipt_no = v_receipt) = 'under_review', 'admin status kept';
end $$;

-- 16) 写真: 公開前は複製しない・自動公開の直後に複製・差し替えで古い写真が掃除の対象・非公開で外れ再公開で戻る（M2）
do $$
declare
  v_receipt text := pg_temp.apply('saburo@example.com');
  v_id uuid;
  v_claim jsonb;
  r jsonb;
  v_up1 text := 'pending/2026-12-10/aaaaaaaa-1111-4111-8111-111111111111.jpg';
  v_up2 text := 'pending/2026-12-10/bbbbbbbb-1111-4111-8111-111111111111.jpg';
  v_pub1 text;
  v_sub uuid;
begin
  v_id := (private.teacher_from_submission(v_receipt, pg_temp.pub(), null, v_up1) ->> 'id')::uuid;
  select id into v_sub from public.submissions where receipt_no = v_receipt;
  v_pub1 := v_id || '/cccccccc-1111-4111-8111-111111111111.jpg';
  -- 1 回目: 内容は確かめられて自動公開、写真は承認（確認待ちの講師なので複製しない）
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, '{"content":"approve","verified":true,"publish":true,"evidence":{"url":"u","quote":"q"},"photo":"approved"}');
  assert r ->> 'status' = 'published' and r ->> 'photo_review' = 'approved' and r ->> 'check_state' = 'queued', 'copy queued after publish: ' || r::text;
  assert (select check_after <= now() from public.teacher_profiles where id = v_id), 'copy right away';
  -- 2 回目: 複製できた
  select c into v_claim from private.teacher_claim(v_id, 1) c;
  assert v_claim is not null, 'claimed for copy';
  r := private.teacher_finish(v_id, (v_claim ->> 'revision')::int, jsonb_build_object('photo', 'approved', 'photo_public_path', v_pub1));
  assert (select photo_public_path = v_pub1 and photo_source_path = v_up1 and photo_upload_path is null from public.teacher_profiles where id = v_id), 'copied';
  assert public.published_teachers()::text like '%' || v_pub1 || '%', 'photo public';
  -- 掃除の対象: 参照されているファイルは対象外、古いアップロードで参照のないものは対象
  insert into storage.objects (bucket_id, name, created_at) values
    ('teacher-photos', v_pub1, now() - interval '2 hours'),
    ('teacher-photos', v_id || '/dddddddd-1111-4111-8111-111111111111.jpg', now() - interval '2 hours'),
    ('teacher-photos', v_id || '/eeeeeeee-1111-4111-8111-111111111111.jpg', now()),
    ('teacher-photo-uploads', v_up1, now() - interval '8 days'),
    ('teacher-photo-uploads', 'pending/2026-12-01/ffffffff-1111-4111-8111-111111111111.jpg', now() - interval '8 days'),
    ('teacher-photo-uploads', 'pending/2026-12-10/99999999-1111-4111-8111-111111111111.jpg', now() - interval '1 day');
  assert array(select private.teacher_photo_orphans('teacher-photos', '1 hour', 100)) = array[v_id || '/dddddddd-1111-4111-8111-111111111111.jpg'], 'public orphans';
  assert array(select private.teacher_photo_orphans('teacher-photo-uploads', '7 days', 100)) = array['pending/2026-12-01/ffffffff-1111-4111-8111-111111111111.jpg'], 'upload orphans';
  -- 非公開にすると公開の写真の参照が外れる（ファイルは掃除の対象）。元の写真は残る
  update public.submissions set status = 'unpublished' where id = v_sub;
  assert (select photo_public_path is null and photo_source_path = v_up1 from public.teacher_profiles where id = v_id), 'unpublished photo detached';
  assert v_pub1 = any(array(select private.teacher_photo_orphans('teacher-photos', '1 hour', 100))), 'old public photo now orphan';
  -- 非公開の講師の写真は複製しない（順番待ちから取り出さない）
  update public.teacher_profiles set photo_upload_path = v_up2, photo_review = 'approved', check_state = 'queued', check_after = now() where id = v_id;
  assert not exists (select 1 from private.teacher_claim(v_id, 1)), 'no copy while unpublished';
  update public.teacher_profiles set photo_upload_path = null, photo_review = 'none', check_state = 'idle' where id = v_id;
  -- 再公開すると元の写真の複製が順番待ちに入る
  update public.submissions set status = 'published' where id = v_sub;
  assert (select photo_upload_path = v_up1 and photo_review = 'approved' and check_state = 'queued' from public.teacher_profiles where id = v_id), 'recopy on republish';
end $$;

-- 9) 市区町村は都道府県と先頭 2 桁がそろっていなければ保存できない（claude-hub #232 段階2）
do $$
begin
  begin
    update public.teacher_profiles set municipality_code = '14101' where prefecture_code = '13' and not is_test;
    if not found then raise exception 'no row to test'; end if;
    raise exception 'municipality prefix mismatch accepted';
  exception when check_violation then null;
  end;
end $$;

select 'teacher_directory tests passed' as result;
rollback;

