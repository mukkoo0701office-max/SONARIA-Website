-- 申込の直後に支払う流れ（2026-11-29 運営者決定）
-- 設計: docs/payments/PAYMENTS_DESIGN.md「10. 申込の直後の支払い」
-- 方針:
--   - 運指・運弓と録音（料金マスタで計算できたもの。「その他の楽器」を含む録音は除く）は、受付時の計算を確定金額として自動で確定する
--   - カード: 受付関数がそのまま Stripe の決済画面を作り、お客さんを移動させる（管理人の案内は不要）
--   - 銀行振込（日本のみ）: 申込完了の画面に振込先・金額・期限を出す。着金の確認だけ管理人が記録する
--   - 振込先の口座情報はリポジトリに置かない（private.settings の bank_transfer_info。管理画面の「料金」で入力）
--   - 例外（ページ数違い・対応できない楽譜）は、管理画面から返金・差額の追加決済で対応する

-- ── 振込先（管理人だけが読み書き。お客さんには銀行振込の申込の完了時だけ受付関数が返す） ─────────
create or replace function public.admin_get_bank_info()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value from private.settings st where st.key = 'bank_transfer_info');
end;
$$;
revoke all on function public.admin_get_bank_info() from public, anon;
grant execute on function public.admin_get_bank_info() to authenticated;

create or replace function public.admin_set_bank_info(p_text text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_text, '')), '');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if v is not null and length(v) > 1000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  if v is null then
    delete from private.settings where key = 'bank_transfer_info';
  else
    insert into private.settings (key, value) values ('bank_transfer_info', v)
    on conflict (key) do update set value = excluded.value;
  end if;
  return v;
end;
$$;
revoke all on function public.admin_set_bank_info(text) from public, anon;
grant execute on function public.admin_set_bank_info(text) to authenticated;

-- ── 受付直後の自動確定と支払いの準備（受付関数からだけ呼ぶ） ───────────────
-- p_method: card / bank_transfer。p_pay_days: 振込の期限（日数）
-- 戻り値: { mode: 'card' | 'bank_transfer' | 'none', ... }。計算できない・対象外なら mode = 'none'（これまでどおり管理人が確定）
create or replace function private.prepare_payment_at_submit(p_receipt text, p_method text, p_pay_days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_total integer;
  v_currency text;
  v_pay public.payments;
  v_bank text;
  v_pay_by date;
begin
  select * into v_sub from public.submissions s where s.receipt_no = p_receipt for update;
  if not found or v_sub.kind not in ('bowing', 'recording') then
    return jsonb_build_object('mode', 'none');
  end if;
  -- 受付時の計算が成功していること（見積もり制・計算不可は対象外）
  if v_sub.server_quote is null or (v_sub.server_quote ->> 'ok') is distinct from 'true' then
    return jsonb_build_object('mode', 'none');
  end if;
  -- 「その他の楽器」（外注）を含む録音は見積もりから（2026-11-29 運営者決定）
  if exists (select 1 from jsonb_array_elements(coalesce(v_sub.server_quote -> 'lines', '[]'::jsonb)) l where l ->> 'item' = 'other') then
    return jsonb_build_object('mode', 'none');
  end if;
  v_total := (v_sub.server_quote ->> 'total')::int;
  v_currency := v_sub.server_quote ->> 'currency';
  if v_total is null or v_total < 50 or v_currency not in ('JPY', 'USD') then
    return jsonb_build_object('mode', 'none');
  end if;
  -- 銀行振込は日本（円）だけ。振込先が未設定なら自動にはしない（管理人の案内に戻す）
  if p_method = 'bank_transfer' then
    if v_currency <> 'JPY' then
      return jsonb_build_object('mode', 'none');
    end if;
    select st.value into v_bank from private.settings st where st.key = 'bank_transfer_info';
    if v_bank is null then
      return jsonb_build_object('mode', 'none');
    end if;
  elsif p_method <> 'card' then
    return jsonb_build_object('mode', 'none');
  end if;

  -- 受付時の計算を確定金額として自動で確定する（確定者は「自動」）
  update public.submissions s set
    confirmed_amount = v_total, confirmed_currency = v_currency, confirmed_at = now(),
    confirmed_snapshot = jsonb_build_object('amount', v_total, 'currency', v_currency, 'confirmed_at', now(), 'confirmed_by', 'auto',
                                            'server_quote', s.server_quote, 'region', s.region),
    payment_method = p_method, updated_at = now()
  where s.id = v_sub.id;

  if p_method = 'card' then
    insert into public.payments (submission_id, purpose, method, currency, amount, status, snapshot)
    values (v_sub.id, 'initial', 'card', v_currency, v_total, 'pending', jsonb_build_object('auto', true, 'server_quote', v_sub.server_quote))
    returning * into v_pay;
    return jsonb_build_object('mode', 'card', 'payment_id', v_pay.id, 'submission_id', v_sub.id, 'amount', v_total, 'currency', v_currency,
      'receipt_no', v_sub.receipt_no, 'kind', v_sub.kind, 'email', v_sub.contact_email, 'locale', v_sub.locale, 'page_locale', v_sub.payload ->> 'pageLocale');
  end if;

  v_pay_by := (now() at time zone 'Asia/Tokyo')::date + greatest(coalesce(p_pay_days, 7), 1);
  insert into public.payments (submission_id, purpose, method, currency, amount, status, notified_at, note, snapshot)
  values (v_sub.id, 'initial', 'bank_transfer', 'JPY', v_total, 'link_sent', now(), '申込完了の画面で振込先を案内（期限 ' || v_pay_by || '）',
          jsonb_build_object('auto', true, 'server_quote', v_sub.server_quote, 'pay_by', v_pay_by))
  returning * into v_pay;
  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_sub.id, 'invoiced', null, '申込完了の画面で振込先を案内', v_total,
          jsonb_build_object('method', 'bank_transfer', 'currency', 'JPY', 'payment_id', v_pay.id, 'pay_by', v_pay_by), true, gen_random_uuid());
  perform private.advance_status(v_sub.id, array['new'], 'awaiting_payment', '申込の完了時に振込先を案内');
  return jsonb_build_object('mode', 'bank_transfer', 'amount', v_total, 'currency', 'JPY', 'bank', v_bank, 'pay_by', v_pay_by);
