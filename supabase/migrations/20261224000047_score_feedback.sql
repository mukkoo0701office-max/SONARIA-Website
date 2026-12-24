-- 楽譜の作品ページの「役に立った」と、コメント欄（2026-12-24 運営者の指示。docs/decisions/0033）
-- 方針:
--   - 「役に立った」は作品ごとに 1 人（1 つのブラウザ）1 回。もう一度押すと取り消せる
--   - 誰が押したかは持たない。ブラウザが作品ごとに別々に作った乱数を、作品 ID と合わせてハッシュにした値だけを保存する
--     （作品ごとに値が違うので、同じ人がどの作品に押したかをつなげられない）
--   - コメントは、管理人が「載せる」を押したものだけを出す（review）。すぐ載せる（instant）・受け付けない（closed）へは管理画面で切り替える
--   - コメントに保存するのは、名前（任意）・本文・書いたページの言語・日時だけ。メールアドレス・IP アドレスは保存しない
--   - 送信元ごとの回数の制限だけ、今までと同じ IP のソルト付きハッシュ（1 日で消す）で数える
--   - 表はどれも公開しない。読むのは下の関数だけ、書くのは Edge Function（score-feedback）と管理人だけ
-- いまあるデータが消える・変わる変更は無い（表と関数を足す。通知の表の「対象」に 1 種類足す）。
-- 消す文が出てくるのは関数の定義の中だけで、反映の時には動かない:
--   役に立ったの取り消し（本人が押し直した 1 行）／管理人がコメントを消す操作（1 行）／1 日を過ぎた回数の記録（accept_submission と同じ）

-- ── 表 ───────────────────────────────────────────────
create table public.score_helpful (
  work_id text not null check (work_id ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  primary key (work_id, token_hash)
);

create table public.score_comments (
  id uuid primary key default gen_random_uuid(),
  work_id text not null check (work_id ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  display_name text check (display_name is null or char_length(display_name) between 1 and 30),
  body text not null check (char_length(body) between 1 and 500),
  locale text not null check (locale in ('ja', 'en', 'de', 'fr', 'es', 'it')),
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index score_comments_public_idx on public.score_comments (work_id, created_at desc, id desc) where status = 'published';
create index score_comments_status_idx on public.score_comments (status, created_at desc);

alter table public.score_helpful enable row level security;
alter table public.score_comments enable row level security;
revoke all on public.score_helpful, public.score_comments from public, anon, authenticated;

-- コメントの受け方（review 見てから載せる／instant すぐ載せる／closed 受け付けない）
insert into private.settings (key, value) values ('score_comment_mode', 'review') on conflict (key) do nothing;

create or replace function private.score_comment_mode()
returns text
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select st.value from private.settings st where st.key = 'score_comment_mode' and st.value in ('review', 'instant', 'closed')), 'closed') $$;
revoke all on function private.score_comment_mode() from public, anon, authenticated;

-- ── 公開（作品ページ） ────────────────────────────────────
-- ページを開いたときに 1 回だけ読む。数と、コメントの受け方だけを返す
create or replace function public.score_feedback(p_work text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'helpful', (select count(*) from public.score_helpful h where h.work_id = p_work),
    'comments', (select count(*) from public.score_comments c where c.work_id = p_work and c.status = 'published'),
    'mode', private.score_comment_mode()
  );
$$;
revoke all on function public.score_feedback(text) from public;
grant execute on function public.score_feedback(text) to anon, authenticated;

-- 載せたコメントを新しい順に 20 件ずつ。続きは、最後に受け取った 1 件の ID を渡す
create or replace function public.score_comments_list(p_work text, p_after uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.display_name, 'body', x.body, 'locale', x.locale, 'created_at', x.created_at)
                            order by x.created_at desc, x.id desc), '[]'::jsonb)
  from (
    select c.id, c.display_name, c.body, c.locale, c.created_at
      from public.score_comments c
     where c.work_id = p_work and c.status = 'published'
       and (p_after is null or (c.created_at, c.id) < (select a.created_at, a.id from public.score_comments a where a.id = p_after))
     order by c.created_at desc, c.id desc
     limit 20
  ) x;
$$;
revoke all on function public.score_comments_list(text, uuid) from public;
grant execute on function public.score_comments_list(text, uuid) to anon, authenticated;

