-- フォーム内でカードを入力して、申込と同時に支払いを終える（2026-11-29 運営者決定）
-- 設計: docs/payments/PAYMENTS_DESIGN.md「11. フォーム内のカード入力」
-- - Stripe の PaymentIntent を受付関数が作り、画面（Stripe.js の Payment Element）が確定させる。カード番号は SONARIA のサーバーを通らない
-- - 入金の記録は Webhook（payment_intent.succeeded）。Checkout（リンク）の流れは管理人の操作（作り直し・差額）として残す

-- 決済 ID を記録して、案件を「入金待ち」へ（PaymentIntent 用。Checkout は attach_checkout）
create or replace function private.attach_intent(p_payment uuid, p_intent text)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
begin
  update public.payments p set stripe_payment_intent = p_intent, updated_at = now()
  where p.id = p_payment and p.status = 'pending' and p.stripe_payment_intent is null and p.stripe_session_id is null
  returning * into v_pay;
  if v_pay.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_pay.submission_id, 'invoiced', null, '申込フォームでカード決済を開始', v_pay.amount,
          jsonb_build_object('method', 'card', 'currency', v_pay.currency, 'payment_id', v_pay.id, 'flow', 'inline'), true, gen_random_uuid());
  perform private.advance_status(v_pay.submission_id, array['new'], 'awaiting_payment', '申込フォームでカード決済を開始');
  return v_pay;
end;
$$;
revoke all on function private.attach_intent(uuid, text) from public, anon, authenticated;

