-- ホームページ制作の申込で、銀行振込（後払いもできる）を選べるようにする（2026-12-25 運営者の依頼。docs/decisions/0036）
--
-- これまで（20261210000026）は Web 制作だけカードのみだった。振込先の登録・振込案内・着金・返金の記録は、
-- 運指・運弓と録音で使っている仕組み（20261129000006・20261201000018）をそのまま使う。
--
-- 流れ:
--   カード  : 申込（仮受付 7 日）→ ヒアリング・範囲の確認 → 決済リンク → 入金で正式受付 → 制作（変わらない）
--   銀行振込: 申込（仮受付 7 日）→ ヒアリング・範囲の確認 → 管理人が「銀行振込で受け付ける」→ 正式受付（期限切れにならない）
--             → 制作（入金の前に始められる）→ 振込先の案内（期限つき）→ 着金の記録
--
-- この移行がすること: 関数の置き換え・関数の追加・「やること」の文言 2 行の追加だけ。
-- 既存の行（申込・枠・請求）は変えない。消すもの（DROP・DELETE・列の変更）は無い。振込先そのものはここに書かない

-- ── 申込の受付: 選んだ支払い方法を案件に入れる ─────────────────────────
-- 20261210000026 の定義と違うのは payment_method の行だけ
create or replace function private.accept_web_order(
  p_ip text, p_key uuid, p_name text, p_email text, p_payload jsonb, p_max_per_hour integer,
  p_expected_tier text, p_expected_price integer, p_test boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign public.web_campaigns;
  v_tier public.web_campaign_tiers;
  v_sub public.submissions;
  v_slot public.web_campaign_slots;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_result text;
  v_receipt text;
begin
  -- 同じ送信 ID の再送（通信の再試行）: 最初の受付の内容を返す
  select * into v_sub from public.submissions s where s.idempotency_key = p_key;
  if found then
    select * into v_slot from public.web_campaign_slots w where w.submission_id = v_sub.id;
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    return jsonb_build_object('result', 'duplicate', 'receipt_no', v_sub.receipt_no, 'tier', v_slot.tier_id, 'label_ja', v_tier.label_ja,
      'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
  end if;

  -- 送信回数（断った申込も数える。二重申込の確かめを総当たりで使わせない）
  if not private.rate_ok_ns(p_ip, 'web_order', p_max_per_hour) then
    return jsonb_build_object('result', 'rate_limited');
  end if;

  -- キャンペーンの行をロックする（同時の申込はここで順番待ちになる）
  select * into v_campaign from public.web_campaigns c where c.id = private.web_campaign_id() for update;
  if not found or v_campaign.status <> 'open' then
    return jsonb_build_object('result', 'paused');
  end if;

  -- 期限を過ぎた仮受付を先に戻す（定期処理が遅れても、空いた枠を次の申込者に引き継ぐ）
  perform private.web_campaign_expire();

  if not coalesce(p_test, false) and exists (
    select 1 from public.web_campaign_slots w where w.email_norm = v_email and w.status in ('held', 'confirmed') and not w.is_test
  ) then
    return jsonb_build_object('result', 'duplicate_email');
  end if;

  select * into v_tier from private.web_current_tier(v_campaign.id);
  if v_tier.id is null then
    return jsonb_build_object('result', 'closed');
  end if;
  -- 表示した価格とサーバーで確定する価格が違えば、申込を作らない
  if v_tier.id is distinct from p_expected_tier or v_tier.price_jpy is distinct from p_expected_price then
    return jsonb_build_object('result', 'price_changed', 'tier', v_tier.id, 'label_ja', v_tier.label_ja, 'price_jpy', v_tier.price_jpy);
  end if;

  select a.result, a.receipt_no into v_result, v_receipt
  from private.accept_submission(p_ip, p_key, 'web_order', 'ja', p_name, p_email, p_payload, null, p_max_per_hour) a;
  if v_result = 'rate_limited' then
    return jsonb_build_object('result', 'rate_limited');
  end if;
  select * into v_sub from public.submissions s where s.receipt_no = v_receipt;
  if v_result = 'duplicate' then
    -- 同じ送信 ID が同時に届いた場合（先に保存された方の内容を返す。段階の名前は枠の段階から引く）
    select * into v_slot from public.web_campaign_slots w where w.submission_id = v_sub.id;
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    return jsonb_build_object('result', 'duplicate', 'receipt_no', v_sub.receipt_no, 'tier', v_slot.tier_id, 'label_ja', v_tier.label_ja,
      'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
  end if;

  insert into public.web_campaign_slots (submission_id, tier_id, price_jpy, email_norm, status, held_until, is_test)
  values (v_sub.id, v_tier.id, v_tier.price_jpy, v_email, 'held', now() + make_interval(days => v_campaign.hold_days), coalesce(p_test, false))
  returning * into v_slot;

  -- Web 制作は日本国内・円だけ。支払い方法は申込で選んだもの（無い・知らない値はカード）。テスト送信の印もここで付ける（受付関数の mark_test より前に、枠と申込の印をそろえる）
  update public.submissions s set region = 'jp', currency = 'JPY',
    payment_method = case when p_payload #>> '{webOrder,payment}' = 'bank_transfer' then 'bank_transfer' else 'card' end,
    is_test = s.is_test or coalesce(p_test, false), updated_at = now()
  where s.id = v_sub.id;

  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_sub.id, 'other', null,
          '仮受付（' || v_tier.label_ja || ' ' || to_char(v_tier.price_jpy, 'FM999,999,999') || '円・期限 '
            || to_char(v_slot.held_until at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') || '）',
          v_tier.price_jpy, jsonb_build_object('web_slot', v_slot.id, 'tier', v_tier.id, 'held_until', v_slot.held_until), true, gen_random_uuid());

  return jsonb_build_object('result', 'accepted', 'receipt_no', v_sub.receipt_no, 'tier', v_tier.id, 'label_ja', v_tier.label_ja,
    'price_jpy', v_slot.price_jpy, 'held_until', v_slot.held_until);
exception
  when unique_violation then
    -- 同じメールの申込が同時に届いた場合（一意の索引で止まる）。この関数の中で保存したものは取り消される
    return jsonb_build_object('result', 'duplicate_email');
end;
$$;
revoke all on function private.accept_web_order(text, uuid, text, text, jsonb, integer, text, integer, boolean) from public, anon, authenticated;

-- ── 支払いの制約（トリガーの中身の置き換え） ─────────────────────────
-- 1) 銀行振込の請求は、枠が正式受付（または納品済み）のときだけ作れる
-- 2) カードの初回の請求は、枠が仮受付（期限内）か、正式受付（後払い）のときだけ作れる
-- 3) 初回の請求の金額は、どちらの方法でも枠の価格（円）だけ
-- 4) 片方の未払いの請求が残っている間は、もう片方を作れない（二重に支払われないように。先に取り消してもらう）
create or replace function private.web_payment_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_slot public.web_campaign_slots;
begin
  select s.kind into v_kind from public.submissions s where s.id = new.submission_id;
  if v_kind is distinct from 'web_order' then
    return new;
  end if;
  if tg_op = 'INSERT' and new.purpose = 'initial' then
    select * into v_slot from public.web_campaign_slots w where w.submission_id = new.submission_id;
    if new.method = 'bank_transfer' then
      -- 先に「銀行振込で受け付ける」（正式受付）を済ませる。仮受付のまま案内すると、振り込んだあとに枠が期限切れになることがあるため
      if v_slot.id is null or v_slot.status not in ('confirmed', 'consumed') then
        raise exception 'web_slot_not_accepted' using errcode = '22023';
      end if;
      if exists (select 1 from public.payments p where p.submission_id = new.submission_id and p.purpose = 'initial' and p.method = 'card' and p.status in ('pending', 'link_sent')) then
        raise exception 'open_card_link' using errcode = '22023';
      end if;
    elsif v_slot.id is null
       or not ((v_slot.status = 'held' and v_slot.held_until > now()) or v_slot.status in ('confirmed', 'consumed')) then
      -- 後払いで正式受付になったあとに、カードへ変えることもできる（支払い済みなら、請求を作る関数が already_paid で断る）
      raise exception 'web_slot_not_held' using errcode = '22023';
    elsif new.method = 'card' and exists (select 1 from public.payments p where p.submission_id = new.submission_id and p.purpose = 'initial' and p.method = 'bank_transfer' and p.status in ('pending', 'link_sent', 'underpaid')) then
      raise exception 'open_bank_notice' using errcode = '22023';
    end if;
    if new.currency <> 'JPY' or new.amount <> v_slot.price_jpy then
      raise exception 'web_price_mismatch' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.web_payment_guard() from public, anon, authenticated;

