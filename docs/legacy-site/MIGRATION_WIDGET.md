# 旧ホームページ → STRAURA 移行ウィジェット

旧ホームページ（Jimdo Creator・https://www.mukkoo0701music.jp ）に置き、新ホームページ STRAURA（https://straura.jp ）へ案内するウィジェット。

- 本体: `frontend/public/widgets/legacy-migration.js`（本番では `https://straura.jp/widgets/legacy-migration.js`）
- 見た目の確認: `prototypes/legacy-migration-widget-preview.html`（わざと崩した Jimdo 風 CSS の上に3種類を並べたページ）
- 決定区分: 文言の4点（下記）は [確定]。置き場所・見た目は [提案]

## 必ず残す4点 [確定]

1. 2027年8月末を目安に閉鎖し、STRAURA へ完全移行する予定であること
2. レッスン
3. 無料楽譜ライブラリ
4. 新ホームページへの誘導（ボタン）

## Jimdo に左右されない仕組み

| 心配 | 対策 |
|---|---|
| テーマの CSS（書体・色・リンク・見出し・余白）が効いてしまう | Shadow DOM の中に描画する。外のセレクタは中に届かない |
| 書体・文字色・行間が親から継承される | 文字の設定はホストに書かず、外から届かない内側の箱に直接書く。外の `* { … !important }` にも負けない |
| Jimdo が `html` の文字サイズを変えている | 寸法はすべて px（rem を使わない） |
| スクリプトが読めなかった | タグの中に書いたリンクがそのまま表示される（予備） |
| 文言を直すたびに Jimdo を貼り直す | 文言は straura.jp 側のファイルにある。main をマージすれば、旧サイトは貼り直し不要（キャッシュは最長1時間） |

## 置き場所 [提案]

| 旧サイトのページ | 置くもの | 位置 | 理由 |
|---|---|---|---|
| ホーム（`/`） | `variant="top"`（大型・ボタン3つ） | メインの画像／最初の見出しの**すぐ下**、本文の前 | 最初に目に入るが、ヘッダーの上に割り込むほど強くしない |
| 弦楽器レッスン（`/東京都/大田区/鵜の木/ヴァイオリン塾/`） | `variant="lesson"`（小型） | ページ見出しのすぐ下、レッスン説明の前 | 申し込む前に新しい窓口を知ってもらう |
| 無料楽譜ライブラリ（`/imslp/弦楽/ヴァイオリン/無料楽譜ライブラリ/`） | `variant="scores"`（小型） | ページ見出しのすぐ下、楽譜一覧の前 | 一覧を探し始める前に、探しやすい新ライブラリを知らせる |

置かないページ: 会員限定ページ（楽譜の権利上、移行しない）、向山弦楽コミュニティHP（別サイト）。宅録受付・運指運弓・お問い合わせは今回は置かない（必要になれば `variant` を足す）。
まだ移行していない内容があるため、**リダイレクトはしない**。案内の表示だけにとどめる。

## Jimdo への貼り方

各ページの編集画面で「コンテンツを追加」→「その他のコンテンツ＆アドオン」→「ウィジェット/HTML」を選び、下のコードをそのまま貼る。

### ホーム

```html
<straura-migration variant="top"><a href="https://straura.jp/ja/">新しいホームページ「STRAURA」はこちら</a></straura-migration>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

### 弦楽器レッスン

```html
<straura-migration variant="lesson"><a href="https://straura.jp/ja/lessons/">新しいレッスンページはこちら</a></straura-migration>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

### 無料楽譜ライブラリ

```html
<straura-migration variant="scores"><a href="https://straura.jp/ja/scores/">新しい楽譜ライブラリはこちら</a></straura-migration>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

## 属性

| 属性 | 値 | 既定 |
|---|---|---|
| `variant` | `top` / `lesson` / `scores`（文言とボタンの組） | `top` |
| `size` | `large` / `compact`（大きさだけ上書き） | variant ごと（top は large、ほかは compact） |
| `heading-level` | `2`〜`4` | `2` |

## リンク先と計測

| ボタン | リンク先 |
|---|---|
| 新ホームページを見る | https://straura.jp/ja/ |
| レッスンはこちら／新しいレッスンページを見る | https://straura.jp/ja/lessons/ |
| 無料楽譜ライブラリはこちら／新しい楽譜ライブラリを見る | https://straura.jp/ja/scores/ |

すべてのリンクに `utm_source=mukkoo0701music&utm_medium=referral&utm_campaign=site_migration&utm_content=<variant>-<ボタン>` を付け、GA4 で旧サイトからの流入とボタンごとの押下数を見分けられるようにした。

## デザインとアクセシビリティ

- 色は STRAURA のトークン（`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`）。ゴールドは上辺の線と点だけで、文字色には使わない
- 警告色（赤・黄）は使わない。「お知らせ」ラベル＋閉鎖時期の太字だけで重要さを伝える
- 主ボタン（ネイビー塗り）と副ボタン（白地・ネイビー枠）で優先度を分ける。高さ 48px 以上
- スマホ（幅 600px 未満）はボタンを縦に全幅で並べ、PC は横に並べる
- `<section aria-labelledby>` で見出しと結び付け、矢印アイコンは `aria-hidden`
- キーボードのフォーカスリングを表示。`prefers-reduced-motion`・Windows のハイコントラスト（`forced-colors`）に対応

## 確認結果（2026-12-10）

Chromium で `prototypes/legacy-migration-widget-preview.html` を PC（1280px）とスマホ（390px）で表示。外側の意地悪な CSS（全要素に明朝体・紫・行間1を `!important` で指定）の中でも、書体・色・余白は崩れなかった。コンソールのエラーなし。

| PC | スマホ |
|---|---|
| ![PC](screenshots/widget-pc.png) | ![スマホ](screenshots/widget-sp.png) |
