-- 案件の整理: アーカイブ・ゴミ箱・完全削除（2026-11-30）
-- - アーカイブ: 一覧から外す（対応が終わった・不要な案件）。いつでも戻せる
-- - ゴミ箱: 削除の候補。戻せる。自動では消さない（削除は管理人が押したときだけ。CLAUDE.md）
-- - 完全削除: ゴミ箱の中にあり、支払いの記録が無い案件だけ。支払いの記録は取引の記録として残す
-- これまでの「迷惑な送信として非表示（status = spam）」はゴミ箱に移す

alter table public.submissions
  add column if not exists archived_at timestamptz,
  add column if not exists trashed_at timestamptz;

update public.submissions set trashed_at = coalesce(updated_at, now()) where status = 'spam' and trashed_at is null;

create index if not exists submissions_box_idx on public.submissions (trashed_at, archived_at, created_at desc);

-- アーカイブの切り替え（p_on = false で戻す）。履歴に残す
create or replace function public.admin_archive_submission(p_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.submissions
     set archived_at = case when p_on then now() else null end, updated_at = now()
   where id = p_id
   returning status into v_status;
  if v_status is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
  values (p_id, v_status, v_status, case when p_on then 'アーカイブ' else 'アーカイブから戻す' end, auth.uid());
end;
$$;

-- ゴミ箱の切り替え（p_on = false で戻す）。迷惑な送信だった案件を戻すときは「新着」に戻す
create or replace function public.admin_trash_submission(p_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_new text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select status into v_old from public.submissions where id = p_id for update;
  if v_old is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_new := case when not p_on and v_old = 'spam' then 'new' else v_old end;
  update public.submissions
     set trashed_at = case when p_on then now() else null end, status = v_new, updated_at = now()
   where id = p_id;
  insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
  values (p_id, v_old, v_new, case when p_on then 'ゴミ箱へ' else 'ゴミ箱から戻す' end, auth.uid());
end;
$$;

-- 完全削除: ゴミ箱の中にあり、支払いの記録が無いものだけ
create or replace function public.admin_delete_submission(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receipt text;
  v_trashed timestamptz;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select receipt_no, trashed_at into v_receipt, v_trashed from public.submissions where id = p_id for update;
  if v_receipt is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_trashed is null then
    raise exception 'not_in_trash' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payments p where p.submission_id = p_id) then
    raise exception 'has_payments' using errcode = 'P0001';
  end if;
  -- 状態の履歴・下書き・対応記録は外部キーの on delete cascade で一緒に消える
  delete from public.submissions s where s.id = p_id;
  return v_receipt;
end;
$$;

revoke all on function public.admin_archive_submission(uuid, boolean) from public, anon;
revoke all on function public.admin_trash_submission(uuid, boolean) from public, anon;
grant execute on function public.admin_archive_submission(uuid, boolean) to authenticated;
grant execute on function public.admin_trash_submission(uuid, boolean) to authenticated;
