-- 作品ページの演奏動画（YouTube）。2026-12-12 運営者の承認: 作品ごとに演奏動画を 1 本、自動で選んで作品ページに添える
-- 選び方（点数）: supabase/functions/_shared/youtube.ts。毎日の更新: supabase/functions/work-videos-refresh（.github/workflows/work-videos-refresh.yml が呼ぶ）
-- 方針:
--   - 作品の一覧はサイトの書き出し（https://straura.jp/data/work-videos.json）が正本。この表は作品ごとの「選んだ動画と管理人の設定」だけを持つ
--   - 保存するのは表示に要る最小限（動画 ID・題名・チャンネル名・点数・出どころの印・確認日時・予備 2 本）。再生回数・高評価の数は保存しない
--   - YouTube API サービスの規約（保存した API のデータは 30 日以内に更新するか消す）: 25 日で検索し直し、30 日を過ぎた情報は公開しない・消す
--   - 公開するのは public.work_video(作品 ID) の応答（動画 ID・題名・チャンネル名）だけ。表はどれも管理人だけが読める
--   - 書き込み: 定期処理（関数がデータベースに直接つなぐ）と、管理人の操作（public.admin_work_video_set）だけ
--   - YouTube の検索（search.list）は 1 回 100 単位で、無料の上限は 1 日 1 万単位（約 100 回）。1 日の回数を
--     work_video_runs に数え、何度呼ばれても上限を超えない（上限の確認と加算を 1 つの文で行う）

