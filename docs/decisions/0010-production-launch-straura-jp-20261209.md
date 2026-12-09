# 0010: straura.jp で本番として公開する（商標の出願前）

- 日付: 2026-12-09
- 状態: **決定**（運営者がチャットで指示: 「商標はするけど、今は気にしないで本番でいいよ」）
- 関連: [0008](./0008-cloudflare-hosting-20261208.md)（配信・ドメイン）、[0009](./0009-rename-straura-20261209.md)（表記の変更）

## 決定

| 項目 | 決定 |
|---|---|
| 公開先 | **https://straura.jp**（Cloudflare Pages のカスタムドメイン）。main にマージすると自動で反映 |
| ビルド | main は**本番ビルド**: 検索に載せる（NEXT_PUBLIC_INDEXABLE=1）・GA4 で計測・架空の講師／表示確認用のサンプルなし・管理画面はログインだけ（デモ閲覧なし。`SONARIA_ADMIN=1`） |
| 確認用 | PR ごとの `<ブランチ名>.sonaria-website.pages.dev` は今までどおり確認用（検索に載せない・サンプル・管理画面のデモ閲覧つき） |
| 管理画面 | https://straura.jp/admin/ 。常に noindex・robots.txt で除外 |
| 商標 | **出願する方針は変えない**。ただし「正式公開の前に出願する」（CLAUDE.md・0009）の順序は、運営者の判断で外す |
| straura.com | 0008 のとおり。取れたら本命に移す（リポジトリ変数 `SITE_URL` を書き換える） |

## 運営者が行うこと

1. Cloudflare の Workers & Pages → sonaria-website → カスタムドメインに `straura.jp`（必要なら `www.straura.jp`）を追加する
2. 「アクティブ」になってから、この決定の PR をマージする
3. マージ後に Supabase のデプロイを実行する（フォームの受付元に straura.jp を足し、メール・決済の戻り先を straura.jp にするため）
   - リポジトリ変数に `ALLOWED_ORIGINS`・`PUBLIC_SITE_URL` を登録している場合は、その値が優先される。straura.jp に書き換える
4. Google Search Console に straura.jp を登録する（`docs/seo/SEARCH_CONSOLE.md`）

## 注意

- 商標の出願前に公開するため、第三者が先に「STRAURA」を出願する可能性はゼロではない。出願は早めに行う
- 楽譜 PDF は当面 GitHub Releases のまま（0004 #1）。Cloudflare R2 への移行は別の PR
