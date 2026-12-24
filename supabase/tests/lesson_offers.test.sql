-- 管理人からの日程変更の提案（20261224000046_lesson_offers.sql）のデータベースの検査。
-- 架空の生徒だけで確かめ、最後に ROLLBACK するのでデータは残らない。
-- 実行: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/lesson_offers.test.sql
begin;

create or replace function pg_temp.ok(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'NG: %', p_name; end if;
  raise notice 'OK: %', p_name;
end $$;
-- 失敗するはずの操作: 決まった理由で断られること
create or replace function pg_temp.fails(p_name text, p_sql text, p_reason text) returns void language plpgsql as $$
declare v text;
begin
  begin
    execute p_sql;
  exception when others then v := sqlerrm; end;
  if v is null or position(p_reason in v) = 0 then raise exception 'NG: %（%）', p_name, coalesce(v, '断られなかった'); end if;
  raise notice 'OK: %', p_name;
end $$;
create or replace function pg_temp.day(n integer) returns date language sql as $$ select (now() at time zone 'Asia/Tokyo')::date + n $$;
create or replace function pg_temp.at(n integer, t time) returns timestamptz language sql as $$ select (pg_temp.day(n) + t) at time zone 'Asia/Tokyo' $$;
create or replace function pg_temp.opts(variadic p text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('day', pg_temp.day(split_part(x, ' ', 1)::int), 'start', split_part(x, ' ', 2)) order by i) from unnest(p) with ordinality as u(x, i) $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a1', 'offer-admin@example.com'), ('00000000-0000-4000-8000-0000000000a2', 'offer-someone@example.com');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000a1');

-- 架空の生徒 2 人と、確定したレッスン。1 人目は初回（1,000 円）・出張
create temp table ids (k text primary key, sid uuid, rid uuid, bid uuid, tok uuid);
do $$
declare r record; v_s uuid; v_r uuid; v_b uuid; v_t uuid; v_c uuid;
begin
  for r in select * from (values ('a', 'テスト 一郎', 10, '15:00'::time), ('b', 'テスト 二郎', 12, '15:00'::time)) as x(k, n, d, t) loop
    insert into public.students (status, full_name, name_key, email, phone, phone_digits, instrument, idempotency_key, student_type)
      values ('active', r.n, replace(r.n, ' ', ''), r.k || '@example.com', '090-0000-0000', '09000000000', 'violin', gen_random_uuid(), 'new') returning id into v_s;
    insert into public.lesson_contracts (student_id, version, plan_type, unit_price, lesson_minutes, start_date) values (v_s, 1, 'single', 6000, 60, pg_temp.day(0)) returning id into v_c;
    insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, idempotency_key) values ('LR-OFFER-' || r.k, v_s, 'confirmed', r.n, '0000', gen_random_uuid()) returning id into v_r;
    insert into public.lesson_bookings (request_id, student_id, contract_id, starts_at, ends_at, booked_amount, first_lesson, place_kind, place_text)
      values (v_r, v_s, v_c, pg_temp.at(r.d, r.t), pg_temp.at(r.d, r.t) + interval '60 minutes', 1000, true, 'other', 'テスト会館') returning id, manage_token into v_b, v_t;
    insert into public.calendar_events (request_id, booking_id, kind, uid, summary, starts_at, ends_at) values (v_r, v_b, 'confirmed', 'offer-test-' || r.k, '【確定】' || r.n, pg_temp.at(r.d, r.t), pg_temp.at(r.d, r.t) + interval '60 minutes');
    insert into ids values (r.k, v_s, v_r, v_b, v_t);
  end loop;
end $$;
create or replace function pg_temp.offer(p_k text, p_opts jsonb, p_msg text default '', p_key uuid default gen_random_uuid(), p_user uuid default '00000000-0000-4000-8000-0000000000a1') returns jsonb language sql as $$
  select private.lesson_offer_create((select rid from ids where k = p_k), p_user, p_key, p_opts, p_msg, 60) $$;