-- 入金の記録: 正式受付・納品済み（後払い）への入金は「要確認」にしない
create or replace function private.web_slot_on_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_tier public.web_campaign_tiers;
  v_used integer;
begin
  if new.purpose <> 'initial' or new.status not in ('paid', 'overpaid') or old.status in ('paid', 'overpaid') then
    return new;
  end if;
  select * into v_slot from public.web_campaign_slots w where w.submission_id = new.submission_id for update;
  if v_slot.id is null then
    return new;
  end if;
  if v_slot.status = 'held' then
    select * into v_tier from public.web_campaign_tiers t where t.id = v_slot.tier_id;
    -- 期限を過ぎてからの支払いは、その間に枠が次の申込者に移っていなければ正式受付にする
    select coalesce(c.confirmed, 0) + coalesce(c.pending, 0) into v_used from private.web_tier_counts(v_tier.campaign) c where c.tier_id = v_tier.id;
    if v_slot.held_until > now() or v_tier.capacity is null or coalesce(v_used, 0) < v_tier.capacity then
      update public.web_campaign_slots w set status = 'confirmed', updated_at = now() where w.id = v_slot.id;
      return new;
    end if;
  end if;
  -- 後払いでは、正式受付・納品済みのあとに入金があるのがふつう。枠の状態はそのままにする
  if v_slot.status not in ('confirmed', 'consumed') then
    insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
    values (new.submission_id, 'other', null,
            '要確認: 枠が仮受付ではない状態（' || v_slot.status || '）で支払われました。枠の状態を確かめ、必要なら返金してください',
            jsonb_build_object('web_slot', v_slot.id, 'payment_id', new.id), true, gen_random_uuid());
  end if;
  return new;
