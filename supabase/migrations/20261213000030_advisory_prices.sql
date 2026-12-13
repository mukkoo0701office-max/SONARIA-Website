-- Web・AI 顧問の価格を入れる（2026-12-13 向山さんの YES。claude-hub Issue #206）
--   月払い 22,000円（最低3か月）／6か月払い 118,800円（1か月あたり 19,800円）／12か月払い 211,200円（1か月あたり 17,600円）。税込み
-- - 行を足すだけ（advisory_prices は履歴の表。管理画面の「料金と受付」と同じ中身）。同じ払い方・同じ有効日の行がすでにあれば足さない
-- - 受付（advisory_config.accepting）は変えない。停止のまま（返金の扱いと利用規約の確認が済むまで開けない）
-- - 月払いの最低期間は 3 か月（初期値と同じ。管理画面で変えていた場合だけ 3 に戻す。1 行だけの設定の表）
-- - このファイルには、行を消す文・データが失われる変更は無い
-- 設計: docs/payments/ADVISORY_DESIGN.md
insert into public.advisory_prices (plan, months, amount_jpy, effective_from, note)
values
  ('monthly', 1, 22000, date '2026-12-13', '2026-12-13 向山さんの YES（claude-hub #206）'),
  ('semiannual', 6, 118800, date '2026-12-13', '2026-12-13 向山さんの YES（claude-hub #206）'),
  ('annual', 12, 211200, date '2026-12-13', '2026-12-13 向山さんの YES（claude-hub #206）')
on conflict (plan, effective_from) do nothing;

update public.advisory_config set min_months = 3, updated_at = now() where id = 1 and min_months is distinct from 3;

insert into public.advisory_events (action, data)
values ('price', jsonb_build_object('source', 'migration 20261213000030', 'monthly', 22000, 'semiannual', 118800, 'annual', 211200, 'min_months', 3));
