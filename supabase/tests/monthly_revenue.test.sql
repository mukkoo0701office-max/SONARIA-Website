-- 月ごとの収益（20270101000049_monthly_revenue.sql。決定 0042）のデータベースの検査。
-- 架空の生徒・金額だけで確かめ、最後に ROLLBACK するのでデータは残らない。
-- 実行: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/monthly_revenue.test.sql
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

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000d1', 'revenue-admin@example.com'), ('00000000-0000-4000-8000-0000000000d2', 'revenue-someone@example.com');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000d1');
create temp table before_rows as select ref from private.revenue_rows();

create or replace function pg_temp.student(p_name text, p_plan text, p_unit int, p_fee int, p_discount int, p_type text default 'existing', p_test boolean default false) returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into public.students (status, full_name, name_key, email, phone, phone_digits, instrument, idempotency_key, student_type, is_test)
    values ('active', p_name, p_name, 'r@example.com', '090-0000-0000', '09000000000', 'violin', gen_random_uuid(), p_type, p_test) returning id into v;
  if p_plan is not null then
    insert into public.lesson_contracts (student_id, version, plan_type, unit_price, monthly_fee, discount, lesson_minutes, start_date) values (v, 1, p_plan, p_unit, p_fee, p_discount, 60, '2026-01-01');
  end if;
  return v;
end $$;
create temp table b (k text primary key, rid uuid, bid uuid);
create or replace function pg_temp.book(p_k text, p_student uuid, p_at timestamptz, p_status text, p_amount int, p_first boolean default false, p_charged boolean default false) returns void language plpgsql as $$
declare v_r uuid; v_b uuid;
begin
  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, idempotency_key) values ('LR-REV-' || p_k, p_student, 'confirmed', 'テスト', '0000', gen_random_uuid()) returning id into v_r;
  insert into public.lesson_bookings (request_id, student_id, contract_id, starts_at, ends_at, status, booked_amount, first_lesson, cancel_charged)
    values (v_r, p_student, (select id from public.lesson_contracts where student_id = p_student), p_at, p_at + interval '60 minutes', p_status, p_amount, p_first, p_charged) returning id into v_b;
  insert into b values (p_k, v_r, v_b);
end $$;
create or replace function pg_temp.amount(p_k text) returns int language sql as $$ select r.amount from private.revenue_rows() r where r.source = 'lesson' and r.ref = (select bid from b where k = p_k) $$;
create or replace function pg_temp.r(p_k text) returns jsonb language sql as $$ select to_jsonb(r) from private.revenue_rows() r where r.ref = (select bid from b where k = p_k) $$;

create temp table s (k text primary key, id uuid);
insert into s values ('single', pg_temp.student('収益 単発', 'single', 6000, null, 1000)), ('monthly', pg_temp.student('収益 月謝', 'monthly', null, 20000, 2000)),
  ('ticket', pg_temp.student('収益 回数券', 'ticket', 5000, null, 0)), ('test', pg_temp.student('収益 テスト', 'single', 6000, null, 0, 'existing', true)),
  ('new', pg_temp.student('収益 新規', 'single', 6000, null, 0, 'new')), ('none', pg_temp.student('収益 契約なし', null, null, null, 0));
create or replace function pg_temp.s(p_k text) returns uuid language sql as $$ select id from s where k = p_k $$;