create or replace function pg_temp.get(p_k text) returns jsonb language sql as $$ select private.lesson_manage_get((select tok from ids where k = p_k)) $$;
create or replace function pg_temp.accept(p_k text, p_rank int, p_offer uuid default null) returns jsonb language sql as $$
  select private.lesson_offer_accept((select tok from ids where k = p_k), (select p.id from public.lesson_offer_options p join public.lesson_offers o on o.id = p.offer_id
    where o.booking_id = (select bid from ids where k = p_k) and p.rank = p_rank and (p_offer is null or o.id = p_offer) order by o.created_at desc limit 1)) $$;
create or replace function pg_temp.st(p_k text) returns text language sql as $$ select string_agg(status, ',' order by created_at) from public.lesson_offers where booking_id = (select bid from ids where k = p_k) $$;

-- ── 断るもの ──
select pg_temp.fails('管理人でなければ提案できない', $q$ select pg_temp.offer('a', pg_temp.opts('11 15:00'), '', gen_random_uuid(), '00000000-0000-4000-8000-0000000000a2') $q$, 'not_admin');
select pg_temp.fails('候補が無い', $q$ select pg_temp.offer('a', '[]'::jsonb) $q$, 'offer_invalid');
select pg_temp.fails('候補が 6 件', $q$ select pg_temp.offer('a', pg_temp.opts('11 10:00', '11 11:00', '11 12:00', '11 13:00', '11 14:00', '11 15:00')) $q$, 'offer_invalid');
select pg_temp.fails('今と同じ日時', $q$ select pg_temp.offer('a', pg_temp.opts('10 15:00')) $q$, 'offer_same_time');
select pg_temp.fails('過ぎた日時', $q$ select pg_temp.offer('a', pg_temp.opts('-1 15:00')) $q$, 'offer_past');
select pg_temp.fails('60 日より先', $q$ select pg_temp.offer('a', pg_temp.opts('61 15:00')) $q$, 'offer_past');
select pg_temp.fails('ほかの確定レッスンと重なる', $q$ select pg_temp.offer('a', pg_temp.opts('12 15:30')) $q$, 'overlap');
select pg_temp.fails('同じ候補を 2 回', $q$ select pg_temp.offer('a', pg_temp.opts('11 15:00', '11 15:00')) $q$, 'duplicate key');
select pg_temp.ok('断ったものは何も残らない', (select count(*) = 0 from public.lesson_offers));

