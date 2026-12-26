# SONARIA Website — AI コーディングガイド

このファイルは Claude Code 等の AI ツールがコードを生成・修正するときに参照するコンテキストです。
**仕様の正本は `docs/` の各文書**です。このファイルはそれらの要点と、実装時の共通ルールをまとめたものです。食い違いがあれば `docs/` を優先し、食い違いを PR で報告してください。

---

## 正本となる文書

| 文書 | 内容 | 扱い |
|---|---|---|
| `docs/SONARIA_PROJECT_VISION.md` | ブランド・サイトの位置づけ・主要機能・講師ディレクトリのルール | 決定事項 |
| `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` | 承認済みのデザイントークン・検索 UI の振る舞い | **承認済み UI の基準** |
| `prototypes/score-search-ui-v1.html` | 承認済み検索 UI の動くデモ | デザインの見本 |
| `docs/SONARIA_SITE_ARCHITECTURE_DRAFT_v0.2.md` | サイトマップ・データモデル・移行・広告・技術選定の検討案 | **ドラフト（未承認）** |
| `docs/SONARIA_TEACHER_DIRECTORY_UI_SPEC_v1.0.md` | 講師検索・簡易プロフィールの UI 仕様（B案） | 承認済み（2026-11-23） |
| `docs/SONARIA_FREE_SCORE_LIBRARY_AND_CATALOG_v1.0.md` | 無料楽譜ライブラリ・全作品一覧の UI 仕様 | 採用決定（2026-11-24・未実装） |
| `docs/decisions/` | 運営者の決定の記録（0001・0002・0004〜0014・0016〜0036） | 決定事項 |
| `docs/web-business/` | Web 制作事業の総合設計（制作サービス・キャンペーン・実績・テンプレート・自動化） | **設計（未実装）**。0013 の [確定] 以外は提案 |
| `docs/payments/`・`docs/admin/`・`docs/lessons/` | お支払い・管理画面・レッスン予約の設計と決定 | 決定事項（各文書の決定区分に従う） |
| `docs/seo/SEARCH_CONSOLE.md` | 検索エンジン・AI 検索への対応方針と公開時の手順 | 決定事項 |
| `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md` | 法的防御・セキュリティの監査結果と要承認事項 | 監査記録（専門家の確認は経ていない） |
| `docs/proposals/` | 個別の提案 | 未承認 |

### 決定区分（`docs/SONARIA_SITE_ARCHITECTURE_DRAFT_v0.2.md` と共通）

- **[確定]** 運営者が明示した事業ルール。実装時に無断で変更しない
- **[提案]** 技術・UI の推奨案。比較検討してよい
- **[要決定]** 運営者の判断が必要。未決定のまま不可逆な処理をしない
- **[要検証]** 実地調査・法務・性能測定などが必要

---

## ブランディング [確定]

- 名称は **STRAURA（ストラウラ）**。由来は Strings × AURA（2026-12-09 運営者の指示でサイトの表記を SONARIA から変更。`docs/decisions/0009-rename-straura-20261209.md`）
  - 商標の出願はまだ（出願する方針は変わらない）。2026-12-09 運営者の決定で、**出願前に straura.jp で本番公開する**（`docs/decisions/0010-production-launch-straura-jp-20261209.md`）
  - リポジトリ名（SONARIA-Website）・Cookie 名（sonaria_lang）・保存キー・環境変数・Apple カレンダー名・GA4 のプロパティ名など、利用者に見えない内部の名前は SONARIA のまま
  - 以下の文書・ルールの「SONARIA」は、サイト名としては STRAURA と読み替える
  - 2026-12-08: 将来のブランド名の第一候補は **STRAURA（ストラウラ。Strings × AURA の造語）**（SONG & ARIA は説明的すぎて登録が難しいため見送り）。J-PlatPat の確認・出願は未了。**正式名称は SONARIA のまま**で、改名・ドメイン変更は出願と運営者の承認の後。準備: `docs/brand/BRAND_MIGRATION_PLAN.md`
  - ブランド名はコードに直書きせず `frontend/src/data/brand.ts` から読む（文言の中の名前は辞書のまま）
