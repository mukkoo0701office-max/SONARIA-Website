# 管理画面の「アクセス」を GA4 につなぐ

- 決定: 2026-12-10 運営者「管理画面で見れるようにしたい」
- 仕組み: 管理画面 → Supabase の関数 `analytics`（管理人だけ）→ GA4 Data API（読み取りのみ・サービスアカウント）
- 表示: 日ごと・期間ごとの訪問者と PV、楽譜・ページ別、流入元・端末・国（上位 10）・言語、販売ページの流れ（docs/decisions/0028）。ページ別は 1 回 25,000 行（日付×ページ）まで。90 日で超えそうになったら関数側で分けて取る。個人を特定できる情報は扱わない
- 鍵は GitHub の Secrets → Supabase の secrets だけに置く（リポジトリに置かない）

## 運営者の作業（1 回だけ・約 15 分）

1. Google Cloud（https://console.cloud.google.com）でプロジェクトを作る（名前は例 `straura-analytics`）
2. 「API とサービス」→「ライブラリ」→ **Google Analytics Data API** を有効にする
3. 「IAM と管理」→「サービス アカウント」→ 作成（名前は例 `ga4-reader`。ロールは付けない）
4. 作ったサービスアカウント →「鍵」→「鍵を追加」→「新しい鍵を作成」→ **JSON** → ファイルが保存される
5. GA4 →「管理」→「プロパティのアクセス管理」→「＋」→ サービスアカウントのメール（`…@….iam.gserviceaccount.com`）を **閲覧者** で追加
6. GA4 →「管理」→「プロパティの詳細」の **プロパティ ID**（数字。`G-…` ではない）を控える
7. GitHub → Settings → Secrets and variables → Actions → **Secrets** に登録
   - `GA4_PROPERTY_ID` … 6 の数字
   - `GA4_SERVICE_ACCOUNT_JSON` … 4 の JSON ファイルの中身をそのまま貼る
8. Supabase の反映（`supabase-deploy`、入力 `deploy`）を実行する

## 確認

- 管理画面 →「アクセス」で「未接続」の表示が消え、数字が出れば完了
- 「ga4_403」と出たら 5（閲覧者の追加）を確認。GA4 の数字は集計に 24〜48 時間かかることがある
- 鍵を作り直したら 7 の `GA4_SERVICE_ACCOUNT_JSON` を貼り替えて 8 を実行する（古い鍵は Google Cloud で削除）