-- ── 提案を出す: 順番・同じ日の別の時間・元の予約はそのまま ──
select pg_temp.offer('a', pg_temp.opts('13 11:00', '10 17:00', '13 16:00'), 'ホールの都合です', '00000000-0000-4000-8000-0000000000f1');
select pg_temp.ok('同じ操作の送り直しで増えない', (pg_temp.offer('a', pg_temp.opts('13 11:00', '10 17:00', '13 16:00'), '', '00000000-0000-4000-8000-0000000000f1') ->> 'already')::boolean and (select count(*) = 1 from public.lesson_offers));
select pg_temp.fails('同じ操作で候補が違えば断る（メールとページの候補が食い違わない）', $q$ select pg_temp.offer('a', pg_temp.opts('13 11:00'), '', '00000000-0000-4000-8000-0000000000f1') $q$, 'offer_stale');
select pg_temp.fails('画面が見ていた日時と今の予約が違えば断る', $q$ select private.lesson_offer_create((select rid from ids where k = 'a'), '00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), pg_temp.opts('11 15:00'), '', 60, pg_temp.at(9, '15:00')) $q$, 'offer_stale');
select pg_temp.ok('元の予約は残る', (select status = 'booked' and starts_at = pg_temp.at(10, '15:00') from public.lesson_bookings where id = (select bid from ids where k = 'a')));
select pg_temp.ok('候補は出した順（第1候補が 13 日目の 11:00）', (select jsonb_agg((x ->> 'starts_at')::timestamptz order by (x ->> 'rank')::int) = jsonb_build_array(pg_temp.at(13, '11:00'), pg_temp.at(10, '17:00'), pg_temp.at(13, '16:00')) from jsonb_array_elements(pg_temp.get('a') #> '{offer,options}') x));
select pg_temp.ok('ひとことと料金なしの印', pg_temp.get('a') #>> '{offer,message}' = 'ホールの都合です' and (pg_temp.get('a') ->> 'cancel_free')::boolean);
select pg_temp.ok('カレンダーに【提案中】が 3 件', (select count(*) = 3 from public.calendar_events where kind = 'offer' and desired = 'present' and summary like '【提案中】テスト 一郎%'));
select pg_temp.ok('ほかの生徒の予約には出ない', pg_temp.get('b') -> 'offer' = 'null'::jsonb and not (pg_temp.get('b') ->> 'cancel_free')::boolean);
select pg_temp.ok('ほかの生徒のリンクでは選べない', (select private.lesson_offer_accept((select tok from ids where k = 'b'), (select id from public.lesson_offer_options where rank = 1)) ->> 'result' = 'offer_closed'));
select pg_temp.ok('知らない合言葉', private.lesson_offer_accept(gen_random_uuid(), gen_random_uuid()) ->> 'result' = 'not_found');

-- ── 候補の枠にほかの予約が入った → 選べない ──
update public.lesson_bookings set starts_at = pg_temp.at(13, '11:30'), ends_at = pg_temp.at(13, '12:30') where id = (select bid from ids where k = 'b');
select pg_temp.ok('埋まった候補は taken', pg_temp.get('a') #>> '{offer,options,0,state}' = 'taken' and pg_temp.get('a') #>> '{offer,options,1,state}' = 'open');
select pg_temp.ok('埋まった候補は選べない・提案は残る', pg_temp.accept('a', 1) ->> 'result' = 'slot_taken' and pg_temp.st('a') = 'open');

-- ── 選ぶ → その場で決まる。料金・場所・初回・契約・合言葉は同じ ──
create temp table before_b as select * from public.lesson_bookings where id = (select bid from ids where k = 'a');
select pg_temp.ok('第2候補を選ぶ', (select r ->> 'result' = 'accepted' and not (r ->> 'already')::boolean and (r ->> 'old_starts_at')::timestamptz = pg_temp.at(10, '15:00') from pg_temp.accept('a', 2) r));
select pg_temp.ok('日時だけが変わる', (select b.starts_at = pg_temp.at(10, '17:00') and b.ends_at = pg_temp.at(10, '18:00') and (b.booked_amount, b.first_lesson, b.place_kind, b.place_text, b.contract_id, b.manage_token, b.status, b.request_id) = (o.booked_amount, o.first_lesson, o.place_kind, o.place_text, o.contract_id, o.manage_token, o.status, o.request_id) from public.lesson_bookings b join before_b o on o.id = b.id));
select pg_temp.ok('提案は accepted・【提案中】は消える・【確定】が動く', pg_temp.st('a') = 'accepted' and (select count(*) = 0 from public.calendar_events where kind = 'offer' and desired = 'present') and (select starts_at = pg_temp.at(10, '17:00') and sync_status = 'pending' from public.calendar_events where uid = 'offer-test-a'));
select pg_temp.ok('押し直しても 1 回', (pg_temp.accept('a', 2) ->> 'already')::boolean and (select count(*) = 1 from public.lesson_activities where kind = 'moved' and request_id = (select rid from ids where k = 'a')));
select pg_temp.ok('決まったあと、別の候補は選べない', pg_temp.accept('a', 3) ->> 'result' = 'offer_closed');
select pg_temp.ok('管理人への通知は 1 通。合言葉を載せない', (select count(*) = 1 and bool_and(position((select tok::text from ids where k = 'a') in path || coalesce(ref, '')) = 0) from private.admin_notify_outbox where code = 'lesson_offer_accepted'));
select pg_temp.ok('決まったあとの当日の取り消しは今までどおり（料金なしの印は消える）', not (pg_temp.get('a') ->> 'cancel_free')::boolean);

-- ── 差し替え・取り下げ・ほかの操作で閉じる ──
select pg_temp.offer('a', pg_temp.opts('14 11:00'));
select pg_temp.offer('a', pg_temp.opts('15 11:00'));
select pg_temp.ok('新しい提案に差し替わる', pg_temp.st('a') = 'accepted,superseded,open' and jsonb_array_length(pg_temp.get('a') #> '{offer,options}') = 1);
select pg_temp.ok('古い提案の候補は選べない', private.lesson_offer_accept((select tok from ids where k = 'a'), (select p.id from public.lesson_offer_options p where p.starts_at = pg_temp.at(14, '11:00'))) ->> 'result' = 'offer_closed');
select private.lesson_offer_withdraw((select rid from ids where k = 'a'), '00000000-0000-4000-8000-0000000000a1');
select pg_temp.ok('取り下げ: 予約はそのまま・取り下げた印', pg_temp.st('a') like '%withdrawn' and (pg_temp.get('a') ->> 'offer_withdrawn')::boolean and pg_temp.get('a') ->> 'state' = 'booked' and not (pg_temp.get('a') ->> 'cancel_free')::boolean);
select pg_temp.fails('終わった提案の送り直しは断る', $q$ select pg_temp.offer('a', pg_temp.opts('13 11:00', '10 17:00', '13 16:00'), '', '00000000-0000-4000-8000-0000000000f1') $q$, 'offer_stale');
select pg_temp.fails('返事待ちが無ければ取り下げられない', $q$ select private.lesson_offer_withdraw((select rid from ids where k = 'a'), '00000000-0000-4000-8000-0000000000a1') $q$, 'offer_closed');
select pg_temp.offer('a', pg_temp.opts('15 11:00'));
select private.lesson_move((select rid from ids where k = 'a'), '00000000-0000-4000-8000-0000000000a1', pg_temp.day(16), '10:00');
select pg_temp.ok('管理人が日時を変えたら閉じる', pg_temp.st('a') like '%closed' and (select count(*) = 0 from public.calendar_events where kind = 'offer' and desired = 'present'));

-- ── どれも合わない → 希望日の出し直し ──
select pg_temp.offer('a', pg_temp.opts('17 11:00'));
select pg_temp.ok('希望日を出し直すと declined・元の予約は残る', private.lesson_manage_change((select tok from ids where k = 'a'), gen_random_uuid(), jsonb_build_array(jsonb_build_object('day', pg_temp.day(20), 'from', '10:00', 'to', '20:00')), 60) ->> 'result' = 'accepted' and pg_temp.st('a') like '%declined' and pg_temp.get('a') ->> 'state' = 'booked' and (pg_temp.get('a') ->> 'change_pending')::boolean);
-- 希望日に対して、管理人がもう一度候補を出す → 依頼は閉じる
select pg_temp.offer('a', pg_temp.opts('18 11:00'));
select pg_temp.ok('変更の依頼に提案で答えると、依頼は閉じる', (select count(*) = 0 from public.lesson_requests where replaces_booking = (select bid from ids where k = 'a') and status = 'pending') and (select count(*) = 0 from public.calendar_events where kind = 'tentative' and desired = 'present'));

-- ── 当日の取り消し: 提案が効いている間は料金なし。無ければ今までどおり 1 回分 ──
update public.lesson_bookings set starts_at = pg_temp.at(0, '23:59'), ends_at = pg_temp.at(1, '00:59') where id = (select bid from ids where k = 'a');
select pg_temp.offer('a', pg_temp.opts('18 11:00'));
select pg_temp.ok('当日でも「どれも合わない」を受け付ける', private.lesson_manage_change((select tok from ids where k = 'a'), gen_random_uuid(), jsonb_build_array(jsonb_build_object('day', pg_temp.day(21), 'from', '10:00', 'to', '20:00')), 60) ->> 'result' = 'accepted');
select pg_temp.ok('当日の取り消しは料金なし', private.lesson_manage_cancel((select tok from ids where k = 'a')) = jsonb_build_object('result', 'cancelled', 'charged', false, 'request_id', (select rid from ids where k = 'a'), 'starts_at', pg_temp.at(0, '23:59'), 'ends_at', pg_temp.at(1, '00:59')));
select pg_temp.ok('取り消したあとは選べない', pg_temp.accept('a', 1) ->> 'result' = 'already_cancelled');
select pg_temp.fails('取り消したレッスンには提案できない', $q$ select pg_temp.offer('a', pg_temp.opts('18 11:00')) $q$, 'invalid_state');
update public.lesson_bookings set starts_at = pg_temp.at(0, '23:59'), ends_at = pg_temp.at(1, '00:59') where id = (select bid from ids where k = 'b');
select pg_temp.ok('提案が無ければ、当日は出し直せない・取り消しは 1 回分', private.lesson_manage_change((select tok from ids where k = 'b'), gen_random_uuid(), '[{"day":"2099-01-01","from":"10:00","to":"20:00"}]', 60) ->> 'result' = 'too_late' and (private.lesson_manage_cancel((select tok from ids where k = 'b')) ->> 'charged')::boolean);

-- ── ホームの「やること」と二重予約の守り ──
do $$
declare v_s uuid; v_r uuid;
begin
  select sid into v_s from ids where k = 'a';
  for i in 1..2 loop
    insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, idempotency_key) values ('LR-OFFER-c' || i, v_s, 'confirmed', 'テスト 一郎', '0000', gen_random_uuid()) returning id into v_r;
    if i = 1 then
      insert into public.lesson_bookings (request_id, student_id, starts_at, ends_at) values (v_r, v_s, now() + interval '20 hours', now() + interval '21 hours');
      insert into ids select 'c', v_s, v_r, b.id, b.manage_token from public.lesson_bookings b where b.request_id = v_r;
    else
      perform pg_temp.fails('重なる確定は最後に止まる', format('insert into public.lesson_bookings (request_id, student_id, starts_at, ends_at) values (%L, %L, now() + interval ''20 hours 30 minutes'', now() + interval ''22 hours'')', v_r, v_s), 'overlap');
      perform pg_temp.fails('重なる変更も最後に止まる', format('update public.lesson_bookings set status = ''booked'', starts_at = now() + interval ''20 hours 30 minutes'', ends_at = now() + interval ''22 hours'' where id = %L', (select bid from ids where k = 'b')), 'overlap');
    end if;
  end loop;
end $$;
select pg_temp.offer('c', pg_temp.opts('5 11:00'));
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select pg_temp.ok('返事が無いまま 24 時間を切った提案は「やること」に出る', (select count(*) = 1 from jsonb_array_elements(public.admin_next_actions()) x where x ->> 'code' = 'lesson_offer_waiting'));
-- 生徒が選んだあとの「メールアプリで送る分」は、何が起きたか分かる見出しで出る。ほかのメールの見出しは変えない
insert into public.lesson_offers (booking_id, request_id, student_id, status, old_starts_at, old_ends_at, accepted_rank, idempotency_key)
  select b, r, s, 'accepted', now(), now() + interval '1 hour', 1, '00000000-0000-4000-8000-0000000000f9' from (select bid as b, rid as r, sid as s from ids where k = 'b') x;
insert into public.email_notifications (request_key, request_id, student_id, kind, to_email, subject, body, status, created_at)
  select case when n = 1 then md5('offer-accept:' || o.id)::uuid else gen_random_uuid() end, o.request_id, o.student_id, 'move', 'b@example.com', 's', 'b', 'manual', now() + n * interval '1 second'
    from public.lesson_offers o, generate_series(1, 2) n where o.idempotency_key = '00000000-0000-4000-8000-0000000000f9';
select pg_temp.ok('候補を選んだあとのメールは見出しで分かる・ほかは今までどおり', (
  select count(*) filter (where x ->> 'title_ja' = '生徒が日程変更の候補を選び、日時が決まりました' and x -> 'steps_ja' ->> 0 like '%お知らせを生徒にメールアプリで送って%') = 1 and count(*) filter (where x ->> 'title_ja' = '生徒へのメールを送ってください') = 1
    from jsonb_array_elements(public.admin_next_actions()) x where x ->> 'code' = 'student_mail_manual' and x ->> 'path' = '/admin/lessons/detail/?id=' || (select rid from ids where k = 'b')));
select pg_temp.ok('文例に offer を保存できる', public.admin_set_lesson_mail_template('offer', '件名', '本文') ? 'offer');

-- ── 権限: 一般の人・管理人でない人には見えない ──
set local role anon;
select pg_temp.fails('anon は読めない', 'select 1 from public.lesson_offers', 'permission denied');
select pg_temp.fails('anon は関数を呼べない', 'select private.lesson_offer_accept(gen_random_uuid(), gen_random_uuid())', 'permission denied');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select pg_temp.ok('管理人でない人には 0 件', (select count(*) = 0 from public.lesson_offers) and (select count(*) = 0 from public.lesson_offer_options));
reset role;

rollback;
