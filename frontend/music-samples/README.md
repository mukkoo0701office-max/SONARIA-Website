# music-samples：音楽をする人・教える人に向けた見本 10 個

ホームページ制作のページ（`/business/web/personal/` の「デザインを見る」）から開く見本です。決めた経緯は `docs/decisions/0041-music-samples-20261231.md`。

- 公開先：`/sample-site/<フォルダ名>/`（`scripts/musicSamples.mjs` が postbuild で置き、体験版の帯と noindex を付けます）
- 並びの文と画像：`src/data/musicSamples.ts`、`public/images/templates/music/`（1 つにつき `-preview`・`-phone`・`-thumb` の 3 枚）
- 名前・人・公演・金額はすべて架空です

## 1 つの見本の中身

| ファイル | 役目 |
|---|---|
| `content.js` | 文・写真・予定・料金。**差し替えるのはこのファイルだけ** |
| `view.js` | 画面の組み立てと、その見本だけの機能 |
| `style.css` | 色・書体・配置 |
| `core.js`・`core.css` | 10 個で共通の部品。直すときは 10 個とも同じ中身にそろえる（テストが見る） |
| `fonts/`・`fonts.css` | 使う文字だけの書体（SIL Open Font License 1.1。書体の名前・権利の表示・全文は `fonts/LICENSE.txt`） |
| `images/` | 3DCG の絵。人は写っていない |

`content.js` の文を変えて、書体に入っていない文字を使うと、その文字だけ端末の書体で出ます。

## 確かめ方

`node --experimental-strip-types --import ./tests/resolve-ts.mjs --test tests/musicSamples.test.mjs`
