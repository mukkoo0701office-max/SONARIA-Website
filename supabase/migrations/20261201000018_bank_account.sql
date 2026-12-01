-- 振込先を項目ごとに登録する（2026-12-01）
-- - 口座情報はリポジトリに置かない。管理画面「料金」から管理人だけが登録・変更する（private.settings の bank_account）
-- - 返信メール（銀行振込の案内）に自動で差し込む。未登録なら、管理画面は振込の案内を送れないようにする
-- - 申込完了の画面に出す文面（bank_transfer_info）も、登録した項目から自動で作る（同じ情報を 2 回入力しない）

create or replace function public.admin_get_bank_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value::jsonb from private.settings st where st.key = 'bank_account');
end;
$$;
revoke all on function public.admin_get_bank_account() from public, anon;
grant execute on function public.admin_get_bank_account() to authenticated;

-- p_account = null で削除。項目: bank_name, branch_name, account_type（普通／当座）, account_number（7 桁）, account_holder
create or replace function public.admin_set_bank_account(p_account jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bank text;
  v_branch text;
  v_type text;
  v_number text;
  v_holder text;
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_account is null or p_account = 'null'::jsonb then
    delete from private.settings where key in ('bank_account', 'bank_transfer_info');
    return null;
  end if;
  v_bank := btrim(coalesce(p_account ->> 'bank_name', ''));
  v_branch := btrim(coalesce(p_account ->> 'branch_name', ''));
  v_type := btrim(coalesce(p_account ->> 'account_type', ''));
  -- 全角数字・空白・ハイフンを許して、半角数字 7 桁にそろえる
  v_number := regexp_replace(translate(coalesce(p_account ->> 'account_number', ''), '０１２３４５６７８９', '0123456789'), '[\s\-ー－]', '', 'g');
  v_holder := btrim(coalesce(p_account ->> 'account_holder', ''));
  if v_bank = '' or v_branch = '' or v_holder = '' or length(v_bank) > 50 or length(v_branch) > 50 or length(v_holder) > 60 then
    raise exception 'invalid_text' using errcode = '22023';
  end if;
  if v_type not in ('普通', '当座') then
    raise exception 'invalid_type' using errcode = '22023';
  end if;
  if v_number !~ '^\d{7}$' then
    raise exception 'invalid_number' using errcode = '22023';
  end if;
  v := jsonb_build_object('bank_name', v_bank, 'branch_name', v_branch, 'account_type', v_type, 'account_number', v_number, 'account_holder', v_holder);
  insert into private.settings (key, value) values ('bank_account', v::text)
  on conflict (key) do update set value = excluded.value;
  insert into private.settings (key, value)
  values ('bank_transfer_info', format(E'銀行名：%s\n支店名：%s\n預金種別：%s\n口座番号：%s\n口座名義：%s', v_bank, v_branch, v_type, v_number, v_holder))
  on conflict (key) do update set value = excluded.value;
  return v;
end;
$$;
revoke all on function public.admin_set_bank_account(jsonb) from public, anon;
grant execute on function public.admin_set_bank_account(jsonb) to authenticated;
