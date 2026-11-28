-- カード決済（Stripe）の記録（決済導入 Phase 3）
-- 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」
-- 方針:
--   - 決済リンク（Checkout Session）は案件の確定金額で作る。1 回の請求 = payments の 1 行（method = card）
--   - 入金済みの判定は Stripe の Webhook だけで行う（支払い後の戻り先ページでは判定しない）
--   - 同じ通知の再送は、通知 ID で 1 回だけ処理する（private.stripe_events）
--   - 金額が請求と違う・取り消し後に支払われた、などは記録したうえで管理人に「要確認」として残す
--   - これらの関数は Edge Function（admin-checkout・stripe-webhook）からだけ呼ぶ。API には出さない（private スキーマ）

create table private.stripe_events (
  id text primary key,                 -- Stripe の通知 ID（evt_…）
  type text not null,
  result text,
  received_at timestamptz not null default now()
);

-- ── 決済リンクの準備（管理人の操作。Edge Function が管理人であることを確かめてから呼ぶ） ─────────
-- 未払いの古いカード請求を取り消し、その Stripe のセッション ID を返す（関数側で Stripe でも失効させる）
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

  select coalesce(array_agg(p.stripe_session_id) filter (where p.stripe_session_id is not null), '{}') into v_stale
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

-- Stripe でセッションを作れたら、リンクを記録して案件を「入金待ち」へ
create or replace function private.attach_checkout(p_payment uuid, p_session text, p_url text, p_expires timestamptz, p_user uuid)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments;
begin
  update public.payments p set stripe_session_id = p_session, checkout_url = p_url, expires_at = p_expires, updated_at = now()
  where p.id = p_payment and p.status = 'pending' returning * into v_pay;
  if v_pay.id is null then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_pay.submission_id, 'invoiced', p_user, '決済リンクを作成', v_pay.amount,
          jsonb_build_object('method', 'card', 'currency', v_pay.currency, 'payment_id', v_pay.id), true, gen_random_uuid());
  -- 状態の自動変更（20261129000006 の private.advance_status を使う）
  perform private.advance_status(v_pay.submission_id, array['new', 'scheduling', 'quoted'], 'awaiting_payment', '決済リンクを作成');
  return v_pay;
end;
$$;
revoke all on function private.attach_checkout(uuid, text, text, timestamptz, uuid) from public, anon, authenticated;

-- 決済リンクを無効にする（管理人の操作）。Stripe のセッション ID を返す（関数側で失効させる）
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
  returning p.stripe_session_id into v_session;
  if not found then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  return v_session;
end;
$$;
revoke all on function private.cancel_card_payment(uuid, uuid) from public, anon, authenticated;

-- ── Webhook の反映 ───────────────────────────────────────
-- 戻り値: applied / duplicate / unknown / ignored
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
    select * into v_pay from public.payments p where p.stripe_session_id = p_session for update;
    if not found then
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
    where p.stripe_session_id = p_session and p.status in ('pending', 'link_sent');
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
