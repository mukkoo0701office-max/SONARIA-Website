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
| AI の学習 | GPTBot・ClaudeBot・Google-Extended など | **[要決定]** 決まるまで不許可 |

公式: [OpenAI](https://developers.openai.com/api/docs/bots)／[Anthropic](https://support.claude.com/en/articles/8896518)／[Perplexity](https://docs.perplexity.ai/guides/bots)。robots.txt の変更が反映されるまで最大 24 時間ほどかかる。

## 正式公開のときの手順（運営者）

1. **Google Search Console** にサイトを登録し、「HTML タグ」の確認コード（`content="..."` の中身）を控える
2. **Bing Webmaster Tools** に登録する（Search Console から取り込める）。HTML メタタグで確認する場合は `msvalidate.01` の値を控える
3. 本番のビルドで次の環境変数を設定する（値は英数字・`-`・`_` だけ。未設定なら何も出力しない）
   - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
   - `NEXT_PUBLIC_BING_SITE_VERIFICATION`
   - あわせて `NEXT_PUBLIC_INDEXABLE=1`・`NEXT_PUBLIC_SITE_URL=https://（本番の URL）`
4. 両方のツールで `https://（本番の URL）/sitemap.xml` を送信する
5. 毎月見る: Search Console の検索パフォーマンス、Bing Webmaster Tools の **AI Performance**（Copilot・Bing の AI 回答での引用数・引用されたページ）

## 未対応（今後）

- **販売用テンプレートは本文を JavaScript で描画している。** JavaScript を実行しないクローラーには本文が見えない。配布版（優先度 B）で、本文を HTML に書き出す方式にする
