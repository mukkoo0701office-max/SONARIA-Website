# 0009: サイトの表記を SONARIA から STRAURA に変える

- 日付: 2026-12-09
- 状態: **決定**（運営者がチャットで指示: 「ホームページのソナリアに該当する文字を全部直して」「GitHub のリポジトリは放置でいい」）
- 関連: [0008](./0008-cloudflare-hosting-20261208.md)（ブランド名の経緯・ドメイン）、`docs/brand/BRAND_MIGRATION_PLAN.md`

## 決定

| 項目 | 決定 |
|---|---|
| 変えたもの | 画面・メール・決済の明細・構造化データ・llms.txt・テンプレートの体験版・仮画像・作品のシェア用カード（331 枚を作り直し）にある「SONARIA」「ソナリア」を「STRAURA」「ストラウラ」に。タグラインは「SONG × ARIA」→「STRINGS × AURA」 |
| 変えないもの | リポジトリ名 `SONARIA-Website`（GitHub Pages の確認用 URL `/SONARIA-Website` も）、Cloudflare のプロジェクト名 `sonaria-website`、Cookie `sonaria_lang`・保存キー `sonaria-share-list`、環境変数 `SONARIA_*`、文書のファイル名、DB のマイグレーション（過去の記録）、Apple カレンダーの既定名「SONARIA レッスン」（変えると新しいカレンダーが作られ既存の予定と分かれる）、GA4 のプロパティ名 |
| 商標 | 出願はまだ。~~独自ドメインで正式に公開する前に出願する~~ → 2026-12-09 運営者の決定で出願前に straura.jp で公開する（[0010](./0010-production-launch-straura-jp-20261209.md)） |

## 運営者が必要に応じて行うこと

- 管理画面の「料金」などで登録した**メールの署名**に「SONARIA」と書いていれば、管理画面で書き換える（未設定なら自動で STRAURA）
- Supabase の Secrets に `MAIL_FROM` を設定している場合は、表示名を STRAURA に
- マージ後に Supabase のデプロイを実行する（メールの件名・明細の文言を反映するため）