end;
$$;
revoke all on function private.web_slot_on_payment() from public, anon, authenticated;

-- ── 銀行振込で受け付ける（後払いの正式受付。管理画面の「枠」の欄） ─────────────
-- 仮受付（期限内）で、範囲の確認が済んだ申込だけ。枠を正式受付にし、入金の前でも制作を始められるようにする。
-- 振込先はここでは案内しない（返信「銀行振込の案内」で、登録済みの振込先を申し込んだ人にだけ送る）。
-- カードから変えた案件は、カードの支払い期限を消し、「入金待ち」を「見積もり提示済み」に戻す（後払いなので、入金を待たずに制作へ進む）
create or replace function public.admin_web_slot_accept_bank(p_slot uuid, p_note text default null)
returns public.web_campaign_slots
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_sub public.submissions;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_slot from public.web_campaign_slots w where w.id = p_slot for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_slot.status <> 'held' or v_slot.held_until <= now() then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  select * into v_sub from public.submissions s where s.id = v_slot.submission_id for update;
  if v_sub.confirmed_amount is null then
    raise exception 'amount_not_confirmed' using errcode = '22023';
  end if;
  -- 使える決済リンクが残っていると二重に支払われることがある。先に無効にしてもらう
  if exists (select 1 from public.payments p where p.submission_id = v_sub.id and p.purpose = 'initial' and p.method = 'card' and p.status in ('pending', 'link_sent')) then
    raise exception 'open_card_link' using errcode = '22023';
  end if;
  update public.web_campaign_slots w set status = 'confirmed', updated_at = now() where w.id = p_slot returning * into v_slot;
  update public.submissions s set payment_method = 'bank_transfer', updated_at = now(),
    status = case when s.status = 'awaiting_payment' then 'quoted' else s.status end,
    admin_data = case when jsonb_typeof(s.admin_data -> 'payment') = 'object'
      then s.admin_data || jsonb_build_object('payment', ((s.admin_data -> 'payment') - 'dueDate' - 'dueTime') || '{"status": "unbilled"}'::jsonb)
      else s.admin_data end
  where s.id = v_sub.id;
  if v_sub.status = 'awaiting_payment' then
    insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
    values (v_sub.id, 'awaiting_payment', 'quoted', '銀行振込（後払い）に変えたため、入金待ちを解除', auth.uid());
  end if;
  insert into public.case_activities (submission_id, kind, recorded_by, note, amount, data, important, request_id)
  values (v_sub.id, 'other', auth.uid(),
          concat_ws(' / ', '銀行振込（後払い）で正式受付', nullif(left(coalesce(p_note, ''), 500), '')), v_slot.price_jpy,
          jsonb_build_object('web_slot', v_slot.id, 'status', 'confirmed', 'method', 'bank_transfer'), true, gen_random_uuid());
  return v_slot;
