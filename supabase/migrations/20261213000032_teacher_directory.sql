-- 講師ディレクトリの公開をデータベースへ移す（決定 docs/decisions/0014-teacher-auto-publish-20261210.md）
-- 方針:
--   - 掲載中の講師は public.teacher_profiles に持つ。サイトは public.published_teachers() をページを開いたときに読む
--     （静的書き出しのまま。承認のたびに PR とビルドをしなくてよい）
--   - published_teachers() が返すのは公開項目だけ。本名・メール・電話・確認の根拠・審査メモは返さない
--   - 申請（submissions の teacher_application）と講師（teacher_profiles）は 1 対 1。公開の状態は申請の状態から決める
--     （管理画面の「公開する／非公開にする／却下」は今までどおり申請の状態を変え、トリガーが講師の状態をそろえる）
--   - AI の確認（Gemini）は Edge Function（teacher-check）が行い、結果をこのファイルの関数で書き込む。
--     判断の材料（在籍・卒業の根拠の引用）はサーバーで原文と照合してから「AI 確認済み」にする
--   - 講師本人の変更は、メールのワンタイムコード → 短時間の編集トークンで行う。変更は「保留中の変更」に入れ、確認が通ってから反映する
--   - テスト送信（is_test）の講師は、どの状態でも公開の一覧に出さず、AI の確認もしない
--   - 写真は公開中の講師の分だけ公開バケットに置く。参照が外れた写真は定期処理（teacher-check）が消す
--   - 2026-12-13 運営者の決定（0014 の改定）:
--     ・自己申告だけでは載せない。公開できるのは在籍・卒業を AI（公開ページの記載）か管理人（書類など）が確かめた講師だけ（トリガーで止める）
--     ・講師の掲載は登録が一定人数（既定 20 人）そろってから。サイト全体のスイッチ（private.teacher_directory_config）が
--       止まっている間は published_teachers() が何も返さない（画面だけで隠さない）。審査・承認はふだんどおり動き、「掲載待ち」として数える
--     ・AI の利用は月ごとの金額（既定 5 ドル）で止める。上限に届いたらその月は AI の照合を止め、申請の受付は止めない
--     ・確認書類の状態（未依頼・依頼済み・受領・確認済み）を管理画面で持つ
-- 既存の掲載データ: frontend/src/data/teachers.ts の publishedTeachers は 0 件だったため、移し替える行はない（シードなし）

-- ── 外部リンクの検査（https のみ・300 文字まで） ─────────────────────
create or replace function private.teacher_links_ok(p text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(l ~ '^https://[^\s/?#]+[^\s]*$' and char_length(l) <= 300), true) from unnest(p) as l
$$;

