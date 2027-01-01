# SONARIA UI Design System — Approved Search Prototype v1.0
Date: 2026-11-23
Status: **User-approved visual/interaction direction**. Implementation reference, not a claim of production readiness.

## Source of truth
- Interactive standalone demo: `prototypes/score-search-ui-v1.html`.
- This file is an implementation-oriented reference for Claude and future site components.
- Original ChatGPT in-conversation prototype used DIL components; the HTML file is a **faithful independent implementation of the approved appearance and core interactions**, not a byte-identical export.
- Sample work data, PDF counts and personnel counts are illustrative only; not real catalog records. In particular "5+" is a broad demo bucket, **not an authoritative count for orchestral/concerto works**.
- Brand logo in prototype is text-only. Replace with the actual approved logo asset once supplied; do not fabricate the original graphic.

## Design tokens (approved direction)
> **2026-12-23 改訂（2026-12-24 運営者の「はい」で確定）**：色・角の丸み・見出しの書体は「白と深い青」に変わった。いまの値は下の「2026-12-23 白と深い青」と `docs/decisions/0026`。次の行の色と角の値は、前の版の記録として残す。その節の最後にある「季節の差し色（未決定）」も、2026-12-24 に採用が決まり、本番で付けている（細い線・背景の飾り・淡い面の色味だけ。値と切り替わる日は 0026）。

- Primary navy: `#182B45`; accent gold: `#B79656`; page background: `#FAF9F6`.
- White cards: `#FFFFFF`; muted text: `#667085`; subtle borders: `#E5E0D6`.
- Cards: ~16–17px rounded corners, 1px borders, white on warm off-white background.
- Controls: rounded chips for performer counts; white bordered selects; navy selected chips and primary buttons; gold used sparingly.
- Responsive: mobile-first, generous whitespace, 2-column selects when width allows.
- Typography: accessible system sans for content, elegant serif brand treatment pending actual logo asset.
- Accessibility: visible focus rings, labels, keyboard-operable native controls, state conveyed via aria-pressed/aria-expanded, contrast audit required.

## Search page reference interaction contract
1. Header SONARIA / SONG × ARIA; language switch JA/EN.
2. Search input across Japanese/English titles and composer aliases.
   - **2026-12-01 改訂（運営者の確定仕様）**: 検索欄 1 つで「作曲家 → 曲種 → 作品番号」を段階的に選ぶ入力補完にする。選んだ条件は検索欄の中にネイビーのチップで並べ、× で個別に外せる。候補を選ぶ・文字を打つだけでは検索も画面遷移もせず、「この条件で探す」か Enter（候補を選んでいないとき）で検索する。候補は収録作品だけから作り、作品は作品 ID（URL の `work`）で選ぶ。番号は曲名の番号と作品番号を数として比べる（部分一致に頼らない）。実装: `frontend/src/lib/scores/stages.ts`、`frontend/src/components/scores/ScoreSuggestInput.tsx`。下のチップ・セレクトの絞り込み（7.）は従来どおり即時に反映する
   - **2026-12-24 改訂（運営者の指示。`docs/decisions/0032`）**: 3〜6 の絞り込みの欄をやめ、探し方を検索欄と「編成から選ぶ」バナーの 2 つにする。選んだ条件はすべて検索欄のチップに並び、× で外すとすぐ結果に効く。トップページと楽譜検索ページは同じ部品（`ScoreSearch`）を使う
   - **2026-12-25 改訂（運営者の指示。`docs/decisions/0035`）**: バナーを押すと、検索欄に入った名前のすぐ後ろにカーソルが来る。候補は文字を打つまで開かず、どの言語でも 1 文字目で開き、全部消すと閉じる。スマホでは打っている間だけ上の帯を画面に留めず、結果と候補が見える高さを確保する
3. Performer chips: All, 1, 2, 3, 4, 5+.
4. Instrumentation select: All, Strings, Piano, Orchestra, Mixed (expand taxonomy later).
5. Musical form select: All, Chamber, Sonata, Concerto, Symphony, Suite (expand taxonomy later).
6. Advanced disclosure: period (All, Baroque, Classical, Romantic).
7. Immediate combined filtering, result count, reset.
8. Sorting by title/composer/PDF count.
9. Result cards: icon, work title, composer, performer/ensemble/form badges, PDF count, bookmark, expandable details.
10. 5 results per page, next/previous navigation, empty state.
11. Detail expansion includes an intentionally disabled PDF button until real assets and rights clearance are connected.
12. User language switch changes UI text and displayed titles without resetting current search.
13. Browser language auto-defaults to English for non-Japanese locales and Japanese for Japanese locales. **Production**: explicit preference must override automatic choice; route-based /ja and /en URLs, hreflang, server/client consistency and persistence remain to implement.

