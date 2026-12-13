# 旧ホームページ → STRAURA 移行ウィジェット

旧ホームページ（Jimdo Creator・https://www.mukkoo0701music.jp ）に置き、新ホームページ STRAURA（https://straura.jp ）へ案内するウィジェット。

- 本体: `frontend/public/widgets/legacy-migration.js`（本番では `https://straura.jp/widgets/legacy-migration.js`）
- 写真: `frontend/public/widgets/img/`（サイトの写真から `assets/photos/build_widget_images.py` で軽量な WebP を切り出したもの。人物の顔なし）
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
| Jimdo が保存時に独自タグ（`<straura-migration>`）を消す（2026-12-10 実機で確認） | 普通の `<div data-straura-migration="…">` に描画する。属性はそのまま残ることを確認済み |
| 旧サイトの本文は PC でも幅が約 570px しかない | レイアウトは画面の幅ではなく、置かれた場所の幅で切り替える（container query）。570px ではトップ用のカードを縦に並べる |
| スクリプトが読めなかった | タグの中に書いたリンクがそのまま表示される（予備） |
| 文言を直すたびに Jimdo を貼り直す | 文言は straura.jp 側のファイルにある。main をマージすれば、旧サイトは貼り直し不要（キャッシュは最長1時間） |

## 置き場所（2026-12-10 設置済み）

| 旧サイトのページ | 置くもの | 位置 | 理由 |
|---|---|---|---|
| ホーム（`/`） | `variant="top"`（大型・ボタン3つ） | メインの画像／最初の見出しの**すぐ下**、本文の前 | 最初に目に入るが、ヘッダーの上に割り込むほど強くしない |
| 弦楽器レッスン（`/東京都/大田区/鵜の木/ヴァイオリン塾/`） | `variant="lesson"`（小型） | ページ見出しのすぐ下、レッスン説明の前 | 申し込む前に新しい窓口を知ってもらう |
| 無料楽譜ライブラリ（`/imslp/弦楽/ヴァイオリン/無料楽譜ライブラリ/`） | `variant="scores"`（小型） | ページ見出しのすぐ下、楽譜一覧の前 | 一覧を探し始める前に、探しやすい新ライブラリを知らせる |

置かないページ: 会員限定ページ（楽譜の権利上、移行しない）、向山弦楽コミュニティHP（別サイト）。宅録受付・運指運弓・お問い合わせは今回は置かない（必要になれば `variant` を足す）。
まだ移行していない内容があるため、**リダイレクトはしない**。案内の表示だけにとどめる。

### 無料楽譜ライブラリ配下の記事（173ページ・自動で置く）

旧サイトの楽譜ページはブログ記事の形で約170ページある。1ページずつ手で置かず、Jimdo の「管理メニュー → 基本設定 → ヘッダー編集 → ホームページ全体」に次の1行だけを入れた（2026-12-10）。

```html
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

スクリプトは、中の一覧（`AUTO_PLACE`）にあるページでだけ、記事の日付・タイトルの直後に楽譜用（`scores`）のウィジェットを置く。一覧にないページ・手で置いたページ・Jimdo の編集画面では何もしない。
一覧は旧サイトの無料楽譜ライブラリから辿れる記事を集めたもの（倉庫ページ9件＋楽譜の記事164件。運指運弓サービスの記事は除外）。ページを足す・外すときは `AUTO_PLACE.paths` を書き換える。

### 曲ごとの案内（2026-12-13 追加）

楽譜の記事のうち、STRAURA に同じ作品があるものは、ウィジェットに曲名の入った一文を足し、主ボタンを「この曲の楽譜を見る」（STRAURA のその作品のページ）にする。楽譜ライブラリの入口へのリンクも下に残す。閉鎖の予定・レッスン・無料楽譜ライブラリ・新ホームページへの誘導の4点は変えない。

- 対応表: `frontend/public/widgets/legacy-score-map.json`（記事の path → 作品 ID・確かさ・理由）
- 作り方: `python3 tools/legacy-links/build_score_map.py`。対応表を作り直し、ウィジェットの `WORK_MAP`（`<legacy-score-map>` の区切りの中）に埋め込む。ウィジェットが別のファイルを読みに行かないので、Jimdo 側の貼り直しも、別のサイトからの読み込みの設定（CORS）も要らない
- 対応の取り方: catalog.json の版の `oldSiteUrl`（移行のときの元の記事）を候補にし（作品ページがある作品だけ）、記事の題名の作曲家と番号（op・K・D・BWV・RV・第N番）が食い違わないものだけを「高」とする。確かさ「高」だけを案内に使い、倉庫ページ・記録の無い記事・食い違う記事は、今までどおり楽譜ライブラリの入口へ案内する。旧サイトそのものは読みに行かない
- 計測: 主ボタンは `utm_content=scores-work`、入口へのリンクは `scores-scores`
- 確認: `prototypes/legacy-migration-widget-preview.html` に、`data-legacy-path` で記事を指定した見本を2つ置いた（手で置くときも同じ属性で曲ごとの案内にできる）
- CI: `tools/legacy-links/test_build_score_map.py` が、埋め込みと対応表がそろっていること・行き先の作品にサイトの作品ページがあること（カタログにあり、権利の状態が approved か pending の版にファイルがある。`catalog.ts` と同じ条件）を確かめる。作品を外した・非公開にしたときは、`build_score_map.py` を実行して対応表を作り直す
- 2026-12-13 の結果: 記事173件のうち、曲ごとの案内160件、入口のまま13件（倉庫ページ9件・記録の無い記事3件・移行の記録が別の曲を指していた記事1件）

## Jimdo への貼り方

各ページの編集画面で「コンテンツを追加」→「その他のコンテンツ＆アドオン」→「ウィジェット/HTML」を選び、下のコードをそのまま貼る。

### ホーム

```html
<div data-straura-migration="top"><a href="https://straura.jp/ja/">新しいホームページ「STRAURA」はこちら</a></div>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

