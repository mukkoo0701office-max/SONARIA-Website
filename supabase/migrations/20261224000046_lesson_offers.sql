-- 管理人から生徒への日程変更の提案（2026-12-24 運営者の指示）
-- 運営者の言葉: 「僕が何日かそのカレンダーをタップしてリスケの日程を複数提案する」「第一候補とかが伝わるような形」
--   「相手が僕に対して予定出してくれてるのと同じように、僕も日程変更したいときにそのカレンダーをタップする形で相手に対して日時を提案する」
-- 仕組み:
--   1) 確定したレッスン 1 件に、候補の日時（1〜5 件。第1候補から順）を付けて提案する（lesson_offers / lesson_offer_options）
--      生徒は、確定メールと同じ管理ページ（/lessons/manage/?t=<合言葉>）で候補を見て答える。新しい合言葉は作らない
--   2) 生徒が候補を 1 つ選ぶと、その場で決まる（管理人が自分で出した日時なので、承認をもう一度はさまない）。
--      予約は同じ行のまま日時だけ動かすので、料金・場所・初回かどうか・契約はそのまま引き継ぐ
--   3) どれも合わなければ、今までの「希望日の出し直し」（lesson_manage_change）。提案は閉じ、元の予約は残る
--   4) 元の予約は、日時が決まるまでそのまま残す。候補の枠は押さえない（先に決まった方が優先。選ぶときにもう一度確かめる）
--   5) 予約の日時・状態がほかの操作で変わったら、返事待ちの提案は自動で閉じる
--   6) 提案が出ている間（と、どれも合わないと返した後）の取り消しは、当日でもキャンセル料なし（管理人の都合の変更のため）[提案]
-- 設計: docs/lessons/LESSON_BOOKING_DESIGN.md・docs/decisions/0031-lesson-offer-20261224.md
-- 表・行を消す変更や、データが失われる変更はしない（表・関数を足し、関数と種類の制約を置き換えるだけ）

-- ── 1) 表 ───────────────────────────────────────────────
create table if not exists public.lesson_offers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.lesson_bookings (id) on delete cascade,
  request_id uuid not null references public.lesson_requests (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  -- open: 返事待ち／accepted: 生徒が選んで決まった／declined: どれも合わない（希望日を出し直した）
  -- withdrawn: 管理人が取り下げた／superseded: 新しい提案に差し替えた／closed: 予約の変更・取り消しで無効
  status text not null default 'open' check (status in ('open', 'accepted', 'declined', 'withdrawn', 'superseded', 'closed')),
  message text check (message is null or char_length(message) <= 1000), -- 生徒へのひとこと（管理ページにも出す）
  old_starts_at timestamptz not null, -- 提案したときの予約の日時
  old_ends_at timestamptz not null,
  accepted_rank integer,
  idempotency_key uuid not null unique, -- 同じ操作の送り直しを 1 件にまとめる
  created_by uuid references auth.users (id),
  created_at timestamptz not null default clock_timestamp(), -- いちばん新しい提案を選ぶため、書いた瞬間の時刻にする
  closed_at timestamptz
);
-- 1 つの予約に、返事待ちの提案は 1 つだけ
create unique index if not exists lesson_offers_open_key on public.lesson_offers (booking_id) where status = 'open';
create index if not exists lesson_offers_booking_idx on public.lesson_offers (booking_id, created_at desc);

create table if not exists public.lesson_offer_options (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.lesson_offers (id) on delete cascade,
  rank integer not null check (rank between 1 and 5), -- 第1候補＝1
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (starts_at < ends_at),
  unique (offer_id, rank),
  unique (offer_id, starts_at)
);

-- 権限: 管理人だけが読める。書き込みは関数だけ（ほかのレッスンの表と同じ）
do $$
declare t text;
begin
  foreach t in array array['lesson_offers', 'lesson_offer_options'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin())', t || '_admin_read', t);
  end loop;
end $$;

-- 種類を足す（今ある値はすべてそのまま）: 日程変更の提案のメール（offer）と、カレンダーの【提案中】（offer）
alter table public.email_notifications drop constraint if exists email_notifications_kind_check;
alter table public.email_notifications add constraint email_notifications_kind_check check (kind in ('confirm', 'reschedule', 'message', 'cancel', 'move', 'offer'));
-- メールの状態に「送信不要（skipped）」を足す: 送る前に提案が終わった（取り下げ・差し替えなど）ときのもの
alter table public.email_notifications drop constraint if exists email_notifications_status_check;
alter table public.email_notifications add constraint email_notifications_status_check check (status in ('queued', 'sent', 'failed', 'manual', 'skipped'));
alter table public.calendar_events drop constraint if exists calendar_events_kind_check;
alter table public.calendar_events add constraint calendar_events_kind_check check (kind in ('tentative', 'confirmed', 'offer'));

