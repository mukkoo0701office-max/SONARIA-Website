-- 一般のお問い合わせ（kind = 'contact'）を受け付ける（運営者の決定 2026-12-01）。
-- 受付・送信回数制限・二重送信防止・管理人への通知・管理画面の「案件」は、既存の申込と同じ仕組みをそのまま使う
-- （private.accept_submission・enqueue_admin_notify・admin_next_actions は kind を限定していないので変更不要）。
-- 料金・支払いは扱わない（submit 関数は contact に金額を計算せず、支払いも始めない）。
-- 既存のデータは変更しない（制約に値を 1 つ足すだけ）
alter table public.submissions drop constraint if exists submissions_kind_check;
alter table public.submissions add constraint submissions_kind_check
  check (kind in ('lesson', 'bowing', 'recording', 'performance_quote', 'teacher_application', 'contact'));
