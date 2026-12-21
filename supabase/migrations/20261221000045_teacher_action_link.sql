-- ホームの「やること」と通知メールの講師の申請を、その講師の画面（/admin/teachers/?id=…）で開く（2026-12-21）
-- これまでは講師の画面の入口（'/admin/teachers/'）だけで、どの講師かが分からなかった。
-- 20261214000037_ad_standalone.sql の public.admin_next_actions() と同じ中身で、teacher_new の行き先だけを差し替える。
-- データは変えない（関数の置き換えだけ）。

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
               else e.j
             end as j
        from jsonb_array_elements(coalesce(private.admin_next_actions_base(), '[]'::jsonb)) as e(j)
        left join lateral (
          select s.id from public.submissions s
           where e.j ->> 'code' = 'teacher_new' and s.kind = 'teacher_application' and s.receipt_no = e.j ->> 'ref'
           limit 1
        ) t on true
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
    ) y
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
