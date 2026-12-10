# ホームページテンプレート（Web・AI 事業）

音楽家・音楽講師・個人教室向けに販売する予定のホームページテンプレートの原本です。
決定の記録: [docs/decisions/0006-web-templates-20261203.md](../docs/decisions/0006-web-templates-20261203.md)

## 方針

- **ビルド不要。** HTML・CSS・JavaScript だけで動く。購入者はレンタルサーバにファイルを置くだけで公開できる
- **内容は 1 ファイル。** 文章・料金・写真・コンサートなどは `content.js`、配色は `theme.css` にまとめる。AI に更新を頼むときも、基本はこの 2 つだけを書き換える
- **体験版と正式版は `mode.js` で切り替える。** 体験版（`demo: true`）だけが販売ページへ戻るバナーを作る。CSS で隠すのではなく、要素そのものを作らない
- **体験版だけの部品**（`mode.js` の `demo: true` のときだけ作る）: 下部のバナー、ホームの「AI によるカスタマイズ」の案内、スマホの固定ボタン。日本語は STRAURA の申込フォーム（`/ja/business/web/apply/?template=<id>&from=demo`）、英語は企業・事業者向けの見積もりフォーム（`/en/business/web/company/?from=demo#estimate`）へ進む。バナーの「戻る」は個人向けのページの 3つのデザイン（`/business/web/personal/#designs`）へ（2026-12-10 の整理）
- **体験版のフォームはどこにも送信しない。** 決済・メール送信・予約登録・外部通信は一切しない（`frontend/tests/webTemplates.test.mjs` で固定）
- **フォームは STRAURA の申込フォームの「動き」だけを移植し、送信先は STRAURA と無関係**（運営者の決定 2026-12-03）
  - 入力 → 確認 → 完了、エラーの出し方、候補日時（日 → 開始時刻・最大 3 件・希望順の並べ替え）、二重送信の防止、受付番号
  - 正式版の送信先は `content.js` の `forms` で購入者が決める: `"none"`（初期値・送信不可）／`"mailto"`（お客さまのメールアプリで送る。サーバー設定不要）／`"post"`（購入者が契約したフォームサービスへ送る）
- **ショップは決済をしない（アナログな運用）。** 注文を受け付け → お店が合計金額と振込先をメールで案内 → 入金確認後に発送・データ送付
  - 支払い方法・受け取り方法・送料（一定額以上で無料）・注文後の流れは `content.js` の `shop.order` で設定する
  - 支払い方法の `only: "ship"`（代金引換など配送のときだけ）／`only: "pickup"`（現金など教室で受け取るときだけ）
  - 商品の `type: "digital"`（入金確認後にメールで送る）／`"physical"`（配送・受け取り）。配送の商品があるときだけ住所・電話番号を必須にする
  - カード番号などのお支払い情報の入力欄は作らない

## デザインの考え方

| テンプレート | 題材 | いちばん目立たせるもの | 配色 |
|---|---|---|---|
| Classic | 演奏会のプログラム冊子 | 縦書きの見出しと、額装した写真。見出しの下に五線の罫 | 白に近い紙の色・墨・古いゴールド |
| Modern | レコードのジャケット | 全幅の白黒写真に、画面いっぱいの名前。公演の日付は大きな数字 | 白と黒だけ |
| Natural | 明るいレッスン室 | やわらかい形に切り抜いた写真と、日だまりの黄色の円 | はちみつ色・生成り・日だまりの黄色 |

- 3 種とも、見出しの上に飾りのラベルを付けない・同じ形のカードを並べすぎない・矢印などの記号で飾らない
- 日本語の見出しは文節で改行する（`word-break: auto-phrase`。対応していないブラウザでは通常の改行）

## 構成

```
templates/
  core/template.js   共通エンジン（描画・フォーム・カレンダー・カート・チケット・体験版バナー）
  core/base.css      共通スタイルと 3 つのレイアウト（layout-classic / modern / natural）
  classic|modern|natural/
    content.js       内容（架空の音楽家・教室）
    theme.css        配色・書体
  build.mjs          組み立て（体験版 / 正式版）
  images/            テンプレート専用の写真（配布版にも使える。生成 AI・運営者提供）
  IMAGE_CREDITS.md   写真の出典と利用範囲
```

## 組み立て

```sh
# 体験版（STRAURA の中で公開。frontend の postbuild が自動で out/template-demo/ に作る）
node templates/build.mjs --mode demo --out /tmp/template-demo

# 正式版（購入者向け。配布 ZIP の生成は優先度 B）
node templates/build.mjs --mode production --out /tmp/template-dist
```

体験版の URL は `/template-demo/<id>/`（例: `/template-demo/classic/`）。販売ページは `/ja/business/web/personal/`（3つのデザインは `#designs`。旧 `/ja/business/web/templates/` は転送だけ）。

## 優先度 B・C で残っていること

- 配布パッケージ（README.md・CUSTOMIZE.md・AI_GUIDE.md・AI_INSTRUCTIONS.md・DEPLOY.md）と ZIP の生成
- 正式版の写真を、権利処理済みのものに差し替える（IMAGE_CREDITS.md）
- 正式版のフォームの送信先の接続
- 体験版の英語の内容（UI の文言は日英あり。`content.js` は `lang` で切り替える設計）
- 商品の管理画面、決済・有料 ZIP の安全な配布（運営者の承認が要る）
