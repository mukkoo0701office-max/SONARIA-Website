-- ホームページ制作の銀行振込（後払い。20261225000048_web_bank_transfer.sql）のデータベースの検査。
-- 架空の名前・メールだけで確かめ、最後に ROLLBACK するのでデータは残らない。振込先（口座）はここに書かない。
-- 実行: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/web_bank_transfer.test.sql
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

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000c1', 'web-bank-admin@example.com'), ('00000000-0000-4000-8000-0000000000c2', 'web-bank-someone@example.com');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000c1');
update public.web_campaigns set status = 'open' where id = private.web_campaign_id();

-- 申し込む（段階・価格はそのときの「いま」を使う）。戻り値は案件の ID
create or replace function pg_temp.apply_web(p_email text, p_payment text) returns uuid language plpgsql as $$
declare
  t public.web_campaign_tiers;
  r jsonb;
begin
  select * into t from private.web_current_tier(private.web_campaign_id());
  r := private.accept_web_order('203.0.113.' || (random() * 250)::int, gen_random_uuid(), 'テスト 制作', p_email,
    jsonb_build_object('kind', 'web_order', 'webOrder', jsonb_build_object('business', 'テスト教室') || case when p_payment is null then '{}'::jsonb else jsonb_build_object('payment', p_payment) end),
    1000, t.id, t.price_jpy, false);
  if r ->> 'result' <> 'accepted' then raise exception 'NG: 申込（%）', r; end if;
  return (select s.id from public.submissions s where s.receipt_no = r ->> 'receipt_no');
end $$;
create or replace function pg_temp.slot(p uuid) returns uuid language sql as $$ select w.id from public.web_campaign_slots w where w.submission_id = p $$;
create or replace function pg_temp.slot_status(p uuid) returns text language sql as $$ select w.status from public.web_campaign_slots w where w.submission_id = p $$;
create or replace function pg_temp.sub_status(p uuid) returns text language sql as $$ select s.status from public.submissions s where s.id = p $$;
create or replace function pg_temp.todo(p uuid, p_code text) returns int language sql as $$
  select count(*)::int from jsonb_array_elements(public.admin_next_actions()) e(j) where j ->> 'code' = p_code and j ->> 'path' like '%' || p $$;
create or replace function pg_temp.pay(p uuid) returns uuid language sql as $$ select x.id from public.payments x where x.submission_id = p and x.method = 'bank_transfer' order by x.created_at desc limit 1 $$;
create or replace function pg_temp.set_status(p uuid, p_status text) returns text language sql as $$ select (public.admin_update_submission(p, jsonb_build_object('status', p_status))).status $$;

create temp table c (k text primary key, id uuid);
insert into c values ('bank', pg_temp.apply_web('web-bank-1@example.com', 'bank_transfer')), ('card', pg_temp.apply_web('web-bank-2@example.com', 'card')),
  ('old', pg_temp.apply_web('web-bank-3@example.com', null)), ('odd', pg_temp.apply_web('web-bank-4@example.com', 'cash'));
create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from c where k = p $$;

-- ── 申込 ──
select pg_temp.ok('銀行振込を選んだ申込は、銀行振込で入る', (select payment_method from public.submissions where id = pg_temp.id('bank')) = 'bank_transfer');
select pg_temp.ok('カードを選んだ申込は、カードで入る', (select payment_method from public.submissions where id = pg_temp.id('card')) = 'card');
select pg_temp.ok('支払い方法の無い申込（前の画面）は、カードで入る', (select payment_method from public.submissions where id = pg_temp.id('old')) = 'card');
select pg_temp.ok('知らない値は、カードで入る', (select payment_method from public.submissions where id = pg_temp.id('odd')) = 'card');
select pg_temp.ok('申込だけでは請求を作らない', not exists (select 1 from public.payments where submission_id = pg_temp.id('bank')));