-- ── レッスンの数え方 ──
select pg_temp.book('past', pg_temp.s('single'), '2026-11-10 15:00+09', 'booked', 5000);
select pg_temp.book('held', pg_temp.s('single'), '2026-11-17 15:00+09', 'held', 5000);
select pg_temp.book('edge', pg_temp.s('single'), '2026-12-01 00:30+09', 'held', 5000);
select pg_temp.book('future', pg_temp.s('single'), now() + interval '3 days', 'booked', 5000);
select pg_temp.book('running', pg_temp.s('single'), now() - interval '10 minutes', 'booked', 5000);
select pg_temp.book('free', pg_temp.s('single'), '2026-11-18 15:00+09', 'cancelled', 0);
select pg_temp.book('charged', pg_temp.s('single'), '2026-11-19 15:00+09', 'cancelled', 5000, false, true);
select pg_temp.book('charged_future', pg_temp.s('single'), now() + interval '4 days', 'cancelled', 5000, false, true);
select pg_temp.book('test', pg_temp.s('test'), '2026-11-10 15:00+09', 'held', 6000);
select pg_temp.book('first', pg_temp.s('new'), '2026-11-12 15:00+09', 'booked', 1000, true);
select pg_temp.book('m1', pg_temp.s('monthly'), '2026-11-05 15:00+09', 'booked', 0);
select pg_temp.book('m2', pg_temp.s('monthly'), '2026-11-12 15:00+09', 'held', 0);
select pg_temp.book('m3', pg_temp.s('monthly'), '2026-12-03 15:00+09', 'booked', 0);
select pg_temp.book('t1', pg_temp.s('ticket'), '2026-11-06 15:00+09', 'booked', 0);
select pg_temp.book('del_booked', pg_temp.s('single'), '2026-11-20 15:00+09', 'booked', 5000);
select pg_temp.book('del_held', pg_temp.s('single'), '2026-11-21 15:00+09', 'held', 5000);
update public.lesson_requests set deleted_at = now() where id in (select rid from b where k in ('del_booked', 'del_held'));

select pg_temp.ok('日が過ぎた確定レッスンは、「実施済み」を押さなくても入る', pg_temp.amount('past') = 5000);
select pg_temp.ok('実施済みも入る', pg_temp.amount('held') = 5000);
select pg_temp.ok('月は日本時間で決まる（12/1 0:30 は 12 月）', pg_temp.r('edge') ->> 'day' = '2026-12-01');
select pg_temp.ok('まだ来ていない予約は入らない', pg_temp.amount('future') is null);
select pg_temp.ok('レッスンの途中は入らない', pg_temp.amount('running') is null);
select pg_temp.ok('キャンセル料なしの取り消しは入らない', pg_temp.amount('free') is null);
select pg_temp.ok('キャンセル料ありは、その日が過ぎたら入る', pg_temp.amount('charged') = 5000 and pg_temp.r('charged') ->> 'note' = 'cancel_charged' and pg_temp.amount('charged_future') is null);
select pg_temp.ok('テストは入らない', pg_temp.amount('test') is null);
select pg_temp.ok('初回は 1,000 円', pg_temp.amount('first') = 1000 and pg_temp.r('first') ->> 'note' = 'first');
create or replace function pg_temp.fee(p_month text) returns jsonb language sql as $$ select to_jsonb(r) from private.revenue_rows() r where r.source = 'monthly' and r.ref = pg_temp.s('monthly') and to_char(r.day, 'YYYY-MM') = p_month $$;
create or replace function pg_temp.month_sum(p_month text) returns bigint language sql as $$ select coalesce(sum(r.amount), 0) from private.revenue_rows() r where r.title = '収益 月謝' and to_char(r.day, 'YYYY-MM') = p_month $$;
select pg_temp.ok('月謝は、その月に 1 か月分を 1 行（割引を引く）。レッスンの行は 0', (pg_temp.fee('2026-11') ->> 'amount')::int = 18000 and pg_temp.fee('2026-11') ->> 'day' = '2026-11-05' and pg_temp.amount('m1') = 0 and pg_temp.amount('m2') = 0
  and pg_temp.month_sum('2026-11') = 18000 and pg_temp.month_sum('2026-12') = 18000 and pg_temp.fee('2026-10') is null);
select pg_temp.ok('回数券は 1 回分の単価', pg_temp.amount('t1') = 5000);
insert into s values ('ticket0', pg_temp.student('収益 単価なし', 'ticket', null, null, 0));
select pg_temp.book('t0', pg_temp.s('ticket0'), '2026-11-06 15:00+09', 'held', 0);
select pg_temp.ok('単価の無い回数券は、単価なしと分かる', pg_temp.r('t0') ->> 'note' = 'no_price' and pg_temp.amount('t0') = 0 and pg_temp.r('t1') ->> 'note' = 'ticket');
select pg_temp.ok('実施済みにしないまま削除した予約は入らない。実施済みは削除しても残る', pg_temp.amount('del_booked') is null and pg_temp.amount('del_held') = 5000);
select pg_temp.ok('入金の記録が無ければ未記録', (pg_temp.r('past') ->> 'paid')::boolean is false);