-- ── 講師 ──────────────────────────────────────────────
create table public.teacher_profiles (
  id uuid primary key default gen_random_uuid(),
  -- 申請を完全に削除（個人情報の削除依頼など）したら講師も消える
  submission_id uuid unique references public.submissions (id) on delete cascade,
  -- pending: 確認待ち（未公開）/ published: 掲載中 / unpublished: 非公開 / rejected: 却下
  status text not null default 'pending' check (status in ('pending', 'published', 'unpublished', 'rejected')),

  -- 非公開（審査・連絡用）
  legal_name text not null check (char_length(legal_name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  email_norm text generated always as (lower(btrim(email))) stored,
  -- 数字だけに直した国内の番号（例: 09012345678）
  phone text check (phone is null or phone ~ '^0[0-9]{9,10}$'),

  -- 公開されるプロフィール（published_teachers() で返す）
  display_name text not null check (char_length(display_name) between 1 and 60),
  name_kana text not null check (char_length(name_kana) between 1 and 60),
  instruments text[] not null check (cardinality(instruments) between 1 and 13
    and instruments <@ array['piano', 'violin', 'viola', 'cello', 'doublebass', 'flute', 'oboe', 'clarinet', 'bassoon', 'trumpet', 'horn', 'trombone', 'tuba']),
  prefecture_code text not null check (prefecture_code ~ '^(0[1-9]|[1-3][0-9]|4[0-7])$'),
  station text check (station is null or char_length(station) between 1 and 60),
  travel_minutes integer check (travel_minutes is null or travel_minutes in (30, 60, 90)),
  formats text[] not null check (cardinality(formats) between 1 and 3 and formats <@ array['in_person', 'visiting', 'online']),
  audiences text[] not null check (cardinality(audiences) between 1 and 4 and audiences <@ array['beginner', 'exam', 'adult', 'children']),
  -- 年齢は年代だけ（生年月日は持たない）
  age_group text not null default 'undisclosed' check (age_group in ('undisclosed', '10s', '20s', '30s', '40s', '50s', '60plus')),
  gender text not null default 'undisclosed' check (gender in ('undisclosed', 'female', 'male', 'other')),
  school text not null check (char_length(school) between 1 and 100),
  enrollment text not null check (enrollment in ('student', 'graduate')),
  department text check (department is null or char_length(department) between 1 and 100),
  intro text not null check (char_length(intro) between 1 and 400),
  external_links text[] not null default '{}' check (cardinality(external_links) <= 3 and private.teacher_links_ok(external_links)),

  -- 在籍・卒業の確認: self_declared（自己申告）/ ai_verified（AI が公開ページの記載で確認）/ admin_verified（管理人が確認）
  verification text not null default 'self_declared' check (verification in ('self_declared', 'ai_verified', 'admin_verified')),
  -- 根拠: { url, quote, model, checked_at }（管理画面だけで見る）
  verification_evidence jsonb,
  -- 確認書類（学生証・卒業証書など。AI で確かめきれないときに管理人が依頼する）: none（未依頼）/ requested（依頼済み）/ received（受領）/ verified（確認済み）
  -- 書類そのものはここに置かない（案件の添付ファイルとして扱う）
  doc_status text not null default 'none' check (doc_status in ('none', 'requested', 'received', 'verified')),
  -- 掲載を始めたときの知らせのメールを送った日時（スイッチを入れる前に承認された講師に 1 回だけ送る）
  listing_notified_at timestamptz,

  -- 講師本人の変更で、確認が済むまで反映しない内容（公開プロフィールの全項目。frontend と同じ形）
  pending_public jsonb,
  pending_since timestamptz,
  -- 内容の確認: none（済み）/ pending（AI の確認待ち）/ needs_admin（管理人の判断待ち）
  content_review text not null default 'pending' check (content_review in ('none', 'pending', 'needs_admin')),
  content_reason text check (content_reason is null or char_length(content_reason) <= 500),

  -- 写真: 公開中の写真（公開バケット teacher-photos）と、確認待ちの写真（非公開バケット teacher-photo-uploads）
  photo_public_path text check (photo_public_path is null or photo_public_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  photo_upload_path text check (photo_upload_path is null or photo_upload_path ~ '^pending/[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.jpg$'),
  -- 公開中の写真の元（非公開バケット）。非公開・却下で公開バケットの写真を消したあと、再公開のときにここから複製し直す
  photo_source_path text check (photo_source_path is null or photo_source_path ~ '^pending/[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.jpg$'),
  -- none / pending（AI の確認待ち）/ approved（承認済み・公開バケットへの複製待ち）/ rejected / needs_admin
  photo_review text not null default 'none' check (photo_review in ('none', 'pending', 'approved', 'rejected', 'needs_admin')),
  photo_reason text check (photo_reason is null or char_length(photo_reason) <= 500),

  -- AI の確認の順番待ち: idle / queued / running / deferred（1 日の上限・一時的な失敗。check_after 以降に再開）
  check_state text not null default 'queued' check (check_state in ('idle', 'queued', 'running', 'deferred')),
  check_attempts integer not null default 0,
  check_after timestamptz not null default now(),
  check_lease_until timestamptz,
  -- 最後の確認の要約（管理画面で見る。ページの本文は保存しない）
  last_check jsonb,
  -- 講師本人が変更するたびに増やす（確認中に次の変更が来たら、古い確認の結果を捨てる）
  revision integer not null default 1,
  is_test boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 同じメールで有効な講師は 1 人だけ（テスト送信は除く）
create unique index teacher_profiles_one_per_email on public.teacher_profiles (email_norm)
  where status in ('pending', 'published', 'unpublished') and not is_test;
create index teacher_profiles_queue_idx on public.teacher_profiles (check_state, check_after);
create index teacher_profiles_status_idx on public.teacher_profiles (status);

alter table public.teacher_profiles enable row level security;
create policy "teacher_profiles_admin_read" on public.teacher_profiles for select to authenticated using (public.is_admin());
revoke all on public.teacher_profiles from public, anon, authenticated;
grant select on public.teacher_profiles to authenticated;

-- ── ワンタイムコードと編集トークン（ハッシュだけを保存する） ───────────────
create table private.teacher_edit_codes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index teacher_edit_codes_teacher_idx on private.teacher_edit_codes (teacher_id, created_at desc);

create table private.teacher_edit_tokens (
  token_hash text primary key,
  teacher_id uuid not null references public.teacher_profiles (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
revoke all on private.teacher_edit_codes, private.teacher_edit_tokens from public, anon, authenticated;

-- AI（Gemini の有料枠）の月ごとの利用。日本時間の月初の日付で数える。金額は 100 万分の 1 ドル単位
-- 上限（既定 5 ドル。Edge Function の GEMINI_MONTHLY_LIMIT_USD）に届いたら、その月は AI を呼ばない
create table private.ai_usage (
  month date primary key,
  calls integer not null default 0,
  cost_micro_usd bigint not null default 0
);
revoke all on private.ai_usage from public, anon, authenticated;

-- 講師ディレクトリ全体の設定（1 行だけ）。掲載のスイッチと、週 1 回のまとめの知らせ
create table private.teacher_directory_config (
  id integer primary key default 1 check (id = 1),
  -- 講師の掲載（初期値: 止める）。止めている間は published_teachers() が何も返さない
  listing_open boolean not null default false,
  -- 掲載を始める目安の人数（管理画面に「掲載待ち N 人／20 人」と出す。届く前にスイッチを入れるときは確かめのひと言を出す）
  listing_threshold integer not null default 20 check (listing_threshold between 1 and 1000),
  listing_opened_at timestamptz,
  -- 週 1 回のまとめの知らせを送った日時（何度呼ばれても週 1 回だけ送る）
  last_digest_at timestamptz
);
insert into private.teacher_directory_config (id) values (1);
revoke all on private.teacher_directory_config from public, anon, authenticated;

-- ── ストレージ（Storage が有効な環境だけ） ─────────────────────────
-- teacher-photo-uploads: 非公開。講師が送った写真（確認前）。署名付きアップロードだけで書き込む。読めるのは管理人だけ
-- teacher-photos: 公開。確認を通った写真だけを Edge Function が複製する。一覧は誰も取れない（select のポリシーを作らない）
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('teacher-photo-uploads', 'teacher-photo-uploads', false, 524288, array['image/jpeg'])
    on conflict (id) do update set public = false, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('teacher-photos', 'teacher-photos', true, 524288, array['image/jpeg'])
    on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];
    execute 'drop policy if exists "teacher_photo_uploads_admin_read" on storage.objects';
    execute $p$create policy "teacher_photo_uploads_admin_read" on storage.objects for select to authenticated
             using (bucket_id = 'teacher-photo-uploads' and public.is_admin())$p$;
  end if;
end;
$$;

-- ── 公開プロフィールの形（frontend・Edge Function と同じ camelCase の JSON） ─────────
create or replace function private.teacher_public_json(t public.teacher_profiles)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'displayName', t.display_name,
    'nameKana', t.name_kana,
    'instruments', to_jsonb(t.instruments),
    'prefectureCode', t.prefecture_code,
    'station', t.station,
    'travelMinutes', t.travel_minutes,
    'formats', to_jsonb(t.formats),
    'audiences', to_jsonb(t.audiences),
    'ageGroup', t.age_group,
    'gender', t.gender,
    'education', jsonb_build_object('school', t.school, 'enrollment', t.enrollment, 'department', t.department),
    'intro', t.intro,
    'externalLinks', to_jsonb(t.external_links)
  )
$$;
revoke all on function private.teacher_public_json(public.teacher_profiles) from public, anon, authenticated;

-- JSON の文字列配列を text[] に
create or replace function private.jtext_array(p jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end)), '{}')
$$;

-- 保留中の変更（公開プロフィールの全項目）を列へ反映する。値の検査は列の制約で行う（Edge Function でも検査済み）
create or replace function private.teacher_apply_public(p_id uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.teacher_profiles t set
    display_name = btrim(p ->> 'displayName'),
    name_kana = btrim(p ->> 'nameKana'),
    instruments = private.jtext_array(p -> 'instruments'),
    prefecture_code = p ->> 'prefectureCode',
    station = nullif(btrim(coalesce(p ->> 'station', '')), ''),
    travel_minutes = (p ->> 'travelMinutes')::integer,
    formats = private.jtext_array(p -> 'formats'),
    audiences = private.jtext_array(p -> 'audiences'),
    age_group = coalesce(nullif(p ->> 'ageGroup', ''), 'undisclosed'),
    gender = coalesce(nullif(p ->> 'gender', ''), 'undisclosed'),
    school = btrim(p #>> '{education,school}'),
    enrollment = p #>> '{education,enrollment}',
    department = nullif(btrim(coalesce(p #>> '{education,department}', '')), ''),
    intro = btrim(p ->> 'intro'),
    external_links = private.jtext_array(p -> 'externalLinks'),
    updated_at = now()
  where t.id = p_id;
end;
$$;
revoke all on function private.teacher_apply_public(uuid, jsonb) from public, anon, authenticated;

-- 在籍・卒業の確認に関わる項目（表示名・大学名・在籍状況）が変わったか
create or replace function private.teacher_sensitive_changed(t public.teacher_profiles, p jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select t.display_name is distinct from btrim(p ->> 'displayName')
      or t.school is distinct from btrim(p #>> '{education,school}')
      or t.enrollment is distinct from (p #>> '{education,enrollment}')
$$;
revoke all on function private.teacher_sensitive_changed(public.teacher_profiles, jsonb) from public, anon, authenticated;

-- 案件の対応記録へ書く（申請がある講師だけ）
create or replace function private.teacher_log(p_id uuid, p_note text, p_data jsonb, p_important boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub uuid;
begin
  select t.submission_id into v_sub from public.teacher_profiles t where t.id = p_id;
  if v_sub is not null then
    insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
    values (v_sub, 'other', auth.uid(), left(p_note, 2000), coalesce(p_data, '{}'::jsonb), p_important, gen_random_uuid());
  end if;
end;
$$;
revoke all on function private.teacher_log(uuid, text, jsonb, boolean) from public, anon, authenticated;

-- ── 申請の状態 → 講師の状態（管理画面の操作・AI の自動公開のどちらからでも同じ規則） ────────
create or replace function private.teacher_sync_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if new.kind <> 'teacher_application' then
    return new;
  end if;
  if new.status is not distinct from old.status and new.trashed_at is not distinct from old.trashed_at then
    return new;
  end if;
  -- ゴミ箱から戻した: 講師は非公開のまま（自動では公開しない）。申請が「公開中」のままなら「非公開」にそろえる
  -- （この更新でトリガーがもう一度動くが、講師はすでに非公開なので何も変わらない）
  if old.trashed_at is not null and new.trashed_at is null then
    if new.status = 'published' then
      insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
      values (new.id, new.status, 'unpublished', 'ゴミ箱から戻したため非公開にしました（決定 0014）', auth.uid());
      update public.submissions s set status = 'unpublished', updated_at = now() where s.id = new.id;
    end if;
    return new;
  end if;
  -- 自己申告だけの講師は公開しない（2026-12-13 運営者の決定）。在籍・卒業を AI か管理人（書類など）が確かめてから
  if new.status = 'published' and new.trashed_at is null and exists (
    select 1 from public.teacher_profiles t where t.submission_id = new.id and t.verification = 'self_declared'
  ) then
    raise exception 'teacher_not_verified' using errcode = 'P0001',
      hint = '在籍・卒業を確かめていない講師は公開できません。AI の確認をやり直すか、確認書類で確かめてから公開してください';
  end if;
  -- ゴミ箱に入れた申請の講師は非公開にする
  v_status := case
    when new.trashed_at is not null then 'unpublished'
    when new.status = 'published' then 'published'
    when new.status = 'unpublished' then 'unpublished'
    when new.status = 'rejected' then 'rejected'
    else 'pending' end;
  update public.teacher_profiles t set
    status = v_status,
    published_at = case when v_status = 'published' then coalesce(t.published_at, now()) else t.published_at end,
    -- 管理人が公開したら、新規申請の確認待ちは終える（保留中の変更があればそのまま残す）
    content_review = case when v_status = 'published' and t.status = 'pending' and t.pending_public is null then 'none' else t.content_review end,
    content_reason = case when v_status = 'published' and t.status = 'pending' and t.pending_public is null then null else t.content_reason end,
    -- 非公開・却下: 公開の写真の参照を外す（ファイルは定期処理の掃除で消える。元の写真は再公開のために残す）
    photo_public_path = case when v_status in ('unpublished', 'rejected') then null else t.photo_public_path end,
    updated_at = now()
  where t.submission_id = new.id and t.status is distinct from v_status;
  -- 公開: 元の写真があれば複製し直す。承認済みで公開を待っていた写真も複製する
  if v_status = 'published' then
    update public.teacher_profiles t set photo_upload_path = t.photo_source_path, photo_review = 'approved'
    where t.submission_id = new.id and t.photo_public_path is null and t.photo_upload_path is null and t.photo_source_path is not null;
    update public.teacher_profiles t set check_state = 'queued', check_after = now(), check_attempts = 0
    where t.submission_id = new.id and t.photo_review = 'approved' and t.photo_upload_path is not null and t.check_state <> 'running';
  end if;
  return new;
end;
$$;
revoke all on function private.teacher_sync_status() from public, anon, authenticated;
drop trigger if exists submissions_teacher_sync on public.submissions;
create trigger submissions_teacher_sync after update of status, trashed_at on public.submissions
  for each row execute function private.teacher_sync_status();

-- ── 申請から講師を作る（受付関数 submit からだけ呼ぶ） ───────────────────
-- 戻り値: { result: created | exists | duplicate_email | not_found, id }
create or replace function private.teacher_from_submission(p_receipt text, p_public jsonb, p_phone text, p_photo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_id uuid;
begin
  select * into v_sub from public.submissions s where s.receipt_no = p_receipt and s.kind = 'teacher_application';
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select t.id into v_id from public.teacher_profiles t where t.submission_id = v_sub.id;
  if found then
    return jsonb_build_object('result', 'exists', 'id', v_id);
  end if;
  if not v_sub.is_test and exists (
    select 1 from public.teacher_profiles t
    where t.email_norm = lower(btrim(v_sub.contact_email)) and t.status in ('pending', 'published', 'unpublished') and not t.is_test
  ) then
    insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
    values (v_sub.id, 'other', null, '同じメールアドレスの講師がすでに登録されています（講師のデータは作っていません）', '{}'::jsonb, true, gen_random_uuid());
    return jsonb_build_object('result', 'duplicate_email');
  end if;

  insert into public.teacher_profiles (
    submission_id, legal_name, email, phone,
    display_name, name_kana, instruments, prefecture_code, station, travel_minutes, formats, audiences, age_group, gender,
    school, enrollment, department, intro, external_links,
    photo_upload_path, photo_review, is_test
  ) values (
    v_sub.id, v_sub.contact_name, btrim(v_sub.contact_email), p_phone,
    btrim(p_public ->> 'displayName'), btrim(p_public ->> 'nameKana'), private.jtext_array(p_public -> 'instruments'),
    p_public ->> 'prefectureCode', nullif(btrim(coalesce(p_public ->> 'station', '')), ''), (p_public ->> 'travelMinutes')::integer,
    private.jtext_array(p_public -> 'formats'), private.jtext_array(p_public -> 'audiences'),
    coalesce(nullif(p_public ->> 'ageGroup', ''), 'undisclosed'), coalesce(nullif(p_public ->> 'gender', ''), 'undisclosed'),
    btrim(p_public #>> '{education,school}'), p_public #>> '{education,enrollment}', nullif(btrim(coalesce(p_public #>> '{education,department}', '')), ''),
    btrim(p_public ->> 'intro'), private.jtext_array(p_public -> 'externalLinks'),
    p_photo, case when p_photo is null then 'none' else 'pending' end, v_sub.is_test
  )
  returning id into v_id;
  return jsonb_build_object('result', 'created', 'id', v_id);
exception
  when unique_violation then
    return jsonb_build_object('result', 'duplicate_email');
end;
$$;
revoke all on function private.teacher_from_submission(text, jsonb, text, text) from public, anon, authenticated;

-- ── 公開の一覧（サイトがページを開いたときに読む。公開項目だけ） ──────────────
create or replace function public.published_teachers()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id,
    'display_name', t.display_name,
    'name_kana', t.name_kana,
    'instruments', to_jsonb(t.instruments),
    'prefecture_code', t.prefecture_code,
    'station', t.station,
    'travel_minutes', t.travel_minutes,
    'formats', to_jsonb(t.formats),
    'audiences', to_jsonb(t.audiences),
    -- 年代は公開を選んだときだけ
    'age_group', case when t.age_group = 'undisclosed' then null else t.age_group end,
    'gender', t.gender,
    'school', t.school,
    'enrollment', t.enrollment,
    'department', t.department,
    -- page: 公開されているページに在籍・卒業の記載がある（AI が原文と照合）／admin: 管理人が書類などで確認した
    'verification', case t.verification when 'ai_verified' then 'page' when 'admin_verified' then 'admin' end,
    'intro', t.intro,
    'external_links', to_jsonb(t.external_links),
    'photo', t.photo_public_path
  ) order by t.name_kana, t.id), '[]'::jsonb)
  from public.teacher_profiles t
  -- 掲載のスイッチが入っているときだけ。在籍・卒業を確かめた講師だけ（自己申告だけの講師は出さない）
  where t.status = 'published' and not t.is_test and t.verification in ('ai_verified', 'admin_verified')
    and exists (select 1 from private.teacher_directory_config c where c.id = 1 and c.listing_open)
$$;
revoke all on function public.published_teachers() from public;
grant execute on function public.published_teachers() to anon, authenticated;

-- ── AI の利用（日本時間の月で数える。金額で止める） ─────────────────────────
create or replace function private.ai_month()
returns date
language sql
stable
set search_path = ''
as $$ select date_trunc('month', now() at time zone 'Asia/Tokyo')::date $$;

-- 次に上限が戻る時刻（日本時間の翌月 1 日 0 時。少し余裕をみて 10 分後）
create or replace function private.ai_next_reset()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select ((private.ai_month() + interval '1 month')::timestamp at time zone 'Asia/Tokyo') + interval '10 minutes' $$;

-- 1 回使ってよいか。その月の金額が「上限 − 1 回分の余裕」に届いていれば false（上限を超えないように、1 回分の余裕を見る）
create or replace function private.ai_take(p_cap_micro bigint, p_margin_micro bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_calls integer;
begin
  insert into private.ai_usage as u (month, calls) values (private.ai_month(), 0)
    on conflict (month) do nothing;
  update private.ai_usage u set calls = u.calls + 1
    where u.month = private.ai_month() and u.cost_micro_usd + greatest(p_margin_micro, 0) <= p_cap_micro
    returning u.calls into v_calls;
  return v_calls is not null;
end;
$$;
revoke all on function private.ai_take(bigint, bigint) from public, anon, authenticated;

-- 1 回分の金額を足す（Gemini の応答の利用トークン数から Edge Function が計算する）
create or replace function private.ai_record(p_cost_micro bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.ai_usage as u (month, calls, cost_micro_usd) values (private.ai_month(), 0, greatest(p_cost_micro, 0))
  on conflict (month) do update set cost_micro_usd = u.cost_micro_usd + greatest(p_cost_micro, 0)
$$;
revoke all on function private.ai_record(bigint) from public, anon, authenticated;

-- ── 確認の順番待ち（Edge Function teacher-check が使う） ──────────────────
-- 処理する講師を取り出して「処理中」にする（同時に動いても同じ講師を二重に処理しない）
create or replace function private.teacher_claim(p_id uuid, p_limit integer)
returns setof jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with c as (
    select t.id from public.teacher_profiles t
    where (p_id is null or t.id = p_id)
      and not t.is_test and t.status in ('pending', 'published')
      and ((t.check_state in ('queued', 'deferred') and t.check_after <= now())
           or (t.check_state = 'running' and t.check_lease_until < now()))
    order by t.check_after
    limit greatest(1, least(coalesce(p_limit, 1), 20))
    for update skip locked
  )
  update public.teacher_profiles t set
    check_state = 'running', check_lease_until = now() + interval '3 minutes', check_attempts = t.check_attempts + 1
  from c where t.id = c.id
  returning jsonb_build_object(
    'id', t.id, 'revision', t.revision, 'status', t.status, 'attempts', t.check_attempts, 'is_test', t.is_test,
    -- 本名・メール・電話は渡さない（AI の確認に使うのは公開予定の情報だけ。2026-12-13 運営者の決定）
    'verification', t.verification, 'content_review', t.content_review,
    'current', private.teacher_public_json(t), 'pending', t.pending_public,
    'photo_review', t.photo_review, 'photo_upload_path', t.photo_upload_path
  );
end;
$$;
revoke all on function private.teacher_claim(uuid, integer) from public, anon, authenticated;

-- 確認の結果を書き込む。p_outcome:
--   content: approve | needs_admin | defer | drop | skip
--   content_reason, verified (bool), evidence ({url, quote, model, checked_at}), publish (bool。新規申請を公開してよい)
--   photo: approved | rejected | needs_admin | defer | skip, photo_reason, photo_public_path（公開バケットへ複製できたとき）
--   summary（管理画面に出す要約）
-- 戻り値: { status, content_review, photo_review, check_state }
create or replace function private.teacher_finish(p_id uuid, p_revision integer, p_outcome jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
  v_content text := coalesce(p_outcome ->> 'content', 'skip');
  v_photo text := coalesce(p_outcome ->> 'photo', 'skip');
  v_stale boolean;
  v_defer boolean;
  v_give_up boolean;
  v_reason text := left(p_outcome ->> 'content_reason', 500);
  v_photo_reason text := left(p_outcome ->> 'photo_reason', 500);
begin
  select * into t from public.teacher_profiles x where x.id = p_id for update;
  if not found then
    return null;
  end if;
  -- 確認中に講師本人が次の変更をした: 内容の結果は捨てて、もう一度確認する
  v_stale := t.revision <> p_revision;
  if v_stale then
    v_content := 'skip';
  end if;
  v_defer := v_content = 'defer' or v_photo = 'defer';
  -- 3 回続けて確認できなかったら（上限・障害）、管理人の判断に回す
  v_give_up := v_defer and t.check_attempts >= 3;

  -- 守り: 確認できていないのに、新規申請や在籍・卒業に関わる変更を通さない（Edge Function の判断の取り違えに備える）
  if v_content = 'approve' and not coalesce((p_outcome ->> 'verified')::boolean, false)
     and (t.status = 'pending' or (t.pending_public is not null and private.teacher_sensitive_changed(t, t.pending_public))) then
    v_content := 'needs_admin';
    v_reason := coalesce(v_reason, 'not_verified');
  end if;

  if v_content = 'approve' then
    if t.pending_public is not null then
      perform private.teacher_apply_public(t.id, t.pending_public);
    end if;
    update public.teacher_profiles x set
      pending_public = null, pending_since = null, content_review = 'none', content_reason = null,
      verification = case when coalesce((p_outcome ->> 'verified')::boolean, false) then 'ai_verified' else x.verification end,
      verification_evidence = case when coalesce((p_outcome ->> 'verified')::boolean, false) then p_outcome -> 'evidence' else x.verification_evidence end
    where x.id = t.id;
    -- 新規申請の自動公開: 確認待ちの講師で、在籍・卒業の記載を AI が確かめられたときだけ。
    -- 管理人が審査を始めた申請（審査中・修正依頼・承認済み）は、管理人の判断を上書きしない
    if coalesce((p_outcome ->> 'publish')::boolean, false) and t.status = 'pending' and coalesce((p_outcome ->> 'verified')::boolean, false)
       and t.submission_id is not null
       and not exists (select 1 from public.submissions s where s.id = t.submission_id and s.status in ('new', 'submitted')) then
      update public.teacher_profiles x set content_review = 'needs_admin', content_reason = 'admin_reviewing' where x.id = t.id;
      perform private.teacher_log(t.id, '公開ページに在籍・卒業の記載を AI が確かめました。審査中のため自動では公開していません', jsonb_build_object('evidence', p_outcome -> 'evidence'), true);
    elsif coalesce((p_outcome ->> 'publish')::boolean, false) and t.status = 'pending' and coalesce((p_outcome ->> 'verified')::boolean, false) then
      if t.submission_id is not null then
        insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
        select s.id, s.status, 'published', 'AI の確認で自動公開（決定 0014）', null from public.submissions s where s.id = t.submission_id;
        update public.submissions s set status = 'published', updated_at = now() where s.id = t.submission_id;
      else
        update public.teacher_profiles x set status = 'published', published_at = coalesce(x.published_at, now()) where x.id = t.id;
      end if;
      perform private.teacher_log(t.id, '公開ページに在籍・卒業の記載を AI が確かめ、自動で公開しました', jsonb_build_object('evidence', p_outcome -> 'evidence'), true);
    elsif t.pending_public is not null then
      perform private.teacher_log(t.id, '講師本人の変更を AI の確認のうえ反映しました', '{}'::jsonb, false);
    end if;
  elsif v_content = 'needs_admin' or (v_give_up and v_content = 'defer') then
    update public.teacher_profiles x set content_review = 'needs_admin',
      content_reason = coalesce(case when v_content = 'defer' then 'ai_unavailable' end, v_reason, 'needs_admin')
    where x.id = t.id;
    perform private.teacher_log(t.id, '講師の内容は管理人の確認が必要です（' || coalesce(case when v_content = 'defer' then 'ai_unavailable' end, v_reason, '') || '）', '{}'::jsonb, true);
  elsif v_content = 'drop' then
    update public.teacher_profiles x set content_review = 'none', content_reason = null, pending_public = null, pending_since = null where x.id = t.id;
  end if;

  if v_photo = 'approved' then
    if p_outcome ->> 'photo_public_path' is not null then
      -- 前の公開の写真は参照が外れ、定期処理の掃除で消える
      update public.teacher_profiles x set photo_public_path = p_outcome ->> 'photo_public_path', photo_source_path = x.photo_upload_path,
        photo_upload_path = null, photo_review = 'none', photo_reason = null where x.id = t.id;
    else
      update public.teacher_profiles x set photo_review = 'approved', photo_reason = null where x.id = t.id;
    end if;
  elsif v_photo = 'rejected' then
    update public.teacher_profiles x set photo_review = 'rejected', photo_reason = coalesce(v_photo_reason, 'rejected') where x.id = t.id;
  elsif v_photo = 'needs_admin' or (v_give_up and v_photo = 'defer') then
    update public.teacher_profiles x set photo_review = 'needs_admin',
      photo_reason = coalesce(case when v_photo = 'defer' then 'ai_unavailable' end, v_photo_reason, 'needs_admin') where x.id = t.id;
  end if;

  select * into t from public.teacher_profiles x where x.id = p_id;
  update public.teacher_profiles x set
    check_state = case
      when v_stale then 'queued'
      when v_defer and not v_give_up then 'deferred'
      -- 承認済みの写真: 公開中なら複製する（失敗・自動公開の直後）。公開前なら公開を待つ（トリガーが順番待ちに戻す）
      when t.photo_review = 'approved' and t.photo_upload_path is not null and t.status = 'published' then 'queued'
      when t.content_review = 'pending' or t.photo_review = 'pending' then 'queued'
      else 'idle' end,
    check_after = case
      when v_stale then now()
      when v_defer and not v_give_up then coalesce((p_outcome ->> 'defer_until')::timestamptz, now() + interval '1 hour')
      -- 自動公開の直後の写真の複製は、すぐ続けて行う（複製に失敗したときは 5 分後）
      when t.photo_review = 'approved' and t.photo_upload_path is not null and t.status = 'published' and v_photo = 'approved'
           and p_outcome ->> 'photo_public_path' is null and t.published_at > now() - interval '1 minute' then now()
      else now() + interval '5 minutes' end,
    check_attempts = case when v_defer and not v_give_up then x.check_attempts else 0 end,
    check_lease_until = null,
    last_check = coalesce(p_outcome -> 'summary', '{}'::jsonb) || jsonb_build_object('at', now()),
    updated_at = now()
  where x.id = p_id
  returning * into t;
  return jsonb_build_object('status', t.status, 'content_review', t.content_review, 'photo_review', t.photo_review, 'check_state', t.check_state);
end;
$$;
revoke all on function private.teacher_finish(uuid, integer, jsonb) from public, anon, authenticated;

-- ── 講師本人の変更（メールのワンタイムコード → 編集トークン） ───────────────
create or replace function private.teacher_hash(p_kind text, p_value text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(sha256(convert_to(p_kind || ':' || coalesce(p_value, '') || ':' || st.value, 'UTF8')), 'hex')
  from private.settings st where st.key = 'rate_limit_salt'
$$;
revoke all on function private.teacher_hash(text, text) from public, anon, authenticated;

-- コードの発行。登録の有無にかかわらず、送信回数を数える（呼び出し側はどの場合も同じ応答を返す）
-- 戻り値: { result: rate_limited | none | issued, email, display_name }
create or replace function private.teacher_code_request(p_ip text, p_email text, p_code text, p_ip_max integer, p_email_max integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  t public.teacher_profiles;
begin
  if p_code !~ '^[0-9]{6}$' then
    raise exception 'invalid_code' using errcode = '22023';
  end if;
  -- IP ごと・メールごとの 1 時間の上限（メールの側はハッシュの材料にだけ使う）
  if not private.rate_ok_ns(p_ip, 'teacher_code_ip', p_ip_max) or not private.rate_ok_ns(v_email, 'teacher_code_email', p_email_max) then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into t from public.teacher_profiles x
  where x.email_norm = v_email and x.status in ('pending', 'published') and not x.is_test
  order by x.created_at desc limit 1;
  if not found then
    return jsonb_build_object('result', 'none');
  end if;
  -- 前のコードは使えなくする（最新の 1 通だけが有効）
  update private.teacher_edit_codes c set consumed_at = now() where c.teacher_id = t.id and c.consumed_at is null;
  insert into private.teacher_edit_codes (teacher_id, code_hash, expires_at)
  values (t.id, private.teacher_hash('code:' || t.id::text, p_code), now() + interval '10 minutes');
  return jsonb_build_object('result', 'issued', 'email', t.email, 'display_name', t.display_name);
end;
$$;
revoke all on function private.teacher_code_request(text, text, text, integer, integer) from public, anon, authenticated;

-- コードの照合。合えば編集トークン（30 分・ハッシュを保存）を作る。5 回まちがえたらコードは使えなくなる
-- 戻り値: { result: ok | invalid | rate_limited }
create or replace function private.teacher_code_verify(p_ip text, p_email text, p_code text, p_token text, p_ip_max integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  t public.teacher_profiles;
  c private.teacher_edit_codes;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  if not private.rate_ok_ns(p_ip, 'teacher_verify_ip', p_ip_max) then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into t from public.teacher_profiles x
  where x.email_norm = v_email and x.status in ('pending', 'published') and not x.is_test
  order by x.created_at desc limit 1;
  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;
  select * into c from private.teacher_edit_codes x
  where x.teacher_id = t.id and x.consumed_at is null and x.expires_at > now()
  order by x.created_at desc limit 1 for update;
  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;
  if coalesce(p_code, '') !~ '^[0-9]{6}$' or c.code_hash <> private.teacher_hash('code:' || t.id::text, p_code) then
    update private.teacher_edit_codes x set attempts = x.attempts + 1,
      consumed_at = case when x.attempts + 1 >= 5 then now() else null end
    where x.id = c.id;
    return jsonb_build_object('result', 'invalid');
  end if;
  update private.teacher_edit_codes x set consumed_at = now() where x.id = c.id;
  insert into private.teacher_edit_tokens (token_hash, teacher_id, expires_at)
  values (private.teacher_hash('token', p_token), t.id, now() + interval '30 minutes');
  return jsonb_build_object('result', 'ok');
end;
$$;
revoke all on function private.teacher_code_verify(text, text, text, text, integer) from public, anon, authenticated;

-- 編集トークン → 講師（期限内・未使用・編集できる状態のときだけ）
create or replace function private.teacher_by_token(p_token text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select k.teacher_id from private.teacher_edit_tokens k
  join public.teacher_profiles t on t.id = k.teacher_id
  where k.token_hash = private.teacher_hash('token', p_token) and k.expires_at > now() and k.used_at is null
    and t.status in ('pending', 'published')
$$;
revoke all on function private.teacher_by_token(text) from public, anon, authenticated;

-- 編集画面に出す内容（本人だけ。保留中の変更があればそれを出す）
create or replace function private.teacher_edit_get(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
begin
  select * into t from public.teacher_profiles x where x.id = private.teacher_by_token(p_token);
  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;
  return jsonb_build_object(
    'result', 'ok',
    'status', t.status,
    'public', coalesce(t.pending_public, private.teacher_public_json(t)),
    'pending', t.pending_public is not null,
    'content_review', t.content_review,
    'verified', t.verification in ('ai_verified', 'admin_verified'),
    'phone', t.phone,
    'photo', t.photo_public_path,
    'photo_review', t.photo_review
  );
end;
$$;
revoke all on function private.teacher_edit_get(text) from public, anon, authenticated;

-- 変更の保存。公開プロフィールは「保留中の変更」に入れ、AI の確認を待つ。電話番号はすぐ反映する（公開しない項目）。
-- 写真は確認待ちに入れる。トークンは 1 回の保存で使い終わる
-- 戻り値: { result: saved | invalid, queued }
create or replace function private.teacher_edit_save(p_token text, p_public jsonb, p_phone text, p_photo text, p_remove_photo boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
  v_changed boolean;
begin
  select * into t from public.teacher_profiles x where x.id = private.teacher_by_token(p_token) for update;
  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;
  v_changed := p_public is not null and p_public <> private.teacher_public_json(t);

  update public.teacher_profiles x set
    phone = coalesce(p_phone, x.phone),
    pending_public = case when v_changed then p_public when p_public is not null then null else x.pending_public end,
    pending_since = case when v_changed then now() when p_public is not null then null else x.pending_since end,
    content_review = case when v_changed then 'pending'
                          -- 未公開の申請で管理人の確認待ち: 変更がなくても確認をやり直す（講師が自分のサイトに在籍・卒業を書き足した場合など）
                          when p_public is not null and x.status = 'pending' and x.content_review = 'needs_admin' then 'pending'
                          when p_public is not null and x.status <> 'pending' then 'none'
                          else x.content_review end,
    content_reason = case when v_changed then null else x.content_reason end,
    revision = x.revision + 1,
    photo_public_path = case when coalesce(p_remove_photo, false) then null else x.photo_public_path end,
    photo_source_path = case when coalesce(p_remove_photo, false) then null else x.photo_source_path end,
    photo_upload_path = case when p_photo is not null then p_photo when coalesce(p_remove_photo, false) then null else x.photo_upload_path end,
    photo_review = case when p_photo is not null then 'pending' when coalesce(p_remove_photo, false) then 'none' else x.photo_review end,
    photo_reason = case when p_photo is not null or coalesce(p_remove_photo, false) then null else x.photo_reason end,
    updated_at = now()
  where x.id = t.id
  returning * into t;

  if t.content_review = 'pending' or t.photo_review = 'pending' then
    update public.teacher_profiles x set check_state = 'queued', check_after = now(), check_attempts = 0 where x.id = t.id;
  end if;
  update private.teacher_edit_tokens k set used_at = now() where k.token_hash = private.teacher_hash('token', p_token);
  perform private.teacher_log(t.id, '講師本人が登録内容を変更しました'
    || case when v_changed then '（プロフィール）' else '' end
    || case when p_phone is not null then '（電話番号）' else '' end
    || case when p_photo is not null then '（写真）' when coalesce(p_remove_photo, false) then '（写真を削除）' else '' end,
    '{}'::jsonb, false);
  return jsonb_build_object('result', 'saved', 'queued', t.content_review = 'pending' or t.photo_review = 'pending', 'id', t.id);
end;
$$;
revoke all on function private.teacher_edit_save(text, jsonb, text, text, boolean) from public, anon, authenticated;

-- ── 管理画面の操作（管理人だけ） ───────────────────────────────
create or replace function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_admin() from public, anon, authenticated;

-- 保留中の変更を反映する。在籍・卒業に関わる項目が変わったときは「自己申告」に戻し、公開中なら非公開にする
-- （自己申告だけでは載せない。確かめ直してから公開し直す。2026-12-13 運営者の決定）
create or replace function public.admin_teacher_apply_pending(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
begin
  perform private.require_admin();
  select * into t from public.teacher_profiles x where x.id = p_id for update;
  if not found or t.pending_public is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if private.teacher_sensitive_changed(t, t.pending_public) then
    update public.teacher_profiles x set verification = 'self_declared', verification_evidence = null where x.id = p_id;
    perform private.teacher_unpublish(p_id, '在籍・卒業に関わる項目が変わったため非公開にしました（確かめ直してから公開します）');
  end if;
  perform private.teacher_apply_public(p_id, t.pending_public);
  update public.teacher_profiles x set pending_public = null, pending_since = null, content_review = 'none', content_reason = null,
    revision = x.revision + 1 where x.id = p_id;
  perform private.teacher_log(p_id, '講師本人の変更を管理人が反映しました', '{}'::jsonb, false);
end;
$$;
revoke all on function public.admin_teacher_apply_pending(uuid) from public, anon;
grant execute on function public.admin_teacher_apply_pending(uuid) to authenticated;

create or replace function public.admin_teacher_discard_pending(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.teacher_profiles x set pending_public = null, pending_since = null,
    content_review = case when x.status = 'pending' then 'needs_admin' else 'none' end, content_reason = null, revision = x.revision + 1, updated_at = now()
  where x.id = p_id;
  perform private.teacher_log(p_id, '講師本人の変更を管理人が取り消しました', '{}'::jsonb, false);
end;
$$;
revoke all on function public.admin_teacher_discard_pending(uuid) from public, anon;
grant execute on function public.admin_teacher_discard_pending(uuid) to authenticated;

-- 写真の判断。承認したら順番待ちに入れる（公開バケットへの複製は Edge Function teacher-check が行う）
create or replace function public.admin_teacher_photo(p_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_decision not in ('approved', 'rejected', 'remove') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision = 'remove' then
    -- 公開中の写真を外す（ファイルは定期処理の掃除で消える）
    update public.teacher_profiles x set photo_public_path = null, photo_source_path = null, updated_at = now() where x.id = p_id;
  elsif p_decision = 'approved' then
    update public.teacher_profiles x set photo_review = 'approved', photo_reason = 'admin', check_state = 'queued', check_after = now(), updated_at = now()
    where x.id = p_id and x.photo_upload_path is not null;
  else
    update public.teacher_profiles x set photo_review = 'rejected', photo_reason = 'admin', updated_at = now() where x.id = p_id and x.photo_upload_path is not null;
  end if;
  perform private.teacher_log(p_id, '写真: ' || p_decision || '（管理人）', '{}'::jsonb, false);
end;
$$;
revoke all on function public.admin_teacher_photo(uuid, text) from public, anon;
grant execute on function public.admin_teacher_photo(uuid, text) to authenticated;

create or replace function public.admin_teacher_verification(p_id uuid, p_value text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_value not in ('admin_verified', 'self_declared') then
    raise exception 'invalid_value' using errcode = '22023';
  end if;
  -- 管理人の確認は、確認書類で確かめたときだけ（自己申告のままの公開の道を作らない）
  if p_value = 'admin_verified' and not exists (select 1 from public.teacher_profiles x where x.id = p_id and x.doc_status = 'verified') then
    raise exception 'docs_not_verified' using errcode = 'P0001';
  end if;
  if p_value = 'self_declared' then
    perform private.teacher_unpublish(p_id, '在籍・卒業の確認を「自己申告」に戻したため非公開にしました');
  end if;
  update public.teacher_profiles x set verification = p_value,
    verification_evidence = case when p_value = 'self_declared' then null else x.verification_evidence end, updated_at = now()
  where x.id = p_id;
  perform private.teacher_log(p_id, '在籍・卒業の確認: ' || p_value || '（管理人）', '{}'::jsonb, false);
end;
$$;
revoke all on function public.admin_teacher_verification(uuid, text) from public, anon;
grant execute on function public.admin_teacher_verification(uuid, text) to authenticated;

-- AI の確認をやり直す（上限で止まった・リンクを直してもらった、など）
create or replace function public.admin_teacher_recheck(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.teacher_profiles x set
    content_review = case when x.pending_public is not null or x.status = 'pending' then 'pending' else x.content_review end,
    photo_review = case when x.photo_review in ('needs_admin') and x.photo_upload_path is not null then 'pending' else x.photo_review end,
    check_state = 'queued', check_after = now(), check_attempts = 0, updated_at = now()
  where x.id = p_id;
end;
$$;
revoke all on function public.admin_teacher_recheck(uuid) from public, anon;
grant execute on function public.admin_teacher_recheck(uuid) to authenticated;

-- 公開中の講師を非公開にする（申請の状態を変え、トリガーが講師の状態をそろえる）
create or replace function private.teacher_unpublish(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
begin
  select * into t from public.teacher_profiles x where x.id = p_id;
  if not found or t.status <> 'published' then
    return;
  end if;
  if t.submission_id is not null then
    insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
    select s.id, s.status, 'unpublished', p_note, auth.uid() from public.submissions s where s.id = t.submission_id and s.status = 'published';
    update public.submissions s set status = 'unpublished', updated_at = now() where s.id = t.submission_id and s.status = 'published';
  else
    update public.teacher_profiles x set status = 'unpublished', photo_public_path = null, updated_at = now() where x.id = p_id;
  end if;
  perform private.teacher_log(p_id, p_note, '{}'::jsonb, true);
end;
$$;
revoke all on function private.teacher_unpublish(uuid, text) from public, anon, authenticated;

-- 確認書類の状態（未依頼・依頼済み・受領・確認済み）。「確認済み」から戻したら、管理人の確認も外す
create or replace function public.admin_teacher_docs(p_id uuid, p_value text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_value not in ('none', 'requested', 'received', 'verified') then
    raise exception 'invalid_value' using errcode = '22023';
  end if;
  if p_value <> 'verified' and exists (select 1 from public.teacher_profiles x where x.id = p_id and x.verification = 'admin_verified') then
    perform private.teacher_unpublish(p_id, '確認書類を「確認済み」から戻したため非公開にしました');
    update public.teacher_profiles x set verification = 'self_declared' where x.id = p_id;
  end if;
  update public.teacher_profiles x set doc_status = p_value, updated_at = now() where x.id = p_id;
  perform private.teacher_log(p_id, '確認書類: ' || p_value || '（管理人）', '{}'::jsonb, false);
end;
$$;
revoke all on function public.admin_teacher_docs(uuid, text) from public, anon;
grant execute on function public.admin_teacher_docs(uuid, text) to authenticated;

-- 掲載待ち（公開の状態で、確かめ済みの講師。スイッチが止まっている間はサイトに出ない）の人数
create or replace function private.teacher_waiting_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.teacher_profiles t
  where t.status = 'published' and not t.is_test and t.verification in ('ai_verified', 'admin_verified')
$$;
revoke all on function private.teacher_waiting_count() from public, anon, authenticated;

-- 管理画面の講師の画面の上に出す: 掲載のスイッチ・掲載待ちの人数・今月の AI の利用額
create or replace function public.admin_teacher_directory()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c private.teacher_directory_config;
begin
  perform private.require_admin();
  select * into c from private.teacher_directory_config where id = 1;
  return jsonb_build_object(
    'listingOpen', c.listing_open,
    'threshold', c.listing_threshold,
    'openedAt', c.listing_opened_at,
    'waiting', private.teacher_waiting_count(),
    'aiUsage', coalesce((select jsonb_agg(jsonb_build_object('month', u.month, 'calls', u.calls, 'costMicroUsd', u.cost_micro_usd) order by u.month desc)
                         from (select * from private.ai_usage order by month desc limit 12) u), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_teacher_directory() from public, anon;
grant execute on function public.admin_teacher_directory() to authenticated;

-- 掲載のスイッチを入れる・止める。入れたときは、掲載待ちの講師に知らせるメールを順番待ちに入れる（teacher-check が送る）
create or replace function public.admin_teacher_set_listing(p_open boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update private.teacher_directory_config c set
    listing_open = p_open,
    listing_opened_at = case when p_open and not c.listing_open then now() else c.listing_opened_at end
  where c.id = 1;
  return public.admin_teacher_directory();
end;
$$;
revoke all on function public.admin_teacher_set_listing(boolean) from public, anon;
grant execute on function public.admin_teacher_set_listing(boolean) to authenticated;

-- 掲載を始めた知らせを送る相手（掲載中で、まだ知らせていない講師）。送ったら teacher_listing_notified で印を付ける
create or replace function private.teacher_listing_notify_targets(p_limit integer)
returns table (id uuid, email text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.email, t.display_name from public.teacher_profiles t
  where exists (select 1 from private.teacher_directory_config c where c.id = 1 and c.listing_open)
    and t.status = 'published' and not t.is_test and t.verification in ('ai_verified', 'admin_verified') and t.listing_notified_at is null
  order by t.published_at nulls last, t.id
  limit greatest(1, least(coalesce(p_limit, 20), 100))
$$;
revoke all on function private.teacher_listing_notify_targets(integer) from public, anon, authenticated;

create or replace function private.teacher_listing_notified(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$ update public.teacher_profiles t set listing_notified_at = now() where t.id = p_id $$;
revoke all on function private.teacher_listing_notified(uuid) from public, anon, authenticated;

-- スイッチを入れたあとに承認された講師は、掲載がそのまま始まるので知らせない（掲載待ちのあいだに承認された人だけに送る）
create or replace function private.teacher_mark_listed_on_publish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and old.status is distinct from 'published'
     and exists (select 1 from private.teacher_directory_config c where c.id = 1 and c.listing_open) then
    new.listing_notified_at := coalesce(new.listing_notified_at, now());
  end if;
  return new;
end;
$$;
revoke all on function private.teacher_mark_listed_on_publish() from public, anon, authenticated;
create trigger teacher_profiles_mark_listed before update of status on public.teacher_profiles
  for each row execute function private.teacher_mark_listed_on_publish();

-- 週 1 回のまとめ（管理人へのメールと、GitHub の定期処理の要約に使う。人数と金額だけで、個人情報は入れない）
-- 6 日以内に送っていれば null（何度呼ばれても週 1 回だけ）
create or replace function private.teacher_weekly_digest()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c private.teacher_directory_config;
  v_since timestamptz;
begin
  -- 日本時間の月曜 9 時以降で、前回から 6 日以上たっているときだけ作る（毎時の定期処理から呼ぶ）
  if extract(isodow from (now() at time zone 'Asia/Tokyo')) <> 1 or extract(hour from (now() at time zone 'Asia/Tokyo')) < 9 then
    return null;
  end if;
  select * into c from private.teacher_directory_config where id = 1 for update;
  if c.last_digest_at is not null and c.last_digest_at > now() - interval '6 days' then
    return null;
  end if;
  v_since := coalesce(c.last_digest_at, now() - interval '7 days');
  update private.teacher_directory_config set last_digest_at = now() where id = 1;
  return jsonb_build_object(
    'since', v_since,
    -- 期間中に AI の確認で自動公開した人数（掲載待ちを含む）
    'autoPublished', (select count(*) from public.teacher_profiles t where not t.is_test and t.status = 'published'
                      and t.verification = 'ai_verified' and t.published_at >= v_since),
    'needsAdmin', (select count(*) from public.teacher_profiles t where not t.is_test and t.status in ('pending', 'published')
                   and (t.content_review = 'needs_admin' or t.photo_review = 'needs_admin')),
    'waiting', private.teacher_waiting_count(),
    'threshold', c.listing_threshold,
    'listingOpen', c.listing_open,
    'aiCostMicroUsd', coalesce((select u.cost_micro_usd from private.ai_usage u where u.month = private.ai_month()), 0));
end;
$$;
revoke all on function private.teacher_weekly_digest() from public, anon, authenticated;

-- 掲載を始めていない状態で、掲載待ちが目安の人数に届いたか（人数そのものは返さない）
create or replace function private.teacher_listing_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not c.listing_open and private.teacher_waiting_count() >= c.listing_threshold
  from private.teacher_directory_config c where c.id = 1;
$$;
revoke all on function private.teacher_listing_ready() from public, anon, authenticated;

-- ── 写真の掃除（決定 0014）: どの講師からも参照されていないファイルの名前を返す。削除は Edge Function teacher-check が Storage API で行う ──
-- 公開バケット: photo_public_path から参照されていないもの／非公開バケット: photo_upload_path・photo_source_path から参照されていないもの
-- p_min_age より新しいファイルは返さない（複製・アップロードの直後に消さないため）
create or replace function private.teacher_photo_orphans(p_bucket text, p_min_age interval, p_limit integer)
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_bucket = 'teacher-photos' then
    return query
      select o.name from storage.objects o
      where o.bucket_id = 'teacher-photos' and o.created_at < now() - p_min_age
        and not exists (select 1 from public.teacher_profiles t where t.photo_public_path = o.name)
      order by o.created_at limit greatest(1, least(coalesce(p_limit, 100), 1000));
  elsif p_bucket = 'teacher-photo-uploads' then
    return query
      select o.name from storage.objects o
      where o.bucket_id = 'teacher-photo-uploads' and o.created_at < now() - p_min_age
        and not exists (select 1 from public.teacher_profiles t where t.photo_upload_path = o.name or t.photo_source_path = o.name)
      order by o.created_at limit greatest(1, least(coalesce(p_limit, 100), 1000));
  end if;
end;
$$;
revoke all on function private.teacher_photo_orphans(text, interval, integer) from public, anon, authenticated;