-- ── 2) 重なりの確認 ────────────────────────────────────────
-- その時間に、ほかの確定レッスンがあるか（削除した申請は数えない）
create or replace function private.lesson_slot_taken(p_start timestamptz, p_end timestamptz, p_except uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.lesson_bookings b join public.lesson_requests r on r.id = b.request_id
     where b.status = 'booked' and b.id is distinct from p_except and r.deleted_at is null
       and b.starts_at < p_end and b.ends_at > p_start);
$$;
revoke all on function private.lesson_slot_taken(timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- 二重予約を最後に止める: 生徒が自分で日時を決められるようになり、管理人の確定と同時に起きうるため、書き込みを 1 つずつにして確かめる
-- （今までの確認は Edge Function の中だけで、同時の操作には効かなかった）
create or replace function private.lesson_slot_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'booked' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'booked' and new.starts_at = old.starts_at and new.ends_at = old.ends_at then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('lesson_slots', 0));
  if private.lesson_slot_taken(new.starts_at, new.ends_at, new.id) then
    raise exception 'overlap' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function private.lesson_slot_guard() from public, anon, authenticated;
drop trigger if exists lesson_bookings_slot_guard on public.lesson_bookings;
create trigger lesson_bookings_slot_guard before insert or update of status, starts_at, ends_at on public.lesson_bookings
  for each row execute function private.lesson_slot_guard();

