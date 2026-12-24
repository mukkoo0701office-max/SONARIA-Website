-- 楽譜の「役に立った」とコメント（20261224000047_score_feedback.sql）のデータベースの検査。
-- 架空の作品 ID と文だけで確かめ、最後に ROLLBACK するのでデータは残らない。
-- 実行: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/score_feedback.test.sql
begin;

create or replace function pg_temp.ok(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'NG: %', p_name; end if;
  raise notice 'OK: %', p_name;
end $$;
create or replace function pg_temp.fails(p_name text, p_sql text, p_reason text) returns void language plpgsql as $$
declare v text;
begin
  begin
    execute p_sql;
  exception when others then v := sqlerrm; end;
  if v is null or position(p_reason in v) = 0 then raise exception 'NG: %（%）', p_name, coalesce(v, '断られなかった'); end if;
  raise notice 'OK: %', p_name;
end $$;
create or replace function pg_temp.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create or replace function pg_temp.press(p_work text, p_who text, p_on boolean, p_ip text default '203.0.113.1', p_hour int default 60, p_day int default 10, p_all int default 1000) returns jsonb language sql as $$
  select private.score_helpful_set(p_work, pg_temp.h(p_who), p_on, p_ip, p_hour, p_day, p_all) $$;
create or replace function pg_temp.say(p_work text, p_body text, p_ip text default '203.0.113.1', p_hour int default 100, p_all int default 1000) returns text language sql as $$
  select private.score_comment_add(p_work, null, p_body, 'ja', p_ip, p_hour, p_all) $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b1', 'feedback-admin@example.com'), ('00000000-0000-4000-8000-0000000000b2', 'feedback-someone@example.com');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000b1');

-- ── 役に立った ──
select pg_temp.ok('最初は 0', public.score_feedback('test-work-a') = '{"helpful": 0, "comments": 0, "mode": "review"}'::jsonb);
select pg_temp.ok('押すと 1', pg_temp.press('test-work-a', 'p1', true) = '{"result": "ok", "helpful": 1}'::jsonb);
select pg_temp.ok('同じ人がもう一度送っても増えない', (pg_temp.press('test-work-a', 'p1', true) ->> 'helpful')::int = 1);
select pg_temp.ok('別の人は足される', (pg_temp.press('test-work-a', 'p2', true) ->> 'helpful')::int = 2);
select pg_temp.ok('取り消すと減る', (pg_temp.press('test-work-a', 'p1', false) ->> 'helpful')::int = 1);
select pg_temp.ok('押していない人の取り消しは何も変えない', (pg_temp.press('test-work-a', 'p9', false) ->> 'helpful')::int = 1);
select pg_temp.ok('ほかの作品の数は変わらない', (public.score_feedback('test-work-b') ->> 'helpful')::int = 0);
do $$ declare i int; r jsonb; begin
  for i in 1..3 loop r := pg_temp.press('test-work-c', 'x' || i, true, '203.0.113.9', 60, 3); end loop;
  perform pg_temp.ok('同じ送信元からは 1 日の上限まで', (r ->> 'helpful')::int = 3 and r ->> 'result' = 'ok');
  r := pg_temp.press('test-work-c', 'x4', true, '203.0.113.9', 60, 3);
  perform pg_temp.ok('上限を超えると増えない', r = '{"result": "rate_limited", "helpful": 3}'::jsonb);
  r := pg_temp.press('test-work-c', 'x1', false, '203.0.113.9', 60, 3);
  perform pg_temp.ok('上限の後でも取り消しはできる', r = '{"result": "ok", "helpful": 2}'::jsonb);
  r := pg_temp.press('test-work-c', 'y1', true, '203.0.113.10', 60, 3);
  perform pg_temp.ok('別の送信元は付けられる', (r ->> 'helpful')::int = 3);
end $$;
select pg_temp.ok('サイト全体の上限（送信元を変えても増えない）', pg_temp.press('test-work-d', 'z0', true, '203.0.113.12', 60, 10, 1) = '{"result": "rate_limited", "helpful": 0}'::jsonb);
select pg_temp.ok('1 時間の回数の上限', (select pg_temp.press('test-work-d', 'z1', true, '203.0.113.11', 0) ->> 'result') = 'rate_limited');

-- ── コメント（見てから載せる） ──
select pg_temp.ok('届いたコメントは確認待ち', pg_temp.say('test-work-a', '一つ目') = 'pending');
select pg_temp.ok('載せるまで、数にも一覧にも出ない', (public.score_feedback('test-work-a') ->> 'comments')::int = 0 and public.score_comments_list('test-work-a') = '[]'::jsonb);
select pg_temp.ok('同じ文の連投は増えない', pg_temp.say('test-work-a', '一つ目') = 'pending' and (select count(*) from public.score_comments where work_id = 'test-work-a') = 1);
select pg_temp.ok('送信元ごとの上限', pg_temp.say('test-work-a', 'あふれ', '203.0.113.20', 0) = 'rate_limited');
select pg_temp.ok('サイト全体の上限', pg_temp.say('test-work-a', 'あふれ', '203.0.113.21', 100, 1) = 'rate_limited');
select pg_temp.ok('二つ目も受け取る', pg_temp.say('test-work-b', '二つ目') = 'pending');
select pg_temp.ok('管理人への知らせは 1 日 1 通', (select count(*) from private.admin_notify_outbox where entity = 'score_comment') = 1);
select pg_temp.ok('知らせの文は確認待ち', (select code from private.admin_notify_outbox where entity = 'score_comment') = 'score_comment_waiting');

