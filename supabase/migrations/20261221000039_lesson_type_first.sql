-- 新規／既存を後から選んだとき、これからのレッスンの初回の料金を合わせる（2026-12-21）
-- 背景: レッスンの流れの作り直し（20261219000038）より前に登録した生徒は「新規／既存」が未選択（null）で、
-- 初回の料金（1,000 円）が付かないまま確定できてしまった。管理画面で「新規の生徒」を選んだら、
-- まだ受けていない最初のレッスン（確定済み）を初回にする。「既存の生徒」に戻したら、まだ受けていない初回を契約の値段に戻す。
-- 受け終わったレッスン（実施）・取り消したレッスンの金額は変えない（領収書と食い違わないように）。
-- 表・行を消す変更や、データが失われる変更はしない（関数を置き換えるだけ）

create or replace function public.admin_lesson_set_student_type(p_id uuid, p_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.lesson_bookings;
  v_contract public.lesson_contracts;
  v_amount integer;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('new', 'existing') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.students s set student_type = p_type, updated_at = now()
   where s.id = p_id and s.deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_type = 'new' then
    -- 初回（取り消していないもの）がまだ無く、受け終わったレッスン・キャンセル料ありの取り消しも無いときだけ、いちばん早い確定済みのレッスンを初回にする
    -- （private.lesson_confirm の判定とそろえる。キャンセル料なしで取り消した初回は数えない）
    if not exists (
      select 1 from public.lesson_bookings b
       where b.student_id = p_id and ((b.first_lesson and b.status in ('booked', 'held')) or b.status = 'held' or (b.status = 'cancelled' and b.cancel_charged))
    ) then
      select * into v_booking from public.lesson_bookings b
       where b.student_id = p_id and b.status = 'booked'
       order by b.starts_at
       limit 1;
      if v_booking.id is not null then
        update public.lesson_bookings b set first_lesson = true, booked_amount = private.lesson_first_price(), updated_at = now()
         where b.id = v_booking.id;
        update public.calendar_events e set summary = e.summary || '（初回）', sync_status = 'pending', updated_at = now()
         where e.booking_id = v_booking.id and e.kind = 'confirmed' and e.summary not like '%（初回）';
        insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
        values (p_id, v_booking.request_id, 'amount_changed', '新規の生徒にしたので初回（1,000 円）に変更',
                jsonb_build_object('booking_id', v_booking.id, 'from', v_booking.booked_amount, 'to', private.lesson_first_price()), auth.uid());
      end if;
    end if;
  else
    -- 既存に戻したとき: まだ受けていない初回を、その予約の契約の値段に戻す（月額・回数券は 0）
    for v_booking in
      select * from public.lesson_bookings b where b.student_id = p_id and b.first_lesson and b.status = 'booked'
    loop
      select * into v_contract from public.lesson_contracts c where c.id = v_booking.contract_id;
      v_amount := case when v_contract.plan_type in ('single', 'custom') then greatest(coalesce(v_contract.unit_price, 0) - v_contract.discount, 0) else 0 end;
      update public.lesson_bookings b set first_lesson = false, booked_amount = v_amount, updated_at = now()
       where b.id = v_booking.id;
      update public.calendar_events e set summary = replace(e.summary, '（初回）', ''), sync_status = 'pending', updated_at = now()
       where e.booking_id = v_booking.id and e.kind = 'confirmed' and e.summary like '%（初回）%';
      insert into public.lesson_activities (student_id, request_id, kind, note, data, recorded_by)
      values (p_id, v_booking.request_id, 'amount_changed', '既存の生徒にしたので初回の料金を契約の値段に戻した',
              jsonb_build_object('booking_id', v_booking.id, 'from', v_booking.booked_amount, 'to', v_amount), auth.uid());
    end loop;
  end if;
end;
$$;
revoke all on function public.admin_lesson_set_student_type(uuid, text) from public, anon;
grant execute on function public.admin_lesson_set_student_type(uuid, text) to authenticated;