-- ── 3) 提案を閉じる共通の処理 ─────────────────────────────────
-- 返事待ちの提案を閉じ、カレンダーの【提案中】も消す。閉じた件数を返す
create or replace function private.lesson_offer_close(p_booking uuid, p_status text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offer public.lesson_offers;
begin
  update public.lesson_offers o set status = p_status, closed_at = now()
   where o.booking_id = p_booking and o.status = 'open' returning * into v_offer;
  if v_offer.id is null then return 0; end if;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = v_offer.request_id and e.kind = 'offer' and e.desired = 'present';
  return 1;
end;
$$;
revoke all on function private.lesson_offer_close(uuid, text) from public, anon, authenticated;

-- 提案が終わったら、まだ送っていない提案のメールは「送信不要」にする（古い候補のメールが「メールアプリで送る分」に残らないように）
create or replace function private.lesson_offer_mail_skip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'open' and new.status <> 'open' then
    update public.email_notifications n set status = 'skipped', error = null
     where n.request_id = new.request_id and n.kind = 'offer' and n.status in ('queued', 'manual', 'failed');
  end if;
  return new;
end;
$$;
revoke all on function private.lesson_offer_mail_skip() from public, anon, authenticated;
drop trigger if exists lesson_offers_mail_skip on public.lesson_offers;
create trigger lesson_offers_mail_skip after update of status on public.lesson_offers
  for each row execute function private.lesson_offer_mail_skip();

-- 20261201000019 の private.lesson_mail_manual と同じ中身で、「送信不要」を「メールアプリで送る」に戻さないようにする
create or replace function private.lesson_mail_manual(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_notifications n set status = 'manual', error = null where n.id = p_id and n.status not in ('sent', 'skipped');
$$;
revoke all on function private.lesson_mail_manual(uuid) from public, anon, authenticated;

-- 20261201000019 の public.admin_mark_mail_sent と同じ中身で、「送信不要」も送ったと記録できるようにする（送ったあと、記録する前に生徒が選んだとき）
create or replace function public.admin_mark_mail_sent(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.email_notifications n
     set status = 'sent', provider_id = 'manual', error = null, sent_at = now()
   where n.id = p_id and n.status in ('manual', 'failed', 'skipped');
  if not found then
    raise exception 'invalid_state' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.admin_mark_mail_sent(uuid) from public, anon;
grant execute on function public.admin_mark_mail_sent(uuid) to authenticated;

-- 予約の日時・状態がほかの操作（管理人の変更・取り消し・削除・実施、生徒の取り消し、変更の依頼の確定）で変わったら閉じる
create or replace function private.lesson_offer_on_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status or new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at then
    perform private.lesson_offer_close(new.id, 'closed');
  end if;
  return new;
end;
$$;
revoke all on function private.lesson_offer_on_booking() from public, anon, authenticated;
drop trigger if exists lesson_bookings_offer_close on public.lesson_bookings;
create trigger lesson_bookings_offer_close after update of status, starts_at, ends_at on public.lesson_bookings
  for each row execute function private.lesson_offer_on_booking();

-- 今の日時の予約に、管理人からの日程変更の提案が効いているか（返事待ち、または「どれも合わない」と返した後）。
-- 効いている間は、当日の取り消しを料金なしにし、当日でも希望日の出し直しを受け付ける
create or replace function private.lesson_offer_active(p_booking uuid, p_starts timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select o.status in ('open', 'declined') and o.old_starts_at = p_starts
      from public.lesson_offers o where o.booking_id = p_booking order by o.created_at desc, o.id desc limit 1), false);
$$;
revoke all on function private.lesson_offer_active(uuid, timestamptz) from public, anon, authenticated;

-- ── 4) 管理人: 提案を出す・取り下げる（Edge Function lesson-admin から）──────────────
-- p_base: 管理人の画面が見ていた予約の開始日時。選んでいる間に生徒が前の候補で決めていたら断る（offer_stale）
-- p_options: [{ "day": "2026-12-27", "start": "15:00" }, ...]（並びが第1候補から。レッスンの長さは今の予約のまま）
create or replace function private.lesson_offer_create(p_request uuid, p_user uuid, p_key uuid, p_options jsonb, p_message text, p_max_days integer, p_base timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_req public.lesson_requests;
  v_b public.lesson_bookings;
  v_offer public.lesson_offers;
  v_name text;
  v_closed uuid[];
  o jsonb;
  v_day date;
  v_s timestamptz;
  v_e timestamptz;
  v_rank integer := 0;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select b.* into v_b from public.lesson_bookings b join public.lesson_requests r on r.id = b.request_id
   where b.request_id = p_request and r.deleted_at is null for update of b;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- 同じ操作の送り直し（予約の行を押さえてから見るので、同時に届いても 1 件）。候補が違うとき・もう終わった提案のときは、
  -- メールとページが食い違わないように断る
  select * into v_offer from public.lesson_offers x where x.idempotency_key = p_key;
  if found then
    if v_offer.booking_id <> v_b.id or v_offer.status <> 'open' or (
      select jsonb_agg(jsonb_build_array(x ->> 'day', x ->> 'start') order by n) from jsonb_array_elements(p_options) with ordinality as t(x, n)
    ) is distinct from (
      select jsonb_agg(jsonb_build_array(to_char(q.starts_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD'), to_char(q.starts_at at time zone 'Asia/Tokyo', 'HH24:MI')) order by q.rank)
        from public.lesson_offer_options q where q.offer_id = v_offer.id
    ) then
      raise exception 'offer_stale' using errcode = '22023';
    end if;
    return jsonb_build_object('already', true, 'offer_id', v_offer.id);
  end if;
  if p_base is not null and v_b.starts_at <> p_base then
    raise exception 'offer_stale' using errcode = '22023';
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 1 and 5 then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
  select * into v_req from public.lesson_requests r where r.id = p_request;
  select s.full_name into v_name from public.students s where s.id = v_b.student_id;

  -- 前の提案は差し替える
  perform private.lesson_offer_close(v_b.id, 'superseded');
  -- 生徒から届いている変更の依頼（回答待ち・再調整のお願い中）には、この提案で答えたことになる。依頼を閉じ、【希望】の予定も消す
  with x as (
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.replaces_booking = v_b.id and r.status in ('pending', 'reschedule') and r.deleted_at is null
    returning r.id)
  select coalesce(array_agg(x.id), '{}') into v_closed from x;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = any (v_closed) and e.desired = 'present';

  insert into public.lesson_offers (booking_id, request_id, student_id, message, old_starts_at, old_ends_at, idempotency_key, created_by)
  values (v_b.id, p_request, v_b.student_id, nullif(btrim(coalesce(p_message, '')), ''), v_b.starts_at, v_b.ends_at, p_key, p_user)
  returning * into v_offer;

  for o in select * from jsonb_array_elements(p_options) loop
    v_rank := v_rank + 1;
    v_day := (o ->> 'day')::date;
    v_s := (v_day + (o ->> 'start')::time) at time zone 'Asia/Tokyo';
    v_e := v_s + (v_b.ends_at - v_b.starts_at);
    if v_s = v_b.starts_at then
      raise exception 'offer_same_time' using errcode = '22023';
    end if;
    if v_s <= now() or v_day > v_today + p_max_days then
      raise exception 'offer_past' using errcode = '22023';
    end if;
    if private.lesson_slot_taken(v_s, v_e, v_b.id) then
      raise exception 'overlap' using errcode = '22023';
    end if;
    insert into public.lesson_offer_options (offer_id, rank, starts_at, ends_at) values (v_offer.id, v_rank, v_s, v_e);
    -- カレンダーの【提案中】。時間は押さえない（空き時間のまま。_shared/caldav.ts）
    insert into public.calendar_events (request_id, booking_id, kind, uid, summary, starts_at, ends_at)
    values (p_request, v_b.id, 'offer', 'sonaria-offer-' || v_offer.id || '-' || v_rank || '@sonaria',
            '【提案中】' || v_name || '｜日程変更の第' || v_rank || '候補', v_s, v_e);
  end loop;

  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, p_request, 'offered', '日程変更の候補を ' || v_rank || ' 件提案',
          jsonb_build_object('offer_id', v_offer.id, 'options', p_options, 'closed_changes', to_jsonb(v_closed)), p_user);
  return jsonb_build_object('already', false, 'offer_id', v_offer.id, 'starts_at', v_b.starts_at, 'ends_at', v_b.ends_at);
end;
$$;
revoke all on function private.lesson_offer_create(uuid, uuid, uuid, jsonb, text, integer, timestamptz) from public, anon, authenticated;

create or replace function private.lesson_offer_withdraw(p_request uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  -- 生徒が選ぶ操作と同じ順（予約の行）で押さえる
  select * into v_b from public.lesson_bookings b where b.request_id = p_request for update;
  if v_b.id is null or private.lesson_offer_close(v_b.id, 'withdrawn') = 0 then
    raise exception 'offer_closed' using errcode = '22023';
  end if;
  insert into public.lesson_activities (student_id, request_id, kind, note, recorded_by)
  values (v_b.student_id, p_request, 'offer_withdrawn', '日程変更の提案を取り下げ', p_user);
end;
$$;
revoke all on function private.lesson_offer_withdraw(uuid, uuid) from public, anon, authenticated;

-- ── 5) 生徒（公開の Edge Function lesson から）───────────────────────
-- 読む: 今までの内容に、返事待ちの提案（候補・ひとこと）と、取り消しが料金なしになるかを足す。
-- 候補の state: open＝選べる／taken＝ほかの予定が入った／past＝時刻を過ぎた
create or replace function private.lesson_manage_get(p_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
  v_s public.students;
  v_offer public.lesson_offers;
  v_state text;
  v_options jsonb;
begin
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select * into v_s from public.students s where s.id = v_b.student_id;
  v_state := case
    -- 変更の依頼が確定して、新しい予約に移ったもの
    when v_b.status = 'cancelled' and exists (
      select 1 from public.lesson_requests q where q.replaces_booking = v_b.id and q.status = 'confirmed' and q.deleted_at is null) then 'replaced'
    when v_b.status = 'cancelled' then 'cancelled'
    when v_b.status = 'held' or v_b.starts_at <= now() then 'past'
    else 'booked' end;
  if v_state = 'booked' then
    select * into v_offer from public.lesson_offers o where o.booking_id = v_b.id order by o.created_at desc, o.id desc limit 1;
    if v_offer.status = 'open' then
      select jsonb_agg(jsonb_build_object('id', p.id, 'rank', p.rank, 'starts_at', p.starts_at, 'ends_at', p.ends_at,
               'state', case
                 when p.starts_at <= now() then 'past'
                 when private.lesson_slot_taken(p.starts_at, p.ends_at, v_b.id) then 'taken'
                 else 'open' end) order by p.rank)
        into v_options from public.lesson_offer_options p where p.offer_id = v_offer.id;
    end if;
  end if;
  return jsonb_build_object(
    'result', 'ok',
    'state', v_state,
    'starts_at', v_b.starts_at,
    'ends_at', v_b.ends_at,
    'minutes', (extract(epoch from (v_b.ends_at - v_b.starts_at)) / 60)::int,
    'name', v_s.full_name,
    'instrument', v_s.instrument,
    'locale', v_s.locale,
    'lesson_day', (now() at time zone 'Asia/Tokyo')::date >= (v_b.starts_at at time zone 'Asia/Tokyo')::date,
    'charged', v_b.cancel_charged,
    'change_pending', exists (
      select 1 from public.lesson_requests q where q.replaces_booking = v_b.id and q.status = 'pending' and q.deleted_at is null),
    'offer', case when v_options is not null then jsonb_build_object('message', v_offer.message, 'options', v_options) end,
    'offer_withdrawn', coalesce(v_offer.status = 'withdrawn' and v_offer.old_starts_at = v_b.starts_at, false),
    'cancel_free', private.lesson_offer_active(v_b.id, v_b.starts_at));
end;
$$;
revoke all on function private.lesson_manage_get(uuid) from public, anon, authenticated;

-- 候補を 1 つ選ぶ → その場で決まる。予約は同じ行のまま日時だけ動かす（料金・場所・初回・契約・合言葉はそのまま）
create or replace function private.lesson_offer_accept(p_token uuid, p_option uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
  v_req public.lesson_requests;
  v_opt public.lesson_offer_options;
  v_offer public.lesson_offers;
begin
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null
   for update of b;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  select p.* into v_opt from public.lesson_offer_options p join public.lesson_offers o on o.id = p.offer_id
   where p.id = p_option and o.booking_id = v_b.id;
  if v_opt.id is not null then
    select * into v_offer from public.lesson_offers o where o.id = v_opt.offer_id;
  end if;
  -- 同じ候補の押し直し（連打・通信エラーのあと）。その後に日時がまた変わっていれば、決まったとは返さない
  if v_offer.status = 'accepted' and v_offer.accepted_rank = v_opt.rank and v_b.status = 'booked' and v_b.starts_at = v_opt.starts_at then
    return jsonb_build_object('result', 'accepted', 'already', true, 'offer_id', v_offer.id, 'request_id', v_b.request_id,
      'starts_at', v_b.starts_at, 'ends_at', v_b.ends_at, 'old_starts_at', v_offer.old_starts_at, 'old_ends_at', v_offer.old_ends_at);
  end if;
  if v_b.status = 'cancelled' then
    return jsonb_build_object('result', 'already_cancelled');
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    return jsonb_build_object('result', 'past');
  end if;
  if v_offer.id is null or v_offer.status <> 'open' then
    return jsonb_build_object('result', 'offer_closed');
  end if;
  -- 書き込みを 1 つずつにしてから、枠が空いているかを確かめる（トリガー private.lesson_slot_guard と同じ鍵）
  perform pg_advisory_xact_lock(hashtextextended('lesson_slots', 0));
  if v_opt.starts_at <= now() then
    return jsonb_build_object('result', 'slot_past');
  end if;
  if private.lesson_slot_taken(v_opt.starts_at, v_opt.ends_at, v_b.id) then
    return jsonb_build_object('result', 'slot_taken');
  end if;
  select * into v_req from public.lesson_requests r where r.id = v_b.request_id;

  -- 先に「決まった」にする（予約を動かしたときのトリガーが、この提案を closed にしないように）
  update public.lesson_offers o set status = 'accepted', accepted_rank = v_opt.rank, closed_at = now() where o.id = v_offer.id;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = v_b.request_id and e.kind = 'offer' and e.desired = 'present';
  update public.lesson_bookings b set starts_at = v_opt.starts_at, ends_at = v_opt.ends_at, updated_at = now() where b.id = v_b.id;
  update public.calendar_events e set starts_at = v_opt.starts_at, ends_at = v_opt.ends_at, desired = 'present', sync_status = 'pending', updated_at = now()
   where e.request_id = v_b.request_id and e.kind = 'confirmed';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, v_b.request_id, 'moved', '日時を変更（生徒が提案の第' || v_opt.rank || '候補を選んだ）',
          jsonb_build_object('from', v_b.starts_at, 'to', v_opt.starts_at, 'by', 'student', 'offer_id', v_offer.id, 'rank', v_opt.rank), null);
  perform private.enqueue_admin_notify('offer:' || v_offer.id || ':accepted', 'lesson_offer_accepted', 'lesson_request', v_b.request_id,
    v_req.request_no, '/admin/lessons/detail/?id=' || v_b.request_id, v_req.is_test);
  return jsonb_build_object('result', 'accepted', 'already', false, 'offer_id', v_offer.id, 'request_id', v_b.request_id,
    'starts_at', v_opt.starts_at, 'ends_at', v_opt.ends_at, 'old_starts_at', v_b.starts_at, 'old_ends_at', v_b.ends_at);
end;
$$;
revoke all on function private.lesson_offer_accept(uuid, uuid) from public, anon, authenticated;

-- 取り消し（20261221000041 と同じ中身で、提案が効いている間の料金だけを足す）
create or replace function private.lesson_manage_cancel(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.lesson_bookings;
  v_req public.lesson_requests;
  v_charge boolean;
  v_closed uuid[];
begin
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null
   for update of b;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  if v_b.status = 'cancelled' then
    return jsonb_build_object('result', 'already_cancelled', 'charged', v_b.cancel_charged);
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    return jsonb_build_object('result', 'past');
  end if;
  -- 「日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。」（日本時間の日付で比べる）
  -- 管理人からの日程変更の提案が効いている間は、当日でも料金なし [提案]
  v_charge := (now() at time zone 'Asia/Tokyo')::date >= (v_b.starts_at at time zone 'Asia/Tokyo')::date
    and not private.lesson_offer_active(v_b.id, v_b.starts_at);
  select * into v_req from public.lesson_requests r where r.id = v_b.request_id for update;

  update public.lesson_requests r set status = 'cancelled', updated_at = now()
   where r.id = v_b.request_id and r.status in ('pending', 'confirmed', 'reschedule', 'unmatched');
  update public.lesson_bookings b set status = 'cancelled', cancel_charged = v_charge, cancel_reason = 'student',
    booked_amount = case when v_charge then b.booked_amount else 0 end, updated_at = now()
   where b.id = v_b.id;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = v_b.request_id and e.desired = 'present';
  -- 回答待ち（再調整のお願い中も含む）の変更の依頼を閉じ、【希望】の予定も消す
  with c as (
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.replaces_booking = v_b.id and r.status in ('pending', 'reschedule') and r.deleted_at is null
    returning r.id)
  select coalesce(array_agg(c.id), '{}') into v_closed from c;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = any (v_closed) and e.desired = 'present';
  insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
  values (v_b.student_id, v_b.request_id, 'cancelled',
          '取り消し（生徒がリンクから）' || case when v_charge then '・キャンセル料あり（当日）' else '' end,
          jsonb_build_object('charged', v_charge, 'reason', 'student', 'by', 'student', 'closed_changes', to_jsonb(v_closed)), null);
  perform private.enqueue_admin_notify('bk:' || v_b.id || ':student_cancel', 'lesson_cancelled_by_student', 'lesson_request', v_b.request_id,
    v_req.request_no, '/admin/lessons/detail/?id=' || v_b.request_id, v_req.is_test);
  return jsonb_build_object('result', 'cancelled', 'charged', v_charge, 'request_id', v_b.request_id, 'starts_at', v_b.starts_at, 'ends_at', v_b.ends_at);
end;
$$;
revoke all on function private.lesson_manage_cancel(uuid) from public, anon, authenticated;

-- 希望日の出し直し（20261221000041 と同じ中身で、提案への「どれも合わない」の返事を足す）
create or replace function private.lesson_manage_change(p_token uuid, p_key uuid, p_candidates jsonb, p_max_days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_b public.lesson_bookings;
  v_old public.lesson_requests;
  v_student public.students;
  v_req public.lesson_requests;
  v_closed uuid[];
  v_no text;
  c jsonb;
  v_day date;
  v_from time;
  v_to time;
  v_n integer := 0;
begin
  -- 同じ送信の送り直し（連打・通信エラーのあとの再試行）は 1 件にまとめる
  select * into v_req from public.lesson_requests r where r.idempotency_key = p_key;
  if found then
    return jsonb_build_object('result', 'duplicate', 'request_id', v_req.id);
  end if;
  select b.* into v_b from public.lesson_bookings b
    join public.lesson_requests r on r.id = b.request_id
    join public.students s on s.id = b.student_id
   where b.manage_token = p_token and r.deleted_at is null and s.deleted_at is null
   for update of b;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;
  if v_b.status = 'cancelled' then
    return jsonb_build_object('result', 'already_cancelled');
  end if;
  if v_b.status <> 'booked' or v_b.starts_at <= now() then
    return jsonb_build_object('result', 'past');
  end if;
  -- 管理人からの日程変更の提案が効いている間は、当日でも受け付ける（「どれも合わない」の返事）
  if v_today >= (v_b.starts_at at time zone 'Asia/Tokyo')::date and not private.lesson_offer_active(v_b.id, v_b.starts_at) then
    return jsonb_build_object('result', 'too_late');
  end if;
  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) not between 1 and 5 then
    return jsonb_build_object('result', 'invalid');
  end if;
  select * into v_student from public.students s where s.id = v_b.student_id;
  select * into v_old from public.lesson_requests r where r.id = v_b.request_id;

  -- 前の変更の依頼（回答待ち・再調整のお願い中）を閉じ、【希望】の予定も消す
  with x as (
    update public.lesson_requests r set status = 'closed', updated_at = now()
     where r.replaces_booking = v_b.id and r.status in ('pending', 'reschedule') and r.deleted_at is null
    returning r.id)
  select coalesce(array_agg(x.id), '{}') into v_closed from x;
  update public.calendar_events e set desired = 'absent', sync_status = 'pending', updated_at = now()
   where e.request_id = any (v_closed) and e.desired = 'present';

  -- 返事待ちの提案は「どれも合わない」として閉じる
  perform private.lesson_offer_close(v_b.id, 'declined');

  loop
    v_no := 'LR-' || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.lesson_requests r where r.request_no = v_no);
  end loop;
  -- テストの申請から出た依頼はテストのまま（通知の件名の【テスト】・テストデータの削除の対象）
  insert into public.lesson_requests (request_no, student_id, status, entered_name, entered_digits, locale, idempotency_key, replaces_booking, is_test)
  values (v_no, v_student.id, 'pending', left(v_student.full_name, 100), coalesce(private.phone_middle(v_student.phone_digits), '0000'),
          case when v_student.locale = 'en' then 'en' else 'ja' end, p_key, v_b.id, coalesce(v_old.is_test, false))
  on conflict (idempotency_key) do nothing
  returning * into v_req;
  if v_req.id is null then
    return jsonb_build_object('result', 'duplicate');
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
    -- 【希望】の予定（今の予約申請と同じ。変更の依頼と分かるように末尾に印）
    insert into public.calendar_events (request_id, kind, uid, summary, starts_at, ends_at)
    values (v_req.id, 'tentative', 'sonaria-' || v_req.request_no || '-' || to_char(v_day, 'YYYYMMDD') || '@sonaria',
            '【希望】' || v_student.full_name || '｜レッスン（日程の変更）',
            (v_day + v_from) at time zone 'Asia/Tokyo', (v_day + v_to) at time zone 'Asia/Tokyo')
    on conflict (uid) do nothing;
  end loop;

  insert into public.lesson_activities (student_id, request_id, kind, note, data)
  values (v_student.id, v_req.id, 'requested', '日程の変更の依頼（生徒がリンクから）', jsonb_build_object('candidates', v_n, 'replaces_booking', v_b.id, 'from_request', v_old.request_no));
  return jsonb_build_object('result', 'accepted', 'request_id', v_req.id, 'request_no', v_req.request_no);
end;
$$;
revoke all on function private.lesson_manage_change(uuid, uuid, jsonb, integer) from public, anon, authenticated;

-- ── 6) メールの文例・管理人への通知・ホームの「やること」 ─────────────────
-- 「メールの設定」で、日程変更の提案（offer）の文例も直せるようにする（20261221000040 と同じ中身で、種類だけを足す）
create or replace function public.admin_set_lesson_mail_template(p_kind text, p_subject text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_all jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('confirm', 'move', 'cancel', 'reschedule', 'offer') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if length(v_subject) > 200 or length(v_body) > 4000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  -- 件名だけで本文の空な文例は保存しない（空のメールを送らない）
  if v_subject <> '' and v_body = '' then
    raise exception 'empty_body' using errcode = '22023';
  end if;
  v_all := coalesce((select st.value::jsonb from private.settings st where st.key = 'lesson_mail_templates'), '{}'::jsonb);
  if v_subject = '' and v_body = '' then
    v_all := v_all - p_kind;
  else
    v_all := v_all || jsonb_build_object(p_kind, jsonb_build_object('subject', v_subject, 'body', v_body));
  end if;
  insert into private.settings (key, value) values ('lesson_mail_templates', v_all::text)
    on conflict (key) do update set value = excluded.value;
  return v_all;
end;
$$;
revoke all on function public.admin_set_lesson_mail_template(text, text, text) from public, anon;
grant execute on function public.admin_set_lesson_mail_template(text, text, text) to authenticated;

insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('lesson_offer_accepted', 'normal', '生徒が日程変更の候補を選び、日時が決まりました',
    array['リンクを開き、新しい日時を確認する（予約とカレンダーは変更済み。料金と場所は元のまま）', '「生徒へのメール」に「メールアプリで送る分」が出ていれば、日時の変更のお知らせを送って記録する'],
    'A student chose one of your proposed times', 'Check the new date and time'),
  ('lesson_offer_waiting', 'normal', '日程変更の提案に、まだ返事がありません',
    array['リンクを開き、元のレッスンの日時と候補を確認する', '生徒に直接連絡するか、候補を出し直す（返事があるまで元の予約が残っています）'],
    'No reply yet to your proposed times', 'Contact the student or propose new times')
on conflict (code) do update set title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- 20261221000045 の public.admin_next_actions() と同じ中身で、「返事の無い提案」を足し、
-- 生徒が候補を選んだあとの「メールアプリで送る分」は、何が起きたか分かる見出し（lesson_offer_accepted）に替える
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
      -- 講師の申請は、受付番号からその申請を引き当てて、行き先に ?id= を付ける（見つからなければそのまま）
      select case
               when e.j ->> 'code' = 'teacher_new' and t.id is not null
                 then jsonb_set(e.j, '{path}', to_jsonb('/admin/teachers/?id=' || t.id::text))
               when m.title_ja is not null
                 then -- ホームには手順の 1 つ目だけが出るので、残っている用（お知らせを送る）を 1 つ目に書く
                   e.j || jsonb_build_object('title_ja', m.title_ja, 'title_en', m.title_en,
                     'steps_ja', jsonb_build_array('リンクを開き、新しい日時のお知らせを生徒にメールアプリで送って、「送ったので記録する」を押す', '予約とカレンダーは変更済み（料金と場所は元のまま）'),
                     'action_en', 'Open it, send the student the new time from your mail app, then mark as sent')
               else e.j
             end as j
        from jsonb_array_elements(coalesce(private.admin_next_actions_base(), '[]'::jsonb)) as e(j)
        left join lateral (
          select s.id from public.submissions s
           where e.j ->> 'code' = 'teacher_new' and s.kind = 'teacher_application' and s.receipt_no = e.j ->> 'ref'
           limit 1
        ) t on true
        -- 生徒が候補を選んだときの「日時の変更のお知らせ」（操作 ID は Edge Function lesson の mailOfferAccepted と同じ決め方）
        left join lateral (
          select r2.title_ja, r2.title_en
            from public.email_notifications n
            join public.lesson_offers o on o.request_id = n.request_id and o.status = 'accepted' and n.request_key = md5('offer-accept:' || o.id)::uuid
            join private.next_action_rules r2 on r2.code = 'lesson_offer_accepted'
           where e.j ->> 'code' = 'student_mail_manual' and n.status = 'manual'
             and e.j ->> 'path' = '/admin/lessons/detail/?id=' || n.request_id and n.created_at = (e.j ->> 'since')::timestamptz
           limit 1
        ) m on true
      union all
      -- 広告枠だけの申込: 支払い済み（契約が有効・支払いの失敗中）で、確認がまだのもの。お支払いから3営業日以内に結果を知らせる
      select to_jsonb(z) from (
        select r.code, false as urgent, r.title_ja, r.steps_ja, r.title_en, r.action_en,
               c.business_name as name, c.contract_no as ref, '/admin/advisory/' as path, c.created_at as since, c.is_test
          from public.ad_placements a
          join public.advisory_contracts c on c.id = a.contract_id
          join private.next_action_rules r on r.code = 'ad_review_waiting'
         where c.service = 'ad' and c.status in ('active', 'payment_failed') and a.status = 'pending' and a.review_status = 'waiting'
      ) z
      union all
      -- 日程変更の提案に返事が無いまま、元のレッスンまで 24 時間を切ったもの（過ぎたものも）。候補の時刻がすべて過ぎたものも出す
      select to_jsonb(w) from (
        select r.code, false as urgent, r.title_ja, r.steps_ja, r.title_en, r.action_en,
               s.full_name as name, q.request_no as ref, '/admin/lessons/detail/?id=' || q.id as path, o.created_at as since, q.is_test
          from public.lesson_offers o
          join public.lesson_requests q on q.id = o.request_id and q.deleted_at is null
          join public.students s on s.id = o.student_id and s.deleted_at is null
          join private.next_action_rules r on r.code = 'lesson_offer_waiting'
         where o.status = 'open'
           and (o.old_starts_at < now() + interval '24 hours'
                or not exists (select 1 from public.lesson_offer_options p where p.offer_id = o.id and p.starts_at > now()))
      ) w
    ) y
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