### 弦楽器レッスン

```html
<div data-straura-migration="lesson"><a href="https://straura.jp/ja/lessons/">新しいレッスンページはこちら</a></div>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

### 無料楽譜ライブラリ

```html
<div data-straura-migration="scores"><a href="https://straura.jp/ja/scores/">新しい楽譜ライブラリはこちら</a></div>
<script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
```

## 属性

| 属性 | 値 | 既定 |
|---|---|---|
| `data-straura-migration` | `top` / `lesson` / `scores`（文言とボタンの組） | `top` |
| `data-heading-level` | `2`〜`4` | `2` |

## リンク先と計測

| ボタン | リンク先 |
|---|---|
| 新ホームページを見る | https://straura.jp/ja/ |
| レッスンはこちら／新しいレッスンページを見る | https://straura.jp/ja/lessons/ |
| 無料楽譜ライブラリはこちら／新しい楽譜ライブラリを見る | https://straura.jp/ja/scores/ |

すべてのリンクに `utm_source=mukkoo0701music&utm_medium=referral&utm_campaign=site_migration&utm_content=<variant>-<ボタン>` を付け、GA4 で旧サイトからの流入とボタンごとの押下数を見分けられるようにした。

## デザインとアクセシビリティ

STRAURA のトップのメインビジュアルと同じ作りにして、旧サイトの中でも「新しいサイトの入口」だと分かるようにした。

- **トップ用**: 写真（リサイタルルーム）にネイビーのグラデーション → STRAURA のテキストロゴ・ゴールドの英字ラベル「SITE RENEWAL」・明朝系の見出し。その下に本文、移行のスケジュール（現在 → 2027年8月末）、主ボタン、写真つきのカード2枚（レッスン／無料楽譜ライブラリ）
- **小型（レッスン・楽譜）**: 写真＋ロゴの帯（スマホは上、PC は左）と、本文・閉鎖時期のメモ・主ボタン
- 色は STRAURA のトークン（`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`）。ゴールドの文字は写真の暗い部分（ネイビー地）の上だけ。白地では線・点・アイコンにだけ使う
- 警告色（赤・黄）は使わない。閉鎖時期はスケジュールの終点として、太字のネイビーで示す
- 主ボタン（ネイビーのピル型）とカード（白地・写真つき）で優先度を分ける。押せる高さは 48px 以上
- 写真は装飾なので `alt=""`。意味はすべて文字で伝える。トップの写真以外は遅延読み込み
- `<section aria-labelledby>` で見出しと結び付け、ロゴと英字ラベルは読み上げない（`aria-hidden`）
- キーボードのフォーカスリングを表示。`prefers-reduced-motion`・Windows のハイコントラスト（`forced-colors`）に対応
- ロゴ画像の原本はまだ無いので、サイトのヘッダーと同じテキストのロゴ（Georgia）を使う

## 確認結果（2026-12-10）

Chromium で `prototypes/legacy-migration-widget-preview.html` を PC（1280px）とスマホ（390px）で表示。外側の意地悪な CSS（全要素に明朝体・紫・行間1を `!important` で指定）の中でも、書体・色・余白は崩れなかった。コンソールのエラーなし。
（この確認環境には日本語の明朝体が無いため、見出しはゴシックで写っている。iPhone・Mac・Windows では明朝系で表示される）

| PC | スマホ |
|---|---|
| ![PC](screenshots/widget-pc.png) | ![スマホ](screenshots/widget-sp.png) |
