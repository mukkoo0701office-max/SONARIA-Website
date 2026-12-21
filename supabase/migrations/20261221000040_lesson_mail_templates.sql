-- 生徒へのメール（確定・日時の変更・取り消し・再調整のお願い）の文例を、管理画面「メールの設定」で直せるようにする（2026-12-21 運営者の指示）
-- 保存した文例は private.settings の lesson_mail_templates に置く（{"confirm": {"subject": "…", "body": "…"}, …}）。
-- 保存していない種類は、プログラムの標準の文例（supabase/functions/_shared/lesson.ts の LESSON_MAIL_DEFAULTS）を使う。
-- 表・行を消す変更や、データが失われる変更はしない（関数を足すだけ）

create or replace function public.admin_get_lesson_mail_templates()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return coalesce((select st.value::jsonb from private.settings st where st.key = 'lesson_mail_templates'), '{}'::jsonb);
end;
$$;
revoke all on function public.admin_get_lesson_mail_templates() from public, anon;
grant execute on function public.admin_get_lesson_mail_templates() to authenticated;

-- 1 種類ずつ保存する。件名と本文がどちらも空なら、その種類の保存を外して標準の文例に戻す
create or replace function public.admin_set_lesson_mail_template(p_kind text, p_subject text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v_all jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('confirm', 'move', 'cancel', 'reschedule') then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if length(v_subject) > 200 or length(v_body) > 4000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  -- 件名だけで本文の空な文例は保存しない（空のメールを送らない）
  if v_subject <> '' and v_body = '' then
    raise exception 'empty_body' using errcode = '22023';
  end if;
  v_all := coalesce((select st.value::jsonb from private.settings st where st.key = 'lesson_mail_templates'), '{}'::jsonb);
  if v_subject = '' and v_body = '' then
    v_all := v_all - p_kind;
  else
    v_all := v_all || jsonb_build_object(p_kind, jsonb_build_object('subject', v_subject, 'body', v_body));
  end if;
  insert into private.settings (key, value) values ('lesson_mail_templates', v_all::text)
    on conflict (key) do update set value = excluded.value;
  return v_all;
end;
$$;
revoke all on function public.admin_set_lesson_mail_template(text, text, text) from public, anon;
grant execute on function public.admin_set_lesson_mail_template(text, text, text) to authenticated;
