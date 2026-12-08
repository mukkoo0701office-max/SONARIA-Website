# ブランド移行の準備（SONARIA → 第一候補「STRAURA」）

**状態: 2026-12-09 にサイトの表記を STRAURA に変更済み（[0009](../decisions/0009-rename-straura-20261209.md)）。以下は変更前に作った計画。** 第一候補は「STRAURA」（ストラウラ。Strings × AURA の造語。ドメインは straura.jp を先に取り、straura.com が空けば .com を本命に。`docs/decisions/0008-cloudflare-hosting-20261208.md`）。J-PlatPat の確認と出願は未了。改名・リダイレクトは出願と運営者の承認の後に行う。（2026-12-08 以前の候補「SONG & ARIA」は、説明的すぎて登録が難しいおそれから見送り）

## 1. すでに切り替えやすい部分

| 対象 | 仕組み | 改名時の作業 |
| --- | --- | --- |
| ロゴの文字・サイト名・構造化データの組織名・llms.txt・管理画面のタイトル | `frontend/src/data/brand.ts`（2026-12-08） | 1 ファイルの値を変える |
| サイトの公開 URL（canonical・hreflang・サイトマップ・OGP） | 環境変数 `NEXT_PUBLIC_SITE_URL` | ビルド時の値を変える |
| Edge Functions の通知リンク | 環境変数 `PUBLIC_SITE_URL` | Supabase の Secrets を変える |
| CORS（受け付けるサイト） | 環境変数 `ALLOWED_ORIGINS` | 新旧ドメインを両方入れてから旧を外す |

## 2. 文章の中のブランド名（置き換えではなく見直しが必要）

| 場所 | 件数（2026-12-08） | 備考 |
| --- | --- | --- |
| 公開ページの文言 `frontend/src/data/dictionaries/{6 言語}.ts` | 各 45 前後 | 「SONARIAについて」など文の一部。言語ごとに語順・助詞が変わるので一括置換しない |
| 管理画面の文言・返信テンプレート `frontend/src/admin/` | 約 68 | 返信メールの署名・定型文を含む |
| メールの件名・署名 `supabase/functions/_shared/lesson.ts`、決済の明細 `_shared/checkout.ts` | 9 ファイル | 署名は管理画面の設定が優先（未設定時の既定値が SONARIA） |
| DB の既定値 `supabase/migrations/` | 5 ファイル | 過去のマイグレーションは変えず、新しいマイグレーションで既定値を更新する |
| 画像: 仮の画像 `public/images/placeholders/*.svg`、作品のシェア用カード `tools/og/work_cards.py`、アイコン・`manifest.webmanifest` | — | カード画像は 302 枚を作り直す（スクリプトあり） |
| 文書 `docs/` | 25 ファイル | 決定の記録（`docs/decisions/`）は書き換えず、新しい決定で上書きする |

## 3. URL・ドメインの移行手順（承認後）

1. 新ドメインを取得し、さくらに設定（常時 SSL）
2. 新ドメインで同じ静的ファイルを配信し、`NEXT_PUBLIC_SITE_URL` を新ドメインにしてビルド
3. 旧ドメインの `.htaccess` で、**同じパスへの 301 転送**（`/ja/scores/xxx/` → 新ドメインの `/ja/scores/xxx/`）。言語・作品の URL 構造は変えない
4. Search Console で「アドレス変更」を申請（`docs/seo/SEARCH_CONSOLE.md`）
5. Supabase の `ALLOWED_ORIGINS`・`PUBLIC_SITE_URL`、Stripe のリダイレクト先、AdSense・GA4 のサイト登録、Amazon アソシエイトのサイト情報を更新
6. 旧ドメインは転送のために最低 1 年は保持する

## 4. 作業量の見積もり（改名する場合）

- コードの設定値の変更: 小（1〜2 時間）
- 6 言語の文言の見直し: 中（約 270 か所＋管理画面 68 か所。文ごとの確認）
- 画像（カード 302 枚・仮画像・アイコン）: 小（スクリプトで再生成。ロゴ原本が必要）
- ドメイン移行（転送・Search Console・外部サービス）: 中（運営者の操作が中心）