-- Stripe で作れなかったときの取り消し。原因（Stripe のエラー文）を記録に残す（秘密情報は含まない）
drop function if exists private.cancel_auto_payment(uuid);
create or replace function private.cancel_auto_payment(p_payment uuid, p_reason text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.payments p set status = 'cancelled', updated_at = now(),
    note = left(concat_ws(' / ', p.note, '決済を開始できなかったため取り消し（管理人が決済リンクを作り直す）', nullif(left(coalesce(p_reason, ''), 300), '')), 2000)
  where p.id = p_payment and p.method = 'card' and p.status = 'pending' and p.stripe_session_id is null and p.stripe_payment_intent is null
    and (p.snapshot ->> 'auto') = 'true';
$$;
revoke all on function private.cancel_auto_payment(uuid, text) from public, anon, authenticated;

-- 同じ申込の再送: フォーム内の決済（PaymentIntent）なら決済 ID を返す（client_secret は保存せず、関数が Stripe から取り直す）
create or replace function private.payment_for_receipt(p_receipt text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.method = 'card' and p.status = 'pending' and p.stripe_payment_intent is not null and p.stripe_session_id is null
        then jsonb_build_object('mode', 'card_intent', 'intent', p.stripe_payment_intent, 'amount', p.amount, 'currency', p.currency)
      when p.method = 'card' and p.status in ('paid', 'overpaid') and p.stripe_session_id is null
        then jsonb_build_object('mode', 'paid')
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

-- 決済リンクの作り直し: 古い未払いの請求（Checkout・フォーム内の決済の両方）を返して、関数が Stripe でも無効にする
create or replace function private.prepare_card_payment(p_submission uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_stale text[];
  v_pay public.payments;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_sub from public.submissions s where s.id = p_submission for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_sub.confirmed_amount is null or v_sub.confirmed_currency is null then
    raise exception 'amount_not_confirmed' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments p where p.submission_id = p_submission and p.purpose = 'initial'
             and p.status in ('paid', 'overpaid', 'partially_refunded', 'disputed')) then
    raise exception 'already_paid' using errcode = '22023';
  end if;

  -- Checkout のセッション（cs_）とフォーム内の決済（pi_）の両方を、関数の側で Stripe でも無効にする
  select coalesce(array_agg(coalesce(p.stripe_session_id, p.stripe_payment_intent)) filter (where coalesce(p.stripe_session_id, p.stripe_payment_intent) is not null), '{}') into v_stale
  from public.payments p
  where p.submission_id = p_submission and p.method = 'card' and p.status in ('pending', 'link_sent');
  update public.payments p set status = 'cancelled', updated_at = now(),
    note = left(concat_ws(' / ', p.note, '新しい決済リンクの作成により取り消し'), 2000)
  where p.submission_id = p_submission and p.method = 'card' and p.status in ('pending', 'link_sent');

  insert into public.payments (submission_id, purpose, method, currency, amount, status, snapshot, created_by)
  values (p_submission, 'initial', 'card', v_sub.confirmed_currency, v_sub.confirmed_amount, 'pending',
          coalesce(v_sub.confirmed_snapshot, '{}'::jsonb), p_user)
  returning * into v_pay;

  return jsonb_build_object(
    'payment_id', v_pay.id, 'amount', v_pay.amount, 'currency', v_pay.currency,
    'receipt_no', v_sub.receipt_no, 'kind', v_sub.kind, 'email', v_sub.contact_email, 'locale', v_sub.locale,
    'page_locale', v_sub.payload ->> 'pageLocale', 'stale_sessions', to_jsonb(v_stale));
end;
$$;
revoke all on function private.prepare_card_payment(uuid, uuid) from public, anon, authenticated;

-- 決済の無効化: Checkout はセッション ID、フォーム内の決済は決済 ID を返す
create or replace function private.cancel_card_payment(p_payment uuid, p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session text;
begin
  if not exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  update public.payments p set status = 'cancelled', updated_at = now(),
    note = left(concat_ws(' / ', p.note, '管理人がリンクを無効化'), 2000)
  where p.id = p_payment and p.method = 'card' and p.status in ('pending', 'link_sent')
  returning coalesce(p.stripe_session_id, p.stripe_payment_intent) into v_session;
  if not found then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  return v_session;
end;
$$;
revoke all on function private.cancel_card_payment(uuid, uuid) from public, anon, authenticated;

-- Webhook の反映: フォーム内の決済（payment_intent.succeeded / canceled）は決済 ID で探す
create or replace function private.stripe_apply(
  p_event_id text, p_type text, p_kind text,
  p_session text, p_intent text, p_amount integer, p_currency text, p_refunded integer, p_dispute_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
  v_status text;
  v_note text;
  v_result text := 'applied';
begin
  -- 同じ通知の再送は 1 回だけ処理する
  insert into private.stripe_events (id, type) values (p_event_id, p_type) on conflict (id) do nothing;
  if not found then
    return 'duplicate';
  end if;

  if p_kind = 'paid' then
    -- Checkout はセッション ID、フォーム内のカード入力（PaymentIntent）は決済 ID で探す
    if p_session is not null then
      select * into v_pay from public.payments p where p.stripe_session_id = p_session for update;
    else
      select * into v_pay from public.payments p where p.stripe_payment_intent = p_intent for update;
    end if;
    if v_pay.id is null then
      v_result := 'unknown';
    elsif v_pay.status in ('paid', 'overpaid', 'underpaid', 'partially_refunded', 'refunded', 'disputed') then
      v_result := 'ignored';
    else
      v_status := case when p_currency <> v_pay.currency then 'paid'
                       when p_amount = v_pay.amount then 'paid'
                       when p_amount < v_pay.amount then 'underpaid' else 'overpaid' end;
      v_note := concat_ws(' / ',
        case when p_currency <> v_pay.currency or p_amount <> v_pay.amount then '要確認: Stripe の金額・通貨が請求と違う' end,
        case when v_pay.status in ('cancelled', 'expired') then '要確認: 取り消し後に支払われた（返金を検討）' end);
      update public.payments p set status = v_status, received_amount = p_amount, paid_at = now(),
        stripe_payment_intent = coalesce(p_intent, p.stripe_payment_intent), updated_at = now(),
        note = case when v_note = '' then p.note else left(concat_ws(' / ', p.note, v_note), 2000) end
      where p.id = v_pay.id returning * into v_pay;
      insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
      values (v_pay.submission_id, 'paid', null, nullif(coalesce('カード決済（Stripe）' || case when v_note <> '' then ' / ' || v_note else '' end, ''), ''),
              p_amount, jsonb_build_object('method', 'card', 'currency', p_currency, 'payment_id', v_pay.id, 'event', p_event_id), true, gen_random_uuid());
      if v_status in ('paid', 'overpaid') and v_pay.purpose = 'initial' then
        perform private.advance_status(v_pay.submission_id, array['new', 'scheduling', 'quoted', 'awaiting_payment'], 'paid', 'カード決済の入金（Stripe）');
      end if;
    end if;

  elsif p_kind in ('failed', 'expired') then
    update public.payments p set status = p_kind, updated_at = now()
    where ((p_session is not null and p.stripe_session_id = p_session) or (p_session is null and p.stripe_payment_intent = p_intent))
      and p.status in ('pending', 'link_sent');
    if not found then v_result := 'ignored'; end if;

  elsif p_kind = 'refund' then
    select * into v_pay from public.payments p where p.stripe_payment_intent = p_intent for update;
    if not found then
      v_result := 'unknown';
    else
      update public.payments p set refunded_amount = greatest(p.refunded_amount, p_refunded),
        status = case when greatest(p.refunded_amount, p_refunded) >= coalesce(p.received_amount, p.amount) then 'refunded' else 'partially_refunded' end,
        updated_at = now()
      where p.id = v_pay.id returning * into v_pay;
      insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
      values (v_pay.submission_id, 'refunded', null, 'カードの返金（Stripe）', p_refunded,
              jsonb_build_object('method', 'card', 'currency', v_pay.currency, 'payment_id', v_pay.id, 'event', p_event_id), true, gen_random_uuid());
    end if;

  elsif p_kind = 'dispute' then
    select * into v_pay from public.payments p where p.stripe_payment_intent = p_intent for update;
    if not found then
      v_result := 'unknown';
    else
      -- チャージバック: 申し立て中は「チャージバック」。勝てば入金済みに戻し、負ければ返金済み扱い
      update public.payments p set
        status = case when p_dispute_status = 'won' then (case when p.refunded_amount > 0 then 'partially_refunded' else 'paid' end)
                      when p_dispute_status = 'lost' then 'refunded'
                      else 'disputed' end,
        refunded_amount = case when p_dispute_status = 'lost' then coalesce(p.received_amount, p.amount) else p.refunded_amount end,
        note = left(concat_ws(' / ', p.note, 'チャージバック: ' || coalesce(p_dispute_status, '')), 2000),
        updated_at = now()
      where p.id = v_pay.id returning * into v_pay;
      insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
      values (v_pay.submission_id, 'other', null, 'チャージバック（Stripe）: ' || coalesce(p_dispute_status, ''), null,
              jsonb_build_object('method', 'card', 'payment_id', v_pay.id, 'event', p_event_id), true, gen_random_uuid());
    end if;
  else
    v_result := 'ignored';
  end if;

  update private.stripe_events set result = v_result where id = p_event_id;
  return v_result;
end;
$$;
revoke all on function private.stripe_apply(text, text, text, text, text, integer, text, integer, text) from public, anon, authenticated;
