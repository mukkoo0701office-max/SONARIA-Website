# ホームページテンプレート（Web・AI 事業）

音楽家・音楽講師・個人教室向けに販売する予定のホームページテンプレートの原本です。
決定の記録: [docs/decisions/0006-web-templates-20261203.md](../docs/decisions/0006-web-templates-20261203.md)

## 方針

- **ビルド不要。** HTML・CSS・JavaScript だけで動く。購入者はレンタルサーバにファイルを置くだけで公開できる
- **内容は 1 ファイル。** 文章・料金・写真・コンサートなどは `content.js`、配色は `theme.css` にまとめる。AI に更新を頼むときも、基本はこの 2 つだけを書き換える
- **体験版と正式版は `mode.js` で切り替える。** 体験版（`demo: true`）だけが販売ページへ戻るバナーを作る。CSS で隠すのではなく、要素そのものを作らない
- **体験版のフォームはどこにも送信しない。** 決済・メール送信・予約登録・外部通信は一切しない（`frontend/tests/webTemplates.test.mjs` で固定）
- 正式版のフォームは、送信先を設定するまで送信ボタンを押せない（設定方法は配布パッケージの DEPLOY.md。優先度 B で作成）

## 構成

```
templates/
  core/template.js   共通エンジン（描画・フォーム・カレンダー・カート・チケット・体験版バナー）
  core/base.css      共通スタイルと 3 つのレイアウト（layout-classic / modern / natural）
  classic|modern|natural/
    content.js       内容（架空の音楽家・教室）
    theme.css        配色・書体
  build.mjs          組み立て（体験版 / 正式版）
  IMAGE_CREDITS.md   写真の出典と利用範囲
```

## 組み立て

```sh
# 体験版（SONARIA の中で公開。frontend の postbuild が自動で out/template-demo/ に作る）
node templates/build.mjs --mode demo --out /tmp/template-demo

# 正式版（購入者向け。配布 ZIP の生成は優先度 B）
node templates/build.mjs --mode production --out /tmp/template-dist
```

体験版の URL は `/template-demo/<id>/`（例: `/template-demo/classic/`）。販売ページは `/ja/business/web/templates/`。

## 優先度 B・C で残っていること

- 配布パッケージ（README.md・CUSTOMIZE.md・AI_GUIDE.md・AI_INSTRUCTIONS.md・DEPLOY.md）と ZIP の生成
- 正式版の写真を、権利処理済みのものに差し替える（IMAGE_CREDITS.md）
- 正式版のフォームの送信先の接続
- 体験版の英語の内容（UI の文言は日英あり。`content.js` は `lang` で切り替える設計）
- 商品の管理画面、決済・有料 ZIP の安全な配布（運営者の承認が要る）