## Site-wide component reuse
- Header, locale switch, search field, chips, select, disclosure, card, badges, bookmark, primary/secondary buttons, pagination, empty/loading/error states, labels and alerts.
- Apply these components to homepage, score catalog, work detail, PDF preview, teacher directory, teacher signup, teacher dashboard, articles, services, community and admin.
- Keep page-specific workflows distinct: teacher forms must prioritize privacy, validation and accessibility; admin tools should prioritize information density without sacrificing clarity.
- Maintain design tokens in a shared CSS variable/theme system, not scattered literal colors.

## Catalog model / production corrections
- Separate `Work` from `Edition` / `ScoreAsset`; one canonical work page with multiple movements, editions, parts and legally cleared PDFs.
- Filter `performer_count` on the **specific edition/arrangement**, not just on an abstract work; orchestral scoring is not reliably modeled as a fixed 5.
- Instrumentation and musical form are independent facets; allow multi-valued tags and richer controlled vocabulary (woodwind, brass, voice, mixed, piano + strings, etc.).
- Localized title aliases, catalog number, composer and instrument synonyms are searchable.
- Persist filter state in URL query params for shareability, back/forward, SEO-safe navigation.
- Bookmark persistence requires a privacy-conscious user preference design; demo bookmarks are memory-only and reset on reload.
- Never show a PDF as available until `rights_status=approved`; handle takedowns and withdrawal.
- Do not load large PDF preview until requested; offer download fallback.
- Avoid large client-side catalog bundles; use indexed server search or a suitable search backend once corpus grows.

## Ads / bilingual / performance
- Default target: two clearly marked affiliate placements on substantive public content pages, with exceptions for auth, registration, contact, legal, checkout, admin and short pages.
- No affiliate ad masquerading as a download action. Reserve layout space to prevent CLS.
- Shared components and data across Japanese/English pages; separate editorial copy, localized SEO titles and descriptions, hreflang.
- Performance: minimal JavaScript, lazy-loaded PDFs/images, sensible caching, keyboard access, no blocking scripts.
- Sakura hosting capabilities must be confirmed before framework/CMS/DB decisions.

## Claude implementation checklist
- Treat this prototype as the **approved UI baseline**; do not redesign its palette, chip behavior, card density or information hierarchy without proposing and documenting a reason.
- Translate prototype into reusable production components with types, tests, semantic markup and responsive/a11y checks.
- Provide states: default/hover/focus/selected/disabled/loading/empty/error.
- Audit color contrast, keyboard navigation, screen-reader announcements, Japanese/English text overflow.
- Validate real catalog taxonomy, edition-level performer counts, rights gating, query URL persistence and search scaling.
- Link each new UI page back to this design-system reference in the PR.
- Do not publish production, move domains, alter rights status or make purchases without human approval.

## Acceptance
- Visually coherent with prototype at phone and desktop widths.
- Combined filters and sorting correct, pagination correct, reset works.
- Language switch retains current work context and explicit preference.
- No false download affordance; real PDF only when cleared.
- No fabricated teacher entries, fees, paid rankings or personal information leaks.

## 改訂の記録

### 2026-12-09 検索系の仕組みの統一（運営者の指示）
- 理由: 検索ページで結果までが長く、余計な条件・一覧が目に入る。ボタンに押した手応えがない。
- 絞り込み: 楽譜検索・講師検索とも `components/search/FilterPanel`。**画面幅にかかわらず既定で畳む**（以前は PC だけ常に表示）。開閉ボタンに選択数、開いた最後に「n 件を表示」。
- 畳める欄: `components/search/Disclosure`（ネイティブの `<details>`）。使う頻度の低い条件（編成・詳細条件）、トップの「種類・演奏人数」「作曲家から探す」、楽譜検索ページ下の一覧（おすすめ・新着・作曲家・編成）に使う。選択中の条件があれば開き、見出しの横に出す。中身のリンクは HTML に残る。
- ボタンの質感: `globals.css` の `.tactile`（下に小さな影、押すと 1px 沈んで影が内側に。紺のボタンは上に薄い光沢）。色はトークンだけを使う。動きを減らす設定では沈まない。
- チップの配色・選択の振る舞い（aria-pressed・件数表示・0 件を出さない）は変えていない。

