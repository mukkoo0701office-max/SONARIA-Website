# ホームページの雛形（STRAURA ホームページ制作）

お客さまのリポジトリに入れる一式です。`content.js` と `images/` から、そのまま公開できる静的なホームページを組み立てます。依存パッケージはなく、Node.js（20 以上）だけで動きます。

## 中身

| 場所 | 役割 | ふだん触るか |
|---|---|---|
| `content.js` | 店名・紹介・サービス・料金・営業時間・住所・写真・SNS・フォームの送信先・ページの構成。**お客さまが直すのはこのファイルだけ** | 触る |
| `images/` | 写真。`content.js` に `"images/ファイル名.jpg"` と書いて使う | 触る |
| `build/` | 組み立てと検査のしくみ。3 つのデザイン（classic・modern・natural）の見た目も入っている | 触らない |
| `.github/workflows/check.yml` | GitHub に送るたびに検査と組み立てを試す | 触らない |
| `dist/` | 組み立てた結果。Cloudflare Pages が毎回作り直すので、リポジトリには入れない | 触らない |

## コマンド

```sh
npm run check   # content.js の検査。誤りがあれば「何行目をどう直すか」を日本語で出す
npm run build   # dist/ に組み立てる（誤りがあれば組み立てない）
npm test        # 雛形そのもののテスト（制作する側が使う）
```

検査で調べること:

- content.js が読み取れるか（全角の `：` や `,` の書き忘れなどは、行番号と直し方を示す）
- 必ず書く項目・数字や URL・メールアドレス・日付の形・ページ数（5 ページまで）・写真のファイルがあるか・ボタンの移動先のページがあるか
- 秘密情報らしい文字列（API キー・トークン・秘密鍵の形）が、リポジトリのどのファイルにも無いか
- 組み立てた HTML の見出しの順番・写真の説明（alt）・サイト内のリンク切れ

エラーは公開を止めます。`npm run build`（Cloudflare Pages が実行する）も同じ検査を通し、エラーが 1 つでもあれば `dist/` を作らずに失敗します。そのため Cloudflare では組み立てが失敗し、前に公開した版がそのまま表示されます。注意（フォームの送信先が `"none"` のまま、`siteUrl` が空など）は公開できますが、確認をおすすめするものです。

## 組み立てたときに出るもの

- ページごとの完成した HTML（1 番目のページが `/`、ほかは `/slug/`）。体験版のバナー・制作の案内・固定ボタンは作らない
- ページごとの title・description・OGP、ホームに事業者の構造化データ（JSON-LD。`site.businessType`）
- `robots.txt`、`404.html`（Cloudflare Pages は 404.html が無いと、無い URL にホームを返してしまうため）
- `sitemap.xml`（`site.siteUrl` があるときだけ。空なら作らず、検査で注意を出す）

## Cloudflare Pages の設定（お客さまのアカウントで、リポジトリとつなぐとき）

| 設定画面の欄 | 入れる値 |
|---|---|
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 空のまま |
| Production branch | `main` |

- Node.js の版はリポジトリ直下の `.node-version`（22）で決まる。環境変数の設定は要らない
- main 以外のブランチ・Pull Request はプレビュー（`*.pages.dev`）になり、Cloudflare が `X-Robots-Tag: noindex` を自動で付ける
- 無料プランは月 500 回まで組み立てられ、1 回 20 分で打ち切られる（この雛形の組み立ては数秒）

## GitHub Actions の動き

- push と Pull Request のたびに `npm run check` → `npm run build` を実行する。誤りがあると赤い×が付き、結果の画面と Pull Request の該当行に直し方が出る
- 公開（デプロイ）はしない。公開は Cloudflare Pages が GitHub とつないで行う
- 秘密情報（トークン・API キー）は使わない。お客さまにトークンや SSH 鍵を作ってもらう必要はない
- 非公開リポジトリの Actions は、GitHub の無料枠（月 2,000 分）の範囲で動く

## フォームの送信先（`content.js` の `forms`）

| method | 動き | 設定する欄 |
|---|---|---|
| `"none"` | 送信しない（初期値。送信ボタンは押せない） | なし |
| `"post"` | お客さまが契約したフォームサービスへ送る（例: Formspree。無料プランは月 50 件） | `endpoint` に受付 URL |
| `"mailto"` | 見た人のメールアプリが開き、入力内容が本文に入る。届いたかは送った人にしか分からない | `to` に受け取るメールアドレス |

## 壊れたときの戻し方（材料）

1. **まず表示を戻す（Cloudflare）**: Cloudflare のダッシュボード →「Workers & Pages」→ このサイト →「Deployments」→ 正常だったときの行の「…」→「Rollback to this deployment」。数十秒で前の表示に戻る
2. **次に中身を戻す（GitHub）**: このままでは、次に GitHub に送ったときに壊れた内容がまた公開される。GitHub でリポジトリの「History」（時計のマーク）から正常だったときの版を開き、`content.js` の全文をコピー → いまの `content.js` を鉛筆のマークで開いて全文を置き換え →「Commit changes」。Actions の検査が緑になることを確かめる
   - GitHub の画面には、直接のコミットを 1 回で取り消すボタンは無い。前の版の全文で上書きするのがいちばん確実
   - 写真を消してしまったときは、同じく History から前の版の写真を開き、ダウンロードして入れ直す

購入者向けの手順書は `guide/`（HTML。目次は guide/index.html）、AI 向けの決まりは `AI_INSTRUCTIONS.md`。

## 制作する側へ（STRAURA）

- 3 つのデザインの見た目（`build/themes/`）は、STRAURA のリポジトリの `templates/` から複製したもの。`templates/` を直したら、STRAURA のリポジトリで `node tools/sync-web-kit.mjs` を実行して複製を更新する（食い違うと STRAURA の CI が失敗する）
- `build/assets/kit.css` は汎用の部品（よくある質問・お知らせ・写真ギャラリーなど）の並べ方だけ。色・書体・角丸は足さず、theme.css の変数を使う
- 6 ページ目からの追加見積もりを受けた案件では、そのお客さまのリポジトリの `build/lib/schema.mjs` の `MAX_PAGES` を受けたページ数に書き換え、仕様書（site-spec.yaml）の `extras` に記録する
- お客様の声の部品は入れていない。実際の声だけを承諾を得て載せる決まり（docs/decisions/0013・docs/web-business/03）があり、見本や雛形から架空の声が入る余地を残さないため
- 置き場所は当面 STRAURA のリポジトリの `web-kit/`。06 §6.1 の案（独立した非公開リポジトリ `straura-web-kit`）とは違うが、将来は独立させる前提で、`web-kit/` の外を参照しない作りにしている
- 部品（セクション）を足すときは `build/lib/schema.mjs`（項目の決まり）と `build/lib/render.mjs`（HTML）の両方に書き、`content.js` の説明にも 1 行足す
- 見本の `content.js` の教室・地名はすべて架空。お客さまの情報は、お客さまのリポジトリにだけ置く