- **管理者個人の宣伝サイトにしない。** 主語は常に「SONARIA」。個人名・個人の音楽性は、管理人プロフィールページと法定表示以外で前面に出さない
  - 2026-12-10 運営者の決定: 例外として、講師登録ページ（`/teachers/register/`）に限り代表メッセージを載せてよい（`docs/decisions/0012-teacher-register-message-20261210.md`）
  - 2026-12-10 運営者の決定: 例外として、ホームページ制作のページ（`/business/web/` 以下）に限り、制作者として代表・向山有輝の名前を出してよい（`docs/decisions/0013-web-service-redesign-20261210.md`）
  - 2026-12-13 運営者の決定: 例外として、個人レッスンのページ（`/lessons/`）に限り、管理人の写真（`/about/#curator` と同じもの）と名前を出してよい。サイトの黎明期のため（`docs/decisions/0016-lessons-curator-photo-20261213.md`）
  - 2026-12-05 運営者の指示: 管理人プロフィールは「SONARIAについて」（`/about/`）の「管理人について」セクション（`#curator`）に統合した。旧 `/profile/` は転送のみ。SONARIA の説明を先に置き、主語は SONARIA のままにする
- サイトは**中立的な音楽プラットフォーム**。楽曲・楽譜・演奏者／講師・コミュニティ・音楽教育の利便性と品質を優先する
- **ロゴは最終承認済み画像の原本だけを使う。** 原本が `assets/` などにコミットされるまでは、テキストのロゴで代用する。似た画像を生成・描画して代わりにしない
- 日本語・英語の両対応を前提にする

---

## AIフロントエンドUI/UX品質規約 [提案]

共通の品質向上ガイド: [`docs/AI_FRONTEND_UIUX_STANDARDS_JA.md`](docs/AI_FRONTEND_UIUX_STANDARDS_JA.md)。Claude Code・Codex・Cursor・Antigravity等でUI改善作業を始める際は必ず確認する。**承認済みデザイントークン・既存の確定仕様が優先**。外部Skillは自動インストール済みとはみなさない。UI変更後は状態別テストと、可能ならPlaywrightによるPC/スマホ・日英の実ブラウザ検証を実施する。

---

## デザイン [確定: 承認済みの基準]

`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` と `prototypes/score-search-ui-v1.html` を基準にする。
**配色・チップの挙動・カードの密度・情報の階層を、理由を書いた提案なしに変えない。**

### デザイントークン

2026-12-23 から「白と深い青」（`docs/decisions/0026`）。値の置き場は `frontend/src/app/globals.css` の `:root` だけ。管理画面も同じ色（2026-12-24。`docs/decisions/0028`）。

| トークン（クラス名） | 値 | 用途 |
|---|---|---|
| `--color-navy`（navy） | `#1F4E79` | 主の色。ボタン・見出し・選択中のチップ・細い印。**広い面には敷かない** |
| `--color-gold`（gold） | `#C2994B` | 金。ロゴの下の文字・保存の星 |
| `--rgb-accent`（accent） | 金と同じ | 細い飾りの線・背景の飾り（季節の色を付けるときはここが変わる） |
| `--color-page`（page） | `#FFFFFF` | ページの地 |
| `--color-bg`（paper） | `#F1F5F9` | 淡い面。最初の画面・帯・カードの中の囲み |
| `--color-card`（card） | `#FFFFFF` | カードの地 |
| `--color-ink`（ink） | `#1D2B3A` | 文字 |
| `--color-muted`（muted） | `#4A5A6A` | 補助の文字 |
| `--color-border`（line） | `#CFDAE5` | 区切りの線・カードの枠 |
| `--color-field`（border-muted） | `#6F839A` | 入力欄の枠 |

- トークンは**共通の CSS 変数／テーマに定義**し、色の値をコンポーネントに直書きしない
- カード: 角丸 10px、1px の線、白い地。押せるカードは `card-lift`
- チップ: 角丸の完全な丸（pill）。選択中は深い青
- セレクト: 白地＋枠線。幅に余裕があれば2カラムに並べる
- 書体: 見出しは端末に入っている明朝（`font-brand`。文字のファイルは読み込まない）。本文はシステムのサンセリフ（`system-ui, -apple-system, "Noto Sans JP", sans-serif`）
- 見出しの下の細い線: h1 は自動で付く。区画の見出しは `heading-rule`
- 動き: 下の区画のカードに `data-reveal=""` を付けると、画面に入ったときに 1 回だけ浮かぶ。フォーム・検索結果には付けない

### コントラスト（`frontend/tests/themeColors.test.mjs` が毎回計算する）

| 組み合わせ | 比率 | 判定 |
|---|---|---|
| 白文字 on 深い青 | 8.66:1 | OK |
| 深い青の文字 on 淡い面 | 7.91:1 | OK |
| 補助の文字 on 白 / on 淡い面 | 7.09:1 / 6.47:1 | OK（本文サイズ可） |
| 入力欄の枠 on 白 / on 淡い面 | 3.90:1 / 3.56:1 | OK（WCAG 1.4.11 の 3:1 以上） |
| **金の文字 on 白** | **2.64:1** | **NG（大きい文字でも 3:1 に届かない）** |
| 線 `#CFDAE5` on 白 | 1.42:1 | 装飾の区切りなら可。**入力欄の枠には使わない** |