end;
$$;
revoke all on function public.admin_web_slot_accept_bank(uuid, text) from public, anon;
grant execute on function public.admin_web_slot_accept_bank(uuid, text) to authenticated;

-- ── 枠の状態の変更: キャンセルのときも、未払いの請求を取り消す ───────────────
create or replace function public.admin_web_slot_set_status(p_slot uuid, p_status text, p_note text default null)
returns public.web_campaign_slots
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.web_campaign_slots;
  v_note text := nullif(btrim(left(coalesce(p_note, ''), 500)), '');
  v_label text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_slot from public.web_campaign_slots w where w.id = p_slot for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not ((v_slot.status = 'held' and p_status = 'withdrawn')
          or (v_slot.status = 'confirmed' and p_status in ('cancelled', 'consumed'))) then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if p_status in ('withdrawn', 'cancelled') and v_note is null then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.web_campaign_slots w set status = p_status, updated_at = now() where w.id = p_slot returning * into v_slot;
  -- 未払いの請求も取り消す（後払いの正式受付のあとのキャンセルを含む）。完了（consumed）のときは、これから払ってもらう請求なので残す
  if p_status in ('withdrawn', 'cancelled') then
    update public.payments p set status = 'cancelled', updated_at = now(),
      note = left(concat_ws(' / ', p.note, case p_status when 'withdrawn' then '枠の辞退により取り消し' else '枠のキャンセルにより取り消し' end), 2000)
    where p.submission_id = v_slot.submission_id and p.purpose = 'initial' and p.status in ('pending', 'link_sent');
  end if;
  v_label := case p_status when 'withdrawn' then '辞退（枠を戻しました）' when 'cancelled' then 'キャンセル（枠を戻しました。返金は別に行う）' else '完了・制作開始後の取りやめ（人数に数えたまま）' end;
  insert into public.case_activities (submission_id, kind, recorded_by, note, data, important, request_id)
  values (v_slot.submission_id, case when p_status = 'consumed' then 'completed' else 'cancelled' end, auth.uid(),
          concat_ws(' / ', v_label, v_note), jsonb_build_object('web_slot', v_slot.id, 'status', p_status), true, gen_random_uuid());
  return v_slot;
end;
$$;
revoke all on function public.admin_web_slot_set_status(uuid, text, text) from public, anon;
grant execute on function public.admin_web_slot_set_status(uuid, text, text) to authenticated;

-- ── 後払いの案件か（ホームページ制作・銀行振込・正式受付が済んだもの） ─────────────
create or replace function private.web_pay_later(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.submissions s join public.web_campaign_slots w on w.submission_id = s.id
    where s.id = p_id and s.kind = 'web_order' and s.payment_method = 'bank_transfer' and w.status in ('confirmed', 'consumed'));
