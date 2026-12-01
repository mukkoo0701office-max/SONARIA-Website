-- 案件の期限を支払いの記録から自動で入れる（2026-12-01 監査 S4・A2）
-- 1. 申込完了の画面で振込先を案内したとき（private.prepare_payment_at_submit）、お客さまに出した支払い期限（7 日後）を
--    案件の支払い期限（admin_data.payment.dueDate）にも入れる。これまでは支払い記録の snapshot にだけあり、
--    要点カードが「未設定」、期限切れの「やること」も出なかった。時刻は日付だけの案内なので 23:59 とする
-- 2. 入金を確認したとき（銀行振込の着金の記録・カード決済の完了）、納期を「入金の確認 ＋ 選んだ納期（48 時間・72 時間・1 週間）」で
--    案件の納期（admin_data.dueDate・dueTime）に入れる（決定: 納期の起点は入金の確認）。分は次の正時に切り上げる。
--    管理人が入れた期限は上書きしない（空のときだけ入れる）
-- 案件の状態の変更（status）はしないので、通知のトリガーは動かない

create or replace function private.case_deadlines_from_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_hours integer;
  v_due timestamp;
begin
  if new.purpose <> 'initial' then
    return new;
  end if;
  select * into v_sub from public.submissions s where s.id = new.submission_id;
  if not found then
    return new;
  end if;

  -- 1. 振込先を案内した（支払い期限がある）
  if tg_op = 'INSERT' and new.method = 'bank_transfer' and (new.snapshot ->> 'pay_by') ~ '^\d{4}-\d{2}-\d{2}$'
     and coalesce(v_sub.admin_data #>> '{payment,dueDate}', '') = '' then
    update public.submissions s set admin_data = coalesce(s.admin_data, '{}'::jsonb) || jsonb_build_object('payment',
      coalesce(s.admin_data -> 'payment', '{}'::jsonb) || jsonb_build_object(
        'status', case when coalesce(s.admin_data #>> '{payment,status}', '') in ('', 'none', 'unbilled') then 'billed' else s.admin_data #>> '{payment,status}' end,
        'dueDate', new.snapshot ->> 'pay_by', 'dueTime', '23:59'))
    where s.id = new.submission_id;
  end if;

  -- 2. 入金を確認した（初めて入金済みになった）
  if new.status in ('paid', 'overpaid') and (tg_op = 'INSERT' or old.status not in ('paid', 'overpaid'))
     and coalesce(v_sub.admin_data ->> 'dueDate', '') = '' then
    v_hours := case coalesce(v_sub.payload -> 'bowing' ->> 'delivery', v_sub.payload -> 'recording' ->> 'delivery')
      when 'nextDay' then 48 when 'twoDays' then 72 when 'threePlus' then 168 else null end;
    if v_hours is not null then
      v_due := date_trunc('hour', (now() at time zone 'Asia/Tokyo') + interval '59 minutes 59 seconds') + make_interval(hours => v_hours);
      update public.submissions s set admin_data = coalesce(s.admin_data, '{}'::jsonb)
        || jsonb_build_object('dueDate', to_char(v_due, 'YYYY-MM-DD'), 'dueTime', to_char(v_due, 'HH24:MI'))
      where s.id = new.submission_id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.case_deadlines_from_payment() from public, anon, authenticated;

drop trigger if exists payments_case_deadlines on public.payments;
create trigger payments_case_deadlines after insert or update of status on public.payments
  for each row execute function private.case_deadlines_from_payment();

-- これまでの申込時の振込案内にも入れる（期限が空の案件だけ）
update public.submissions s set admin_data = coalesce(s.admin_data, '{}'::jsonb) || jsonb_build_object('payment',
  coalesce(s.admin_data -> 'payment', '{}'::jsonb) || jsonb_build_object(
    'status', case when coalesce(s.admin_data #>> '{payment,status}', '') in ('', 'none', 'unbilled') then 'billed' else s.admin_data #>> '{payment,status}' end,
    'dueDate', p.snapshot ->> 'pay_by', 'dueTime', '23:59'))
from public.payments p
where p.submission_id = s.id and p.purpose = 'initial' and p.method = 'bank_transfer'
  and (p.snapshot ->> 'pay_by') ~ '^\d{4}-\d{2}-\d{2}$'
  and coalesce(s.admin_data #>> '{payment,dueDate}', '') = '';