- **金は文字色に使わない。** 線・飾りだけに使う

### レスポンシブ

- **モバイルファースト。** スマホ向けのスタイルを基本にし、幅が広がるにつれて上書きする
- 余白は広めにとる

---

## 技術スタック

### 画面（フロントエンド） [確定]（`docs/decisions/0001-phase1-static-site.md`）

- Next.js 15（App Router）／TypeScript／Tailwind CSS v3、**静的書き出し**（`output: "export"`, `trailingSlash: true`）
- URL は `/ja/...` と `/en/...`（ほか de・fr・es・it）。`/` の振り分けは Cloudflare Pages Functions（`frontend/functions/index.js`）
- 静的書き出しのため、**`next/image` の最適化・Server Actions・API Routes・ミドルウェアは使わない**。画像は通常の `<img>`
- **配信は Cloudflare Pages**（2026-12-08 決定 `docs/decisions/0008-cloudflare-hosting-20261208.md`。さくらは使わない）。**本番は https://straura.jp**（main をマージすると反映。0010）。PR の確認用は `<ブランチ名>.sonaria-website.pages.dev` と GitHub Pages（`/SONARIA-Website`）。straura.com が空けば .com を本命にする（0008）
- 楽譜 PDF は Cloudflare R2（https://files.straura.jp）から配る。取り込みは今までどおり GitHub のリリース経由で、反映のたびに R2 へ自動で複製する（0011）
- 管理画面は `SONARIA_ADMIN=1`（本番・ログインだけ）か `SONARIA_ADMIN_PREVIEW=1`（確認用・デモ閲覧つき）のビルドでだけ生成する

### サーバー処理 [確定]（`docs/decisions/0004-launch-decisions-20261128.md` #2）

- フォームの受付・管理画面のデータ・お支払いの記録は **Supabase**（Edge Functions と Postgres。`supabase/`）
- カード決済は Stripe（**本番の鍵は運営者の承認まで使わない**）。銀行振込は日本国内のみで、振込先は管理画面の「料金」から登録する（リポジトリに置かない）
- レッスンの予定は Apple カレンダー（CalDAV）に同期する（`docs/lessons/APPLE_CALENDAR.md`）
- 講師はフォーム（`/teachers/register/`）から申請 → 在籍・卒業を AI（Gemini の有料の利用枠。月 5 ドルまで。本名・メール・電話番号は送らない）が公開ページで確認できた講師は自動で掲載の対象にし、確認できなければ管理人が確認書類で確かめた講師だけを掲載の対象にする。自己申告だけでは載せない。サイトに出すのは、管理画面の「掲載の開始」を入れてから（目安は掲載待ち 20 人。2026-12-13 運営者の決定）。掲載中の講師はデータベース（`public.published_teachers()`）からページを開いたときに読む。管理人はいつでも非公開・却下にできる（2026-12-10 運営者の決定 `docs/decisions/0014-teacher-auto-publish-20261210.md`）
- 詳細: `docs/payments/PAYMENTS_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`docs/setup-backend.md`

---

## 機能ごとの不変ルール [確定]

### 講師ディレクトリ

- 登録・掲載・問い合わせ・紹介は**完全無料**。有料の優先掲載・紹介料・仲介手数料の仕組みを作らない
- **レッスン料金・価格帯を表示しない。料金の入力欄・検索・絞り込みも作らない**
- 対象は音楽大学の在学生または卒業生。楽器カテゴリはピアノ・木管・弦・金管の4つ（複数登録可）
- 年齢は任意で**年代のみ**表示。生年月日は公開しない。年齢で順位付けしない
- 運営者による優先表示をしない。架空の講師・架空の評価を作らない（デモデータも本番に混ぜない）
- 公開プロフィールと本人確認情報を分ける。連絡先（メール・電話番号）・確認書類・住所を一般公開しない
- 掲載の判断（0014）: AI は根拠の引用が読んだページの原文と一致したときだけ「確認済み」にする。講師本人の変更は確認を通ってから反映し、表示名・大学名・在籍状況の変更は在籍・卒業を確認し直す。写真は確認を通ったものだけを出す
- 導線は **検索結果 → SONARIA 内の簡易プロフィール → 講師本人の公式サイト／SNS**（承認済み B案）。講師ごとのブログ記事は作らない
- SONARIA 経由の問い合わせフォームは**未承認**。前提にして作らない

### 楽譜ライブラリ

- ~~`rights_status = approved` になるまで PDF を公開・ダウンロード可能に見せない~~ → **運営者の決定（2026-11-28）により、権利確認前（pending）の版も本番で公開する。** 権利に問題があると判断した版は非公開にする（`docs/decisions/0004-launch-decisions-20261128.md`）
- 閲覧できること＝再配布してよいこと、ではない
- 作品（Work）と版（Edition）／ファイル（ScoreAsset）を分けて扱う
- 大きな PDF は求められるまで読み込まない

### 広告・アフィリエイト

- 「広告」「PR」と明示する。ダウンロード・送信・ナビの操作ボタンの隣に置かない
- 登録・ログイン・問い合わせ・決済・法務・管理画面には原則出さない
- 表示する枠はサイズを確保してレイアウトのずれ（CLS）を防ぐ
- Google AdSense の ID・有効化はリポジトリ変数（`ADSENSE_CLIENT`・`ADSENSE_MODE`・`ADSENSE_SLOTS`）で行い、ID をコードに書かない。**審査に通るまで `ADSENSE_MODE` は off**（`docs/ads/ADSENSE_PLAN.md`）

---

## コーディング規約

### 共通

- コンポーネントは**コンテンツの文言を持たない**。文言・設定値はデータファイル（または CMS）から受け取る
- 日英の文言は同じ構造のデータで持ち、UI に直書きしない
- 絞り込みの状態は URL のクエリに保持する（共有・戻る操作・SEO のため）
- ファイル名・コンポーネント名は PascalCase
- Tailwind を使う場合、クラス名は**リテラルで直書き**する（`bg-${name}` のような動的生成は効かない）

### 状態

すべての UI 部品に `default / hover / focus / selected / disabled / loading / empty / error` の状態を用意する。

### アクセシビリティ

- フォーカスリングを見えるようにする
- フォーム部品にはラベルを付ける。ネイティブ要素を優先し、キーボードで操作できるようにする
- 開閉・選択の状態は `aria-expanded` / `aria-pressed` などで伝える
- 装飾要素には `aria-hidden="true"`、画像には `alt`（装飾なら `alt=""`）
- 動きは最小限にし、`prefers-reduced-motion` に対応する
- 日本語・英語の両方で文字があふれないか確認する

### コメント

- ビジネスロジックや非自明な制約には**日本語でコメント**を書く
- 仮実装には `// TODO:` または `// 仮:` を付ける