create table public.work_videos (
  work_id text primary key check (work_id ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  -- 自動で選んだ動画（無ければ null）
  video_id text check (video_id is null or video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text check (title is null or char_length(title) <= 300),
  channel_title text check (channel_title is null or char_length(channel_title) <= 200),
  score real,
  source_flags text[] not null default '{}' check (source_flags <@ array['topic', 'licensed', 'official_channel']::text[]),
  -- 予備（点数の順。[{video_id, title, channel_title, score, flags}]。最大 2 本）
  backups jsonb not null default '[]'::jsonb check (jsonb_typeof(backups) = 'array' and jsonb_array_length(backups) <= 5),
  checked_at timestamptz,
  -- 管理人の設定
  admin_pinned_video_id text check (admin_pinned_video_id is null or admin_pinned_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  pinned_title text check (pinned_title is null or char_length(pinned_title) <= 300),
  pinned_channel_title text check (pinned_channel_title is null or char_length(pinned_channel_title) <= 200),
  pinned_checked_at timestamptz,
  admin_blocked boolean not null default false,  -- この作品には動画を出さない
  blocked_video_ids text[] not null default '{}' check (cardinality(blocked_video_ids) <= 200),
  updated_at timestamptz not null default now()
);
create index work_videos_checked_idx on public.work_videos (checked_at nulls first);

-- 1 日（YouTube の上限が戻る太平洋時間の 0 時で区切る）ごとの使用量
create table public.work_video_runs (
  day date primary key,
  search_calls integer not null default 0 check (search_calls >= 0),
  search_limit integer check (search_limit is null or search_limit between 0 and 95),  -- その日の検索回数の上限（関数の設定 WORK_VIDEOS_DAILY_SEARCHES。管理画面に出す）
  units integer not null default 0 check (units >= 0),  -- 使った単位の合計（search 100・videos 1・channels 1）
  works_checked integer not null default 0,
  quota_exceeded boolean not null default false,  -- YouTube が上限超過を返した（その日はもう呼ばない）
  running_until timestamptz,  -- 実行中の印（同時に 2 つ動かさない。異常終了しても 10 分で外れる）
  last_error text check (last_error is null or char_length(last_error) <= 300),
  updated_at timestamptz not null default now()
);

alter table public.work_videos enable row level security;
alter table public.work_video_runs enable row level security;
create policy "work_videos_admin_read" on public.work_videos for select to authenticated using (public.is_admin());
create policy "work_video_runs_admin_read" on public.work_video_runs for select to authenticated using (public.is_admin());
revoke all on public.work_videos, public.work_video_runs from public, anon, authenticated;
grant select on public.work_videos, public.work_video_runs to authenticated;

-- YouTube の上限の区切り（太平洋時間の日付）
create or replace function private.work_video_day()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Los_Angeles')::date $$;
revoke all on function private.work_video_day() from public, anon, authenticated;

-- ── 定期処理（関数 work-videos-refresh がデータベースに直接つないで呼ぶ。API には公開しない） ──────────
-- 実行の開始。ほかの実行が動いている・上限を超えた日は false
create or replace function private.work_videos_begin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  insert into public.work_video_runs (day) values (private.work_video_day()) on conflict (day) do nothing;
  update public.work_video_runs r set running_until = now() + interval '10 minutes', updated_at = now()
  where r.day = private.work_video_day() and not r.quota_exceeded and (r.running_until is null or r.running_until < now())
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;
revoke all on function private.work_videos_begin() from public, anon, authenticated;

-- 検索 1 回分の許可を取る（上限 p_max 回／日）。許可したら回数と単位を足して true。確認と加算を 1 つの文で行うので、同時に呼ばれても超えない
create or replace function private.work_videos_take_search(p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  update public.work_video_runs r set search_calls = r.search_calls + 1, units = r.units + 100, search_limit = least(greatest(p_max, 0), 95), updated_at = now()
  where r.day = private.work_video_day() and not r.quota_exceeded and r.search_calls < least(greatest(p_max, 0), 95)
  returning true into v_ok;
  if v_ok is null then
    -- 上限に達したときも、上限の値は記録する（管理画面の表示用）
    update public.work_video_runs r set search_limit = least(greatest(p_max, 0), 95) where r.day = private.work_video_day();
  end if;
  return coalesce(v_ok, false);
end;
$$;
revoke all on function private.work_videos_take_search(integer) from public, anon, authenticated;

-- videos.list・channels.list の単位を足す・終了の記録
create or replace function private.work_videos_finish(p_units integer, p_works integer, p_quota_exceeded boolean, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.work_video_runs r set
    units = r.units + greatest(coalesce(p_units, 0), 0),
    works_checked = r.works_checked + greatest(coalesce(p_works, 0), 0),
    quota_exceeded = r.quota_exceeded or coalesce(p_quota_exceeded, false),
    last_error = left(p_error, 300),
    running_until = null,
    updated_at = now()
  where r.day = private.work_video_day();
$$;
revoke all on function private.work_videos_finish(integer, integer, boolean, text) from public, anon, authenticated;

-- 検索の結果を保存する。p_ranked は点数の順の配列（[{video_id, title, channel_title, score, flags}]。空なら「見つからない」として確認日時だけ更新）。
-- 管理人が止めた動画は、保存の時点でも除く（検索の途中で止められた場合）
create or replace function private.work_videos_save(p_work text, p_ranked jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_blocked text[];
  v_list jsonb;
  v_first jsonb;
begin
  select w.blocked_video_ids into v_blocked from public.work_videos w where w.work_id = p_work;
  select coalesce(jsonb_agg(e order by o), '[]'::jsonb) into v_list
  from jsonb_array_elements(coalesce(p_ranked, '[]'::jsonb)) with ordinality as t(e, o)
  where (e ->> 'video_id') ~ '^[A-Za-z0-9_-]{11}$' and not ((e ->> 'video_id') = any(coalesce(v_blocked, '{}')));
  v_first := v_list -> 0;
  insert into public.work_videos as w (work_id, video_id, title, channel_title, score, source_flags, backups, checked_at, updated_at)
  values (
    p_work, v_first ->> 'video_id', left(v_first ->> 'title', 300), left(v_first ->> 'channel_title', 200), (v_first ->> 'score')::real,
    coalesce(array(select jsonb_array_elements_text(v_first -> 'flags') intersect select unnest(array['topic', 'licensed', 'official_channel'])), '{}'),
    coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(v_list) with ordinality as t(e, o) where o between 2 and 3), '[]'::jsonb),
    now(), now())
  on conflict (work_id) do update set
    video_id = excluded.video_id, title = excluded.title, channel_title = excluded.channel_title, score = excluded.score,
    source_flags = excluded.source_flags, backups = excluded.backups, checked_at = excluded.checked_at, updated_at = now();
end;
$$;
revoke all on function private.work_videos_save(text, jsonb) from public, anon, authenticated;

-- 固定した動画の題名・チャンネル名を取り直した結果（p_title が null なら、動画が消えた・埋め込めなくなった → 確認日時だけ更新し、公開側で出さない）
create or replace function private.work_videos_save_pinned(p_work text, p_video text, p_title text, p_channel text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.work_videos w set pinned_title = left(p_title, 300), pinned_channel_title = left(p_channel, 200), pinned_checked_at = now(), updated_at = now()
  where w.work_id = p_work and w.admin_pinned_video_id = p_video;
$$;
revoke all on function private.work_videos_save_pinned(text, text, text, text) from public, anon, authenticated;

-- 30 日を過ぎた API のデータを消す（YouTube API サービスの規約）。管理人の設定（固定の ID・止めた動画・止めた作品）は残す
create or replace function private.work_videos_expire()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
  v_m integer;
begin
  update public.work_videos w set video_id = null, title = null, channel_title = null, score = null, source_flags = '{}', backups = '[]'::jsonb, updated_at = now()
  where w.checked_at < now() - interval '30 days' and (w.video_id is not null or w.backups <> '[]'::jsonb);
  get diagnostics v_n = row_count;
  update public.work_videos w set pinned_title = null, pinned_channel_title = null, updated_at = now()
  where w.pinned_checked_at < now() - interval '30 days' and (w.pinned_title is not null or w.pinned_channel_title is not null);
  get diagnostics v_m = row_count;
  return v_n + v_m;
end;
$$;
revoke all on function private.work_videos_expire() from public, anon, authenticated;

-- ── 公開（作品ページ） ────────────────────────────────────
-- 作品ごとに表示する動画。固定した動画 → 自動で選んだ動画 の順。止めた作品・止めた動画・30 日を過ぎた情報は返さない（null）
create or replace function public.work_video(p_work text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when w.admin_blocked then null
    when w.admin_pinned_video_id is not null and not (w.admin_pinned_video_id = any(w.blocked_video_ids)) then
      -- 固定した動画は、取り直しで消えていると分かったとき（確認済みで題名が無い）は出さない。まだ確認していなければ出す（題名は無し）
      case when w.pinned_checked_at is not null and w.pinned_title is null then null
      else jsonb_build_object('video_id', w.admin_pinned_video_id, 'title', w.pinned_title, 'channel_title', w.pinned_channel_title) end
    when w.video_id is not null and w.checked_at >= now() - interval '30 days' and not (w.video_id = any(w.blocked_video_ids)) then
      jsonb_build_object('video_id', w.video_id, 'title', w.title, 'channel_title', w.channel_title)
    else null
  end
  from public.work_videos w
  where w.work_id = p_work;
$$;
revoke all on function public.work_video(text) from public;
grant execute on function public.work_video(text) to anon, authenticated;

-- ── 管理画面（「演奏動画」） ─────────────────────────────────
create or replace function public.admin_work_videos()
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
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'work_id', w.work_id, 'video_id', w.video_id, 'title', w.title, 'channel_title', w.channel_title, 'score', w.score,
      'source_flags', to_jsonb(w.source_flags), 'backups', w.backups, 'checked_at', w.checked_at,
      'pinned_video_id', w.admin_pinned_video_id, 'pinned_title', w.pinned_title, 'pinned_checked_at', w.pinned_checked_at,
      'blocked', w.admin_blocked, 'blocked_video_ids', to_jsonb(w.blocked_video_ids), 'shown', public.work_video(w.work_id)) order by w.work_id)
      from public.work_videos w), '[]'::jsonb),
    'today', (select jsonb_build_object('day', r.day, 'search_calls', r.search_calls, 'search_limit', r.search_limit, 'units', r.units, 'works_checked', r.works_checked,
        'quota_exceeded', r.quota_exceeded, 'last_error', r.last_error, 'updated_at', r.updated_at)
      from public.work_video_runs r where r.day = private.work_video_day())
  );
end;
$$;
revoke all on function public.admin_work_videos() from public, anon;
grant execute on function public.admin_work_videos() to authenticated;

-- 管理人の操作:
--   pin           別の動画（p_video）を固定する。次の定期処理で題名・チャンネル名を取り直す
--   unpin         固定を外す（自動で選んだ動画に戻る）
--   block_current いま表示している動画を止め、次の予備に進める（予備が無ければ、次の定期処理で検索し直す）
--   disable       この作品には動画を出さない／enable もとに戻す
create or replace function public.admin_work_video_set(p_work text, p_action text, p_video text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.work_videos;
  v_next jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_work is null or p_work !~ '^[a-z0-9][a-z0-9-]{1,80}$' then
    raise exception 'invalid_work' using errcode = '22023';
  end if;
  insert into public.work_videos (work_id) values (p_work) on conflict (work_id) do nothing;
  select * into w from public.work_videos x where x.work_id = p_work for update;

  if p_action = 'pin' then
    if p_video is null or p_video !~ '^[A-Za-z0-9_-]{11}$' then
      raise exception 'invalid_video' using errcode = '22023';
    end if;
    update public.work_videos x set admin_pinned_video_id = p_video, pinned_title = null, pinned_channel_title = null, pinned_checked_at = null,
      blocked_video_ids = array_remove(x.blocked_video_ids, p_video), updated_at = now()
    where x.work_id = p_work;
  elsif p_action = 'unpin' then
    update public.work_videos x set admin_pinned_video_id = null, pinned_title = null, pinned_channel_title = null, pinned_checked_at = null, updated_at = now()
    where x.work_id = p_work;
  elsif p_action = 'block_current' then
    if w.admin_pinned_video_id is not null then
      -- 固定した動画を止める: 固定を外し、その動画を止めた一覧に入れる
      update public.work_videos x set blocked_video_ids = array_append(array_remove(x.blocked_video_ids, w.admin_pinned_video_id), w.admin_pinned_video_id),
        admin_pinned_video_id = null, pinned_title = null, pinned_channel_title = null, pinned_checked_at = null, updated_at = now()
      where x.work_id = p_work;
    elsif w.video_id is not null then
      select e into v_next from jsonb_array_elements(w.backups) with ordinality as t(e, o)
      where not ((e ->> 'video_id') = any(w.blocked_video_ids || w.video_id)) order by o limit 1;
      update public.work_videos x set
        blocked_video_ids = array_append(array_remove(x.blocked_video_ids, w.video_id), w.video_id),
        video_id = v_next ->> 'video_id', title = v_next ->> 'title', channel_title = v_next ->> 'channel_title', score = (v_next ->> 'score')::real,
        source_flags = coalesce(array(select jsonb_array_elements_text(v_next -> 'flags') intersect select unnest(array['topic', 'licensed', 'official_channel'])), '{}'),
        backups = coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(w.backups) with ordinality as t(e, o)
          where (e ->> 'video_id') is distinct from (v_next ->> 'video_id') and (e ->> 'video_id') <> w.video_id), '[]'::jsonb),
        -- 予備が尽きたら、次の定期処理で最初に検索し直す
        checked_at = case when v_next is null then null else x.checked_at end,
        updated_at = now()
      where x.work_id = p_work;
    end if;
  elsif p_action = 'disable' then
    update public.work_videos x set admin_blocked = true, updated_at = now() where x.work_id = p_work;
  elsif p_action = 'enable' then
    update public.work_videos x set admin_blocked = false, updated_at = now() where x.work_id = p_work;
  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  return public.work_video(p_work);
end;
$$;
revoke all on function public.admin_work_video_set(text, text, text) from public, anon;
grant execute on function public.admin_work_video_set(text, text, text) to authenticated;