$$;
revoke all on function private.web_pay_later(uuid) from public, anon, authenticated;

-- 案件の更新（20261128000005 の定義と違うのは、後払いの例外の 1 行だけ）
create or replace function public.admin_update_submission(p_id uuid, p_patch jsonb, p_note text default null)
returns public.submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.submissions;
  v_old_status text;
  v_new_status text;
  v_amount integer;
  v_currency text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  select s.status, s.confirmed_amount, s.confirmed_currency into v_old_status, v_amount, v_currency
  from public.submissions s where s.id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_new_status := coalesce(p_patch ->> 'status', v_old_status);

  -- 確定金額のある案件は、入金の確認が済むまで「入金済み」「制作中」に進めない。
  -- 例外: ホームページ制作で、銀行振込（後払い）の正式受付が済んだ案件は、入金の前でも「制作中」にできる
  if v_new_status is distinct from v_old_status and v_new_status in ('paid', 'in_progress') and v_amount is not null
     and private.paid_total(p_id, v_currency) < v_amount
     and not (v_new_status = 'in_progress' and private.web_pay_later(p_id)) then
    raise exception 'payment_required' using errcode = '22023';
  end if;

  update public.submissions s set
    status = v_new_status,
    read_at = case when p_patch ? 'read' then (case when (p_patch ->> 'read')::boolean then coalesce(s.read_at, now()) else null end) else s.read_at end,
    replied_at = case when p_patch ? 'replied' then (case when (p_patch ->> 'replied')::boolean then coalesce(s.replied_at, now()) else null end) else s.replied_at end,
    admin_note = case when p_patch ? 'admin_note' then left(p_patch ->> 'admin_note', 10000) else s.admin_note end,
    admin_data = case when jsonb_typeof(p_patch -> 'admin_data') = 'object' then s.admin_data || (p_patch -> 'admin_data') else s.admin_data end,
    updated_at = now()
  where s.id = p_id
  returning * into v_row;

  if v_new_status is distinct from v_old_status then
    insert into public.submission_events (submission_id, from_status, to_status, note, changed_by)
    values (p_id, v_old_status, v_new_status, nullif(left(coalesce(p_note, ''), 2000), ''), auth.uid());
  end if;

  return v_row;
end;
$$;
revoke all on function public.admin_update_submission(uuid, jsonb, text) from public, anon;
grant execute on function public.admin_update_submission(uuid, jsonb, text) to authenticated;

-- ── やること: 後払いの案内忘れと、期限切れ ───────────────────────────
insert into private.next_action_rules (code, urgency, title_ja, steps_ja, title_en, action_en) values
  ('web_bank_notice', 'normal', '振込先をまだ案内していません（ホームページ制作）',
    array['リンクを開き、返信の「銀行振込の案内」を選ぶ', 'お支払いの期限を確かめて送る', '入金があったら「料金・お支払い」で着金を記録する'],
    'Bank details not sent yet (website production)', 'Send the bank transfer details'),
  ('web_start_work', 'normal', '後払いで受け付けました。制作を始める連絡がまだです（ホームページ制作）',
    array['リンクを開き、返信の「作業開始」を選ぶ', '確認用のページを送る予定の日を入れて送る'],
    'Pay-later order accepted, start notice not sent (website production)', 'Send the work-started email')
on conflict (code) do update set urgency = excluded.urgency, title_ja = excluded.title_ja, steps_ja = excluded.steps_ja, title_en = excluded.title_en, action_en = excluded.action_en;

