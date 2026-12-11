# 旧サイトと新サイトの数値を比べる仕組み（SEO metrics・SEO audit）

STRAURA SEO 強化プロジェクト（2026-12-11 運営者の依頼）の計測部分。評価の基準は、チェックリストの達成率ではなく、旧サイトを上回る実際の検索流入と利用者数。

## 2 つのワークフロー

| ワークフロー | 頻度 | 何を見るか | 結果の置き場所 |
|---|---|---|---|
| SEO audit（`.github/workflows/seo-audit.yml`） | 毎週月曜 3:17 | 両サイトをクロールして技術項目を比べる（title・description・H1・canonical・hreflang・構造化データ・孤立ページ・リンク切れ・sitemap・PageSpeed）と、旧楽譜ページ⇔新作品ページの対応表 | ブランチ `seo-audit-results` の `latest/`・`runs/日付/` |
| SEO metrics（`.github/workflows/seo-metrics.yml`） | 毎日 9:23 | Search Console と GA4 の数値（1日・7日・28日の訪問者数・検索クリック・表示回数・CTR・平均掲載順位・ページ別流入・国別・楽譜ダウンロード） | ブランチ `seo-audit-results` の `metrics/` |

どちらも読むだけで、サイトにも旧サイトにも書き込まない。取れなかった数値は「未確認」と書く（推測で埋めない）。

## SEO metrics を動かすための準備（運営者）

秘密情報の登録は AI が行わない（claude-hub の安全ルール）。次を運営者が行う。

1. Google Cloud コンソールでプロジェクトを作り、「Google Search Console API」「Google Analytics Data API」「Google Analytics Admin API」を有効にする
2. 「IAM と管理」→「サービスアカウント」でサービスアカウントを作り、「鍵」→「JSON」で鍵を作ってダウンロードする
3. Search Console の各プロパティ（straura.jp と旧サイト）の「設定」→「ユーザーと権限」で、サービスアカウントのメールアドレスを「制限付き」で追加する
4. GA4 の各プロパティの「管理」→「プロパティのアクセス管理」で、同じメールアドレスを「閲覧者」で追加する
5. GitHub の SONARIA-Website →「Settings」→「Secrets and variables」→「Actions」→「New repository secret」で、名前 `GOOGLE_SERVICE_ACCOUNT_JSON`、値に JSON 鍵の中身をそのまま貼る
6. （任意）同じ画面の「Variables」に `GSC_SITE_NEW`・`GSC_SITE_OLD`（例 `sc-domain:straura.jp`）、`GA4_PROPERTY_NEW`・`GA4_PROPERTY_OLD`（数字の ID）を登録する。未登録でも、サービスアカウントから見えるプロパティから探す

旧サイトが Search Console・GA4 に登録されていない場合、旧サイトの数値は比べられない（未確認のまま）。Search Console は登録した日からしか数値が貯まらないため、旧サイトも早めに登録する。

## 数値の読み方

- Search Console は数値の確定に数日かかるため、3 日前までで集計する
- 楽譜のダウンロードは GA4 のイベント `score_download`（新サイトのみ。旧サイトには無い）
- 目標（第1段階 500人/日・第2段階 1,000人/日・長期 3,000人/日）は GA4 の activeUsers の 7日平均で見る