---

## 運用ルール

- 変更は**ブランチを切って PR** にする。main へ直接 push しない
- 新しい UI ページの PR には `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` へのリンクを書く
- 確定事項を黙って上書きしない。変えたい場合は PR か別ファイルで提案する
- **PR のマージ（＝本番公開）は、inspector の検品に合格し（合格時のコミットのまま）、GitHub の自動チェックがすべて成功し、依頼の範囲で役に立つ変更のときだけ AI が行ってよい**（2026-12-11 運営者の決定。迷うもの・方針が決まっていないものは運営者に聞く。マージ後は本番の表示を確かめる）
- **マージを通さない直接の本番デプロイ（wrangler deploy など）は AI が行わない**
- **ドメイン移転・DNS・権利ステータスの変更・削除・支払い／契約・Stripe の本番切り替えは、人間の承認なしに行わない**
- Supabase への本番反映（supabase-deploy ワークフロー）は、マージ済み（inspector 合格・自動チェック成功）のコードと移行（migrations）を反映するためなら AI が実行してよい（2026-12-12 運営者の決定）。Secrets・Variables を変えた直後の実行と Stripe の本番切り替えは運営者が行う。実行の前に migrations の SQL を読み、DROP・DELETE・TRUNCATE・データが失われる ALTER・大量の UPDATE があれば実行せず運営者に確認する
- 秘密情報（API キー・パスワード・個人情報）をコミットしない
- 詳細は `docs/workflow.md`

### Claude Code の安全設定

- 運営者の業務全体の共通ルール（安全ルール・文章とデザインの基本・完了前の検品）は、非公開の司令塔リポジトリ claude-hub にあり、プラグイン `mukoyama-hub` として運営者の claude.ai アカウントから読み込まれる。読み込まれていれば、セッション開始時に「作業前の確認事項（claude-hub より自動読み込み）」が表示され、破壊的なコマンドと秘密情報の書き込みはフックが止める
- このリポジトリの `.claude/settings.json` は、プラグインが無いときにも効く最低限の禁止リスト（強制 push・main への直接 push・`rm -rf`・Cloudflare 上の削除など）と、承認が要る操作（PR のマージ・本番デプロイ・シークレットの操作）を持つ。中身は claude-hub の `.claude/settings.json` と同じにそろえ、片方だけを変えない
