-- 講師の市区町村（claude-hub Issue #232 段階2・2026-12-13 運営者の決定）
-- 2026-12-14: 本番では 35 が先に反映され、33 のままだと db push が順番違いで止まるため、36 に付け替えた（中身は変えていない）
--   - 講師検索は、地域で講師を隠さず「同じ市区町村 → 同じ都道府県 → 近い → その他」の順に並べる。そのための市区町村を持つ
--   - 値は全国地方公共団体コードの 5 桁（検査数字なし）。任意（今まで登録した講師は null のまま。都道府県の代表点で並べる）
--   - 先頭 2 桁は都道府県コードと同じでなければならない
--   - 列を足し、関数を作り直すだけ。データを消す文・書き換える文は無い
alter table public.teacher_profiles
  add column if not exists municipality_code text
  check (municipality_code is null or (municipality_code ~ '^[0-9]{5}$' and left(municipality_code, 2) = prefecture_code));

-- 公開プロフィールの形（保留中の変更・管理画面で使う）に市区町村を足す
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
    'municipalityCode', t.municipality_code,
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

-- 保留中の変更を列へ反映する（市区町村を足す）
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
    municipality_code = nullif(p ->> 'municipalityCode', ''),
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

-- 申請から講師のデータを作る（市区町村を足す）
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
    display_name, name_kana, instruments, prefecture_code, municipality_code, station, travel_minutes, formats, audiences, age_group, gender,
    school, enrollment, department, intro, external_links,
    photo_upload_path, photo_review, is_test
  ) values (
    v_sub.id, v_sub.contact_name, btrim(v_sub.contact_email), p_phone,
    btrim(p_public ->> 'displayName'), btrim(p_public ->> 'nameKana'), private.jtext_array(p_public -> 'instruments'),
    p_public ->> 'prefectureCode', nullif(p_public ->> 'municipalityCode', ''), nullif(btrim(coalesce(p_public ->> 'station', '')), ''), (p_public ->> 'travelMinutes')::integer,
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

-- 公開の一覧（市区町村を足す。公開項目だけ・掲載のスイッチと確認の条件は今までどおり）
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
    -- 市区町村（全国地方公共団体コードの 5 桁。無ければ null）。講師検索の近い順の並べ替えに使う
    'municipality_code', t.municipality_code,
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