-- 月をまたいで動かしたら、動かした先の月に入る
update public.lesson_bookings set starts_at = '2026-12-10 15:00+09', ends_at = '2026-12-10 16:00+09' where id = (select bid from b where k = 'past');
select pg_temp.ok('日時を変えたら、変えた先の日で数える', pg_temp.r('past') ->> 'day' = '2026-12-10');

-- 領収書
insert into public.lesson_receipts (receipt_no, student_id, issued_on, payer_name, amount, description, paid_on, booking_ids, issuer, request_id)
  values ('R-REV-1', pg_temp.s('single'), '2026-11-17', 'テスト', 5000, 'レッスン', '2026-11-18', array[(select bid from b where k = 'held')], '{}', gen_random_uuid());
select pg_temp.ok('入金日の入った領収書があれば入金済み。金額は二重に数えない', pg_temp.r('held') ->> 'paid_by' = 'receipt' and pg_temp.r('held') ->> 'paid_on' = '2026-11-18' and pg_temp.amount('held') = 5000);
update public.lesson_receipts set voided_at = now() where receipt_no = 'R-REV-1';
select pg_temp.ok('無効の領収書は使わない', (pg_temp.r('held') ->> 'paid')::boolean is false);

-- ── 案件の支払い・顧問 ──
do $$
declare v uuid; r record;
begin
  for r in select * from (values ('bowing', 'paid', 3000, 3000, 0, false, 'JPY'), ('recording', 'partially_refunded', 9000, 9000, 4000, false, 'JPY'), ('recording', 'refunded', 9000, 9000, 9000, false, 'JPY'),
      ('bowing', 'pending', 3000, null, 0, false, 'JPY'), ('bowing', 'paid', 3000, 3000, 0, true, 'JPY'), ('performance_quote', 'underpaid', 12000, 10000, 0, false, 'JPY'), ('bowing', 'paid', 1500, 1500, 0, false, 'USD'), ('bowing', 'disputed', 7777, 7777, 0, false, 'JPY'))
      as x(kind, st, amount, received, refunded, test, cur) loop
    insert into public.submissions (receipt_no, kind, locale, contact_name, contact_email, payload, idempotency_key, is_test)
      values ('REV-' || substr(gen_random_uuid()::text, 1, 12), r.kind, 'ja', '収益 案件', 'r@example.com', '{}', gen_random_uuid(), r.test) returning id into v;
    insert into public.payments (submission_id, method, currency, amount, status, received_amount, refunded_amount, paid_at)
      values (v, 'card', r.cur, r.amount, r.st, r.received, r.refunded, case when r.received is not null then '2026-11-30 23:30+09'::timestamptz end);
  end loop;
end $$;
select pg_temp.ok('支払いは入金日の月に入り、返金は引き、テスト・未払い・全額返金・異議申し立て中は入らない',
  (select array_agg(category || ':' || amount || ':' || currency order by category, amount) from private.revenue_rows() where source = 'payment' and title = '収益 案件')
    = array['bowing:1500:USD', 'bowing:3000:JPY', 'performance:10000:JPY', 'recording:5000:JPY']);
select pg_temp.ok('支払いの月は日本時間（11/30 23:30 は 11 月）', (select bool_and(day = '2026-11-30') from private.revenue_rows() where source = 'payment' and title = '収益 案件'));

-- ── 管理人だけ ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d2', true);
select pg_temp.fails('管理人でなければ読めない', $q$ select public.admin_revenue() $q$, 'not_admin');
select pg_temp.fails('管理人でなければ足せない', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), '2026-11-01', 'lesson', 'x', 1, null) $q$, 'not_admin');
select pg_temp.fails('管理人でなければ直せない', $q$ select public.admin_revenue_set_lesson((select bid from b where k = 'past'), 1, null) $q$, 'not_admin');
select pg_temp.fails('管理人でなければ月謝を直せない', $q$ select public.admin_revenue_set_monthly(pg_temp.s('monthly'), '2026-11-01', 1, null) $q$, 'not_admin');
select pg_temp.fails('管理人でなければ消せない', $q$ select public.admin_revenue_delete_entry(gen_random_uuid()) $q$, 'not_admin');
select pg_temp.fails('管理人でなければ印を付けられない', $q$ select public.admin_revenue_mark_month_paid('2026-11-01') $q$, 'not_admin');
select pg_temp.fails('管理人でなければ記録できない', $q$ select public.admin_revenue_record_lesson(gen_random_uuid(), '2026-11-01', 1, null) $q$, 'not_admin');
set local role authenticated;
select pg_temp.ok('管理人でなければ、足した分の表は空に見える', (select count(*) from public.revenue_entries) = 0 and (select count(*) from public.revenue_monthly_fees) = 0);
select pg_temp.fails('ログインしていても、表に直接は書けない', $q$ insert into public.revenue_entries (day, category, title, amount, request_key) values ('2026-11-01', 'lesson', 'x', 1, gen_random_uuid()) $q$, 'permission denied');
reset role;
set local role anon;
select pg_temp.fails('ログインしていない人は関数を呼べない', $q$ select public.admin_revenue() $q$, 'permission denied');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);