-- ── 書き込み（Edge Function score-feedback がデータベースに直接つないで呼ぶ。API には公開しない） ──────────
-- 24 時間の合計で数える回数の制限（1 時間ごとの private.rate_ok_ns と同じ表・同じソルト）
create or replace function private.rate_ok_day(p_ip text, p_ns text, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_hits integer;
begin
  perform private.rate_ok_ns(p_ip, p_ns, p_max);
  select encode(sha256(convert_to(coalesce(p_ip, '') || coalesce(p_ns, '') || st.value, 'UTF8')), 'hex') into v_hash
    from private.settings st where st.key = 'rate_limit_salt';
  select coalesce(sum(rl.hits), 0) into v_hits from private.rate_limits rl where rl.ip_hash = v_hash and rl.bucket > now() - interval '1 day';
  return v_hits <= p_max;
end;
$$;
revoke all on function private.rate_ok_day(text, text, integer) from public, anon, authenticated;

-- 「役に立った」を付ける・取り消す。戻り値 { result: ok | rate_limited, helpful: いまの数 }
-- 同じ送信元から 1 作品に付けられるのは 24 時間に p_max_work 回まで（学校など、同じ回線の複数人は通す）。
-- 送信元は書き換えられることがあるので、サイト全体で 1 時間に付けられる数（p_max_all）も決めておく。取り消しは数えない
create or replace function private.score_helpful_set(p_work text, p_hash text, p_on boolean, p_ip text, p_max_hour integer, p_max_work integer, p_max_all integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result text := 'ok';
begin
  -- 1 日を過ぎた回数の記録（IP のハッシュ）を消す
  delete from private.rate_limits where bucket < now() - interval '1 day';
  if not private.rate_ok_ns(p_ip, 'score_helpful', p_max_hour) then
    v_result := 'rate_limited';
  elsif p_on then
    if not exists (select 1 from public.score_helpful h where h.work_id = p_work and h.token_hash = p_hash) then
      if private.rate_ok_day(p_ip, 'score_helpful:' || p_work, p_max_work) and private.rate_ok_ns('', 'score_helpful_all', p_max_all) then
        insert into public.score_helpful (work_id, token_hash) values (p_work, p_hash) on conflict do nothing;
      else
        v_result := 'rate_limited';
      end if;
    end if;
  else
    delete from public.score_helpful h where h.work_id = p_work and h.token_hash = p_hash;
  end if;
  return jsonb_build_object('result', v_result, 'helpful', (select count(*) from public.score_helpful h where h.work_id = p_work));
end;
$$;
revoke all on function private.score_helpful_set(text, text, boolean, text, integer, integer, integer) from public, anon, authenticated;

-- コメントを受け取る。中身の検査は Edge Function（_shared/scoreFeedback.ts）が先に行う
-- 戻り値: pending（確認待ち）／published（載せた）／closed（受け付けていない）／rate_limited
create or replace function private.score_comment_add(p_work text, p_name text, p_body text, p_locale text, p_ip text, p_max_hour integer, p_max_all integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mode text := private.score_comment_mode();
  v_status text;
  v_id uuid;
begin
  if v_mode = 'closed' then
    return 'closed';
  end if;
  -- 1 日を過ぎた回数の記録（IP のハッシュ）を消す
  delete from private.rate_limits where bucket < now() - interval '1 day';
  -- 送信元ごとの上限と、サイト全体の上限（たくさんの送信元からの荒らしで表があふれないように）
  if not private.rate_ok_ns(p_ip, 'score_comment', p_max_hour) or not private.rate_ok_ns('', 'score_comment_all', p_max_all) then
    return 'rate_limited';
  end if;
  v_status := case when v_mode = 'instant' then 'published' else 'pending' end;
  -- 同じ作品に同じ文が 1 日以内に届いていれば、増やさない（二度押し・貼り付けの連投）
  perform pg_advisory_xact_lock(hashtext('score_comment:' || p_work));
  if exists (select 1 from public.score_comments c where c.work_id = p_work and c.body = p_body and c.created_at > now() - interval '1 day') then
    return v_status;
  end if;
  insert into public.score_comments (work_id, display_name, body, locale, status) values (p_work, p_name, p_body, p_locale, v_status) returning id into v_id;
  -- 管理人への知らせは 1 日（日本時間）に 1 通まで。残りは管理画面のホームの「やること」で見る
  perform private.enqueue_admin_notify('score_comment:' || (now() at time zone 'Asia/Tokyo')::date,
    case when v_status = 'pending' then 'score_comment_waiting' else 'score_comment_new' end, 'score_comment', v_id, null, '/admin/reactions/', false);
  return v_status;
end;
$$;
revoke all on function private.score_comment_add(text, text, text, text, text, integer, integer) from public, anon, authenticated;

-- ── 管理画面（「楽譜の反応」） ─────────────────────────────────
-- 作品ごとの「役に立った」の数（合計・直近 30 日）と、コメント（確認待ちが先、次に新しい順。500 件まで）
create or replace function public.admin_score_feedback()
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
  return jsonb_build_object(
    'mode', private.score_comment_mode(),
    'helpful', coalesce((
      select jsonb_agg(jsonb_build_object('work_id', x.work_id, 'total', x.total, 'recent', x.recent) order by x.total desc, x.recent desc, x.work_id)
        from (select h.work_id, count(*) as total, count(*) filter (where h.created_at > now() - interval '30 days') as recent
                from public.score_helpful h group by h.work_id) x), '[]'::jsonb),
    'counts', (select jsonb_build_object('pending', count(*) filter (where c.status = 'pending'), 'published', count(*) filter (where c.status = 'published'),
                                         'hidden', count(*) filter (where c.status = 'hidden')) from public.score_comments c),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object('id', y.id, 'work_id', y.work_id, 'name', y.display_name, 'body', y.body, 'locale', y.locale,
                                          'status', y.status, 'created_at', y.created_at) order by (y.status = 'pending') desc, y.created_at desc)
        from (select * from public.score_comments c order by (c.status = 'pending') desc, c.created_at desc limit 500) y), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_score_feedback() from public, anon;
grant execute on function public.admin_score_feedback() to authenticated;

-- 管理人の操作: publish 載せる／hide 隠す／delete 完全に消す（個人情報が書かれていたときなど。元に戻せない）
create or replace function public.admin_score_comment_set(p_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_action = 'publish' then
    update public.score_comments c set status = 'published', reviewed_at = now() where c.id = p_id;
  elsif p_action = 'hide' then
    update public.score_comments c set status = 'hidden', reviewed_at = now() where c.id = p_id;
  elsif p_action = 'delete' then
    delete from public.score_comments c where c.id = p_id;
  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.admin_score_comment_set(uuid, text) from public, anon;
grant execute on function public.admin_score_comment_set(uuid, text) to authenticated;

create or replace function public.admin_score_comment_mode(p_mode text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('review', 'instant', 'closed') then
    raise exception 'invalid_mode' using errcode = '22023';
  end if;
  insert into private.settings (key, value) values ('score_comment_mode', p_mode)
    on conflict (key) do update set value = excluded.value;
end;
$$;
revoke all on function public.admin_score_comment_mode(text) from public, anon;
grant execute on function public.admin_score_comment_mode(text) to authenticated;

-- ── 管理人への知らせと「やること」 ─────────────────────────────
-- 通知の対象に score_comment を足す（条件を広げるだけ。いまある行はそのまま通る）
alter table private.admin_notify_outbox drop constraint admin_notify_outbox_entity_check;
alter table private.admin_notify_outbox add constraint admin_notify_outbox_entity_check
  check (entity in ('submission', 'lesson_request', 'student', 'payment', 'score_comment'));

insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('score_comment_waiting', 'normal', '楽譜のページにコメントが届きました（確認待ち）',
    array['リンクを開き、コメントを読む', '載せるものは「載せる」、載せないものは「隠す」を押す'],
    'Score comments waiting for review', 'Read them, then publish or hide each one'),
  ('score_comment_new', 'normal', '楽譜のページに新しいコメントが付きました',
    array['リンクを開き、コメントを読む', '問題のあるものだけ「隠す」を押す'],
    'New score comment', 'Read it and hide it if there is a problem')
on conflict (code) do update set urgency = excluded.urgency, title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- ほかの「やること」の定義は書き直さず、今の関数を private に移して包む（20261214000037 と同じやり方）
alter function public.admin_next_actions() set schema private;
alter function private.admin_next_actions() rename to admin_next_actions_before_comments;
revoke all on function private.admin_next_actions_before_comments() from public, anon, authenticated;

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
    select jsonb_agg(y.j order by (y.j ->> 'urgent')::boolean desc, (y.j ->> 'since')::timestamptz asc)
    from (
      select e.j from jsonb_array_elements(coalesce(private.admin_next_actions_before_comments(), '[]'::jsonb)) as e(j)
      union all
      -- 確認待ちのコメントは、何件あっても 1 行にまとめる（いちばん古い日時を出す）
      select jsonb_build_object('code', r.code, 'urgent', false, 'title_ja', r.title_ja, 'steps_ja', to_jsonb(r.steps_ja), 'title_en', r.title_en, 'action_en', r.action_en,
                                'name', null, 'ref', w.n::text, 'path', '/admin/reactions/', 'since', w.since, 'is_test', false)
        from (select count(*) as n, min(c.created_at) as since from public.score_comments c where c.status = 'pending') w
        join private.next_action_rules r on r.code = 'score_comment_waiting'
       where w.n > 0
    ) y
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
