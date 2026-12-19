-- 生徒登録への返事の文例「体験レッスンのご案内」（2026-12-19 運営者の依頼）
-- - 生徒の詳しい画面から、件名と本文を入れたメールアプリを開いて送る（送ったかの記録は付けない。既存の「✉ メール」と同じ）
-- - 文面にはレッスン室の住所・電話番号・メールが入るので、リポジトリに置かない（公開リポジトリのため。メールの署名・振込先と同じ扱い）
--   private.settings の trial_invite（JSON: subject, body）。管理画面「生徒管理」から管理人だけが登録・変更する
-- - 本文の「{お名前}」と「○○ ○○○」は、画面が生徒の氏名に置き換える

create or replace function public.admin_get_trial_invite()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select st.value::jsonb from private.settings st where st.key = 'trial_invite');
end;
$$;
revoke all on function public.admin_get_trial_invite() from public, anon;
grant execute on function public.admin_get_trial_invite() to authenticated;

-- 空にしたいときは件名・本文を空で保存する（行は残し、空の文面として扱う）
create or replace function public.admin_set_trial_invite(p_subject text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if length(v_subject) > 200 or length(v_body) > 4000 then
    raise exception 'too_long' using errcode = '22023';
  end if;
  v := jsonb_build_object('subject', v_subject, 'body', v_body);
  insert into private.settings (key, value) values ('trial_invite', v::text)
    on conflict (key) do update set value = excluded.value;
  return v;
end;
$$;
revoke all on function public.admin_set_trial_invite(text, text) from public, anon;
grant execute on function public.admin_set_trial_invite(text, text) to authenticated;