end;
$$;
revoke all on function private.prepare_payment_at_submit(text, text, integer) from public, anon, authenticated;

-- 同じ申込の再送（通信の再試行）のときに、前回の支払いの続きを返す
create or replace function private.payment_for_receipt(p_receipt text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.method = 'card' and p.status = 'pending' and p.checkout_url is not null and (p.expires_at is null or p.expires_at > now())
        then jsonb_build_object('mode', 'card', 'checkout_url', p.checkout_url)
      when p.method = 'bank_transfer' and p.status = 'link_sent'
        then jsonb_build_object('mode', 'bank_transfer', 'amount', p.amount, 'currency', p.currency,
                                'bank', (select st.value from private.settings st where st.key = 'bank_transfer_info'), 'pay_by', p.snapshot ->> 'pay_by')
      else jsonb_build_object('mode', 'none') end
    from public.submissions s join public.payments p on p.submission_id = s.id
    where s.receipt_no = p_receipt and p.purpose = 'initial'
    order by p.created_at desc limit 1), jsonb_build_object('mode', 'none'));
$$;
revoke all on function private.payment_for_receipt(text) from public, anon, authenticated;

-- ── 差額の追加決済（管理人の操作。admin-checkout から呼ぶ） ─────────────────
create or replace function private.prepare_additional_payment(p_submission uuid, p_user uuid, p_amount integer, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_pay public.payments;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_sub from public.submissions s where s.id = p_submission for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_sub.confirmed_currency is null then
    raise exception 'amount_not_confirmed' using errcode = '22023';
  end if;
  if p_amount is null or p_amount < 50 or p_amount > 100000000 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  insert into public.payments (submission_id, purpose, method, currency, amount, status, note, snapshot, created_by)
  values (p_submission, 'additional', 'card', v_sub.confirmed_currency, p_amount, 'pending', nullif(left(coalesce(p_note, ''), 2000), ''),
          jsonb_build_object('additional', true, 'note', p_note), p_user)
  returning * into v_pay;
  return jsonb_build_object('payment_id', v_pay.id, 'submission_id', v_sub.id, 'amount', v_pay.amount, 'currency', v_pay.currency,
    'receipt_no', v_sub.receipt_no, 'kind', v_sub.kind, 'email', v_sub.contact_email, 'locale', v_sub.locale,
    'page_locale', v_sub.payload ->> 'pageLocale', 'additional', true);
end;
$$;
revoke all on function private.prepare_additional_payment(uuid, uuid, integer, text) from public, anon, authenticated;

-- 返金の対象（管理人の操作。Stripe の返金は admin-checkout が行い、記録は Webhook の charge.refunded で入る）
create or replace function private.refundable_card_payment(p_payment uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_pay from public.payments p where p.id = p_payment;
  if not found or v_pay.method <> 'card' or v_pay.stripe_payment_intent is null
     or v_pay.status not in ('paid', 'overpaid', 'underpaid', 'partially_refunded') then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  return jsonb_build_object('intent', v_pay.stripe_payment_intent,
    'refundable', coalesce(v_pay.received_amount, v_pay.amount) - v_pay.refunded_amount, 'currency', v_pay.currency);
end;
$$;
revoke all on function private.refundable_card_payment(uuid, uuid) from public, anon, authenticated;

-- 受付関数で Stripe のセッションを作れなかったときの取り消し（管理人の確認を経ない自動の請求だけ）
create or replace function private.cancel_auto_payment(p_payment uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.payments p set status = 'cancelled', updated_at = now(),
    note = left(concat_ws(' / ', p.note, '決済画面を作れなかったため取り消し（管理人が決済リンクを作り直す）'), 2000)
  where p.id = p_payment and p.method = 'card' and p.status = 'pending' and p.stripe_session_id is null and (p.snapshot ->> 'auto') = 'true';
$$;
revoke all on function private.cancel_auto_payment(uuid) from public, anon, authenticated;
