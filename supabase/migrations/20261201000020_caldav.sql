-- Apple カレンダー（iCloud CalDAV）への同期（2026-12-01）
-- - 正本は SONARIA のデータベース（calendar_events の「あるべき状態」）。同期は Edge Functions（_shared/caldav.ts）
-- - 予定を消す・行が消える（テストデータの削除など）ときも、iCloud の予定を消せるように「墓標」（tombstone）を残す
-- - 予定の中身（タイトル・日時・あるべきか）が変わったら、同期をやり直す

-- 行が消えるとき、iCloud に残っている予定を消すための記録
create table if not exists private.calendar_tombstones (
  id uuid primary key default gen_random_uuid(),
  remote_href text not null unique,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);

create or replace function private.calendar_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.remote_href is not null then
    insert into private.calendar_tombstones (remote_href) values (old.remote_href) on conflict (remote_href) do nothing;
  end if;
  return old;
end;
$$;
drop trigger if exists calendar_events_tombstone on public.calendar_events;
create trigger calendar_events_tombstone before delete on public.calendar_events
  for each row execute function private.calendar_on_delete();

-- 中身が変わったら同期し直す（同期の結果を書くだけの更新では動かない）
create or replace function private.calendar_mark_dirty()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.summary is distinct from old.summary or new.starts_at is distinct from old.starts_at
     or new.ends_at is distinct from old.ends_at or new.desired is distinct from old.desired or new.kind is distinct from old.kind then
    new.sync_status := 'pending';
    new.attempts := 0;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists calendar_events_dirty on public.calendar_events;
create trigger calendar_events_dirty before update on public.calendar_events
  for each row execute function private.calendar_mark_dirty();

-- 同期する分を取り出す（同時に動いても二重に処理しない）。失敗は 8 回まで
create or replace function private.claim_calendar_sync(p_limit integer)
returns table (id uuid, uid text, kind text, summary text, starts_at timestamptz, ends_at timestamptz, desired text, remote_href text, request_id uuid)
language sql
security definer
set search_path = ''
as $$
  with picked as (
    select e.id from public.calendar_events e
     where e.sync_status <> 'synced' and e.attempts < 8
     order by e.updated_at
     limit greatest(1, least(p_limit, 50))
     for update skip locked
  ), bumped as (
    update public.calendar_events e set attempts = e.attempts + 1 from picked where e.id = picked.id
    returning e.id, e.uid, e.kind, e.summary, e.starts_at, e.ends_at, e.desired, e.remote_href, e.request_id, e.booking_id
  )
  select b.id, b.uid, b.kind, b.summary, b.starts_at, b.ends_at, b.desired, b.remote_href,
         coalesce(b.request_id, (select bk.request_id from public.lesson_bookings bk where bk.id = b.booking_id))
    from bumped b;
$$;

-- 同期の結果（成功: 予定の場所と版を記録。消したら場所を空に）
create or replace function private.finish_calendar_sync(p_id uuid, p_ok boolean, p_href text, p_etag text, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.calendar_events e
     set sync_status = case when p_ok then 'synced' else 'error' end,
         remote_href = case when p_ok then nullif(p_href, '') else e.remote_href end,
         remote_etag = case when p_ok then nullif(p_etag, '') else e.remote_etag end,
         last_error = case when p_ok then null else left(p_error, 500) end
   where e.id = p_id;
$$;

create or replace function private.claim_calendar_tombstones(p_limit integer)
returns table (id uuid, remote_href text)
language sql
security definer
set search_path = ''
as $$
  with picked as (
    select t.id from private.calendar_tombstones t where t.attempts < 8 order by t.created_at
     limit greatest(1, least(p_limit, 50)) for update skip locked
  )
  update private.calendar_tombstones t set attempts = t.attempts + 1 from picked where t.id = picked.id
  returning t.id, t.remote_href;
$$;

create or replace function private.finish_calendar_tombstone(p_id uuid, p_ok boolean, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ok then
    delete from private.calendar_tombstones where id = p_id;
  else
    update private.calendar_tombstones set last_error = left(p_error, 500) where id = p_id;
  end if;
end;
$$;

revoke all on function private.claim_calendar_sync(integer) from public, anon, authenticated;
revoke all on function private.finish_calendar_sync(uuid, boolean, text, text, text) from public, anon, authenticated;
revoke all on function private.claim_calendar_tombstones(integer) from public, anon, authenticated;
revoke all on function private.finish_calendar_tombstone(uuid, boolean, text) from public, anon, authenticated;
