# 検索エンジン・AI 検索への対応（SEO / AEO / GEO）

各社の公式ドキュメント（2026-12 確認）にもとづく、SONARIA の方針と手順です。

## 方針

- **特別な「AI 向け最適化」はしない。** Google は、生成 AI 検索（AI Overviews・AI Mode）に表示されるための特別な書き方・チャンク化・専用マークアップは不要で、通常の SEO の基礎を優先するよう案内している（[Google: AI features and your website](https://developers.google.com/search/docs/appearance/ai-features)）
- 表示の前提は「インデックスされ、スニペット付きで表示できる」こと。本番は公開を決めるまで noindex（`NEXT_PUBLIC_INDEXABLE`）
- **一次情報を載せる。** 作品ページの「監修メモ」（`frontend/src/data/scores/curatorNotes.json`）は管理人の実体験だけを書く。AI に作文させない
- 構造化データは通常の SEO として続ける（トップ・作品・作曲家・カテゴリ・サービス・管理人・SONARIA について）
- `llms.txt` は補助資料。Google 検索は使わないと明言している

## クローラー（`frontend/src/data/crawlers.ts`）

| 用途 | 主なクローラー | 方針 |
|---|---|---|
| 通常の検索 | Googlebot・Bingbot など | 許可 |
| AI 検索・ユーザーの質問への回答 | OAI-SearchBot・ChatGPT-User・Claude-SearchBot・Claude-User・PerplexityBot・Perplexity-User | 許可 |
| AI の学習 | GPTBot・ClaudeBot・Google-Extended など | 構築中は許可（2026-12-11 運営者の決定。講師の掲載が増える前と正式公開の判断のときに見直す） |

公式: [OpenAI](https://developers.openai.com/api/docs/bots)／[Anthropic](https://support.claude.com/en/articles/8896518)／[Perplexity](https://docs.perplexity.ai/guides/bots)。robots.txt の変更が反映されるまで最大 24 時間ほどかかる。

## 正式公開のときの手順（運営者）

**[確定] 正式公開の判断が出るまで、本番も noindex・robots.txt で全ブロックのまま。** `NEXT_PUBLIC_INDEXABLE=1` は運営者の承認後にだけ設定する（Claude は設定しない）。

### 事前（公開の判断前でもできる）

1. **Google Search Console** に「URL プレフィックス」でサイトを登録し、「HTML タグ」の確認コード（`content="..."` の中身）を控える
   （ドメインプロパティにする場合は、さくらの DNS に TXT レコードを追加する。こちらは環境変数は不要）
2. **Bing Webmaster Tools** に登録する。「Google Search Console からインポート」を使うと所有確認とサイトマップを引き継げる。
   HTML メタタグで確認する場合は `msvalidate.01` の値を控える
3. 本番のビルドで次の環境変数を設定する（値は英数字・`-`・`_` だけ。未設定なら何も出力しない）
   - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
   - `NEXT_PUBLIC_BING_SITE_VERIFICATION`
   - 所有確認のタグは noindex のままでも有効。確認だけ先に済ませてよい

### 公開の承認後

4. 本番のビルドに `NEXT_PUBLIC_INDEXABLE=1`・`NEXT_PUBLIC_SITE_URL=https://（本番の URL）` を設定して配信する
   - CI の「Site check (production, launch settings)」と同じ設定。canonical・hreflang・sitemap.xml・robots.txt の Sitemap 行が出る
5. 両方のツールで `https://（本番の URL）/sitemap.xml` を送信する
6. Search Console の「URL 検査」でトップ・楽譜検索・作品ページ（例: `/ja/scores/beethoven-violin-sonata-5/`）を 1 つずつ調べ、
   「インデックス登録をリクエスト」する。英語ページがある作品は英語ページも 1 つ確認する（hreflang が認識されているか）
7. 1〜2 週間後に Search Console の「ページ」（インデックス作成の状況）を見る。
   「クロール済み - インデックス未登録」「重複しています」が多い作品は、概要文（workTexts.json）の不足を疑う

### 毎月見る

- Search Console の検索パフォーマンス（どの作品名・作曲家名で表示されているか）
- Bing Webmaster Tools の **AI Performance**（Copilot・Bing の AI 回答での引用数・引用されたページ）
- 楽譜カタログの点検: Actions → **Score catalog check** → Run workflow（全作品の点検。不備は「注意」としてレポートに出る）

## サイト側で自動で守っていること

| 内容 | 仕組み |
|---|---|
| 正式公開前は noindex・robots.txt で全ブロック | `lib/seo.ts`（`isIndexable`）、CI「Site check (production, before launch)」 |
| canonical は自分自身、hreflang は実在する言語ページどうしで相互参照 | `pageMetadata`・`alternateLanguages`、`scripts/check-site.mjs` |
| 英語の本文が無い作品・作曲家・カテゴリには英語ページを作らない（薄い重複ページを作らない） | `workLocales`・`composerLocales`・`categoryLocales` |
| sitemap.xml は公開中のページだけ（noindex・存在しない言語・検索条件付き URL を入れない） | `app/sitemap.ts`、`check-site.mjs` |
| 公開中の作品・作曲家のページが書き出され、sitemap に入り、どこかからリンクされている | `check-site.mjs`（2026-12-05 追加） |
| 編成・曲種のまとめページ（`/scores/category/…`）が、旧サイトの「楽譜倉庫」9 つと同じ単位でそろい、どれも 5 作品以上ある | `data/scores/categories.ts`、`tests/categoryPages.test.mjs`（決定 0043） |
| リンク切れ・同じ title のページ・JSON-LD の形式 | `check-site.mjs` |
| 追加・更新した楽譜の品質（PDF・パート譜・プレビュー・重複・出典と権利の記録） | `scripts/check-catalog.mjs`、Actions「Score catalog check」「Score migrate」「Preview」 |

## 未対応（今後）

- **販売用テンプレートは本文を JavaScript で描画している。** JavaScript を実行しないクローラーには本文が見えない。配布版（優先度 B）で、本文を HTML に書き出す方式にする