-- ── 直す ──
select public.admin_revenue_set_lesson((select bid from b where k = 'past'), 4500, '2026-12-11');
select pg_temp.ok('金額と入金日を直せる（予約の金額は変えない）', pg_temp.amount('past') = 4500 and (pg_temp.r('past') ->> 'auto_amount')::int = 5000 and pg_temp.r('past') ->> 'paid_on' = '2026-12-11' and (select booked_amount from public.lesson_bookings where id = (select bid from b where k = 'past')) = 5000);
select public.admin_revenue_set_lesson((select bid from b where k = 'past'), null, null);
select pg_temp.ok('自動の金額・未記録に戻せる', pg_temp.amount('past') = 5000 and (pg_temp.r('past') ->> 'paid')::boolean is false);
select pg_temp.fails('収益に入っていない予約は直せない', $q$ select public.admin_revenue_set_lesson((select bid from b where k = 'future'), 1, null) $q$, 'not_found');
select pg_temp.fails('マイナスの金額は断る', $q$ select public.admin_revenue_set_lesson((select bid from b where k = 'past'), -1, null) $q$, 'invalid_amount');

select pg_temp.fails('先の入金日は断る', $q$ select public.admin_revenue_set_lesson((select bid from b where k = 'past'), null, (now() at time zone 'Asia/Tokyo')::date + 1) $q$, 'future_day');

-- ── 月謝: 入金の印と直した額は、あとからレッスンが増えても減っても動かない ──
select public.admin_revenue_set_monthly(pg_temp.s('monthly'), '2026-12-15', null, '2026-12-03');
select pg_temp.ok('月謝を入金済みにできる', (pg_temp.fee('2026-12') ->> 'paid')::boolean and pg_temp.month_sum('2026-12') = 18000);
select pg_temp.book('m0', pg_temp.s('monthly'), '2026-12-01 15:00+09', 'held', 0);
select pg_temp.ok('前の日のレッスンを足しても、入金済みのまま・額も同じ', (pg_temp.fee('2026-12') ->> 'paid')::boolean and pg_temp.month_sum('2026-12') = 18000);
update public.lesson_contracts set monthly_fee = 30000 where student_id = pg_temp.s('monthly');
select pg_temp.ok('入金済みの月は、契約が変わっても額が変わらない。ほかの月は契約どおり', pg_temp.month_sum('2026-12') = 18000 and pg_temp.month_sum('2026-11') = 28000);
update public.lesson_contracts set monthly_fee = 20000 where student_id = pg_temp.s('monthly');
update public.lesson_bookings set status = 'cancelled' where id in (select bid from b where k in ('m0', 'm3'));
select pg_temp.ok('レッスンが全部取り消しになっても、受け取った月謝は残る', (pg_temp.fee('2026-12') ->> 'paid')::boolean and pg_temp.month_sum('2026-12') = 18000);
update public.lesson_bookings set status = 'held' where id in (select bid from b where k in ('m0', 'm3'));
select public.admin_revenue_set_monthly(pg_temp.s('monthly'), '2026-12-01', 15000, null);
select pg_temp.ok('月謝の額を直せる（二重にならない）', pg_temp.month_sum('2026-12') = 15000 and (pg_temp.fee('2026-12') ->> 'auto_amount')::int = 18000);
select public.admin_revenue_set_monthly(pg_temp.s('monthly'), '2026-12-01', null, null);
select pg_temp.ok('月謝を契約の額に戻せる', pg_temp.month_sum('2026-12') = 18000 and not (pg_temp.fee('2026-12') ->> 'paid')::boolean);
select pg_temp.fails('レッスンの無い月の月謝は直せない', $q$ select public.admin_revenue_set_monthly(pg_temp.s('monthly'), '2026-09-01', 1, null) $q$, 'not_found');