-- ── 管理人でない人 ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b2', true);
select pg_temp.fails('管理人でなければ一覧を読めない', 'select public.admin_score_feedback()', 'not_admin');
select pg_temp.fails('管理人でなければ載せられない', 'select public.admin_score_comment_set(gen_random_uuid(), ''publish'')', 'not_admin');
select pg_temp.fails('管理人でなければ受け方を変えられない', 'select public.admin_score_comment_mode(''instant'')', 'not_admin');
set local role anon;
select pg_temp.fails('一般の人は表を直接読めない（役に立った）', 'select * from public.score_helpful', 'permission denied');
select pg_temp.fails('一般の人は表を直接読めない（コメント）', 'select * from public.score_comments', 'permission denied');
select pg_temp.fails('一般の人は書き込みの関数を直接呼べない', 'select private.score_comment_add(''test-work-a'', null, ''x'', ''ja'', '''', 1, 1)', 'permission denied');
select pg_temp.ok('一般の人は数を読める', (public.score_feedback('test-work-a') ->> 'helpful')::int = 1);
set local role authenticated;
select pg_temp.fails('ログインしただけの人も表を読めない', 'select * from public.score_comments', 'permission denied');
reset role;

-- ── 管理人 ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
select pg_temp.ok('やることは 1 行にまとまる', (
  select count(*) = 1 and min(x ->> 'ref') = '2' and min(x ->> 'path') = '/admin/reactions/' from jsonb_array_elements(public.admin_next_actions()) x where x ->> 'code' = 'score_comment_waiting'));
select pg_temp.ok('管理画面の数', (select r -> 'counts' = '{"pending": 2, "published": 0, "hidden": 0}'::jsonb and r ->> 'mode' = 'review'
  and (select x ->> 'total' from jsonb_array_elements(r -> 'helpful') x where x ->> 'work_id' = 'test-work-c') = '3' from public.admin_score_feedback() r));
select public.admin_score_comment_set((select id from public.score_comments where body = '一つ目'), 'publish');
select pg_temp.ok('載せると出る', (public.score_feedback('test-work-a') ->> 'comments')::int = 1 and public.score_comments_list('test-work-a') -> 0 ->> 'body' = '一つ目');
select pg_temp.ok('一覧に余計な項目を出さない', (select array_agg(k order by k) from jsonb_object_keys(public.score_comments_list('test-work-a') -> 0) k) = array['body', 'created_at', 'id', 'locale', 'name']);
select public.admin_score_comment_set((select id from public.score_comments where body = '一つ目'), 'hide');
select pg_temp.ok('隠すと消える', (public.score_feedback('test-work-a') ->> 'comments')::int = 0);
select public.admin_score_comment_set((select id from public.score_comments where body = '一つ目'), 'delete');
select pg_temp.ok('消すと行が無くなる', not exists (select 1 from public.score_comments where body = '一つ目'));
select pg_temp.fails('無いコメントは操作できない', 'select public.admin_score_comment_set(gen_random_uuid(), ''publish'')', 'not_found');
select pg_temp.fails('知らない操作は断る', 'select public.admin_score_comment_set(gen_random_uuid(), ''x'')', 'invalid_action');
select pg_temp.fails('知らない受け方は断る', 'select public.admin_score_comment_mode(null)', 'invalid_mode');

select public.admin_score_comment_mode('instant');
select pg_temp.ok('すぐ載せる', pg_temp.say('test-work-a', 'すぐ') = 'published');
select pg_temp.ok('すぐページに出る', (public.score_feedback('test-work-a') ->> 'comments')::int = 1);
select public.admin_score_comment_mode('closed');
select pg_temp.ok('受け付けない', pg_temp.say('test-work-a', '止め') = 'closed' and public.score_feedback('test-work-a') ->> 'mode' = 'closed');
select pg_temp.ok('受け付けない間も、載せたコメントは読める', jsonb_array_length(public.score_comments_list('test-work-a')) = 1);

-- 続きの読み込み（同じ日時の行があっても、抜け・重なりが無い）
insert into public.score_comments (work_id, body, locale, status, created_at)
  select 'test-work-e', 'n' || g, 'ja', 'published', now() - (g / 3) * interval '1 minute' from generate_series(1, 45) g;
do $$ declare v_after uuid; v_page jsonb; v_seen text[] := '{}'; v_sizes int[] := '{}'; begin
  loop
    v_page := public.score_comments_list('test-work-e', v_after);
    exit when jsonb_array_length(v_page) = 0;
    v_seen := v_seen || array(select x ->> 'id' from jsonb_array_elements(v_page) x);
    v_sizes := v_sizes || jsonb_array_length(v_page);
    v_after := (v_page -> -1 ->> 'id')::uuid;
  end loop;
  perform pg_temp.ok('20 件ずつ、45 件を 1 回ずつ', v_sizes = array[20, 20, 5] and (select count(distinct x) from unnest(v_seen) x) = 45);
end $$;

rollback;
