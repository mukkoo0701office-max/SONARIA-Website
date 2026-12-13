-- 管理画面「広告枠の数字」で、広告枠ごとの行に事業者名と分野を出す（ID だけでは誰の枠か分からないため）
-- あわせて、広告枠ごとの数字も前月と今月に絞る（分野ごとの数字と同じ範囲）
-- 関数の置き換えだけ。表・データは変えない
-- 設計: docs/payments/ADVISORY_DESIGN.md
create or replace function public.admin_ad_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_this date := date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
  v_prev date := (date_trunc('month', now() at time zone 'Asia/Tokyo') - interval '1 month')::date;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'thisMonth', v_this, 'prevMonth', v_prev,
    'categories', coalesce((select jsonb_agg(jsonb_build_object('month', m.month, 'category', m.category, 'served', m.served, 'direct', m.direct)
                       order by m.month desc, m.category) from public.ad_monthly m where m.month in (v_this, v_prev)), '[]'::jsonb),
    'placements', coalesce((select jsonb_agg(jsonb_build_object('month', s.month, 'placementId', s.placement_id, 'impressions', s.impressions, 'clicks', s.clicks,
                                                                'businessName', c.business_name, 'category', a.category)
                       order by s.month desc, a.category, c.business_name)
                     from public.ad_placement_monthly s
                     join public.ad_placements a on a.id = s.placement_id
                     join public.advisory_contracts c on c.id = a.contract_id
                     where s.month in (v_this, v_prev)), '[]'::jsonb),
    'config', (select jsonb_build_object('unitPerMille', c.ad_unit_per_mille, 'monthlyCap', c.ad_monthly_cap) from public.advisory_config c where c.id = 1),
    -- AdSense の実績は API が未接続のため返さない（推定の数字を作らない）
    'adsense', jsonb_build_object('connected', false));
end;
$$;
revoke all on function public.admin_ad_stats() from public, anon;
grant execute on function public.admin_ad_stats() to authenticated;