-- ── 手で足す ──
create temp table m (id uuid);
insert into m select public.admin_revenue_save_entry(null, '00000000-0000-4000-8000-0000000000e1', '2026-11-03', 'lesson', ' 収益 手入力 ', 8000, null);
insert into m select public.admin_revenue_save_entry(null, '00000000-0000-4000-8000-0000000000e1', '2026-11-03', 'lesson', '収益 手入力', 8000, null);
select pg_temp.ok('2 回押しても 1 件', (select count(distinct id) from m) = 1 and (select count(*) from private.revenue_rows() where source = 'manual' and title = '収益 手入力') = 1);
select pg_temp.fails('先の日付は断る', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), (now() at time zone 'Asia/Tokyo')::date + 1, 'lesson', 'x', 1, null) $q$, 'future_day');
select pg_temp.fails('古すぎる日付は断る', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), '0202-12-03', 'lesson', 'x', 1, null) $q$, 'invalid');
select pg_temp.fails('先の入金日は断る（手入力）', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), '2026-11-01', 'lesson', 'x', 1, (now() at time zone 'Asia/Tokyo')::date + 1) $q$, 'future_day');
select pg_temp.fails('0 円は断る', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), '2026-11-01', 'lesson', 'x', 0, null) $q$, 'invalid');
select pg_temp.fails('知らない種類は断る', $q$ select public.admin_revenue_save_entry(null, gen_random_uuid(), '2026-11-01', 'stock', 'x', 1, null) $q$, 'invalid');
select public.admin_revenue_save_entry((select id from m limit 1), null, '2026-11-04', 'performance', '収益 手入力', 9000, null);
select pg_temp.ok('直せる', exists (select 1 from private.revenue_rows() where source = 'manual' and title = '収益 手入力' and amount = 9000 and day = '2026-11-04' and category = 'performance'));

-- ── まとめて入金済み（11 月だけ）──
select pg_temp.ok('11 月の未記録をまとめて入金済みに', public.admin_revenue_mark_month_paid('2026-11-15') >= 6);
select pg_temp.ok('11 月は残りなし・12 月はそのまま・0 円の行には付けない',
  not exists (select 1 from private.revenue_rows() r where r.ref not in (select ref from before_rows) and r.amount > 0 and not r.paid and to_char(r.day, 'YYYY-MM') = '2026-11')
  and (pg_temp.r('past') ->> 'paid')::boolean is false and (pg_temp.r('m2') ->> 'paid')::boolean is false and pg_temp.r('held') ->> 'paid_on' = '2026-11-17');

select public.admin_revenue_delete_entry((select id from m limit 1));
select pg_temp.ok('消すと収益から外れ、行は残る', not exists (select 1 from private.revenue_rows() where source = 'manual' and title = '収益 手入力') and (select deleted_at is not null from public.revenue_entries where id = (select id from m limit 1)));
select pg_temp.fails('消したものは直せない', $q$ select public.admin_revenue_save_entry((select id from m limit 1), null, '2026-11-04', 'lesson', 'x', 1, null) $q$, 'not_found');

-- ── 日が決まらないまま過ぎた申請 ──
create or replace function pg_temp.req(p_k text, p_student uuid, variadic p_days date[]) returns void language plpgsql as $$
declare v uuid;
begin
  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, idempotency_key) values ('LR-REV-' || p_k, p_student, 'pending', 'テスト', '0000', gen_random_uuid()) returning id into v;
  insert into public.lesson_candidates (request_id, day, from_time, to_time) select v, d, '13:00', '18:00' from unnest(p_days) d;
  insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at) values (v, 'tentative', 'rev-test-' || p_k, '【希望】テスト', now(), now() + interval '1 hour');
  insert into b values (p_k, v, null);