-- ── 管理人だけ ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c2', true);
select pg_temp.fails('管理人でない人は受け付けられない', format('select public.admin_web_slot_accept_bank(%L)', pg_temp.slot(pg_temp.id('bank'))), 'not_admin');
select pg_temp.ok('ログインしていない人は呼べない', not has_function_privilege('anon', 'public.admin_web_slot_accept_bank(uuid, text)', 'execute'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);

-- ── 正式受付の前 ──
select pg_temp.fails('範囲の確認の前は、振込で受け付けられない', format('select public.admin_web_slot_accept_bank(%L)', pg_temp.slot(pg_temp.id('bank'))), 'amount_not_confirmed');
select public.admin_web_slot_confirm_scope(pg_temp.slot(pg_temp.id('bank')));
select pg_temp.ok('範囲の確認のあとも、選んだ支払い方法は変わらない', (select payment_method from public.submissions where id = pg_temp.id('bank')) = 'bank_transfer');
select pg_temp.fails('正式受付の前は、振込の案内を記録できない', format('select public.admin_record_bank_notice(%L, gen_random_uuid())', pg_temp.id('bank')), 'web_slot_not_accepted');
select pg_temp.fails('正式受付の前は、入金なしで制作中にできない', format('select pg_temp.set_status(%L, ''in_progress'')', pg_temp.id('bank')), 'payment_required');

-- ── 後払いの正式受付 → 制作 ──
select pg_temp.ok('銀行振込で受け付けると、正式受付になる', (public.admin_web_slot_accept_bank(pg_temp.slot(pg_temp.id('bank')))).status = 'confirmed');
select pg_temp.fails('2 回は受け付けられない', format('select public.admin_web_slot_accept_bank(%L)', pg_temp.slot(pg_temp.id('bank'))), 'invalid_state');
update public.web_campaign_slots set held_until = now() - interval '1 day' where submission_id = pg_temp.id('bank');
select private.web_campaign_expire();
select pg_temp.ok('仮受付の期限を過ぎても、枠は残る', pg_temp.slot_status(pg_temp.id('bank')) = 'confirmed');
select pg_temp.fails('入金の前に「入金済み」にはできない', format('select pg_temp.set_status(%L, ''paid'')', pg_temp.id('bank')), 'payment_required');
select pg_temp.ok('入金の前でも、制作中にできる', pg_temp.set_status(pg_temp.id('bank'), 'in_progress') = 'in_progress');
select pg_temp.ok('制作を始めたら、始める連絡の催促は消える', pg_temp.todo(pg_temp.id('bank'), 'web_start_work') = 0);
select pg_temp.ok('制作中は、案内の催促を出さない', pg_temp.todo(pg_temp.id('bank'), 'web_bank_notice') = 0);
select pg_temp.set_status(pg_temp.id('bank'), 'delivered');
select pg_temp.ok('納品して案内がまだなら「やること」に出る', pg_temp.todo(pg_temp.id('bank'), 'web_bank_notice') = 1);

-- ── 振込の案内 → 期限切れ → 着金 ──
select public.admin_web_slot_set_status(pg_temp.slot(pg_temp.id('bank')), 'consumed');
select pg_temp.ok('案内を記録すると、枠の価格で請求ができる',
  (select p.amount = w.price_jpy and p.status = 'link_sent' from public.admin_record_bank_notice(pg_temp.id('bank'), gen_random_uuid()) p, public.web_campaign_slots w where w.submission_id = pg_temp.id('bank')));
select pg_temp.ok('案内しても、納品済みから戻らない', pg_temp.sub_status(pg_temp.id('bank')) = 'delivered');
select pg_temp.ok('案内したら「やること」から消える', pg_temp.todo(pg_temp.id('bank'), 'web_bank_notice') = 0);
select public.admin_update_submission(pg_temp.id('bank'), jsonb_build_object('admin_data', jsonb_build_object('payment', jsonb_build_object('dueDate', to_char((now() at time zone 'Asia/Tokyo')::date, 'YYYY-MM-DD')))));
select pg_temp.ok('期限の日は、まだ期限切れにしない', pg_temp.todo(pg_temp.id('bank'), 'payment_overdue') = 0);
select public.admin_update_submission(pg_temp.id('bank'), jsonb_build_object('admin_data', jsonb_build_object('payment', jsonb_build_object('dueDate', to_char((now() at time zone 'Asia/Tokyo')::date - 1, 'YYYY-MM-DD')))));
select pg_temp.ok('期限を過ぎると、納品済みでも「やること」に 1 件だけ出る', pg_temp.todo(pg_temp.id('bank'), 'payment_overdue') = 1);
select pg_temp.set_status(pg_temp.id('bank'), 'completed');
select pg_temp.ok('完了にしても、未入金なら出たままになる', pg_temp.todo(pg_temp.id('bank'), 'payment_overdue') = 1);
select public.admin_record_bank_receipt(pg_temp.pay(pg_temp.id('bank')), 1000, (now() at time zone 'Asia/Tokyo')::date, gen_random_uuid());
select pg_temp.ok('一部だけの入金は、不足のまま出る', (select status from public.payments where id = pg_temp.pay(pg_temp.id('bank'))) = 'underpaid' and pg_temp.todo(pg_temp.id('bank'), 'payment_overdue') = 1);
select public.admin_record_bank_receipt(pg_temp.pay(pg_temp.id('bank')), (select amount - received_amount from public.payments where id = pg_temp.pay(pg_temp.id('bank'))), (now() at time zone 'Asia/Tokyo')::date, gen_random_uuid());
select pg_temp.ok('残りが入ると入金済み', (select status from public.payments where id = pg_temp.pay(pg_temp.id('bank'))) = 'paid');
select pg_temp.ok('入金済みなら「やること」から消える', pg_temp.todo(pg_temp.id('bank'), 'payment_overdue') = 0);
select pg_temp.ok('納品済みの枠への入金を「要確認」にしない', not exists (select 1 from public.case_activities where submission_id = pg_temp.id('bank') and note like '要確認%'));
select pg_temp.ok('案件の状態は完了のまま', pg_temp.sub_status(pg_temp.id('bank')) = 'completed');

-- ── 前もって振り込む人（制作の前に案内して入金） ──
insert into c values ('pre', pg_temp.apply_web('web-bank-5@example.com', 'bank_transfer'));
select public.admin_web_slot_confirm_scope(pg_temp.slot(pg_temp.id('pre')));
select public.admin_web_slot_accept_bank(pg_temp.slot(pg_temp.id('pre')));
select public.admin_record_bank_notice(pg_temp.id('pre'), gen_random_uuid());
select pg_temp.ok('制作の前に案内すると、入金待ちになる', pg_temp.sub_status(pg_temp.id('pre')) = 'awaiting_payment');
select public.admin_record_bank_receipt(pg_temp.pay(pg_temp.id('pre')), (select amount from public.payments where id = pg_temp.pay(pg_temp.id('pre'))), (now() at time zone 'Asia/Tokyo')::date, gen_random_uuid());
select pg_temp.ok('全額の着金で、入金済みになる', pg_temp.sub_status(pg_temp.id('pre')) = 'paid');

-- ── カードは今までどおり ──
select public.admin_web_slot_confirm_scope(pg_temp.slot(pg_temp.id('card')));
select pg_temp.fails('カードの案件は、入金の前に制作中にできない', format('select pg_temp.set_status(%L, ''in_progress'')', pg_temp.id('card')), 'payment_required');
select pg_temp.ok('仮受付の間に、カードの請求を作れる', (private.prepare_card_payment(pg_temp.id('card'), '00000000-0000-4000-8000-0000000000c1') ->> 'payment_id') is not null);
select pg_temp.fails('決済リンクが残っている間は、振込で受け付けられない', format('select public.admin_web_slot_accept_bank(%L)', pg_temp.slot(pg_temp.id('card'))), 'open_card_link');
-- 決済リンクを送った後の姿にする（入金待ち・カードの期限つき）
select public.admin_update_submission(pg_temp.id('card'), jsonb_build_object('status', 'awaiting_payment', 'read', true, 'replied', true,
  'admin_data', jsonb_build_object('memo_keep', 'x', 'payment', jsonb_build_object('status', 'billed', 'dueDate', '2026-01-01', 'dueTime', '10:00'))));
update public.payments set status = 'cancelled' where submission_id = pg_temp.id('card');
select pg_temp.ok('リンクを無効にすれば、カードから振込に変えられる', (public.admin_web_slot_accept_bank(pg_temp.slot(pg_temp.id('card')))).status = 'confirmed');
select pg_temp.ok('変えたら、案件の支払い方法も銀行振込になる', (select payment_method from public.submissions where id = pg_temp.id('card')) = 'bank_transfer');
select pg_temp.ok('変えたら、入金待ちが外れる', pg_temp.sub_status(pg_temp.id('card')) = 'quoted' and exists (select 1 from public.submission_events where submission_id = pg_temp.id('card') and from_status = 'awaiting_payment' and to_status = 'quoted'));
select pg_temp.ok('変えたら、カードの期限は残らない（ほかの記録は残る）', (select admin_data #> '{payment}' = '{"status": "unbilled"}'::jsonb and admin_data ->> 'memo_keep' = 'x' from public.submissions where id = pg_temp.id('card')));
select pg_temp.ok('カードの古い期限で「期限切れ」を出さない', pg_temp.todo(pg_temp.id('card'), 'payment_overdue') = 0);
select pg_temp.ok('受け付けて制作を始めていなければ「やること」に出る', pg_temp.todo(pg_temp.id('card'), 'web_start_work') = 1);
select public.admin_record_bank_notice(pg_temp.id('card'), gen_random_uuid());
select pg_temp.fails('振込の案内が残っている間は、カードの請求を作れない', format('select private.prepare_card_payment(%L, ''00000000-0000-4000-8000-0000000000c1'')', pg_temp.id('card')), 'open_bank_notice');
select public.admin_cancel_payment(pg_temp.pay(pg_temp.id('card')));
select pg_temp.ok('後払いの受付のあとに、カードの請求も作れる', (private.prepare_card_payment(pg_temp.id('card'), '00000000-0000-4000-8000-0000000000c1') ->> 'payment_id') is not null);
select pg_temp.fails('決済リンクが残っている間は、振込の案内を記録できない', format('select public.admin_record_bank_notice(%L, gen_random_uuid())', pg_temp.id('card')), 'open_card_link');

-- ── 期限切れ・金額違い・キャンセル ──
select public.admin_web_slot_confirm_scope(pg_temp.slot(pg_temp.id('old')));
update public.web_campaign_slots set held_until = now() - interval '1 minute' where submission_id = pg_temp.id('old');
select pg_temp.fails('仮受付の期限を過ぎたら、振込で受け付けられない', format('select public.admin_web_slot_accept_bank(%L)', pg_temp.slot(pg_temp.id('old'))), 'invalid_state');
select pg_temp.fails('期限を過ぎた仮受付には、カードの請求を作れない', format('select private.prepare_card_payment(%L, ''00000000-0000-4000-8000-0000000000c1'')', pg_temp.id('old')), 'web_slot_not_held');
select public.admin_web_slot_confirm_scope(pg_temp.slot(pg_temp.id('odd')));
select public.admin_web_slot_accept_bank(pg_temp.slot(pg_temp.id('odd')));
select pg_temp.fails('枠の価格と違う請求は作れない', format('insert into public.payments (submission_id, purpose, method, currency, amount, status) values (%L, ''initial'', ''bank_transfer'', ''JPY'', 1, ''link_sent'')', pg_temp.id('odd')), 'web_price_mismatch');
select public.admin_record_bank_notice(pg_temp.id('odd'), gen_random_uuid());
select public.admin_web_slot_set_status(pg_temp.slot(pg_temp.id('odd')), 'cancelled', 'テスト');
select pg_temp.ok('キャンセルで、未払いの請求も取り消す', (select status from public.payments where id = pg_temp.pay(pg_temp.id('odd'))) = 'cancelled');
select pg_temp.fails('キャンセルした枠には、振込の請求を作れない', format('select public.admin_record_bank_notice(%L, gen_random_uuid())', pg_temp.id('odd')), 'web_slot_not_accepted');

-- ── ほかの受付は変わらない ──
insert into public.submissions (receipt_no, idempotency_key, kind, locale, contact_name, contact_email, payload, status, payment_method, confirmed_amount, confirmed_currency)
values ('SN-TEST-WEBBK', gen_random_uuid(), 'recording', 'ja', 'テスト 録音', 'web-bank-6@example.com', '{}', 'quoted', 'bank_transfer', 5000, 'JPY');
insert into c select 'rec', id from public.submissions where receipt_no = 'SN-TEST-WEBBK';
select pg_temp.fails('録音は、今までどおり入金の前に制作中にできない', format('select pg_temp.set_status(%L, ''in_progress'')', pg_temp.id('rec')), 'payment_required');
select pg_temp.ok('録音の振込の案内は、今までどおり', (public.admin_record_bank_notice(pg_temp.id('rec'), gen_random_uuid())).status = 'link_sent');

rollback;