-- 20261224000047 の定義に、後払いの 3 つを足したもの（ほかは同じ）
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
      select e.j from jsonb_array_elements(coalesce(private.admin_next_actions_before_comments(), '[]'::jsonb)) as e(j)
      union all
      -- 確認待ちのコメントは、何件あっても 1 行にまとめる（いちばん古い日時を出す）
      select jsonb_build_object('code', r.code, 'urgent', false, 'title_ja', r.title_ja, 'steps_ja', to_jsonb(r.steps_ja), 'title_en', r.title_en, 'action_en', r.action_en,
                                'name', null, 'ref', w.n::text, 'path', '/admin/reactions/', 'since', w.since, 'is_test', false)
        from (select count(*) as n, min(c.created_at) as since from public.score_comments c where c.status = 'pending') w
        join private.next_action_rules r on r.code = 'score_comment_waiting'
       where w.n > 0
      union all
      -- ホームページ制作の後払い: 正式受付にしたのに、制作を始めていない（カードの「入金済みで作業待ち」と同じ役。未返信の間は「新しい申込」の方に出る）
      select jsonb_build_object('code', r.code, 'urgent', false, 'title_ja', r.title_ja, 'steps_ja', to_jsonb(r.steps_ja), 'title_en', r.title_en, 'action_en', r.action_en,
                                'name', s.contact_name, 'ref', s.receipt_no, 'path', '/admin/inquiries/detail/?id=' || s.id, 'since', s.updated_at, 'is_test', s.is_test)
        from public.submissions s join private.next_action_rules r on r.code = 'web_start_work'
       where s.kind = 'web_order' and s.trashed_at is null and s.archived_at is null and s.status in ('new', 'scheduling', 'quoted', 'booked')
         and s.read_at is not null and s.replied_at is not null and private.web_pay_later(s.id)
      union all
      -- ホームページ制作の後払い: 納品したのに、振込先をまだ案内していない
      select jsonb_build_object('code', r.code, 'urgent', false, 'title_ja', r.title_ja, 'steps_ja', to_jsonb(r.steps_ja), 'title_en', r.title_en, 'action_en', r.action_en,
                                'name', s.contact_name, 'ref', s.receipt_no, 'path', '/admin/inquiries/detail/?id=' || s.id, 'since', s.updated_at, 'is_test', s.is_test)
        from public.submissions s join private.next_action_rules r on r.code = 'web_bank_notice'
       where s.kind = 'web_order' and s.trashed_at is null and s.archived_at is null and s.status in ('delivered', 'completed') and private.web_pay_later(s.id)
         and not exists (select 1 from public.payments p where p.submission_id = s.id and p.purpose = 'initial' and p.status not in ('cancelled', 'expired', 'failed'))
      union all
      -- ホームページ制作の後払い: 制作中・納品済み・完了でも、期限を過ぎて未入金なら出す（ほかの案件は前払いなので、上の一覧ではこの状態を見ない）
      select jsonb_build_object('code', r.code, 'urgent', false, 'title_ja', r.title_ja, 'steps_ja', to_jsonb(r.steps_ja), 'title_en', r.title_en, 'action_en', r.action_en,
                                'name', s.contact_name, 'ref', s.receipt_no, 'path', '/admin/inquiries/detail/?id=' || s.id, 'since', (d.due)::timestamptz, 'is_test', s.is_test)
        from public.submissions s
        cross join lateral (select case when (s.admin_data #>> '{payment,dueDate}') ~ '^\d{4}-\d{2}-\d{2}$' then (s.admin_data #>> '{payment,dueDate}')::date end as due) d
        join private.next_action_rules r on r.code = 'payment_overdue'
       where s.kind = 'web_order' and s.trashed_at is null and s.archived_at is null and s.status in ('in_progress', 'delivered', 'completed') and private.web_pay_later(s.id)
         and d.due < (now() at time zone 'Asia/Tokyo')::date
         and exists (select 1 from public.payments p where p.submission_id = s.id and p.purpose = 'initial' and p.method = 'bank_transfer' and p.status in ('pending', 'link_sent', 'underpaid'))
         and not exists (select 1 from public.payments p where p.submission_id = s.id and p.purpose = 'initial' and p.status in ('paid', 'overpaid'))
    ) y
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_next_actions() from public, anon;
grant execute on function public.admin_next_actions() to authenticated;