end $$;
insert into s values ('new2', pg_temp.student('収益 新規2', 'single', 6000, null, 0, 'new'));
select pg_temp.req('w1', pg_temp.s('new2'), '2026-12-05', '2026-12-08');
select pg_temp.req('w2', pg_temp.s('monthly'), '2026-10-05');
select pg_temp.req('w3', pg_temp.s('none'), '2026-10-05');
select pg_temp.req('w_open', pg_temp.s('single'), '2026-12-05', (now() at time zone 'Asia/Tokyo')::date + 2);
create or replace function pg_temp.w(p_k text) returns jsonb language sql as $$ select x from jsonb_array_elements(public.admin_revenue() -> 'waiting') x where x ->> 'request_id' = (select rid::text from b where k = p_k) $$;
select pg_temp.ok('希望日が全部過ぎた申請だけ出す（金額の目安つき）', (pg_temp.w('w1') ->> 'suggested')::int = 1000 and jsonb_array_length(pg_temp.w('w1') -> 'days') = 2
  and (pg_temp.w('w2') ->> 'suggested')::int = 0 and (pg_temp.w('w2') ->> 'monthly')::boolean and pg_temp.w('w3') -> 'suggested' = 'null'::jsonb and pg_temp.w('w_open') is null);
select pg_temp.fails('先の日では記録できない', $q$ select public.admin_revenue_record_lesson((select rid from b where k = 'w1'), (now() at time zone 'Asia/Tokyo')::date + 1, 1000, null) $q$, 'future_day');
update b set bid = public.admin_revenue_record_lesson(rid, '2026-12-08', 1000, '2026-12-08') where k = 'w1';
select pg_temp.ok('記録すると、その日の月の収益に入り、一覧から消える', pg_temp.amount('w1') = 1000 and pg_temp.r('w1') ->> 'note' = 'first' and pg_temp.r('w1') ->> 'day' = '2026-12-08' and (pg_temp.r('w1') ->> 'paid')::boolean and pg_temp.w('w1') is null);
select pg_temp.ok('申請は確定・希望の予定は消す・生徒へのメールは作らない', (select status from public.lesson_requests where id = (select rid from b where k = 'w1')) = 'confirmed'
  and (select desired from public.calendar_events where uid = 'rev-test-w1') = 'absent' and not exists (select 1 from public.email_notifications where request_id = (select rid from b where k = 'w1')));
select pg_temp.fails('同じ申請は 2 回記録できない', $q$ select public.admin_revenue_record_lesson((select rid from b where k = 'w1'), '2026-12-08', 1000, null) $q$, 'invalid_state');
update b set bid = public.admin_revenue_record_lesson(rid, '2026-10-05', 0, '2026-10-05') where k = 'w2';
select pg_temp.ok('月謝に含むレッスンには入金日を付けない（月謝の行で付ける）', (pg_temp.r('w2') ->> 'paid')::boolean is false and (pg_temp.fee('2026-10') ->> 'paid')::boolean is false);
select pg_temp.ok('月謝の生徒は 0 円のまま記録すると、月謝が 1 か月分入る', pg_temp.amount('w2') = 0 and pg_temp.month_sum('2026-10') = 18000);
select pg_temp.req('w4', pg_temp.s('monthly'), '2026-10-02');
update b set bid = public.admin_revenue_record_lesson(rid, '2026-10-02', 4000, null) where k = 'w4';
select pg_temp.ok('月謝の生徒に金額を入れて記録すると、月謝とは別に足す（月謝は減らない）', pg_temp.month_sum('2026-10') = 22000);
update b set bid = public.admin_revenue_record_lesson(rid, '2026-10-06', 4000, null) where k = 'w3';
select pg_temp.ok('希望日と違う日・契約の無い生徒でも記録できる', pg_temp.amount('w3') = 4000 and pg_temp.r('w3') ->> 'day' = '2026-10-06');
update b set bid = public.admin_revenue_record_lesson(rid, (now() at time zone 'Asia/Tokyo')::date, 5000, null) where k = 'w_open';
select pg_temp.ok('今日の分は、記録したらすぐ入る', pg_temp.amount('w_open') = 5000);

-- 画面に渡す形
select pg_temp.ok('admin_revenue の rows は revenue_rows と同じ件数・新しい日が上', (select jsonb_array_length(j -> 'rows') = (select count(*) from private.revenue_rows()) and (j #>> '{rows,0,day}') >= (j #>> '{rows,-1,day}') and j ->> 'today' = (now() at time zone 'Asia/Tokyo')::date::text from (select public.admin_revenue() as j) x));

rollback;