### 2026-12-22 縦に長い案内ページの目次（運営者の指示）
- 理由: 売り場のページがスマホで 6〜14 画面分あり、読みたい所まで送るのが大変。
- 部品: `components/layout/PageToc`。画面の左下に浮かぶ「目次」ボタンを押すと、スマホは下から、幅 640px 以上は左下に一覧が開く。本文の中に場所を取らないので、ページは長くならない。
- 付けるページ: スマホ（390×844）で 6 画面分を超える案内ページだけ（個人向け・Web・AI 顧問・企業向け・運指運弓・録音）。測った値と呼び名は `data/pageToc.ts`。
- ページ内リンクで飛んだとき、見出しが上の帯（スマホ 156〜170px）に隠れないよう、`globals.css` で余白を広げた。
- 色・角丸・影は「先頭へ戻る」のボタンと同じトークンだけ。
- 目次と「先頭へ戻る」のボタンは、どちらも体験版の小窓に重なる間は隠す（`lib/floating`）。目次は、ページのいちばん下でも隠す。

### 2026-12-22 ホームページのデザインを選ぶ所を、横スワイプと小窓にする（運営者の指示）
- 理由: カードが縦に 3 枚並び、スマホでは見比べるのに 2 画面分送る必要があった。トップのメインビジュアルと同じ形なら、めくって選べる。
- 部品: `components/business/DesignCarousel`。大きな画像を横にめくり、下の小窓（画像・デザインの名前・見本の業種）を押すとそのデザインに移る。真ん中のカードを押すと見本のホームページが開く。
- 選ぶ単位はデザイン（Classic・Modern・Natural）。見本サイトは 1 デザインにつき 1 業種なので、デザインを選べば見本も決まる。
- 画像は見本サイトの実物の画面だけ（`assets/photos/build_design_slides.py`）。スマホではスマホの画面、パソコン幅ではパソコンの画面を見せる。
- 動きはブラウザの横スクロール（scroll-snap）。同じ並びを 3 組置いて終わりなく回り、左右にいつも次の画像がのぞく。自動では進まない。

### 2026-12-23 白と深い青（運営者が選んだ組。`docs/decisions/0026`）
- 理由：色合いが濃く見える（個人向けのページのスマホの最初の画面は、紺が画面の半分以上だった）。カード・文字・動きも単調。好感と安心感があり、フォーマルな見た目にしたい。
- 色：地 `#FFFFFF`、淡い面 `#F1F5F9`、主 `#1F4E79`、金 `#C2994B`、文字 `#1D2B3A`、補助の文字 `#4A5A6A`、線 `#CFDAE5`、入力欄の枠 `#6F839A`。値の置き場は `frontend/src/app/globals.css` の `:root` だけ。
- 使い分け：深い青はボタン・見出し・選んだ札・細い印だけ。広い面（最初の画面・帯・囲み）は淡い面。金は細い線と飾りだけで、文字には使わない（白地で 2.64:1）。
- 角：カード 10px、入力欄とボタン 8px、札 6px。カードは 1px の線。
- 書体：見出しは端末に入っている明朝（読み込みなし）、本文は今までどおりのゴシック。h1 の下に 56×2px、区画の見出しの下に 40×2px の細い線。
- 動き：最初の画面の見出しが浮かんで線が伸びる。下の区画のカードは、画面に入ると 0.12 秒ずつずれて浮かぶ（`data-reveal`）。どれも 1 回だけ、動きを減らす設定では動かさない。フォーム・検索結果・管理画面には付けない。
- 文字の読みやすさ：文字・深い青・補助の文字は、白・淡い面・札の面のどれでも 4.5:1 以上（`frontend/tests/themeColors.test.mjs` が毎回計算する）。
- 季節の差し色（未決定）：細い線と淡い面の色味だけを季節で変える案。

### 2026-12-24 楽譜検索の「編成から選ぶ」バナー（運営者の指示。`docs/decisions/0027`）
- 理由：旧サイトの楽譜ライブラリは編成ごとに色が違い、それが人気の理由の一つだった。写真の入口を、角の丸いバナーで戻す。
- 部品：`components/scores/TopicBanners`。検索欄の下に 9 つ。スマホ 2 列（高さ 84px）、640px から 3 列（104px）。角 20px（`--radius-banner`）。
- 色：入口ごとに「上の色・下の色・文字」の 3 つ（`globals.css` の `.topic-*`）。入口と、選んだ後の件数の枠だけに使う。ボタン・見出し・チップの深い青は変えない。
- 選んだ印は、内側の太い枠・✓・`aria-pressed`。色だけで伝えない。

### 2027-01-01 背景の柄を外す（運営者の指摘「細かすぎるから目が疲れる」。`docs/decisions/0045`）
- 理由：月替わりの小さな柄が全ページの後ろに並び、トップなどの見出しや本文に重なっていた。1 月は灰色なので汚れのようにも見えた。
- ページの地は無地の白（`#FFFFFF`）。文字の後ろに、繰り返しの柄や薄い絵を敷かない。
- 季節感は、線の上に立つ月ごとの絵（`components/layout/SeasonalFriend`）と、細い線・淡い面の差し色だけで出す。
