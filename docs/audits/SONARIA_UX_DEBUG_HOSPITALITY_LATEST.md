## 2026-12-10 14:17 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規問題2件（コード上の懸念。実サイトでの発生は未確認）。** 前回main `2b042c348d17aaaf53c134893c7fe506af2fff0e` と現行mainをGitHub compareで照合し、9コミット・11ファイル変更。変更は主に旧JimdoサイトからSTRAURAへ誘導するウィジェットの新設、画像・移行手順、Cloudflareキャッシュとテスト。既存のVisual check・本番CI・Stripe設定等の修正ファイルは差分に含まれないため継続扱い（今回再実行・実動作確認なし）。`CLAUDE.md`、移行仕様、ウィジェットJS、Cloudflare設定・テスト、既存ワークフローを確認。

### 重要度上位5件

1. **LEGACY-WIDGET-001｜高・新規｜コード確認済み、実環境発生は未確認**。対象：`frontend/public/widgets/legacy-migration.js`（blob `ab27dd7f`）、`docs/legacy-site/MIGRATION_WIDGET.md`。根拠：`mount()` は `data-straura-mounted=1` を設定した後に `attachShadow().innerHTML` を実行する。途中例外で空のShadow Rootができた場合、元の予備リンクはShadow DOMに隠れ、再実行時も `shadowRoot`/mounted属性により復旧しない。仕様書が保証するのはスクリプト未読込時の予備リンクであり、描画途中の例外ではない。再現：隔離DOM環境で `attachShadow` または `innerHTML` を一度例外化し、リンクの可視性・再試行を検査。影響（推測）：旧サイトの重要な移行導線が消失。**Claude指示**：描画を安全に完了してからmountedを確定し、失敗時はShadow Rootの状態を検知して可視の代替リンクを維持。DOM例外・重複読込・旧ブラウザをテスト。文面改善前「新しいホームページ『STRAURA』はこちら」（失敗時は非表示になり得る）→改善後「新しいホームページ『STRAURA』へ移動する」（描画失敗時も常に表示）。

2. **LEGACY-WIDGET-002｜中〜高・新規｜コード確認済み、UX影響は推測**。対象：`frontend/public/widgets/legacy-migration.js`、`docs/legacy-site/MIGRATION_WIDGET.md`。根拠：全寸法・文字サイズをpx固定し、`:host{all:initial !important}`、内部 `.w{font-size:15px}`、見出し・説明もpx固定。Jimdoのスタイル汚染には有効だが、旧サイト側の文字サイズ設定やユーザー設定の拡大に追従しにくい可能性がある。再現：iOS Safari/Android Chromeで文字だけ拡大、200%ズーム、320px幅、OSの大きな文字設定を比較し、折返し・欠け・操作可能性を確認。影響（推測）：視力の弱い利用者の読みづらさ。**Claude指示**：Jimdoの外部CSSからの隔離を維持しつつ、ブラウザの文字拡大に追従する設計と最小幅での自動改行を検証し、実機・Playwrightのアクセシビリティ回帰テストを追加。文面改善前「2027年8月末を目安に、現サイトは閉鎖予定です」→改善後「このサイトは2027年8月末ごろに閉鎖予定です。レッスンと無料楽譜は新サイトでご案内します」（視認性と情報の自己完結性を検証）。

3. **SEC-VISUAL-001｜最優先・継続｜コード確認済み**。対象：`.github/workflows/visual-check.yml`。根拠：PR由来コードのbuild/撮影と書込権限付きのpush・コメントを同一ジョブで扱う構成。再現：workflowの権限と各stepの実行順を静的追跡。影響（推測）：トークン権限悪用リスク。**Claude指示**：撮影をread-only、保存・コメントを検証済みartifactを受け取る別の信頼済みジョブへ分離。文面改善前「画面を撮影して保存しました」→改善後「読み取り専用で検証し、安全性確認後に保存しました」。

4. **OPS-CI-001｜最優先・継続｜前回コード確認済み・今回差分なし**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：前回、main pushで本番公開が独立実行され同一SHAの必須CI成功待機ゲートが未確認。再現：隔離PRでCI失敗を模擬してデプロイ条件を検査（本番は操作しない）。影響（推測）：テスト不合格コードの公開。**Claude指示**：同一SHAの全必須検査合格を公開条件にする。文面改善前「ビルド成功で公開」→改善後「品質検査が未完了のため公開を停止しました」。

5. **STRIPE-CONFIG-002｜高・継続｜コード確認済み**。対象：`.github/workflows/supabase-deploy.yml`（blob `8490a126`）。根拠：Stripeの秘密鍵設定後に公開鍵のlive承認確認と登録が続き、事前検証に失敗した場合も一部設定が更新済みになり得る。再現：隔離環境でtest秘密鍵とpk_liveの組合せ、live未承認の条件を入力してsecretsの前後を比較。影響（推測）：決済停止・モード不一致。**Claude指示**：Stripe関連の全キー・承認・Webhookを変更前に一括検証し、失敗時は書込なし。文面改善前「Stripeの鍵を設定しました」→改善後「全決済設定の整合性を確認した後に反映しました」。

### 継続監視と確認限界

Visual checkのFAIL終了コード、Web制作サービスの旧料金混在、R2 SHA照合、GA4集計、管理画面ログイン、AdSense SPA遷移、旧ブランド記述の混在など、過去の未解決事項・履歴は以下に全文保持。今回追加された移行ウィジェットについて、仕様書はJimdoでのタグ保存とChromium PC/スマホプレビューの成功を記録しているが、本監査では実機・旧Jimdo公開画面・ブラウザ操作を再実施していない。レッスン・講師・予約・メール・Appleカレンダー・通貨・添付廃止の本番挙動も未検証。新問題はコードから導いたリスクであり、実障害や攻撃を確認したものではない。main・本体コード・他ファイルは変更せず、PRはマージしない。

---

## 2026-12-10 13:19 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回12:22のmain `2b042c348d17aaaf53c134893c7fe506af2fff0e` と現行mainをGitHub compareで照合し、status=identical、追加0コミット・変更0ファイル。既存課題は未解決として継承し、解消判定なし。CLAUDE.md、決定0013、visual-check、screenshots、cloudflare-pages、supabase-deployをmainから再取得し、既知のリスクを再確認。公開サイトの実機操作、CI実行、本番決済・メール・予約・Appleカレンダー接続は今回未検証。

### 重要度上位5件（確認済みと推測を区別）

1. **SEC-VISUAL-001｜最優先・継続｜コード確認済み**。対象：`.github/workflows/visual-check.yml`（blob d486d979）。根拠：pull_request起動ジョブにcontents:write、pull-requests:writeを付与し、PR由来のnpm ci/build/PlaywrightとGITHUB_TOKENによるpushを同一ジョブで実施。再現：PRから起動するジョブの権限・ステップを静的追跡（攻撃は行わない）。影響（推測）：PRの実行コードが書込権限を悪用するリスク。**Claude指示**：撮影ジョブをread-onlyにし、artifact検証・push・PRコメントを信頼済み別workflowへ分離。fork PRと同一リポジトリPRを両方テスト。**文面改善前→後**：「画面を撮影して保存しました」→「読み取り専用環境で画面を検証し、保存処理を分離しました」。

2. **OPS-CI-001｜最優先・継続｜設定確認済み**。対象：`.github/workflows/cloudflare-pages.yml`（blob 04e2ca51）、`.github/workflows/ci.yml`（前回確認記録）。根拠：Cloudflare Pagesはmain pushで独立実行され、同一SHAの必須CI成功待機ゲートが明示されない。再現：隔離PRでCI失敗を模擬し、デプロイ条件を静的/テスト環境で確認（本番公開は行わない）。影響（推測）：テスト失敗の変更が公開され得る。**Claude指示**：同一SHAのlint/test/翻訳検査成功を本番公開の必須条件にし、プレビューとは分離。**文面改善前→後**：「ビルド成功で公開」→「必須検査が完了していないため公開を停止しました」。

3. **STRIPE-CONFIG-002｜高・継続｜コード確認済み**。対象：`.github/workflows/supabase-deploy.yml`（blob 8490a126）。根拠：前回記録のStripe秘密鍵・公開鍵の検査とSupabase secretsへの反映順序に関する部分更新リスク。main差分なし。再現：隔離環境でtest/live鍵の不整合と未承認pk_liveを投入し、書込前に失敗するか検証。影響（推測）：決済設定の混在・決済停止。**Claude指示**：鍵・承認・Webhookの整合性を全件事前検証し、不合格時は一切のsecretsを更新しない。**文面改善前→後**：「Stripeの鍵を設定しました」→「決済設定を事前検証し、整合性確認後に反映しました」。

4. **VISUAL-CHECK-002｜高・継続｜コード確認済み**。対象：`frontend/scripts/screenshots.mjs`（blob 51accc35）、`frontend/scripts/admin-screenshots.mjs`（前回確認記録）。根拠：screenshots.mjsのcheckはFAIL文字列をlogへ追加するのみであり、失敗終了コードの保証が前回確認で欠落。再現：存在しない要素などを検査に注入し、checks.txtとプロセス終了コードを比較。影響（推測）：UI検査の偽陽性。**Claude指示**：失敗数を集計し、証跡保存後にexitCode=1、CIの失敗を明示する。**文面改善前→後**：「画面撮影完了」→「画面確認：成功N件・失敗M件。失敗の詳細をご確認ください」。

5. **WEB-PRICE-001｜高・継続（実装混在は未確認）**。対象：`docs/decisions/0013-web-service-redesign-20261210.md`（blob 68a653ef）、`docs/web-business/`、`/business/web/`販売導線。根拠：決定0013はテンプレート単体9,800円を廃止し、制作・サポート込み6,000円（先着5名）/12,000円（次の5名）/19,800円暫定とするが、設計未実装と明記。再現：販売ページ、申込フォーム、決済金額、メールの旧価格・旧文面を検索して照合。影響（推測）：誤価格表示、申込者の誤解。**Claude指示**：実装時に旧販売導線を統一し、受付人数を実データで管理、Stripe決済額と一致検証。**文面改善前→後**：「テンプレートを9,800円で購入」→「ホームページ制作・初期サポート込み。申込時に適用価格をご案内します」。

### 監査範囲と継承
一般利用者・生徒・講師のスマホ/PC導線・アクセシビリティ、ボタン・フォーム・モーダル・エラー表示、管理画面操作、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、R2のSHA-256照合、GA4集計、管理ログイン、AdSenseのSPA遷移、ブランド文書混在は過去の未解決課題を継承。今回変更0ファイルのため新規のコード起因不具合は検出せず、未検証事項の正常動作は断定しない。本体コード・main・PRは変更しない。

---



## 2026-12-10 12:22 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規問題1件（Stripe設定の部分反映リスク）。** 最新mainは `2b042c348d17aaaf53c134893c7fe506af2fff0e`（PR #161 マージ）。前回11:15時点の比較基準 `e6fc186c` からは計11コミット・29ファイル変更。前回報告は同基準から7コミット・27ファイルだったため、今回増分は4コミット・差分集合に追加2ファイル（ただし既存ファイルの再編集を含む）。新規のWeb制作設計は決定0013で8項目が確定したが実装は未着手。公開サイト実操作、CI実行、実機、Stripe/Appleカレンダー/メール本番連携は未検証。以下のコード・文書の確認と本番影響の推測を区別する。

### 重要度上位5件

1. **SEC-VISUAL-001｜最優先・継続｜コード確認済み**。対象：`.github/workflows/visual-check.yml`。根拠：`pull_request` イベントの同一ジョブに `permissions: contents: write, pull-requests: write`、PRコードの `npm ci`・ビルド・Playwright実行、GitHubトークンによるブランチへのpushが共存。再現：信頼されないPRを想定してジョブ権限と実行順を静的確認（攻撃コードは実行しない）。**影響（推測）**：PR内容・依存スクリプトによるトークン悪用。**Claude指示**：PRコード実行を読み取り専用に隔離し、信頼済みワークフローで成果物の検証・保存・PRコメントを実施。fork PRの権限差とartifactの信頼境界もテスト。**文面改善前→後**：「PRを撮影して保存」→「読み取り専用で検証し、保存処理を分離しました」。

2. **OPS-CI-001｜最優先・継続｜設定確認済み（前回記録）**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：前回までの監査で同一SHAの必須CI成功を待つ明示的ゲート不足を確認。今回両ファイルに差分なし。再現：隔離PRでCI失敗を模擬し本番デプロイ条件を確認。**影響（推測）**：品質検査失敗のコード公開。**Claude指示**：同一SHAのlint/test/翻訳検査成功を本番公開の必須条件にし、プレビューを分離。**文面改善前→後**：「ビルド成功で公開」→「必須検査未完了のため公開を停止しました」。

3. **STRIPE-CONFIG-002｜高・新規｜コード確認済み**。対象：`.github/workflows/supabase-deploy.yml`。根拠：秘密鍵と公開鍵のモード検査は行うが、`STRIPE_SECRET_KEY` と `STRIPE_ALLOW_LIVE` をSupabaseへ書き込んだ後で `STRIPE_PUBLISHABLE_KEY` の `pk_live_` 承認判定を実行する構造。秘密鍵未設定でも公開鍵だけを書き込める。途中で失敗した場合、以前の鍵との混在・設定の部分更新があり得る。再現：既存設定はテスト鍵、入力は本番公開鍵＋未承認または秘密鍵空の条件を隔離環境で模擬し、設定更新順と失敗時の状態を検査。**影響（推測）**：カード決済停止・管理者への不明瞭な設定エラー。**Claude指示**：全鍵・承認・Webhookの整合性を一括で事前検証し、いずれか不正ならSupabase secrets更新を開始しない。既存鍵を残す場合の明示的なモード一致確認と設定後の読み取り専用スモークテストを追加。**文面改善前→後**：「Stripeの鍵: 設定しました」→「Stripeの鍵の組合せを検証しました。すべての検査が通ったため設定を反映しました」。

4. **VISUAL-FAIL-001｜高・継続｜コード確認済み**。対象：`frontend/scripts/screenshots.mjs`、`frontend/scripts/admin-screenshots.mjs`、`.github/workflows/visual-check.yml`。根拠：チェックのFAILはログに記録されるが、両スクリプト末尾は`checks.txt`等を書き出して終了し、失敗数に応じた非ゼロ終了コードを設定しない。再現：意図的に検証条件をfalseにした隔離実行でActionsの結論を確認。**影響（推測）**：画面検査の偽陽性。**Claude指示**：失敗件数を数え、証跡保存後に非ゼロ終了、成果物保存は`always()`、結果をPRに明示。**文面改善前→後**：「画面撮影完了」→「検査：合格XX件／失敗YY件。失敗があるため要修正」。

5. **WEB-PRICE-001｜高・継続（仕様確定が進展、実装未確認）｜文書・コード確認済み**。対象：`docs/decisions/0013-web-service-redesign-20261210.md`、`docs/web-business/02-pricing-campaign.md`、`frontend/src/data/business.ts`。根拠：決定0013で制作・サポート込みの単一サービス、先着5名6,000円、次5名12,000円、通常19,800円（暫定）、カードのみ、日本語申込、顧客GitHub保有、修正1回・アドバイス1回、`/business/web/`置換を確定。一方、現行business.tsの英語案内は「テンプレートを購入（近日）」等の旧構成。設計文書は未実装と明記。再現：`/business/web/`と`/business/web/templates/`の表示・CTAを新決定と照合し、キャンペーンの実数・同時申込・価格スナップショット・Stripe請求額を検証。**影響（推測）**：料金・提供範囲の誤認、申込時の価格齟齬。**Claude指示**：新決定に従い旧テンプレート単体販売文言とCTAを撤去、価格の正本を`web_campaign_tiers`に一本化し、申込時の競合検査とStripe請求額の一致テストを追加。実装前は申込可能と誤認させない。**文面改善前→後**：「テンプレートを購入（近日）」→「ホームページ制作（初期サポート込み）。受付開始後、現在の料金と空き状況をご案内します」。

### 補足・継続監視

管理ログイン`frontend/src/admin/views/LoginView.tsx`は`adminAuth.login`/ `refreshSession`の例外をcatch/finallyで回復しない既知課題（ADM-AUTH-001）が継続。R2 SHA照合不足（R2-INTEGRITY-001）、GA4ユニーク利用者集計（GA4-USERS-001）、AdSense SPA遷移除外（ADS-SPA-001）、CLAUDE.mdの旧ブランド記述混在（DOC-UI-001）も未解決記録を保持。一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット・フォーム・モーダル、管理操作数、納期・通貨・6言語、通知・メール・予約・Appleカレンダー・添付廃止について今回の差分から解消を断定できない。main・本体コード・他ファイルは変更せず、PRはマージしない。

# 2026-12-10 11:15 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規問題1件（仕様と画面の齟齬リスク）、既存2件継続を再確認。** 前回10:20の監査はmainの5コミット・15ファイル変更を対象。今回、前回比較基準 `e6fc186c` からmainは合計7コミット・27ファイル変更（前回の5コミット・15ファイルに対して増加2コミット・12ファイル）。増分はWeb制作サービスの新仕様書群が中心。変更一覧はGitHub compareで確認した。mainの正確な最新SHAは今回取得できていないため、compare対象はmain refである。仕様書は設計段階で、公開UIの実装完了を意味しない。

## 重要度上位5件

1. **WEB-PRICE-001｜高・新規（仕様の承認待ち・表示事故リスク）**。対象：`docs/decisions/0013-web-service-redesign-20261210.md`、`docs/web-business/02-pricing-campaign.md`、`docs/web-business/10-ui-structure.md`、既存 `frontend/src/data/business.ts`。**確認済み**：新たな決定記録はテンプレート単体9,800円を廃止し、制作・初期サポート込みの単一サービスを6,000円（先着5名）／12,000円（次5名）／通常19,800円（暫定）に変更。旧販売ページは現状3本柱の紹介で、10-ui-structureは販売ページへの置換を「提案・要決定」、申込画面とキャンペーンDBは未実装と記載。**再現・検証**：mainの `/business/web/` と `/business/web/templates/` の価格・提供内容を検索し、新決定と照合。決定前に公開ページへ新価格や受付数を先行掲載しないこと。**影響（推測）**：旧9,800円の単体販売案内と新単一サービスが混在すると、利用者が料金・含有サービスを誤認する。**Claude指示**：旧単体販売CTA/価格/メールテンプレートを全件棚卸しし、正式承認まで公開販売・架空の受付人数表示を停止。承認後は1つの価格正本から表示とStripe請求を同期、満枠・同時申込・失効・価格変更・翻訳のテストを実施。**文面改善前→後**：「テンプレートを9,800円で購入」→「ホームページ制作（初期サポート込み）。キャンペーン適用価格は申込確認画面でご案内します」。なお新料金は確定記録の数値だが通常価格は暫定。旧販売ページの実表示は未検証。

2. **SEC-VISUAL-001｜最優先・継続**。対象：`.github/workflows/visual-check.yml`（blob `d486d979`）。**確認済み**：PRのコードをビルドするjobが `contents: write` と `pull-requests: write` を持ち、同じjobでトークン付きpush・PRコメントを実行。**再現・検証**：隔離環境で内部PRのbuild scriptを変更し、実行時のトークン権限を検証。**影響（推測）**：内部PR等で悪意あるビルドコードが書込権限を悪用する恐れ。**Claude指示**：PRコード実行はread-onlyにし、検査成果物のartifact化と書込jobを分離。SHA検証・最小権限化。**文面改善前→後**：「PRを撮影・保存しました」→「読み取り専用の検査を完了し、権限分離した処理で証跡を保存しました」。

3. **TEST-VISUAL-001｜高・継続**。対象：`frontend/scripts/screenshots.mjs`（blob `51accc35`）、`frontend/scripts/admin-screenshots.mjs`（blob `149bcc36`）。**確認済み**：FAILをlogへ記録する `check()` で、失敗件数に応じた非ゼロ終了処理がない。**再現**：存在しない要素をテスト対象にしてFAILログと終了コードを比較。**影響（推測）**：検査失敗を成功扱い。**Claude指示**：証跡保存後に失敗件数に応じて `process.exitCode=1`、workflowで `if: always()` artifact保存、PRコメントに成功/失敗数を表示。**文面改善前→後**：「画面撮影完了」→「画面検査：成功X件／失敗Y件。失敗箇所を確認してください」。

4. **OPS-CI-001｜最優先・継続（今回再検証なし）**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。**前回確認済み**：同一SHAの必須CI成功をデプロイ条件にする明示ゲートがない。今回の差分一覧に両ファイルなし。**再現**：隔離ブランチでCI失敗時の公開抑止を確認。**影響（推測）**：品質検査未合格の公開。**Claude指示**：同一SHAでの必須検査成功後にのみ本番デプロイ。**文面改善前→後**：「ビルド完了、公開」→「必須検査合格後に公開」。

5. **R2-INTEGRITY-001｜最優先・継続（今回再検証なし）**。対象：`tools/r2/sync-releases.mjs`。**前回確認済み**：SHA欠落時のサイズ一致によるスキップ条件とPUT前の照合不足。今回の差分一覧に対象ファイルなし。**再現**：SHA欠落manifestと不一致PDFのモック。**影響（推測）**：破損・誤版PDFの配信。**Claude指示**：SHA-256必須照合、不一致停止と回帰テスト。**文面改善前→後**：「複製しました」→「SHA-256一致を検証して複製しました」。

## 今回の追加仕様の確認

- `docs/web-business/01-service-spec.md`：5ページ、修正1回、写真20枚、45分説明、14日質問対応等は**提案**であり確定事項ではない。月額保守・継続更新・独自開発は標準に含まれない。申込前に含有範囲と別途費用を明示する必要がある。
- `docs/web-business/02-pricing-campaign.md`：実数以外の受付数を表示しない、同時申込はDBロックで超過防止、Stripeカードのみ、期限7日と返金ルールは提案・要決定。実装未確認。
- `docs/web-business/03-works-testimonials.md`：実在案件と本人の承諾がある実績・感想のみ表示。0件時は非表示。実装未確認。
- `docs/web-business/06-automation.md`：顧客別非公開リポジトリ・資格情報を預からない運用は提案段階。CI、プレビュー、公開の権限分離を要確認。
- `CLAUDE.md`：新仕様文書の正本・確定/提案区分が追記された。講師登録導線は `TeacherRegisterIntro.tsx` のネイティブdetailsでキーボード操作可能な構造だが、長文の折返しや実機表示は未検証。
- GA4ユニーク利用者集計、管理画面ログイン例外、AdSense SPA遷移、旧ブランド表記の既知課題は**未解決引継ぎ**。今回の変更一覧に該当コードは含まれず、解消を確認していない。
- スマホ/PC実機、公開・プレビューのブラウザ操作、CI実行、決済・メール・予約・Appleカレンダー本番連携は未検証。新料金の実際の公開表示も未検証。**解消確定0件**。本体コード・main・他ファイルは変更せず、PRはマージしない。

---

## 前回までの監査全文（未解決課題・履歴を保持）

# 2026-12-10 10:20 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規問題2件（コード上の確認）。** 前回main `e6fc186c52a1353bf0ea4e28bed11360daf21a08` から **5コミット・15ファイル変更**。講師登録ページの代表メッセージ・メリット表示（決定0012、6言語）とPRのVisual check workflowが追加・更新された。現行mainの完全SHAはcompare結果から取得していないため、今回の比較基準は `main` ref。以下の「確認済み」はGitHub mainのソース確認であり、実際のCI実行・公開サイト動作を意味しない。

## 重要度上位5件

1. **SEC-VISUAL-001｜最優先・新規**。対象：`.github/workflows/visual-check.yml`（blob `d486d979`）。**確認済み**：`pull_request` トリガーで `permissions: contents: write, pull-requests: write` を付与し、PRコードを `checkout`→`npm ci/npm install`→`npm run build`→Playwright実行した後、同じjobの `GITHUB_TOKEN` でスクリーンショットブランチをpushする。**再現・検証**：安全な隔離リポジトリで内部PRの任意build scriptを差し替え、job tokenの権限境界を確認する（実際の秘密情報は出力しない）。**影響（推測）**：書込権限を持つPRの悪意ある変更が、ビルド中にリポジトリ書込トークンを悪用し得る。fork PRではGitHub側で書込権限が制限される場合があるが、内部PR等は別途対策が必要。**Claude指示**：PRコードを実行するjobは `contents: read` に限定し、画像保存・PRコメントは信頼できる別workflow/jobへ分離。成果物をartifactで渡し、対象SHA・PR番号を検証。外部PRでの権限・secret露出テストを追加。**文面改善前→後**：「PRの画面を撮影して保存しました」→「読み取り専用環境で撮影し、権限を分離した処理で保存しました」。

2. **TEST-VISUAL-001｜高・新規**。対象：`frontend/scripts/screenshots.mjs`（blob `51accc35`）、`frontend/scripts/admin-screenshots.mjs`（`149bcc36`）、`.github/workflows/visual-check.yml`。**確認済み**：両スクリプトの `check()` はFAILを文字列に記録するのみで、最後は `checks.txt` / `admin-checks.txt` を書いて正常終了する。workflowにもFAIL文字列の検査がない。**再現**：隔離環境で存在しないUI要素をチェック対象にし、`checks.txt` にFAILがあってもプロセス終了コード0となることを確認する。**影響（推測）**：見た目や操作の退行をCI成功と誤認する。**Claude指示**：失敗件数を集計し、画像・ログ保存後に `process.exitCode = 1`、workflowでは失敗時もartifactをアップロード。PRコメントにFAIL件数を表示し、必須チェック化はテスト安定性を確認後に実施。**文面改善前→後**：「画面撮影完了」→「画面確認：合格XX件／失敗YY件。失敗があるため確認が必要です」。

3. **OPS-CI-001｜最優先・継続**。対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：本番デプロイworkflowと必須CIの同一SHA成功ゲートは独立したまま。**再現**：隔離PRでlint/test失敗を模擬しデプロイ条件を検証（本番公開しない）。**影響（推測）**：検査に落ちるコードの公開。**Claude指示**：同一コミットSHAの必須検査成功を本番デプロイ条件とし、プレビューと分離。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査合格後に公開」。

4. **R2-INTEGRITY-001｜最優先・継続**。対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` によりSHA欠落時もサイズ一致でスキップ可能。PUT前の実SHAとカタログ期待値照合もない。**再現**：SHA欠落manifestと不一致PDFのモックでskip/PUTを確認。**影響（推測）**：誤版・破損PDFの配信。**Claude指示**：期待SHA照合を必須にし、不一致停止・再検証・回帰テスト追加。**文面改善前→後**：「R2へ複製しました」→「SHA-256一致を確認して複製しました」。

5. **GA4-UNIQUE-001｜高・継続**。対象：`supabase/functions/analytics/index.ts`、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`。**確認済み**：`trafficByDay` は同日ページ別 `m.visitors` を加算。**再現**：同一利用者が2ページ閲覧したデータを入力し期間全体のユニーク人数と比較。**影響（推測）**：利用者数の過大表示。**Claude指示**：GA4からサイト全体のユニーク利用者数を独立取得し、ページ別合計とは別表示・テスト。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）」※例示値。

## その他の継続課題・今回のUI確認

- **ADM-AUTH-001（高・継続）**：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）のlogin/refreshSessionにcatch/finallyがなく、Promise reject時のbusy復旧が保証されない。改善文面：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。
- **ADS-SPA-001（高・継続、発生未確認）**：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）は除外パスで新規Scriptを描画しないが、SPA遷移後の外部広告非表示は未保証。改善文面：「除外ページでは読み込まない」→「直アクセス・SPA遷移の両方で広告非表示を検証する」。
- **DOC-UI-001（高・継続）**：ブランドSTRAURAへの移行と旧SONARIA記述の整合性を継続確認。旧文面「正式名称はSONARIAのまま」→「対外ブランドはSTRAURA、内部識別子はSONARIAを維持」。
- **講師登録の新規導線（確認済み）**：`docs/decisions/0012-teacher-register-message-20261210.md`、`frontend/src/components/teachers/TeacherRegisterIntro.tsx`、`frontend/src/app/[locale]/teachers/register/page.tsx`。掲載メリットと代表メッセージを追加し、本文の続きはネイティブ`details`で開く。6言語辞書も変更。現時点で明白な新規不具合は確認できないが、長文翻訳の折返し、キーボード操作、フォームへのスクロール距離、送信動作、公開画面は未実機検証。
- 一般利用者・生徒・講師のスマホ/PC導線、フォーム/モーダル、料金・納期・円/USD・6言語、通知メール・予約・Appleカレンダー・添付廃止・セキュリティ等の過去未解決課題は以下の前回全文に引き継ぐ。今回のCI実行、ブラウザ実操作、外部連携の本番テストは未実施。解消確定は0件。本体コード・main・PRの変更なし。

---

## 前回までの監査全文（未解決事項・履歴を保持）

# 2026-12-10 09:15 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compare: 前回main `e6fc186c52a1353bf0ea4e28bed11360daf21a08` と現行mainは identical（0コミット・0変更ファイル）。`CLAUDE.md`、UI設計書、Cloudflare Pages/CI workflow、R2同期、GA4関数と集計、管理ログイン、AdSenseローダーを再取得。前回の主要ファイルblob SHAは一致。公開 `https://straura.jp/` は閲覧ツールで取得不可。スマホ・PC実機、プレビュー画面の実操作、CI実行、GA4・決済・通知メール・予約・Appleカレンダーの本番連携は未検証。新規不具合や解消は断定しない。

## 重要度上位5件（確認済みと推測を区別）

1. **OPS-CI-001｜最優先・継続**。対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`（`5b567a04`）。**確認済み**：本番デプロイworkflowと必須CIは独立し、同一SHAでのCI成功を明示的に待つゲートがない。**再現手順**：隔離PRでlint/test失敗を模擬し、公開workflowの依存関係を検査（本番公開はしない）。**影響（推測）**：検査に不合格のコードが公開され得る。**Claude指示**：同一SHAの必須lint/build/test/翻訳検査成功を本番公開条件に設定し、プレビューは分離。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **R2-INTEGRITY-001｜最優先・継続**。対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：SHA欠落時もサイズ一致でスキップし得る条件 `(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` が残る。PUT前の実SHAと期待SHAの一致検査不足。**再現手順**：欠落manifestと期待SHA不一致のPDFをモックしskip/PUTを検証。**影響（推測）**：誤版・破損PDFの配信。**Claude指示**：期待SHAの検証、PUT前照合、不一致停止、manifest欠落再検証、回帰テスト。**文面改善前→後**：「R2へ複製しました」→「SHA-256の一致を確認して複製しました」。

3. **GA4-UNIQUE-001｜高・継続**。対象：`supabase/functions/analytics/index.ts`（blob `d5cbce51`）、`frontend/src/admin/aggregate.ts`（`f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`。**確認済み**：`trafficByDay` は同日のページ別 `m.visitors` を加算する。**再現手順**：同一利用者が2ページを閲覧したページ別データを入力し、表示値をサイト全体のユニーク利用者と比較。**影響（推測）**：利用者数の過大表示、経営判断の誤り。**Claude指示**：GA4から日・期間全体のユニーク利用者数を別集計し、ページ別人数の合計と明確に区別。重複閲覧テスト追加。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（対象期間全体）」※数値は例示。

4. **ADM-AUTH-001｜高・継続**。対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`adminAuth.login` と `refreshSession` のawaitにcatch/finallyがない。**再現手順**：Promise rejectを注入し、busy復旧・再試行・パスワード消去・alertを確認。**影響（推測）**：送信中表示の固着。**Claude指示**：try/catch/finally、role=alert、再試行可能状態、例外テストを実装。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

5. **ADS-SPA-001｜高・継続（本番未確認）**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/lib/adsense.ts`。**確認済み**：除外パスで新規Script描画を抑制するが、読み込み済み外部自動広告のSPA遷移後の非表示は保証しない。**再現手順**：隔離した広告有効環境で許可ページ→法務・申込ページの遷移と直アクセスを比較。**影響（推測）**：除外ページに広告残留。**Claude指示**：AdSense側のページ除外とE2E検証を組み合わせ、承認前MODE=off維持。**文面改善前→後**：「除外ページでは広告コードを読み込まない」→「直アクセスとサイト内遷移の双方で広告非表示を確認する」。

### 継続監視と制約
一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理操作数・誤操作、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、権利・Supabase・Stripeの既存課題と検証待ちは以下の過去記録を全文継承。ブランド名と旧仕様の混在（DOC-UI-001）も継続監視。実機・本番未検証のため解消判定なし。本体コード・他ファイル・main変更なし、PRマージなし。

---

# 2026-12-10 08:23 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回07:22のmain `e6fc186c52a1353bf0ea4e28bed11360daf21a08` と今回mainは GitHub compare で identical（0コミット・0変更ファイル）。`CLAUDE.md`、UI設計書、Cloudflare Pages workflow、R2同期、GA4集計、管理画面ログイン、AdSenseローダーをmainから再取得し、監査記録のblob SHAと一致。公開 https://straura.jp/ は外部閲覧で取得不可。公開・プレビューの画面操作、スマホ/PC実機、CI実行、GA4/決済/メール/予約/Appleカレンダー本番接続は未検証。新規発生・解消の断定はしない。

## 重要度上位5件（確認済み／推測・再現・修正指示）

1. **OPS-CI-001｜最優先・継続**。対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：main pushによる本番デプロイと別CIの同一SHA成功の間に明示的な依存がない（前回確認、今回workflow blob一致）。**再現**：隔離PRでCI失敗を模擬し、デプロイの起動条件を検証（本番デプロイは行わない）。**影響（推測）**：CI不合格のコードが公開される可能性。**Claude向け修正指示**：同一SHAの必須lint/test/翻訳検査成功後のみ本番デプロイし、PRプレビューは維持する。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **R2-INTEGRITY-001｜最優先・継続**。対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` はSHA欠落時にもサイズ一致でskipし得る。ダウンロード後の算出SHAと期待SHAの比較なしでPUTする。**再現**：SHA欠落manifestと不一致PDFをモックしてskip/PUTを観測。**影響（推測）**：破損・誤版PDF配信。**Claude向け修正指示**：期待SHA必須化、PUT前の一致検査、不一致時停止、欠落manifest再検証、回帰テスト。**文面改善前→後**：「R2へ複製しました」→「SHA-256の一致を確認して複製しました」。

3. **GA4-UNIQUE-001｜高・継続**。対象：`supabase/functions/analytics/index.ts`、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`。**確認済み**：集計関数に`visitors[i] += m.visitors` があり、ページ別totalUsersの加算経路が前回確認済み。**再現**：同じ100人が2ページを閲覧したモックを入力して期間利用者数を検証。**影響（推測）**：ユニーク利用者数の過大表示。**Claude向け修正指示**：GA4から期間全体・日別ユニーク利用者を独立取得し、ページ別重複人数と分け、日別ユニークの期間合算を禁止。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別人数は重複あり」。

4. **ADM-AUTH-001｜高・継続**。対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`adminAuth.login` と `refreshSession` のawaitにcatch/finallyがない。**再現**：両Promiseのrejectをモックし、busy解除・パスワード消去・再試行・role=alertを検証。**影響（推測）**：ログイン画面の送信中固着。**Claude向け修正指示**：try/catch/finally、復旧可能なエラー表示、秘密入力消去、例外回帰テスト。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、再度お試しください」。

5. **ADS-SPA-001｜高・継続／本番発生未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/lib/adsense.ts`。**確認済み**：除外パスで新規Scriptを返さない設計だが、許可ページで外部スクリプトが挿入した広告をSPA遷移後に除去する保証は当該コンポーネントにない。**再現**：隔離広告環境で許可ページ→申込・法務ページへ遷移し直アクセスと比較。**影響（推測）**：広告除外ページでの広告残留。**Claude向け修正指示**：AdSense側のページ除外設定、SPA遷移E2Eテスト、審査前MODE=off維持。**文面改善前→後**：「除外ページで読み込まない」→「直接アクセスとサイト内遷移の両方で広告非表示を確認する」。

## 横断監査・未解決の引継ぎ

`CLAUDE.md`（blob `95013172`）はSTRAURA確定と「正式名称SONARIAのまま」の旧文言が混在。UI設計書（blob `7fe11873`）も旧ブランド・旧PDF公開条件・旧ホスティング前提を含む。確定決定0004/0008/0009/0010を優先し、旧文言を履歴欄へ分離する（**文面改善前→後**：「正式名称はSONARIAのまま」→「対外ブランドはSTRAURA。内部識別子はSONARIAを維持」）。一般利用者・生徒・講師のスマホ/PC導線・視認性・アクセシビリティ、ウィジェット/ボタン/フォーム/モーダル/エラー、管理操作数・誤操作、料金・納期・通貨・6言語、通知・メール・予約・Appleカレンダー・添付廃止、セキュリティ・テスト不足の既存未解決事項は以下の過去監査を全文引継ぎ。**解消判定なし。** 本体コード・他ファイル・mainは変更せずPRはマージしない。

---

# 2026-12-10 07:22 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compare: 前回main `e6fc186c52a1353bf0ea4e28bed11360daf21a08` と現行mainは identical（追加0コミット、変更0ファイル）。前回の監査本文・未解決課題・履歴を下記に全文保持。今回、`CLAUDE.md`、UI設計書、Cloudflare Pages workflow、R2同期、管理画面ログイン、GA4集計、AdSenseローダーをmainから再取得。各blobは前回の記録と一致。公開 `https://straura.jp/` は閲覧ツールで取得不可。スマホ/PC実機・CI実行・本番GA4/決済/メール/予約/Appleカレンダーは未検証。

## 重要度上位5件（根拠・再現・影響・Claude指示・文面）

1. **OPS-CI-001｜最優先・継続**。対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：本番デプロイはmain pushで独立起動し、別CIの同一SHA成功を待つ明示的ゲートがない。workflow内の本番チェックは存在するが別CI依存とは異なる。**再現**：隔離PRで必須CI失敗を模擬し、デプロイ条件を確認。本番への意図的失敗デプロイはしない。**影響（推測）**：別CI不合格の変更が公開される可能性。**Claude指示**：同一SHAのlint/test/翻訳検査成功を本番公開条件にする。PRプレビューは維持。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **R2-INTEGRITY-001｜最優先・継続**。対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` はSHA欠落時もサイズ一致でskipでき、ダウンロード後に算出したSHAを期待値と比較せずPUTする。**再現**：期待SHA不一致PDF・SHA欠落manifestのモックを用意し、PUT/skipの有無を検証。**影響（推測）**：誤版・破損PDF配信。**Claude指示**：期待SHA必須化・PUT前照合・不一致停止・manifest再検証・回帰テスト。**文面改善前→後**：「R2へ複製しました」→「SHA-256の一致を確認して複製しました」。

3. **GA4-UNIQUE-001｜高・継続**。対象：`supabase/functions/analytics/index.ts`、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`。**確認済み**：`trafficByDay` は同一日の複数レコードの `visitors` を加算する。前回監査ではGA4のdate×pagePath別totalUsersの集計経路を確認。**再現**：同じ100人が2ページ閲覧するモックを渡し、200と表示されないか検証。**影響（推測）**：ユニーク利用者の過大表示。**Claude指示**：日別・期間全体のユニーク利用者をGA4から独立取得し、ページ別重複あり値と分ける。週/月の日別ユニーク合算も禁止。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別人数は重複あり」。

4. **ADM-AUTH-001｜高・継続**。対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`submit` 内の `adminAuth.login` と `refreshSession` にcatch/finallyがなく、reject時にbusyや入力の復旧が保証されない。**再現**：両Promiseのrejectをモックし、busy解除・パスワード消去・再試行・role=alertを確認。**影響（推測）**：ログイン画面固着。**Claude指示**：try/catch/finallyとエラー文言、機密入力クリア、例外テストを追加。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、再度お試しください」。

5. **ADS-SPA-001｜高・継続（本番発生未確認）**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/lib/adsense.ts`。**確認済み**：除外パスでは新規Scriptを返さないが、許可ページで外部スクリプトが挿入した広告を遷移後に取り除く保証は当該コンポーネントにない。**再現**：隔離広告環境で許可ページ→法務・申込ページへSPA遷移し、直アクセスと比較。**影響（推測）**：除外ページで広告が残る可能性。**Claude指示**：AdSense管理画面でページ除外設定、SPA遷移E2Eテスト、審査前MODE=offを維持。**文面改善前→後**：「除外ページで読み込まない」→「直アクセス・サイト内遷移の双方で広告非表示を確認する」。

## 横断・未解決の引継ぎ

`CLAUDE.md`（blob `95013172`）にはSTRAURA確定と「正式名称SONARIAのまま」の旧記述が同居。UI設計書（blob `7fe11873`）には旧ブランド、旧PDF公開条件、さくらホスティング前提が残る。確定決定0004/0008/0009/0010を優先し、旧記述は履歴へ分離する（文面「正式名称はSONARIAのまま」→「対外ブランドはSTRAURA。内部識別子はSONARIAを維持」）。一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ボタン・フォーム・モーダル・エラー表示、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止の未解決/要検証事項は以下の過去記録から継承。**解消判定なし**。本体コード・他ファイル・mainは変更せず、PRはマージしない。

---

# 2026-12-10 06:21 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで前回main `e6fc186c52a1353bf0ea4e28bed11360daf21a08` と現行mainがidentical（追加0コミット・変更0ファイル）。前回の監査レポート全文を引き継ぐ。今回は主要6ファイルの実内容とblob SHAを再取得し、いずれも前回の記録と一致。公開 `https://straura.jp/` は閲覧ツールで取得不可。スマホ/PC実機、CI実行、GA4・Stripe・メール・予約・Appleカレンダー本番接続は未検証。

## 重要度上位5件（確認済みと推測を分離）

1. **最優先・継続｜本番公開の必須CI成功ゲート不足。** 対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：公開workflowはmain pushから独立起動し、同一SHAの別CI成功を待つ依存を設定していない。**再現**：隔離PRで必須検査失敗を模擬し、公開ジョブの起動条件を検証（本番公開しない）。**影響（推測）**：検査不合格コードの公開。**Claude指示**：同一SHAのlint/test/翻訳検査成功を本番公開の条件とし、プレビューは維持。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2 PDFのSHA-256期待値照合不足。** 対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：前回確認されたSHA欠落時のサイズ一致によるskip、PUT前の期待SHA照合不足が、同一blobのまま継続。**再現**：不一致PDFとSHA欠落manifestのモックを投入し、skip/PUTを検査。**影響（推測）**：誤版・破損PDF配信。**Claude指示**：期待SHAの必須検証、不一致時の停止、manifest再照合、回帰テスト。**文面改善前→後**：「複製しました」→「SHA-256一致を確認して複製しました」。

3. **高・継続｜GA4利用者数の重複計上。** 対象：`supabase/functions/analytics/index.ts`、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`。**確認済み**：`trafficByDay` は同一日の各行の `visitors` を単純加算する。前回監査ではGA4のdate×pagePath別totalUsersを集計する経路を確認。**再現**：同一100人が2ページ閲覧するモックで表示値を検査。**影響（推測）**：期間ユニーク利用者の過大評価。**Claude指示**：期間全体・日別のユニーク利用者を別集計し、ページ別値や日別合計と明確に区別、テスト追加。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別は重複あり」。

4. **高・継続｜管理ログインの例外復旧不足。** 対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`submit` で `adminAuth.login` と `refreshSession` のawaitをcatch/finallyで囲っていない。**再現**：両Promiseをrejectさせ、busy解除・パスワード消去・再試行・role=alertを確認。**影響（推測）**：送信中表示の固着、復旧不能。**Claude指示**：try/catch/finally、エラー案内、入力消去、例外テストを追加。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、再度お試しください」。

5. **高・継続（本番発生未確認）｜AdSenseのSPA遷移時の除外保証不足。** 対象：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/lib/adsense.ts`。**確認済み**：除外パスでは新規Scriptを返さないが、外部スクリプトが既に挿入した広告の除去はこのコンポーネントで保証しない。**再現**：隔離した広告有効環境で許可ページ→法務/申込ページへSPA遷移し、直アクセスと比較。**影響（推測）**：除外ページへの広告残留。**Claude指示**：AdSense管理画面側のページ除外と遷移E2Eを併用、審査前MODE=offを維持。**文面改善前→後**：「除外ページで広告コードを読み込まない」→「直アクセス・サイト内遷移の双方で広告非表示を確認する」。

## 横断確認・引継ぎ

`CLAUDE.md`（blob `95013172`）はSTRAURA確定と「正式名称SONARIAのまま」の旧記述が併存。`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（blob `7fe11873`）も旧ブランド・旧検索仕様を含む。旧仕様の混在は継続課題。一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ボタン・ウィジェット・フォーム・モーダル・エラー表示、管理画面操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止の過去の未解決/要検証事項を全文保持する。確認済みのコード上の欠陥と、本番動作未確認のリスクを混同しない。解消判定なし。本体コード・他ファイル・mainは変更せず、PRはマージしない。

---

# 2026-12-10 05:21 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** mainの最新SHAは `e6fc186c52a1353bf0ea4e28bed11360daf21a08`。前回04:17の監査対象と同一変更集合（`e51bf664`以降4コミット・21ファイル）で、前回記録の主要7ファイルのblob SHAがすべて一致。GitHub compareで最新SHAとmainがidentical（追加0コミット）と確認。新規の解消判定なし。公開・プレビューのブラウザ操作、スマホ/PC実機、CI実行、本番のGA4・決済・通知メール・予約・Appleカレンダーは未検証。

## 重要度上位5件

1. **最優先・継続｜本番デプロイのCI成功ゲート不足。** 対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：本番デプロイworkflowに同一SHAの別CI workflow成功を待つ依存がない（前回監査のコード確認を引継ぎ、今回デプロイ設定のSHA一致を再確認）。**再現/検証**：隔離PRで必須CIを意図的に失敗させ、公開ジョブがブロックされるか確認。本番への意図的失敗デプロイは禁止。**影響（推測）**：検査失敗コードが公開される可能性。**Claude指示**：同一SHAのlint/test/翻訳チェック成功後のみ本番公開し、PRプレビューは維持。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2 PDF SHA-256期待値照合不足。** 対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：前回の検証でSHA欠落時のサイズ一致によるskipと、ダウンロード後SHAの期待値未照合を確認。今回blob不変。**再現**：期待SHAと異なるPDFをモックで返し、PUTが拒否されるか検証。**影響（推測）**：誤版・破損PDF配信。**Claude指示**：PUT前のSHA一致必須化、欠落・不一致時停止、manifest検証、回帰テスト追加。**文面改善前→後**：「複製しました」→「SHA-256一致を確認して複製しました」。

3. **高・継続｜GA4利用者数の重複計上。** 対象：`supabase/functions/analytics/index.ts`（blob `d5cbce51`）、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`（blob `d4c73f41`）。**確認済み**：前回のコード検証でdate×pagePathのtotalUsersを加算する実装を確認。今回集計コードblob不変。**再現**：同じ100人が2ページ閲覧するモックを渡し、期間ユニーク人数が200とならないか確認。**影響（推測）**：実利用者数の過大評価。**Claude指示**：期間全体・日別のユニーク利用者をGA4の別レポートで取得し、ページ別の重複あり数値と明示的に区別。日別ユニーク人数を合算して期間ユニークと呼ばない。回帰テスト追加。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別は重複あり」。

4. **高・継続｜管理ログインの例外復旧不足。** 対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：前回のコード検証でログイン/セッション更新のawaitにcatch/finallyがなく、今回blob不変。**再現**：login/refreshSessionをrejectさせ、busy解除・パスワード消去・role=alert・再試行を確認。**影響（推測）**：ログイン中の固着。**Claude指示**：try/catch/finally、再試行、機密入力クリア、例外テスト追加。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、再度お試しください」。

5. **高・継続（本番発生未確認）｜AdSense SPA遷移の除外保証不足。** 対象：`frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/lib/adsense.ts`。**確認済み**：前回コード検証で除外ページでの新規script描画抑止は確認したが、外部広告がSPA遷移後に消える保証は未確認。今回blob不変。**再現**：広告許可ページ→法務/申込ページへのSPA遷移と直アクセスを比較し、広告要素残留を検査。**影響（推測）**：除外ページへの広告残留。**Claude指示**：AdSense側のページ除外、E2E確認、審査前MODE=off維持。**文面改善前→後**：「除外ページでは広告コードを読み込まない」→「直アクセスとサイト内遷移の両方で広告非表示を検証する」。

## 継続監査と制約

`CLAUDE.md`（blob `95013172`）と`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（blob `7fe11873`）も前回から不変。新旧ブランド/旧仕様の混在は継続。一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット/フォーム/モーダル、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止の検証は既存未解決記録を引継ぐ。コード静的検証と実機/本番検証を混同しない。今回変更は監査文書のみで、main・本体コード・他ファイル・PRマージは対象外。

---

# 2026-12-10 04:17 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで基準main `e51bf664` → 現在mainは4コミット・21ファイル変更であり、前回03:17の監査と同一変更集合。今回の主要ファイルのblob SHAは前回記録と一致。mainの現在の完全SHAはcompareのhead欄に返されないため、前回から完全に不変とは断定しない。公開画面のブラウザ実操作・スマホ/PC実機、CI実行、本番のGA4・決済・メール・予約・Appleカレンダーは未検証。

## 重要度上位5件

1. **最優先・継続｜本番デプロイの必須CI成功ゲート不足。** 対象：`.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`。**確認済み**：Cloudflare Pagesはmainへのpushで独立起動し、build・Production checks後にDeployを実行するが、別workflowのCI成功を同一SHAで待つ依存がない。**再現**：隔離PRでCI失敗時の公開条件を検査（本番にはデプロイしない）。**影響（推測）**：検査失敗コードが本番公開される可能性。**Claude指示**：同一SHAの必須lint・test・翻訳検査が成功した場合だけ本番Deploy、PRプレビューは維持。**文面改善前→後**「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2 PDF SHA-256期待値照合不足。** 対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` はSHA欠落時もサイズ一致でスキップし、ダウンロード後の計算SHAを期待値 `t.sha256` と照合せずPUTする。**再現**：期待SHAとダウンロードした内容を不一致にしたモックでPUTが実行されることを検証。**影響（推測）**：誤版・破損PDFの配信。**Claude指示**：SHA一致をPUT前に必須化、欠落・不一致では停止しmanifest再検証、回帰テストを追加。**文面改善前→後**「複製しました」→「SHA-256一致を確認して複製しました」。

3. **高・継続｜GA4利用者数の重複計上。** 対象：`supabase/functions/analytics/index.ts`、`frontend/src/admin/aggregate.ts`（blob `f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`（blob `d4c73f41`）。**確認済み**：GA4はdate×pagePathのtotalUsersを返し、`visitors[i] += m.visitors`で足し、画面で期間合計も加算する。**再現**：同一100人が2ページ閲覧するモックで200人と表示。**影響（推測）**：利用者規模の過大評価。**Claude指示**：期間全体と日別のユニーク利用者を別レポートで取得し、ページ別の重複あり数値と区別。日次の週・月合算もユニーク数として扱わない。テスト追加。**文面改善前→後**「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別利用者数は重複あり」。

4. **高・継続｜管理ログインの例外復旧不足。** 対象：`frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`adminAuth.login`と`refreshSession`のawaitにcatch/finallyがなく、拒否時にbusy解除とパスワード消去が保証されない。**再現**：login・refreshSessionをrejectさせ、ボタン復帰とrole=alertを確認。**影響（推測）**：送信中で固着・再試行不能。**Claude指示**：try/catch/finally、読み上げ可能なエラー表示、パスワード消去、例外テスト。**文面改善前→後**「送信中…」→「ログイン処理を完了できませんでした。通信状況を確認して再度お試しください」。

5. **高・継続（本番発生未確認）｜AdSenseのSPA遷移時の広告除外保証不足。** 対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。**確認済み（過去のコード監査）**：除外パスで新規スクリプトを描画しないが、既に読み込んだ外部自動広告の遷移後非表示は保証しない。**再現**：検証環境で広告許可ページ→フォーム・法務ページへクライアント遷移し直アクセスと比較。**影響（推測）**：広告残留。**Claude指示**：AdSense側のページ除外とE2E検証、審査前MODE=off。**文面改善前→後**「除外ページで広告コードを読み込まない」→「直接アクセス・サイト内遷移の双方で広告が出ないことを確認」。

### 横断監査・引継ぎ
`CLAUDE.md` の新旧ブランド記述混在を再確認（新STRAURA決定と「正式名称SONARIAのまま」が同居）。スマホ/PC導線・アクセシビリティ・ボタン/フォーム/モーダル/エラー、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、セキュリティとテスト不足は以下の過去全文の未解決・要検証を引き継ぐ。**解消判定なし**。コード・他ファイル・main・PRマージには触れない。

---

# 2026-12-10 03:17 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回02:22の監査と同じ変更集合（基準 `e51bf664` → main：4コミット、21ファイル）をGitHub compareで再確認。対象コードのblob SHAも前回と一致し、前回指摘したGA4の重複計上は未解消。前回の最新main SHA自体は記録にないため、mainが完全に不変だったとは断定しない。公開・プレビュー画面の実操作、CI実行、GA4・決済・予約・メール・Appleカレンダーの本番接続は未検証。

## 重要度上位5件（新規/継続/解消）

1. **最優先・継続｜本番デプロイが必須CIの成功を待たない。** 対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。**確認済み**：公開workflowはビルド・Production checks後にwranglerでデプロイするが、独立したCIの同一SHA成功を必須条件にする処理は前回監査で確認できない。**再現・検証**：テストを意図的に失敗させたPR/隔離ブランチで、公開ジョブの依存関係を確認（本番へはデプロイしない）。**影響（推測）**：テスト失敗版が本番公開され得る。**Claude修正**：CI成功後のworkflow_runまたはneeds構成を用い、同一コミットSHAの検査成功を必須ゲートにする。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2 PDF複製時のSHA-256期待値照合不足。** 対象：`tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` によりSHA欠落時にもサイズだけでskipでき、ダウンロードしたSHAを`v.sha256`と比較せずPUTする。**再現**：期待SHAとダウンロード内容を不一致にしたモックでPUT発生を確認。**影響（推測）**：誤版・破損PDF配信。**Claude修正**：期待SHAの照合を必須にし、不一致ならPUTを停止。manifest欠落時の再照合とテストを追加。**文面改善前→後**：「複製しました」→「SHA-256の一致を確認して複製しました」。

3. **高・継続｜GA4の利用者数重複計上。** 対象：`supabase/functions/analytics/index.ts`（`d5cbce51`）、`frontend/src/admin/aggregate.ts`（`f9f849a2`）、`frontend/src/admin/views/AnalyticsView.tsx`（`d4c73f41`）。**確認済み**：`date`×`pagePath`の`totalUsers`を返し、`visitors[i] += m.visitors`で合算。**再現**：同じ100人が同日に2ページ閲覧したGA4モックでは、画面合計が200人となる。**影響（推測）**：訪問規模の過大評価。**Claude修正**：期間全体・日別ユニーク利用者を別レポートで取得。ページ別利用者数と延べ日次利用者を明確に分離し、重複閲覧テストを追加。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）／ページ別利用者数は重複あり」。

4. **高・継続｜管理画面ログイン例外時の復旧不足。** 対象：`frontend/src/admin/views/LoginView.tsx`（`bc948e0a`）。**確認済み**：`adminAuth.login`と`refreshSession`のawaitにcatch/finallyがなく、Promise拒否時にbusy解除・パスワード消去が保証されない。**再現**：login/refreshSessionにrejectを注入して送信ボタンの復帰とrole=alertを確認。**影響（推測）**：再ログインできない、エラーの理由がわからない。**Claude修正**：try/catch/finallyと再試行可能なエラー文面、テスト追加。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況を確認して再度お試しください」。

5. **高・継続（本番発生未確認）｜AdSense自動広告のSPA遷移時の除外保証不足。** 対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。**確認済み（前回コード監査）**：除外パスで新規Scriptを描画しないが、既にロードされた外部広告の残留非表示は保証できない。**再現・検証**：隔離環境で広告許可ページから申込・法務ページへクライアント遷移し、直アクセスと比較。**影響（推測）**：フォーム・法務画面への広告残留。**Claude修正**：AdSense管理画面のページ除外を設定しE2E検証。審査前はMODE=off。**文面改善前→後**：「除外ページで広告コードを読み込まない」→「直接アクセス・サイト内遷移の両方で広告が出ないことを確認」。

### 監査範囲・制約
一般利用者・生徒・講師のスマホ/PC導線、視認性、アクセシビリティ、ボタン・フォーム・モーダル、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、仕様書旧記述、セキュリティ・テスト不足について、従来の未解決事項を以下の監査全文に保持。今回のコード確認は主要な継続課題に限定し、公開・プレビューの実機検証は行えていない。**解消と判定した項目なし**。本体コード・main・他ファイルは変更せず、PRはマージしない。

---

# 2026-12-10 02:22 JST — 差分UX・ホスピタリティ・デバッグ監査

**前回基準 main `e51bf664` → 今回 main：4コミット、21ファイル変更（GitHub compareで確認）。新規問題あり（GA4集計）。** 主要変更は管理画面GA4アクセス表示、Supabase analytics Edge Function、デプロイ設定、レッスン予約用アイコン。公開画面・実機操作、CI・GA4実接続・決済・メール・Appleカレンダーは未検証。既存監査全文と未解決事項は後続に保持する。

## 重要度上位5件（今回の監査）

1. **高・新規｜GA4の「利用者数」をページ・日別に単純合計し重複計上。** 対象：`supabase/functions/analytics/index.ts`（blob `d5cbce51`、`pages` は `date`×`pagePath` と `totalUsers` を取得）、`frontend/src/admin/aggregate.ts`（`trafficByDay` が `visitors[i] += m.visitors`）、`frontend/src/admin/views/AnalyticsView.tsx`（blob `d4c73f41`、`totalVisitors` とページ別訪問者数を加算）。**確認済み**：同じ人が同日に複数ページを見た場合、ページ単位の `totalUsers` は非加算指標なのでサイト全体の実利用者数にならない。**再現**：同日、Aページ100人、Bページ100人、両方を見た同一100人のGA4モックを与えると、画面の合計は200人になるがユニーク利用者は100人。**影響（推測）**：利用者規模の過大評価と事業判断の誤り。**Claude修正**：サイト全体・日別の `totalUsers` は `date` 単位の別GA4レポートで取得。ページ別数値はページ単位と明示。期間合計のユニーク利用者は期間全体の独立集計とし、日別合算を「延べ日次利用者」と区別。重複閲覧のテスト追加。**文面改善前→後**：「利用者 200」→「ユニーク利用者 100（期間全体）」／「ページ別利用者数（ページ間で重複あり）」。

2. **最優先・継続｜本番デプロイの必須CI成功ゲート不足。** 対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。**確認済み（前回コード監査）**：公開workflowが独立。**再現**：同一SHAのCI失敗と公開条件を検証（本番操作しない）。**影響（推測）**：検査失敗版の公開。**Claude修正**：同一SHAの必須検査成功を本番公開の条件にする。**文面改善前→後**：「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

3. **最優先・継続｜R2のPDF SHA-256整合性不足。** 対象：`tools/r2/sync-releases.mjs`。**確認済み（前回コード監査）**：manifestのSHA欠落時にサイズのみでスキップ可能、期待SHA照合不足。**再現**：不一致・欠落のモック。**影響（推測）**：誤版PDF配信。**Claude修正**：期待SHAの事前照合、不一致停止、欠落manifest再検証、回帰テスト。**文面改善前→後**：「複製しました」→「SHA-256一致を確認して複製しました」。

4. **高・継続｜管理ログイン例外時のbusy解除不足。** 対象：`frontend/src/admin/views/LoginView.tsx`。**確認済み（前回コード監査）**：非同期処理にcatch/finallyなし。**再現**：ログイン・セッション更新Promiseをreject。**影響（推測）**：送信中固着。**Claude修正**：try/catch/finallyとエラーの読み上げ、再試行テスト。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

5. **高・継続｜AdSenseのSPA遷移時除外保証不足。** 対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。**確認済み（前回コード監査）**：外部自動広告の遷移後停止保証なし。**再現**：広告許可ページ→申込・法務ページへクライアント遷移、直接アクセスと比較。**影響（推測）**：広告除外ページへの残留。**Claude修正**：AdSense側ページ除外＋E2E。**文面改善前→後**：「除外ページで広告コードを読み込まない」→「直接アクセス・サイト内遷移とも広告が表示されないことを確認」。

## 今回の追加確認と制約

`supabase/functions/analytics/index.ts` は管理人のトークンと `public.admins` を確認し、GA4のサービスアカウント鍵は環境変数から読む設計（コード確認）。`.github/workflows/supabase-deploy.yml` は `analytics` を手動デプロイ対象に追加（コード確認）。ただし本番の設定値・実デプロイ結果・GA4 API応答は未確認。`frontend/public/lesson.webmanifest` と予約ページのメタデータ追加も確認したが、端末ホーム画面への追加は未検証。GA4の参照元・端末・国の内訳取得は期間指定なしで、画面の7/30/90日切替と整合しない可能性があるため次回の検証候補。既知の旧仕様混在、料金・納期・通貨・多言語・通知・予約・Appleカレンダー・添付廃止、管理画面操作性、アクセシビリティ等は未解決として前回記録を保持。今回の書き込みはこの監査ファイルのみで、main・本体コード・PRマージは対象外。

---

# 2026-12-09 21:16 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで前回main `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` と最新mainが同一（0コミット・0変更ファイル）。`CLAUDE.md`、UI設計書、Cloudflare・CI、R2同期、管理画面ログイン、広告設定の現行blobを再取得した。公開画面のブラウザ実操作・実機、CI実行、決済・通知・Appleカレンダー本番連携は未検証。前回までの未解決事項・監査履歴を以下に全文保持する。

## 重要度上位5件

1. **最優先・継続｜本番デプロイに独立CI成功ゲートなし。** 対象 `.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`（`5b567a04`）。**確認済み**：deployは独立workflowでlint・test・翻訳検査の成功を待たない。**再現**：同一SHAでCI失敗を模擬したPRを用意し、deploy条件を検証（本番公開しない）。**推測影響**：テスト失敗変更の公開。**Claude指示**：本番公開を同一SHAの必須検査成功後に限定し、PRプレビューは維持。**改善前→後**「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2のPDF整合性検証不足。** 対象 `tools/r2/sync-releases.mjs`（blob `e25a0e83`）。**確認済み**：既存manifestのSHA欠落時もサイズ一致でスキップする条件があり、期待SHAとのアップロード前照合も不足。**再現**：期待SHA不一致・manifest SHA欠落のモックでアップロードとスキップを確認。**推測影響**：誤版PDFの配信。**Claude指示**：アップロード前にSHA照合、不一致で停止、欠落manifestを再検証、回帰テスト追加。既存ファイルを削除しない。**改善前→後**「R2へ複製しました」→「SHA-256の一致を確認して複製しました」／失敗時「整合性が確認できないため配信先の切替を中止しました」。

3. **高・継続｜管理画面ログイン例外復旧不足。** 対象 `frontend/src/admin/views/LoginView.tsx`（blob `bc948e0a`）。**確認済み**：`setBusy(true)`後の`adminAuth.login`と`refreshSession`にtry/catch/finallyがない。**再現**：両Promiseのrejectをモックしbusy状態・再試行を確認。**推測影響**：送信中で固着。**Claude指示**：finallyで解除、catchで適切なalert、パスワード消去と例外系テスト。**改善前→後**「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **高・継続｜自動広告のSPA遷移時除外保証不足。** 対象 `frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`（blob `59d28e6a`）、`frontend/src/data/ads.ts`（`58c508b9`）。**確認済み（前回コード監査を継承）**：除外パスで新規スクリプトを返さない一方、読み込み済み外部広告の遷移後抑止は保証されない。**推測影響**：問い合わせ・レッスン・法務への広告残留。**再現**：検証環境で自動広告有効の許可ページから除外ページへSPA遷移し、直接ロードと比較。**Claude指示**：AdSense管理画面でページ除外、E2Eで両遷移を検証。審査前は広告OFF。**改善前→後**「除外ページでは広告コードを読み込まない」→「除外ページは直接アクセス・サイト内遷移の両方で広告を表示しないことを検証する」。

5. **高・継続｜ブランド・公開仕様の旧記述混在。** 対象 `CLAUDE.md`（blob `95013172`）、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（`7fe11873`）。**確認済み**：CLAUDE.mdに正式名称STRAURAと正式名称SONARIAのままが同居し、UI設計書に旧ブランド・旧公開条件が残る。**再現**：決定0004/0009/0010と両文書を突合。**推測影響**：Claudeによる仕様の先祖返り。**Claude指示**：確定決定を優先して旧仕様を履歴化、権利・pending公開の決定と法的検証を区別、デザイントークンは保持。**改善前→後**「正式名称はSONARIAのまま」→「2026-12-09以降の対外ブランドはSTRAURA。内部識別子はSONARIAを維持」。

### 監査範囲・未検証
一般利用者・生徒・講師のモバイル/PC導線、アクセシビリティ、共通UI・フォーム・モーダル、管理操作数、料金・納期・円/USD・6言語、メール・通知・予約本人照合429・Appleカレンダー・添付廃止、カタログ権利、Supabase・Stripeについて、前回までの未解決・要検証を引き継ぐ。実画面操作・CI実行・本番連携は未実施。コード上の可能性を本番障害と断定しない。

---

# 2026-12-09 19:20 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで前回main `7454849f` と現行mainが同一（0コミット・0変更ファイル）であることを確認。CLAUDE.md、UI基準書、Cloudflare・CIワークフロー、R2同期、管理ログイン、AdSenseローダーを現行mainから再取得。公開画面の実機・ブラウザ操作、CI実行結果、決済・通知・Appleカレンダーの本番連携は未検証。既存監査の未解決課題と全履歴を以下に保持する。

## 重要度上位5件

1. **最優先・継続｜本番デプロイに独立CIの成功ゲートがない。** 対象 `.github/workflows/cloudflare-pages.yml`（blob `04e2ca51`）、`.github/workflows/ci.yml`（`5b567a04`）。**確認済み**：両者は別workflowで、deploy jobにCI成功依存がない。**再現**：workflowトリガー・job依存を比較し、PR上でlint失敗を模擬してデプロイ条件を検証（本番へ投入しない）。**影響（推測）**：テスト失敗コミットの本番公開。**Claude指示**：同一SHAの必須lint・単体テスト・翻訳・公開検査の成功をデプロイ条件とし、PRプレビューは維持。**改善前→後**「ビルド成功、公開」→「必須品質検査に合格したため公開可能」。

2. **最優先・継続｜R2のPDF整合性検証不足。** 対象 `tools/r2/sync-releases.mjs`（`e25a0e83`）。**確認済み（前回の全コード監査を継承、現行blob同一）**：期待SHA-256とのPUT前照合不足とmanifest SHA欠落時のスキップ条件。**再現**：不一致SHA・欠落manifestのモックfixtureを実行。**影響（推測）**：誤版PDFの複製。**Claude指示**：期待ハッシュの厳密照合、欠落時の再検証、失敗時アップロード停止、回帰テスト。既存ファイルを削除しない。**改善前→後**「複製しました」→「PDFのSHA-256を確認し複製しました」／失敗時「整合性を確認できないため切替を中止しました」。

3. **高・継続｜管理画面ログインの例外復旧不足。** 対象 `frontend/src/admin/views/LoginView.tsx`（`bc948e0a`）。**確認済み**：submitの`setBusy(true)`後、`adminAuth.login`・`refreshSession`に`try/catch/finally`がない。**再現**：認証Promiseをrejectさせ送信状態を検証。**影響（推測）**：ログイン画面が送信中のまま固着。**Claude指示**：finallyで解除、role=alert、パスワード消去、再試行テスト。**改善前→後**「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **高・継続｜自動広告のSPA遷移時の除外保証不足。** 対象 `frontend/src/components/ads/AdSenseLoader.tsx`（`00241573`）、`frontend/src/data/ads.ts`、関連テスト。**確認済み**：除外パスではScriptコンポーネントを返さないが、読み込み済み外部スクリプトの遷移後の表示抑止を保証する処理はない。**推測**：自動広告有効化後に除外ページへ残留する可能性。**再現**：検証環境で許可ページから問い合わせ・レッスン・法務へSPA遷移、直接ロードとも比較。**Claude指示**：AdSense側のページ除外を必須化し、E2Eで直接アクセス・SPA遷移を検証。審査前は広告OFF。**改善前→後**「除外ページでは広告コードを読み込まない」→「除外ページでは直接アクセス・サイト内遷移の両方で広告が表示されないことを検証する」。

5. **高・継続｜新旧仕様の混在と権利・予約・本番連携の検証不足。** 対象 `CLAUDE.md`（`95013172`）、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（`7fe11873`）、`frontend/scripts/lib/catalogCheck.mjs`、`docs/decisions/`。**確認済み**：CLAUDE.mdにはSTRAURAへの正式変更と「正式名称はSONARIAのまま」が同居。UI基準書に旧ブランド・旧配信・旧検索条件が残る（前回監査を継承）。**推測**：Claudeの旧仕様への回帰や権利・パート譜の確認漏れ。**再現**：最新決定0004/0008/0009/0010/0011と記述を照合し、新規作品のパート不足fixtureを実行。**Claude指示**：確定決定を正本として旧記述を履歴化し、pending公開方針を無断変更せず、権利・パート譜・予約・本番連携を検証。**改善前→後**「正式名称はSONARIAのまま」→「公開ブランドはSTRAURA、内部識別子はSONARIAを維持」。

## 継続監視・未検証
一般利用者・生徒・講師のスマホ/PC導線、視認性・アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理画面の操作数・誤操作、料金・納期・円/USD・多言語、メール・通知・予約・Appleカレンダー・添付機能の確定仕様、セキュリティ・例外処理・E2Eを継続監視。実機確認がない項目は不具合と断定しない。今回のコード・文書確認で新たな問題は発見されていないが、網羅的な無欠陥を意味しない。

---

# 2026-12-09 17:14 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題1件（自動広告のSPA画面遷移）。** 前回16:15 JSTのmain `a03c4b6e4648d3a88044fd85375bd1c93ff3fc5a` から最新mainへ **2コミット・26ファイル変更**（GitHub compareで確認）。主な差分はAdSense設定・広告ローダー・同意モード・SEO/翻訳/CI。本監査はmainのソース・CLAUDE.md・広告監査文書・前回レポートを取得した。公開 `https://straura.jp/` は閲覧ツールから取得できず、実ブラウザ/スマホ/PC、CI実行結果、Supabase・Stripe・メール・Apple CalDAVの本番動作は未検証。

## 優先5件（確認済み／推測／再現／影響／Claude修正指示）

1. **高・新規｜自動広告のSPA遷移で除外ページへの非表示が保証されない。** 対象 `frontend/src/components/ads/AdSenseLoader.tsx`（blob `00241573`）、`frontend/src/app/[locale]/layout.tsx`（`f99d10e9`）、`frontend/src/data/ads.ts`（`58c508b9`）、`frontend/tests/adsense.test.mjs`（`cd14b728`）。**確認済み**：広告ローダーは共通layoutに置かれ、現在のpathnameが除外パスなら`<Script>`を返さない。しかし一度広告許可ページでNext Scriptが読み込まれた後のSPA遷移時、既にロードされた外部スクリプトを停止・削除する処理はない。単体テストは純粋なパス判定だけで、遷移時の広告描画を検証しない。**推測**：AdSense自動広告の挙動次第で、問い合わせ・レッスン・法務等の除外ページに広告が残る／表示されるリスク。現時点では本番広告未設定であり実害は未確認。**再現・検証**：ステージングで検証用publisher設定（実配信を許可した環境に限る）とautoモードを用い、`/ja/scores/`→クライアント遷移で`/ja/contact/`・`/ja/lessons/`・`/ja/legal/privacy/`へ移動。スクリプトの残存、広告DOM、ネットワーク、フォーカス移動を観測。直接ロードも比較。**影響（推測）**：入力導線の妨害、広告ポリシー・プライバシー方針との齟齬。**Claude指示**：自動広告の除外はGoogle AdSense管理画面側のページ除外を必須設定とし、SPA遷移時も対象ページに広告が出ないことをE2Eで検証。クライアント側のScript非表示だけを保証として扱わない。ビネット・アンカーは既定OFF、審査前のMODE=offを維持し、本番広告の有効化は行わない。**改善前→後**「依頼フォーム・法務ページでは広告コードを読み込まない」→「除外ページでは直接アクセス・サイト内遷移のどちらでも広告が表示されないことを確認する。AdSense側の除外設定も必須」。

2. **最優先・継続｜CI失敗時の本番公開ゲートなし。** 対象 `.github/workflows/cloudflare-pages.yml`（`04e2ca51`）、`.github/workflows/ci.yml`（`5b567a04`）。**確認済み**：両workflowは独立したpush/PRトリガー。deploy jobにlint・npm test・翻訳検査・サイト検査の成功を待つ依存がない。今回のCIへのAdSenseテスト追加でも構造は変わらない。**再現**：同一コミットでCIが失敗する検証PRを使い、deploy jobの開始条件を観察（本番デプロイは実施しない）。**影響（推測）**：品質検査が落ちても本番公開される。**Claude指示**：同一SHAの必須検査成功を本番デプロイの前提にし、プレビューと本番を区別する。**改善前→後**「ビルド完了、公開」→「必須検査を通過したコミットのみ公開」。

3. **最優先・継続｜R2複製のSHA照合不足。** 対象 `tools/r2/sync-releases.mjs`（`e25a0e83`）。**確認済み**：前回指摘箇所は最新mainでも同じ。カタログの期待`sha256`とダウンロードしたPDFの実SHAをPUT前に比較しない。manifest SHA欠落でも済み扱いとなりうる。**再現**：不一致SHA fixture、manifest SHA欠落 fixtureでモック実行。**影響（推測）**：誤版や差替えPDFを配信するリスク。**Claude指示**：期待SHAがある場合のアップロード前厳密照合、不一致時停止、欠落時再検証、回帰テストを追加。削除はしない。**改善前→後**「R2に複製しました」→「PDFのSHA-256を検証して複製しました」／失敗時「整合性が確認できないため切替を中止しました」。

4. **高・継続｜管理ログインの例外復旧不足。** 対象 `frontend/src/admin/views/LoginView.tsx`（前回blob `bc948e0a`、今回差分なし）。**確認済み（前回コード検査を継承）**：`await adminAuth.login`・`refreshSession`周辺に`try/catch/finally`がなく、reject時にbusyが解除されない可能性。**再現**：認証promiseをrejectさせ送信状態と再試行を確認。**影響（推測）**：送信中で固着。**Claude指示**：finallyで解除、role=alert、入力情報の安全な処理、回帰テスト。**改善前→後**「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

5. **高・継続｜仕様書の旧ブランド・旧公開方針混在、権利確認の運用リスク。** 対象 `CLAUDE.md`（`95013172`）、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`、`docs/decisions/0004-launch-decisions-20261128.md`、`docs/ads/ADSENSE_AUDIT_20261209.md`（`ff325ae8`）。**確認済み**：CLAUDE.mdにSTRAURA正式変更と2026-12-08の「正式名称SONARIAのまま」が併存。UI設計書は5件/ページ・Sakura・approved限定の旧条件を残す（前回確認）。新しいAdSense監査文書は全380版pending、優先確認27作品を報告している（これは文書の報告であり独立した法務検証ではない）。**再現**：決定0004/0008/0009/0010/0011と文書・カタログの条件を照合。**影響（推測）**：旧仕様への実装回帰、権利上の問題がある作品の広告・公開判断ミス。**Claude指示**：最新決定を正本とし、旧決定を履歴として明示。pending公開という運営者決定は無断変更せず、権利・広告の審査対象を明示して人間に判断を求める。**改善前→後**「正式名称はSONARIAのまま」→「2026-12-09以降の公開名はSTRAURA。内部識別子はSONARIAを維持」。旧「Sakura」→「Cloudflare Pages（決定0008・0010）」。

## 継続引継ぎと未検証事項
- カタログの新規作品で総譜のみ／公開可能な版なしがwarningになる問題、レッスン時間の9時/10時不一致、本人照合429と設計書の回数制限なし、管理画面のbusy/catch、料金・納期・円/USD・6言語・通知・メール・Appleカレンダー・添付機能廃止方針・アクセシビリティの実機検証は**未解決または未検証**として保持。
- 新規のAdSense対応は広告IDとMODEが未設定ならoffであり、今回の指摘は**将来auto/bothに切り替えた際の設計上のリスク**。審査合格・実広告表示・CMP設定を確認したとは扱わない。
- 監査ファイルの従来本文を削除せず全件引き継ぐ。変更は監査ブランチのこのファイルのみ。本体コード・main・PR #91・本番環境には手を加えない。


---

# 2026-12-09 16:15 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題1件（R2複製の検証不備）。** main HEAD a03c4b6e4648d3a88044fd85375bd1c93ff3fc5a。前回の監査本文は15:22 JST報告（監査ブランチのファイル先頭は14:23 JST）で、保存先の最新内容との差を確認。基準 main bced0c25 から12コミット・36ファイル変更（前回14:23時点の4コミットを含む累計。15:22以降の厳密な増分ではない）。CLAUDE.md、UI設計書、CI、Cloudflare、ログイン、R2移行コードを直接確認。実ブラウザ・実機・本番認証/決済/通知/Apple Calendar・CI実行は未検証。

## 優先5件（確認済みと推測を分離）

1. **最優先・新規｜R2への楽譜PDF複製でハッシュ一致を保証しない。** 対象 `tools/r2/sync-releases.mjs`（main blob e25a0e83）、`.github/workflows/cloudflare-pages.yml`（e08c11bc）、`docs/decisions/0011-score-pdfs-r2-20261209.md`。**確認済み**：アップロード前にサイズを検査しSHA256を算出するが、カタログにある `a.sha256` と算出値を比較せずPUTする。また既存manifestの判定は `(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` で、期待SHAがあるのにmanifestのSHAが欠けても済み扱いになる。**再現**：検証用fixtureでカタログのsha256を実PDFと異なる値に設定し、アップロード前の比較が行われないことをコード検査・モック試験で確認。manifest.sha256を欠落させてスキップ判定を確認。**影響（推測）**：誤版・破損・差替えPDFが配信先に残る可能性。**Claude指示**：期待SHAが存在するときはダウンロード直後に厳密一致を確認し、不一致時はアップロードもmanifest更新も行わず失敗を報告。manifest側のSHA欠落は再検証対象にし、既存PDFの無断削除はしない。正常・不一致・欠落・再実行のモック回帰テストを追加。**改善前→後**「R2に複製しました」→「PDFのサイズとSHA-256を検証し、R2への複製を完了しました」（成功時）／「PDFの整合性を確認できないため公開先を切り替えませんでした」（失敗時）。

2. **最優先・継続｜本番デプロイが独立CI成功を待たない。** 対象 `.github/workflows/cloudflare-pages.yml`（e08c11bc）、`.github/workflows/ci.yml`（305e11bf）。**確認済み**：Cloudflare deployにlint/test/translation status等の必須ゲートへの依存がない。**再現**：両workflowのjobsとトリガーを照合。**影響（推測）**：CI失敗のコードが本番公開されうる。**Claude指示**：同一コミットの必須CI成功をデプロイの前提とし、PRプレビューと本番の設定差をテスト。**改善前→後**「ビルド完了、公開」→「必須テスト・翻訳・公開検査を通過、公開可能」。

3. **高・継続｜管理画面ログイン例外時の復旧不足。** 対象 `frontend/src/admin/views/LoginView.tsx`（bc948e0a）。**確認済み**：`setBusy(true)`後の`await adminAuth.login`と`refreshSession`にtry/catch/finallyなし。**再現**：認証promiseをrejectするテストで送信中表示を確認。**影響（推測）**：再送信不能・説明不足。**Claude指示**：finallyでbusy解除、例外を安全なrole=alertで通知、パスワード消去、再試行テスト。**改善前→後**「送信中…」が残る→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **高・継続｜UI設計書とブランドガイドに旧決定が残る。** 対象 `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（7fe11873）、`CLAUDE.md`（5283fff9）。**確認済み**：5件/ページ、approved限定、Sakura前提が現行10件、pending許容、Cloudflareと不一致。CLAUDE.mdはSTRAURA確定と「SONARIA正式名維持」が同節に並ぶ。**再現**：決定0004/0008/0009/0010と該当箇所を比較。**影響（推測）**：AIによる旧仕様への回帰。**Claude指示**：履歴を区別し最新決定を正本として整合、内部SONARIA識別子は維持。**改善前→後**「Sakura hosting capabilities must be confirmed」→「本番配信はCloudflare Pages（決定0008・0010）」。

5. **高・継続｜カタログ重大不足の警告扱いと本番連携の検証不足。** 対象 `frontend/scripts/lib/catalogCheck.mjs`、`docs/decisions/0004-launch-decisions-20261128.md`、`supabase/`、`docs/lessons/`。**確認済み（前回監査の継承、今回未再取得）**：新規作品の「総譜のみ」「公開可能版なし」がwarningとなる設計。**再現**：新規総譜のみfixtureで検査し、Supabase/メール/予約/Apple Calendarはステージングで実機試験。**影響（推測）**：パート譜不足や通知・予定同期の欠落。**Claude指示**：pending公開方針を変えず新規重大不足の検査とテストを強化し、連携を検証可能なチェックリストにする。**改善前→後**「不備は見つかりませんでした」→「公開可能なパート譜が確認できません。版とファイルを確認してください」。

## 継承と検証制限

以下の旧監査本文を削除せず継承。UX（一般利用者・生徒・講師、スマホ/PC、アクセシビリティ）、フォーム・モーダル・ウィジェット、管理画面、料金・納期・通貨・多言語・通知・メール・予約・Apple Calendar・添付、例外処理・セキュリティ・テストの未解決事項は継続監視。公開画面は実操作未検証のため視覚的不具合を断定しない。コードと文書の静的確認に限定する。main/本体コード/他ファイルは変更しない。

---

# 2026-12-09 14:23 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題2件（コード・CI構成で確認）。** 前回main `bced0c254291318a396c7585663318c3afdfe625` → 今回mainはGitHub compareで **4コミット・28変更ファイル**。本番公開決定0010、Cloudflare Pages本番ビルド、管理画面ログイン、検索UIの変更を確認。コード・仕様書で確認した事実と、実利用者への影響の推測を区別する。公開画面の実操作・実機・CI実行・本番認証/決済/通知/Apple Calendarは未検証。

## 優先5件（対象・根拠・再現・影響・Claude指示・文面）

1. **最優先・新規｜本番公開ワークフローに品質ゲートがない。** 対象 `.github/workflows/cloudflare-pages.yml`（main SHA `3c452f12`）、`.github/workflows/ci.yml`（SHA `305e11bf`）、`docs/decisions/0010-production-launch-straura-jp-20261209.md`。**確認済み**：main pushでCloudflare deployジョブは独立して `npm ci → npm run build → Production checks → wrangler deploy` を実行する。別CIの `npm run lint`、`npm test`、翻訳状態・サイト検査等の成功を待つ `needs` / workflow_run 等の依存はない。**再現**：mainへの変更でCIとCloudflare workflowのジョブ依存関係を確認し、lint/testが失敗する変更を検証ブランチで模擬（本番へは投入しない）。**影響（推測）**：テスト失敗のまま本番に公開される可能性。**Claude指示**：本番デプロイを必須品質ゲート成功後に限定する設計（単一workflowの依存ジョブ等）を提案・テスト。PRプレビューの利便性は維持し、承認なしに本番デプロイを実行しない。**改善前→後**「ビルドに成功したため公開します」→「ビルド・テスト・翻訳・公開検査がすべて成功したため公開可能です」。

2. **高・新規｜管理画面ログインの予期しない例外で送信中表示が解除されない。** 対象 `frontend/src/admin/views/LoginView.tsx`（SHA `bc948e0a`）、`frontend/src/admin/auth.ts`（SHA `6547fa8a`）。**確認済み**：`submit` は `setBusy(true)` の後に `await adminAuth.login(...)`、成功時に `await refreshSession()` を呼ぶが、`try/catch/finally` がない。`adminAuth.login` も `signIn` / `isAdmin` の例外をこの関数内では捕捉しない。下位層がすべての例外を捕捉するかは未確認。**再現**：検証環境で `adminAuth.login` または `refreshSession` にrejectを注入し、busyとエラー案内を確認。**影響（推測）**：ログイン不能・押下不可のままになる、原因が分からない。**Claude指示**：送信中状態を `finally` で解除、想定外の例外は `role=alert` に安全な文面で表示、パスワード消去・再試行・既存の429表示を保持しテスト追加。**改善前→後**「送信中…」（停止したまま）→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

3. **高・継続｜検索UI基準書の旧仕様が現行決定と矛盾。** 対象 `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`、`CLAUDE.md`（SHA `e8602c0b`）、`docs/decisions/0004-*.md`、`0008-*.md`、`0010-*.md`。**確認済み**：設計書に「approvedまでPDF非表示」「Sakura hosting」「5 results per page」が残り、現行pending公開、Cloudflare、10件表示と不一致。CLAUDE.mdのブランド節にも「正式名称SONARIAのまま」という旧説明が残る一方、0010はSTRAURAの本番公開を決定。**再現**：該当文書を決定0004/0008/0009/0010と照合。**影響（推測）**：AIが旧仕様で再実装する。**Claude指示**：新しい決定を優先し、旧文面は履歴と明記する。内部識別子・Apple Calendar名はSONARIAのまま。**改善前→後**「Sakura hosting capabilities must be confirmed」→「本番配信はCloudflare Pages。公開手順は決定0010を参照」。

4. **高・継続｜カタログ重大不備がwarning扱い。** 対象 `frontend/scripts/lib/catalogCheck.mjs`（SHA `f756b4b1`）、関連テスト。**確認済み**：新規作品でも「公開可能な版なし」「総譜のみ」は `report(...,false)` によりwarning。**再現**：総譜のみの新規弦楽四重奏をfixtureで追加しerrorsとwarningsを確認。**影響（推測）**：演奏に必要なパート譜が不足したまま掲載される。**Claude指示**：pending許容と既存作品の非公開禁止を守りつつ、新規重大不足のエラー判定と回帰テストを整備。**改善前→後**「不備は見つかりませんでした」→「公開可能なパート譜が確認できません。版とファイルを確認してください」（該当時）。

5. **最優先・継続｜権利・予約・本番連携の検証不足。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/`、`.github/workflows/supabase-deploy.yml`、`frontend/src/data/scores/catalog.json`。**確認済み（前回監査継承）**：pending版の権利・全パート確認、予約9時/10時案内、本人照合429仕様説明の矛盾が残る旨の記録。今回それぞれの全コード再検証は未実施。0010はCloudflareカスタムドメイン有効化とSupabase再配信を運営者の作業とする。**再現・検証**：権利根拠・PDF全パートを作品ごとに照合し、ステージングで10:00〜22:00、429、通知メール、Apple CalDAV、添付廃止、料金・納期・通貨・6言語を確認。**影響（推測）**：誤配布、予約誤認、フォーム受付不能。**Claude指示**：実環境の状態を取得してから変更計画を作成し、権利判断・公開・決済の不可逆変更は人間の承認待ち。**改善前→後**「氏名か番号が違います」（429時）→「確認回数が上限に達しました。しばらくしてから再度お試しください」。

## 今回の範囲と引継ぎ
- **確認済み**：main差分、CLAUDE.md、決定0010、Cloudflare/CI workflow、next.config、管理ログイン/auth、カタログ検査、検索設計書、前回監査の全文。
- **未検証**：公開・プレビュー画面のHTTP実応答と実操作、320/375/768/1280pxの実機、キーボード・スクリーンリーダー、CI実行結果、管理画面の操作数、料金・納期・通貨・6言語・メール・通知・Apple Calendar・添付機能の本番連携。コード上の潜在不具合を本番障害と断定しない。
- **継続課題**：前回の全履歴・未解決事項を以下に全文保持。今回の上位5件に入らない管理画面busy/catch、アクセシビリティ、翻訳、検索フォーカス、ブランド公開条件なども継続監視。
- 本体コード、main、PRのマージ、本番環境は変更しない。保存対象はこの監査ファイルのみ。

---

# 2026-12-09 13:23 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題1件（文書内の旧仕様の残存を今回の変更で再確認）。** 前回main `bced0c254291318a396c7585663318c3afdfe625` → 今回mainはGitHub compareで **ahead 2コミット、変更17ファイル**。検索UI共通化、折りたたみ、ボタン質感の変更が中心。確認済みはGitHubの差分・コード・文書。画面での実操作、ビルド・E2E・本番連携は未検証。以下の影響は推測であり障害発生の断定ではない。

## 優先5件（対象・根拠・再現・影響・Claude指示・文面）

1. **高・新規（今回変更された文書で顕在化）｜検索UI基準書の旧仕様が最新決定と矛盾。** 対象 `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（main SHA `7fe11873`）、`CLAUDE.md`、`docs/decisions/0004-launch-decisions-20261128.md`、`docs/decisions/0008-cloudflare-hosting-20261208.md`、`frontend/src/components/scores/ScoreSearch.tsx`。**確認済み**：今回基準書末尾に12/9検索統一を追記したが、本文には「rights_status=approvedまでPDFを表示しない」「Sakura hosting確認」「5 results per page」が残る。CLAUDE.mdではpending公開可、Cloudflare Pages採用、実装は `PER_PAGE=10`。**再現**：基準書の「Catalog model / production corrections」「Ads / bilingual / performance」「Search page reference interaction contract」および実装を照合。**影響（推測）**：Claudeが旧仕様に従い、公開状態や配信構成・ページ数を誤変更する。**Claude指示**：決定0004/0008と最新実装を優先し、旧記述を履歴として明示するか最新版に修正。権利ステータスや本番公開は無断変更しない。検索の折りたたみはPC/スマホ双方で確認。**改善前→後**「Never show a PDF as available until rights_status=approved」→「pending版も運営者の決定に従い公開可。問題が判明した版は非公開（権利判断は人間が承認）」。
2. **高・継続｜新規カタログ重大不備がwarning扱い。** 対象 `frontend/scripts/lib/catalogCheck.mjs`（SHA `f756b4b1`）、`frontend/tests/catalogCheck.test.mjs`。**確認済み**：総譜のみは `report(...,false)`、公開可能な版なしも警告扱い。**再現**：新規作品で総譜のみ・公開版ゼロのfixtureを検査しerrors数を確認。**影響（推測）**：不完全な譜面の公開。**Claude指示**：pending許容を維持し、承認済み公開基準と新規重大不備のCI判定を一致させ回帰テスト追加。既存作品は自動非公開にしない。**改善前→後**「不備は見つかりませんでした」→「公開可能なパート譜が確認できません。版とファイルを確認してください」（該当時）。
3. **最優先・継続｜楽譜の権利・品質の実確認。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`.github/workflows/score-migrate.yml`、`frontend/src/data/scores/catalog.json`。**確認済み**：pending版の公開を認め、権利問題が判明した版は非公開とする方針。**再現・検証**：版ごとにrights evidence、出典、PDFの全パート、ファイル整合を照合。**影響（推測）**：権利侵害・不足パート配布。**Claude指示**：疑義ある版をリスト化し、権利判断・公開変更は人間の承認待ち。**改善前→後**「ダウンロードできます」→「この版は権利確認中です。利用条件をご確認ください」（該当版）。
4. **高・継続｜旧ブランド公開条件の残存。** 対象 `.github/workflows/deploy-cloudflare.yml`、`CLAUDE.md`、`docs/decisions/0009-*.md`（決定0009の正確なパスは要照合）。**確認済み（前回監査継承）**：旧ブランドの公開条件と新表示名STRAURAが混在する旨の報告。今回該当workflow本文の再取得は未実施。**再現**：公開workflowの環境変数・表示名と決定0009を比較。**影響（推測）**：公開時の誤ブランド表記。**Claude指示**：内部識別子・Appleカレンダー名SONARIAは維持し、対外表示のみ承認済みSTRAURAへ統一。**改善前→後**「SONARIAへようこそ」（対外表記）→「STRAURAへようこそ」。
5. **高・継続｜予約時刻と本人照合429の案内不整合。** 対象 `docs/lessons/LESSON_BOOKING_DESIGN.md`、本人照合Supabase Edge Function、レッスンUI辞書。**確認済み（前回監査継承）**：9時/10時の案内差、設計書の「失敗回数制限なし」と実装の10回/時・429応答が不一致。今回対象コードの再取得は未実施。**再現**：表示時間と確定10:00〜22:00を照合、ステージングで429を再現。**影響（推測）**：予約不能時間の誤認・本人照合失敗時の混乱。**Claude指示**：429保護を勝手に撤廃せず仕様と案内を一致させ、再試行可能時刻を示す。**改善前→後**「氏名か番号が違います」→「確認回数が上限に達しました。しばらくしてから再度お試しください」（429時）。

## 今回のUI変更と検証範囲

- **確認済み**：新規 `frontend/src/components/search/Disclosure.tsx` はネイティブdetails、`FilterPanel.tsx` は `aria-expanded` と `hidden`、楽譜検索の絞り込みはPC・スマホとも既定で閉じる。 `globals.css` にtactileとreduced-motion対応が追加された。これらのコード変更だけでアクセシビリティ適合を断定しない。
- **要検証**：幅320/375/768/1280px、キーボード・スクリーンリーダー、フィルタ開閉後のフォーカスと結果先頭への移動、検索条件のURL復元、JA/ENほか4言語、広告表示、管理画面の操作失敗、料金・納期・通貨・通知・Apple CalDAV・添付機能。公開・プレビューURLの実操作、CI実行、Stripe・Supabase・メール・Appleカレンダーの本番動作は未確認。
- **前回未解決課題と履歴**：以下を全文引き継ぐ。新規0とはしないが、今回の新規1件は文書矛盾の明確化であり新しい本番障害の確認ではない。
- 本体コード、main、PRのマージ、本番環境は変更しない。保存対象はこの監査ファイルのみ。

---

# 2026-12-09 12:17 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回11:22のmain HEAD `bced0c254291318a396c7585663318c3afdfe625` と最新mainをGitHub compareで比較し、`status=identical`、追加0コミット・変更0ファイルを確認。新たなコード変更がないため前回の未解決事項を引き継ぐ。前回までの全履歴は以下に保持する。確認済み＝GitHubコード・文書・比較、推測＝本番利用者への影響。公開画面の実操作、スマホ/PC実機、CI実行、本番DB・Stripe・メール・Appleカレンダーは未検証。

## 優先5件

1. **高・継続｜カタログの新規重大不備が警告になる。** 対象 `frontend/scripts/lib/catalogCheck.mjs`（main SHA `f756b4b1`）、`frontend/tests/catalogCheck.test.mjs`。**確認済み**：`report(w, ..., false)` により「公開できる版がありません」「パート譜がありません（総譜のみ）」は新規作品でもwarning。既存不備の差分判定は作品IDとメッセージで行う。**再現**：新規の総譜のみの弦楽四重奏、または公開版ゼロの作品をテスト入力し、`errors.length===0` となるか検証。**影響（推測）**：必要なパートが揃わない楽譜の掲載。**Claude指示**：決定0004のpending公開許可は維持しつつ、公開版ゼロ・総譜のみを新規作品ではエラー扱いする要否を仕様と照合し、承認済みの公開基準に従い回帰テストを追加。既存作品の自動非公開は行わない。**改善前→後**「不備は見つかりませんでした」→「公開可能なパート譜が確認できません。版とファイルを確認してください」（該当時）。
2. **最優先・継続｜楽譜の権利・品質確認とpending公開。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`.github/workflows/score-migrate.yml`、`frontend/src/data/scores/catalog.json`。**確認済み**：CLAUDE.mdはpending版の公開を認める一方、権利問題が判明した版の非公開を求める。**再現・検証**：公開対象の版ごとにrights.basis/evidence、出典、PDF内容・全パートを照合。**影響（推測）**：誤配布・不完全な譜面。**Claude指示**：pendingの扱いを無断変更せず、明らかな問題の検出・隔離候補を報告し、権利判断は人間の承認へ。**改善前→後**「ダウンロードできます」→「この版は権利確認中です。利用条件をご確認ください」（該当版での提案）。
3. **高・継続｜公開手順に旧ブランド条件が残存。** 対象 `.github/workflows/cloudflare-pages.yml` 等の公開手順、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み（前回監査継承）**：旧SONG & ARIA前提の公開条件が残る。**再現**：workflowの独自ドメイン接続条件を0009と突合。**影響（推測）**：誤った公開判断。**Claude指示**：正式公開前の商標出願条件とSTRAURA表記を決定0009へ統一、内部識別子SONARIAは保持。**改善前→後**「SONG & ARIAの商標調査後」→「STRAURAの商標出願と運営者の公開承認後」。
4. **高・継続｜CLAUDE.mdのブランド決定が混在。** 対象 `CLAUDE.md`（SHA `aa8d1a89`）。**確認済み**：冒頭に「名称はSTRAURA」とあり、直後に旧決定「正式名称はSONARIAのまま」が残る。**再現**：ブランディング[確定]節の新旧箇条書きを読む。**影響（推測）**：AI修正で旧名称が復活。**Claude指示**：旧決定を履歴と明示して現在の決定0009を唯一の運用基準にし、内部キー・Appleカレンダー名はSONARIA維持。**改善前→後**「正式名称はSONARIAのまま」→「2026-12-08時点の旧決定。2026-12-09決定0009でサイト表示名はSTRAURAに変更済み」。
5. **高・継続｜予約時間・本人照合429・本番連携の不整合。** 対象 `docs/lessons/LESSON_BOOKING_DESIGN.md`、日本語辞書、本人照合Edge Function、`docs/lessons/APPLE_CALENDAR.md`。**確認済み（前回監査継承）**：9時開始の案内と確定10時開始、回数制限なしの設計記述と実装の429制限が一致しない。**再現**：予約UIの開始時刻を10:00と比較し、検証環境で照合上限到達時の429表示を確認。**影響（推測）**：予約時刻の誤認・不親切な認証失敗。**Claude指示**：案内を10:00〜22:00へ統一し、429の安全な制限は維持したまま説明・再試行文面・テストを整備。Appleカレンダー・通知・メールの本番連携は別途検証。**改善前→後**「9:00から予約できます／氏名か番号が違います」→「予約可能時間は10:00〜22:00です／確認が続けて失敗したため、一時的に制限しています。時間をおいて再度お試しください」。

### 横断監査の引継ぎ
一般利用者・生徒・講師のスマホ/PC導線、ボタン・フォーム・モーダル・エラー状態の統一、管理画面の操作数と通信断・連打対策、料金・納期・通貨・6言語、添付機能廃止の確定仕様、通知・メール・予約・Apple CalDAV、セキュリティとテスト不足は従来の未解決・要検証一覧を維持。実機・本番を確認していない項目は解消と断定しない。コード・main・他ファイル・本番・PRのマージは変更しない。

---

# 2026-12-09 11:22 JST — 差分UX・ホスピタリティ・デバッグ監査

**前回からmainに5コミット、18ファイル変更（GitHub compare 100969a6...main）。新規の問題1件（カタログ検査の判定ロジック）、要検証1件（アイコン生成の堅牢性）。** 変更は主にSTRAURAのアイコン画像・ファビコン更新、楽譜カタログ更新、カタログ品質検査の緩和とテスト追加。前回の監査本文を以下に全文保持する。**確認済み**はGitHub上のコード・決定書・比較結果、**未検証**は実機、公開/プレビュー実操作、CI実行結果、外部サービス。

## 重要度上位5件

1. **高・新規｜既存の不足と同じ文言の新しい不足がCIエラーにならない。** 対象 `frontend/scripts/lib/catalogCheck.mjs` の `key(work,message)`、`before`、`report`、`frontend/tests/catalogCheck.test.mjs`。**確認済み**：今回変更されたロジックは基準側の指摘を `作品ID+エラーメッセージ` のみで照合する。例えば既存版e1で「権利確認の記録がありません」があり、更新時に別版e2にも同じ不足が追加された場合、e2のメッセージは版IDを含むため区別されるが、作品単位の「出典（sources）がありません」等は欠陥の発生位置を区別できず、同一文言の別原因を取り逃がし得る。また、`report` の `strict=false` は新規作品でも常にwarningで、公開版ゼロ/総譜のみをブロックしない（従来仕様との関係は要確認）。**再現**：基準に出典なしの作品Aを用意し、更新版で別の出典レコードの不備を追加、同一メッセージの差分判定をテスト。さらに新規の総譜のみの四重奏を投入し `errors` が0になるか検証。**影響（推測）**：不足パート譜や権利記録の不備がCIを通過し、利用者が使えない楽譜をダウンロードする可能性。**Claude指示**：作品・版・ファイル・検査ルール単位の安定IDで差分判定し、公開不可条件（新規の総譜のみ・公開版ゼロ）を明示的にエラー扱いするか決定0004に照らして検討。既存の欠陥を全件ブロックに戻さず、新規ケースの回帰テストを追加。**文面改善前→後**「不備は見つかりませんでした。」→「公開可能なパート譜が確認できません。版とファイルを確認してください。」（新規作品で該当時）。

2. **最優先・継続｜楽譜pending公開と権利・品質確認。** 対象 `.github/workflows/score-migrate.yml`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.json`。**確認済み**：今回catalog.jsonに196行追加・216行削除、品質検査コードにも変更。権利・PDF品質の実検査結果は未取得。**再現**：差分作品と版のrights、必要パート、リンク、PDF SHAを照合し、pending版をステージングで表示確認。**影響（推測）**：不完全な楽譜の公開。**Claude指示**：権利判断の根拠・版単位の公開状態・パート構成・リリース資産の整合を優先確認。**文面改善前→後**「ダウンロード」→「パート譜を確認してダウンロード」（不足がある場合は公開前に検査）。

3. **高・継続｜Cloudflare公開手順の旧ブランド条件。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**：workflowコメントにSONG & ARIA商標調査後とあるが決定0009はSTRAURAの出願前に正式公開しない方針。**再現**：両ファイルを比較。**影響（推測）**：誤った公開判断。**Claude指示**：workflowコメントだけ現行決定に合わせる。**文面改善前→後**「SONG & ARIA の商標調査の後」→「STRAURA の商標出願後」。

4. **高・継続｜CLAUDE.mdのブランド決定混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**：「名称はSTRAURA」と旧記述「正式名称はSONARIAのまま」が同節にある。**再現**：両箇条書きを比較。**影響（推測）**：メール・画面・翻訳で旧名再導入。**Claude指示**：旧決定を履歴と明示し、表示名STRAURAと内部名SONARIAを分離。**文面改善前→後**「正式名称は SONARIA のまま」→「【旧決定・2026-12-08】当時の正式名称はSONARIA。現在の表示名はSTRAURA」。

5. **高・継続｜予約時間・本人照合429案内と本番連携。** 対象 `docs/lessons/LESSON_BOOKING_DESIGN.md`、日本語辞書、本人照合Edge Function、`.github/workflows/supabase-deploy.yml`。**前回監査で確認済み、今回はコード再取得なし**：案内9時と確定仕様10時の不一致、設計書の回数制限なしと429制限実装の不一致。本番のメール・Appleカレンダー・予約・Supabaseは未検証。**再現**：ステージングで9時台の選択、認証上限、申込→承認→予約→通知→Appleカレンダーを検証。**影響（推測）**：誤予約期待・認証失敗時の混乱・通知不達。**Claude指示**：案内10:00〜22:00へ統一、レート制限を撤廃せず429の再試行案内を実装、通知の成功失敗を分離表示。**文面改善前→後**「9:00〜22:00」→「10:00〜22:00」／「氏名または番号が違います」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

## 追加観察・横断確認
- **要検証**：`assets/brand/build_icons.py` の `frame_crop` は金色画素が存在する前提で `xs.min()`、`ys.min()`、`row.min()` を呼ぶ。画像の色調変更で条件を満たさない場合に例外となる。Claudeは入力チェックと失敗理由の明示、最小画像テストを追加すること。生成画像は既存の承認済み原本から作成する方針を維持。
- **確認済み**：`frontend/src/data/brandIcons.ts` は公開サイト用と管理画面用のAppleアイコン・manifestを分離している。アイコンの見え方・小サイズでの可読性・キャッシュ更新は未検証。
- **引継ぎ**：一般利用者/生徒/講師のスマホ・PC導線、視認性・アクセシビリティ、ボタン/モーダル/フォームの状態表示、管理画面の誤操作、料金・納期・通貨・6言語・添付・メール・Appleカレンダー、セキュリティとテスト不足は旧レポートの未解決事項を保持。今回の差分だけで解消とは判定しない。
- **未検証**：公開/プレビュー画面の実操作、スマホ/PC実機、CIビルド・E2E、Supabase・Stripe・メール・CalDAV本番。確認できない障害は断定しない。
- **保存制限**：監査用ブランチのこのMarkdownだけを更新。本体コード、main、他ファイル、PR #91、デプロイは変更しない。

---

# 2026-12-09 10:20 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで前回main `100969a6b11fa357857d3a455ec8b40aeb07e177` と現在のmainが **identical（追加0コミット・変更0ファイル）** と確認。前回監査全文（510591文字）を引き継ぎ、今回の確認内容を先頭に追記した。実画面、スマホ/PC実機、ビルド・E2E、Supabase/Stripe/メール/Apple CalDAVの本番連携は未検証。

## 重要度上位5件（すべて継続）

1. **高・継続｜Cloudflare公開条件の旧ブランド表記。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**：workflowコメントに「独自ドメインは SONG & ARIA の商標調査の後に付ける」とあり、決定0009の「STRAURAの商標出願後に正式公開」と不一致。**再現**：両ファイルの公開条件を比較。**影響（推測）**：誤った公開判断。**Claude指示**：コメントのみ現行決定に合わせ、実際のデプロイ処理は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願後に行う」。

2. **高・継続｜CLAUDE.mdの新旧ブランド決定混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**：「名称はSTRAURA」と「正式名称はSONARIAのまま」が同節に併存。**再現**：同節の二つの箇条書きを比較。**影響（推測）**：UI、翻訳、メールで旧名が再導入される。**Claude指示**：2026-12-08の記述は過去の履歴として明示、現行の表示名はSTRAURA、内部識別子とAppleカレンダー名はSONARIAを維持。**改善前→後**「正式名称は SONARIA のまま」→「【旧決定・2026-12-08】当時の名称はSONARIA。決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開と権利・品質。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み**：workflow説明はpendingが本番ビルドに出ないとする一方、決定0004はpending公開。**再現**：workflow冒頭と決定0004の#3/#4を照合し、ステージングでpending版の表示を検証。**影響（推測）**：公開漏れまたは権利未確認版の配信・広告審査リスク。**Claude指示**：決定の変更はせず実装と説明の差を調査、版単位の権利・PDF・パート品質を確認し、問題版は公開対象から除外する安全策を提案。**改善前→後**「pending の版は本番ビルドに出ない」→「pending版の公開は決定0004に従う。ただし権利上の問題が判明した版は非公開」。

4. **最優先・継続｜Cloudflare・Supabase・予約通知の本番検証不足。** 対象 `.github/workflows/cloudflare-pages.yml`、`.github/workflows/supabase-deploy.yml`、`docs/setup-backend.md`、`docs/lessons/APPLE_CALENDAR.md`。**確認済み**：Cloudflare workflowにはpreview用noindexとSupabase変数の受渡しが定義されている。**未確認**：実際のデプロイ成功、フォーム・メール・CalDAVの動作。**再現**：Actionsとmigration履歴を読み取りで照合し、ステージングで申込→承認→仮予約→確定→通知→カレンダーを検証。**影響（推測）**：予約や通知の不達、管理操作失敗。**Claude指示**：本番更新をせず、成功/失敗のログ・環境差・E2E不足を整理。**改善前→後**「処理できませんでした」→「予約を確定できませんでした。希望日時は保持されています。時間をおいて再度お試しください」。

5. **高・継続｜レッスン時間案内・本人照合の429説明。** 対象 `docs/lessons/LESSON_BOOKING_DESIGN.md`、日本語UI辞書、本人照合Edge Function。**前回監査で確認済み／今回は該当コード未再取得**：案内の9時開始と確定仕様10時開始、設計書の回数制限なしと実装の429応答が不一致。**再現**：時間案内を日本語画面で確認し、ステージングで認証試行回数の上限と429表示を検証。**影響（推測）**：誤予約期待・利用者の混乱。**Claude指示**：予約可能時間10:00〜22:00に案内を統一。セキュリティ上の制限は無断撤廃せず、429時の再試行案内と設計書を整合させる。**改善前→後**「9:00〜22:00」→「10:00〜22:00」／「氏名または番号が違います」→「確認回数が上限に達しました。しばらく時間をおいて再度お試しください」。

## 横断監査・限界
- 一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・ボタン・フォーム・モーダル、管理画面の操作数と誤操作、料金・納期・通貨・6言語・通知・メール・添付・Appleカレンダー、例外処理・アクセシビリティ・セキュリティ・テストの未解決事項は前回レポートから全件継承。今回、変更0ファイルのため解消と断定できる新証拠なし。
- **確認済み**：GitHub compare、最新mainのCLAUDE.md、決定0004・0009、Cloudflare/楽譜移行workflow、監査用ブランチの前回ファイルとSHA。**未確認**：公開/プレビュー実操作、実機、E2E、各種本番サービス。コード上の指摘を本番障害と混同しない。
- 本体コード・main・他ファイル・PRのマージ・本番環境は変更しない。書込先はこの監査ファイルのみ。

---

# 2026-12-09 09:14 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compareで前回main `100969a6b11fa357857d3a455ec8b40aeb07e177` と最新mainが **identical（追加0コミット・変更0ファイル）** であることを確認。監査ブランチの前回レポート（507959文字）をSHA `be343136ac28af502d7ff8c07de455092ac32f44` で読み取り、未解決課題・過去の監査履歴を全文継承した。Cloudflare公開URL `https://sonaria-website.pages.dev/` の取得を試みたが閲覧ツールでアクセスできず、実画面・HTTP応答・スマホ/PC実機・ビルド/E2E・本番連携は未検証。コード上の既存指摘と本番障害を混同しない。

## 重要度上位5件（すべて継続）

1. **高・継続｜Cloudflare公開条件の旧ブランド表記。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowコメントに「独自ドメインは SONG & ARIA の商標調査の後に付ける」とあり、前回確認した決定0009と不一致。**再現**: コメントと決定0009の公開条件を照合。**影響（推測）**: 運用担当者が旧名称を前提に公開判断。**Claude修正指示**: コメントのみ現行決定に合わせ、デプロイ処理・設定は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdに新旧ブランド規則が混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**: 「サイトの表示名はSTRAURA」と「正式名称はSONARIAのまま」の記述が同節に存在。**再現**: 両箇条書きを比較。**影響（推測）**: 翻訳・メール・UIで旧名の再導入。**Claude修正指示**: 旧決定を日付付き履歴として分離し、内部識別子とAppleカレンダー名は維持。**改善前→後**「正式名称は SONARIA のまま」→「【2026-12-08の旧決定】当時の名称はSONARIA。決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開方針と権利・品質。** 対象 `.github/workflows/score-migrate.yml`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み（前回監査から継承）**: workflow説明とpending公開決定に矛盾。**未検証**: 個別PDFの権利・配信状態・画像品質。**再現**: pending版を入力から生成カタログ・ビルド成果物・公開URLまで追跡。**影響（条件付き）**: 誤公開・権利侵害・利用者の混乱。**Claude修正指示**: 配信実態と権利を確認し、運営者決定を無断変更せず説明を整合。**改善前→後**「pending の版は本番ビルドに出ない」→「pending版の公開条件は決定0004と実際の生成・配信結果で確認する」。

4. **最優先・継続｜Cloudflare・Supabase・予約通知の本番検証不足。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、Supabase migration/Edge Functions。**確認済み**: デプロイ設定の存在。**未検証**: noindex、言語振分け、管理画面アクセス、料金/納期/円USD/6言語、フォーム送信、通知・メール・予約・Appleカレンダー・添付機能。**再現**: ステージングで未認証管理画面、各言語、正常/通信断フォーム、通知、予約をE2E確認。**影響（条件付き）**: 申込失敗・誤通知・情報漏えい。**Claude修正指示**: デプロイ証跡と実画面・APIを確認し、入力保持・再試行・冪等性を検証。**改善前→後**「送信できませんでした」→「送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください」。

5. **高・継続｜レッスン時間と本人照合429制限の不整合。** 対象 日本語辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`、本人照合Edge Function。**確認済み（前回監査から継承）**: 9時開始の案内と10時開始の確定仕様、制限なしの説明と既定10回/時・429応答に差。**再現**: 文面比較、ステージングで9時台の予約候補と429時の表示を確認。**影響（推測）**: 時間の誤認、本人照合失敗時の混乱。**Claude修正指示**: 案内を10:00〜22:00に統一。レート制限は撤廃せず、設計書・コメントと429時の案内を修正。**改善前→後**「9:00〜22:00」→「10:00〜22:00」／「氏名または電話番号が違います」→「確認操作が集中しています。しばらく時間をおいて再度お試しください」。

## 横断監視と判定

- **新規0／継続5／今回解消0**。main変更なしのため、未解決課題を解消扱いにしない。
- 一般利用者・生徒・講師のスマホ/PC導線、ラベル/フォーカス/コントラスト、ボタン・ウィジェット・モーダル・エラーの一貫性、管理画面のbusy/catch・誤操作、セキュリティとテスト不足は継続監視。詳細は以下の過去監査を保持。
- 本体コード・他ファイル・main・PRのマージ・本番環境は変更しない。

---

# 2026-12-09 08:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回07:14時点のmain `100969a6b11fa357857d3a455ec8b40aeb07e177` と最新mainをGitHub compareで照合し、**identical / 追加0コミット / 変更0ファイル**。監査ブランチ上の既存レポート（505290文字）を取得し、未解決課題と履歴を全文継承した。今回の確認はGitHub上のソースと仕様の静的照合であり、公開・プレビュー画面の実操作、スマホ/PC実機、ビルド/E2E、本番のCloudflare/Supabase/Stripe/メール/Appleカレンダーは未検証。未確認の挙動を障害と断定しない。

## 重要度上位5件（いずれも継続）

1. **高・継続｜Cloudflare公開コメントに旧ブランド条件。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowコメントは「SONG & ARIA の商標調査の後」、現行決定はSTRAURAへの表示変更と正式公開前の出願。**再現**: 両ファイルの公開条件を比較。**影響（推測）**: 運用担当者が旧方針で独自ドメインを公開。**Claude修正指示**: コメントだけ最新決定に合わせ、workflow処理と公開設定は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdのブランド規則の新旧混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**: STRAURA現行方針とSONARIA旧方針の記載が混在。**再現**: ブランディング節の現行・過去決定を照合。**影響（推測）**: メール、翻訳、UIで旧名再混入。**Claude修正指示**: 旧ルールを日付付き履歴へ分離し、内部キーやAppleカレンダー名は変更しない。**改善前→後**「正式名称は SONARIA のまま」→「【旧決定】2026-12-08時点ではSONARIA。決定0009以降のサイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開の説明と権利・品質。** 対象 `.github/workflows/score-migrate.yml`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み（既存監査）**: workflow説明とpending公開決定に矛盾。**未検証**: 個別PDFの権利、配信、画像品質。**再現**: pending版を生成カタログ・ビルド・配信まで追跡し、権利とファイルを照合。**影響（条件付き）**: 誤公開、利用者の混乱、法的リスク。**Claude修正指示**: 決定を無断変更せず、実装の公開挙動を検証しコメントを整合、権利チェックを別途実施。**改善前→後**「pending の版は本番ビルドに出ない」→「pendingの扱いは決定0004と実装を照合し、権利に問題のある版は非公開とする」。

4. **最優先・継続｜Cloudflare/Supabase/予約通知の本番動作未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、Supabase関連migration・Edge Functions。**確認済み**: デプロイ設定とルーティングコードの存在。**未検証**: 公開権限、言語切替、noindex、フォーム送信、通知、予約、Appleカレンダー連携。**再現**: ステージングで日本語/英語、未認証管理画面、フォーム成功/失敗、予約通知をE2E検証。**影響（条件付き）**: 申込喪失、情報漏えい、誤通知。**Claude修正指示**: デプロイログ・実画面・API応答を検証し、失敗時の入力保持と案内を追加。**改善前→後**「送信できませんでした」→「送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください」。

5. **高・継続｜レッスン時間と本人照合制限の仕様不一致。** 対象 日本語辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`、本人照合Edge Function。**確認済み（既存監査）**: 9時開始案内と確定10時開始の差、制限なしという説明と既定10回/時・429応答の差。**再現**: 日本語予約画面の文面、10時前の候補、ステージングで回数制限到達時のUIを検証。**影響（推測）**: 予約時間の誤認、正規利用者の操作不能。**Claude修正指示**: 10:00〜22:00に文面を統一し、レート制限を無断撤廃せず、429時に再試行案内と安全な制限仕様を明文化。**改善前→後**「9:00〜22:00」→「10:00〜22:00」／「氏名または電話番号が違います」→「確認操作が集中しています。しばらく時間をおいて再度お試しください」。

## 横断監視・検証限界

- **継続**: 一般利用者・生徒・講師のスマホ/PC導線、フォーカス・ラベル・コントラスト、ウィジェット/ボタン/モーダル/エラーの一貫性、管理画面のbusy/catch不足、料金・納期・円/USD・多言語、メール通知、予約、Appleカレンダー、添付機能の確定仕様との相違、権限・冪等性・テスト不足。前回までの個別監査詳細を下に全文保持する。
- **解消判定**: mainに差分がないため今回新たな解消認定なし。実機/本番未検証事項は未検証のまま。
- **変更範囲**: この監査ファイルのみ。main、本体コード、他ファイル、PRマージ、本番環境は変更しない。

---

# 2026-12-09 07:14 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回06:23のmain `100969a6b11fa357857d3a455ec8b40aeb07e177` と最新mainをGitHub compareで照合し、**identical / ahead=0 / behind=0 / 変更0ファイル**。既存監査レポート（502259文字）を監査ブランチから取得し、未解決課題・過去履歴を全文継承した。今回の静的確認対象は `CLAUDE.md`、決定0009/0004、`docs/lessons/LESSON_BOOKING_DESIGN.md`、日本語辞書、Cloudflare/楽譜workflow、本人照合Edge Function、言語振分けFunction。**確認済み**はGitHub上のソース・仕様書と差分のみ。公開/プレビュー画面のHTTP実測、スマホ/PC実機、ビルド/E2E、Supabase/Stripe/メール/Appleカレンダーの本番動作は**未検証**。変更がないため、前回からの解消は認定しない。

## 重要度上位5件

1. **高・継続｜Cloudflare公開説明の旧ブランド条件。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowのコメントはSONG & ARIAの商標調査後に独自ドメインを接続すると記述する一方、決定0009はSTRAURAへの表示変更と正式公開前の商標出願を規定。**再現**: 両ファイルを比較。**影響（推測）**: 公開判断の混乱。**Claude修正指示**: コメントのみ現行決定に合わせ、実行処理・環境変数・本番設定は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdのブランド新旧規則混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**: 現行名STRAURAと旧決定「正式名称はSONARIAのまま」が現行ルールに同居。**再現**: ブランディング節の該当箇条書きを比較。**影響（推測）**: 旧ブランド名がメール・画面・翻訳に再導入される。**Claude修正指示**: 旧決定を日付付き履歴に分離し、内部識別子・Appleカレンダー既定名は決定0009どおり維持。**改善前→後**「正式名称は SONARIA のまま」→「【2026-12-08の旧決定】当時はSONARIA。2026-12-09の決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開説明の矛盾と権利・品質検証不足。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md:11`、`frontend/src/data/scores/catalog.ts`。**確認済み**: workflowはpendingを本番ビルドに出さないと説明するが決定0004はpending公開方針。**未検証**: 現行カタログ/生成物の個別配信と権利・PDF/画像品質。**再現**: pending版を入力→生成カタログ→ビルド成果物→配信まで追跡。**影響（条件付き）**: 権利侵害・誤公開・利用者の混乱。**Claude修正指示**: 権利確認と配信実態を検証し、運営者の決定を勝手に変更せずコメントを実装に合わせる。**改善前→後**「pending の版は本番ビルドに出ない」→「公開条件は決定0004と実際のカタログ生成条件に従う。pending版の配信は生成物で確認する」。

4. **最優先・継続｜Cloudflare/Supabase/予約通知の本番動作未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: 配信設定、言語振分け、予約設計は存在。**未検証**: HTTP/noindex、管理画面認証、DB migration、メール、Stripe、Apple CalDAV、再送・二重処理。**再現**: ステージングで各言語入口、管理画面未認証アクセス、予約送信/再送/障害時の整合をE2E検証。**影響（条件付き）**: 誤公開、予約重複、通知漏れ、個人情報露出。**Claude修正指示**: まず読み取り専用でCIとデプロイ差分・E2E結果を提出。本番変更は承認待ち。**改善前→後（送信成否不明）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間と本人照合回数制限の説明不整合。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md:9`、`supabase/functions/lesson/index.ts:3,20,92,108,112,134`。**確認済み**: 前回監査で辞書9〜22時と設計10〜22時の差異を確認。本人照合の設計書は「失敗の回数制限は設けない」、Function冒頭も同様に説明するが、実装には429制限が存在する。**未検証**: 429のUI表示、本番設定値、実際の9:00予約可否。**再現**: 辞書と確定時間帯の比較、検証環境で本人照合の429を発生させUIを確認。**影響**: 誤案内、正規利用者の制限理由の誤認。**Claude修正指示**: 仕様とセキュリティ上の制限の衝突を明記し、制限を無断撤廃せず、時間表示と429専用案内を整合。**改善前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」（429時のみ）。

## 横断監査の範囲と制約

一般利用者・生徒・講師のスマホ/PC導線、視認性・アクセシビリティ、ボタン・フォーム・モーダル・エラー統一、管理画面操作数、料金・納期・円/USD・多言語、メール・通知・予約・Appleカレンダー・添付機能、例外処理・セキュリティ・テスト不足は継続監視する。実機・本番未検証項目は解消扱いにしない。本体コード・main・他ファイル・PRは変更・マージしない。

---

# 2026-12-09 06:23 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回05:17のmain `100969a6b11fa357857d3a455ec8b40aeb07e177` と現行mainの比較は **identical（ahead=0、behind=0、変更0ファイル）**。GitHubの監査用ブランチにある既存レポート499,230文字を取得し、未解決課題・履歴を継承した。今回は `CLAUDE.md`、決定0009/0004、Cloudflare/楽譜移行workflow、日本語辞書、レッスン設計、本人照合Edge Function、言語振分けFunctionを再取得。以下の「確認済み」はソース・文書の静的確認のみを指す。公開/プレビューの実HTTP、実機、ビルド/E2E、Supabase・Stripe・メール・Appleカレンダー本番動作は未検証。新たなコミットがないため解消判定も行わない。

## 重要度上位5件（対象・根拠・再現・影響・Claude修正指示）

1. **高・継続｜Cloudflareの独自ドメイン公開説明が旧ブランド。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowにSONG & ARIAの商標調査を公開条件とするコメントが残るが、決定0009は表示名STRAURA・独自ドメイン公開前の商標出願を規定。**再現**: 両ファイルの条件を比較。**影響（推測）**: 運用担当者が古い公開条件に従う。**Claude向け**: コメントだけ現行決定へ合わせ、実行条件・環境変数は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdに新旧ブランド規則が混在。** 対象 `CLAUDE.md` のブランディング節、決定0009。**確認済み**: 「名称はSTRAURA」と「正式名称はSONARIAのまま」が同じ現行規則に並ぶ。**再現**: ブランディング箇条書きを確認。**影響（推測）**: AI修正で旧名が復活し、表示・翻訳・通知が不統一になる。**Claude向け**: 旧規則を履歴として明記し、現行表示名をSTRAURAとする。リポジトリ・Cookie・Appleカレンダー名など内部識別子は維持。**改善前→後**「正式名称は SONARIA のまま」→「【旧決定・2026-12-08】当時はSONARIA。2026-12-09決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開方針とworkflowコメントが矛盾、権利・品質が未検証。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md:11`、`frontend/src/data/scores/catalog.ts`。**確認済み**: workflowは「pendingの版は本番ビルドに出ない」と記載、決定0004はpendingも公開する方針。**未検証**: カタログ・配信生成物の個別権利状態とPDF/画像品質。**再現**: pending版を入力からカタログ・静的出力まで追跡し、実ファイルを確認。**影響（条件付き）**: 権利問題、誤公開、品質低下。**Claude向け**: 権利と配信実装を検証し、決定を勝手に変更せず説明を整合させる。**改善前→後**「pending の版は本番ビルドに出ない」→「公開条件は決定0004とカタログの実装に従い、pending版の配信は生成物で確認する」。

4. **最優先・継続｜Cloudflare/Supabase・予約通知の本番連携未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: 配信設定・言語振分け・予約設計は存在。**未検証**: HTTP/robots/noindex、管理画面の未認証アクセス、DB migration/Edge Function適用、メール・Stripe・Apple CalDAV、二重送信防止。**再現**: ステージングで / と各言語、管理画面、予約の送信/再送/失敗をE2E検査。**影響（条件付き）**: 誤公開、予約重複、通知漏れ、個人情報露出。**Claude向け**: 読み取り専用で環境・CI・E2E結果を提出し、本番変更は承認待ち。**改善前→後（送信不明時）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間と本人照合の制限案内が不整合。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md:12`、`supabase/functions/lesson/index.ts:3,18,92,108,112,134`。**確認済み**: 辞書は9〜22時、確定設計は10〜22時。Function冒頭は「失敗の回数制限は設けない」とするが実装には既定10回/時と429が存在。**未検証**: 429の実UI表示と本番制限値。**再現**: 9:00/10:00境界の画面表示・予約検査、検証環境で429を発生させ表示を確認。**影響**: 誤案内、正規利用者の制限理由の誤認。**Claude向け**: 表示文と実装コメントの矛盾を解消し、セキュリティ制限自体は勝手に撤廃しない。**改善前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」（429時のみ）。

## 横断監査の継続範囲と限界

一般利用者・生徒・講師のスマホ/PC導線、文面・視認性・WCAG、ウィジェット・ボタン・フォーム・モーダル・エラー統一、管理画面の操作数・誤操作、料金・納期・円/USD・6言語、メール・通知・予約・Appleカレンダー・添付廃止、例外処理・セキュリティ・テスト不足を継続監視する。静的確認だけでは解消や安全性を認定しない。既存の全履歴と未解決課題は以下に保持。監査ブランチの本ファイル以外を変更せず、mainもPRも変更・マージしない。

---

# 2026-12-09 05:17 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回04:19監査のmain `100969a6b11fa357857d3a455ec8b40aeb07e177` と現行mainのGitHub compareは **identical / ahead=0 / behind=0 / 変更0ファイル**。前回からソースの変更はない。今回、`CLAUDE.md`、決定0009、Cloudflare/楽譜workflow、日本語辞書、レッスン予約設計、本人照合Edge Function、トップページ言語振分けFunction、および監査ブランチの既存レポート全文を再取得した。以下の「確認済み」は静的なファイル内容とGitHub差分を意味する。公開・プレビュー画面のHTTP実測、スマホ/PC操作、ビルド、E2E、Supabase/決済/メール/Appleカレンダー本番連携は未検証。変更がないため前回からの解消も立証できない。

## 重要度上位5件（新規/継続/解消）

1. **高・継続｜Cloudflareの独自ドメイン公開説明が旧ブランド。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowコメントはSONG & ARIA商標調査を条件とするが、決定0009ではサイト表示名STRAURA、独自ドメイン正式公開前の商標出願を規定。**再現**: 2ファイルの公開条件を比較。**影響**: 運用担当者が旧条件で公開を判断する可能性（誤公開の実例は未確認）。**Claude向け**: コメントのみ現行決定に合わせ、デプロイ条件やドメイン設定は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdにブランド新旧ルールが混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**: 現行名STRAURAと、2026-12-08の「正式名称はSONARIAのまま」が同じ現行規則の箇条書きに残る。**再現**: ブランディング節を読み比べる。**影響**: AIによる旧ブランドの再挿入、表示・メール・翻訳の不統一。**Claude向け**: 旧決定を日付付き履歴に分離し、内部識別子やAppleカレンダー名は0009に従い維持。**改善前→後**「正式名称は SONARIA のまま」→「【旧決定・2026-12-08】当時はSONARIA。2026-12-09の決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開説明の矛盾、権利・品質の検証不足。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み**: workflowコメントには「rights.status が pending の版は本番ビルドに出ない」と残る一方、過去監査の決定0004とカタログ方針はpending公開を許容。**未検証**: 現行生成物の個別版、PDF・パート・プレビュー画像の品質と各法域の権利。**再現**: pending版を入力→カタログ→ビルド出力→配信まで追跡し版ごとに権利根拠を照合。**影響（条件付き）**: 誤公開・権利申立て・不適切なダウンロード。**Claude向け**: 説明と実装の整合を検証し、公開ステータスを無断変更せずコメントを実態に合わせる。**改善前→後**「pending の版は本番ビルドに出ない」→「公開対象は決定0004と実際のカタログ生成条件に従う。pending版の配信は生成物で確認する」。

4. **最優先・継続｜Cloudflare/Supabase・予約通知の実運用検証不足。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: 配信・振分け・予約設計のコードと設定は存在。**未検証**: 本番302、noindex、未認証管理画面、DB migration/Edge Function適用、メール・Apple CalDAV・Stripeの結果。**再現**: ステージングで言語入口、管理画面認証、予約の二重送信、通知・カレンダー整合、障害時の再試行を確認。**影響（条件付き）**: 誤公開・予約重複・通知漏れ・個人情報露出。**Claude向け**: まず読み取り専用でデプロイ差分とE2E結果を報告し、承認なく本番変更しない。**改善前→後（送信成否不明）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間案内の誤差と429専用案内。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md:12`、`supabase/functions/lesson/index.ts:18,92,108,112,134`。**確認済み**: 日本語辞書は「9時〜22時」、確定設計は「10:00〜22:00」。Edge Functionは既定10回/時の制限と429 rate_limitedを実装。**未検証**: UIが429を認証失敗と区別して表示するか、本番設定値。**再現**: 9:00/10:00境界の表示・予約テストと、検証環境で429レスポンスを発生させたUI確認。**影響**: 利用者の誤認、本人照合失敗と制限の混同。**Claude向け**: 表示文面と429専用案内を修正し、レート制限自体は維持。**改善前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## その他の監査対象・制約

一般利用者・生徒・講師のスマホ/PC導線、視認性・WCAG、ウィジェット・ボタン・フォーム・モーダル・エラー表示の統一、管理画面操作数と誤操作、料金・納期・円/USD・6言語、メール・通知・予約・Apple Calendar・添付廃止、例外処理・セキュリティ・テスト不足は未解決監査項目として継続。今回の静的再確認だけで「問題なし」や「解消」と判定しない。既存レポートの全履歴と未解決課題を以下に保持。監査ブランチのこのファイルのみ更新し、main・本体コード・他ファイル・PRは変更しない。

---

# 2026-12-09 04:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 最新mainの直近コミットは `100969a6b11fa357857d3a455ec8b40aeb07e177`。前回03:21の監査に記録された基準 `3266095c` との比較は今回も ahead=7。前回監査時のmainの完全SHAが記録されていないため、前回からの純増コミット数は断定しない。比較対象の主要テキスト差分はブランド変更決定0009と関連表記変更が中心。今回 `CLAUDE.md`、決定0009、`frontend/src/data/dictionaries/ja.ts`、Cloudflare・楽譜workflow、言語振分けFunctions、監査前版全文を再取得した。**確認済み**はGitHubのファイル内容のみ。実サイトHTTP、実機、ビルド、E2E、Supabase/決済/通知/Apple Calendar本番動作は未検証。

## 重要度上位5件

1. **高・継続｜Cloudflare公開説明の旧ブランド。** 対象 `.github/workflows/cloudflare-pages.yml:2` と `docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: workflowに「独自ドメインは SONG & ARIA の商標調査の後に付ける」が残り、決定0009では表示名STRAURA、独自ドメインでの正式公開前の商標出願を規定。**再現**: 2ファイルを開き公開条件を比較。**影響**: 公開判断を誤る可能性。**Claude指示**: 実行条件を触らずコメントだけ現行決定へ合わせる。**文面前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願と運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdの現行・旧ブランド規則の混在。** 対象 `CLAUDE.md` ブランディング節、決定0009。**確認済み**: STRAURAが現行表示名と記される一方、旧決定「正式名称はSONARIAのまま」が同じ箇条書きに残存。**再現**: ブランディング節の両記述を比較。**影響**: AIによる旧名称の再導入、翻訳・メール不統一。**Claude指示**: 旧決定を履歴と明記し、内部識別子・Appleカレンダー名は決定0009どおり維持。**文面前→後**「正式名称は SONARIA のまま」→「【2026-12-08の旧決定】当時はSONARIA。2026-12-09の決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pending公開方針の説明矛盾・権利と品質。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み**: workflowの「pendingの版は本番ビルドに出ない」というコメントが過去監査の決定・カタログ方針と矛盾。**未検証**: 個別版の権利・PDF品質と配信。**再現**: pending版の入力→カタログ→生成物→配信を突合。**影響（条件付き）**: 権利申立て・誤公開。**Claude指示**: 実装を検証して説明のみ修正、権利状態・公開条件は無断変更しない。**前→後**「pending の版は本番ビルドに出ない」→「公開対象は決定0004とカタログの抽出条件に従う。pendingの配信状態は生成物で検証する」。

4. **最優先・継続｜Cloudflare/Supabase・予約/通知の本番動作未確認。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: Pagesはプレビュー環境変数を使い、FunctionsはCookie→ブラウザ言語→英語で302振分け。**未検証**: HTTP/noindex、未認証管理画面、DB/Functions適用、メール/Apple CalDAV/決済。**再現**: ステージングで/、/ja/、/en/、404、管理画面、予約再送を検証。**影響（条件付き）**: 誤公開・重複予約・通知漏れ。**Claude指示**: 読み取り専用の検証結果を先に提出し、デプロイは行わない。**前→後（送信結果不明時）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間と本人照合429案内。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts`。**確認済み（過去監査）**: 案内9〜22時と確定仕様10〜22時が不一致、Functionに429応答。**未検証**: 今回のUI表示と本番制限値。**再現**: 9:00/10:00境界と429をテスト環境で検証。**影響**: 誤案内・本人照合エラーの誤認。**Claude指示**: 案内と429専用エラー文を修正しレート制限は維持。**前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## その他の監査範囲と制約

一般利用者・生徒・講師のスマホ/PC導線、WCAG、ボタン・ウィジェット・フォーム・モーダル・エラーの統一、管理画面操作数、料金・納期・円/USD・多言語、メール・通知・予約・Apple Calendar・添付廃止、セキュリティ・例外処理・テスト不足は継続対象。今回の静的確認だけで解消・安全性は認定しない。以下に従前の未解決課題と監査履歴を全文保存する。監査ブランチの本ファイル以外は変更しない。

---

# 2026-12-09 03:21 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回02:21の監査が示した比較基準 `3266095c` から現在のmainまでのGitHub比較は引き続き ahead=7。比較上限300ファイルのため全変更ファイルの網羅は保証できない。前回からの純増コミットは比較基準だけでは厳密には断定できない。現行 `CLAUDE.md`、決定0009、ブランド定義、日本語辞書、Cloudflare・楽譜workflow、前回監査全文を再取得。主要な既存問題は再現可能なまま。**確認済み**はリポジトリの文書・ソースに限り、公開画面の実HTTP、スマホ/PC実機、ビルド/E2E、Supabase・Stripe・メール・Apple Calendar本番連携は未検証。

## 重要度上位5件（未解決を継承）

1. **高・継続｜Cloudflareのドメイン公開説明が旧ブランド。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md:13`。**確認済み**: workflowはSONG & ARIAの商標調査後、決定0009はSTRAURAを正式表示名とし独自ドメイン公開前に出願。**再現**: 2行を比較。**影響**: 公開判断の誤誘導。**Claude向け**: コメントだけ現行決定に合わせ、デプロイ条件は変更しない。**改善前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインでの正式公開は STRAURA の商標出願および運営者の承認後に行う」。

2. **高・継続｜CLAUDE.mdのブランド決定が新旧混在。** 対象 `CLAUDE.md` のブランディング節、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: 同節に「名称はSTRAURA」と2026-12-08旧決定「正式名称はSONARIAのまま」が並存。**再現**: 同節の箇条書きを確認。**影響**: AI作業で旧表記が復活する可能性。**Claude向け**: 旧決定は履歴と明示し、現行表示名をSTRAURAに統一。内部識別子とAppleカレンダー名は決定0009どおり維持。**改善前→後**「正式名称は SONARIA のまま」→「【旧決定・2026-12-08】当時の表示名はSONARIA。2026-12-09の決定0009以降、サイト表示名はSTRAURA」。

3. **最優先・継続｜楽譜pendingの公開説明と権利・品質確認。** 対象 `.github/workflows/score-migrate.yml:2`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`。**確認済み**: workflowコメントは「rights.status が pending の版は本番ビルドに出ない」と記述。過去監査で決定0004とカタログの公開方針との不一致を確認。**未検証**: 現行の生成・配信実動作と各版の権利・品質。**再現**: pendingの入力→生成カタログ→配信出力を照合し版ごとに権利・スキャンを確認。**影響（条件付き）**: 誤った公開判断・権利リスク。**Claude向け**: 生成処理を検証してコメントを実態に合わせる。公開可否は無断変更しない。**改善前→後**「pending の版は本番ビルドに出ない」→「公開対象はカタログ生成条件と決定0004に従う。pendingの扱いは生成物で検証する」。

4. **最優先・継続｜Cloudflare/Supabase・予約/通知の本番動作未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: Cloudflare Pagesの設定と関連文書が存在。**未検証**: 本番HTTP・言語振分け・noindex・認証境界・DB migration・Edge Functions・メール・Apple CalDAV。**再現**: ステージングで未認証管理画面、各言語の入口、予約送信/再送、通知とカレンダーの整合を確認。**影響（条件付き）**: 管理画面露出・予約重複・通知漏れ。**Claude向け**: 読み取り専用でデプロイ差分とE2E結果を記録し、変更は承認後。**改善前→後（送信状態不明時）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン案内9時/10時と本人照合429。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts`。**確認済み（過去監査）**: 辞書の9〜22時と確定仕様10〜22時が不一致。429応答の存在。**未検証**: 現行UIの429表示と本番閾値。**再現**: 辞書のレッスン説明を検索し、テスト環境で9時境界と429を確認。**影響**: 誤案内・本人照合失敗との誤認。**Claude向け**: 案内のみ10〜22時に修正し、429専用文面を設ける。制限自体は緩めない。**改善前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査範囲・限界

一般利用者・生徒・講師のスマホ/PC導線、視認性、WCAG、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理画面の操作数・誤操作、料金・納期・円/USD・多言語、メール・通知・予約・Apple Calendar・添付廃止、例外処理・セキュリティ・テスト不足は引き続き監査対象。今回の静的差分確認では解消を立証できない。過去の未解決課題と監査履歴は以下に全文継承。main・本体コード・他ファイル・PRマージは変更しない。

---

# 2026-12-09 02:21 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題2件（文書・表示整合性）。** 前回01:22の監査後に、最新mainで2026-12-09の正式表示名変更（決定0009）を確認。比較基準 `3266095c` からの累積は7コミット（前回監査後の純増ではない）、比較結果は300ファイルで打ち切られる可能性があるため変更総数として扱わない。 `CLAUDE.md`、`docs/decisions/0009-rename-straura-20261209.md`、`frontend/src/data/brand.ts`、日本語辞書、Web manifest、Cloudflare workflow、レッスン設計を再取得。**確認済みはリポジトリ内の記述・コードのみ。** 公開/プレビュー画面の実HTTP、スマホ/PC実機、ビルド、E2E、Supabase本番、Stripe、Resend、CalDAVは未検証。

## 重要度上位5件

1. **高・新規｜正式改名後もCloudflareの公開手順に旧ブランドが残存。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0009-rename-straura-20261209.md`、`CLAUDE.md`。**確認済み**: 0009は画面表示名をSTRAURAへ変更し、正式独自ドメイン公開前の商標出願を要求。一方workflow冒頭は「SONG & ARIA の商標調査の後に付ける」のまま。前回は「将来の候補と旧方針の不一致」だったが、今回は正式改名決定との不一致として継続・深刻化。**再現**: 上記文書とworkflowの冒頭を比較。**影響**: ドメイン公開の誤判断。**Claude向け**: コメントだけを0009に整合させ、公開設定・ドメイン・実行ロジックは触らない。**文面前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインは STRAURA の商標出願と運営者の公開承認後に接続する」。誤公開は未確認。

2. **高・新規｜CLAUDE.md内で正式ブランドの新旧決定が同居。** 対象 `CLAUDE.md` ブランディング節、`docs/decisions/0009-rename-straura-20261209.md`。**確認済み**: CLAUDE.mdは冒頭で「名称はSTRAURA、2026-12-09運営者指示」とする一方、同節の2026-12-08箇条書きには「正式名称はSONARIAのまま」「改名は出願と承認の後」と残る。日付付き履歴として解釈可能だが、現行ルールの箇条書きに混在するためAI作業者が誤読するおそれ。**再現**: ブランディング節の両行を読む。**影響**: 新規ページ・メール・翻訳のブランド表記が再び混在。**Claude向け**: 過去の決定を履歴として保持しつつ、現在の表示名と独自ドメイン公開条件を独立した「現行決定」に整理。**文面前→後**「正式名称は SONARIA のまま」→「2026-12-08時点の旧決定。2026-12-09決定0009によりサイト表示名は STRAURA。独自ドメイン正式公開は商標出願前には行わない」。他の表示文面の一括置換はしない。

3. **最優先・継続｜楽譜公開方針のコメント不一致と権利・品質確認。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`、`.github/workflows/score-migrate.yml`、`docs/score-acquisition/excluded-20261208.md`。**確認済み（前回まで）**: pending公開方針とworkflowのpending非公開コメントの矛盾。**未確認**: 個々の版の権利・PDF/パート・画像品質・本番配信。**再現**: pending版のカタログ、出力、配信を突合し版ごとの権利資料と譜面を照合。**影響（条件付き）**: 権利申立て、誤ダウンロード。**Claude向け**: 検証記録を作り、動作確認後に説明コメントのみ修正。権利・公開ステータスは無断変更しない。**前→後**「pending の版は本番ビルドに出ない」→「公開対象はカタログの実際の抽出条件に従う。権利確認中の版の扱いは決定0004を参照」。

4. **最優先・継続｜CloudflareプレビューとSupabase本番連携の未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`.github/workflows/supabase-deploy.yml`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: Pagesはプレビュー環境変数を設定しmain/PRでデプロイ定義、レッスン設計はApple CalDAV・Resend認証・管理者2FAを要設定と記載。**未確認**: HTTP/302/noindex、管理画面権限、migration/Functions適用、通知・予約・カレンダー・決済の本番動作。**再現**: Actionsとデプロイ履歴、未認証画面、言語切替、予約送信のテスト環境検証。**影響（条件付き）**: 情報露出、予約・通知の不整合。**Claude向け**: 読み取り専用で環境差を列挙、修正・デプロイは承認待ち。**前→後（送信結果不明時）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン案内の9時と確定仕様10時の矛盾、429の案内不足。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts`。**確認済み**: 現行日本語辞書に「時間：9時〜22時の間で、1回1時間が基本です」が残り、設計書は10:00〜22:00と確定。429応答は過去監査で確認したが今回のUI動作は未確認。**再現**: 辞書と設計書を照合し、テスト環境で9:00境界と429を確認。**影響**: 利用者の誤予約、認証エラーの誤解。**Claude向け**: 案内を10〜22時に修正し、429は認証不一致と区別する。総当たり防御は維持。**前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査と限界

一般利用者・生徒・講師のスマホ/PC導線、文面、コントラスト・アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示の一貫性、管理画面の操作数・誤操作、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー・添付廃止、例外処理・セキュリティ・テストは継続監査対象。今回の変更は改名関連を中心に静的確認したもので、実機網羅監査ではない。旧履歴と未解決事項は以下に全文保持。

---

# 2026-12-09 01:22 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題1件（文書整合性）。** 前回00:18に確認したmain `3266095c1c9e33f479eb13b4df6a2df6f0678599` から **5コミット・6ファイル変更**（GitHub compare ahead=5）。変更ファイル: `CLAUDE.md`, `docs/brand/BRAND_MIGRATION_PLAN.md`, `docs/decisions/0004-launch-decisions-20261128.md`, `docs/decisions/0008-cloudflare-hosting-20261208.md`, `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`, `frontend/src/data/brand.ts`。主要変更はSTRAURA・ドメインの方針明文化であり、ブランド設定値は引き続きSONARIA。関連するCloudflare workflow、トップ言語振分け、楽譜workflow、レッスン仕様も再取得。公開サイトの実機操作・HTTP応答・ビルド/E2E・本番Supabase等は未検証。**「確認済み」はソース・設定の確認であり、本番動作の保証ではない。**

## 重要度上位5件

1. **高・新規｜Cloudflare workflowのコメントに旧ブランド方針が残存。** 対象 `.github/workflows/cloudflare-pages.yml:2`、`docs/decisions/0008-cloudflare-hosting-20261208.md`、`CLAUDE.md`、`frontend/src/data/brand.ts`。**確認済み**: workflow冒頭は「独自ドメインは SONG & ARIA の商標調査の後に付ける」と記述。一方0008/CLAUDE.mdはSONG & ARIAを見送り、STRAURAを第一候補とし、出願と運営者承認まで正式名称SONARIAのままと規定。**再現**: 上記3ファイルを開き名称・公開条件を照合。**影響**: デプロイ担当者が誤った商標調査・公開条件で作業するおそれ。**Claude向け**: 0008の決定に合わせてworkflowのコメントのみ修正する案を提示。workflowの実行条件、ドメイン、brand.ts、公開状態は変更しない。**文面前→後**「独自ドメインは SONG & ARIA の商標調査の後に付ける」→「独自ドメインは STRAURA の商標確認・出願および運営者の公開承認後に接続する」。実際の誤公開は未確認。

2. **高・継続｜Cloudflare Pagesの公開・言語振分けとプレビュー権限は未検証。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`docs/decisions/0008-cloudflare-hosting-20261208.md`。**確認済み**: workflowはmainへのfrontend等の更新とPR時にビルド・デプロイし、`NEXT_PUBLIC_PREVIEW=1`、`SONARIA_ADMIN_PREVIEW=1`を指定。FunctionsはCookie→Accept-Language→英語の順で302。**推測/未確認**: 実際のデプロイ成否、静的ファイルとFunctionsの互換、管理UIの未認証露出、noindex、404。**再現**: Actionsログと公開URLの/、/ja/、/en/、各言語、404、未認証管理画面を読み取り専用で検査。**影響（条件付き）**: 表示不能、誤言語、プレビューUI露出、インデックス事故。**Claude向け**: ビルド・HTTP・ヘッダー・権限テストを追加し、事実確認後のみ最小修正案を提出。**前→後（エラー時の提案）**「ページを表示できません」→「ページを読み込めませんでした。再読み込みしても解決しない場合はお問い合わせください」。

3. **最優先・継続｜楽譜の公開ルールと権利・品質の検証。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`、`.github/workflows/score-migrate.yml:2`、`docs/score-acquisition/excluded-20261208.md`、`frontend/src/data/scores/catalog.json`。**確認済み**: 決定文書はpending公開、workflowコメントはpending非公開と記載（説明上の矛盾）。**未確認**: 版ごとの再配布権利、PDF・パート一致、プレビュー品質と本番配信状態。**再現**: pending版をカタログ・ビルド成果物・表示と突合し、版元/IMSLP番号/全パート/スキャン品質を点検。**影響（条件付き）**: 誤公開、権利申立て、利用者の誤ダウンロード。**Claude向け**: まず検査記録を作り、公開制御の正本を照合してコメント修正案を提示。権利ステータス・本番公開は変更しない。**前→後**「pending の版は本番ビルドに出ない」→「approved/pendingのうち配信対象の版を表示し、rejectedを除外する」（実装検証後）。

4. **最優先・継続｜Supabase本番migration・Functions・通知/予約連携の適用状態不明。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**: 設計書はApple CalDAV、Resendドメイン認証、管理者2FAを未完了・要設定として記載。**未確認**: 本番適用、Stripe、通知、CalDAV、実際の予約動作。**再現**: デプロイログ・schemaバージョン・Functionsの配置状況を読み取り専用で比較。**影響（条件付き）**: 予約確定やメール・カレンダーの不整合。**Claude向け**: 適用済/未適用/不明を根拠付きで分類し、デプロイせず検証手順を作成。**前→後（保存結果不明）**「予約を受け付けました」→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間表示と本人照合429の文面・仕様不一致。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts`。**確認済み（過去監査）**: 案内9〜22時と確定仕様10〜22時の矛盾、Functionの429応答。**未確認**: 今回は辞書・Functionを再取得していないため現在の文面、実際の429表示・閾値は再検証できていない。**再現**: テスト環境で9:00/10:00/21:00/22:00の境界と429応答を確認。**影響**: 利用者の予約誤認・本人照合の誤案内。**Claude向け**: 確定仕様に合わせた案内・境界テスト・429専用文面を整備し、総当たり対策は維持。**前→後**「時間：9時〜22時」→「予約可能時間：10時〜22時（1回60分）」／「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査・制約

一般利用者・生徒・講師のスマホ/PC導線、視認性・アクセシビリティ、UI部品の統一、管理画面操作数と誤操作、料金・納期・通貨・多言語・メール・通知・Appleカレンダー・添付廃止・例外処理・セキュリティ・テストを継続対象とする。今回の5コミットの差分に実装ロジック変更はなく、これらの実機検証や全コード網羅監査を行ったわけではない。以下に過去の未解決事項・履歴を全文継承する。

---

# 2026-12-09 00:18 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認した変更範囲）。** 前回23:20のmain `3266095c1c9e33f479eb13b4df6a2df6f0678599` から **5コミット、6ファイル変更**。変更対象は `CLAUDE.md`、`docs/brand/BRAND_MIGRATION_PLAN.md`、`docs/decisions/0004-launch-decisions-20261128.md`、`docs/decisions/0008-cloudflare-hosting-20261208.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、`frontend/src/data/brand.ts`。主にSTRAURA候補・Cloudflare移行・ドメイン方針の文書とコメントの更新で、今回の差分には機能ロジックの変更は見られない。ブランド設定値は引き続きSONARIA。Cloudflare Pagesの確認URL `https://sonaria-website.pages.dev/` は外部取得を試みたが取得できず、HTTPの実挙動・公開状態は未確認。スマホ/PC実機、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。

## 重要度上位5件

1. **高・継続｜Cloudflare Pages公開・言語振分けの動作未確認。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`docs/decisions/0008-cloudflare-hosting-20261208.md`。**確認済み**：workflowはmain/PRでデプロイを定義し、確認用ビルドに `NEXT_PUBLIC_PREVIEW=1`、`SONARIA_ADMIN_PREVIEW=1` を指定。ルートはCookie→Accept-Language→英語で302。0008にCloudflare・straura.jp取得済み・独自ドメイン接続保留を記載。**未確認**：デプロイの成功、実際の302、プレビュー管理画面の権限、noindex、フォーム。**再現**：Actionsログを確認し、/・/ja/・/en/・各言語・404をHTTPヘッダー、Cookie、モバイル/PCで確認。管理画面を未認証で検証（データ変更禁止）。**影響（条件付き）**：閲覧不能・誤言語・管理UI露出・検索インデックス誤設定。**Claude向け**：Actionsと配信URLの読み取り検査、Functionsの結合テスト、権限・noindexのテストを追加し、問題確認後のみ最小修正案を提示。**文面前→後（障害時の提案）**「ページを表示できません」→「ページを読み込めませんでした。再読み込みしても解決しない場合はお問い合わせください」。不具合の発生自体は未確認。

2. **最優先・継続｜楽譜公開方針とworkflowコメントの矛盾。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`、`.github/workflows/score-migrate.yml:2`。**確認済み**：0004とcatalog.tsはpending公開、workflowコメントはpendingを本番に出さないと記載。今回0004の変更はドメイン方針で、矛盾は継続。**推測**：workflowのコメント誤記。**再現**：pending版のcatalog・ビルド成果物・サイト表示を照合。**影響**：保守時の誤判断、権利確認未了版の公開に関する混乱。**Claude向け**：挙動を検証してコメントのみ修正案を作る。公開・権利ステータスは変更しない。**前→後**「pending の版は本番ビルドに出ない」→「approved/pending のうち配信ファイルのある版を表示対象とし、rejected は除外する」。

3. **最優先・継続｜楽譜の権利・PDF/プレビュー品質。** 対象 `docs/score-acquisition/excluded-20261208.md`、`frontend/src/data/scores/catalog.json`、`frontend/public/scores/`、`frontend/public/og/works/`。**確認済み**：前回までの除外記録と追加画像が存在。今回差分に楽譜データ変更なし。**未確認**：版ごとの再配布適格性、全パート一致、画像可読性。**再現**：IMSLP番号、版元・出版年、総譜・パート、PDFページとプレビューを版単位で突合。**影響（条件付き）**：権利申立て・誤ダウンロード。**Claude向け**：根拠付きの検査表を作り、承認なく公開状態を変更しない。**前→後（総譜がない場合）**「総譜・パート譜あり」→「パート譜あり／総譜は未収録」。

4. **最優先・継続｜Supabase本番migration・Functions反映未確認。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：手動デプロイ定義と既定RATE_LIMIT_PER_HOUR=10は前回までに確認。今回差分に関連コード変更なし。**未確認**：本番のschema・Functions・Stripe・通知・CalDAVの反映。**再現**：Actionsログと本番バージョンを読み取り専用で照合。**影響（条件付き）**：予約・決済・通知の不整合。**Claude向け**：適用済／未適用／不明を根拠付きで整理。デプロイしない。**前→後**「予約を受け付けました」（保存結果不明時）→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

5. **高・継続｜レッスン時間案内と本人照合429。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts`。**確認済み（前回監査）**：案内9〜22時と確定仕様10〜22時の不一致、Functionの429応答。**未確認**：画面の予約可能境界、429時のユーザー向け文面と本番制限。**再現**：隔離環境で9:00/10:00/21:00/22:00と429を6言語で確認（本番に負荷をかけない）。**影響**：誤った予約期待、本人照合の誤案内。**Claude向け**：正本に合わせた時間表示と境界テスト、429の専用エラー表示を整備。総当たり対策は維持。**前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」／429時「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査対象
一般利用者・生徒・講師のスマホ/PC導線、視認性・アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理画面操作数・誤操作、料金・納期・通貨・多言語、通知・メール・予約・Appleカレンダー・添付廃止、例外処理・セキュリティ・自動テストを引き続き検証する。今回の差分はブランド・ホスティング決定の文書が中心で、これらの全機能を実測したわけではない。過去の未解決課題と監査履歴は以下に全文保持。

---

# 2026-12-08 23:20 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の要検証課題1件（Cloudflare Pages移行）**。最新main `3266095c1c9e33f479eb13b4df6a2df6f0678599`。前回監査の比較基点がレポートに明示されていないため、21:19の既知コミット `f9302266` からの比較では6コミット進行（Cloudflare Pages workflow、ルート言語振分け、0008決定、楽譜画像追加等）。この6コミットすべてが前回22:19以降の変更とは断定しない。CLAUDE.md、0004/0008決定、catalog.ts、score-migrate、Supabase workflow/Function、日本語辞書、レッスン仕様、PDF除外記録を再取得。公開サイトのHTTP応答・操作、実機、ビルド、E2E、Cloudflare/Supabase本番の実行履歴は未検証。

## 上位5件（確認済みと推測を区別）

1. **高・新規（要検証）｜Cloudflare Pages移行後の公開導線・言語振分け・配信動作。** 対象 `.github/workflows/cloudflare-pages.yml`、`frontend/functions/index.js`、`docs/decisions/0008-cloudflare-hosting-20261208.md`、`frontend/scripts/cloudflare.mjs`。**確認済み**：main pushとPRでwranglerによるデプロイを定義、ビルド時 `NEXT_PUBLIC_PREVIEW=1` と `SONARIA_ADMIN_PREVIEW=1` を設定、`/` のCookie/Accept-Language振分けを追加。**未検証**：デプロイ成功、Functionsのバンドル・import解決、公開URLでの言語遷移、プレビュー管理UIの公開範囲、noindex/headers、フォーム接続。**再現**：Actionsの実行履歴とビルドログを読み取り、確認用URLの /、/ja/、/en/、任意の6言語、404、フォームをスマホ/PCで開き、Cookie変更とAccept-Languageを切り替え、HTTPヘッダーとHTMLを検査。**影響（条件付き）**：公開サイトの表示失敗、誤言語、検索流入・管理画面露出のリスク。**Claude指示**：デプロイ・Functionsの結合テストとヘッダー/権限検査を実施し、失敗時のみ最小修正案を提示。Secretsや公開状態を変更しない。**文面 前→後（表示できない場合の案）**「ページを表示できません」→「ページを読み込めませんでした。時間をおいて再読み込みしてください。続く場合はお問い合わせください」。**注意**：不具合の発生は未確認。

2. **最優先・継続｜権利pending公開方針とworkflowコメント矛盾。** 対象 `CLAUDE.md`、`docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`、`.github/workflows/score-migrate.yml:2`。**確認済み**：決定とカタログ実装はapproved/pendingを表示、workflowコメントはpending非公開と記述。**推測**：コメント誤記が有力。**再現**：同じpending版のcatalogとビルド出力を照合。**影響**：保守担当の誤判断。**Claude指示**：公開制御の実態を検証後、コメントの訂正案だけ作成。権利状態を無断変更しない。**前→後**「pendingの版は本番ビルドに出ない」→「approved/pendingのうち配信対象の版を公開し、rejectedは除外する」。

3. **最優先・継続｜楽譜の権利・PDF・画像品質確認。** 対象 `docs/score-acquisition/excluded-20261208.md`、`frontend/src/data/scores/catalog.json`、`frontend/public/scores/`、`frontend/public/og/works/`。**確認済み**：除外記録に総譜欠落・品質理由の記載、画像多数追加。**未確認**：版ごとの権利、全パートの一致、プレビュー判読性。**再現**：IMSLP番号・出版/編曲情報・パート構成・PDF/画像を版単位で照合。**影響（条件付き）**：権利申立て、誤DL・演奏準備の混乱。**Claude指示**：検証証拠を表にし、公開設定は承認なしに変更しない。**前→後（総譜欠落時）**「総譜・パート譜あり」→「パート譜あり／総譜は未収録」。

4. **最優先・継続｜Supabase本番migration/Functions適用未確認。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：workflow_dispatchによる手動デプロイ定義、RATE_LIMIT_PER_HOUR=10の設定。**未確認**：本番適用履歴、メール、Stripe、Apple Calendar同期。**再現**：Actionsログ・本番schema/function versionを読み取り専用で照合。**影響（条件付き）**：予約・決済・通知の不整合。**Claude指示**：適用済/未適用/不明の一覧化、無断デプロイ禁止。**前→後**「予約を受け付けました」（保存不明時）→「送信状況を確認できませんでした。予約状況をご確認のうえ、再送してください」。

5. **高・継続｜レッスン案内時間と本人照合429表示。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`supabase/functions/lesson/index.ts:18,92,108,112,134`。**確認済み**：辞書は9〜22時、従前の確定仕様は10〜22時、Functionは既定10回/時と429応答。**未確認**：実際の予約境界、UIの429表示、正規利用者への影響。**再現**：隔離環境で9:00/10:00/22:00、429、各言語を検証（本番負荷試験禁止）。**影響**：誤予約期待、誤った本人確認エラー。**Claude指示**：確定仕様の正本を再照合し、境界・辞書・429の表示を整合、総当たり防御を維持。**前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」／429時「氏名または電話番号が正しくありません」→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査・未検証
一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ボタン/フォーム/モーダル/エラー表示、管理画面の操作数と誤操作、料金・納期・通貨・6言語、通知・メール・予約・Appleカレンダー・添付廃止、例外処理・セキュリティ・自動テストは継続。新Cloudflare配信の実測が最優先。過去の未解決課題と履歴は以下に全文保持。

---

# 2026-12-08 22:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回21:19のmain `f9302266` から **3コミット、183ファイル** の差分を確認。主な変更は楽譜プレビュー/OGP画像の追加、PDF除外記録25行追加、score-migrate workflowコメント変更。最新mainのCLAUDE.md・決定0004・catalog.ts・日本語辞書・レッスン設計・本人照合Function・Supabaseデプロイ定義を再取得。公開/プレビュー画面の実操作、画像目視、ビルド・E2E、本番連携は未実施。画像の表示品質は未確認であり「問題なし」と断定しない。

## 上位5件（確認済みと未検証を区別）

1. **最優先・継続｜権利pending公開方針とworkflowコメント矛盾。** 対象 `CLAUDE.md:123`、`docs/decisions/0004-launch-decisions-20261128.md:11`、`frontend/src/data/scores/catalog.ts:69-91`、`.github/workflows/score-migrate.yml:2`。**確認済み**：決定・実装はapproved/pending公開、workflowコメントはpending非公開。今回workflow変更は3行目の起動説明であり、2行目の矛盾は残る。**推測**：コメント誤記が有力。**再現**：同一pending版の生成カタログと隔離ビルド表示を追跡。**影響**：運用者の誤解、誤修正。**Claude指示**：動作検証後コメントの修正案のみ提示、権利状態・公開状態を無断変更しない。**前→後（コメント）**「pendingの版は本番ビルドに出ない」→「approved/pendingのうち配信ファイルがある版を対象とし、rejectedは除外」。権利上の安全性を意味しない。

2. **最優先・継続｜楽譜の権利・PDF/画像品質。** 対象 `docs/score-acquisition/excluded-20261208.md`、`docs/score-acquisition/rights-triage.md`、`frontend/src/data/scores/catalog.json`、追加された`frontend/public/scores/`・`frontend/public/og/works/`画像。**確認済み**：除外記録25行と画像多数が追加された。過去の一次仕分け333版は承認ではない。**未確認**：版ごとの利用権、画像の判読性・パート欠落、実配信。**再現**：IMSLP番号、出版年・編者、全パート、総譜、画像/PDFの一致を作品別に検証。**影響**：権利申立て、誤った画像や読めない楽譜。**Claude指示**：版単位の証拠・画像品質チェック表を作成、公開変更は承認待ち。**前→後**「総譜・パート譜あり」→（総譜欠落時のみ）「パート譜あり／総譜は準備中」。

3. **最優先・継続｜Supabase本番反映未確認。** 対象 `.github/workflows/supabase-deploy.yml:10-13,54,77-89`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：手動workflow_dispatch・confirm=deploy、本番SecretsにRATE_LIMIT_PER_HOUR=10を設定するコード。**未確認**：本番migration、Functions、Stripe、メール、Apple CalDAV。**再現**：Actions実行履歴・本番バージョンを読み取り専用照合。**影響（条件付き）**：受付・通知・同期障害。**Claude指示**：適用済/未適用/不明の根拠表、デプロイ禁止。**前→後**「予約を受け付けました」（保存不明時）→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

4. **高・継続｜レッスン時間の案内矛盾。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：案内9〜22時、確定仕様10〜22時。**未確認**：フォーム/API境界。**再現**：9:00・9:30・10:00・21:00・22:00を6言語・APIで検証。**影響**：予約誤認・離脱。**Claude指示**：確定仕様を正本として辞書・境界テストを統一。**前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

5. **高・継続｜本人照合制限と仕様・429表示。** 対象 `supabase/functions/lesson/index.ts:18,92,108,112,134`、`.github/workflows/supabase-deploy.yml:89`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：RATE_LIMIT_PER_HOUR既定10、429応答。**未確認**：別の氏名別制限閾値、本番設定、正規利用者のロックアウト。**再現**：隔離環境で制限と429のUI表示を確認（本番負荷試験禁止）。**影響（条件付き）**：利用妨害・誤案内。**Claude指示**：総当たり対策を維持しつつ本人救済・表示・設計書を整合。**前→後**「氏名または電話番号が正しくありません」（429時）→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査・未検証
スマホ/PCの一般利用者・生徒・講師導線、視認性・アクセシビリティ、ボタン/フォーム/モーダル/エラー表示、管理画面の操作数・誤操作、料金・納期・通貨・6言語・通知・メール・予約・Appleカレンダー・添付廃止、例外処理・セキュリティ・テスト不足は引き続き未解決/未検証。今回の追加画像はファイル存在の確認のみ。過去の未解決課題と全監査履歴を以下に保持。

---

# 2026-12-08 21:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回20:23のmain先頭コミット f9302266 と現在mainの比較は identical（ahead 0、変更 0 ファイル）。CLAUDE.md・決定0004・workflow・カタログ・日本語辞書・レッスン設計・Edge Function・PDF除外記録・Supabaseデプロイ定義を再取得した。公開画面の実操作、実機、ビルド、E2E、本番連携は未実施。

## 上位5件（確認済み／推測を区別）

1. **最優先・継続：権利pending公開方針とworkflowコメント不一致。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`frontend/src/data/scores/catalog.ts`、`.github/workflows/score-migrate.yml`。**確認済み**：決定0004はpending公開、catalog.tsのvisibleStatusesはapproved/pending、workflow冒頭コメントはpending非公開と記述。**推測**：実装よりコメントの誤記が有力。**再現**：同一pending版をカタログ生成・ビルド・表示まで隔離検証。**影響**：誤った実装変更や公開判断。**Claude指示**：挙動を検証しコメント修正案のみ提示、権利・公開設定は無断変更しない。**文面前→後（内部コメント）**「pendingの版は本番ビルドに出ない」→「approved/pendingのうちファイルを持つ版を公開対象とし、rejectedを除外する」。未確認の権利適格性は別途確認。

2. **最優先・継続：楽譜の権利・スキャン品質。** 対象 `docs/score-acquisition/excluded-20261208.md`、`docs/score-acquisition/rights-triage.md`、`frontend/src/data/scores/catalog.json`。**確認済み**：除外記録にはSchubert D.804/D.887/D.703の総譜ページ構造不良、Griegのコントラスト不足、Smetanaの総譜未入手を記載。**未確認**：版単位の利用権・公開PDF品質・全数一致。**再現**：IMSLP番号・版元・出版年・各パート・プレビュー・PDFを照合。**影響**：権利申立て、利用者が読めない／揃わない譜面を入手。**Claude指示**：版単位の証拠表を更新し、公開変更は承認待ち。**文面前→後**「総譜・パート譜あり」→総譜が無い作品に限り「パート譜あり／総譜は準備中」。

3. **最優先・継続：Supabase本番反映未確認。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：手動workflow_dispatchとconfirm=deployが必要。**未確認**：本番migration・Functions・Stripe・メール・CalDAV。**再現**：Actions実行履歴・本番バージョンを読み取り専用照合。**影響（条件付き）**：受付・通知・同期の失敗。**Claude指示**：適用済／未適用／不明を根拠付きで区別しデプロイ禁止。**文面前→後**「予約を受け付けました」（保存不明時）→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

4. **高・継続：レッスン時間表記不一致。** 対象 `frontend/src/data/dictionaries/ja.ts:440`、`docs/lessons/LESSON_BOOKING_DESIGN.md:12`。**確認済み**：案内9〜22時、確定設計10〜22時・30分刻み。**未確認**：実画面/APIの境界。**再現**：9:00・9:30・10:00・21:00・22:00のUI/APIと6言語を比較。**影響**：誤期待・予約離脱。**Claude指示**：確定設計を正本に辞書と境界テストを統一。**文面前→後**「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

5. **高・継続：本人照合制限の仕様不一致と表示。** 対象 `supabase/functions/lesson/index.ts:92,108,112,134`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：Edge Functionはrate_limited時に429を返す。既存監査では氏名別制限と回数無制限の仕様の衝突を指摘。**未確認**：実際の制限閾値・正規利用者のロックアウト（今回確認したlesson/index.tsのRATE_LIMIT_PER_HOUR既定値は10であり、過去報告の60/20をこのファイルだけからは再確認できない）。**再現**：隔離環境で正規照合・429のUI表示を確認。**影響（条件付き）**：利用妨害・不適切なエラー案内。**Claude指示**：制限実装全体と仕様書を追跡し、総当たり防御を維持して救済・429表示を整合。**文面前→後**「氏名または電話番号の確認コードが正しくありません」（429時）→「確認操作が集中しています。時間をおいて再度お試しください」。

## 継続監査・未検証
一般利用者・生徒・講師のスマホ/PC導線・アクセシビリティ、ウィジェット/ボタン/フォーム/モーダル/エラーの統一、管理画面操作数・誤操作、料金・納期・通貨・6言語・通知メール・予約・Apple Calendar・添付廃止、音声・共有URL・PDF・例外処理・セキュリティ・テスト不足は継続確認対象。**新規問題なしは今回調査できた範囲のみを指す。** 前回までの未解決課題と監査全文は以下に保持する。

---

# 2026-12-08 20:23 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし。** 前回19:19の監査と比較して、mainは引き続き基準 `e8d0103f` から4コミット進んだ状態。確認した主要コード・仕様の内容に新たな差分なし。画像145ファイル等の追加は前回までに検出済み。公開・プレビューの実操作、実機、ビルド・E2E、本番連携は未実施。

## 重要度上位5件

1. **最優先・継続｜楽譜公開方針のworkflowコメント誤記。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`CLAUDE.md`、`.github/workflows/score-migrate.yml`、`frontend/src/data/scores/catalog.ts`。**確認済み**：決定0004はpending公開、catalog.tsの`visibleStatuses`も`approved,pending`を許可。workflow冒頭の「pendingは本番ビルドに出ない」という説明のみ矛盾。**未確認**：本番表示・ビルド結果。**再現**：上記4ファイルの記述を突き合わせ、隔離ビルドでpending版の表示を検証。**影響**：運用者・Claudeが誤った公開制御に変更するリスク。**Claude指示**：実装の動作確認後、コメントの誤記のみ修正案を提示。権利・公開状態は変更しない。**文面前→後（内部コメント）**：「pendingの版は本番ビルドに出ない」→「approvedまたはpendingのうちファイルがある版を表示。rejectedは除外」。法的リスクは別途審査し、権利未確認版の公開を安全と判断しない。

2. **最優先・継続｜楽譜の権利と視認性。** 対象 `docs/score-acquisition/excluded-20261208.md`、`docs/score-acquisition/rights-triage.md`、`frontend/src/data/scores/catalog.json`。**確認済み**：除外記録にSchubert D.804/D.887/D.703の総譜のページ構造不良、Griegのコントラスト低下、後年の表紙の注意がある。**未確認**：版ごとの法的適格性、配信PDFとプレビューの全数一致。**再現**：版元・校訂者・出版年・IMSLP番号・4パート・総譜・画像の整合を版単位で検証。**影響**：権利申立て・判読不能な楽譜の提供。**Claude指示**：証拠表と疑義版リストを作り、公開変更は承認待ち。**文面前→後**：「総譜・パート譜あり」→（総譜未登録作品のみ）「パート譜あり／総譜は準備中」。

3. **最優先・継続｜Supabase本番反映状態が不明。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：workflowは手動実行でconfirm=deployを要求し、migrations・functionsの反映処理を含む。**未確認**：本番での適用済みバージョン、メール・Apple CalDAV・Stripe連携。**再現**：Actions実行履歴と本番migration・Functions一覧を読み取り専用で照合。**影響**：受付・通知・カレンダー連携の障害可能性。**Claude指示**：適用済／未適用／不明の根拠表を作成し、無断デプロイしない。**文面前→後**：「予約を受け付けました」（保存未確認時）→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

4. **高・継続｜レッスン案内の開始時間が仕様と不一致。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み（過去監査）**：案内9時開始、設計10時開始。**未確認**：実フォーム/APIの境界。**再現**：9:00、9:30、10:00、21:00、22:00の予約可否を6言語・APIで比較。**影響**：利用者の誤期待・離脱。**Claude指示**：実装を確かめて6言語とテストを正本に統一。**文面前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

5. **高・継続｜本人照合の氏名別制限と設計書の衝突。** 対象 `supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み（過去監査）**：既定60回/IP/時、20回/氏名/時、設計書は回数制限なし。**未確認**：本番の設定値と正規利用者のロックアウト。**再現**：隔離環境で同一氏名の上限到達後に正規照合を実施。本番負荷試験はしない。**影響**：第三者の試行による一時利用妨害の可能性。**Claude指示**：総当たり対策を維持しつつ複合キー・本人救済・429表示・仕様書を整合。**文面前→後**：「氏名または電話番号の確認コードが正しくありません」（429の場合）→「確認操作が集中しています。時間をおいて再度お試しください」。

## その他の継続監査・限界
一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ボタン・ウィジェット・フォーム・モーダル・エラー表示の一貫性、管理画面の操作数・誤操作、料金・納期・通貨・6言語・通知・メール・Apple Calendar・添付廃止、音声再生・共有URL・PDF取得・例外処理・セキュリティ・テスト不足は未解決／未検証として引き継ぐ。**公開画面・実機・本番サービスの実動作は確認していない。** 既存の未解決課題と過去監査全文は以下に保持する。

---

# 2026-12-08 19:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（今回確認できた範囲）。** 直前18:19の監査以降、確認した主要ファイルの内容は同一。比較基準 e8d0103f からmainは引き続き4コミット・145ファイル変更（今回のGitHub compare）。前回監査後にmainが変わったと断定する材料はなく、主要ファイルのSHAも前回指摘内容と整合。新規の画像・カタログ差分の実画質や動作は未検証。

## 上位5件（確定事実と未検証事項を分離）

1. **最優先・継続｜pending版公開方針とworkflowコメントの不一致。** 対象 `docs/decisions/0004-launch-decisions-20261128.md`、`CLAUDE.md`、`.github/workflows/score-migrate.yml`、`frontend/src/data/scores/catalog.ts`。**確認済み**：決定0004の#3はpending版も本番公開、#4は確認前表示もしないと明記。workflow冒頭コメントはpending版が本番ビルドに出ないと記載。**未確認**：実行コードと本番の公開挙動。**再現**：読み取り専用でcatalog.tsのvisibleStatuses、migrationのrightsフィルタ、生成カタログ、公開一覧を同一版IDで追跡。**影響**：利用者への公開可否が仕様と食い違う可能性。**Claude指示**：決定0004を正本としてコメントの誤記か実装の矛盾かを確定し、変更前に権利リスクを報告。権利状態・公開状態は無断変更しない。**文面前→後（提案・承認待ち）**：「無料でダウンロード」→「この版の利用条件を確認してダウンロード」（決定0004の『権利確認前の表示なし』と衝突するため実装禁止、承認が必要）。

2. **最優先・継続｜楽譜版ごとの権利と読みやすさ。** 対象 `docs/score-acquisition/rights-triage.md`、`docs/score-acquisition/excluded-20261208.md`、`frontend/src/data/scores/catalog.json`。**確認済み**：一次仕分け333版（優先27・要確認277・公有可能性29）は承認ではない。除外記録にSchubert D.804/D.887/D.703総譜のページ構造不良、Griegのコントラスト不足、後年のPeters表紙等が記載。**未確認**：現在の全版の権利、実画像品質、配信ファイルの整合。**再現**：IMSLP番号・版元・編者・出版年・パート4点・画像・PDFを照合。**影響**：権利申立てや読めない譜面の配信。**Claude指示**：版単位で根拠表を作成し、疑義版を要判断として提示、勝手に公開設定を変えない。**文面前→後**：「総譜・パート譜あり」→総譜除外作品のみ「パート譜あり／総譜は準備中」。

3. **最優先・継続｜本番Supabase反映状態の未確認。** 対象 `.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：deploy workflowは手動workflow_dispatchでconfirm入力が必要。**未確認**：本番migration、Functions、メール、Apple CalDAV、Stripeの実設定と成功率。**再現**：Actions実行履歴と本番migration list・Functionsバージョンを読み取り専用で照合。**影響**：受付・通知・予定同期が本番で失敗する可能性。**Claude指示**：適用済／未適用／不明を根拠付きで整理、無断deploy禁止。**文面前→後**：「予約を受け付けました」（保存結果不明時）→「送信状況を確認できませんでした。予約状況を確認してから再送してください」。

4. **高・継続｜レッスン案内9時と予約仕様10時の不一致。** 対象 `frontend/src/data/dictionaries/ja.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：案内9〜22時に対し仕様は10〜22時、30分刻み。**未確認**：画面・APIの境界実挙動。**再現**：9:00、9:30、10:00、21:00、22:00を6言語・フォーム・APIで比較。**影響**：予約不可時間への誤期待。**Claude指示**：仕様と実装を照合してから6言語案内・境界テストを統一。**文面前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

5. **高・継続｜氏名単位の本人照合上限による利用妨害リスク。** 対象 `supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：コードに60回/IP/時、20回/氏名/時の既定値。設計書には照合失敗の回数制限なし。**未確認**：本番設定値、実際のロックアウト。**再現**：隔離環境で同一氏名に20回照合を行い、その後正規入力を試す（本番では実施しない）。**影響**：第三者の連続試行で正規利用者が一時的に照合できない可能性。**Claude指示**：総当たり防御を維持し、本人救済・制限キー・429文言・仕様の整合を提案。**文面前→後**：「氏名または電話番号の確認コードが正しくありません」（429の場合）→「確認操作が集中しています。時間をおいて再度お試しください」。

## その他の継続・未検証
一般利用者・生徒・講師のスマホ/PC導線、スクリーンリーダー・キーボード・コントラスト、ウィジェット/ボタン/フォーム/モーダル/エラー表示、管理画面の操作数と削除確認、料金・納期・通貨・6言語・通知メール・予約・Appleカレンダー・添付廃止、音声再生開始失敗、共有URL、PDF取得、例外処理、セキュリティ、ビルド/E2Eを引き続き要検証とする。**公開画面の実操作・実機・本番連携は今回未検証。** 事実確認とリスク推定を混同しない。過去の未解決課題と監査履歴を以下に全文保存。本体コード、他ファイル、main、本番環境、PRマージは変更しない。

---

# 2026-12-08 18:19 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題1件（仕様・実装の不整合を新たに確認）。** 前回main `e8d0103f8d500facc588ce362354c0b5794ba81a` から **4コミット、145ファイル変更**（GitHub compare: ahead）。今回の変更には楽譜プレビュー画像・OGP画像の追加、取り込み除外記録、楽譜移行workflowの修正が含まれる。変更画像の視覚品質、公開サイト、実機、ビルド、E2E、本番連携は未検証。

## 重要度上位5件（確認済み／推測を分離）

1. **最優先・新規｜権利pendingの楽譜の公開方針が矛盾。** 対象：`CLAUDE.md`「楽譜ライブラリ」、`.github/workflows/score-migrate.yml`冒頭コメント、`docs/decisions/0004-launch-decisions-20261128.md`。**確認済み**：CLAUDE.mdは2026-11-28の運営者決定として「権利確認前（pending）の版も本番で公開する」と記載。一方workflow冒頭は「rights.status が pending の版は本番ビルドに出ない」と記載。**未確認**：実際の本番ビルドフィルター・公開挙動。**再現計画**：pendingのテスト版をカタログ生成→ビルド→公開作品一覧・詳細・PDF導線で追跡（本番変更禁止）。**影響（条件付き）**：利用者が作品を見つけられない、または未確認PDFの公開条件を誤認。**Claude指示**：決定文書を正本として実際のフィルタとコメントの差異を特定し、運営者承認が必要な法的判断は保留。勝手に公開状態・権利状態を変更しない。**文面前→後（提案）**：「無料でダウンロード」→権利確認中の版には「この版の公開条件は確認中です。ご利用前に出典・権利情報をご確認ください」（公開可否は別途承認）。
2. **最優先・継続｜楽譜の版ごとの権利・スキャン品質の確認不足。** 対象：`docs/score-acquisition/rights-triage.md`、新規`docs/score-acquisition/excluded-20261208.md`、PDF配信導線。**確認済み**：過去の一次仕分け333版（優先27・要確認277・公有可能性29）。新規除外記録にはシューベルト D.804/D.887/D.703 の総譜のページ構造崩れ、グリーグ・チャイコフスキーの低コントラスト、シューベルト D.887 の後年Peters表紙を記録。**未確認**：各版の法的利用可否、追加画像の実画質、現時点の版総数。**再現計画**：IMSLP番号、編者、出版年、PDFプレビューと本体、4パートの有無を版ごとに照合。**影響（条件付き）**：権利申立て・読めない譜面の提供。**Claude指示**：新版を含む版単位の証拠表を更新し、問題版を要確認として報告。権利変更・削除は運営者承認後。**文面前→後**：「スコアあり」→（総譜除外時）「パート譜あり／総譜は準備中」。
3. **最優先・継続｜Supabase本番migration・Functions適用状況不明。** 対象：`.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：既存監査で手動workflow定義。**未確認**：本番適用状態、メール・CalDAV実連携。**再現計画**：Actions履歴、migration list、Functions版を読み取り専用で照合。**影響（条件付き）**：予約・通知・カレンダー同期失敗。**Claude指示**：証拠付きで適用済／未適用／不明を分類、無断deploy禁止。**文面前→後**：「予約を受け付けました」（保存未確認時）→「送信状況を確認できませんでした。再送前に予約状況をご確認ください」。
4. **高・継続｜レッスン案内9時と確定仕様10時の不一致。** 対象：`frontend/src/data/dictionaries/ja.ts` のレッスン紹介、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：「9時〜22時」と「10:00〜22:00、30分刻み」が不一致。**再現計画**：6言語案内、予約画面、APIの9:00/10:00/22:00境界を比較。**影響**：誤期待、予約離脱。**Claude指示**：予約実装の境界を確認し、6言語辞書とテストを正本に統一。**文面前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。
5. **高・継続｜氏名別照合制限と仕様の衝突。** 対象：`supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**既存監査で確認済み**：既定60/IP/時、20/氏名/時と429応答、仕様は失敗回数制限なし。**未確認**：実際の利用妨害。**再現計画**：隔離環境で上限到達後の正規生徒照合を確認。**影響（条件付き）**：一時的な利用妨害。**Claude指示**：総当たり対策を維持し複合キー・救済策・429表示・仕様改訂を検討。**文面前→後**：「氏名または電話番号の確認コードが正しくありません」（429時）→「確認操作が集中しています。しばらく時間をおいて再度お試しください」。

## その他の継続事項・監査制限
音声開始失敗時のUI不整合、申込フォーム例外、共有URL、PDF取得、管理画面の操作数・削除確認、一般利用者／生徒／講師のスマホ・PC導線、アクセシビリティ、ボタン・モーダル・ウィジェット・エラー表示の統一、料金・納期・通貨・6言語・通知・メール・Apple Calendar・添付廃止、セキュリティ・テスト不足は過去記録を引き継ぐ。今回の変更画像の視認性や実ブラウザ操作は未確認。**既存の全監査履歴を以下に保持する。** 本体コード・他ファイル・main・本番環境は変更しない。

---

# 2026-12-08 17:17 JST — 差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認可能な範囲）。** main は前回の `e8d0103f8d500facc588ce362354c0b5794ba81a` と比較して `identical`（追加 0 コミット、変更 0 ファイル）。今回 main の `CLAUDE.md`、確定レッスン仕様、ja辞書、本人照合 Edge Function、音声ツール、楽譜権利一次仕分け、Supabase deploy workflow を再取得。実ブラウザ操作・実機・本番連携・ビルド/E2Eは未実施。過去の未解決記録は下部に全文保存。

## 重要度上位5件（確認済みと推測を分離）

1. **高・継続｜レッスン提供時間の矛盾**。対象：`frontend/src/data/dictionaries/ja.ts`（案内）、`docs/lessons/LESSON_BOOKING_DESIGN.md`（確定仕様）。**確認済み**：前者「9時〜22時」、後者「10:00〜22:00、30分刻み」。**再現計画**：6言語の案内と予約UI/APIの9:00/10:00/22:00境界を比較（未実施）。**影響**：誤期待・予約離脱。**Claude指示**：実装の時間制約を調べ、確定仕様に沿って6言語辞書・予約UI・API・境界値テストを統一。**文面**：前「時間：9時〜22時の間で、1回1時間が基本です」→後「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。
2. **最優先・継続｜楽譜333版の権利・公開状態未承認**。対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、楽譜配信導線。**確認済み**：一次仕分けは優先27・要確認277・公有可能性29。**未確認**：個別PDFの権利・公開状態・国別配信。**再現計画**：版ごとにIMSLP ID・編者・出版年・公開URLを照合。**影響（条件付き）**：著作権申立て。**Claude指示**：証拠表を作成、未確認版の扱いは運営者承認を求め、無断削除しない。**文面**：前「無料でダウンロード」→後（未確認版）「この版の公開条件を確認中です」。
3. **最優先・継続｜Supabase本番適用状態不明**。対象：`.github/workflows/supabase-deploy.yml`、`supabase/migrations/`、`supabase/functions/lesson/index.ts`。**確認済み**：deploy workflowに `workflow_dispatch` が存在。**未確認**：本番migration・Functions・メール/CalDAV設定。**再現計画**：Actions履歴、本番migration list、Function版を読み取り専用で照合。**影響（条件付き）**：予約・通知の失敗。**Claude指示**：適用済/未適用/不明を証拠付きで分類し、承認なしにdeployしない。**文面**：前「予約を受け付けました」（未確認時）→後「送信状況を確認できませんでした。再送前に予約状況をご確認ください」。
4. **高・継続｜本人照合の氏名別制限と確定仕様の衝突**。対象：`supabase/functions/lesson/index.ts:22-25,92,108-112`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：既定60/IP/時、20/氏名/時、429応答。仕様書は「失敗の回数制限は設けない」。**未確認**：実利用妨害。**再現計画**：隔離環境で同一氏名20回超照合後の正規ユーザーを確認。**影響（推測）**：第三者による一時的ロックアウト。**Claude指示**：総当たり防御は維持しつつ複合キー・救済策・仕様変更承認・429表示を検討。**文面**：前「氏名または電話番号の確認コードが正しくありません」（429時）→後「確認操作が集中しています。しばらく時間をおいて再度お試しください」。
5. **高・継続｜音声開始失敗時のUI不整合の可能性**。対象：`frontend/src/components/tools/TunerMetronome.tsx`。**確認済み**：AudioContext初期化・再開待機処理が存在。**推測**：拒否・遅延時の再生状態不一致（今回は動作未検証）。**再現計画**：AudioContext拒否/中断/連打をモックし、実際の音・ボタン・aria状態を照合。**影響（条件付き）**：無音で「再生中」と誤表示。**Claude指示**：starting/playing/errorを分け、失敗時の状態復帰とUIテストを追加。**文面**：前「再生中」（失敗時）→後「再生できませんでした。もう一度お試しください」。

## 継続監査対象・制限
一般利用者・生徒・講師のスマホ/PC導線、キーボード・スクリーンリーダー、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理画面の誤操作、料金・納期・通貨・6言語、通知・メール・予約・Apple Calendar・添付廃止、申込例外、共有URL、PDF取得、セキュリティ・テスト不足について過去記録を引き継ぐ。**これらを今回すべて動作検証したという意味ではない。** 本体コード・main・他ファイル・本番は変更しない。

---

# 2026-12-08 16:16 JST — 差分UX・ホスピタリティ・デバッグ監査

- 対象: main `e8d0103f8d500facc588ce362354c0b5794ba81a`。前回15:15と同一（GitHub compare: identical / 0コミット・0ファイル）。**新規の問題なし**。
- 確認済み: `CLAUDE.md`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`frontend/src/data/dictionaries/ja.ts`、`supabase/functions/lesson/index.ts` の関連部分を main から再取得。以下は過去監査からの継続課題。実機・本番DB・外部サービスの動作は未検証。

## 重要度上位5件

1. **高・継続：レッスン提供時間の矛盾**。対象: `frontend/src/data/dictionaries/ja.ts`（場所・形式）、`docs/lessons/LESSON_BOOKING_DESIGN.md`（決定事項）。確認済み根拠: 表示は「9時〜22時」、確定仕様は「10:00〜22:00」。再現: 日本語レッスン紹介を表示し、予約画面の10時以前の選択可否と照合。影響: 9時台の予約期待と問い合わせ増加。Claude指示: 予約API・画面の実際の時間制限を確認し、6言語辞書・案内・テストを10:00〜22:00に統一。文面改善前「時間：9時〜22時の間で、1回1時間が基本です」→改善後「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。
2. **最優先・継続：楽譜333版の権利・公開状態確認**。対象: `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md` と楽譜カタログ・公開PDF参照箇所（前回監査記録を継承、今回全件未再検証）。根拠: 前回監査の未解決管理事項。再現: 公開カタログの全版について版元・編曲・国別保護期間・公開URLを突合。影響: 権利侵害や公開停止のリスク。Claude指示: 版単位の証拠付き監査表を作成し、未確認版は公開保留候補として提示、運営者承認なしに一括削除しない。文面改善前「無料でダウンロード」→改善後（未確認版）「この版の公開条件を確認中です」。**333件の現在数・権利状態は今回独立検証していない**。
3. **最優先・継続：Supabase本番migrationとデプロイの未確認**。対象: `supabase/migrations/`、`supabase/functions/lesson/index.ts`、デプロイ設定。根拠: 設計書にResendドメイン認証・CalDAV同期・管理画面二段階認証が要設定/次段階として記載。再現: 本番migration履歴・Edge Function版・メール送信・カレンダー同期を安全なテストデータで照合。影響: 予約/通知の失敗や保護不足。Claude指示: 読み取り中心の本番確認チェックリストと安全なE2Eを整備し、機密情報をログに出さない。文面改善前「予約を受け付けました」（保存未確認時）→改善後「送信状況を確認できませんでした。再送前に予約状況をご確認ください」。本番状態は**未確認**。
4. **高・継続：氏名別照合回数制限のロックアウト**。対象: `supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。確認済み根拠: `MATCH_TRIES_PER_HOUR` 初期値60/IP/時、`MATCH_TRIES_PER_NAME_PER_HOUR` 初期値20/氏名/時。設計書は「失敗の回数制限は設けない」。再現: 隔離環境で同じテスト氏名に20回超の照合を試み、正規ユーザーの照合と429応答を確認。影響: 第三者が同姓同名の利用者を妨害する可能性。Claude指示: 総当たり対策は維持しつつ、本人利用妨害を緩和するキー設計・段階的制限・監視・テストを検討し、仕様書と実装の矛盾を解消。文面改善前「氏名または電話番号の確認コードが正しくありません」→改善後（429のみ）「確認操作が集中しています。しばらく時間をおいて再度お試しください」。実攻撃は**未確認**。
5. **高・継続：音声再生開始失敗後のUI不整合**。対象: 音声ツールの再生処理・ボタン状態管理（詳細パスは前回監査記録参照、今回未再取得）。根拠: 前回監査の未解決仮説であり**今回の動作確認なし**。再現: モバイルブラウザで再生を拒否/中断し、再生中表示と実際の音を比較。影響: 利用者が停止・再試行できないと誤認。Claude指示: `play()` 失敗を捕捉し、再生フラグを戻して再試行可能にし、UIテスト追加。文面改善前「再生中」（開始失敗時）→改善後「再生できませんでした。もう一度お試しください」。

## その他の継続監査範囲
一般利用者・生徒・講師のスマホ/PC導線、キーボード/スクリーンリーダー、ボタン/フォーム/モーダルの一貫性、管理画面の誤操作防止、料金・納期・通貨・6言語・通知メール・Apple Calendar・添付廃止、申込例外・共有URL・PDF取得・テスト不足は前回の未解決記録を引き継ぐ。今回これらの全実装・画面の動作を再検証したという意味ではない。

---

# 最新監査サマリー（2026-12-08 15:15 JST）

**新規の問題なし（確認したコード・差分の範囲）。** 前回14:22のmain `e8d0103f8d500facc588ce362354c0b5794ba81a` と今回mainの比較は `identical`（0コミット・0変更ファイル）。監査対象はmain。監査用ブランチの既存報告・未解決項目は以下に全文継承。今回 `CLAUDE.md`、確定予約仕様、UI基準、日本語辞書、本人照合Edge Function、音声ツール、Supabaseデプロイ定義、楽譜権利仕分けを再取得。公開画面の操作、実機、ビルド・E2E、本番連携は未検証。再現手順は未実施のテスト計画であり、障害発生の断定ではない。

## 重要度上位5件

1. **COPY-20261208-001｜高・継続｜レッスン時間の矛盾。** 対象：`frontend/src/data/dictionaries/ja.ts:440`、他5言語辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md:12`。**確認済み**：日本語辞書「時間：9時〜22時の間で、1回1時間が基本です」、確定仕様は10:00〜22:00、30分刻み。**再現計画**：スマホ/PCの6言語案内と9:00/10:00/22:00のUI/API候補を照合。**影響**：誤案内、予約離脱。**Claude指示**：仕様正本に沿って辞書・予約UI・APIを統一し、境界値テスト追加。**改善前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態。** 対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、PDF配信導線。**確認済み**：優先27・要確認277・公有の可能性29の一次仕分けであり、承認ではない。**未確認**：各PDFの権利、編者、公開状態、配布国。**再現計画**：優先27版からPDF・IMSLP番号・出版年・ライセンス・公開URLを照合。**影響（条件付き）**：権利侵害の申立て、信用低下。**Claude指示**：版単位の証拠表を整備し、公開状態や権利判定を承認なく変更しない。**改善前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

3. **OPS-001｜最優先・継続｜本番migration/deployの適用状況不明。** 対象：`.github/workflows/supabase-deploy.yml:10`、`supabase/functions/lesson/index.ts`。**確認済み**：workflow_dispatchによる手動起動定義がある。**未確認**：本番DB/Functionとmainの一致。**再現計画**：Actions履歴・migration list・Function版を読み取り専用で照合。**影響（条件付き）**：予約・通知・照合の不整合。**Claude指示**：適用済み/未適用/不明を根拠付きで分類し、承認なしでデプロイしない。**改善前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容をご確認のうえ、再度お試しください」。

4. **LESSON-20261208-002｜高・継続｜本人照合の氏名別制限と仕様の衝突。** 対象：`supabase/functions/lesson/index.ts:19-25`、`docs/lessons/LESSON_BOOKING_DESIGN.md:9`。**確認済み**：既定値はIPあたり60回/時、氏名あたり20回/時。仕様書は「失敗の回数制限は設けない」。**未確認**：本番での利用妨害。**再現計画**：隔離環境で上限到達後の正規生徒照合と429表示を検証。**影響（条件付き）**：氏名を知る第三者が正規利用を一時妨害。**Claude指示**：総当たり防御を維持し、複合キー・救済策・仕様改訂の承認を検討。**改善前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗時の表示不整合。** 対象：`frontend/src/components/tools/TunerMetronome.tsx`。**過去監査で確認済み**：非同期音声開始前に再生状態を切り替える可能性。**未確認**：実機発生。**再現計画**：AudioContextの拒否・遅延・連打をモックし、音声とボタン・aria状態を照合。**影響（推測）**：無音なのに停止ボタン表示。**Claude指示**：starting/playing/errorを分離し、失敗復帰・連打防止テストを追加。**改善前→後（提案）**：「停止」（無音）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## その他の未解決・未検証事項

一般利用者・生徒・講師のスマホ/PC導線、視認性、キーボード操作、アクセシビリティ、共通ウィジェット・フォーム・モーダル・エラーの統一、管理画面の操作数・削除・誤操作、料金・納期・通貨・6言語・通知・メール・予約・Apple Calendar・添付廃止、申込フォームの予期しない例外、共有URLクエリ、PDF取得失敗時の検査は継続監視。上位5件以外を解消扱いしない。コード以外の公開・プレビュー画面、スマホ/PC実機、ビルド/E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。本体コード・他ファイル・mainは変更せず、PRをマージしない。

---

# 最新監査サマリー（2026-12-08 14:22 JST）

**新規の問題なし（今回確認できた差分・コード範囲）。** 前回13:19のmain `e8d0103f8d500facc588ce362354c0b5794ba81a` と最新mainのGitHub比較は `identical`（追加0コミット・変更0ファイル）。今回再取得した `CLAUDE.md`、確定レッスン仕様、承認済みUI設計、日本語辞書、本人照合Edge Function、音声ツール、Supabase deploy workflow、楽譜権利一次仕分けの内容は前回の問題判定と整合。実画面操作、ビルド/E2E、本番サービス連携は未実施。以下の再現手順は**テスト計画**であり、障害発生を断定しない。

## 重要度上位5件

1. **COPY-20261208-001｜高・継続｜レッスン時間案内と確定仕様の矛盾。** 対象：`frontend/src/data/dictionaries/ja.ts:440`、他5言語の対応辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：日本語辞書は「時間：9時〜22時の間で、1回1時間が基本です」、確定仕様は10:00〜22:00（30分刻み）。**再現計画**：スマホ/PCで各言語の案内と予約フォームを表示し、9:00・10:00・22:00の候補とAPI検証を照合。**影響**：誤案内・予約離脱。**Claude指示**：正本に合わせて6言語・UI・APIを統一し、境界テストを追加。**前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利確認・公開状態。** 対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、PDF配信導線。**確認済み**：一次仕分けは優先27・要確認277・公有の可能性29、承認ではないと明記。**未確認**：個別PDFの編者・出版年・再配布権と実際の公開状態。**再現計画**：優先27版の出典・ファイル番号・PDF・配布国・URLを突合。**影響（条件付き）**：権利申立て・信用低下。**Claude指示**：版単位の証拠表を作成し、運営者承認なしに公開状態・権利判定を変更しない。**前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration・deploy適用状況不明。** 対象：`.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts`。**確認済み**：手動実行型deploy定義は存在。**未確認**：本番DB・Edge Functionがmainと一致するか。**再現計画**：Actions成功履歴、migration list、Functionバージョンを読み取り専用で照合。**影響（条件付き）**：予約・通知・本人照合の不整合。**Claude指示**：適用済／未適用／不明を証拠付きで分類し、承認のない本番deployは行わない。**前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容をご確認のうえ、再度お試しください」（入力保持を確認できた場合だけその旨を追加）。

4. **LESSON-20261208-002｜高・継続｜氏名別照合制限と確定仕様の衝突。** 対象：`supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：IP別60回/時・氏名別20回/時の既定値があり、仕様書は「失敗の回数制限は設けない」。**未確認**：実際のロックアウト被害。**再現計画**：隔離環境で氏名別上限を再現し、正規利用者の再照合・429応答・表示を検証。**影響（条件付き）**：第三者による正規利用者の一時的利用妨害。**Claude指示**：総当たり防御を維持し、複合キー・救済策・仕様の承認手順を検討。**前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗後のUI状態不一致。** 対象：`frontend/src/components/tools/TunerMetronome.tsx`。**既存監査で確認済み**：非同期再生開始の完了前に再生中状態を設定する経路。**未確認**：実機での発生。**再現計画**：AudioContext開始拒否・遅延・連打をモックし、ボタン文面・aria状態・実際の音声状態を照合。**影響（推測）**：無音なのに停止表示。**Claude指示**：starting/playing/errorを分離し、失敗時の復帰と連打防止テストを追加。**前→後（提案）**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視・未検証

一般利用者・生徒・講師のスマホ/PC導線とアクセシビリティ、ボタン/フォーム/モーダル/エラーの統一、管理画面の操作数・削除・誤操作、料金・納期・通貨・6言語、通知・メール・予約・Apple Calendar・添付廃止、申込フォーム例外、共有URLのクエリ、PDF取得失敗時の品質検査は**継続未解決または未検証**。上位5件から外した項目を解消とは扱わない。実機、公開・プレビュー画面の操作、ビルド/E2E、本番Supabase・Stripe・メール・Apple Calendarの照合は未実施。本体コード・main・他ファイルは変更せず、PRはマージしない。

---

# 最新監査サマリー（2026-12-08 13:19 JST）

**新規の問題なし（確認したmain差分とコード範囲）。** 前回12:18のmain `e8d0103f8d500facc588ce362354c0b5794ba81a` と今回mainはGitHub compareで **identical（0コミット・0変更ファイル）**。監査対象は最新main。CLAUDE.md、レッスン予約仕様、6言語辞書の日本語代表箇所、本人照合Edge Function、音声コンポーネント、Supabase workflow、権利一次仕分け、UIデザイン仕様を確認。既存の未解決課題と過去履歴は全文保持。以下の再現手順は**未実施のテスト計画**であり、本番で障害が発生したという意味ではない。

## 重要度上位5件

1. **COPY-20261208-001｜高・継続｜レッスン時間の確定仕様との矛盾。** 対象：`frontend/src/data/dictionaries/ja.ts:440`、他5言語辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：辞書「時間：9時〜22時の間で、1回1時間が基本です」に対して仕様は10:00〜22:00（30分刻み、確定・変更も同範囲）。**再現計画**：各言語のレッスンページを表示し、9:00と10:00の予約候補・API境界を比較。**影響**：誤案内と予約離脱。**Claude指示**：仕様書を正本に6言語・UI・APIを統一し、9:00/10:00/22:00の境界テストを追加。**前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態。** 対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、PDF公開導線。**既存監査で確認済み**：優先27、要確認277、公有の可能性29という一次仕分け。**未確認**：実PDFと版ごとの権利、公開状態、配布国。**再現計画**：優先27版のPDF、編者・出版社・出版年・ライセンスと実配布URLを照合。**影響（条件付き）**：権利申立て・信用低下。**Claude指示**：版単位の根拠表を作り、権利判定と公開状態の変更は運営者承認まで保留。**前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deployの適用状況。** 対象：`.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts`。**確認済み**：デプロイ手順の定義が存在。**未確認**：本番DB/Edge Functionとmainの一致。**再現計画**：Actions実行履歴、migration list、本番Functionバージョンを読み取り専用で照合。**影響（条件付き）**：予約・本人照合・メール通知の不整合。**Claude指示**：適用済み/未適用/不明を根拠付きで分類し、承認なしの本番deployは行わない。**前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容をご確認のうえ、再度お試しください」（入力保持を保証できる場合のみその旨を追記）。

4. **LESSON-20261208-002｜高・継続｜本人照合制限と確定仕様の衝突。** 対象：`supabase/functions/lesson/index.ts`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：IPあたり60回/時、氏名あたり20回/時の既定値があり、仕様書は「失敗の回数制限は設けない」と記載。**未確認**：実際の利用妨害。**再現計画**：隔離環境で同一氏名の上限に達した後、正規利用者の再照合と429表示を確認。**影響（条件付き）**：第三者が氏名を指定して一時的な照合不能を誘発。**Claude指示**：総当たり対策は維持しつつ複合キー・救済策・仕様承認を整理し、制限値と案内文を統一。**前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声再生失敗時の表示不整合。** 対象：`frontend/src/components/tools/TunerMetronome.tsx`。**既存監査で確認済み**：再生開始の非同期完了前にon状態へ変更する経路。**未確認**：実機での失敗。**再現計画**：AudioContextの開始拒否・遅延・連打を模擬して再生状態とaria表示を検証。**影響（推測）**：無音でも停止表示となる。**Claude指示**：starting/playing/errorを分け、失敗時の復帰と連打防止のテストを追加。**前→後（提案）**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視・検証範囲

一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、共通ボタン/フォーム/モーダル/エラー、管理画面の操作数と削除、料金・納期・通貨・6言語、通知・メール・予約・Apple Calendar・添付廃止、申込フォームの予期しない例外、共有URL、PDF取得失敗時の品質検査は**継続未解決または未検証**。上位5件に含めないことは解消を意味しない。公開・プレビュー画面の実操作、スマホ/PC実機、ビルド/E2E、本番Supabase/Stripe/メール/Apple Calendarの動作は未検証。本体コード・main・他ファイルは変更しない。

---

# 最新監査サマリー（2026-12-08 12:18 JST）

**新規の問題なし（確認したmain差分・コード範囲）。** 前回11:15のmain `e8d0103f8d500facc588ce362354c0b5794ba81a` と今回のmainはGitHub compareで **identical（0コミット・0変更ファイル）**。監査対象は最新main。CLAUDE.md、確定予約仕様、UIデザイン仕様、レッスン辞書、音声ツール、本人照合Edge Function、Supabase deploy workflow、権利一次仕分けを再取得した。旧監査の未解決事項を以下および全文履歴に継承。画面の実操作、スマホ/PC実機、E2E、Supabase/メール/Stripe/Apple Calendar本番照合は未実施。再現手順は**テスト計画**であり実障害の確認ではない。

## 重要度上位5件（対象・根拠・再現・影響・Claude修正指示・文面）

1. **COPY-20261208-001｜高・継続｜レッスン時間帯の矛盾**。対象：`frontend/src/data/dictionaries/ja.ts:440`、他5言語辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：日本語辞書は「時間：9時〜22時の間で、1回1時間が基本です」、確定仕様は希望時間帯10:00〜22:00・確定変更も同範囲。**再現計画**：6言語のレッスン画面と予約UI/APIの9時候補を照合。**影響**：誤案内による予約不成立・問い合わせ。**Claude指示**：確定仕様を優先して6言語と予約UI/APIを一致させ、9:00/10:00/22:00境界テストを追加。**前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態**。対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、PDF公開導線。**確認済み**：一次仕分けは優先27、要確認277、公有の可能性29であり「承認ではない」と明記。**未確認**：版ごとの権利・実公開URL・配布国。**再現計画**：優先27版のPDF、出典、編者、出版年、配布国と公開状態を突合。**影響（条件付き）**：権利侵害申立て・信頼低下。**Claude指示**：版単位の根拠表を作り、運営者承認なしに公開設定や権利判定を変更しない。**前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deploy状況不明**。対象：`.github/workflows/supabase-deploy.yml:77-85`、`supabase/functions/lesson/index.ts`。**確認済み**：workflowにmigration list、db pushの手順が存在。**未確認**：本番migrationとEdge Functionの適用版。**再現計画**：Actions履歴と本番DB/Functionを読み取り専用で比較。**影響（条件付き）**：予約保存失敗・安全対策未適用。**Claude指示**：適用済／未適用／不明を根拠付きで分類、承認のないdeploy禁止。**前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。再度お試しください」（入力保持が実装されている場合のみ）。

4. **LESSON-20261208-002｜高・継続｜氏名別本人照合制限と仕様矛盾**。対象：`supabase/functions/lesson/index.ts:105-115`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：IP別と氏名別の `private.rate_ok` 制限がある一方、仕様は「失敗の回数制限は設けない」。**未確認**：実際の妨害・本番動作。**再現計画**：隔離環境で同名照合を繰り返し、別の正規利用者の復帰と429表示をテスト。**影響（条件付き）**：第三者による一時的利用妨害。**Claude指示**：総当たり耐性を維持した複合キー・段階的制限・本人救済を比較し、仕様変更は運営者承認を取る。**前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗時の表示不整合**。対象：`frontend/src/components/tools/TunerMetronome.tsx:114-138`。**確認済み**：`setToneOn(true)` / `setMetroOn(true)` が非同期 `start()` 完了より先に実行される。**未確認**：実機再現。**再現計画**：AudioContext開始拒否・遅延・連打を模擬し音声とボタン/aria状態を検証。**影響（推測）**：無音でも「停止」表示。**Claude指示**：starting/playing/error状態を分離し、失敗時にoffへ戻すテストを追加。**前→後（提案）**：「停止」（無音でも表示）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視・制約

申込フォームの予期しない通信例外、共有URLのquery漏洩可能性、PDF取得失敗時の品質検査、ヘッダーのキーボード操作とフォーカス、講師検索件数、管理画面の削除・誤操作、ボタン/ウィジェット/フォーム/モーダル/エラー統一、料金・納期・通貨・多言語・通知・メール・予約・Apple Calendar・添付廃止は**継続未解決または未検証**。上位5件からの除外は解消を意味しない。公開・プレビュー画面の実操作、スマホ/PC実機、ビルド・E2E、実サービス連携は未検証。監査用文書以外を変更しない。

---

# 最新監査サマリー（2026-12-08 11:15 JST）

**新規の問題なし（確認できた差分とコード範囲）。** 前回10:18のmain `e8d0103f8d500facc588ce362354c0b5794ba81a` と今回mainの完全SHAは一致。GitHub compareは `identical`（0コミット・0変更ファイル）。監査用ファイルの既存blob SHA `5e3ffb99d1726c4602f23bdace20893c201b9dca` を取得して全文を引き継ぐ。CLAUDE.md、予約仕様、辞書、音声ツール、申込フォーム、本人照合Edge Function、Supabaseデプロイworkflow、楽譜権利一次仕分け、共有ボタンを再取得した。GitHub Pagesの `/ja/lessons/` は外部取得を試みたがアクセスできず、画面操作は未検証。スマホ/PC実機、E2E、DB/決済/メール/CalDAV本番の状態も未確認。以下の再現手順は**未実施のテスト計画**であり、障害発生を断定しない。

## 重要度上位5件

1. **COPY-20261208-001｜高・継続｜レッスン案内時間の仕様矛盾。** 対象：`frontend/src/data/dictionaries/ja.ts:440`、他5言語の対応辞書、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：辞書の「時間：9時〜22時の間で、1回1時間が基本です」に対し、仕様書は「希望時間帯10:00〜22:00、確定・変更もこの時間内」と規定。**再現手順（計画）**：6言語のレッスン案内を表示し、9:00の候補選択とサーバー確定可否を照合。**影響**：利用者が9時から予約できると誤認し問い合わせ・離脱。**Claude指示**：確定仕様を優先して全辞書の表示を統一し、フォーム/APIの境界テストを追加。**改善前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態。** 対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、PDF配信導線。**確認済み（既存監査継承）**：一次仕分け333版（優先27、要確認277、公有の可能性29）。**未確認**：個別版の再配布権、実公開URL、対象国。**再現手順（計画）**：優先27版のPDF・編者・出版年・出典・国別保護期間と配信URLを照合。**影響（条件付き）**：削除請求・法的/信用リスク。**Claude指示**：版単位の証拠表を作成し、運営者承認なしに権利状態や公開設定を変更しない。**改善前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deploy状況不明。** 対象：`.github/workflows/supabase-deploy.yml:77-83,143-154`、`supabase/functions/lesson/index.ts`。**確認済み**：workflowは手動承認方式でmigrationとlesson関数をデプロイする構成。**未確認**：本番の適用済みmigration/関数版。**再現手順（計画）**：Actionsの成功履歴と本番のmigration一覧・Function版を読み取り専用で照合。**影響（条件付き）**：予約保存失敗や保護策の未反映。**Claude指示**：適用済/未適用/不明を根拠付きで整理し、無承認deployを行わない。**改善前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。再度お試しください」。

4. **LESSON-20261208-002｜高・継続｜氏名別照合制限による正規利用者の利用妨害リスク。** 対象：`supabase/functions/lesson/index.ts:107-111`、`docs/lessons/LESSON_BOOKING_DESIGN.md`。**確認済み**：コードがIP別と氏名別に`private.rate_ok`を呼ぶ一方、仕様書は「失敗の回数制限は設けない」と明記。**未確認**：本番での悪用・実害。**再現手順（計画）**：テスト環境で同一氏名への失敗を繰り返し、正規ユーザーの復帰と429表示を確認。**影響（条件付き）**：第三者による予約妨害、仕様矛盾。**Claude指示**：総当たり対策を維持しつつ氏名単独制限の代替・復帰経路を設計し、確定仕様の変更は運営者に提案。**改善前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗時のUI状態不一致。** 対象：`frontend/src/components/tools/TunerMetronome.tsx:114-138`。**確認済み**：再生状態を非同期音声開始の完了前にtrueへ更新するコード。**未確認**：実機再現。**再現手順（計画）**：AudioContext.resumeの拒否・遅延を模擬し、音声・ボタン・ariaの一致を確認。**影響（推測）**：無音なのに「停止」表示。**Claude指示**：starting/playing/errorを分離、失敗時に状態を戻し異常系テスト追加。**改善前→後**：「停止」（無音でも表示）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視と検証限界

- 申込フォーム：`ServiceOrderForm.tsx:288-297` の送信処理にはfinallyがない一方、`orders/submit.ts` は通常通信エラーをcatchする。予期しない例外の復帰のみ未検証。「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」（提案）。
- 共有URLのquery保持、PDF取得失敗時の品質検査、ヘッダーのキーボード/フォーカス、講師検索件数、管理画面の操作数・削除確認、ウィジェット/モーダル/エラーの統一、料金・納期・通貨・6言語、通知・メール・予約・Apple Calendar・添付廃止は**継続未解決または未検証**。上位5件から外れたことは解消を意味しない。
- 今回の変更は監査レポートの更新のみ。main、本体コード、その他のファイル、本番環境、PRマージには触れない。

---

# 最新監査サマリー（2026-12-08 10:18 JST）

**新規の問題なし（前回09:17からのmain差分）。** GitHub compare `e8d0103f8d500facc588ce362354c0b5794ba81a...main` は **identical／0コミット／0変更ファイル**。最新mainの完全SHAは `e8d0103f8d500facc588ce362354c0b5794ba81a`。前回発見のレッスン時間帯不一致は、今回は確定仕様書を直接読み**矛盾を確認済み**へ更新した。CLAUDE.md（blob c31c5f6b）、予約仕様、辞書、レッスンEdge Function、申込フォーム、音声ツール、Supabase手動deploy workflow、既存監査履歴を再取得。公開・プレビュー画面の実操作、スマホ/PC実機、ビルド/E2E、本番Supabase・Stripe・メール・Apple Calendarの状態は未検証。再現手順はテスト計画であり、実施済みではない。

## 重要度上位5件（確認済み・推測を区別）

1. **COPY-20261208-001｜高・継続（矛盾の根拠を強化）｜レッスン提供時間の不一致**。対象：`frontend/src/data/dictionaries/ja.ts:440` と他5言語、`docs/lessons/LESSON_BOOKING_DESIGN.md:12`、予約フォーム。**確認済み**：日本語辞書は「9時〜22時」、正本の予約仕様書は「希望時間帯10:00〜22:00、確定・変更もこの時間内のみ」と明記。9時受付可否の実画面は未確認。**再現計画**：日本語と他5言語のレッスンページ文言と9:00予約選択可否を照合し、APIも確認。**影響**：9時から予約できると誤認する利用者の問い合わせ・離脱。**Claude指示**：正本を優先し、運営者の明示的な仕様変更がない限り6言語の時間案内を10:00〜22:00に統一。予約可能時間の契約テストを追加。**文面前→後**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利と公開状態**。対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、楽譜PDF配信導線。**確認済み（前回監査の資料を継承）**：333版の一次仕分け（優先27、要確認277、公有の可能性29）。仕分けは配布権利の承認ではない。**未確認**：個別PDFの版・出典・公開状態・国別適法性。**再現計画**：優先27版の実PDF、版、出版年、編者、配布国、公開URLを照合。**影響（条件付き）**：権利侵害申立て・信用リスク。**Claude指示**：版単位の証拠表を作成し、権利・公開状態を運営者や専門家の承認なく変更しない。**文面前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deploy確認不足**。対象：`.github/workflows/supabase-deploy.yml:10,77-80`、`supabase/functions/lesson/index.ts`。**確認済み**：手動実行のworkflowと本人照合の回数制限コードがある。**未確認**：本番への適用・DB migration状態。**再現計画**：Actions履歴と本番Function・migration一覧を読み取り専用で突合。**影響（条件付き）**：予約失敗・修正未反映。**Claude指示**：適用済／未適用／不明を証拠で分類し、無承認deployしない。**文面前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。再度お試しください」。

4. **LESSON-20261208-002｜高・継続｜本人照合の氏名別ロックアウトリスク**。対象：`supabase/functions/lesson/index.ts` の `maxMatchTriesPerName` と `private.rate_ok`。**確認済み**：氏名別20回/時（送信元を問わない）とIP別60回/時の制限。**未確認**：本番妨害・DB側詳細。**再現計画**：隔離テスト環境で異なる送信元から同一氏名への照合を繰り返し、本人の次回照合と429を確認。**影響（条件付き）**：第三者による一時的な予約妨害。**Claude指示**：総当たり対策を弱めず、段階的遅延・複合キー・本人救済策を比較して承認後に修正。**文面前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください。お急ぎの場合はお問い合わせください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗後のUI状態不一致**。対象：`frontend/src/components/tools/TunerMetronome.tsx:114-138`。**確認済み**：非同期開始の成功前に`setToneOn(true)`/`setMetroOn(true)`を実行する経路。**未確認**：実機での再現。**再現計画**：AudioContextの開始拒否・遅延・連打を注入し実音、ボタン、ariaを照合。**影響（推測）**：無音なのに停止表示。**Claude指示**：starting/playing/errorを分離し、失敗時offへ復帰するテストを追加。**文面前→後（提案）**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視・解消判定

- **ORDER-NEW-001**：`ServiceOrderForm.tsx:288-297` はfinallyなしだが、通常のfetchエラーは`orders/submit.ts`でcatchされるため「通常通信エラーで必ず送信中固定」とは断定しない。予期しないreject注入で検証。文面「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。
- **未解決・未検証を継承**：共有URLのquery保持、PDF取得失敗のworkflow継続、ヘッダーのキーボード・フォーカス、講師検索件数、メトロノーム拍通知、管理画面の操作数・誤操作、ボタン/フォーム/モーダル/エラー統一、料金・納期・JPY/USD・6言語、通知・メール・予約・Apple Calendar・添付機能の廃止。上位5件から外れたことは解消を意味しない。
- **解消**：今回新たに解消を認定した課題なし。前回からmain変更なし。
- **変更範囲**：監査ブランチの本ファイルのみ更新。main・本体コード・他ファイル・本番環境・PR #91のマージは変更しない。

---

# 最新監査サマリー（2026-12-08 09:17 JST）

**新規の問題1件（レッスン案内の時間帯と確定予約仕様の不一致疑い）。** 最新main `e8d0103f8d500facc588ce362354c0b5794ba81a`。比較基準 `2cad66ce37bf51d5d36f5d22eae4bc3d957f77f3` から7コミット・24ファイル変更（GitHub compare）。前回08:19のmain完全SHAが記録されていないため、直近1時間の厳密な差分は未確定。新しい2コミットはレッスン・録音の案内文を6言語で改定し、キャンセル規定・宅録・リテイク・利用条件を追記。今回の監査はGitHub上のmain、CLAUDE.md、UI仕様、辞書、申込・音声・本人照合コードを取得して実施。公開画面実操作、スマホ/PC実機、ビルド/E2E、本番Supabase/Stripe/メール/Apple Calendar連携は未検証。以下の再現手順はテスト計画であり、実施済みではない。

## 重要度上位5件（確認済みと推測を区別）

1. **COPY-20261208-001｜高・新規｜レッスン案内の受付時間が確定予約仕様と不一致の疑い**。対象：`frontend/src/data/dictionaries/ja.ts:440`、`frontend/src/data/dictionaries/en.ts:436` と他4言語、予約フォームの時間帯設定、`docs/lessons/`。**確認済み**：公開用辞書に「時間：9時〜22時」、英語に「Hours: between 9:00 and 22:00」。**確定仕様との照合**：運営者の予約時間帯は10:00〜22:00（会話での確定事項）。GitHub上の予約実装・文書が後日9時開始へ変更されたかは未確認。**再現計画**：6言語のレッスンページを開き、9:00枠を予約カレンダーから選べるか、予約APIの許容範囲を照合。**影響（条件付き）**：9時の予約ができると誤認し問い合わせ・離脱。**Claude指示**：予約仕様と運営者の最新決定を照合し、10時開始が現行なら6言語辞書を統一、表示と予約可能時間の契約テスト追加。仕様を無断変更しない。**文面前→後（提案）**：「時間：9時〜22時の間で、1回1時間が基本です」→「予約可能時間：10時〜22時（1回60分）。空き時間は予約画面でご確認ください」。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態照合**。対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、楽譜公開導線。**確認済み（過去監査の証拠を継承）**：333版の一次仕分けで優先27版・要確認277版・公有の可能性29版。これは権利承認ではない。**未確認**：各PDFの配布適法性と実公開状態。**再現計画**：優先27版の実PDF、版・編者・出版年・出典・国別保護期間と公開リンクを突合。**影響（条件付き）**：権利者からの削除要求、信用・法的リスク。**Claude指示**：版単位の証拠表を作成し、運営者・専門家の判断なしに権利ステータスや公開設定を変更しない。**文面前→後**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典をご確認ください）」。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deploy未確認**。対象：`.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts:107-111`。**確認済み**：本人照合のIP/氏名単位の回数制限コードがmainに存在。**未確認**：本番DB migration・Function反映。**再現計画**：Actions履歴と本番DB/Functionのバージョンを読み取り専用で突合。**影響（条件付き）**：予約・管理保存の失敗、セキュリティ修正の未反映。**Claude指示**：適用済/未適用/不明を証拠で分類、無承認deploy禁止。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。再度お試しください」。

4. **LESSON-20261208-002｜高・継続｜氏名別回数制限のロックアウト誘発リスク**。対象：`supabase/functions/lesson/index.ts:107-111`、`private.rate_ok`。**確認済み**：IP別制限に加え氏名別の試行制限を呼び出す。**未確認**：本番での第三者妨害、DB実装の細部。**再現計画**：テスト環境で異なるIP相当から同一氏名へ連続照合し、正規ユーザーの復帰と429応答を検証。**影響（条件付き）**：本人の予約妨害。**Claude指示**：総当たり対策を維持し、短いクールダウン・複合キー・本人救済策を比較して承認後に変更。**文面前→後**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗後の表示不整合**。対象：`frontend/src/components/tools/TunerMetronome.tsx:114-138`。**確認済み**：`setToneOn(true)`/`setMetroOn(true)`が非同期開始完了前に呼ばれる。**未確認**：実機再現。**再現計画**：AudioContext.resumeの拒否・遅延を注入し実音/ボタン/ariaの整合性を検証。**影響（推測）**：無音でも停止ボタン表示。**Claude指示**：starting/playing/errorを分離、失敗時offに戻しテスト追加。**文面前→後**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 今回の改善と継続監視

- **改善をコード上で確認**：`frontend/src/data/dictionaries/ja.ts:456-459, 501-511, 676-678` に前日までの無料キャンセル・振替、当日半額、録音リテイク2回、48kHz/24bit WAV、商用利用可・クレジット任意を追加。英語辞書にも対応記述あり。6言語の全文品質・法務整合性は未検証。キャンセル料金の具体的な精算手順や当日キャンセル後の残額返金は実運用確認が必要。文面改善提案：「当日のキャンセルは、レッスン料金の半額を申し受けます」→「当日のキャンセル料はレッスン料金の50%です。事前決済済みの場合の返金方法は個別にご案内します」（運営者承認後）。
- **申込フォームの継続課題を精査**：`ServiceOrderForm.tsx:288-297` の `handleSubmit` にはfinallyがないが、呼出先 `frontend/src/lib/orders/submit.ts:67-85` は通常のfetch失敗をcatchして `status:error` を返す。したがって「通常の通信エラーで必ず送信中固定」とは断定できず、過去の指摘を**限定的な例外・防御不足**に修正。payload生成や予期せぬ例外での復帰を検証する。別経路 `handlePay` はfinallyを持つ。文面前→後：「送信中…」（例外で残る可能性）→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。
- **継続未解決・未検証**：`SHARE-20261208-001` 共有URLのquery保持、`SCORE-NEW-002` PDF取得失敗時のworkflow停止、`NAV-20261207-001` ヘッダーのキーボード導線、`TEACH-NEW-001` 講師件数、`AUDIO-NEW-002` 拍通知、管理画面の操作数・誤操作防止、フォーム/モーダル/エラー統一、料金・納期・通貨・6言語、通知/メール/予約/Apple Calendar/添付機能廃止。上位5件から外れたことは解消を意味しない。
- **検証の限界**：公開・プレビューのブラウザ実操作、実機アクセシビリティ、ビルド・E2E、本番連携は未実施。確認済みのコード事実と実障害・推測を区別。監査用ブランチの本ファイルのみ更新し、本体コード・main・他ファイル・本番環境・PRマージには触れない。

---

# 最新監査サマリー（2026-12-08 08:19 JST）

**新規の問題なし（今回確認した差分・コード範囲）。** 比較基準 `2cad66ce37bf51d5d36f5d22eae4bc3d957f77f3` からmainは5コミット・24ファイル変更で07:21監査と同じファイル一覧。比較基準 `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` からmainは41コミット先行。比較APIはheadの完全SHAを返さないため同一コミットの厳密な証明は未実施。CLAUDE.md、法務監査、UI仕様、申込フォーム、音声ツール、共有、Supabase workflow/lessonを再確認。今回取得したblob: `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md` 67d26250、`supabase/functions/lesson/index.ts` f4caf37e、`frontend/src/components/orders/ServiceOrderForm.tsx` 19030362、`frontend/src/components/tools/TunerMetronome.tsx` 8ef1c290、`.github/workflows/supabase-deploy.yml` 369bea2b、`frontend/src/components/layout/ShareButtons.tsx` 86f00fb5、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` 78427af2。公開・プレビューの実操作、実機、ビルド/E2E、本番連携は未検証。以下の再現手順はテスト計画。

## 重要度上位5件

1. **RIGHTS-20261208-001｜最優先・継続**：333版の権利・公開状態。対象 `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、`docs/score-acquisition/rights-triage.md`。**確認済み**：前回監査の法務資料で333版pending、優先27版、旧サイト由来147版の出典不明が記録。**未確認**：個々のPDFの権利と実公開。**再現計画**：優先27版の出典、版、出版年、公開URL、配信国を照合。**影響（条件付き）**：権利侵害申立て・信用毀損。**Claude指示**：版単位の証拠表を作り、法務専門家・運営者承認なしに公開や権利状態を変更しない。**文面前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

2. **OPS-001｜最優先・継続**：Supabase本番migration/deploy。対象 `.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts`。**確認済み**：workflowと本人照合制限コードが存在。**未確認**：本番適用状態。**再現計画**：Actions履歴と本番migration/Functionバージョンを読み取り専用で比較。**影響（条件付き）**：予約・保存失敗や保護策未反映。**Claude指示**：適用済/未適用/不明を証拠付きで分類、無承認deploy禁止。**文面前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

3. **LESSON-20261208-002｜高・継続**：氏名別照合制限のロックアウト可能性。対象 `supabase/functions/lesson/index.ts`。**確認済み**：前回のコード検査で同一氏名20回/時の制限。**未確認**：攻撃・本番障害。**再現計画**：テスト環境で異なる送信元から同一氏名に上限まで試行し正規利用者の応答を確認。**影響（条件付き）**：第三者による利用妨害。**Claude指示**：防御を弱めずIP・本人・段階的遅延を比較、6言語の復帰案内とテストを追加。**文面前→後（提案）**：「操作できません」→「確認回数が上限に達しました。時間をおいて再度お試しください。お急ぎの場合はお問い合わせください」。

4. **ORDER-NEW-001｜高・継続**：申込通信例外時の送信状態復帰。対象 `frontend/src/components/orders/ServiceOrderForm.tsx`。**確認済み**：前回監査でawait後の解除にfinallyなし。**再現計画**：submitOrder reject注入、ボタン復帰・入力保持・重複送信を検証。**影響（推測）**：送信中固定。**Claude指示**：try/catch/finally、再試行、異常系テスト。**文面前→後（提案）**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **AUDIO-NEW-001｜高・継続**：音声開始失敗時のUI不整合。対象 `frontend/src/components/tools/TunerMetronome.tsx`。**確認済み**：前回監査で開始成功前のplaying表示更新、catchでoffへ戻さない経路。**再現計画**：AudioContextのreject/遅延と連打を注入し音と表示を照合。**影響（推測）**：無音なのに停止表示。**Claude指示**：pending/playing分離、失敗時off復帰、異常系テスト。**文面前→後（提案）**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視

共有URLのクエリ保持、PDF取得失敗の握りつぶし、キーボード/フォーカス、講師検索件数、管理画面の操作数と誤操作、ウィジェット・フォーム・モーダル統一、料金・納期・JPY/USD・6言語、通知/メール/予約/Apple Calendar/添付廃止、セキュリティ・テスト不足は**未解決または未検証**として継承。今回上位5件から外れたことは解消ではない。コード上の懸念と本番障害は区別する。main、本体コード、他ファイル、本番環境、PR #91のマージには触れない。

---

# 最新監査サマリー（2026-12-08 07:21 JST）

**新規の問題なし（今回確認した差分・コード範囲）。** 前回06:19監査と同じ比較基準 `2cad66ce37bf51d5d36f5d22eae4bc3d957f77f3` からmainは **5コミット・24ファイル変更**。前回記録と変更ファイル一覧が一致するため、新たな差分は確認されない。ただし前回mainの完全SHAが記録されておらず、厳密な同一コミット証明ではない。CLAUDE.md（blob `c31c5f6b`）、UI仕様、法務監査資料、レッスン照合、申込、音声、共有、PDF取得workflowをmainから再取得。公開・プレビュー画面の実操作、スマホ/PC実機、ビルド/E2E、Actions・本番Supabase/Stripe/メール/Apple Calendarは未検証。以下の再現手順は実施済みではなくテスト計画。

## 重要度上位5件

1. **RIGHTS-20261208-001｜最優先・継続｜333版の権利・公開状態の証拠不足**。対象：`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md:23-29`、`docs/score-acquisition/rights-triage.md`、楽譜公開導線。**確認済み**：法務監査資料は333版すべてpending、優先27版、旧サイト移行147版の出典欠落を記録。**未確認**：個々のPDFの権利・配布国・実公開状態。**再現計画**：優先27版のPDF、版・出版年・浄書者・出典・配信先を公開URLと突合。**影響（条件付き）**：削除請求、信頼毀損、法的リスク。**Claude指示**：版/ファイル単位の証拠表と公開状態を作成、法務専門家確認と運営者承認なしに権利状態や公開を変更しない。**文面前→後（提案）**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。

2. **OPS-001｜最優先・継続｜Supabase本番migration/deploy状況未確認**。対象：`.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts:107-114`。**確認済み**：照合にはIP別上限と氏名別20回/時のrate_okがある。**未確認**：本番DB・Functionへの反映、適用migration一覧。**再現計画**：Actionsと本番のバージョンを読み取り専用で照合。**影響（条件付き）**：予約失敗やセキュリティ変更未反映。**Claude指示**：適用済/未適用/不明を証拠付きで区分、無承認deploy禁止。**文面前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

3. **LESSON-20261208-002｜高・継続｜氏名別の照合上限による正規利用者のロックアウト可能性**。対象：`supabase/functions/lesson/index.ts:25-27,107-114`。**確認済み**：同一氏名20回/時、送信元を問わないrate_ok。**未確認**：実際の妨害とDB側の詳細。**再現計画**：テスト環境で異なる送信元から同一氏名20回を試行し正規利用者の次回応答を確認。**影響（条件付き）**：第三者による予約妨害。**Claude指示**：IPと氏名の複合キー、段階的制限、本人の復帰導線を比較し仕様変更は承認後。**文面前→後（提案）**：「操作できません」→「確認回数が上限に達しました。しばらくして再度お試しください。お急ぎの場合はお問い合わせください」。

4. **ORDER-NEW-001｜高・継続｜申込通信例外で送信中のまま残る可能性**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:290-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` にfinallyなし。**再現計画**：submitOrder rejectを注入し、ボタン復帰・入力保持・二重送信を検証。**影響（推測）**：送信不能、重複申込。**Claude指示**：try/catch/finally、失敗時の入力保持と再試行、異常系テスト。**文面前→後（提案）**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜音声開始失敗後の表示不整合**。対象：`frontend/src/components/tools/TunerMetronome.tsx:89-93,119-138`（blob `8ef1c290`）。**確認済み**：再生開始awaitの成功前に`setToneOn(true)` / `setMetroOn(true)`、catchは`setFailed(true)`のみ。**再現計画**：AudioContext開始をreject/遅延させ、ボタン・aria・実音の状態を照合。**影響（推測）**：無音でも停止表示。**Claude指示**：pending/playing分離、失敗時off復帰、連打・遅延・拒否テスト。**文面前→後（提案）**：「停止」（無音時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 継続監視・今回の判断

- **SHARE-20261208-001**：`frontend/src/components/layout/ShareButtons.tsx:21-26` はhashだけ削除しqueryを保持。機密パラメータが実際に存在するかは未確認。共有可能なqueryの許可リストを推奨。文面「リンクをコピー」→「公開ページのリンクをコピー」。
- **SCORE-NEW-002**：`.github/workflows/score-migrate.yml:72-76` に`gh release download ... || echo "download failed"`が残る。後続check-catalogが必ず失敗するか未確認。失敗時にworkflowを停止するテストが必要。文面「download failed」→「PDF取得失敗：カタログ更新を停止しました」。
- **NAV-20261207-001** キーボード/フォーカス、**TEACH-NEW-001** 講師検索件数、**AUDIO-NEW-002** 拍通知、管理画面操作数、ウィジェット/フォーム/モーダル統一、料金・納期・JPY/USD・6言語、通知/メール/予約/Apple Calendar/添付廃止は継続未検証。上位5件から外れたことは解消ではない。
- **仕様との照合**：`CLAUDE.md`はdocsを正本とし、承認済みUIはフォーカス・キーボード・コントラストを要求。法務資料は楽譜利用条件・権利者窓口の追加を報告するが、実画面・実機での成功は未確認。前回からの解消を新たに認定する根拠はない。
- **変更範囲**：監査ブランチの本ファイルのみ上書き。main・本体コード・他ファイル・本番環境・PRマージには触れない。

---

# 最新監査サマリー（2026-12-08 06:19 JST）

**新規の問題1件（本人照合のロックアウト誘発リスク）。** 前回05:22のmain `2cad66ce37bf51d5d36f5d22eae4bc3d957f77f3` から **5コミット・24ファイル変更**。今回の差分は法務監査資料、ブランド名の設定集約、楽譜利用条件の6言語ページ、レッスン照合の回数制限、各種文言・レイアウト。main完全SHAはcompareのhead_commitが返らないため未取得。CLAUDE.mdと法務監査資料、ブランド移行計画、レッスンEdge Function、楽譜利用条件ページ、フッター、申込・共有コードを取得。公開画面の実操作、スマホ/PC実機、ビルド/E2E、Actions・本番Supabase/Stripe/メール/Apple Calendarは未検証。再現手順はテスト計画であり実行済みではない。

## 重要度上位5件

1. **LESSON-20261208-002｜高・新規｜氏名単位の照合制限で第三者が本人を締め出せる可能性**。対象：`supabase/functions/lesson/index.ts` の `maxMatchTriesPerName` と `private.rate_ok(name:...)`。**確認済み**：IP単位60回/時に加えて同一氏名20回/時（送信元を問わず）をverify/request双方に適用する実装。資料 `docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md` も本人が1時間照合不能になる副作用を記載。**未確認**：mainの本番deploy状況、DBのrate_ok仕様、実際の妨害。**再現計画**：テスト環境で同一氏名に別IP相当の20回照合を送り、正規利用者の21回目が429となるか確認。**影響（条件付き）**：氏名を知る第三者による予約妨害・サポート負荷。**Claude指示**：回数制限は維持しつつ、本人を長時間締め出しにくい設計（IP/端末と氏名の複合キー、段階的遅延、短いクールダウン、本人確認の別手段）を比較提案し、仕様変更は承認後。429の復帰時間を示す6言語UIと異常系テストを追加。**文面前→後（提案）**：「操作できません」→「確認の試行回数が上限に達しました。しばらく時間をおいて再度お試しください。お急ぎの場合はお問い合わせください」。既存の照合総当たりリスクへの防御追加自体は改善だが、本番反映は未確認。

2. **RIGHTS-20261208-001｜最優先・継続｜楽譜333版の権利・公開状態の照合**。対象：`docs/score-acquisition/rights-triage.md`、`docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md`、`frontend/src/app/[locale]/legal/scores/page.tsx`、楽譜公開導線。**確認済み**：法務資料は333版がpendingで、優先27版・旧サイト由来147版の出典確認を求め、利用条件ページが新設されたと記載。**未確認**：個別PDFの権利、公開状態、地域別適法性、実画面。**再現計画**：優先27版の出典/編者/出版年/国別保護期間と公開PDFを照合。**影響（条件付き）**：削除要求・信頼毀損・法的リスク。**Claude指示**：公開状態と版・ファイル単位の証拠表を作成し、法務専門家と運営者の承認なく権利ステータスや公開状態を変更しない。新しい利用条件ページの6言語表記とリンクを検証。**文面前→後**：「権利確認済みの楽譜」→「公開中の楽譜（版・出典情報をご確認ください）」。**改善**：利用条件・権利者向け窓口の追加はコード上確認済み。これだけで権利問題が解決したとは判断しない。

3. **OPS-001｜最優先・継続｜Supabase本番migration/deploy適用状況が未確認**。対象：`.github/workflows/supabase-deploy.yml`、`supabase/functions/lesson/index.ts`。**確認済み**：既存の手動migration/deploy方式と今回の照合制限コード。**未確認**：本番DBのmigrationとEdge Function反映。**再現計画**：Actions履歴とDB/Functionのデプロイバージョンを読み取り専用で突合。**影響（条件付き）**：予約や管理保存の失敗、照合制限が本番未適用の可能性。**Claude指示**：適用済/未適用/不明を証拠で整理し、承認なしにpush/deployしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

4. **ORDER-NEW-001｜高・継続｜申込フォームの通信例外時の復帰不足**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx` の `handleSubmit`。**確認済み（前回から継承、今回ファイル再取得）**：`setSubmitting(true)` と `await submitOrder` 後の解除にfinallyがない経路。**再現計画**：通信rejectを注入して送信中解除、入力保持、再送・二重送信防止を検証。**影響（推測）**：送信中固定。**Claude指示**：try/catch/finallyと再試行・入力保持、異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **AUDIO-NEW-001｜高・継続｜再生失敗後のUI状態不一致**。対象：`frontend/src/components/tools/TunerMetronome.tsx`。**確認済み（前回監査から継承）**：開始完了前の再生状態更新、catchが失敗表示のみ。**未確認**：最新の実機再現。**再現計画**：AudioContext.resumeのreject・遅延・連打で表示/aria/実音を照合。**影響（推測）**：無音なのに「停止」表示。**Claude指示**：pending/playing分離、失敗時off復帰、テスト追加。**文面前→後**：「停止」（失敗時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

## 差分・継続監視

- **今回の改善**：ブランド名は `frontend/src/data/brand.ts` に集約。改名候補「SONG & ARIA」は未承認・商標調査中で、現行名SONARIAは維持。新しい楽譜利用条件ページと6言語辞書、フッターリンクを確認。法務監査資料にはCookie同意管理（CMP）未導入、旧サイト移行版の出典欠落、npm audit未実施も記載。**新しいページが本番配信されたことは未確認**。
- **引き継ぎ**：`SHARE-20261208-001` 共有URLのクエリ無条件保持（今回も `ShareButtons.tsx` で確認）、`SCORE-NEW-002` PDF取得失敗を `|| echo` で握りつぶす可能性、`NAV-20261207-001` キーボード導線、`TEACH-NEW-001` 講師件数不一致、`AUDIO-NEW-002` 拍通知、管理画面操作数、料金・納期・JPY/USD・6言語・通知・メール・予約・Apple Calendar・添付廃止、セキュリティ・テスト不足は未解決/未検証として継続。上位5件から外れたことは解消を意味しない。
- **確認範囲の限界**：今回の画面・法務変更の公開実表示、アクセシビリティ、全6言語の文章校正、管理画面の操作数、申込・決済・通知のE2Eは未検証。コード上の確認と実際の障害を混同しない。
- **変更範囲**：監査ブランチの本レポートだけ更新。main、本体コード、他ファイル、本番環境、PR #91のマージは変更しない。

---

# 最新監査サマリー（2026-12-08 05:22 JST）

**新規の問題1件（権利確認の運用リスクを新規登録）、継続4件。** 最新mainは `2cad66ce37bf51d5d36f5d22eae4bc3d957f77f3`。前回04:20レポートはmain完全SHAを残していないため、直近1時間の正確な差分は確定できない。確認可能な基準 `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` からは36コミット先行。GitHub compareのファイル一覧は300件までの表示であるため全変更ファイル数の断定を避ける。確認できた追加変更は `docs/score-acquisition/rights-triage.md` / `.json`（権利一次仕分け）、`frontend/package-lock.json`、作品別OG画像群、CIと楽譜移行workflow。CLAUDE.mdと承認済みUI仕様を照合。公開・プレビューの実操作、スマホ/PC実機、ビルド・E2E、Actionsの実行成否、本番Supabase/Stripe/メール/Apple Calendarは未検証。以下の再現手順は実施済みではなく検証計画。

## 重要度上位5件

1. **RIGHTS-20261208-001｜最優先・新規｜権利一次仕分けで要確認の版が多数ある**。対象：`docs/score-acquisition/rights-triage.md` / `.json`、`frontend/src/data/scores/catalog.json`、公開PDF導線。**確認済み**：新しい仕分け表は計333版のうち「要確認（優先）」27、「要確認」277、「公有の可能性が高い」29と記録し、「承認ではない」「rights.statusは変更していない」と明記。優先例にクライスラー、シベリウス、現代浄書版がある。**未確認**：個別PDFの権利、実際の公開・配布可否、地域制限。**再現計画**：優先27版の実PDF、出典、編者、出版年、配信先国と現行の公開導線を照合し、許諾根拠のない配布を抽出。**影響（条件付き）**：権利未確認版の再配布による削除要求・信用毀損・法的リスク。**Claude指示**：仕分けを承認扱いせず、地域別・版別の証拠と公開状態を一覧化。法務判断や公開停止は運営者に提案し承認なしに変更しない。UIは出典・版情報を明示し、未確認版に「権利確認済み」と表示しない。**文面前→後（提案）**：「ダウンロード」→「楽譜をダウンロード（版・出典を確認）」、権利確認未了の管理表示は「要確認：出典・版の権利を確認してください」。**注意**：新規なのは仕分けによる監査指摘であり、今回新たに違法配布が発生したと断定しない。

2. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象：`.github/workflows/supabase-deploy.yml` の `Show pending migrations` / `Apply migrations`。**確認済み**：手動workflowに`migration list`と`db push`がある。**未確認**：本番適用履歴。**再現計画**：Actionsと本番DB migration一覧を読み取り専用で照合。**影響（条件付き）**：未適用なら予約・管理保存失敗。**Claude指示**：適用済／未適用／不明を証拠で分類し無承認push禁止。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

3. **ORDER-NEW-001｜高・継続｜申込フォームの送信例外時に復帰しない**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx` の `handleSubmit`。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`でcatch/finallyがない（mainで再取得）。**再現計画**：submitOrderをrejectさせ入力保持・ボタン再有効化・二重送信防止を検証。**影響（推測）**：送信中のまま固定。**Claude指示**：try/catch/finally、再試行可能なエラー表示、入力保持、異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

4. **AUDIO-NEW-001｜高・継続｜再生失敗時のUI不整合**。対象：`frontend/src/components/tools/TunerMetronome.tsx` の`run`/`toggleTone`/`toggleMetro`。**確認済み**：`setToneOn(true)` / `setMetroOn(true)`がawait start成功より先、catchは`setFailed(true)`のみ（mainで再取得）。**再現計画**：AudioContext.resumeをrejectさせ、ボタン/aria/実音を比較。**影響（推測）**：無音なのに停止表示。**Claude指示**：pendingとplayingを分離、失敗時offへ復帰、連打/拒否/遅延テスト。**文面前→後**：「停止」（失敗時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

5. **SCORE-NEW-002｜高・継続｜PDF取得失敗をworkflowが握りつぶす可能性**。対象：`.github/workflows/score-migrate.yml` の`Check catalog`。**確認済み**：`gh release download ... || echo "download failed: $tag/$name"`が残る（mainで再取得）。**未確認**：後続`check-catalog.mjs`が必ず異常終了するか。**再現計画**：ダウンロード失敗を注入してコミット前の停止を検証。**影響（条件付き）**：PDF未取得のまま検査が進む可能性。**Claude指示**：ダウンロード失敗を必ず非ゼロ終了にし、失敗ファイルと原因を報告、CI回帰テスト。**文面前→後**：「download failed」→「PDF取得失敗：カタログ更新を停止しました（対象・原因を確認してください）」。

## 差分と継続監視

- **新しい権利一次仕分け**は法務リスクの可視化として前進。ただし「公有の可能性が高い」29版も正式承認ではない。CLAUDE.mdはdocs正本を優先し、権利ステータス変更・本番公開を人間承認事項と定義。UI仕様文書の古い「approved以外公開不可」とCLAUDE.mdに記載の後日決定「pending公開可」には文書間差異がある。最新の確定決定を尊重しつつ、配布の適法性と表示の正確性を別途確認する。
- **SHARE-20261208-001** 共有URLのクエリ無条件保持、**NAV-20261207-001** ヘッダーのキーボード導線、**TEACH-NEW-001** 講師検索件数条件差、**AUDIO-NEW-002** 停止後拍タイマーは継続。今回上位5件から外れたことは解消を意味しない。
- **横断監視**：一般利用者・生徒・講師のスマホ/PC導線、フォーム/モーダル/エラーの統一、管理画面操作数、料金・納期・JPY/USD・6言語、通知・メール、予約・Apple Calendar、添付機能、セキュリティとテスト不足は未検証・未解決を引き継ぐ。申込フォームに`scoreFiles`と`uploading`が現存することを確認したが、添付機能撤去の最終仕様と対象範囲の精査が必要。実際の仕様違反はこの点だけでは断定しない。
- **変更範囲**：監査用ブランチの本レポートのみ上書き。main、本体コード、他ファイル、本番環境、PR #91のマージは変更しない。

---

# 最新監査サマリー（2026-12-08 04:20 JST）

**新規の問題なし（今回確認した差分・コード範囲）。** 前回03:16のレポートはmainが02:16時点から2コミット・300ファイル変更と記録。現在、基準SHA `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` からmainへの比較は **4コミット、300ファイル**（作品OG画像298件、その他2件）。前回03:16のmain完全SHAがレポートに記録されていないため、**前回からの正確な追加コミット数は確定できない**。確認した非画像変更は `.github/workflows/ci.yml`、`.github/workflows/score-migrate.yml`。CLAUDE.mdと承認済みUI仕様を照合し、主要な既存課題の関連コードを再取得。公開・プレビュー実操作、スマホ/PC実機、ビルド・E2E・Actions実行結果、本番Supabase・Stripe・メール・Apple Calendarは未検証。以下の再現手順は実施済みではなくテスト計画。

## 重要度上位5件（コード上の事実／条件付き影響）

1. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml` の `Show pending migrations` と `Apply migrations`。**確認済み**：手動の `supabase migration list` / `db push` 定義。**未確認**：本番DBの適用履歴。**再現計画**：Actions実行ログとDB migration履歴を読み取り専用で突合。**影響（条件付き）**：未適用なら予約・管理保存が失敗し得る。**Claude指示**：適用済／未適用／不明を証拠付き分類し、承認なしのpushをしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **AUDIO-NEW-001｜高・継続｜再生失敗時のUI不整合**。対象 `frontend/src/components/tools/TunerMetronome.tsx` の `run`、`toggleTone`、`toggleMetro`（今回blob `c02beb78`）。**確認済み**：非同期 `start` 完了前に `setToneOn(true)` / `setMetroOn(true)`、catchは `setFailed(true)` のみ。**再現計画**：AudioContext.resumeをrejectさせ、音声・ボタン・ariaの整合性を検証。**影響（推測）**：無音なのに「停止」表示。**Claude指示**：pending/playing分離、失敗時off復帰、遅延・連打・拒否のテスト。**文面前→後**：「停止」（失敗時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。**改善確認**：onBeatタイマーは前回より明示的なclearTimeoutを持つが、停止直後の全経路でクリアされるかは未確認。

3. **ORDER-NEW-001｜高・継続｜申込フォーム通信例外時の復帰**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx` の送信処理。**確認済み（前回から継承）**：一部の `await submitOrder` 経路で `setSubmitting(false)` にfinallyがない。**再現計画**：通信をrejectさせ、入力保持・送信中解除・再試行を検証。**影響（推測）**：送信中のまま操作不能。**Claude指示**：try/catch/finallyと二重送信防止、異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

4. **SHARE-20261208-001｜中〜高・継続｜共有URLのクエリ無条件保持**。対象 `frontend/src/components/layout/ShareButtons.tsx` の `current()`。**確認済み**：hashのみ削除、クエリは全保持。**未確認**：機密クエリを使う公開導線の有無。**再現計画**：`?token=TEST_SECRET&filter=violin` で共有URLを確認。**影響（条件付き）**：秘密値がURLにある場合は外部共有。**Claude指示**：ページ別の公開クエリ許可リスト、認証・管理・決済・申込完了画面の共有除外、URL回帰テスト。**文面前→後**：「リンクをコピー」→「公開ページのリンクをコピー」（安全なURLのみ）。

5. **SCORE-NEW-002｜高・継続｜PDF取得失敗の扱い**。対象 `.github/workflows/score-migrate.yml` の `Check catalog`。**確認済み**：`gh release download ... || echo "download failed"` が現在も存在。**未確認**：後続 `check-catalog.mjs` が必ず失敗するか。**再現計画**：ダウンロード失敗を注入し、コミット前にworkflowが失敗するか検証。**影響（条件付き）**：未取得PDFを検査しないままカタログ更新する恐れ。**Claude指示**：取得失敗時は即停止、対象と原因をログに記録、異常系CIテスト。**文面前→後**：「download failed」→「PDF取得失敗：対象ファイルの検査を中断し、カタログ更新を停止しました」。

## 差分評価と継続監視

- **新規の変更**：作品OG画像とCI・楽譜移行workflow。画像の視認性・容量・権利・多言語文字切れ・OGタグとの紐付け・SNSでの実表示は未検証。CIは6言語の出力、翻訳、SEO、広告/管理画面の公開除外等を検査する定義だが、実行成功は未確認。
- **既存の未解決事項**：ヘッダーのTab/Esc/フォーカス導線、講師検索の件数条件差、音声停止後の拍表示、一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・フォーム・モーダル・エラーの統一、管理操作数、料金・納期・JPY/USD・6言語、通知・メール、予約・Apple Calendar、添付廃止、セキュリティとテスト不足を引き継ぐ。新しい仕様違反は今回の確認範囲で立証していない。
- **監査上の制約**：CLAUDE.mdは仕様正本をdocsと指定。今回のUI仕様確認は `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` を中心に実施。サイトの公開・プレビュー画面は実操作未確認で、UIの改善・障害解消を断定しない。**main・本体コード・他ファイル・本番・PRマージは変更しない**。

---

# 最新監査サマリー（2026-12-08 03:16 JST）

**新規の問題なし（確認したコード範囲）。** 前回02:16のmain `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` から最新mainは **2コミット・300ファイル変更**。内訳は作品別OG画像 298件と `.github/workflows/ci.yml`、`.github/workflows/score-migrate.yml`。コード差分の中心はCI設定と楽譜移行後のシェアカード生成。**画像ファイルの実際の容量・見た目・メタデータ、公開画面でのOG表示、Actions実行成功は未確認**。画像が追加されたことと配信・SNS表示の成功は別。 `CLAUDE.md`（main、blob `6ea418fb`）、承認済みUI設計 `docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`、変更ワークフロー、OG生成スクリプト、関連UI、Supabase定義を再取得。実機・E2E・本番連携は未検証。以下の「再現」は未実施のテスト計画。

## 重要度上位5件（確認済み／推測を明示）

1. **OPS-001｜最優先・継続｜本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み**：手動のmigration list/db pushが定義。**未確認**：本番実行履歴とDB適用結果。**再現計画**：Actionsと本番migration履歴を読み取り専用で照合。**影響（条件付き）**：未適用なら予約・管理保存が失敗。**Claude指示**：適用済／未適用／不明を証拠付きで分類し、承認なしにpushしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **AUDIO-NEW-001｜高・継続｜音声開始失敗後の表示**。対象 `frontend/src/components/tools/TunerMetronome.tsx`。**確認済み**：再生状態を非同期開始の成功前に変更し、失敗時のcatchはエラー状態更新のみ（前回確認、今回同一関連コードを再取得）。**再現計画**：AudioContext.resumeをrejectさせ、表示・音声・aria状態を照合。**影響（推測）**：無音なのに停止表示。**Claude指示**：pending/playing分離、失敗時off復帰、連打/拒否テスト。**文面前→後**：「停止」（失敗時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

3. **ORDER-NEW-001｜高・継続｜申込通信例外の復帰不足**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder`→`setSubmitting(false)` にtry/finallyなし。**再現計画**：submitOrderをrejectさせ、入力保持・送信中解除・二重送信を検証。**影響（推測）**：送信中のまま操作不能。**Claude指示**：try/catch/finally、入力保持、失敗時再試行、異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

4. **SHARE-20261208-001｜中〜高・継続｜共有URLのクエリ保持**。対象 `frontend/src/components/layout/ShareButtons.tsx:21-25`（blob `fbd778c8`）。**確認済み**：hashのみ除外しqueryは保持。**未確認**：機密クエリ付き公開URLの存在。**再現計画**：`?token=TEST_SECRET&filter=violin` で共有URL確認。**影響（条件付き）**：機密値を含む場合に外部共有。**Claude指示**：公開検索条件の許可リスト、認証/管理/決済画面の共有除外、URLテスト。**文面前→後**：「リンクをコピー」→「公開ページのリンクをコピー」（安全なURLのみ）。

5. **SCORE-NEW-002｜高・継続｜PDFダウンロード失敗時の検査抜け**。対象 `.github/workflows/score-migrate.yml` の `Check catalog`、`frontend/scripts/check-catalog.mjs`。**確認済み**：更新後も `gh release download ... || echo "download failed"` が残る。**未確認**：PDF検査側が未取得ファイルを必ずエラーにするか、全経路の実行結果。**再現計画**：ダウンロードを故意に失敗させ、ワークフローがコミット前に失敗するか検証。**影響（条件付き）**：PDF実体を検査できないままカタログが進む恐れ。**Claude指示**：失敗時即停止または全ファイル取得確認、部分失敗のCIテスト。**文面前→後**：ログ「download failed」だけ→「PDF取得失敗：対象ファイルの検査を中断し、カタログ更新を停止しました」。

## 今回の変更と継続監視

- **新しい資産**：作品別OG画像 298件追加。 `tools/og/work_cards.py` は1200×630 JPEGを生成し、既存画像を上書きしない設計。**要検証**：画像の著作権・引用範囲、各言語タイトルの欠け、画像サイズ、OGタグとの紐付け、SNSクローラからの取得、プレビュー/本番のURL。画像の追加のみでUX/SEO改善が確定したとは扱わない。
- **CI**：`.github/workflows/ci.yml` の最新定義に6言語・静的出力・SEO・プレビューの検査あり。**未確認**：最新mainの実行結果。 `score-migrate.yml` は品質検査後に `Share cards` を実行し、画像をコミットする定義。ワークフロー成功は未検証。
- **NAV-20261207-001** ヘッダーのキーボード/フォーカス順、**TEACH-NEW-001** 講師検索候補件数と結果件数、**AUDIO-NEW-002** 拍通知タイマー、料金・納期・JPY/USD・6言語・通知/メール・予約/Apple Calendar・添付廃止・管理操作・アクセシビリティ・セキュリティは未解決または未検証として継続。今回変更範囲から新たな仕様違反は立証していない。
- **変更禁止の遵守**：監査ブランチのこのファイルのみ更新。main、本体コード、他ファイル、本番環境、PRマージには触れない。

---

# 最新監査サマリー（2026-12-08 02:16 JST）

**新規の問題なし（今回確認したコード範囲）。** 前回01:20のmain `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` と現行mainのGitHub compareは **identical（0コミット・0変更ファイル）**。CLAUDE.mdと承認済みUI基準、関連コードを再取得。過去の未解決課題は以下に全文引き継ぐ。公開・プレビュー画面の実操作、実機、ビルド、E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。再現手順は**テスト計画であり、実障害の発生を断定しない**。

## 重要度上位5件（確認済みと推測を区別）

1. **AUDIO-NEW-001｜高・継続｜再生失敗後のUI状態不一致**。対象：`frontend/src/components/tools/TunerMetronome.tsx:89-93,114-137`（blob `8ef1c290`）。**確認済み**：`setToneOn(true)`/`setMetroOn(true)` が非同期開始成功より先、`run` のcatchは `setFailed(true)` のみ。**再現計画**：AudioContext.resumeをrejectさせ、再生ボタン・aria状態と実際の音声を照合。**影響（推測）**：無音なのに「停止」が表示される。**Claude指示**：pending/playingを分離、成功後のみon、失敗時はoffに戻す。遅延・拒否・連打のUIテスト追加。**文面前→後**：「停止」（失敗時）→「再生」＋「音声を再生できませんでした。もう一度お試しください」。

2. **SHARE-20261208-001｜中〜高・継続｜共有URLのクエリ無条件保持**。対象：`frontend/src/components/layout/ShareButtons.tsx:21-25`（blob `fbd778c8`）。**確認済み**：URLからhashのみ除外しqueryはすべて保持。**未確認**：実際の秘密トークン付き公開URLの有無。**再現計画**：`?token=TEST_SECRET&filter=violin` でコピー・SNS共有先を確認。**影響（条件付き推測）**：トークン等を含む場合、外部共有で漏えい。**Claude指示**：ページ別に公開クエリのみ許可、管理・認証・決済・申込完了の共有UI除外、URL選別テスト追加。**文面前→後**：「リンクをコピー」→「公開ページのリンクをコピー」（安全なURLのみ）。

3. **OPS-001｜最優先・継続｜本番migration適用状況未確認**。対象：`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：手動ワークフローにmigration list/db pushが定義されている。**未確認**：本番適用履歴。**再現計画**：Actions実行結果と本番migration一覧を読み取り専用で突合。**影響（条件付き推測）**：未適用なら予約・管理保存に失敗する可能性。**Claude指示**：適用済／未適用／不明を証拠付き分類し、無承認の本番pushをしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

4. **ORDER-NEW-001｜高・継続｜申込送信例外時の復帰不足**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder`→`setSubmitting(false)` の経路にtry/finallyなし。他のカード送信経路にはfinallyあり。**再現計画**：submitOrderをrejectさせ、入力保持・二重送信・表示復帰を確認。**影響（推測）**：送信中表示が固定。**Claude指示**：try/catch/finally、再試行と二重送信防止、異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **NAV-20261207-001｜高・継続｜ヘッダーのフォーカス導線**。対象：`frontend/src/components/layout/SiteHeader.tsx:41-47,80-100`（blob `2a62efb1`）。**確認済み**：Esc時のボタン復帰とaria-expandedあり。開いたパネルへの明示的なフォーカス移動は確認できない。**再現計画**：320/375/1440px、6言語、Tab/Shift+Tab/Esc/スクリーンリーダー。**影響（推測）**：キーボード利用時に開いたメニューを見失う可能性。**Claude指示**：フォーカス順序と閉鎖後の復帰を検証、不要なトラップを避ける。**読み上げ前→後**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

## 継続監視・仕様照合

- **SCORE-NEW-002** PDF取得失敗時の品質検査、**TEACH-NEW-001** 講師検索候補件数と結果件数の条件差、**AUDIO-NEW-002** 停止後の拍通知タイマーは未解決・部分解消として継続。**MIC-20261207-001** マイク競合、**AUDIO-NEW-003** 開始停止競合は前回のコード上解消評価を維持（実機未検証）。
- 一般利用者・生徒・講師のスマホ/PC導線、ウィジェット/フォーム/モーダル/エラーの統一、管理画面操作、料金・納期・JPY/USD・6言語、通知・メール・予約・Apple Calendar・添付廃止・セキュリティを横断監視。今回のmain差分はゼロであり、新規仕様違反は立証していない。未実施の実操作や本番検証を完了と扱わない。
- **変更範囲**：監査用ブランチの本ファイルのみ上書き。main・本体コード・他ファイル・本番環境・PR #91のマージは変更しない。

---

# 最新監査サマリー（2026-12-08 01:20 JST）

**新規の問題なし（今回確認した差分とコード範囲）。** 前回00:15のmain `ac0ff3bd9bb1e1ca39dc079643f79cd28498b0d1` から最新main `c88e35a2cfe64c57120b1d23c0813cc8ed48978c` へ **3コミット・13ファイル変更**。チューナー／メトロノームの排他再生、均一クリック音、停止時の音量ランプ、広告枠と6言語辞書、音声テストの更新を確認。前回の未解決課題・監査履歴は以下に全文保持する。

確認対象：mainのCLAUDE.md（blob `6ea418fb`）、`TunerMetronome.tsx`（`8ef1c290`）、`auraAudio.ts`（`27d9f1af`）、`ShareButtons.tsx`（`fbd778c8`）、`ServiceOrderForm.tsx`（`19030362`）、`supabase-deploy.yml`（`369bea2b`）、`auraAudio.test.mjs`（`8c3b189f`）、チューナーページと広告設定。CLAUDE.mdにより確定仕様の正本はdocs配下。前回の承認済み仕様照合結果を継承。公開・プレビュー画面の実操作、ビルド、E2E、実機、Actions実行結果、本番Supabase/Stripe/メール/Apple Calendarは未確認。以下の再現手順は**未実施のテスト計画**であり、実障害の発生を断定しない。

## 重要度上位5件

1. **AUDIO-NEW-001｜高・継続｜音声再生失敗後のUI不整合**。対象：`frontend/src/components/tools/TunerMetronome.tsx` の `run`、`toggleTone`、`toggleMetro`。**確認済み**：`setToneOn(true)` / `setMetroOn(true)` が非同期 `start` 成功前に実行され、catchは `setFailed(true)` のみ。**再現計画**：AudioContext.resumeをrejectさせ、ボタン・aria状態・音声の一致を確認。**影響（推測）**：無音のまま停止ボタンを表示。**Claude指示**：pendingとplayingを分離し、成功時のみon、失敗時はoffに戻し、連打・遅延・失敗のUIテストを追加。**文面前→後**：「停止」（再生失敗時）→「音声を再生できませんでした。もう一度お試しください」（操作は「再生」に復帰）。

2. **SHARE-20261208-001｜中〜高・継続｜共有URLの無条件クエリ保持**。対象：`frontend/src/components/layout/ShareButtons.tsx` の `current()`。**確認済み**：`window.location.href` からhashのみ削除し、queryはすべて保持。**未確認**：実際に秘密クエリを使う公開導線の有無。**再現計画**：`?token=TEST_SECRET&filter=violin` でSNS/コピー共有を試す。**影響（条件付き推測）**：機密パラメータが存在すれば外部流出。**Claude指示**：公開検索条件のみ許可リストで保持、認証・決済・管理・申込完了の共有導線を除外、回帰テスト追加。**文面前→後**：「リンクをコピー」→「公開ページのリンクをコピー」（安全なURL生成後）。

3. **OPS-001｜最優先・継続｜Supabase本番migration適用状況未確認**。対象：`.github/workflows/supabase-deploy.yml` の `Show pending migrations` と `Apply migrations`。**確認済み**：手動承認付きでmigration listとdb pushを実行する定義。**未確認**：本番適用結果。**再現計画**：Actions履歴と本番migration一覧を読み取り専用で突合。**影響（条件付き推測）**：未適用なら予約・管理保存が失敗。**Claude指示**：適用済／未適用／不明を根拠付きで分類し、無承認の本番pushをしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

4. **ORDER-NEW-001｜高・継続｜申込フォーム送信例外時の復帰不足**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx` の `handleSubmit`。**確認済み**：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` で当該経路にtry/finallyがない。他のカード送信経路とは区別。**再現計画**：submitOrderをrejectさせ入力保持と送信中表示を確認。**影響（推測）**：送信中表示の固定。**Claude指示**：try/catch/finally、再試行、二重送信防止、入力保持と異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **NAV-20261207-001｜高・継続｜ヘッダーのフォーカス導線検証不足**。対象：`frontend/src/components/layout/SiteHeader.tsx`。**確認済み（前回から継承）**：開閉・Esc処理とaria-expandedあり、開いたパネルへの明示的フォーカス移動は未確認。**再現計画**：320/375/1440px・6言語でTab/Shift+Tab/Esc/VoiceOver。**影響（推測）**：キーボード操作時の現在位置を見失う。**Claude指示**：開閉時のフォーカス順と閉じた後の復帰を検証し、不要なフォーカストラップを避ける。**読み上げ前→後**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

## 差分の評価・未解決課題の引継ぎ

- **コード上の改善**：`ToneEngine.stop` が5msの音量ランプで停止し、`MetronomeEngine.stop` は予約済みAudioBufferSourceNodeを停止。メトロノームの拍アクセントを廃止し均一クリックに変更。テストは音色・停止時の先読み取消を検査する定義を追加。**音声実機再生・テスト実行の成功は未確認**。
- **AUDIO-NEW-003｜コード上解消を維持**：generationで遅延startを無効化。**AUDIO-NEW-002｜部分解消・継続監視**：予約音源をstop、onBeatはgenerationで抑止。ただしsetTimeoutの実タイマー取消は未実装。フェイクタイマーで確認する。
- **MIC-20261207-001｜解消維持**：マイク取得機能は撤去済み。
- **SCORE-NEW-002**（PDF取得失敗時の品質検査漏れ）、**TEACH-NEW-001**（講師検索の候補件数と結果件数の条件差）は未解決として保持。今回の上位5件から外れても解消とはしない。
- **横断監視**：一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット統一、管理画面操作、料金・納期・JPY/USD・6言語、通知/メール、予約・Apple Calendar、添付廃止、セキュリティを継続監視。今回の差分からこれらの新たな仕様違反は立証していない。UI操作・実機・本番接続を確認したという意味ではない。
- **変更範囲**：監査ブランチ `audit/ux-debug-hospitality` の本ファイルだけを更新。main・本体コード・他ファイル・本番環境・PR #91のマージは変更しない。

---

# 最新監査サマリー（2026-12-08 00:15 JST）

**新規の問題あり（新規1件、解消2件、継続3件を重点確認）。** 前回23:17に記録されたmain SHA `0a602f47809b6f916081f6bed5d55848a11575ad` と現行mainをGitHub比較した結果、**5コミット・18ファイル変更**。新しい共有ボタン、チューナーUIの再設計、音声エンジンの競合対策、6言語辞書を確認。前回までの全文は以下に保持。CLAUDE.mdと承認済みUIデザイン文書を参照した。公開・プレビュー画面の実操作、ビルド・E2E・実機は未実施。再現手順は**未実施のテスト計画**。

## 重要度上位5件（コード事実／推測を分離）

1. **AUDIO-NEW-001｜高・継続｜再生失敗時にUIが停止表示のまま**。対象 `frontend/src/components/tools/TunerMetronome.tsx` の `run`、`toggleTone`、`toggleMetro`。**確認済み**：`setToneOn(true)`・`setMetroOn(true)` が `await engine.start()` の前、catchは `setFailed(true)` のみ。**再現計画**：AudioContext.resumeをrejectさせ、再生を押して表示・aria-pressed・音声を照合。**影響（推測）**：無音なのに「停止」が表示され、再試行操作を妨げる。**Claude指示**：pending状態を別管理し、成功後にのみ再生中を確定、失敗時はoffへ戻す。遅延・失敗・連打のUIテストを追加。**文面前→後**：「停止」（失敗時）→「音声を再生できませんでした。もう一度お試しください」（ボタン「再生」に戻す）。

2. **SHARE-20261208-001｜中〜高・新規｜共有URLにクエリを無条件で含める**。対象 `frontend/src/components/layout/ShareButtons.tsx` の `current()` と `frontend/src/app/[locale]/layout.tsx`。**確認済み**：全ロケールページに共有UIを配置し、`window.location.href` からハッシュだけ除き、クエリは全件保持。**未確認**：実際の公開ページに秘密・ワンタイム識別子を含むURLがあるか。**再現計画**：`?token=TEST_SECRET&filter=violin` で共有リンク生成を確認し、内部用/外部用URLを棚卸し。**影響（条件付き推測）**：トークン等がクエリに入る導線ではSNS共有・コピーで漏えいし得る。**Claude指示**：ページ別の許可リスト（楽譜検索の公開フィルタのみ等）でクエリを選別、認証・決済・管理・申込完了ページには共有UIを出さない。クエリを含むURLの検査テストを追加。**文面前→後**：「リンクをコピー」→「公開ページのリンクをコピー」（コピー対象の安全性確認後）。

3. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み（前回監査より継承）**：migration確認とdb pushのワークフロー定義。**未確認**：本番適用履歴。**再現計画**：Actions履歴と本番migration一覧を読み取り専用で照合、ステージングで予約・管理保存。**影響（条件付き推測）**：未適用なら保存失敗。**Claude指示**：適用済／未適用／不明を証拠付き分類し、承認なしの本番push禁止。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

4. **ORDER-NEW-001｜高・継続｜申込フォームの通信例外処理不足**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（前回監査の確認を継承、今回の変更ファイルではない）。**確認済み（前回）**：当該送信経路にtry/finallyがない。**再現計画**：submitOrderをrejectさせて送信状態・入力保持を確認。**影響（推測）**：送信中表示が固定される可能性。**Claude指示**：try/catch/finally、入力保持、重複送信対策、通信異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **NAV-20261207-001｜高・継続｜ナビゲーションのフォーカス導線**。対象 `frontend/src/components/layout/SiteHeader.tsx`。**確認済み**：Escと外部クリックで閉鎖、aria-expandedあり。開いたパネルへ明示的にフォーカスを移す処理はない。**再現計画**：320px/375px/1440px・6言語でTab/Shift+Tab/Esc/VoiceOverを試験。**影響（推測）**：キーボード操作で開いたメニューを見失う可能性。**Claude指示**：フォーカス順序とTab離脱条件をテストし、不要なトラップを避ける。**読み上げ前→後**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

## 解消・継続の再分類と横断確認

- **MIC-20261207-001｜コード上解消**：`TunerMetronome.tsx` の新実装ではマイク取得機能自体が撤去され、`getUserMedia` 経路がなくなった。過去のマイク許可待機競合は現行機能では再現対象外。実機確認は未実施。
- **AUDIO-NEW-003｜コード上解消（実機未検証）**：`auraAudio.ts` のToneEngine/MetronomeEngineに世代IDが導入され、非同期復帰後に古い開始を無視する。
- **AUDIO-NEW-002｜部分解消・継続監視**：MetronomeEngineは予約済みAudioBufferSourceNodeをstopし、拍通知も世代IDで無効化する。一方、setTimeout自体のID取消はないため、停止後の視覚更新が本当に起こらないかフェイクタイマーで検証する。画面側のbeatTimerはunmount時にclearされる。
- **SCORE-NEW-002**（PDF取得失敗時の品質検査）と **TEACH-NEW-001**（講師検索候補と結果件数）は未解決として引き継ぎ、今回の5件から外れたことを解消と扱わない。
- **仕様横断**：CLAUDE.mdの正本docs優先ルール、UIトークン、料金・納期・JPY/USD・6言語・通知/メール・予約・Apple Calendar・添付廃止・管理画面を継続監視。今回の18変更ファイルからこれらの新規違反を立証していない。共有ボタンは新規追加であり、共有URLの安全性は実URL監査が必要。
- **テスト**：`frontend/tests/auraAudio.test.mjs` にクリックの停止テストが追加されているが、UIの失敗復帰・共有URL選別・実ブラウザ/実機・CI結果・本番Supabase/Stripe/メール/Apple Calendarは未検証。
- **変更制限**：監査ブランチの本ファイルだけを更新。本体コード、main、他ファイル、本番環境、PR #91のマージは実施しない。

---

# 最新監査サマリー（2026-12-07 23:17 JST）

**新規の問題なし（今回再確認したコード範囲）。** 直近22:17の監査と同じく、最新mainに音声ツール・季節UIが存在する。比較 `b127209e...main` は累計11コミット・28ファイルで、前回22:17の記録と一致。ただし前回のmain完全SHAが監査記録にないため、22:17以降のコミット差分ゼロを厳密には立証できない。今回のmain最新コミット検索先頭は `0a602f47809b6f916081f6bed5d55848a11575ad`。既存の未解決課題は以下に全文継承する。

## 重要度上位5件

1. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：migration listとdb pushが定義されている。**未確認**：本番実行・適用結果。**再現計画**：Actionsの手動デプロイ履歴・本番migration一覧を読み取り専用で突合、ステージングで予約/管理保存。**影響（条件付き推測）**：未適用なら保存失敗。**Claude指示**：適用済/未適用/不明を証拠付き分類し、追加承認なしで本番pushしない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **MIC-20261207-001｜高・継続｜マイク許可待機中の離脱競合**。対象 `frontend/src/components/tools/TunerMetronome.tsx:61-165`（blob `7719b006`）。**確認済み**：`getUserMedia`待機後に`mic.current`を設定し、停止時にpending取得を無効化するトークンがない。**再現計画**：許可Promiseを保留し開始→タブ非表示/unmount→許可解決、track.stopとRAFを検証。**影響（推測）**：離脱後のマイク起動。**Claude指示**：世代トークン・unmount検知、古い取得の全track停止、pending中UI・異常系テスト。**文面前→後**：「マイクを開始」→「マイクを準備中…」→成功時「マイクを停止」／失敗時「マイクを使用できません。権限を確認してください」。

3. **AUDIO-NEW-003｜高・継続｜音声開始/停止競合**。対象 `frontend/src/lib/tools/auraAudio.ts:135-155,173-211`（blob `52b8504b`）。**確認済み**：`await audioContext()`の後に音源やintervalを開始、stopで保留中startを無効化しない。**再現計画**：resumeを遅延、開始→停止→resolveで発音とタイマーを検査。**影響（推測）**：停止後の発音。**Claude指示**：エンジン別世代ID、停止時失効、排他動作・遅延Promiseテスト。**文面前→後**：「再生中」→「準備中…」→成功時のみ「停止」。

4. **AUDIO-NEW-001｜高・継続｜再生失敗時UI不一致**。対象 `frontend/src/components/tools/TunerMetronome.tsx:95-102,169-232`。**確認済み**：`setToneOn(true)`/`setDroneOn(true)`がstart成功前、catchはfailedのみ更新。**再現計画**：AudioContext.resumeをrejectさせてボタン表示・aria-pressedを確認。**影響（推測）**：無音で再生中表示。**Claude指示**：成功後にon確定、失敗時off復帰、アクセシブルエラー、テスト追加。**文面前→後**：「停止」→「音声を再生できませんでした。もう一度お試しください」。

5. **AUDIO-NEW-002｜高・継続｜停止後の拍表示**。対象 `frontend/src/lib/tools/auraAudio.ts:173-211`、`frontend/src/components/tools/TunerMetronome.tsx:69-72`。**確認済み**：予約した`setTimeout`を追跡せず、stopはintervalのみ取消。**再現計画**：低BPMで開始→即停止→フェイクタイマー進行。**影響（推測）**：停止後に点滅。**Claude指示**：全タイマー追跡取消・世代チェック・unmount試験。**文面前→後**：「停止」→「停止しました」（必要時のみaria-live）。

## 継続課題と検証制約

- **ORDER-NEW-001**：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）の`await submitOrder(payload())`は依然try/finallyなし。通信rejectで送信中固定の可能性。Claudeはtry/catch/finally、入力保持、二重送信対策と失敗テストを追加。文面「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。
- **NAV-20261207-001**：`SiteHeader.tsx`（blob `541a7f5d`）はaria-expandedとパネル制御あり。フォーカス移動/Tab操作は未検証。320px・6言語・キーボード/VoiceOver試験が必要。読み上げ「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。
- **SCORE-NEW-002**：PDF取得失敗時の検査漏れ、**TEACH-NEW-001**：講師検索候補と結果件数の条件差も継続。解消と判定しない。
- 料金・納期・通貨・6言語・通知/メール・予約/Apple Calendar・添付廃止・管理画面・セキュリティについて今回新たな仕様違反を立証していない。CLAUDE.mdの指示どおり正本docsを優先する。実画面/実機、ビルド/E2E、Supabase・Stripe・メール・Apple Calendarの実接続は未検証。上記の再現手順は実施済みではなく計画。
- 書込は監査ブランチのこのファイルのみ。本体コード、main、他ファイル、PRのマージは実施しない。

---

# 最新監査サマリー（2026-12-07 22:17 JST）

**新規の問題あり（新規1件を追加確認）。** 前回21:14の報告後、最新mainには季節背景・週末/記念日案内、作曲家データ更新、チューナーのマイク入力・ドローン・拍子選択などが含まれる。前回21:14時点のmain完全SHAは記録されていないため、前回以降の厳密なコミット件数は確定できない。比較 `b127209e...main` は累計11コミット・28ファイル（前回21:14で報告済みの音声初期実装も含む）。本監査はmainの実ファイルを再取得し、前回監査の未解決課題を引き継ぐ。

## 重要度上位5件（確認済みのコード事実と想定影響を分離）

1. **MIC-20261207-001｜高・新規｜マイク取得の非同期競合と終了後のストリーム残存**。対象 `frontend/src/components/tools/TunerMetronome.tsx:114-165,61-91`。**確認済み**：`startMic` は `await audioContext()` と `await getUserMedia()` の後に `mic.current` を設定する。停止・タブ非表示・unmount時の `stopMic` は `mic.current` がnullなら何もせず、進行中の取得を無効化する世代トークンがない。**再現計画（未実施）**：getUserMediaのPromiseを遅延させ、マイク開始→タブ非表示/ページ離脱→Promiseを解決。トラックのreadyState、録音表示、RAF、React state更新を確認。**影響（推測）**：離脱後にマイクが有効化され、録音インジケーターが残る可能性。**Claude指示**：開始要求ID/世代トークンとunmountフラグを導入し、取得後に要求が無効なら直ちに全track.stop()、RAF未登録、state未更新。開始中ボタン制御と遅延Promise試験を追加。**文面改善前→後**：「マイクを開始」→「マイクを準備中…」→許可成功時「マイクを停止」、失敗時「マイクを使用できません。権限を確認して再試行してください」。

2. **AUDIO-NEW-003｜高・継続｜音声開始/停止の競合**。対象 `frontend/src/lib/tools/auraAudio.ts:135-155,173-211` と `frontend/src/components/tools/TunerMetronome.tsx:95-102,169-232`。**確認済み**：`await audioContext()` の後で発音/intervalを開始し、stop側にpending start無効化がない。**再現計画**：resumeを遅延させ開始→即停止→resolve。**影響（推測）**：停止後に音が鳴る。**Claude指示**：エンジンごとに世代IDを設け、非同期復帰時に一致を検査。排他操作を含む遅延テスト。**文面前→後**：「再生中」→「準備中…」→成功時「停止」。

3. **AUDIO-NEW-001｜高・継続｜音声失敗時の表示不一致**。対象 `frontend/src/components/tools/TunerMetronome.tsx:95-102,169-232`。**確認済み**：`setToneOn(true)`、`setDroneOn(true)`、`setMetroOn(true)` が非同期start成功前、`run` catchはfailedのみ更新。**再現計画**：AudioContext.resumeをrejectさせる。**影響（推測）**：無音なのに停止ボタン表示。**Claude指示**：成功時だけon、失敗時は該当状態をoffへ戻す。**文面前→後**：「停止」→「音声を再生できませんでした。再試行してください」。

4. **AUDIO-NEW-002｜高・継続｜停止後の拍点滅**。対象 `frontend/src/lib/tools/auraAudio.ts:173-211`、`frontend/src/components/tools/TunerMetronome.tsx:69-72`。**確認済み**：拍通知setTimeoutと90ms表示タイマーのIDが未管理。stopはintervalだけ取消。**再現計画**：低BPMで開始直後に停止、タイマー進行を確認。**影響（推測）**：停止後の拍表示。**Claude指示**：タイマーを全追跡し停止・unmountで取消、世代IDチェック。**文面前→後**：「停止」→「停止しました」（必要時のみaria-live）。

5. **OPS-001｜最優先・継続｜本番Supabase migration適用状態不明**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み**：migration照合/db pushのワークフロー定義。**未確認**：本番DBへの適用実績。**再現計画**：Actions履歴と本番migration一覧を読み取り専用照合し、ステージングで予約/管理保存を試験。**影響（条件付き推測）**：未適用時に保存失敗。**Claude指示**：適用/未適用/不明を証拠付きで分類し、本番pushは明示承認なしに行わない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

## 差分横断監査・継続監視

- **新規の季節UI**：`frontend/src/components/layout/Seasonal.tsx` はローカル日付とlocalStorageで日別の閉鎖を管理。背景 `SeasonalBackdrop.tsx` はaria-hidden、pointer-events-none、静止装飾。**確認済み**：静的な飾りとしての配慮あり。**未検証**：320px・6言語での折返し、実際の読み上げ、コントラスト。公開URLの `?seasonal=YYYY-MM-DD` は確認用プレビューとして残る（本番での意図は要確認）。
- **既存未解決**：`SiteHeader.tsx` のフォーカス導線（NAV-20261207-001）、PDF取得失敗時の検査漏れ（SCORE-NEW-002）、`ServiceOrderForm.tsx:288-296` の例外処理（ORDER-NEW-001）、講師検索候補件数（TEACH-NEW-001）は継続。優先5件から外れても解消扱いにはしない。
- **仕様照合**：`CLAUDE.md` に記載の正本 `docs/` を優先。料金・48h/72h/7日納期・JPY/USD・6言語・通知/メール・レッスン予約・Apple Calendar・添付廃止・管理画面・セキュリティの既存監視項目は継続。今回これらの矛盾を新たに立証したわけではない。
- **テスト状況**：`frontend/tests/auraAudio.test.mjs` は純粋関数中心。マイク権限拒否・遅延取得・アンマウント、音声開始/停止競合、UIのaria-pressed、画面幅/キーボード、ビルド・E2E・本番連携は未実施。上記の再現手順は**計画**であって実施済みではない。
- **変更範囲**：監査ブランチの本ファイルのみ。main、本体コード、他ファイル、本番環境、PR #91は変更/マージしない。

---

# 最新監査サマリー（2026-12-07 21:14 JST）

**新規の問題あり。** 前回20:19からmainに2コミット・18ファイルの変更（比較 `b127209e...main`）。新規のチューナー／メトロノーム、音声エンジン、6言語辞書、ナビゲーション、CIの更新を確認。mainの現在の完全SHAは今回の比較結果にhead_commitがないため未確定。変更ファイルのblobはmainから取得。前回までの全監査履歴と未解決課題は以下に全文継承する。

## 重要度上位5件（確認済み／推測を区別）

1. **AUDIO-NEW-001｜高・新規｜音声再生失敗時にUIが再生中のまま**。対象 `frontend/src/components/tools/TunerMetronome.tsx` の `run`, `toggleTone`, `toggleMetro`。**確認済み**：`setToneOn(true)` / `setMetroOn(true)` を非同期 `start()` の成功前に設定し、`run` のcatchは `failed` だけを更新する。**再現計画**：AudioContext.resumeをrejectさせて各再生ボタンを押し、aria-pressedと表示・実音を照合。**影響（推測）**：音が鳴らないのに「停止」と表示される。**Claude指示**：成功後に再生状態を確定し、失敗時に両状態をfalseへ復帰、エラー通知を維持。連打・再試行の競合をテスト。**文面前→後**：「停止」（音声失敗時）→「音声を再生できませんでした。もう一度お試しください」（ボタンは「再生」へ復帰）。

2. **AUDIO-NEW-002｜高・新規｜停止後も拍の視覚通知が残る**。対象 `frontend/src/lib/tools/auraAudio.ts` `MetronomeEngine.start/stop`、`frontend/src/components/tools/TunerMetronome.tsx` `onBeat`。**確認済み**：先読み拍の `setTimeout` IDを保持・取消しておらず、stopはintervalのみ停止。画面側の90ms timeoutも未取消。**再現計画**：低BPMで開始直後に停止／チューナーへ切替／ページ遷移し、停止後の拍表示とReact更新を監視。**影響（推測）**：停止済みなのに点滅、タイミング誤認。**Claude指示**：予定済みタイマーを追跡して停止時・unmount時に取消し、世代IDで古いコールバックを無効化、E2E/フェイクタイマー試験追加。**文面前→後**：「停止」→「停止しました」（状態通知は必要時のみaria-live）。

3. **AUDIO-NEW-003｜高・新規｜AudioContext開始処理の競合**。対象 `frontend/src/lib/tools/auraAudio.ts` `MetronomeEngine.start` と `ToneEngine.start`、`frontend/src/components/tools/TunerMetronome.tsx` の各toggle。**確認済み**：`await audioContext()` の後でintervalを登録し、stopにpending startの取消・世代チェックがない。**再現計画**：AudioContext.resumeを遅延させ、メトロノーム再生→即停止／基準音再生の順に操作。**影響（推測）**：停止後に旧メトロノームが開始、二重再生。**Claude指示**：start/stopの世代トークン・キャンセル処理、操作中のボタン制御、排他制御を実装し遅延Promiseテスト。**文面前→後**：「再生中」→「音声を準備中…」→成功時のみ「停止」。

4. **OPS-001｜最優先・継続｜Supabase本番migration適用状況未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み**：migration listとdb pushの手順。**未確認**：本番適用履歴。**再現計画**：Actions履歴と本番migrationを読み取り専用で照合、ステージングで予約・管理保存。**影響（条件付き推測）**：未適用なら保存失敗。**Claude指示**：適用済／未適用／不明を証拠付きで分類、本番pushは追加承認まで行わない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

5. **ORDER-NEW-001｜高・継続｜申込フォーム送信例外**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：当該送信経路にtry/finallyなし、別経路にはあり。**再現計画**：submitOrderをrejectさせ、送信状態と入力保持を確認。**影響（推測）**：送信中表示固定。**Claude指示**：try/catch/finally・aria-live・再送冪等性・異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

## 継続課題・横断確認

- **NAV-20261207-001（継続）**：ヘッダーのフォーカス遷移、Tab離脱と読み上げの実機確認。対象 `frontend/src/components/layout/SiteHeader.tsx`。前→後「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。
- **SCORE-NEW-002（継続）**：`.github/workflows/score-migrate.yml`、`score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。PDF取得失敗の許容と検査漏れ。欠落・破損・SHA不一致を隔離CIで注入し、失敗時停止を要求。前→後「楽譜をダウンロード」→「楽譜を確認中です。確認後にダウンロードできます」。
- **TEACH-NEW-001（継続）**：`TeacherSearch.tsx:73-116` の候補数と検索結果数の条件差。複合条件でテスト。前→後「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。
- **部分保存対策（コード上解消、実行未検証）**：`score-migrate.yml:84-96` の `if: success()`。
- **新機能の確認済み範囲**：`tools/tuner/page.tsx` のルート、6言語辞書、`navigation.ts`、`ci.yml` の静的書出しチェック、`frontend/tests/auraAudio.test.mjs` の周波数・波形・クリック・BPM純粋関数テスト。**未確認**：AudioContextの異常系、UI操作、ブラウザでの音、スマホ/PC実機、CI実行結果。
- **横断監視**：料金・48h/72h/7日納期・JPY/USD・多言語・メール・通知・Apple Calendar・予約・添付仕様・管理画面・セキュリティは既存の未解決項目を継承。今回の変更でこれらの仕様に新たな矛盾が生じたとは確認していない。
- **制約**：公開・プレビュー画面の実操作、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。上記の再現手順は実施済み結果ではなくテスト計画。コード上の事実と想定影響を区別する。
- **変更範囲**：監査ブランチの本ファイルのみ。main・本体コード・他ファイル・本番環境を変更せずPR #91はマージしない。

---

# 最新監査サマリー（2026-12-07 20:19 JST）

**新規の問題なし（前回19:20以降のmain差分および今回の静的確認範囲）。** 比較 `b127209e...main` は `identical`（0コミット・0変更ファイル）。main SHA `b127209e149170ea41a6912622b285ffd86eb5ab`。既存の未解決課題と全履歴は以下に全文保持。今回の検証は静的コード・仕様の照合であり、再現手順は未実施のテスト計画。

## 重要度上位5件

1. **OPS-001｜最優先・継続｜Supabase本番migration適用状況**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み**：migration確認とDB pushのワークフロー定義。**未確認**：本番migration履歴。**検証手順**：Actions実行履歴と本番migration一覧を読み取り専用で比較し、ステージングで予約・管理保存を試験。**影響（条件付き推測）**：未適用なら保存失敗の可能性。**Claude指示**：適用済／未適用／不明を証拠付きで分類し、本番pushは追加承認まで実施しない。**文面改善前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **NAV-20261207-001｜高・継続｜ヘッダーのキーボード操作**。対象 `frontend/src/components/layout/SiteHeader.tsx:34-52,79-145`。**確認済み**：Esc閉鎖とフォーカス復帰・aria-expanded。明示的なメニューパネルへのフォーカス移動とTab離脱時の閉鎖は確認できない。**検証手順**：320/375/1440px、6言語、Tab/Shift+Tab/Esc/VoiceOver。**影響（推測）**：キーボード利用者がメニューの状態を見失う可能性。**Claude指示**：適切なフォーカス順序・閉鎖条件・E2Eを追加し、不要なフォーカストラップは避ける。**読み上げ文面改善前→後**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

3. **SCORE-NEW-002｜高・継続｜PDF検査の失敗許容**。対象 `.github/workflows/score-migrate.yml:69-74`、`.github/workflows/score-catalog-check.yml:69-82`、`frontend/scripts/lib/catalogCheck.mjs:119-125`。**確認済み**：PDF取得失敗を許容する処理とPDFが存在する場合だけの内容検査。**検証手順**：隔離CIで欠落・破損・SHA不一致を注入し失敗終了を確認。**影響（推測）**：未検証の楽譜候補が残る可能性。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHA検証を必須にして失敗時は停止。**文面改善前→後**：「楽譜をダウンロード」→「楽譜を確認中です。確認後にダウンロードできます」。

4. **ORDER-NEW-001｜高・継続｜申込フォーム送信の例外処理**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`。**確認済み**：該当送信経路のawaitにtry/finallyがない（別経路にはfinallyあり）。**検証手順**：通信遮断・Promise reject・タイムアウトで入力保持とボタン復帰を確認。**影響（推測）**：送信中表示の固定。**Claude指示**：該当経路にtry/catch/finally、aria-live、重複送信対策と異常系テストを追加。**文面改善前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **TEACH-NEW-001｜高・継続｜講師検索の候補件数と結果件数の条件差**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`。**確認済み**：補完候補と確定結果でキーワード適用条件が異なる。**検証手順**：キーワード・都道府県・楽器の複合条件で候補数と検索結果数を比較。**影響（推測）**：件数を誤認する可能性。**Claude指示**：候補件数の意味を明示し、仮選択後の条件で再計算、複合条件テストを追加。**文面改善前→後**：「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。

## 横断確認・継続監視

- `CLAUDE.md` の正本は `docs/`。UI基準、講師無料掲載、6言語、JPY/USD、国内銀行振込、48h/72h/7日納期、Apple CalDAV、予約希望・確定・削除、添付廃止、通知とメール、管理画面の誤操作防止を引き続き監視。今回のmain差分に起因する新規矛盾はなし。ただし全画面・全ファイルを網羅したものではない。
- 楽譜移行の部分保存対策 `score-migrate.yml:84-96` はコード上解消扱いを維持、失敗注入テスト未実施。
- 公開・プレビュー画面のブラウザ実操作、実機、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendar連携は未検証。静的な懸念と実障害を区別する。
- 変更は監査ブランチの本ファイルのみ。main・本体コード・他ファイル・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-07 19:20 JST）

**新規の問題なし（前回18:24からのmain差分・今回の静的確認範囲）。** 比較 `b127209e...main` は `identical`（0コミット・0ファイル）。main SHA `b127209e149170ea41a6912622b285ffd86eb5ab`。前回の未解決課題・履歴は以下に全文保持。今回は CLAUDE.md と関連する主要コード7件を再取得し、各blob SHAが前回と一致することを確認した。以下の再現手順は未実施のテスト計画であり、実障害を確認したものではない。

## 重要度上位5件（確認済みと推測を分離）

1. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：`migration list` と `db push` の手順、手動承認がある。**未確認**：本番適用履歴と本番DB状態。**再現・検証**：GitHub Actionsの履歴と本番Supabase migration一覧を読み取り専用で比較し、ステージングで予約・管理保存を検証。**影響（条件付き推測）**：未適用時は予約・管理保存が失敗し得る。**Claude指示**：適用済／未適用／不明を証拠付きで分類し、承認なしの本番pushは行わない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **NAV-20261207-001｜高・継続｜ヘッダーのフォーカス動線**。対象 `frontend/src/components/layout/SiteHeader.tsx:34-52,79-145`（blob `541a7f5d`）。**確認済み**：Escで閉じてトリガーへフォーカス復帰、`aria-expanded`、外側ポインタクリック閉鎖。開いたパネルへの明示的フォーカス移動・Tab離脱時の閉鎖処理は見当たらない。**再現・検証**：320/375/1440px・6言語でTab/Shift+Tab/Esc/VoiceOverを試す。**影響（推測）**：キーボード操作時にメニュー位置や状態を見失う可能性。**Claude指示**：適切なフォーカス順序・離脱条件を設計しE2Eを追加、不要なフォーカストラップは避ける。**文面前→後（読み上げ案）**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

3. **SCORE-NEW-002｜高・継続｜PDF品質検査の失敗許容**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-82`（前回blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：取得失敗を `|| echo "download failed"` で許容し、`if (pdf)` の場合だけ内容検査する。**再現・検証**：隔離CIでPDF欠落・破損・SHA不一致を注入し非ゼロ終了を確認。**影響（推測）**：未検証PDFが登録候補に残る可能性。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHA照合を必須化、失敗時ジョブ停止。**文面前→後**：「楽譜をダウンロード」→該当版のみ「楽譜を確認中です。確認後にダウンロードできます」。

4. **ORDER-NEW-001｜高・継続｜申込送信の通信例外**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：`handleSubmit` は `setSubmitting(true)` 後の `await submitOrder(payload())` に `try/finally` がない。別経路 `handlePay` には `finally` がある。**再現・検証**：該当経路でPromise reject・オフライン・タイムアウトを注入し入力保持とボタン復帰を確認。**影響（推測）**：送信中表示の固定、再試行不能。**Claude指示**：該当経路にtry/catch/finally、aria-live、重複送信防止、異常系テストを追加。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **TEACH-NEW-001｜高・継続｜講師検索の件数定義差**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（blob `16cddf6f`）。**確認済み**：補完候補用 `filterTeachers(true)` は入力中キーワードを無視し、検索結果用 `filterTeachers(false)` は適用する。**再現・検証**：キーワード＋都道府県＋楽器の複合条件で候補数と確定結果数を比較。**影響（推測）**：候補件数を検索結果件数と誤認する可能性。**Claude指示**：件数の意味を明示し、必要に応じて仮選択条件で再計算しテストを追加。**文面前→後**：「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。

## 横断監査・継続監視・制約

- **仕様正本**：`CLAUDE.md`（blob `6ea418fb`）は `docs/` 優先、静的Next.js・6言語、講師無料掲載、国内銀行振込、Apple CalDAVを規定。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）を再取得し、希望／確定の同期、確定時の希望削除、8回までの再試行を確認。運用中の同期成否は未確認。
- **横断監視**：一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理画面の操作数・誤操作、料金・48h/72h/7日納期・JPY/USD・6言語、通知・メール・予約・添付廃止、セキュリティとテスト不足。今回はmain変更由来の新規矛盾は確認されず、全画面・全ファイル網羅ではない。
- **解消扱いを維持（実行未検証）**：楽譜移行の部分保存対策 `score-migrate.yml:84-96` に `if: success()` を確認。失敗注入試験は未実施。
- **未検証**：公開・プレビューのブラウザ実操作、スマホ/PC実機、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendar。静的コード上の懸念と実障害を混同しない。
- **変更範囲**：監査ブランチの本ファイルのみ。本体コード・他ファイル・main・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-07 18:24 JST）

**新規の問題なし（前回17:16からのmain差分および今回の静的確認範囲）。** GitHub比較 `b127209e...main` は `identical`（0コミット、0ファイル）。main SHA `b127209e149170ea41a6912622b285ffd86eb5ab`。前回までの未解決課題・監査履歴は以下に全文保持。再現手順は未実施の検証計画であり、実障害の確定ではない。

## 重要度上位5件

1. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：`migration list` と `db push` の定義。**未確認**：本番適用履歴。**再現・検証**：ActionsログとSupabase本番migration一覧を読み取り専用で照合し、ステージングで予約・管理保存を実行。**影響（条件付き推測）**：未適用なら予約・管理保存失敗。**Claude修正指示**：適用済／未適用／不明を証拠付きで分類。本番pushは追加承認まで禁止。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **NAV-20261207-001｜高・継続｜ヘッダーフォーカス動線**。対象 `frontend/src/components/layout/SiteHeader.tsx:34-52,79-145`（blob `541a7f5d`）。**確認済み**：Esc閉鎖・フォーカス復帰、`aria-expanded` を実装。パネルへの明示的フォーカス移動・Tab離脱時の閉鎖は確認できない。**再現・検証**：320/375/1440px、6言語、Tab/Shift+Tab/Esc/VoiceOverを検証。**影響（推測）**：現在位置が分かりにくい可能性。**Claude修正指示**：開閉メニューのフォーカス遷移と離脱条件を整理しE2Eを追加、不要なフォーカストラップは避ける。**文面前→後（読み上げ案）**：「音楽サービス」→「音楽サービス、メニュー、開いています／閉じています」。

3. **SCORE-NEW-002｜高・継続｜PDF品質検査の失敗許容**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-82`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：PDF取得失敗を `|| echo "download failed"` で許容、`if (pdf)` の場合のみ内容検査。**再現・検証**：隔離CIでPDF欠落・破損・SHA不一致を注入して非ゼロ終了を検証。**影響（推測）**：未検証PDFが候補として残る可能性。**Claude修正指示**：変更対象PDFの取得・存在・ページ数・SHA照合を必須化し、失敗時はジョブ停止。**文面前→後**：「楽譜をダウンロード」→「楽譜を確認中です。確認後にダウンロードできます」。

4. **ORDER-NEW-001｜高・継続｜申込フォームの通信例外**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：この送信経路は `setSubmitting(true)` 後の `await submitOrder(payload())` に `finally` がない。**補足**：同ファイルの別送信経路（315-348行）には `finally` が存在するため、全経路が未対応という意味ではない。**再現・検証**：該当経路でPromise reject・通信遮断・タイムアウトを注入し入力保持とボタン復帰を確認。**影響（推測）**：送信中表示が固定され得る。**Claude修正指示**：該当経路にtry/catch/finally、aria-live、冪等性と異常系テストを追加。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **TEACH-NEW-001｜高・継続｜講師検索候補件数と結果件数の条件差**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（blob `16cddf6f`）。**確認済み**：候補 `filterTeachers(true)` は入力中キーワードを除外、確定結果 `filterTeachers(false)` は含める。**再現・検証**：キーワード＋地域＋楽器で候補数と選択後結果を比較。**影響（推測）**：候補数を結果数と誤認する可能性。**Claude修正指示**：件数の意味を明示し、必要なら仮選択後件数を計算、複合条件テスト追加。**文面前→後**：「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。

## 横断確認・制限

- **仕様正本**：`CLAUDE.md`（blob `6ea418fb`）は `docs/` 優先、静的Next.js・6言語、講師無料掲載、Stripe・国内振込、Apple CalDAVを規定。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）を再取得。今回のmain変更由来の新規矛盾は確認されないが、全仕様・全コードの網羅監査ではない。
- **継続監視**：スマホ/PCの導線とアクセシビリティ、部品・モーダル・エラー統一、管理画面の誤操作、料金・48h/72h/7日納期・JPY/USD・多言語、通知・メール・予約・Apple Calendar・添付廃止、セキュリティ・テスト不足。楽譜移行の部分保存対策はコード上解消、実行未検証。
- **未検証**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendar。静的コード上の懸念と実障害を区別。
- **変更範囲**：監査ブランチの本ファイルのみ。本体コード・main・他ファイル・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-07 17:16 JST）

**新規の問題なし（前回16:19からのmain差分・今回の静的確認範囲）。** `b127209e...main` 比較結果は `identical`（0コミット・0ファイル）。main SHA: `b127209e149170ea41a6912622b285ffd86eb5ab`。前回までの未解決課題と全履歴は以下に全文継承。再現手順は**未実施のテスト計画**であり、実障害の確認ではない。

## 重要度上位5件

1. **OPS-001｜最優先・継続｜Supabase本番migration適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：`migration list`、`db push` と手動承認の実装。**未確認**：本番適用履歴。**再現手順**：Actionsの実行ログ・Supabase本番migration一覧を読み取り専用で照合し、ステージングで保存・予約を試験。**影響（条件付き推測）**：未適用なら予約・管理保存が失敗。**Claude指示**：適用済／未適用／不明を証拠付きで判定、本番pushは追加承認なしに実行しない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **NAV-20261207-001｜高・継続｜新ヘッダーのフォーカス動線**。対象 `frontend/src/components/layout/SiteHeader.tsx:34-52,79-145`（blob `541a7f5d`）。**確認済み**：Esc閉鎖・トリガー復帰、`aria-expanded`、外側クリック閉鎖あり。パネルへの明示的フォーカス移動とTab離脱時の閉鎖処理は見当たらない。**再現手順**：320/375/1440px、6言語でTab/Shift+Tab/Esc/VoiceOverの順序と状態通知を試験。**影響（推測）**：キーボード利用者が開いた位置を把握しにくい可能性。**Claude指示**：開閉ナビに適切なフォーカス遷移と離脱条件を実装しE2E追加、不要なフォーカストラップを避ける。**文面前→後（読み上げ案）**：「音楽サービス」→「音楽サービス、メニュー、閉じています／開いています」。

3. **SCORE-NEW-002｜高・継続｜PDF品質検査の失敗許容**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-82`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：取得失敗時 `|| echo "download failed"` で続行し、PDFが存在する場合だけ実体検査。**再現手順**：隔離CIでPDF欠落・破損・SHA不一致を注入し、必ず非ゼロ終了するか検証。**影響（推測）**：品質検査未完了のPDFが登録候補になり得る。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHA確認を必須化し失敗時はジョブ停止。**文面前→後**：「楽譜をダウンロード」→該当版のみ「楽譜を確認中です。確認後にダウンロードできます」。

4. **ORDER-NEW-001｜高・継続｜申込送信時の通信例外**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)` 後の `await submitOrder(payload())` に `finally` がない。**再現手順**：ネットワーク遮断・Promise reject・タイムアウトを注入してボタン復帰、入力保持、重複送信を検証。**影響（推測）**：送信中表示が固定され得る。**Claude指示**：try/catch/finally、エラーaria-live、再送冪等性と異常系テストを追加。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **TEACH-NEW-001｜高・継続｜講師検索候補件数と結果件数の条件差**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `16cddf6f`）。**確認済み**：補完用 `filterTeachers(true)` は入力中キーワードを除外し、確定結果 `filterTeachers(false)` は含める。**再現手順**：キーワード・地域・楽器を組み合わせ、候補件数と選択後結果を比較。**影響（推測）**：候補件数を確定結果件数と誤解する可能性（意図された補完動作の可能性あり）。**Claude指示**：件数の意味を明示し、必要なら仮選択後の件数を計算、複合条件テスト追加。**文面前→後**：「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。

## 横断監査・制限

- **仕様正本**：`CLAUDE.md`（blob `6ea418fb`）では `docs/` が優先。静的Next.js・6言語、講師の無料掲載、Stripe・国内振込、Apple CalDAVを規定。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）は希望・確定の同期、確定後希望削除、失敗時再試行を規定。今回のmain変更による新規矛盾は確認されないが、全仕様の網羅検査ではない。
- **継続監視**：スマホ/PC導線・アクセシビリティ、UI部品・モーダル・エラー統一、管理画面操作数・誤削除、料金/48h・72h・7日納期/JPY・USD、メール・通知・予約・添付廃止・Web相談・テンプレート注文、セキュリティ・テスト不足。楽譜移行の部分保存対策 `if: success()` はコード上確認済み、実行試験未了。
- **未検証**：公開・プレビュー画面のブラウザ実操作、実機、ビルド・E2E、本番Supabase・Stripe・メール・Apple Calendar。静的懸念と実障害は区別。
- **変更範囲**：監査ブランチの本ファイルのみ。本体コード・main・他ファイル・本番環境は変更せず、PR #91をマージしない。

---

# 最新監査サマリー（2026-12-07 16:19 JST）

**新規の問題なし（前回15:23からのmain差分および今回の静的検査範囲）。** GitHub比較 `b127209e...main` は `identical`（追加0コミット・変更0ファイル）。監査対象main: `b127209e149170ea41a6912622b285ffd86eb5ab`。前回監査の全履歴・未解決課題は下部に全文継承。下記の再現手順は**未実施のテスト計画**であり、本番障害の実証ではない。

## 重要度上位5件（対象・根拠・再現・影響・Claude修正指示）

1. **OPS-001｜最優先・継続｜Supabase本番migrationの適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：migration listとdb pushが手動承認付きworkflowに定義される。**未確認**：本番の実行・適用履歴。**再現・検証**：Actions実行ログと本番migration履歴を読み取り専用で照合し、ステージングで予約・管理保存をテスト。**影響（条件付き推測）**：未適用なら予約・管理操作が失敗し得る。**Claude指示**：証拠に基づき適用済／未適用／不明を分類し、本番pushは明示承認まで禁止。**文面前→後（提案）**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください」。

2. **NAV-20261207-001｜高・継続｜新ヘッダーのキーボードフォーカス動線**。対象 `frontend/src/components/layout/SiteHeader.tsx:34-52,79-145`（blob `541a7f5d`）。**確認済み**：`aria-expanded`、Esc閉鎖・トリガー復帰、外側クリック閉鎖を実装。一方、開いたパネルへの明示的フォーカス移動とフォーカス離脱時の閉鎖処理はない。**影響（推測）**：キーボード・読み上げ利用者の位置把握が難しい可能性。**再現・検証**：320/375/1440px、6言語、Tab/Shift+Tab/Esc/VoiceOverの開閉・順序・読み上げを実機検証。**Claude指示**：通常の開閉ナビとして適切なフォーカス遷移・離脱条件を設計、不要なフォーカストラップは避け、E2E追加。**文面前→後（読み上げ改善案）**：「音楽サービス」→「音楽サービス、メニュー、閉じています／開いています」（視覚ラベルは維持）。

3. **SCORE-NEW-002｜高・継続｜PDF品質検査の失敗許容**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-82`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（`f00ec957`）。**確認済み**：`gh release download ... || echo "download failed"` で取得失敗を継続し、`if (pdf)` の場合だけ内容検査。**影響（推測）**：未取得PDFが実体品質検査を通過し得る。**再現・検証**：隔離CIで欠落・破損・SHA不一致を注入、非ゼロ終了を確認。**Claude指示**：変更PDFの取得・存在・ページ数・SHA照合を必須化し、失敗時ジョブを失敗させる。**文面前→後（提案）**：「楽譜をダウンロード」→該当版のみ「楽譜を確認中です。確認後にダウンロードできます」。

4. **ORDER-NEW-001｜高・継続｜サービス申込フォームの送信例外**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)` 後に `await submitOrder(payload())`、`finally`なし。**影響（推測）**：Promise reject時に送信中表示が固定。**再現・検証**：オフライン・reject・タイムアウトで入力保持、ボタン復帰、再送の重複を確認。**Claude指示**：try/catch/finally、aria-live、冪等性と異常系テストを実装。**文面前→後（提案）**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

5. **TEACH-NEW-001｜高・継続｜講師検索候補と結果件数の条件差**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `16cddf6f`）。**確認済み**：`filterTeachers(true)` は入力中キーワードを除外、結果は `filterTeachers(false)` を利用。**影響（推測）**：候補件数を確定結果と誤認する可能性（補完候補の件数として意図された設計の可能性もあり）。**再現・検証**：キーワード＋地域＋楽器を複合指定し、候補表示の意味と選択後の件数を比較。**Claude指示**：候補の件数が何を表すかを明示し、仮選択後件数を必要に応じて計算、テスト追加。**文面前→後（提案）**：「ピアノ 0件」→「ピアノ：選択後の該当講師 ○件」。

## 横断監査・確認の限界

- **仕様照合**：`CLAUDE.md`（blob `6ea418fb`）では確定仕様の正本は `docs/`、講師掲載・問い合わせは無料、静的Next.js、6言語、Stripe/国内振込、Apple CalDAV連携。 `docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）は【希望】・【確定】の同期、確定時の希望削除、失敗時再試行を規定。今回、仕様に反する新規main変更は確認されていないが、全コードの網羅的な仕様一致は未検証。
- **継続監視**：一般利用者・生徒・講師のスマホ/PC導線、デザイン部品・フォーム・モーダル・エラー表示の一貫性、管理画面の操作数・削除誤操作、48h/72h/7日納期、JPY/USD・国内振込、通知・メール・予約・添付廃止、Web相談・テンプレート注文、セキュリティ・テスト不足。楽譜移行の部分保存対策は `if: success()` をコード上確認済みだが失敗注入は未実施。
- **実施範囲**：main差分、CLAUDE.md、前回監査、ヘッダー・申込・講師検索、楽譜品質ワークフローと検査ライブラリ、Supabaseデプロイ、Apple Calendar仕様の再取得・静的照合。公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド/E2E、本番Supabase・Stripe・メール・CalDAVは未実施。**新規の問題なし**は今回の検査範囲に限定。
- **変更範囲**：本監査ファイルのみ、監査専用ブランチに保存。本体コード・main・他ファイル・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-07 15:23 JST）

**新規の問題なし（前回14:19からのmain差分および今回の静的確認範囲）。** 最新main `b127209e149170ea41a6912622b285ffd86eb5ab` と同SHAの比較は `identical`、追加0コミット・変更0ファイル。前回のヘッダー刷新に伴う新規課題は**継続**。前回レポート全文と過去の未解決課題は以下に保存。今回の再現手順は**未実施の検証計画**であり、障害発生の実証ではない。

## 優先課題（最大5件）

1. **NAV-20261207-001｜高・継続（前回新規）｜新ヘッダーのフォーカス管理**。対象 `frontend/src/components/layout/SiteHeader.tsx`（blob `541a7f5d`）。**確認済み**：`aria-expanded`、Escによる閉鎖・トリガーへのフォーカス復帰、外側ポインターでの閉鎖を実装。一方、開いたパネルへの明示的なフォーカス移動、Tabによるパネル離脱時の閉鎖は実装されていない。**影響（推測）**：キーボード・読み上げ利用者が現在位置を把握しにくい。**再現計画**：320/375/1440px、全6言語でTab/Shift+Tab/Esc・VoiceOverのフォーカス順と読み上げを確認。**Claude指示**：通常の開閉式ナビとしてのTab動線を明確化し、必要なフォーカス移動・閉鎖条件・キーボードE2Eを追加（不必要なフォーカストラップは禁止）。**文面前→後**：読み上げ「音楽サービス」→「音楽サービス、メニュー、閉じています／開いています」（状態をaria-expandedで伝達、可視ラベル維持）。

2. **SCORE-NEW-002｜高・継続｜PDF検査の失敗許容**。対象 `.github/workflows/score-migrate.yml`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。**確認済み**：`gh release download ... || echo "download failed"` により取得失敗でも続行。**影響（推測）**：変更PDFが実体検証を経ず公開候補になるリスク。**再現計画**：隔離CIで取得失敗・欠落・破損・SHA不一致を注入し非ゼロ終了を確認。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHAを必須検証、失敗時はジョブ失敗。**文面前→後**：「ダウンロード」→対象版のみ「楽譜を確認中です。確認後にダウンロードできます」。

3. **ORDER-NEW-001｜高・継続｜申込送信例外時の状態復帰**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx`（blob `19030362`）。**確認済み**：送信中状態を設定後 `await submitOrder(payload())`、例外時の `finally` による復帰なし。**影響（推測）**：通信rejectでボタンが送信中のままになる。**再現計画**：ネットワーク遮断・Promise reject・タイムアウトを注入、入力保持・再試行・重複登録を検証。**Claude指示**：try/catch/finally、aria-live、冪等性と異常系テスト。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

4. **TEACH-NEW-001｜高・継続｜講師検索候補件数**。対象 `frontend/src/components/teachers/TeacherSearch.tsx`。**確認済み（前回静的検査）**：候補計算 `filterTeachers(true)` と結果計算 `filterTeachers(false)` は条件が異なる。**影響（推測）**：複合条件で候補件数と結果件数が不一致。**再現計画**：キーワード＋地域＋楽器の組合せで候補・確定後の件数を比較。**Claude指示**：仮選択条件での件数を算出し複合条件テストを追加。**文面前→後**：「ピアノ 0件」→実際の絞込結果に合致する「ピアノ ○件」。

5. **OPS-001｜最優先・継続（本番未確認）｜Supabase migration適用状況**。対象 `.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。**確認済み**：手動confirm付きデプロイ、migration list・db push定義。**未確認**：本番実行履歴・適用状態。**影響（条件付き）**：未適用の場合に管理・予約が失敗。**再現計画**：Actionsログと本番migration履歴を読み取り専用で照合しステージング操作を確認。**Claude指示**：適用状況を証拠付きで判定、本番pushは承認なしに実施しない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。再度お試しください」。

## 横断監査・制約

- **前回変更から継続**：`PickupRow.tsx` は装飾画像alt空・矢印のaria-label・動きを減らす設定を実装。320px幅、長い翻訳文言、カードのフォーカス表示、スクロール可能性は実機未確認。
- **仕様整合性・未解決事項を継承**：管理画面のbusy/エラー/削除導線、Web相談、テンプレート注文、料金・48h/72h/7日納期・JPY/USD・日本国内振込、6言語、通知・メール・レッスン予約・Apple CalDAV、添付廃止、セキュリティ・テスト。楽譜移行の部分保存対策は `if: success()` を確認済み（コード上解消、失敗注入未検証）。
- **確認範囲**：最新main、CLAUDE.md、前回監査レポート、ヘッダー・ピックアップ・ナビ定義・申込フォーム・講師検索・ワークフローの静的コード。公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド/E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。新規問題なしはこれら未検証領域に問題がないという保証ではない。
- **変更範囲**：監査用ブランチの本ファイルのみ。main、本体コード、他ファイル、PRマージ、本番環境は変更しない。

---

# 最新監査サマリー（2026-12-07 14:19 JST）

**新規問題あり（静的コード監査で確認）。** 前回13:18のmain `162e1b47` から **2コミット、21ファイル変更**（GitHub compare: `ahead`）。トップページのピックアップ列新設、ヘッダーの5項目ナビゲーション改修、6言語の辞書変更などを確認。今回の再現手順は**未実施の検証計画**。公開画面の実操作・ビルド・E2E・本番連携は未検証。

## 重要度上位5件

1. **NAV-20261207-001｜高・新規｜ヘッダーメニューの開閉時にフォーカス管理が不十分な可能性**。対象 `frontend/src/components/layout/SiteHeader.tsx`（blob `541a7f5d`）。**確認済み**：グループボタンの `aria-expanded` とEsc時のフォーカス復帰は実装。一方、メニューを開いた後のフォーカス移動、Tabでパネル外へ移動した際の自動クローズ、フォーカス外への移動時の制御は実装されていない。**影響（推測）**：キーボード利用者が現在地を把握しにくい。**再現計画**：375px/1440pxでTab→グループ開閉→Tab/Shift+Tab/Escを操作し、VoiceOverで状態と読み順を確認。**Claude指示**：ナビゲーションとしての適切なフォーカス遷移・閉鎖条件を設計し、キーボードE2Eを追加。**文面前→後**：単なる「音楽サービス」→「音楽サービス（メニューを開く）」の読み上げ補助を検討（視覚ラベルは維持）。

2. **SCORE-NEW-002｜高・継続｜PDF品質検査の取りこぼし**。対象 `.github/workflows/score-migrate.yml`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。**確認済み**：`gh release download ... || echo "download failed"` で取得失敗を許容。PDF実体がない場合に内容検査が実行されない可能性。**影響（推測）**：未検証PDFが品質検査を通過。**再現計画**：隔離CIで取得失敗・破損・SHA不一致を注入。**Claude指示**：変更PDFの取得、存在、ページ数、SHA照合を必須化し、失敗時は非ゼロ終了。**文面前→後**：「ダウンロード」→未検証の版だけ「楽譜を確認中です」。

3. **ORDER-NEW-001｜高・継続｜サービス申込の通信例外時の状態復帰**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx`（blob `19030362`）。**確認済み**：送信開始後 `await submitOrder(payload())`、`finally` なし。**影響（推測）**：通信rejectで送信中固定。**再現計画**：通信拒否・タイムアウトを注入しボタンと入力保持を確認。**Claude指示**：try/catch/finally、エラー通知、冪等性、テスト追加。**文面前→後**：「送信中…」→「送信を確認できませんでした。入力内容は保持しています。再度お試しください」。

4. **TEACH-NEW-001｜高・継続｜講師検索候補件数の不一致リスク**。対象 `frontend/src/components/teachers/TeacherSearch.tsx`。**確認済み**：候補は `filterTeachers(true)`、検索結果は `filterTeachers(false)` で異なる母集団。**影響（推測）**：候補の件数と検索後の件数が食い違う可能性。**再現計画**：複数フィルタとキーワード入力補完を組み合わせて比較。**Claude指示**：選択後の仮フィルタに基づく候補件数へ変更、複合条件テスト。**文面前→後**：「ピアノ 0件」→実際の検索結果と一致する「ピアノ ○件」。

5. **OPS-001｜最優先・継続／本番状態未確認｜Supabase migration**。対象 `.github/workflows/supabase-deploy.yml:77-84`。**確認済み（前回静的検査）**：migration確認とDB pushのワークフロー定義。**未確認**：本番適用履歴。**影響（条件付き）**：未適用なら管理操作・予約が失敗し得る。**再現計画**：Actionsログと本番migration履歴を読み取り専用で突合、ステージングで操作検証。**Claude指示**：適用状況を証拠付きで分類し、本番pushは承認まで行わない。**文面前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています」。

## 横断確認・継承

- **今回の変更確認**：新しい `PickupRow.tsx` は左右操作・`prefers-reduced-motion`・装飾画像の空altを実装。ヘッダーは5列グリッドで3グループ＋2直接リンク、Escapeと外側ポインターで閉鎖。実画面での折返し、320px幅、6言語長文、フォーカス順、画像表示は未確認。
- **既存未解決課題を継承**：Web相談フォームの例外処理、テンプレート注文内容保持、管理画面の操作数・誤操作防止、アクセシビリティ、料金・48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・Apple Calendar・添付撤廃・セキュリティ・テスト不足。楽譜移行の部分保存対策は `if: success()` を確認済み（コード上解消／実行未検証）。
- **制約**：今回の差分は確認済みだが、新規のNAV課題はアクセシビリティ上のリスク評価であり、実機での不具合再現ではない。公開・プレビューの実操作、ビルド/E2E、本番Supabase・Stripe・メール・Apple Calendarは未検証。本体コード・main・PRは変更しない。

---

# 最新監査サマリー（2026-12-07 13:18 JST）

**新規の問題なし（今回確認できたmain差分と静的検査範囲）。** 前回12:22 JSTからの比較 `162e1b47...main` は `identical`（追加0コミット、変更0ファイル）。最新mainの変更は確認されず、既存課題を継続。以下の再現手順は**未実施の検証計画**であり、実際に障害を再現したという意味ではない。CLAUDE.md（blob `6ea418fb`）でdocs/が仕様の正本であることを確認。今回の調査は主にワークフロー、申込フォーム、講師検索、PDF品質検査の静的コード再照合。公開画面の実操作・E2E・本番サービスの稼働確認は未実施。

## 重要度上位5件（確認済み／推測を区別）

1. **OPS-001｜最優先・継続｜Supabase本番migration適用状況**。対象 `.github/workflows/supabase-deploy.yml:78-84`（blob `369bea2b`）。**確認済み**：`supabase migration list` と `supabase db push` の定義。**未確認**：本番の実行履歴・適用状態。**検証手順**：Actionsの成功ログとリモートmigration履歴を照合し、ステージングで予約・削除・管理画面操作を実行。**影響（条件付き）**：未適用なら保存・予約が失敗する可能性。**Claude修正指示**：適用状態を証拠付きで判定し、未適用時の安全な手順を提案。本番pushは承認なしに実行しない。**文面 前→後**：「保存できませんでした」→「操作を完了できませんでした。入力内容は保持しています。時間をおいて再度お試しください。」

2. **SCORE-NEW-002｜高・継続｜PDF検査の取りこぼし**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-74`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：`gh release download ... || echo "download failed"` で失敗を許容し、PDFの実体が存在するときだけページ数・SHA検査を実施。**検証手順**：隔離CIでリリース取得失敗・欠落PDF・SHA不一致を注入して終了コードを検証。**影響（推測）**：PDF未検証のまま検査通過する可能性。**Claude修正指示**：変更対象のPDF取得・存在・ページ数・SHA一致を必須化し、取得不能はジョブ失敗にする。**文面 前→後**：「楽譜をダウンロード」→「この楽譜は現在確認中です。確認後にダウンロードできます。」（未検証作品のみ）。

3. **ORDER-NEW-001｜高・継続｜申込送信中固定のリスク**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。**確認済み**：`setSubmitting(true)` 後に `await submitOrder(payload())`、`finally`なしで解除。**検証手順**：Promise reject・オフライン・タイムアウトを注入してボタン復帰、入力保持、重複送信を確認。**影響（推測）**：通信例外で送信中のままになり得る。**Claude修正指示**：try/catch/finally、再試行時の冪等性、aria-liveエラー案内、異常系テストを追加。**文面 前→後**：「送信中…」→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

4. **TEACH-NEW-001｜高・継続｜講師検索候補件数の不一致リスク**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（blob `abff9d15`）。**確認済み**：候補母集団は `filterTeachers(true)`、結果母集団は `filterTeachers(false)`。**推測**：候補選択後の条件と表示候補件数がずれる可能性。**検証手順**：複数フィルタを組み合わせて候補選択前後の件数を比較。**影響（推測）**：講師発見の妨げ。**Claude修正指示**：選択後の仮条件を使って件数を算出し、複合条件テストを追加。**文面 前→後**：「ピアノ 0件」→「ピアノ ○件」（実際の検索結果に一致させる）。

5. **SCORE-NEW-001｜高・コード上解消／実行未検証｜楽譜取り込み後の部分保存**。対象 `.github/workflows/score-migrate.yml:84-96`（blob `0c5f646b`）。**確認済み**：後続の保存・一時ブランチ削除は `if: success()` でガード。**未確認**：実際の失敗注入時の副作用。**検証手順**：リリースアップロード失敗・品質検査失敗を模擬し、コミットとブランチ削除の有無を確認。**影響（条件付き）**：失敗時に部分保存されると楽譜カタログ不整合。**Claude修正指示**：副作用を隔離したCI回帰テストで保証し、必要ならロールバックを追加。**文面 前→後**：「登録しました」→「品質確認が完了していないため、登録を確定していません。」

## 継続監視・制約

Web相談フォームの通信例外、テンプレート注文内容の保持、スマホ・PCのアクセシビリティとウィジェット統一、管理画面の誤操作、料金・納期・通貨・多言語・通知・メール・Apple Calendar・添付仕様は既存履歴を継承。今回のコード再照合だけでこれらの実動作を保証しない。新たな本番不具合の有無は未判定。公開・プレビュー画面のブラウザ実操作、スマホ・PC実機、ビルド・E2E、Supabase・Stripe・メール・Apple Calendar本番連携は未検証。

---

# 最新監査サマリー（2026-12-07 12:22 JST）

**新規の問題なし（前回11:23からのmain差分および今回の静的検査範囲）。** GitHub compare `162e1b47...main` は `identical`（追加0コミット、変更0ファイル）。main `162e1b476a61061140960f148f663b501cb13fdc`。前回監査（blob `fba72393ddb266c7f607fd4b55bc9f0a74af43bd`）の全文を下に保持。今回、CLAUDE.md、Supabase・楽譜移行・品質検査ワークフロー、申込・Web相談フォーム、講師検索、PDF検査コード、Apple Calendar仕様を最新mainから取得し照合。仕様の正本はdocs/。以下の「再現手順」は**未実施の検証計画**であり、実障害の再現を意味しない。

## 重要度上位5件（根拠・再現・影響・Claude向け指示）

1. **OPS-001｜最優先・継続／本番適用未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：手動confirm後にmigration list、`supabase db push`を実行する定義。**未確認**：実際のActionsログ・本番migration適用履歴。**再現・検証**：読み取り専用でActionsの実行SHA・migration履歴を突合し、ステージングで管理画面の保存・削除・予約を試す。**影響（条件付き）**：未適用なら管理操作が失敗し得る。**Claude指示**：適用済／未適用／不明を証拠で分類し、本番pushは明示承認なしに行わない。**文面前→後（提案）**：「保存できませんでした」→「現在この操作を完了できません。入力内容は保持しています。時間をおいて再度お試しください。」

2. **SCORE-NEW-002｜高・継続／コード上確認済み**。対象 `.github/workflows/score-migrate.yml:69-74`（`0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-74`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（`f00ec957`）。**確認済み**：`gh release download ... || echo "download failed"`が取得失敗を成功扱いし、PDFが取得されたときだけ内容検査。**再現・検証**：隔離CIで欠落・破損・SHA不一致を注入し、終了コードと検査数を確認。**影響（推測）**：PDF未取得のまま品質検査を通過する可能性。**Claude指示**：変更PDFの取得・存在・ページ数・SHA-256一致を必須にし、取得失敗ならジョブを失敗させる。**文面前→後（提案）**：「楽譜をダウンロード」→未検証版のみ「この楽譜は現在確認中です。確認後にダウンロードできます。」

3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（`19030362`）。**確認済み**：`setSubmitting(true)`の直後に`await submitOrder(payload())`、後続で`setSubmitting(false)`、`finally`なし。**再現・検証**：Promise reject・オフライン・タイムアウトを注入し、送信ボタン復帰、入力保持、二重受付を確認。**影響（推測）**：送信中固定・離脱。**Claude指示**：try/catch/finally、冪等性、aria-liveエラー案内、異常系回帰テスト。**文面前→後（提案）**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

4. **TEACH-NEW-001｜高・継続／画面未再現**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（`abff9d15`）。**確認済み**：候補の母集団は現行フィルタを用いた`filterTeachers(true)`、結果は`filterTeachers(false)`。**推測**：候補選択後に条件が置換される場合、候補件数と結果件数がずれる可能性。**再現・検証**：弦カテゴリ→ピアノ候補を選択し候補と結果件数を比較。**影響（推測）**：誤った0件案内による講師発見率低下。**Claude指示**：選択後の仮フィルタで件数を算出し、複合条件の回帰テスト。**文面前→後（提案）**：「ピアノ 0件」→「ピアノ ○件」（実際の検索結果件数）。

5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象 `.github/workflows/score-migrate.yml:84-96`（`0c5f646b`）。**確認済み**：コミットと一時ブランチ削除に`if: success()`。**再現・検証**：隔離CIで移行失敗を注入し両ステップが実行されないことを確認。**影響**：部分保存リスク軽減。ただし取得失敗の成功扱いは上記の別課題として継続。**Claude指示**：失敗注入テストと実行ログの検証を追加。**文面前→後（提案）**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・未解決課題の継承

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（`eaf84c9c`）でもawait後の状態復帰にfinallyなし。通信reject時の復帰・入力保持・二重送信を検証。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続／今回未再検証**：`templates/core/template.js`のmailto中断時の注文保持。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠線on白1.32:1の不適合記録。実際の適用箇所は未測定。320/375/768/1440px、キーボード、VoiceOver、日英長文を検証する。
- **Apple Calendar・継続検証**：`docs/lessons/APPLE_CALENDAR.md:5-15`（`5c9b9f12`）にDB正本、確定時に希望を削除、最大8回再試行の仕様。CalDAV実同期は未検証。
- **その他継続**：利用者・生徒・講師のスマホ/PC導線、部品統一、管理画面の操作数・誤操作防止、48h/72h/7日納期、JPY/USD・国内振込、通知・メール・予約・添付撤廃・Stripe・Supabase権限・テスト不足は動的未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。静的コードの懸念と実障害を区別する。本体コード・他ファイル・main・本番環境・PRのマージは変更しない。

---

# 最新監査サマリー（2026-12-07 11:23 JST）

**新規の問題なし（前回10:20からのmain差分および今回の静的確認範囲）。** GitHub compare `162e1b47...main` は `identical`（追加0コミット・変更0ファイル）。mainは `162e1b476a61061140960f148f663b501cb13fdc`。前回レポート（blob `005e757878004f26c72302e0e1c750c76424e76f`）の全文を下に保持。CLAUDE.md（blob `6ea418fb`）と関連コード・Apple Calendar仕様をmainから再取得。CLAUDE.mdの規定どおり仕様の正本はdocs/であり、以下は**静的確認**と**未実施の再現テスト計画**を区別する。

## 重要度上位5件（対象・根拠・再現手順・影響・Claude向け修正指示）

1. **OPS-001｜最優先・継続／本番未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）。**確認済み**：migration listの後、`supabase db push`を実行する。**未確認**：本番Actionsログ、DB migration履歴。**再現・検証**：読み取り専用でActionsの実行SHA・ログとDBの適用履歴を照合し、ステージングで管理画面の保存・削除・予約を確認。**影響（条件付き）**：未適用なら管理操作が失敗する可能性。**Claude指示**：適用済／未適用／不明を証拠付きで区別し、無承認で本番pushしない。**文面前→後（提案）**：「保存できませんでした」→「現在この操作を完了できません。入力内容は保持しています。時間をおいて再度お試しください。」

2. **SCORE-NEW-002｜高・継続／コード確認済み**。対象 `.github/workflows/score-migrate.yml:69-74`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-74`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：`gh release download ... || echo "download failed"`で失敗を許容し、`if (pdf)`で取得時だけ内容検査。**再現・検証**：隔離CIでPDF欠落・破損・SHA不一致を注入し、ジョブの終了コードと検査対象数を照合。**影響（推測）**：PDF未取得でもチェックを通過する可能性。**Claude指示**：変更PDFの取得・存在・ページ数・SHA-256照合を必須にし、未取得ならCI失敗とする。**文面前→後（提案）**：「楽譜をダウンロード」→「この楽譜は現在確認中です。確認後にダウンロードできます。」（未検証版のみ）。

3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`なし。**再現・検証**：reject・オフライン・タイムアウトを注入し、ボタン復帰、入力保持、二重受付を確認。**影響（推測）**：送信中固定・申込離脱。**Claude指示**：try/catch/finally、冪等性、aria-liveでのエラー案内、異常系テストを追加。**文面前→後（提案）**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

4. **TEACH-NEW-001｜高・継続／画面未再現**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（blob `abff9d15`）。**確認済み**：補完候補の`scoped`は現在のcategory・inst等を含む`filterTeachers(true)`、結果は`filterTeachers(false)`。**推測**：楽器候補の選択でカテゴリ条件が置換される場合、候補件数と結果件数が一致しない可能性。**再現・検証**：弦カテゴリ選択後にピアノ候補を選び、表示件数と結果を比較。**影響（推測）**：0件誤表示・講師発見率低下。**Claude指示**：選択後の仮フィルタで件数を計算し、複合条件テストを追加。**文面前→後（提案）**：「ピアノ 0件」→「ピアノ ○件」（実際の結果件数）。

5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象 `.github/workflows/score-migrate.yml:84-96`（blob `0c5f646b`）。**確認済み**：コミットと一時ブランチ削除に`if: success()`。**再現・検証**：隔離CIで移行失敗を注入し、両ステップが実行されないことを確認。**影響**：部分保存リスクの軽減。ただしPDF取得失敗の成功扱いは別途継続。**Claude指示**：失敗注入テストとログ確認を追加。**文面前→後（提案）**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・未解決の引き継ぎ

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `eaf84c9c`）にもawait後の状態復帰とfinally欠落。通信rejectのテストが必要。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続／今回未再検証**：`templates/core/template.js`のmailto中断時の注文保持。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdはゴールド文字on白2.80:1、入力枠線on白1.32:1を不適合と記載。実際の画面での適用は未測定。320/375/768/1440px、キーボード、VoiceOver、日英長文で要検証。
- **予約・Apple Calendar・継続検証**：`docs/lessons/APPLE_CALENDAR.md:5-15`（blob `5c9b9f12`）はDBを正本、確定時に希望削除、最大8回再試行と規定。実際のCalDAV同期・再試行は未検証。
- **その他の継続確認対象**：一般利用者・生徒・講師のスマホ/PC導線、共通ウィジェット・フォーム・モーダル、管理画面の誤操作防止、48h/72h/7日納期・JPY/USD・日本国内振込・通知メール・添付撤廃・Stripe・Supabase権限・テスト不足。確定仕様との一致は動的未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。コード上の懸念を実障害確定としない。本体コード・他ファイル・main・本番・PRマージは変更しない。

---

# 最新監査サマリー（2026-12-07 10:20 JST）

**新規の問題なし（前回09:22からのmain差分と今回の静的検査範囲）。** main `162e1b476a61061140960f148f663b501cb13fdc` と前回mainをGitHub compareで照合し `identical`（0コミット・0変更ファイル）。監査前のblob `cf363716928b5a690791be211d3918d83625bcbc` の全文を以下に保持。CLAUDE.md、Supabase workflow、楽譜移行・検査workflow、PDF検査ライブラリ、申込・Web相談フォーム、講師検索、Apple Calendar仕様をmainから再取得し、該当行を確認。仕様正本はCLAUDE.mdの指示どおりdocs/を優先。以下の再現手順は**未実施のテスト計画**であり実障害の再現ではない。

## 重要度上位5件（証拠／影響／Claude向け指示）

1. **OPS-001｜最優先・継続・本番未確認**。対象 `.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`（既存監査記録）。**確認済み**：`supabase migration list`の後に`supabase db push`を実行するコード。**未確認**：Actions実行ログ、本番DB適用履歴。**検証手順**：本番を変更せずActions実行SHAとmigration履歴を突合し、ステージングで保存・削除・予約を試す。**影響（条件付き）**：未適用なら管理操作失敗の可能性。**Claude指示**：適用済・未適用・不明を証跡で分類、無承認の本番変更禁止。**文面前→後（提案）**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」

2. **SCORE-NEW-002｜高・継続・コード確認済み**。対象 `.github/workflows/score-migrate.yml:69-74`（`0c5f646b`）、`.github/workflows/score-catalog-check.yml:69-74`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（`f00ec957`）。**確認済み**：`gh release download ... || echo "download failed"`が失敗を許容し、`if (pdf)`のときのみ内容検査。**検証手順**：隔離CIで欠落・破損・SHA不一致を注入、終了コードと検査数を照合。**影響（推測）**：PDF未取得でも検査を通過する可能性。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHA-256照合を必須化し、失敗時はCI失敗。**文面前→後（提案）**：「楽譜をダウンロード」→未検証版のみ「この楽譜は現在確認中です。準備完了後にダウンロードできます。」

3. **ORDER-NEW-001｜高・継続・実障害未再現**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（`19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`なし。**検証手順**：Promise reject・通信断・遅延を注入してボタン復帰、入力保持、二重受付を検査。**影響（推測）**：送信中表示固定・離脱。**Claude指示**：try/catch/finally、冪等キー、アクセシブルなエラー、異常系回帰テスト。**文面前→後（提案）**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

4. **TEACH-NEW-001｜高・継続・画面未再現**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:73-116`（`abff9d15`）。**確認済み**：候補用`scoped`は現行filtersの`filterTeachers(true)`。**推測**：候補を選んだ後の置換条件と件数がずれる可能性。**検証手順**：弦カテゴリ選択→ピアノ候補選択→候補件数と結果件数比較。**影響（推測）**：誤った0件案内。**Claude指示**：選択後の仮条件で件数を算出し、複合条件テストを追加。**文面前→後（提案）**：「ピアノ 0件」→「ピアノ ○件」（実測値）。

5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象 `.github/workflows/score-migrate.yml:84-96`（`0c5f646b`）。**確認済み**：コミット・一時ブランチ削除に`if: success()`。**検証手順**：隔離CIで移行失敗を注入し両処理が実行されないことを確認。**影響**：部分保存リスク低減、ただしPDF取得失敗を成功扱いする別問題は継続。**Claude指示**：失敗注入テストを追加。**文面前→後（提案）**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・継続課題

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（`eaf84c9c`）にawait後の状態復帰がありfinallyなし。通信rejectで入力保持・復帰・二重送信防止を検証。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続／今回未再検証**：`templates/core/template.js`のmailto中断時の注文状態。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdはゴールド文字on白2.80:1、入力枠線on白1.32:1を不適合として明記。実画面適用箇所は未測定。320/375/768/1440px、キーボード・VoiceOver、日英長文を確認する。
- **仕様整合・運用・セキュリティ**：一般利用者・生徒・講師のスマホ/PC導線、UI部品統一、管理画面の操作数・誤操作防止、48h/72h/7日納期・JPY/USD・国内振込・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。`docs/lessons/APPLE_CALENDAR.md:5-15`（`5c9b9f12`）はDB正本、確定時希望削除、最大8回再試行を記載するが実同期未検証。
- **限界**：公開・プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。本体コード・main・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 09:22 JST）

**新規の問題なし（最新mainとの差分および今回確認した静的コードの範囲）。** 前回08:23監査のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainをGitHubで比較し、`identical`（0コミット・0変更ファイル）。前回レポートblob `46424fcbd89d409e263bf20562a465d9c96b51cd` を全文継承。CLAUDE.md、Supabaseデプロイ、楽譜移行・検査workflow、申込・相談フォーム、講師検索、PDF検査ライブラリ、Apple Calendar仕様を再取得して確認した。**再現手順は未実施のテスト計画であり、実障害の再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続（本番未確認）**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`（過去監査記録）。**確認済み**：手動承認後の`supabase db push`。**未確認**：Actions実行ログと本番migration履歴。**再現・検証**：読み取り専用でworkflow実行SHA・ログと本番migration履歴を照合し、ステージングで管理画面の保存・削除・予約を試す。**影響（条件付き）**：未適用なら管理操作が失敗する可能性。**Claude指示**：適用済／未適用／不明を証跡付きで分類し、無承認の本番変更はしない。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続（コード確認済み）**。対象：`.github/workflows/score-migrate.yml:72`（`0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（`f00ec957`）。**確認済み**：PDFダウンロード失敗を`|| echo "download failed"`で許容し、`if (pdf)`の内側だけで内容検査。**再現・検証**：隔離CIでPDF欠落・破損・SHA不一致を注入し終了コードと検査対象数を確認。**影響（推測）**：PDF未取得時に内容検査が省略される。**Claude指示**：変更対象PDFの取得・存在・ページ数・SHA-256を必須化し異常時はCI失敗。**文面前→後**：「楽譜をダウンロード」→未検証版は「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続（実障害未再現）**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（`19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の経路にfinallyなし。**再現・検証**：Promise reject・通信断を注入しボタン復帰・入力保持・二重受付を確認。**影響（推測）**：送信中表示が固定され得る。**Claude指示**：try/catch/finally、冪等キー、role=alert、異常系テスト。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続（実画面未再現）**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（`abff9d15`）、`frontend/src/lib/teacherSuggest.ts`（前回記録）。**確認済み**：候補件数の元データが現行filtersを用いた`filterTeachers(true)`。**推測**：候補選択後の条件と表示件数が一致しない可能性。**再現・検証**：弦カテゴリ選択→ピアノ候補選択→件数を比較。**影響（推測）**：誤った0件案内。**Claude指示**：選択後の仮条件で件数を算出し複合条件回帰テスト。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（`0c5f646b`）。**確認済み**：コミット・一時ブランチ削除に`if: success()`。**再現・検証**：隔離CIで移行失敗を注入し両処理が実行されないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗を成功扱いする別問題は継続。**Claude指示**：失敗注入回帰テストを追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・継続事項

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（`eaf84c9c`）にawait後の状態復帰がありfinallyなし。rejectテスト・入力保持・重複送信防止を実装。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js`のmailto起動・中断・復帰の注文状態は今回未再検証。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdのゴールド文字on白2.80:1、入力枠線on白1.32:1を既存課題として継承。現行実画面への適用箇所は未測定。320/375/768/1440px、キーボード、スクリーンリーダー、日英長文を検証。
- **管理・仕様・セキュリティ**：一般利用者・生徒・講師のスマホ/PC導線、UI部品統一、管理画面操作数・誤操作防止、料金・48h/72h/7日納期・JPY/USD・国内銀行振込・多言語・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。Apple Calendar仕様（`docs/lessons/APPLE_CALENDAR.md`、`5c9b9f12`）に確定時の希望予定削除・最大8回再試行の記載を確認したが実同期未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ・PC実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。コード上の懸念と実障害を区別。本体コード・main・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 08:23 JST）

**新規の問題なし（最新mainの差分および再取得した静的コードの範囲）。** 07:20監査のmain `162e1b476a61061140960f148f663b501cb13fdc` と今回のmainを比較し、`identical`（0コミット、0変更ファイル）を確認。監査履歴（前回blob `3629bbb2c6cb124235efdc4cd4c85d6d0077f52d`）は下記に全文引き継いだ。CLAUDE.mdと関連する8ファイルをmainから再取得し、コード上の該当行とSHAを再確認。**再現手順は未実施のテスト計画であり、実際の障害再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続（本番未確認）**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`（前回記録）。**確認済み**：`supabase db push`の呼出し。**未確認**：Actions成功履歴、本番migration適用状況。**再現・検証**：読み取り専用で実行SHA・Actionsログ・migration履歴を照合し、ステージングで管理画面の保存・削除・予約を検証。**影響（条件付き）**：未適用の場合に管理操作が失敗し得る。**Claude指示**：適用済／未適用／不明を証跡付きで判定し、承認なしに本番DBを変更しない。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続（コード確認済み）**。対象：`.github/workflows/score-migrate.yml:72`（`0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。**確認済み**：両workflowの`gh release download ... || echo "download failed"`と`if (pdf)`。**再現・検証**：隔離CIで欠落・破損・SHA不一致を注入し、検査数と終了コードを確認。**影響（推測）**：PDF未取得でも検査通過の可能性。**Claude指示**：変更PDFの取得、存在、ページ数、SHA-256を必須化し、異常時CIを失敗させる。**文面前→後**：「楽譜をダウンロード」→未検証版は「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続（実障害未再現）**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（`19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の経路にfinallyがない。**再現・検証**：Promise rejectと通信断を注入しボタン復帰・入力保持・重複受付を確認。**影響（推測）**：送信中表示が固定される可能性。**Claude指示**：try/catch/finally、冪等キー、role=alert、異常系テストを追加。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続（画面未再現）**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（`abff9d15`）、`frontend/src/lib/teacherSuggest.ts`（前回記録）。**確認済み**：候補の`scoped`は現行filtersで`filterTeachers(true)`を計算。**推測**：候補選択後の条件と候補件数がずれる可能性。**再現・検証**：弦カテゴリ→ピアノ候補選択で表示件数と結果件数を比較。**影響（推測）**：誤った0件表示。**Claude指示**：選択後の仮条件で件数を算出し複合条件回帰テスト。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消（実行未検証）**。対象：`.github/workflows/score-migrate.yml:85,96`（`0c5f646b`）。**確認済み**：コミットと一時ブランチ削除に`if: success()`。**再現・検証**：隔離CIで移行失敗を注入しコミット・削除が走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗を成功扱いする別問題は継続。**Claude指示**：失敗注入回帰テスト追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査と未解決事項

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（`eaf84c9c`）に送信中状態復帰のfinallyなし。rejectテスト、入力保持、重複防止を追加。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js`のmailto起動・中断・復帰時の注文状態は今回未再検証。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.md（`6ea418fb`）にゴールド文字on白2.80:1、入力枠線on白1.32:1の不足が明記。実画面適用箇所は未測定。320/375/768/1440px、キーボード、VoiceOver、日英長文を確認する。
- **仕様・管理・セキュリティ**：一般利用者・生徒・講師のスマホ/PC導線、UI部品・モーダル・エラーの統一、管理画面の操作数と誤操作防止、料金・48h/72h/7日納期・JPY/USD・国内銀行振込・多言語・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。Apple Calendar仕様（`docs/lessons/APPLE_CALENDAR.md`、`5c9b9f12`）には最大8回の再試行があるが実同期は未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。静的コード上のリスクと実障害を区別。main・本体コード・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 07:20 JST）

**新規の問題なし（main差分・今回取得した静的コードの範囲）。** 前回06:23のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainの比較は `identical`（0コミット・0変更ファイル）。前回監査blob `52eca4619809eed4147bb2857faca16a62efaf03` の全文を以下に継承した。今回CLAUDE.md、Supabaseデプロイ、楽譜移行・検査、申込・相談フォーム、講師検索、Apple Calendar仕様、テンプレート共通コードを照合。**以下の再現手順は未実施のテスト計画であり、実障害を再現したものではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：手動確認後の`supabase db push`をコードで確認。**未確認**：本番migration履歴とActions成功ログ。**検証**：Actionsの実行SHA・適用ログと本番migration履歴を読み取り専用で照合、ステージングで保存・削除・予約を操作。**影響（条件付き）**：未適用なら管理操作が失敗し得る。**Claude指示**：適用済／未適用／不明を証跡付きで判定し、本番DBを無承認で変更しない。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コードで確認**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。**確認済み**：PDF取得失敗を`|| echo "download failed"`で許容し、`if (pdf)`で内容検査を省略可能。**検証**：隔離CIで欠落・破損・SHA不一致を注入、終了コードと検査数を照合。**影響（推測）**：未取得PDFが検査合格扱いとなる可能性。**Claude指示**：変更PDFの取得・存在・ページ数・SHA-256を必須化、異常時はCI失敗。**文面前→後**：「楽譜をダウンロード」→未検証版のみ「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（現行パスを再取得し確認）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`にfinallyなし。別経路にはfinallyあり。**検証**：Promise reject・通信断を注入し、ボタン復帰・入力保持・二重受付を検査。**影響（推測）**：送信中固定・離脱。**Claude指示**：try/catch/finally、冪等キー、role=alert、異常系テスト。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補用`scoped`は現行filtersで`filterTeachers(true)`を計算。**推測**：候補選択後の置換条件と件数がずれる可能性。**検証**：弦カテゴリ選択→ピアノ候補選択→候補件数と結果件数を比較。**影響（推測）**：誤った0件案内。**Claude指示**：選択後の仮条件で件数算出、複合条件回帰テスト。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。**確認済み**：コミットと一時ブランチ削除に`if: success()`。**検証**：隔離CIで移行失敗を注入しコミット・削除が走らないことを確認。**影響**：部分保存リスク低減。ただし取得失敗を成功扱いする別問題は継続。**Claude指示**：失敗注入回帰テスト追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・継続管理

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`にfinallyなし。Claude指示：try/catch/finally、入力保持、二重送信防止、rejectテスト。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js:32-33,202-205,367-373`にmailto案内と遷移を確認。メールアプリ中断後の注文状態は未検証。Claude指示：中断・復帰・再開の実操作テスト。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1は不足。適用箇所の実画面測定は未実施。320/375/768/1440px、キーボード、スクリーンリーダー、日英長文、検索候補の初見導線を確認する。
- **仕様整合・管理・セキュリティ**：一般利用者・生徒・講師のスマホ/PC導線、UI部品・モーダル・エラー統一、管理画面の操作数・誤操作防止、料金・48h/72h/7日納期・JPY/USD・国内銀行振込・多言語・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。Apple Calendar仕様書はDB正本・確定時希望削除・最大8回再試行を記載するが、実同期は未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。コード上のリスクと実障害を区別。本体コード・main・本番・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 06:23 JST）

**新規の問題なし（main差分と取得済み静的コードの範囲）。** 前回05:15のmain `162e1b476a61061140960f148f663b501cb13fdc` と今回のmainを比較：`identical`（0コミット・0変更ファイル）。今回、CLAUDE.md、監査履歴、Supabase・PDF workflow、PDF検査、申込フォーム、Web相談フォーム、講師検索、楽譜検索、Apple Calendar仕様を再取得・照合した。前回レポートblob `9ed120dd21aa10ffb0141e642dc2fb519efd76bf` の全文を以下に引き継ぐ。**以下の再現手順は未実施のテスト計画であり、実障害の再現を意味しない。**

## 重要度上位5件（確認済みと推測を区別）

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：手動承認型workflowに`supabase db push`。**未確認**：本番migration履歴とActions実行成功。**再現・検証手順**：Actionsの実行SHA・適用ログと本番migration履歴を読み取り専用で照合、ステージングで保存・削除・予約操作。**影響（条件付き）**：未適用なら管理操作が失敗する可能性。**Claude向け指示**：証跡を示して適用済／未適用／不明に分類。本番DBを無承認で変更しない。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コードで確認**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。**確認済み**：`gh release download ... || echo "download failed"`、PDFが存在する場合のみ検査する`if (pdf)`。**再現・検証手順**：隔離CIで欠落・破損・SHA不一致を注入し検査数と終了コードを確認。**影響（推測）**：未取得PDFが未検査のまま合格扱いになるリスク。**Claude向け指示**：変更PDFの取得・存在・ページ数・SHA-256を必須化し異常時CIを失敗させる。**文面前→後**：「楽譜をダウンロード」→未検証版のみ「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の経路にfinallyなし。同ファイルの別経路にはfinallyあり（347-348行）。**再現・検証手順**：該当経路でPromise rejectと通信断を注入し、ボタン復帰・入力保持・重複受付を検査。**影響（推測）**：送信中固定、離脱。**Claude向け指示**：該当経路にtry/catch/finally、冪等キー、role=alert、異常系テスト。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補用`scoped`は現在のfiltersで`filterTeachers(true)`を計算。**推測**：候補選択後に置換される条件と件数計算がずれる可能性。**再現・検証手順**：弦カテゴリ選択→ピアノ候補選択→候補件数と結果件数比較。**影響（推測）**：誤った0件案内。**Claude向け指示**：選択後の仮条件で候補件数計算、複合条件回帰テスト。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。**確認済み**：コミットと一時ブランチ削除の双方に`if: success()`。**再現・検証手順**：隔離CIで移行失敗を注入しコミット・削除が実行されないことを確認。**影響**：部分保存リスクを低減するがPDF取得失敗の正常扱いは別問題。**Claude向け指示**：失敗注入回帰テストを追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・引継ぎ

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`に送信中状態の復帰がawait後にありfinallyなし。Claude指示：try/catch/finally、入力保持、二重送信防止、rejectテスト。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続（今回未再取得）**：`templates/core/template.js`のmailto中断時の注文保持を検証。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1はコントラスト不足。実画面の適用箇所は未測定。320/375/768/1440px、長い日英文字列、キーボード・スクリーンリーダー・検索候補の導線を検証。
- **UI・管理・仕様整合**：一般利用者・生徒・講師のスマホ/PC導線、ボタン・フォーム・モーダル・エラーの統一、管理画面操作数・誤操作防止、料金・48h/72h/7日納期・JPY/USD・国内銀行振込・多言語・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。Apple Calendar仕様にDB正本・確定時希望削除・最大8回再試行の記載があるが実同期未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド/E2E、Actions成功ログ、本番Supabase・Stripe・メール・Apple CalDAVは未検証。静的コード上のリスクを実障害と断定しない。監査用ブランチの本レポート以外は変更しない。

---

# 最新監査サマリー（2026-12-07 05:15 JST）

**新規の問題なし（main差分と今回取得できた静的コードの範囲）。** 前回04:23のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainのGitHub比較は `identical`（追加0コミット・変更0ファイル）。既存レポートblob `c73577447b22579072717b5134cc70c434d5b891` を読み、未解決課題・過去の監査履歴を下段へ全文継承。**以下の再現手順はテスト計画であり、実障害の再現結果ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：承認型workflowに`supabase db push`。**未確認**：Actions成功ログ・本番migration履歴。**検証手順**：Actionsの実行SHAと本番migration履歴を読み取り専用で照合、ステージングで保存・削除・予約操作。**影響（条件付き）**：未適用なら管理機能失敗。**Claude指示**：適用済／未適用／不明を証跡付きで分類。本番DBの無承認変更禁止。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード上確認**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。**確認済み**：両workflowに`gh release download ... || echo "download failed"`、PDF不在時に内容検査を飛ばす分岐。**検証手順**：隔離CIで欠落・破損・SHA不一致を注入、終了コードと検査数を確認。**影響（推測）**：未検査PDFの合格扱い。**Claude指示**：変更PDFの取得・存在・ページ数・SHA-256を必須化、異常時はCI失敗。**文面前→後**：「楽譜をダウンロード」→未検証版のみ「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-297`。**前回までに確認済み**：`setSubmitting(true)`から`await submitOrder(payload())`に進み`finally`なし。**今回**：該当パスのfetchは404のため再取得できず。**検証手順**：正しい現行パスを特定してPromise reject・通信断を注入しボタン復帰・入力保持・重複受付を確認。**影響（推測）**：送信中固定・申込離脱。**Claude指示**：現行パス特定後にtry/catch/finally、冪等キー、role=alert、異常系テスト。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補用`scoped`は現在の条件で`filterTeachers(true)`を計算。**推測**：候補選択後に置換する条件との不一致。**検証手順**：弦カテゴリ→ピアノ候補を選択し候補件数と結果件数を比較。**影響（推測）**：誤った0件表示。**Claude指示**：候補選択後の仮条件で件数を計算し複合条件テスト。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。**確認済み**：コミット・一時ブランチ削除に`if: success()`。**検証手順**：隔離CIで移行失敗を注入しコミット・削除が走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗の正常扱いは別件。**Claude指示**：失敗注入回帰テスト追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査・継続事項

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx`の通信例外処理。try/catch/finally・入力保持・重複送信防止をテスト。文面前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js`のmailto中断時注文保持。文面前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1。実画面未測定。320/375/768/1440px、キーボード、スクリーンリーダー、長い日英曲名を検証。
- **UX・仕様・安全性**：一般利用者・生徒・講師のスマホ/PC導線、UI部品・モーダル・エラーの統一、管理画面操作数、料金・48h/72h/7日納期・JPY/USD・国内銀行振込・多言語・通知・メール・予約・添付撤廃・Stripe・Supabase権限は動的未検証。Apple CalendarのDB正本・確定時希望削除・最大8回再試行は仕様文書上の記述であり実同期未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAV連携は未実施。main・本体コード・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 04:23 JST）

**新規の問題なし（main差分と今回再確認した静的コードの範囲）。** 前回03:15 JSTのmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainの比較は `identical`（0コミット・0ファイル）。前回レポート全文（blob `e4640e11770ad7879363c2f0501e36efad232932`）を取得し、下に履歴・未解決課題を継承した。CLAUDE.md、Supabase/PDF workflow、PDF検査コード、申込・Web相談フォーム、講師検索、楽譜検索、Apple Calendar仕様をmainから再取得。**以下の再現手順は検証計画であり、実障害の再現結果ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番適用未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。**根拠・確認済み**：手動承認型workflowに`supabase db push`。**未確認**：Actions成功履歴・本番migration適用。**再現/検証**：読み取り専用でActionsの実行SHAと本番migration履歴を照合し、ステージングで管理画面の保存・削除・予約を操作。**影響（条件付き）**：未適用なら管理機能が失敗し得る。**Claude指示**：適用済・未適用・不明を証跡付きで分類し、無承認の本番DB変更を禁止。**文面前→後**：「保存失敗理由なし」→「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コードで確認**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。**根拠・確認済み**：`gh release download ... || echo "download failed"`と`if (pdf)`があり、取得失敗時のPDF内容検査を省略し得る。**再現/検証**：隔離CIで欠落・破損・SHA不一致を注入し終了コードと検査対象数を確認。**影響（推測）**：未検査PDFが合格扱いになるリスク。**Claude指示**：変更PDFの取得・存在・ページ数・SHA-256を必須化し、失敗時はCIを失敗させる。**文面前→後**：「楽譜をダウンロード」→（未検証版のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-297`。**根拠・確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→復帰処理で`finally`がない。**再現/検証**：Promise rejectと通信断を注入し、ボタン復帰・入力保持・二重受付を確認。**影響（推測）**：送信中固定・申込離脱。**Claude指示**：try/catch/finally、冪等キー、role=alert、異常系回帰テスト。**文面前→後**：「送信中…」固定→「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`、`frontend/src/lib/teacherSuggest.ts`。**根拠・確認済み**：候補件数用`scoped`は現行条件による`filterTeachers(true)`を使用。**推測**：候補選択後の条件と候補件数の計算条件が不一致となる可能性。**再現/検証**：弦カテゴリ選択後にピアノ候補を選び、候補件数と結果件数を比較。**影響（推測）**：誤った0件案内。**Claude指示**：候補選択後の仮条件で件数再計算し複合条件テスト追加。**文面前→後**：「ピアノ 0件」→「ピアノ ○件」（実測値）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。**根拠・確認済み**：コミットと一時ブランチ削除の`if: success()`。**再現/検証**：隔離CIで移行失敗を注入し後続コミット・削除が走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗の正常扱いは別件。**Claude指示**：失敗注入回帰テストを追加。**文面前→後**：「楽譜をダウンロード」（未完成時）→「楽譜を準備中です」。

## 横断監査と未解決課題

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-146`は通信awaitにfinallyがない。Claude指示：try/catch/finally、入力保持、二重送信対策とrejectテスト。文面前→後：「送信中…」固定→「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続／今回未再取得**：`templates/core/template.js`のmailto中断時の未送信注文保持。Claude指示：メールアプリ中断・復帰・再開テスト。文面前→後：「メールアプリで送信してください」→「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdはゴールド文字on白2.80:1、入力枠線on白1.32:1を不足と記載。実画面の適用箇所・実測は未確認。楽譜検索は10件表示をコードで確認。320/375/768/1440px、キーボード、スクリーンリーダー、長い日英曲名、初見検索導線を検証する。
- **導線・UI・管理**：一般利用者・生徒・講師のスマホ/PC導線、ボタン・フォーム・モーダル・エラーの統一、管理画面操作数・誤操作防止は実操作未検証。
- **仕様整合・セキュリティ**：48h/72h/7日納期、料金、JPY/USD、国内銀行振込、多言語、通知・メール、予約、添付撤廃、Stripe、Supabase権限・認証・入力検証は本番未検証。Apple Calendar仕様はDB正本、確定時の希望削除、最大8回再試行を記載しているが実同期未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAVの動的確認は未実施。コード上の懸念を実障害と断定しない。監査対象main、保存先は監査ブランチの本ファイルのみ。本体コード・main・本番・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 03:15 JST）

**新規の問題なし（main差分・今回再取得した静的コードの範囲）。** 前回02:14のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainをGitHub compareで照合：`identical`、追加0コミット、変更0ファイル。監査ブランチの前回全文（blob `7c493bd59336fdbd4207f0be10095c8df62e8e67`）を取得し、以下に全文継承。CLAUDE.md、Supabase/PDF workflow、PDF検査、申込フォーム、講師検索、Web相談フォーム、楽譜検索、Apple Calendar仕様をmainから再取得。**再現手順は未実施の検証計画であり、実障害を再現した意味ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：手動承認後に`supabase db push`を実行するコード。**未確認**：本番migration履歴・Actions成功ログ。**再現・検証**：Actionsの成功実行SHAと本番migration履歴を読み取り専用で突合し、ステージングで管理保存・削除・予約操作を試す。**影響（条件付き）**：未適用なら管理操作失敗。**Claude修正指示**：証跡付きで適用済／未適用／不明に分類し、本番DBを無承認変更しない。**文面改善**：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／静的コードで確認**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:119-125`（blob `f00ec957`）。**確認済み**：両workflowの`gh release download ... || echo "download failed"`と検査の`if (pdf)`により未取得PDFの内容検査を省略できる。**再現・検証**：隔離CIで欠落・破損・SHA不一致を注入し終了コード・検査件数を確認。**影響（推測）**：未取得PDFを検査済みと誤認。**Claude修正指示**：新規/変更対象の取得・存在・ページ数・SHA-256照合を必須化し失敗時にCIを失敗させる。**文面改善**：前「楽譜をダウンロード」→後（未検証版のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-297`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`でfinallyなし。**再現・検証**：Promise reject/通信断を注入して送信ボタン復帰・入力保持・重複受付を確認。**影響（推測）**：送信中固定・申込離脱。**Claude修正指示**：try/catch/finally、冪等キー、role=alert、異常系テストを追加。**文面改善**：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補件数用の`scoped`は現在のフィルタを参照する`filterTeachers(true)`。**推測**：選択後の置換条件と候補件数の条件が一致しない可能性。**再現・検証**：弦カテゴリ選択→ピアノ候補選択→候補件数と検索結果件数を比較。**影響（推測）**：誤った0件表示。**Claude修正指示**：候補選択後の仮条件で件数再計算、複合条件テスト。**文面改善**：前「ピアノ 0件」→後「ピアノ ○件」（実測件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。**確認済み**：コミット・一時ブランチ削除に`if: success()`。**再現・検証**：隔離CIで移行失敗を注入し後続コミット・削除が走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗の正常扱いは別件で継続。**Claude修正指示**：失敗注入回帰テスト追加。**文面改善**：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 横断監査・未解決課題・検証限界

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx:137-146`（blob `eaf84c9c`）は送信中ガードを備えるがawaitのfinallyがない。Claude指示：try/catch/finally、入力保持、reject時復帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続（今回未再取得）**：`templates/core/template.js`のmailto中断時の未送信注文保持。Claude指示：メールアプリから戻る・中断・再開の回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UX・アクセシビリティ**：CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1は改善要。適用箇所・実際の画面は未測定。楽譜検索`ScoreSearch.tsx`（blob `5c2409cc`）は10件表示を確認。320/375/768/1440px、長い日英曲名、キーボード・スクリーンリーダー、検索候補への初見導線を実画面で検証する。一般利用者・生徒・講師の導線、部品・モーダル・エラー統一、管理画面操作数と誤操作防止は未実測。
- **仕様整合・安全性**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、多言語、通知・メール・予約・添付撤廃、Stripe、Supabase権限・認証・入力検証は本番未検証。Apple Calendar仕様`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）のDB正本、確定時の希望削除、最大8回再試行は文書で確認したが実同期は未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・Apple CalDAVの動的検証は未実施。コード上の懸念と実障害を混同しない。対象main、書込先は監査ブランチの本ファイルのみ。main・本体コード・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 02:14 JST）

**新規の問題なし（今回のmain差分・静的コード監査の範囲）。** 前回01:14のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainをGitHub compareで照合し、`identical`、追加0コミット、変更0ファイル。CLAUDE.md（blob `6ea418fb`）と監査ブランチの前回全文（blob `647d69b2`）を取得。下記7箇所をmainから再取得してSHAと該当コードを確認した。過去の未解決課題・監査履歴は後段に全件継承。**再現手順は未実施のテスト計画であり、実障害の再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：workflowは`supabase db push`を実行する構成。**未確認**：本番migration履歴・Actions成功ログ。**検証手順**：本番migration履歴とActions実行SHAを読み取り専用で突合し、ステージングで保存・削除・予約操作を実行。**影響（未適用時）**：管理操作失敗の可能性。**Claude指示**：適用済／未適用／不明を証跡付きで分類。本番DBは無承認変更禁止。**文面**：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード上懸念**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。**確認済み**：両workflowに`gh release download ... || echo "download failed"`、検査に`if (pdf)`があり、取得失敗時にPDF内容検査を省略可能。**検証手順**：隔離CIで欠落・破損・SHA不一致を注入し終了コード・検査件数を確認。**影響（推測）**：未取得PDFを検査済みと誤認。**Claude指示**：対象PDFの取得・存在・ページ数・SHA-256照合を必須化し異常系テスト追加。**文面**：前「楽譜をダウンロード」→後（未検証版のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。**確認済み**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`なし。**検証手順**：Promise reject・通信断を注入しボタン復帰・入力保持・再送重複を確認。**影響（推測）**：送信中固定・申込離脱。**Claude指示**：try/catch/finally、冪等性、role=alert、異常系回帰テスト。**文面**：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補件数の元データ`scoped`は`filterTeachers(true)`を利用し現行選択条件で絞る。**推測**：候補を選ぶと変更される条件と候補件数の条件が異なる可能性。**検証手順**：弦カテゴリ→ピアノ候補選択、候補件数と結果件数を比較。**影響**：0件と誤表示する可能性。**Claude指示**：選択後の仮条件で件数再計算、複合条件テスト。**文面**：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。**確認済み**：関連ステップの`if: success()`。**検証手順**：隔離CIで移行失敗を注入しコミット・後続削除が走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗を正常扱いする別件は継続。**Claude指示**：失敗注入回帰テスト追加。**文面**：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 横断監査・未解決事項

- **WEB-001・継続**：`frontend/src/components/forms/WebConsultForm.tsx`の通信例外復帰。Claude指示：try/catch/finally、入力保持・二重送信防止・rejectテスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js`のmailto中断時の未送信注文保持。Claude指示：メールアプリから戻る・中断・再開を検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠線on白1.32:1の不足を明記。実画面の適用箇所は未測定。一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・ボタン・フォーム・モーダル・エラー表示の統一、管理画面操作数・誤操作防止も未実測。楽譜検索の10件表示・検索候補集約は320/375/768/1440px、Tab/Enter、VoiceOver、長い日英曲名で検証する。
- **仕様整合・安全性**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、多言語、通知・メール・予約・添付撤廃、Stripe、Supabase権限・認証・入力検証は本番未検証。Apple Calendar仕様`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）には正本DB、確定時の希望削除、最大8回再試行が明記されるが、実同期未検証。
- **検証限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actionsログ・本番Supabase・Stripe・メール・Apple CalDAVは未検証。静的コードの懸念と実障害を混同しない。監査対象main、保存先は監査ブランチの本ファイルのみ。本体コード・main・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 01:14 JST）

**新規の問題なし（今回確認したmain差分・静的コードの範囲）。** 前回00:20 JSTのmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainをGitHub compareで照合し `identical`（追加0コミット・変更0ファイル）。CLAUDE.md（blob `6ea418fb`）を再取得し、仕様の正本がdocs/であること、UI状態・アクセシビリティ・運用制約を確認。監査ブランチの前回レポート（blob `9180b8fc`）を取得し未解決課題・履歴を全件継承した。対象コード・仕様の再取得結果：`.github/workflows/supabase-deploy.yml`（blob 369bea2b）、`.github/workflows/score-migrate.yml`（blob 0c5f646b）、`.github/workflows/score-catalog-check.yml`（blob fbed30b5）、`frontend/scripts/lib/catalogCheck.mjs`（blob f00ec957）、`frontend/src/components/orders/ServiceOrderForm.tsx`（blob 19030362）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob abff9d15）、`docs/lessons/APPLE_CALENDAR.md`（blob 5c9b9f12）、`frontend/src/components/scores/ScoreSearch.tsx`（blob 5c2409cc）。**以下の再現手順は未実施のテスト計画であり、実障害の再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。確認済み：前回までにworkflowの`supabase db push`を確認、main差分なし。未確認：本番migration履歴・Actions成功ログ。検証手順：本番DBのmigration履歴とActionsの実行SHAを読み取り専用で照合し、ステージングで保存・削除・予約を検証。影響（未適用の場合）：管理操作が失敗する可能性。Claude指示：適用済／未適用／不明を証跡付きで分類し、無承認で本番DBを変更しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード上懸念**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。確認済み（前回監査）：`gh release download ... || echo "download failed"`と`if (pdf)`による取得失敗時の検査省略経路。検証手順：隔離CIでPDF欠落・破損・SHA不一致を注入し、終了コード・検査件数を照合。影響（推測）：未取得PDFを検査済みと誤認。Claude指示：全件取得・存在・ページ数・SHA-256照合を必須化、異常系テスト追加。文面：前「楽譜をダウンロード」→後（未検証版のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。確認済み（前回監査）：通常経路の`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`なし。検証手順：Promise reject・通信断を注入し送信ボタン復帰・入力保持・再送重複を確認。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等キー、role=alert、通信異常回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`、`frontend/src/lib/teacherSuggest.ts`。確認済み（前回監査）：候補件数に`filterTeachers(true)`を使用。検証手順：弦カテゴリ選択→ピアノ候補選択で候補数と結果数を比較。影響（推測）：選択前の条件による誤った0件表示。Claude指示：候補選択後の仮条件で件数を計算し複合条件テスト追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。確認済み（前回監査）：関連ステップの`if: success()`。検証手順：隔離CIで移行失敗を注入しコミットが走らないことを確認。影響：部分保存リスク低減。ただしPDF取得失敗の正常扱いは別途継続。Claude指示：失敗注入回帰テスト追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 横断監査・継続課題

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`の通信例外時の送信状態復帰。Claude指示：try/catch/finally、入力保持・二重送信防止・rejectテスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・未再検証**：`templates/core/template.js`のmailto後の未送信注文保持。Claude指示：メールアプリから戻る・中断・再開を検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UX・アクセシビリティ**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠線on白1.32:1のコントラスト不足を明記。実画面の適用箇所は未実測。一般利用者・生徒・講師のスマホ/PC導線、ボタン・ウィジェット・モーダル・エラー統一、管理画面操作数・誤操作防止は未実測。楽譜検索の10件表示・検索候補方式について320/375/768/1440px、Tab/Enter、VoiceOver、長い日英曲名を検証する。
- **仕様整合・安全性**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃、Apple CalDAVの同期と最大8回再試行は本番未検証。Stripe・Supabase権限・認証・入力検証の動的テスト、ビルド・E2E・Actionsログも未実施。仕様に合うと断定しない。
- **公開・プレビュー**：今回ブラウザでの実操作、スマホ/PC実機は未実施。コード上の懸念と実障害を区別する。監査対象はmain、保存先は監査ブランチの本ファイルのみ。main・本体コード・本番環境・PR #91は変更しない。

---

# 最新監査サマリー（2026-12-07 00:20 JST）

**新規の問題なし（最新main差分・取得した静的コードの範囲）。** 前回23:22のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainのGitHub compareは `identical`（追加0コミット・変更0ファイル）。前回の監査全文を監査ブランチから取得して履歴・未解決課題を継承した。CLAUDE.md（blob `6ea418fb`）、Supabase/PDF workflow、PDF検査、申込フォーム、講師検索、Apple Calendar仕様を最新mainから再取得し、下記blob SHAと該当箇所を確認した。**再現手順は未実施のテスト計画であり、実障害の再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：`supabase db push` 呼び出し。**未確認**：本番migration適用履歴とActions成功ログ。**再現・検証手順**：Actionsの実行SHAと本番migration履歴を読み取り専用で突合し、ステージングで管理保存・削除・予約を検証。**影響（条件付き）**：未適用時は管理操作失敗。**Claude指示**：適用済／未適用／不明を証跡付きで分類、本番DBを無承認変更しない。**文面**：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認、実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。**確認済み**：両workflowの`gh release download ... || echo "download failed"`、検査の`if (pdf)`。**再現手順**：隔離CIでPDF欠落・破損・SHA不一致を注入し終了コードと検査対象件数を比較。**影響**：未取得PDFを検査済みと誤認する可能性。**Claude指示**：取得・存在・ページ数・SHA-256の全件必須検証、異常系テスト追加。**文面**：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認、実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。**確認済み**：通常申込経路の`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`なし。**再現手順**：通信reject・切断を注入し送信ボタン復帰・入力保持・再送重複を確認。**影響**：送信中固定、申込離脱の可能性。**Claude指示**：try/catch/finally、冪等性、role=alert、異常系回帰テスト。**文面**：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補用`scoped`は`filterTeachers(true)`で現行フィルタを参照。**推測**：選択後の置換条件と候補件数が不一致になる可能性。**再現手順**：弦カテゴリ指定→ピアノ候補選択→候補件数と結果件数を比較。**影響**：誤った0件表示の可能性。**Claude指示**：選択後の仮適用条件で件数を計算し複合条件テスト。**文面**：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。**確認済み**：関連ステップの`if: success()`。**再現手順**：隔離CIで移行失敗を注入しコミットが走らないことを確認。**影響**：部分保存リスク低減。ただしPDF取得失敗を成功扱いする別件は継続。**Claude指示**：失敗注入回帰テストを追加。**文面**：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 横断的な継続事項と検証限界

- **WEB-001・継続**：`WebConsultForm.tsx`の通信例外復帰。Claude指示：finally・入力保持・再送テスト。文面：前「送信中…」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001・継続**：`templates/core/template.js`のmailto中断時注文保持。Claude指示：中断・復帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・継続**：CLAUDE.mdのゴールド文字on白2.80:1、入力枠線on白1.32:1は基準未満。ただし実使用箇所は未実測。320/375/768/1440px、日英、キーボード・スクリーンリーダーで実測が必要。前回ScoreSearchの検索候補集約による初見UXの懸念も未再現。
- **仕様整合・未検証**：一般利用者・生徒・講師のスマホ/PC導線、UI部品・フォーム・モーダル・エラー表示の統一、管理画面の操作数・誤操作、料金、48h/72h/7日納期、JPY/USD、国内銀行振込、多言語、通知・メール・予約・添付撤廃、アクセス制御。Apple Calendar仕様`docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）は最大8回再試行を規定するが実同期は未検証。
- **未実施**：公開・プレビュー画面の実操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・Apple CalDAV、動的セキュリティ検査。静的懸念を実障害と断定しない。**本体コード・他ファイル・main・本番環境は変更せず、PR #91はマージしない。**

---

# 最新監査サマリー（2026-12-06 23:22 JST）

**新規の問題なし（main差分・取得できた静的コードの範囲）。** 前回22:14のmain `162e1b476a61061140960f148f663b501cb13fdc` と最新mainを比較した結果 `identical`（追加0コミット、変更0ファイル）。前回監査全文を監査ブランチから取得し、未解決課題と履歴を引き継いだ。CLAUDE.mdの仕様優先順位・技術制約・アクセシビリティ規約を再確認。以下の関連コードを最新mainから再取得しblob SHAを照合。**以下の再現手順は未実施のテスト計画であり、実障害を再現したという意味ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番状態未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。確認済み：`supabase db push` の実行コードが存在。本番migration履歴・Actions成功ログは未取得。再現計画：実行SHAと本番migration一覧を読み取り専用で突合し、ステージングで保存・削除・予約を試す。想定影響：未適用時に管理操作が失敗。Claude指示：適用済／未適用／不明を証跡付きで分類、本番DB無承認変更禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認、実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。確認済み：`gh release download ... || echo "download failed"` と `if (pdf)` が存在。再現計画：隔離CIでPDF欠落・破損・SHA不一致を注入し、検査失敗と終了コードを確認。想定影響：未取得PDFを検査済みと誤認。Claude指示：期待全PDFの取得・存在・ページ数・SHA-256照合を必須化、異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認、実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。確認済み：通常申込経路に `setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` があり、例外時のfinallyなし。再現計画：通信reject・切断を注入しボタン復帰・入力保持・再送時重複を確認。想定影響：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。確認済み：候補件数計算が `filterTeachers(true)` で現在のフィルタを参照。推測：候補選択後の置換条件と件数不一致の可能性。再現計画：弦カテゴリ指定→ピアノ候補選択→候補数と結果数を比較。想定影響：誤った0件表示。Claude指示：選択後の仮適用条件で件数算出し複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。確認済み：関連ステップに `if: success()`。再現計画：隔離CIで移行失敗を注入しコミット不実行を確認。影響：部分保存リスク低減。ただしPDF取得失敗を成功扱いする別件は継続。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 横断確認・その他の継続事項

- CLAUDE.mdで確認：仕様正本は `docs/`、静的Next.js、Supabase、Stripe、Apple Calendar連携。ゴールド文字on白2.80:1、入力枠線on白1.32:1はコントラスト不足。実際の使用箇所は未実測。一般利用者・生徒・講師のスマホ/PC導線、部品・フォーム・モーダル・エラー表示の統一、管理画面の操作数と誤操作防止は実機未検証。
- **WEB-001／継続**：`WebConsultForm.tsx`の通信例外時復帰。Claude指示：finally・入力保持・再送テスト。文面：前「送信中…」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto中断時注文保持。Claude指示：中断・復帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- 料金・48h/72h/7日納期・JPY/USD・国内銀行振込・通知・メール・予約・添付撤廃・アクセス制御の本番整合は未検証。Apple Calendar仕様 `docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）の最大8回再試行は文書で確認、実同期は未検証。前回のScoreSearch検索候補への集約による初見UXの懸念は未再現のまま継続。
- 公開・プレビュー画面の実操作、スマホ/PC実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAV、動的セキュリティ検査は未実施。main・本体コード・他ファイル・本番環境は変更せずPR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 22:14 JST）

**新規の問題なし（最新mainの静的確認範囲）。** 前回21:19の監査対象main `162e1b476a61061140960f148f663b501cb13fdc` と今回のmainは同一。前回の比較基点 `f1a87da9` からは2コミット・1ファイル（`frontend/src/components/scores/ScoreSearch.tsx`）変更だが、**この変更は21:19監査ですでに報告済みであり、今回の新規変更ではない**。CLAUDE.mdの仕様優先順位、検索UI、申込、講師、PDF workflow、Supabase deploy、Apple Calendar文書をmainから再取得。監査ブランチの既存全文を取得して履歴を継承。実機・E2E・本番操作による再現は未実施。

## 重要度上位5件（確認済み／推測、再現計画、Claude向け指示、改善前後）

1. **OPS-001｜最優先・継続／本番状態不明**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。**確認済み**：workflowに`supabase db push`あり。**未確認**：本番適用履歴・Actionsログ。再現計画：実行SHAと本番migration一覧を読み取り専用で照合、ステージングで保存・削除・予約を試す。**想定影響**：未適用なら管理操作失敗。**Claude指示**：適用済／未適用／不明を証跡付きで分類し、承認なく本番DBを変更しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／静的に確認**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。**確認済み**：両workflowに`gh release download ... || echo "download failed"`、検査に`if (pdf)`。再現計画：隔離CIでPDF欠落・破損・SHA不一致を注入し終了コードと検査件数を確認。**想定影響**：未取得PDFを検査済みと誤認。**Claude指示**：期待PDF全件の取得・存在・ページ数・SHA-256を必須化し、異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／静的に確認**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。**確認済み**：通常申込で`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`、例外時finallyなし。再現計画：reject/通信断を注入してボタン復帰・入力保持・二重送信を検証。**想定影響**：送信中固定・離脱。**Claude指示**：try/catch/finally、冪等性、role=alert、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。**確認済み**：候補用scopedが`filterTeachers(true)`で現行フィルタを参照。**推測**：選択後の置換条件と候補件数に差。再現計画：弦カテゴリ指定→ピアノ候補選択→件数比較。**想定影響**：誤った0件表示。**Claude指示**：選択後条件を仮適用した件数算出、複合条件回帰テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。**確認済み**：コミット処理に`if: success()`。再現計画：隔離CIで失敗注入しコミット不実行を検証。**想定影響**：部分保存リスク低減。ただし取得失敗を正常扱いする別件は継続。**Claude指示**：失敗注入テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## その他の継続課題と監査範囲

- `WebConsultForm.tsx`の送信例外処理、`templates/core/template.js`のmailto中断時注文保持、CLAUDE.mdに記載されたゴールド文字on白2.80:1・入力枠線on白1.32:1のコントラスト不足は継続。文面改善：相談前「送信中…」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。」／テンプレート前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- 前回変更の`ScoreSearch.tsx`（blob `5c2409cc`）は作曲家・曲種の独立選択欄を削除し候補選択へ集約。初見の利用者が迷う可能性は**推測**。320/375/768/1440px、日英、キーボード・VoiceOverで検証。文面案：前「楽譜を検索」→後「作曲家・曲種・曲名を入力し、候補から選んで検索してください」。実障害とは判定しない。
- 一般利用者・生徒・講師のスマホ/PC導線、管理画面の操作数・誤操作、部品・モーダル・エラー表示の統一、料金・48h/72h/7日納期・JPY/USD・銀行振込・多言語・通知・メール・予約・添付撤廃・アクセス制御の本番整合は未検証。`docs/lessons/APPLE_CALENDAR.md:15`には8回までの再試行規定があるが実同期は未検証。
- 公開/プレビュー画面のブラウザ実操作、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・Apple CalDAV、動的セキュリティ検査は未実施。**再現手順は未実施のテスト計画**。本体コード・他ファイル・main・本番環境は変更しない。PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 21:19 JST）

**新規の問題なし（今回取得できた静的コード・差分の範囲）。** 前回20:19のmain `f1a87da98f7799f5437b1e6591ec316b131640fe` に対し、最新mainは **ahead 2コミット、変更1ファイル**（`frontend/src/components/scores/ScoreSearch.tsx`、+13/-49行）。最新blob `5c2409cc62f4d125bab96ddd0990d4ed353e2779`。作曲家・曲種の独立した選択欄を撤去し、検索候補・URL条件での指定を残す変更。検索結果10件/ページ、スマホ絞り込み折りたたみ、選択済み条件の解除ボタンは維持。旧blob `27b8eadb66e364181cadff643a68d44c9d44109c` と比較。**新規の実障害は未確認**。画面操作による確認ではない。

## 差分に関するUX・ホスピタリティ
- **確認済み**：`ScoreSearch.tsx` の独立した作曲家/曲種のチップ群を削除。検索欄 `ScoreSuggestInput`、`onSubmit`、URLの`composer`/`kind`条件、選択中フィルタ表示・解除は残る。選択肢の密度は下がる。
- **要検証（推測）**：作曲家/曲種をチップで探していた利用者が検索候補に気づかない可能性。再現計画：320/375/768/1440pxで初見の利用者に「ベートーヴェンの弦楽四重奏」を探してもらい、検索欄の候補から選択→検索実行→戻る→条件解除を確認。日本語・英語・キーボード・VoiceOverを含む。Claude指示：必要な場合だけ検索欄の説明文を追加し、UI仕様書との変更差分を記録。文面案：前「楽譜を検索」→後「作曲家・曲種・曲名を入力して候補から選び、検索してください」。**未再現のため新規欠陥とは判定しない**。
- **確認済み**：CLAUDE.mdは仕様正本をdocs/と定義。旧コメントには作曲家/曲種のチップを前提とする2026-11-29の説明が残り、最新コメントは2026-12-06の削除指示を追記。Claude指示：過去の決定経緯は消さず、現行UI説明を最新状態に整合させる。

## 重要度上位5件（確認済みと推測を区別）
1. **OPS-001｜最優先・継続／本番状態未確認**。対象：`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：手動承認後の`supabase db push`をコード確認、本番適用履歴は未取得。再現計画：Actions実行SHAと本番migration一覧を読み取り専用で照合し、ステージングで管理保存・削除・予約を試す。影響（条件付き）：未適用時に管理操作失敗。Claude指示：適用済/未適用/不明を証拠付きで分類し、本番DBの無承認変更禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容は保持しています。再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。根拠：既存監査で`gh release download ... || echo "download failed"`と`if (pdf)`を確認。再現計画：隔離CIで欠落・破損・SHA不一致を注入。影響（推測）：未取得PDFを検査済みと誤認。Claude指示：取得・存在・ページ数・SHA-256の必須検証、異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。根拠：既存監査で通常経路の`await submitOrder`後に`finally`がないことを確認。再現計画：通信rejectを注入しボタン復帰・入力保持・重複防止を検証。影響（推測）：送信中固定・離脱。Claude指示：try/catch/finally、冪等キー、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`、`frontend/src/lib/teacherSuggest.ts`。根拠：今回も`filterTeachers(true)`のscoped候補算出を確認。再現計画：弦カテゴリ→ピアノ候補選択、件数を選択前後で比較。影響（推測）：候補件数の不一致。Claude指示：選択後条件を仮適用して件数計算し複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：既存監査で`if: success()`を確認。再現計画：隔離CIで失敗注入しコミット不実行を確認。影響：部分保存リスク低減、ただしPDF取得失敗の正常扱いは別件で継続。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## その他の継続事項・検証限界
- WEB-001（`WebConsultForm.tsx`のfinally不足）、TPL-001（`templates/core/template.js`のmailto中断時注文保持）、コントラスト不足（CLAUDE.mdにゴールド文字on白2.80:1・入力枠線on白1.32:1を明記）は継続。文面：相談フォーム前「送信中…」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。」／テンプレート前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- 料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知、メール、予約、添付撤廃、管理画面操作数・誤操作、UI部品・エラーの統一、一般利用者・生徒・講師のスマホ/PC導線は実機未検証。Apple Calendar仕様 `docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）は最大8回再試行を規定、実同期未検証。
- 公開/プレビュー画面の実操作、ビルド/E2E、Actions実行ログ、本番Supabase・Stripe・メール・CalDAV、動的セキュリティ検査は未実施。再現手順はテスト計画であり、実障害の再現を意味しない。本体コード・他ファイル・main・本番環境は変更せず、PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 20:19 JST）

**新規の問題なし（静的コードとmain差分の確認範囲）。** 前回19:19のmain `f1a87da98f7799f5437b1e6591ec316b131640fe` からGitHub compareは `identical`（0コミット・0変更ファイル）。監査ブランチの前回全文を取得し未解決課題を継承。mainのCLAUDE.md、関連仕様と変更履歴（前回記録）、Supabase/PDFのworkflow、申込・Web相談・講師検索・楽譜カードのコードを確認。**以下の再現手順はテスト計画であり実施済みの再現ではない。**

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番状態不明**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。確認済み根拠：`supabase db push`をworkflowで実行する構造。本番適用履歴とActionsログは未照合。再現計画：読み取り専用で本番migration一覧と実行SHAを突合、ステージングで管理画面の保存・削除・予約を検証。影響（条件付き）：migration未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡付きで区別し、承認なしで本番DBを変更しない。文面：改善前「保存失敗理由の案内なし」→改善後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認、障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（blob `f00ec957`）。根拠：`gh release download ... || echo "download failed"`と`if (pdf)`が残り、取得失敗後の検査スキップが可能。再現計画：隔離CIでPDF欠落・破損・SHA不一致を注入して失敗終了を確認。影響（推測）：未検査PDFを正常扱い。Claude指示：対象全PDFの取得・存在・ページ数・SHA-256照合を必須化し異常系テストを追加。文面：改善前「楽譜をダウンロード」→改善後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`で通常経路にfinallyなし。再現計画：Promise reject・通信断注入でボタン復帰、入力保持、再送重複を検証。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等キー、role=alert、通信異常テスト。文面：改善前「送信中…」固定→改善後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補数用`filterTeachers(true)`が現在のカテゴリ・楽器条件を使うため、選択後の条件と件数が異なる可能性。再現計画：弦カテゴリ→ピアノ候補選択で候補数と結果数を比較。影響（推測）：誤った0件表示。Claude指示：選択後条件を仮適用した件数計算、複合条件回帰テスト。文面：改善前「ピアノ 0件」→改善後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：関連ステップの`if: success()`を再確認。再現計画：隔離CIで移行失敗を注入しコミット不実行を確認。影響：部分保存リスク低減。ただしPDF取得失敗を正常扱いする別課題は継続。Claude指示：失敗注入テストを追加。文面：改善前「楽譜をダウンロード」（未完成時）→改善後「楽譜を準備中です」。

## 横断監査・継続課題

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）にfinallyなし。reject注入で復帰・入力保持・二重送信を検証。Claude指示：try/catch/finally、異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回未再検証**：`templates/core/template.js`のmailto後の注文保持。Claude指示：中断・戻る・再開テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UX／アクセシビリティ**：前回変更の`WorkCard.tsx`（blob `95b83cfe`）に`aria-expanded`・`aria-pressed`・`aria-label`を確認。楽譜検索10件表示の320/375/768/1440px、Tab/Enter、VoiceOver、長い日英曲名、リンクとお気に入りの誤タップは未実測。CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1の低コントラストは継続。一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・ボタン・フォーム・モーダル・エラー統一、管理画面操作数・誤操作防止は未実測。
- **仕様整合**：料金・48h/72h/7日納期・JPY/USD・国内銀行振込・通知・メール・予約・添付撤廃は本番未検証。`docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）に最大8回の再試行規定を確認、実同期は未検証。権限・セキュリティ動的テスト、ビルド・E2E、Actionsログも未実施。
- **公開画面**：今回ブラウザでの実操作・実機検証は行っていない。静的懸念を実障害と断定しない。監査対象main、書込先は監査ブランチの本ファイルのみ。本体コード・他ファイル・main・本番環境は変更せず、PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 19:19 JST）

**新規の問題なし（確認できた静的コード・差分の範囲）。** 前回18:20監査のmain `f1a87da98f7799f5437b1e6591ec316b131640fe` と最新mainを比較：`identical`、追加0コミット、変更0ファイル。前回変更の `frontend/src/components/scores/WorkCard.tsx` を再取得（blob `95b83cfe`）、`ScoreSearch.tsx` の前回差分を引き継いだ。CLAUDE.md（blob `6ea418fb`）、PDF品質検査・移行workflow、申込フォーム、講師検索、Apple Calendar仕様を再取得して照合。今回の再現手順は**未実施のテスト計画**であり、実障害を断定しない。

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：既存監査でdb pushの実装確認、本番migration履歴・Actions成功証跡は未取得。再現：本番履歴とworkflow実行SHAを読み取り専用で照合、ステージングで保存・削除・予約を試す。影響（未適用時のみ）：管理操作失敗。Claude指示：適用済・未適用・不明を証拠付きで区別し、無承認の本番DB変更をしない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（blob `f00ec957`）。根拠：`gh release download ... || echo "download failed"`で取得失敗を許容、PDF取得時のみ内容検査する構造。再現：隔離CIでasset欠落・破損・SHA不一致を注入。影響（推測）：未検査PDFが合格扱い。Claude指示：取得・存在・ページ数・SHA-256の必須検証と異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：通常申込経路のawait後にfinallyなし。再現：Promise rejectと通信断で送信中状態・入力保持・二重送信を検証。影響（推測）：送信中固定・離脱。Claude指示：try/catch/finally、冪等性、role=alert、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数計算が現在のカテゴリ・楽器条件を保持し、選択後条件とずれる可能性。再現：弦カテゴリ→ピアノ候補→選択前後の件数を比較。影響（推測）：誤った0件表示。Claude指示：選択後の仮条件で件数計算し複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：コミットと一時ブランチ削除の`if: success()`を再確認。ただしダウンロード失敗を正常扱いする別問題は継続。再現：隔離CIで移行失敗注入しコミット不実行を確認。影響：部分保存リスク低減、実証未了。Claude指示：失敗注入テスト追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」。

## 差分UX・横断の継続監査

- **今回の変更なし**：`WorkCard.tsx`のカード全体リンク・独立お気に入りボタン（44px）・フォーカス表示、`ScoreSearch.tsx`の10件表示は前回から継続。320/375/768/1440px、Tab/Enter、VoiceOver、長い日英曲名、リンクと星の誤タップは未検証。問題を新規認定しない。
- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`のfinally不足。Claude指示：try/catch/finally、入力保持・二重送信対策。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto後の未送信注文保持は未再検証。Claude指示：中断・戻る時の保持と再開をテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ**：CLAUDE.mdのゴールド文字on白2.80:1、入力枠線on白1.32:1の不足を継続。適用箇所の実測、一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・モーダル・エラー統一、管理画面操作数は未実測。
- **仕様整合**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃は本番未検証。Apple CalDAVの希望・確定同期と最大8回再試行は`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）で確認、実同期未検証。
- **検証限界**：公開・プレビュー画面の実操作、実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAV、権限・セキュリティの動的検証は未実施。本体コード・他ファイル・main・本番環境は変更しない。PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 18:20 JST）

**mainに新規変更あり（2コミット、2ファイル）。新規の問題は静的監査範囲で未確認。** 前回17:19監査のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` からGitHub compareは `ahead`（2コミット）。変更：`frontend/src/components/scores/ScoreSearch.tsx`（PER_PAGE 5→10）、`frontend/src/components/scores/WorkCard.tsx`（タグ・詳細操作を廃止し、カード全体リンクとお気に入りボタンを分離）。変更後コードを直接取得して確認した。実機・ブラウザ実操作は未実施。

## 差分UX確認（今回の変更）

- **確認済み**：楽譜一覧の1ページ当たり件数は10。カードは曲名・作曲家を中心とする省スペース構成。作品ページがあるカードはタイトルの擬似要素でカード面全体をリンク化し、お気に入りボタンには`relative z-10`を付けて別操作としている。デモカードの展開ボタンには`aria-expanded`/`aria-controls`がある。フォーカス表示・reduced motion対応のCSSも存在する。
- **未確認**：タッチ操作でのリンクとお気に入りの誤タップ、長い日英曲名の折り返し、スクリーンリーダーの読み上げ、検索結果10件でのスクロール・ページ送り、カード全体リンクのクリック範囲。再現計画：320/375/768/1440px、キーボードTab/Enter、VoiceOver、長いタイトル、デモ/実データで動作を比較。Claude指示：操作衝突が再現した場合のみhit areaを分離し、回帰テストを追加。文面変更は不要（新しい欠陥は未確認）。
- **既存問題との関係**：今回の2ファイルの変更では下記OPS/SCORE/ORDER/TEACHの修正は確認できない。解消扱いにしない。

## 重要度上位5件（前回から引き継ぎ）

1. **OPS-001｜最優先・継続／本番状態未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：`supabase db push`の実装確認、本番migration履歴・Actionsログ未取得。再現計画：読み取り専用でmigration履歴と実行SHAを照合し、ステージングで管理保存・削除・予約を試す。影響（未適用時のみ）：管理操作失敗。Claude指示：適用済／未適用／不明を証拠付きで分類し、無承認で本番DBを変更しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。根拠：`gh release download ... || echo "download failed"`、`if (pdf)`により取得失敗を許容・内容検査を省略可能。再現計画：隔離CIでasset欠落・破損・SHA不一致を注入。影響（推測）：未取得PDFの品質検査漏れ。Claude指示：取得・存在・ページ数・SHA-256の必須検証と異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード上懸念・実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。根拠：通常申込の`await submitOrder`前後に`finally`なし。再現計画：Promise rejectと通信断を注入してボタン復帰・入力保持・重複送信を確認。影響（推測）：送信中固定と申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、通信断テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`、`frontend/src/lib/teacherSuggest.ts`。根拠：`filterTeachers(true)`が既存カテゴリ・楽器条件を保持するため、候補選択後の条件と件数が異なる可能性。再現計画：弦カテゴリ→ピアノ候補選択→候補件数と確定結果数を比較。影響（推測）：誤った0件表示。Claude指示：選択後条件で候補数を算出し複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：コミット関連ステップの`if: success()`を確認。再現計画：隔離CIで移行失敗注入しコミット不実行を確認。影響：部分保存リスクは低減するがPDF取得失敗の正常扱いは継続。Claude指示：失敗注入テスト追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題・仕様・制約

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`の通信reject時finally不足。Claude指示：try/catch/finally、入力保持、二重送信防止、異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回未再検証**：`templates/core/template.js`のmailto起動後の未送信注文保持。Claude指示：メールアプリから戻る・中断時の内容保持と再開をテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ**：CLAUDE.mdのゴールド文字on白2.80:1、入力枠線on白1.32:1の不足は継続記録。実画面の適用箇所・一般利用者/生徒/講師のスマホPC導線、フォーム・モーダル・エラー統一、管理画面操作数は未実測。
- **仕様整合**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃は本番未検証。`docs/lessons/APPLE_CALENDAR.md`の最大8回再試行規定は前回までに確認済みだが、CalDAV実同期は未確認。権限・セキュリティの動的テストも未実施。
- **検証限界**：公開・プレビューのブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAVは未実施。再現手順は未実施のテスト計画。静的コード上の懸念を実障害と断定しない。main・本体コード・他ファイル・本番環境は変更せず、PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 17:19 JST）

**新規の問題なし（今回確認したmain差分と静的コードの範囲）。上位5件は継続4件／コード上解消1件。** 前回16:19のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainの比較は `identical`、追加0コミット・変更0ファイル。CLAUDE.md（blob `6ea418fb`）と既存監査を確認し、主要workflow・コンポーネント・Apple Calendar仕様を再取得。下記の再現手順は**未実施のテスト計画**であり、実障害発生を意味しない。

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：`supabase db push`の呼出しをコード確認、本番適用履歴とActions成功ログは未取得。再現計画：読み取り専用でmigration履歴・実行SHAを突合、ステージングで管理保存・削除・予約を検証。影響（未適用時のみ）：管理操作失敗。Claude指示：適用済／未適用／不明を証拠付きで分類し、無承認で本番DB変更しない。文面：改善前「保存失敗理由の案内なし」→改善後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。根拠：`gh release download ... || echo "download failed"`で取得失敗を許容、`if (pdf)`で未取得PDFの内容検査をスキップ可能。再現計画：隔離CIでasset欠落・破損・SHA不一致を注入し、ジョブの終了コードと検査件数を確認。影響（推測）：未検査PDFを正常と誤認。Claude指示：期待PDF全件の取得・存在・ページ数・SHA-256検証を必須化し異常系テストを追加。文面：改善前「楽譜をダウンロード」→改善後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認・実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：通常経路は`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`でfinallyなし（カード経路にはfinally）。再現計画：Promise reject・通信断を注入して送信中復帰、入力保持、再送重複を検証。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、結果不明時の冪等性、role=alert、通信断テスト。文面：改善前「送信中…」固定→改善後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用`filterTeachers(true)`が現行カテゴリ・楽器条件を保持し、候補選択後の置換条件と異なる可能性。再現計画：弦カテゴリ指定→ピアノ候補選択→候補数と確定結果数を比較。影響（推測）：誤った0件表示。Claude指示：候補選択後の条件を仮適用して件数算出、複合条件回帰テスト。文面：改善前「ピアノ 0件」→改善後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：コミット関連ステップに`if: success()`を再確認。再現計画：隔離CIで移行失敗を注入しコミット不実行を確認。影響：部分保存リスクは低減。ただし取得失敗を正常扱いするSCORE-NEW-002は継続。Claude指示：失敗注入テスト追加。文面：改善前「楽譜をダウンロード」（未完成時）→改善後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題・横断確認・検証限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`の通信reject時finally不足。Claude指示：try/catch/finally、入力保持、二重送信防止、異常系テスト。文面：改善前「送信中…」→改善後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回未再検証**：`templates/core/template.js`のmailto起動後の未送信注文保持。Claude指示：メールアプリから戻る・中断時の内容保持と再開テスト。文面：改善前「メールアプリで送信してください」→改善後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ**：CLAUDE.mdにはゴールド文字on白2.80:1、入力枠線on白1.32:1の不足が明記される。実画面の適用箇所は未測定。一般利用者・生徒・講師のスマホ/PC導線、フォーカス・読み上げ、ボタン・フォーム・モーダル・エラー表示の統一、管理画面の操作数・誤操作防止は実機未検証。
- **仕様整合**：料金・48h/72h/7日納期・JPY/USD・国内銀行振込・通知・メール・予約・添付撤廃は本番未検証。`docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）の最大8回再試行規定は確認したが、CalDAV同期の実行は未確認。権限・試行制限・セキュリティの動的テストも未実施。
- **未実施**：公開・プレビュー画面のブラウザ実操作、スマホ・PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・Apple CalDAV。今回の「新規の問題なし」は検証範囲限定。main・本体コード・他ファイル・本番環境は変更せずPR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 16:19 JST）

**新規の問題なし（今回確認できた差分・静的コード範囲）。上位5件：継続4件／コード上解消1件。** 前回15:19監査のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainをGitHub compareで照合し、`identical`（0コミット・0変更ファイル）。監査ブランチの前回全文を読み、未解決課題・監査履歴を引き継いだ。CLAUDE.mdと既存仕様はmainが不変のため差分なし。今回PDF検査・移行、申込、講師検索、Supabase deploy、Apple Calendar仕様をmainから再取得してコードSHAを確認した。再現手順は**未実施の検証計画**であり、障害の実発生を断定しない。

## 重要度上位5件（根拠・再現計画・影響・Claude修正指示・改善文面）

1. **OPS-001｜最優先・継続／本番適用状況不明**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：`supabase db push`の実装は確認済みだが本番migration履歴・Actions成功ログとの照合は未完了。再現計画：本番migration一覧とデプロイ実行SHAを読み取り専用で突合、ステージングで管理保存・削除・予約操作。影響（未適用の場合のみ）：管理操作失敗。Claude指示：適用済／未適用／不明を証跡付きで分類し、承認なく本番DBを変更しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・実障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。根拠：`gh release download ... || echo "download failed"` と `if (pdf)` により取得失敗と検査スキップがあり得る。再現計画：隔離CIでPDF asset欠落・破損・SHA不一致を注入し終了コードと検査件数を確認。影響（推測）：欠落PDFを検査済みと誤認。Claude指示：期待PDF全件の取得・存在・ページ数・SHA-256検証を必須化し、異常系テスト追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の通常申込経路にfinallyなし（別のカード経路にはfinallyあり）。再現計画：Promise reject・通信断を注入して送信ボタン復帰、入力保持、再送重複を確認。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、結果不明時の冪等性、role=alert、通信断テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用`filterTeachers(true)`が現在のカテゴリ・楽器条件に依存し、候補選択後の置換条件と異なる可能性。再現計画：弦カテゴリ指定→ピアノ候補選択→候補件数と確定結果件数を比較。影響（推測）：誤った0件表示。Claude指示：選択後条件を仮適用して件数算出、複合条件回帰テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：コミット処理に`if: success()`を確認。再現計画：隔離CIで移行失敗を注入しコミットが実行されないことを確認。影響：部分保存リスクは低減。ただし取得失敗を正常扱いするSCORE-NEW-002は継続。Claude指示：失敗注入テスト追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題・横断確認・検証限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`の送信reject時のfinally不足。Claude指示：try/catch/finally、入力保持、二重送信防止と異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回未再検証**：`templates/core/template.js`のmailto起動後の未送信注文保持。Claude指示：送信中断・アプリから戻る際の内容保持と再開テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UI・アクセシビリティ**：CLAUDE.md記載のゴールド文字on白2.80:1、入力枠線on白1.32:1は基準不足。実使用箇所は未測定。一般利用者・生徒・講師のスマホ/PC導線、部品・フォーム・モーダル・エラー表示の統一、管理画面操作数・誤操作、キーボード・読み上げ・多言語レイアウトは実機未検証。
- **仕様整合・セキュリティ**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃、権限・試行制限は本番未検証。`docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）には失敗時最大8回の再試行規定があるが、実同期は未確認。
- **未実施**：公開・プレビュー画面のブラウザ実操作、実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAV連携。今回確認できた範囲でのみ「新規の問題なし」。本体コード・他ファイル・main・本番環境は変更せず、PR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 15:19 JST）

**新規の問題なし（確認範囲内）。重要度上位5件：継続4件／コード上解消1件。** 前回14:19のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainをGitHub compareで照合し、`identical`（0コミット・0変更ファイル）を確認。CLAUDE.md、PDF取得・検査workflow、検査コード、申込・Web相談・講師検索コンポーネント、Supabase deploy、Apple Calendar仕様の現行blobを再取得した。以下の再現手順は**未実施のテスト計画**であり、コード上の懸念を本番障害と断定しない。

## 重要度上位5件

1. **OPS-001｜最優先・継続／本番状態未確認**。対象：`.github/workflows/supabase-deploy.yml:83-84`（blob `369bea2b`）、`supabase/migrations/20261201000024_simple_manage.sql`。根拠：`supabase db push` 呼出しは存在するが、本番適用履歴・Actionsログを今回取得できていない。再現計画：本番migration一覧とActions実行SHAを読み取り専用で照合し、ステージングで管理保存・削除・予約を検証。影響（未適用の場合）：管理操作失敗。Claude指示：適用済／未適用／不明を証跡付きで区別し、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
2. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。根拠：両workflowに`gh release download ... || echo "download failed"`、検査コードに`if (pdf)`が残存。再現計画：隔離CIで存在しないPDF assetを指定し、ジョブの終了コードと検査件数を確認。影響（推測）：未取得PDFの検査漏れ。Claude指示：期待PDF全件の取得・存在・ページ数・SHA-256を必須化し、欠落・破損・不一致の異常系テストを追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` で通常経路にfinallyなし。再現計画：Promise rejectを注入し、ボタン復帰・入力保持・再送の重複を検証。影響（推測）：送信中固定、申込離脱。Claude指示：try/catch/finally、送信結果不明時の冪等性、role=alert、通信断回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`が現在のカテゴリ・楽器条件に依存し、候補選択後の置換条件と件数が異なり得る。再現計画：弦カテゴリ選択→ピアノ候補選択→候補件数と確定結果数を比較。影響（推測）：不正確な0件表示。Claude指示：選択後のフィルタ条件を仮適用して候補件数を算出し、複合条件テストを追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：コミット処理に`if: success()`が存在。再現計画：隔離CIで移行失敗を注入してコミット非実行を確認。影響：部分保存リスク低減。ただし取得失敗を正常扱いする別問題は継続。Claude指示：失敗注入の回帰テストを追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題と横断監査

- **WEB-001／継続・コード確認**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）の`submitContact`にfinallyなし。Claude指示：try/catch/finally、入力保持、重複防止、通信失敗テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回未再検証**：`templates/core/template.js`のmailto後の未送信注文保持。Claude指示：メールアプリから戻る・送信中断時の内容保持と再開導線を検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・UI**：CLAUDE.mdでゴールド文字on白2.80:1、入力枠on白1.32:1を確認。実画面での適用は未測定。一般利用者・生徒・講師のスマホ/PC導線、部品・モーダル・エラー表示の統一、管理画面の操作数・誤操作、キーボード・読み上げ・多言語レイアウトは今回実測なし。
- **仕様整合**：料金、48h/72h/7日の納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃は本番未検証。`docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）には失敗時8回まで再試行の規定があるが、実同期は未確認。
- **検証限界**：公開・プレビュー画面の実操作、実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAVは未実施。サイト停止や本番障害は断定しない。本体コード・他ファイル・main・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 14:19 JST）

**新規の問題なし（今回のmain差分・静的確認範囲）。上位5件：継続4件／コード上解消1件。** 前回13:14監査のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現在のmainをGitHub compareで比較し、`identical`（0コミット・0ファイル）を確認。監査ブランチの既存全文（blob `9b242e96396b4663dc840b70880a7a72f71a56f1`）を取得し、未解決事項と履歴を以下に引き継ぐ。CLAUDE.md、PDF関連2 workflow・検査コード、サービス申込、Web相談、講師検索、Supabase deploy、Apple Calendar仕様をmainから再取得しblobとコードを照合した。以下の「再現」は**実施済みではなく再現テスト計画**。GitHub Pages `/SONARIA-Website/ja/` は閲覧ツールで取得できず、サイト停止を意味しない。

## 重要度上位5件（対象・根拠・再現・影響・Claude修正指示・文面）

1. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（`fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（`f00ec957`）。根拠：2 workflowの `gh release download ... || echo "download failed"` と検査コードの `if (pdf)` を今回も確認。再現：隔離CIでrelease assetを欠落させ、CIが失敗するか検証。影響（推測）：未取得PDFの検査省略・欠落の見逃し。Claude指示：対象PDFの取得成功、存在、ページ数、SHA-256照合を必須化し、欠落・破損・ハッシュ不一致の異常系テストを追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番状態不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:78,83-84`（blob `369bea2b`）。根拠：migration list と db push のコードはあるが本番適用ログを今回取得していない。再現：Actions実行SHAと本番migration履歴を読み取り専用で突合し、ステージングで保存・削除・予約を検証。影響（未適用の場合のみ）：管理操作失敗。Claude指示：適用済／未適用／不明を証跡付きで分類し、承認なく本番migrationを実行しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` にfinallyなし。再現：送信Promiseをrejectさせ、ボタン復帰・入力保持・再送の重複を検証。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、結果不明時の冪等制御、role=alert、通信断回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補の `filterTeachers(true)` は現在のカテゴリ・楽器条件に依存し、候補選択後の置換条件と件数が異なり得る。再現：弦カテゴリ選択→ピアノ候補選択→候補件数と確定結果を比較。影響（推測）：誤った0件表示。Claude指示：選択後のフィルタ状態を仮適用して候補件数を算出、複合条件テスト追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：コミットステップの `if: success()` を再確認。再現：隔離CIで移行失敗を注入してコミット不実行を検証。影響：部分保存リスクは低減したが、上記PDF取得失敗の正常扱いは別件で継続。Claude指示：失敗注入テスト追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題と監査範囲

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）は `submitContact` のreject時にfinallyがない。Claude指示：try/catch/finally・入力保持・冪等性・通信断テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続・今回再検証なし**：`templates/core/template.js` のmailto後の未送信注文保持。Claude指示：メールアプリから戻る／送信中断後の保持と再開導線を検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠線on白1.32:1の不足を記録。実画面の適用状況は未測定。スマホ/PC、一般利用者・生徒・講師の導線、操作部品の一貫性、管理画面の操作数・誤操作、フォーカス・読み上げ・多言語レイアウトは実測未実施。
- **仕様整合**：料金、納期48h/72h/7日、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃は本番未検証。Apple Calendar仕様 `docs/lessons/APPLE_CALENDAR.md:15`（blob `5c9b9f12`）は失敗時8回まで再試行を規定するが実同期未確認。
- **検証限界**：公開プレビュー実操作、実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・CalDAVは未検証。コード上のリスクと実障害を区別する。本体コード・他ファイル・main・本番環境は変更せずPR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 13:14 JST）

**新規の問題なし（確認できたmain差分・静的コード範囲）。上位5件：継続4件／コード上解消1件。** 前回12:21のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainの比較は `identical`（追加0コミット・変更0ファイル）。前回監査全文を保持し、mainのCLAUDE.md（blob `6ea418fb`）、楽譜検査・移行workflow、申込・Web相談・講師検索、Supabaseデプロイ、Apple Calendar仕様の原本を再取得して確認した。以下の再現手順は**テスト計画**であり、実障害の再現完了ではない。

## 重要度上位5件（根拠・再現計画・影響・Claude向け修正指示・文面）

1. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（blob `f00ec957`）。根拠：両workflowに `gh release download ... || echo "download failed"` が残存、検査コードは `if (pdf)` の場合だけ内容を検査。再現：隔離CIでPDF取得を失敗させ、正常終了してしまわないか確認。影響（推測）：欠落PDFを検査済みと誤認。Claude指示：期待PDFの取得・存在・ページ数・SHA-256照合を必須化し、欠落・破損・ハッシュ不一致のテストを追加。文面：前「楽譜をダウンロード」→後（未検証の場合のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-80`（blob `369bea2b`）。根拠：migration一覧表示・適用処理はコード上存在するが、実際の本番適用履歴・Actions実行成功の証跡は未取得。再現：本番migration履歴とActionsログ・デプロイSHAを読み取り照合、ステージングで管理保存・削除・予約を検証。影響（条件付き）：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡で分類し、本番変更は承認を得る。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` にfinallyがない。再現：Promise rejectを注入し、送信ボタンの復帰・入力保持・再送時の重複を検査。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、通信断テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`が現在のカテゴリ・楽器条件を参照し、候補選択後に置換される条件と件数差が生じ得る。再現：弦カテゴリ指定→ピアノ候補選択→候補件数と確定後件数を比較。影響（推測）：0件の誤表示。Claude指示：選択後条件を仮適用して候補件数を算出、複合条件テスト追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions未検証**。対象：`.github/workflows/score-migrate.yml:85,96`（blob `0c5f646b`）。根拠：コミット条件`if: success()`を再確認。再現：隔離CIで移行失敗を注入し、コミットが実行されないことを検査。影響：部分保存リスクは低減、ただし取得失敗の正常扱いは別件として残る。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題・検証限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）も`submitContact`のreject時にfinallyがない。Claude指示：try/catch/finally、入力保持、冪等性と通信例外テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto後の未送信注文保持は未検証。Claude指示：メールアプリから戻る／中断時の内容保持と再開導線の確認。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・操作**：CLAUDE.md記載のゴールド文字on白2.80:1、入力欄枠線on白1.32:1は基準不足。一般利用者・生徒・講師のスマホ/PC実操作、ウィジェット・ボタン・フォーム・モーダル・エラー表示統一、管理画面操作数・誤操作、キーボード・読み上げ・6言語表示は未実測。
- **仕様整合**：料金・48h/72h/7日納期・JPY/USD・国内銀行振込・通知・メール・予約・添付撤廃の本番挙動は未検証。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）には失敗時最大8回の再試行規定があるが、実同期は未確認。
- **未実施**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・CalDAV。サイト停止や実障害を断定しない。本体コード・main・他ファイル・本番環境は変更せずPR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 12:21 JST）

**新規の問題なし（今回確認したmain差分・静的コード範囲）。重要度上位5件：継続4件／コード上解消1件。** 前回11:22のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainのGitHub compareは `identical`（追加0コミット・変更0ファイル）。監査ブランチの前回全文（blob `ba9beac28093ffaf7d790c5f48b9f4705ab2f246`）を取得し、未解決課題と履歴を維持。今回、mainのCLAUDE.md、楽譜検査・移行workflow、Supabase deploy、サービス申込・Web相談・講師検索・PDF検査コード、Apple Calendar仕様を再取得し、既存指摘の該当箇所を確認した。以下の再現手順は**検証計画**であり、本番障害の再現完了ではない。

## 重要度上位5件（根拠・再現・影響・Claude指示・文面）

1. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-catalog-check.yml`、`.github/workflows/score-migrate.yml`（blob `0c5f646b`）、`frontend/scripts/lib/catalogCheck.mjs:121`（blob `f00ec957`）。根拠：両workflowに`gh release download ... || echo "download failed"`が残り、検査コードは`if (pdf)`の場合のみ内容を検査する。再現：隔離CIでrelease PDF取得を意図的に失敗させ、ジョブが非ゼロ終了するか確認。影響（推測）：未取得・未検査PDFを正常扱いする可能性。Claude指示：取得失敗を致命的エラーにし、対象全件の存在・ページ数・SHA-256を必須検証、欠落・破損・不一致の回帰テスト追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：手動デプロイとmigration一覧・適用処理はあるが、本番適用履歴・Actions成功ログは今回未取得。再現：本番migration履歴とActionsログ・実行SHAを読み取り専用で照合し、ステージングで管理保存・削除・予約を検証。影響（条件付き）：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡で分類し、本番適用は別途承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の通常経路にfinallyがない。再現：Promise rejectを注入し送信ボタン復帰・入力保持・二重送信を確認。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、通信断テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`は現在のカテゴリ・楽器条件で算出され、選択後の置換条件との件数差が生じ得る。再現：弦カテゴリからピアノ候補を選び候補件数と確定後件数を比較。影響（推測）：誤った0件表示。Claude指示：選択後条件を仮適用して件数算出し、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions未検証**。対象：`.github/workflows/score-migrate.yml:85`（blob `0c5f646b`）。根拠：コミット条件`if: success()`を再確認。再現：隔離CIで移行失敗を注入しコミット不実行を確認。影響：部分保存リスク低減。ただしPDF取得失敗を正常扱いする別問題は継続。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の未解決課題と検証限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）も`await submitContact(payload())`の後にfinallyがない。Claude指示：try/catch/finally、入力保持、冪等・通信失敗テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto後の未送信注文保持は未検証。Claude指示：メールアプリから戻る／中断時の内容保持と再開導線の確認。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UX・アクセシビリティ**：CLAUDE.mdの既存記録にゴールド文字on白2.80:1、入力枠線on白1.32:1のコントラスト不足。一般利用者・生徒・講師のスマホ/PC導線、フォーカス、読み上げ、ウィジェット・モーダル・ボタン統一、管理画面操作数・誤操作防止は実測していない。
- **仕様整合**：料金、48h/72h/7日納期、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃の本番挙動は未検証。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）には希望・確定の同期、確定後の希望削除、失敗時最大8回再試行の規定あり。実同期は未確認。
- **未実施**：公開・プレビューの実ブラウザ操作、スマホ/PC実機、ビルド・E2E、Actionsログ、本番Supabase・Stripe・メール・Apple CalDAV。新規問題なしは確認範囲限定。本体コード・main・他ファイル・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 11:22 JST）

**新規の問題なし（確認したmain差分・静的コード範囲）。上位5件：継続4件／コード上解消1件。** 前回10:17のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainをGitHub compareで照合し、`identical`（追加0コミット、変更0ファイル）。前回監査全文を引き継ぎ、CLAUDE.mdと関連実装を再取得してblob SHAを照合した。以下の再現手順は検証計画であり、実機・本番での再現完了を意味しない。

## 重要度上位5件

1. **SCORE-NEW-002｜高・継続／コードで確認、障害未再現**。対象：`.github/workflows/score-catalog-check.yml`（blob `fbed30b5`）、`.github/workflows/score-migrate.yml`（`0c5f646b`）、`frontend/scripts/lib/catalogCheck.mjs`（`f00ec957`）。根拠：前二者に`gh release download ... || echo "download failed"`、後者121行付近に`if (pdf)`が残り、取得失敗後にPDF内容検査を省略できる。再現：隔離CIで対象release assetの取得を失敗させ、ジョブが失敗終了するか検査。影響（推測）：欠落・未検査PDFを合格扱いする可能性。Claude指示：取得・存在・ページ数・SHA-256を必須化し、欠落・破損・不一致テストを追加。文面：前「楽譜をダウンロード」→後（未検証時だけ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：workflow77-80行付近にmigration一覧表示と適用処理があるが、実際の本番適用履歴・成功ログは今回未取得。再現：本番migration一覧とActionsログ・実行SHAを読み取り専用で照合し、ステージングで保存・削除・予約を検証。影響（条件付き）：未適用時に管理機能が失敗。Claude指示：適用済／未適用／不明を証跡で区分し、本番変更は承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コードで確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-292`（blob `19030362`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`の通常申込経路にfinallyがない（別のカード決済経路にはfinallyあり）。再現：Promise rejectを注入しボタン復帰・入力保持・重複送信を確認。影響（推測）：送信中固定、離脱。Claude指示：try/catch/finally、冪等制御、role=alert、通信断テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`は現在のカテゴリ・楽器条件を使い、選択後に置換する条件との件数差があり得る。再現：弦カテゴリからピアノ候補を選び、候補件数と確定後の件数を比較。影響（推測）：誤った0件表示。Claude指示：候補選択後の仮フィルタで件数を計算し複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions未検証**。対象：`.github/workflows/score-migrate.yml:85`（blob `0c5f646b`）。根拠：コミットステップが`if: success()`。再現：隔離CIで移行失敗を注入しコミットが走らないことを確認。影響：部分保存リスク低減。ただしPDF取得失敗を正常扱いする別問題は継続。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続監視・確認限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）は`submitContact`のreject後にfinallyがない。Claude指示：try/catch/finally、入力保持、重複送信防止、異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto遷移後の未送信注文保持は未検証。Claude指示：戻る・中断時の内容保持と再開をテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ／UI**：CLAUDE.md（blob `6ea418fb`）にゴールド文字on白2.80:1、入力枠線on白1.32:1の不足が明記されている。一般利用者・生徒・講師のスマホ/PC導線、フォーカス・読み上げ・モーダル・ウィジェット統一、管理画面の操作数・誤操作防止は今回実測していない。
- **仕様整合**：CLAUDE.mdに6言語のURL、JPY/USD、国内銀行振込、講師掲載無料、Apple CalDAV同期を規定。`docs/lessons/APPLE_CALENDAR.md`（blob `5c9b9f12`）は確定後の希望削除と最大8回の再試行を規定。料金・48h/72h/7日納期・通知・メール・添付撤廃を含む本番挙動は未検証。
- **未実施**：公開・プレビューの実ブラウザ操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・Apple CalDAV連携。今回の「新規の問題なし」は検査範囲限定で、本番無障害の証明ではない。
- **変更制限**：監査対象はmain、書込先は監査ブランチの本ファイルのみ。main・本体コード・他ファイル・本番環境を変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 10:17 JST）

**新規の問題なし（今回確認できた差分・コード範囲）。新規0件／継続4件／コード上解消1件（重要度上位5件）。** 前回09:16からmainは `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` のまま。GitHub compareは `identical`、追加0コミット／変更0ファイル。監査ブランチの既存全文とSHAを取得し、mainのCLAUDE.md、楽譜検査workflowと実装、申込・講師検索・Web相談フォーム、Apple Calendar仕様を再取得した。コードで確認した構造と、再現していない実害を区別する。

## 重要度上位5件（根拠・再現手順・影響・Claude向け指示・文面）

1. **SCORE-NEW-002｜高・継続／静的確認・実害未再現**。対象：`.github/workflows/score-catalog-check.yml`、`.github/workflows/score-migrate.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：workflowの `gh release download ... || echo "download failed"` は取得失敗を正常終了扱いし、検査は `const pdf = pdfs?.get(a.filename); if (pdf)` のときだけページ数とSHAを照合する。再現手順：隔離CIで変更PDFの取得を意図的に失敗させ、ジョブが非ゼロ終了するか確認。影響（推測）：未取得PDFが検証済みと誤認される。Claude指示：変更対象PDF全件の取得・存在・ページ数・SHA-256を必須化し、欠落・破損・不一致の異常系テストを追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：デプロイ機構の記録はあるが本番migration履歴・Actions成功ログは未照合。再現手順：本番migration一覧と実行SHAを読み取り専用で照合し、ステージングで管理保存・削除・予約を検証。影響（条件付き）：未適用なら管理機能の一部が失敗。Claude指示：適用済・未適用・不明を証跡付きで分類し、無承認で本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／静的確認・実害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` の間にfinallyがない。再現手順：Promise reject・通信断を注入しボタン復帰・入力保持・二重送信を検証。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、結果不明時の冪等性、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／静的懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用`filterTeachers(true)`が現在のカテゴリ・楽器を保持し、候補選択後の置換条件と一致しない可能性。再現手順：弦カテゴリ指定→ピアノ候補選択→候補表示数と結果数を比較。影響（推測）：誤った0件表示。Claude指示：選択後条件を仮適用した件数計算、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：コミット条件を`if: always()`から`if: success()`に変更済みとの既存監査結果、main差分なし。再現手順：隔離CIで移行失敗を注入してコミット不実行を確認。影響：部分保存リスク低減。ただしSCORE-NEW-002は継続。Claude指示：失敗注入回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題と監査範囲

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c2fb720d26e3db211d9a41c56671e56eb`）の`await submitContact(payload())`後にfinallyがない。reject注入で送信中復帰・入力保持を確認。Claude指示：try/catch/finally・二重送信防止・テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のmailto後の未送信注文保持は未検証。Claude指示：メールアプリから戻った際の内容保持・再開導線を検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠on白1.32:1の低コントラスト記録。スマホ・PCの一般利用者／生徒／講師導線、キーボード・読み上げ・フォーカス、ウィジェット・ボタン・モーダル・エラー表示の統一、管理画面の操作数・誤操作防止は実測なし。
- **仕様整合**：料金、納期48h/72h/7日、JPY/USD、国内銀行振込、通知・メール・予約・添付撤廃の本番挙動は未検証。 `docs/lessons/APPLE_CALENDAR.md` は希望・確定の同期、確定後の希望削除、失敗時最大8回再試行を規定するが、本番同期は未確認。
- **限界**：公開・プレビュー画面のブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・CalDAVは今回未検証。新規問題なしは確認範囲限定であり、本番無障害を意味しない。main・本体コード・他ファイル・本番環境は変更せずPR #91をマージしない。

---

# 最新監査サマリー（2026-12-06 09:16 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（重要度上位5件）。** 前回08:17のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainをGitHub compareで照合し **identical（追加0コミット・変更0ファイル）**。今回、監査ブランチの前回報告全文、mainのCLAUDE.md、楽譜移行・検査workflow、カタログ検査コード、Supabase deploy、サービス申込・講師検索・Web相談の実装、Apple Calendar仕様を取得・照合。以下は確認済みコードと未再現の影響を明確に区別する。

## 重要度上位5件

1. **SCORE-NEW-002｜高・継続／コード確認、障害未再現**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：workflowのPDF取得失敗を許容する `gh release download ... || echo "download failed"`、検査側の `if (pdf)` により未取得PDFの内容検査が省略され得る。再現手順：隔離CIで存在しないrelease assetを指定し、非ゼロ終了するか確認。影響（推測）：欠落PDFを品質確認済みと誤認。Claude指示：変更対象の全PDFの取得成功・存在・ページ数・SHA-256照合を必須化し、欠落・破損・ハッシュ不一致のテストを追加。文面：前「楽譜をダウンロード」→後（未検証のときのみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：手動承認付きmigration pushはコード上存在するが、本番migration適用履歴・Actions成功ログは未取得。再現手順：本番migration一覧、デプロイSHA、Actionsログを読み取り専用で照合し、ステージングで管理保存・削除・予約を検証。影響（条件付き）：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡付き分類し、無承認で本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認、実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` で通常申込経路にfinallyなし。再現手順：通信拒否・Promise rejectを注入し、送信ボタン復帰・入力保持・重複送信を確認。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、送信結果不明時の冪等性、role=alert、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上の懸念、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:73,115-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`が現在のカテゴリ・楽器条件を使い、候補選択後に置換される条件との件数差が生じ得る。再現手順：弦カテゴリ→ピアノ候補を選択し、候補件数と確定後結果件数を比較。影響（推測）：誤った0件表示による離脱。Claude指示：選択後条件を仮適用した件数計算と複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions実行未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：公開用コミット条件が`if: success()`に変更済み。再現手順：隔離CIで移行失敗を注入しコミットが実行されないことを確認。影響：部分保存リスク低減。ただしPDF取得失敗の別問題は継続。Claude指示：失敗注入の回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・未解決の引き継ぎ

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c2fb720d26e3db211d9a41c56671e56eb`）に `await submitContact(payload())` 後のfinallyがない。Claude指示：try/catch/finally、入力保持、重複防止、通信失敗テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のメールアプリ起動後の未送信注文消失懸念。Claude指示：メールアプリを閉じても未送信注文内容が保持されることを検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **アクセシビリティ・UX**：`CLAUDE.md:65-74`にゴールド文字on白2.80:1、入力欄枠線on白1.32:1の不足を記録。利用者・生徒・講師のスマホ/PC導線、ボタン・モーダル・ウィジェット統一、管理画面操作数・誤操作防止、キーボード・フォーカス・読み上げ・多言語レイアウトは今回実測なし。
- **仕様整合**：料金、納期48h/72h/7日、円/USD、国内銀行振込、通知・メール・予約・Apple CalDAV・添付機能撤廃の本番挙動は未検証。`docs/lessons/APPLE_CALENDAR.md`には希望予定と確定予定の同期、確定時に希望予定削除を明記。`supabase-deploy.yml`にはApple・Stripe・メールSecretsの設定分岐があるが、実設定・本番同期成功は不明。
- **未実施**：公開・プレビューのブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・CalDAVの検証。画面・本番障害は断定しない。新規の問題なしは今回の確認範囲に限る。
- **変更制限**：監査対象main、書込先は監査ブランチの本ファイルのみ。本体コード・他ファイル・main・本番環境は変更せず、PR #91はマージしない。

---

# 最新監査サマリー（2026-12-06 08:17 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（重要度上位5件）。** 前回07:14のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainをGitHub compareで照合し、**identical（追加0コミット・変更0ファイル）**。今回mainの `CLAUDE.md`、楽譜品質検査・移行workflow、Supabase deploy、申込・Web相談・講師検索コンポーネント、Apple Calendar仕様を再取得。実機や本番の障害を再現したわけではない。

## 重要度上位5件（対象・根拠・再現・影響・Claude指示・文面）

1. **SCORE-NEW-002｜高・継続／コード確認・実障害未再現**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：品質検査workflowに `gh release download ... || echo "download failed"` が残り、`catalogCheck.mjs` は `if (pdf)` で未取得ファイルの内容検証をスキップする。再現：隔離CIで存在しないrelease assetを指定して失敗終了するか確認。影響（推測）：未取得PDFを品質検査済みと誤認。Claude指示：変更対象PDF全件の取得・存在・ページ数・SHA-256一致を必須化し、取得失敗時は非ゼロ終了、欠落・破損・不一致テスト追加。文面：前「楽譜をダウンロード」→後（未検証時だけ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにmigration pushはあるが、本番適用履歴とActions成功ログの照合証跡は取得できていない。再現：読み取り専用で本番migration一覧・実行ログ・デプロイSHAを照合、ステージングで管理保存・削除・予約を検証。影響（条件付き）：未適用なら管理機能の操作失敗。Claude指示：適用済／未適用／不明を証跡付きで分類し、無承認で本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認・実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-293`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` でfinallyがない（別のカード決済経路にはfinallyあり）。再現：Promise rejectを注入しボタン復帰・入力保持・重複送信を検査。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、結果不明時の冪等制御、role=alert、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上の懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:115-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補表示用`filterTeachers(true)`は現在のカテゴリ・楽器条件を参照し、候補選択後に条件が置換される場合と件数が一致しない可能性。再現：弦カテゴリ→ピアノ候補選択→候補件数と検索結果数を比較。影響（推測）：誤った0件表示・離脱。Claude指示：選択後のフィルタ状態を仮適用して件数を計算、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：公開用コミット条件が`if: success()`に変更済み。再現：隔離CIで移行失敗を注入しコミット不実行を確認。影響：部分保存リスク低減。ただしSCORE-NEW-002は継続。Claude指示：失敗注入の回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-143`（blob `eaf84c9c2fb720d26e3db211d9a41c56671e56eb`）は`submitContact`のreject時にfinallyがない。Claude指示：finally・入力保持・重複防止・通信例外テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js` のメールアプリ起動後の未送信注文消失懸念。Claude指示：未送信内容保持と再送導線の検証。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **利用者・生徒・講師・管理者UX**：スマホ/PC導線、ボタン・ウィジェット・モーダル・エラー表示統一、操作数、誤削除防止、キーボード操作、フォーカス、スクリーンリーダー、6言語の表示崩れは実測未実施。CLAUDE.mdに記載のコントラスト不足懸念は継続。
- **仕様整合**：料金、納期48h/72h/7日、円/USD・国内銀行振込、通知・メール・予約・Apple CalDAV・添付撤廃は本番未検証。`docs/lessons/APPLE_CALENDAR.md`には希望・確定予定の同期と確定時の希望削除を記載。`supabase-deploy.yml`にはApple/メール/StripeのSecrets不足時の分岐があるが、設定済みか実同期成功かは不明。
- **未検証**：公開・プレビューのブラウザ実操作、実機、ビルド・E2E、Actions実行ログ、本番Supabase・Stripe・メール・CalDAV。アクセス不可はサイト停止を意味しない。今回の再現手順はテスト計画であり、実障害を断定しない。
- **変更制限**：main・本体コード・他ファイル・本番環境を変更せず、PR #91はマージしない。監査用ブランチの本ファイルのみ更新。

---

# 最新監査サマリー（2026-12-06 07:14 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（上位5件）。** 前回06:19のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainをGitHub compareで照合し、**identical（追加0コミット・変更0ファイル）** を確認。mainのCLAUDE.md、楽譜検査コード、Supabase deploy workflowを再取得。その他のUI・仕様・本番動作は今回新たな実測なし。以下はコード上の確認・推測・本番未確認を区別する。

## 重要度上位5件

1. **SCORE-NEW-002｜高・継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：既存監査で取得失敗を許容する `gh release download ... || echo "download failed"` と `if (pdf)` の検査スキップを確認。今回catalogCheckにも `if (pdf)` が残存。再現：隔離環境でリリース添付PDF取得を失敗させ、CI終了コードを確認。影響（推測）：欠落PDFを検証済みと誤認。Claude指示：変更対象の全PDFについて取得・存在・ページ数・SHA-256照合を必須化、異常系テスト追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：deploy workflowは手動確認・migration pushを実装しているが、本番適用履歴・成功ログとの照合は未実施。再現：Actions実行履歴と本番migration一覧を読み取り比較、ステージングで保存・削除・予約。影響（条件付き）：未適用なら管理操作に失敗。Claude指示：適用済・未適用・不明を証跡付きで区分、本番変更は無承認で実施しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／前回コード確認・実障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` にfinallyがないとの前回記録。再現：Promise rejectを注入して送信ボタン復帰・入力保持を確認。影響（推測）：送信中固定。Claude指示：try/catch/finally、重複送信対策、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／前回コード確認・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数計算が既存フィルタを使い、選択後の条件置換と不一致の可能性。再現：弦カテゴリ→ピアノ候補→件数比較。影響（推測）：誤った0件表示。Claude指示：選択後の条件を仮適用して件数計算、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高・コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：前回までにコミット条件が`if: success()`に修正されたことを確認。再現：隔離環境で移行失敗を注入し、コミット不実行を確認。影響：部分保存リスク低減。ただしPDF取得失敗の別問題は継続。Claude指示：失敗注入テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 継続監視・限界

- WEB-001（WebConsultFormの通信例外処理）、TPL-001（テンプレート注文の未送信内容保持）は未解決として引き継ぐ。前者の文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」後者：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- 一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット・ボタン・モーダル・エラー表示の統一、管理画面操作数と誤操作防止は今回ブラウザ実測なし。CLAUDE.mdに記載された低コントラスト懸念を継続監視。
- 料金、納期48h/72h/7日、円/USD、国内銀行振込、通知・メール・予約・Apple CalDAV・添付機能撤廃、6言語・認証・権限の本番整合は未検証。Supabase workflowのApple CalDAV・Stripe・通知メール設定分岐はコードで確認したが、設定値や実同期の成功は確認できない。
- 公開・プレビュー画面の操作、スマホ/PC実機、ビルド・E2E、GitHub Actions実行ログ、本番Supabase・Stripe・メール・CalDAVの検証は今回未実施。サイト停止や本番障害を断定しない。
- 対象はmain、書込先は監査ブランチの本ファイルのみ。main、本体コード、PR、本番環境には変更を加えない。

---

# 最新監査サマリー（2026-12-06 06:19 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（上位5件）。** 前回05:16のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainをGitHub compareで照合し **identical（追加0コミット・変更0ファイル）**。mainのCLAUDE.md、楽譜移行・品質検査、申込・講師検索・Web相談、Apple Calendar・SEO文書を再取得。新しい確定不具合は検出されなかった。以下のコード上の懸念は実障害を再現したものではない。

## 優先度上位5件：根拠・再現計画・影響・Claude修正指示・文面

1. **SCORE-NEW-002｜高／継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`（blob `0c5f646b`）、`.github/workflows/score-catalog-check.yml:72`（blob `fbed30b5`）、`frontend/scripts/lib/catalogCheck.mjs:121`（blob `f00ec957`）。根拠：両workflowに `gh release download ... || echo "download failed"` があり、検査コードは `if (pdf)` で未取得PDFの内容検証を省略する。再現計画：隔離ブランチで存在しないrelease assetを指定し、CIが非ゼロ終了するか確認。影響（推測）：欠落PDFを検証済みと誤認する恐れ。Claude指示：期待PDF全件の取得成功・存在・ページ数・SHA-256検証を必須化し、失敗時はCI停止、異常系テスト追加。文面：前「楽譜をダウンロード」→後（実際に未検証のときだけ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先／継続／本番状態不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴と成功Actionsログの照合証跡が未取得。再現計画：本番のmigration一覧・デプロイSHA・Actionsログを読み取り照合、ステージングで保存・削除・予約を試す。影響（条件付き）：未適用なら管理操作が失敗。Claude指示：適用済／未適用／不明を証跡付き分類、無承認の本番変更禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高／継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`（blob `19030362`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` で例外時のfinallyなし。再現計画：通信拒否・Promise rejectを注入して送信ボタン復帰と入力保持を確認。影響（推測）：送信中固定・離脱・再送時の重複。Claude指示：try/catch/finally、送信結果不明時の冪等制御、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高／継続／コード上の懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`（blob `abff9d15`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`filterTeachers(true)`が既存条件を参照し、選択後に条件が置換される場合の件数と不一致となる可能性。再現計画：弦カテゴリ選択→ピアノ候補選択→候補件数と検索結果数を照合。影響（推測）：誤った0件表示による離脱。Claude指示：候補選択後の条件を仮適用して件数計算し、複合条件テスト追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実際の件数）。
5. **SCORE-NEW-001｜高／コード上解消・実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：公開用コミット条件が`if: success()`になっている。再現計画：隔離環境で移行失敗を注入しコミットが走らないことを確認。影響：部分保存リスクは低下したが、SCORE-NEW-002は残存。Claude指示：失敗注入のActions回帰テスト。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視と検証限界

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142`（blob `eaf84c9c`）の`await submitContact(payload())`にfinallyがなく、reject時に送信中固定の可能性。Claude指示：finally・入力保持・重複防止・異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js`のメールアプリ起動後の未送信注文消失リスク。Claude指示：メールアプリを閉じても注文内容を保持するテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UI・アクセシビリティ**：CLAUDE.mdにゴールド文字on白2.80:1、淡色入力枠on白1.32:1の不足が記載される。一般利用者・生徒・講師のスマホ/PC導線、ウィジェット・ボタン・モーダル・エラー表示の統一、管理操作数・誤操作防止、キーボード・フォーカス、6言語の文字あふれは実測未実施。
- **仕様整合**：料金、48h/72h/7日納期、円/USD・国内銀行振込、通知・メール・予約・Apple CalDAV・添付撤廃、認証・権限・削除の本番挙動は未検証。Apple Calendar仕様文書は再取得済みだが実同期は未検証。
- **SEO**：`docs/seo/SEARCH_CONSOLE.md`は正式公開承認までnoindex維持を明記。公開ビルド設定の実適用は未確認。
- **公開画面**：GitHub Pagesの`https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/`は閲覧ツールからアクセス不可。アクセス不可はサイト停止の証明ではない。実機・ブラウザE2E・CIログ・Supabase・Stripe・メール・CalDAVは未検証。
- **変更範囲**：監査対象はmain。監査ブランチの本ファイルだけ更新し、本体コード・他ファイル・main・PRマージ・本番環境は変更しない。

---

# 最新監査サマリー（2026-12-06 05:16 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（重要度上位5件）。** 前回04:19のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainを比較し **identical（0コミット・0ファイル）** を確認。CLAUDE.md（blob `6ea418fb`）および関連コード・仕様を再取得。旧サイト https://www.mukkoo0701music.jp/ はHTTPで本文を取得できたが、GitHub PagesのSONARIA楽譜プレビューURLは閲覧ツールからアクセスできなかった。実機・ブラウザ操作、本番API・Actions実行・DB・決済・メール・CalDAVは未検証。

## 優先度上位5件（確認済みと推測を区別）

1. **SCORE-NEW-002｜高／継続／コード確認・障害未再現**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。根拠：`gh release download ... || echo "download failed"` により取得失敗を許容し、`if (pdf)` で欠落PDFの検査を省略し得る。再現計画：隔離テストでリリースPDF取得失敗を注入し、検査が非ゼロ終了するか確認。影響（推測）：PDF欠落を品質検査済みと誤認。Claude指示：期待PDF全件の存在・ページ数・SHA-256を必須検証し、取得失敗時はワークフローを失敗させる。異常系テストを追加。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先／継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用一覧とActions成功ログを照合した証跡がない。再現計画：本番適用履歴とActions実行SHAを読み取り照合、ステージングで保存・削除・予約を検証。影響（条件付き）：未適用なら管理操作が失敗。Claude指示：適用済・未適用・不明を証跡付きで分類し、無承認の本番適用は禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高／継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` にfinallyがなく、Promise rejectで復帰不能の経路。再現計画：通信断・reject・タイムアウトを注入してボタン復帰・入力保持・重複送信を確認。影響（推測）：申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高／継続／コード上の懸念・画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数計算の`filterTeachers(true)`が既存のカテゴリ・楽器条件を使う一方、候補選択後は条件が置換され得る。再現計画：弦カテゴリ指定→ピアノ候補選択→候補件数と実際の検索結果を比較。影響（推測）：0件誤表示による離脱。Claude指示：候補選択後の条件を仮適用して件数を計算し、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実際の件数）。
5. **SCORE-NEW-001｜高／コード上解消・実行未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：公開用コミット条件が`if: success()`となり、以前の`if: always()`を解消。再現計画：移行失敗を注入しコミットが実行されないことを確認。影響：部分保存リスクを低減。ただしSCORE-NEW-002は継続。Claude指示：Actions失敗注入テストを追加。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・仕様・公開状況

- **WEB-001／継続**：`frontend/src/components/forms/WebConsultForm.tsx:140-142` も`submitContact`のreject時にfinally不足。Claude指示：finally・入力保持・重複防止・異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001／継続**：`templates/core/template.js` のメールアプリ起動後の未送信注文消失懸念。Claude指示：送信キャンセル後も注文を保持し、再試行導線を付ける。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **利用者・生徒・講師・管理者の導線**：スマホ/PCの実画面、ウィジェット・ボタン・モーダル・エラー表示の統一、管理画面操作数・削除誤操作、フォーカス・キーボード操作・スクリーンリーダー・6言語の表示崩れは未実測。CLAUDE.mdのゴールド文字on白2.80:1、淡色入力枠on白1.32:1は注意事項として継続。実使用箇所を確認する必要がある。
- **確定仕様との整合**：料金、48h/72h/7日納期、円/USD・国内銀行振込、通知・メール・予約・Apple CalDAV・添付撤廃、権限・試行制限は本番未検証。Apple Calendarの仕様文書`docs/lessons/APPLE_CALENDAR.md`は取得済みだが同期実行は未検証。
- **SEO**：`docs/seo/SEARCH_CONSOLE.md`は正式公開承認までnoindex・robotsブロック維持と明記。実際の公開ビルド設定は未確認。
- **公開画面**：旧サイトのトップページ本文は2026-12-06に取得でき、レッスン・無料楽譜・録音・運指運弓への導線を確認。SONARIAのGitHub Pagesプレビュー`/SONARIA-Website/ja/scores/`は閲覧ツールからアクセス不可。旧サイトを新サイトの表示検証の代替とはしない。
- **検証範囲**：今回の再現手順は計画であり、実障害を断定しない。監査対象はmain。監査ブランチの本ファイルのみ更新し、本体コード・他ファイル・main・PR・本番設定は変更しない。

---

# 最新監査サマリー（2026-12-06 04:19 JST）

**新規の問題なし。新規0件／継続4件／コード上解消1件（重要度上位5件）。** GitHub compareで前回03:22のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と最新mainが **identical（0コミット／0ファイル）** と確認。mainのCLAUDE.md・楽譜検査ワークフロー・catalogCheck・申込フォーム・講師検索・Web相談フォーム・Apple Calendar仕様・SEO仕様を再取得。確認したコードblob SHAは前回の記録と一致。画面実操作や本番サービス接続の障害は未再現。

## 重要度上位5件：根拠・再現計画・影響・Claude指示・文面

1. **SCORE-NEW-002｜高／継続／コード確認**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：`gh release download ... || echo "download failed"` が取得失敗を許容し、`if (pdf)` の条件により未取得PDFの開封・ページ数・SHA照合がスキップされる。再現計画：テスト環境でリリースPDF取得を失敗させ、検査が非ゼロ終了するか確認。影響（推測）：未取得PDFが検査済みと誤認される。Claude指示：変更PDF全件の取得・存在・ページ数・SHA-256照合を必須化、失敗時非ゼロ終了、異常系テスト。文面：前「楽譜をダウンロード」→後（未検証時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先／継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴と成功Actionsログの照合証跡なし。再現計画：実行SHAとmigration履歴を読み取り照合し、ステージングで保存・削除・予約操作を検証。影響（条件付き）：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡付き分類し、本番変更は承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高／継続／コード確認**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx`。根拠：`setSubmitting(true)` 後の `await submitOrder(payload())` に `finally` がない。再現計画：reject・通信断・タイムアウトを注入しボタン復帰、入力保持、重複登録を確認。影響（推測）：送信中固定・申込離脱。Claude指示：try/catch/finally、冪等性、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高／継続／コード上の懸念**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数の `filterTeachers(true)` が既存のカテゴリ・楽器を使い、候補選択後の置換条件と一致しない可能性。再現計画：弦カテゴリ指定→ピアノ候補選択→候補と結果件数を比較。影響（推測）：誤った0件表示。Claude指示：候補選択後のフィルタを仮適用して件数算出、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001｜高／コード上解消／実行未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：コミット条件が `if: always()` から `if: success()` に修正済み。再現計画：隔離環境で移行失敗を注入しコミット不実行を検証。影響：部分保存リスク低減。ただしSCORE-NEW-002は未解決。Claude指示：Actions失敗注入テストで解消を確証。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・検証限界

- **WEB-001（継続）**：`frontend/src/components/forms/WebConsultForm.tsx` の送信reject時の `finally` 不足。Claude指示：例外時のボタン復帰・入力保持・重複送信防止テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」
- **TPL-001（継続）**：`templates/core/template.js` のメールアプリ起動後に未送信注文が失われる懸念。Claude指示：キャンセル後も入力を保持するテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UI・アクセシビリティ**：CLAUDE.mdにゴールド文字on白2.80:1、入力枠on白1.32:1の注意あり。実使用箇所、スマホ/PC導線、モーダル・キーボード・フォーカス、管理操作数、6言語の文字あふれは未実測。一般利用者・生徒・講師・管理者それぞれの導線を次回実機/ブラウザ検証対象とする。
- **仕様整合**：料金・48h/72h/7日納期・円/USD・国内銀行振込・通知メール・予約・Apple CalDAV・添付機能撤廃の本番整合は未検証。Apple Calendar仕様には希望／確定の同期と最大8回再試行が記載。認証試行制限、権限、削除誤操作防止も継続監視。
- **SEO・公開**：SEO仕様は運営者承認前のnoindexを維持。正式公開設定の実際の適用は未確認。
- **検証範囲**：GitHubのmainと監査ブランチ、仕様・コード・差分の静的確認のみ。公開/プレビュー画面の実操作、実機、ビルド/E2E、Actions成功ログ、本番Supabase/Stripe/メール/CalDAVは未検証。再現手順は計画であり実施済みではない。監査対象はmain、書込先は本ファイルのみ。本体コード・他ファイル・main・PRマージ・本番設定を変更しない。

---

# 最新監査サマリー（2026-12-06 03:22 JST）

**新規の問題なし（main差分と静的コードの確認範囲）。新規0件／継続4件／コード上解消1件（重要度上位5件）。** 前回02:18のmain `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` と現行mainをGitHub compareで照合し **identical、追加0コミット・変更0ファイル**。既存監査全文を引き継ぎ、mainのCLAUDE.md、楽譜移行・検査workflow、catalogCheck、サービス申込・講師検索・Web相談、Apple Calendar・SEO仕様を再取得した。対象のコードblob SHAは前回記録と一致。実障害は未再現。

## 優先度上位5件（事実／再現計画／影響／Claude向け修正／改善文面／状態）

1. **SCORE-NEW-002｜高・継続／コード確認**。対象：`.github/workflows/score-migrate.yml:72`、`.github/workflows/score-catalog-check.yml:72`、`frontend/scripts/lib/catalogCheck.mjs:121`。根拠：`gh release download ... || echo "download failed"` は取得失敗を無視し、`if (pdf)` は存在するPDFのみ検査する。再現計画：隔離環境で対象PDF取得を失敗させ、検査が非ゼロ終了するか試す。影響（推定）：欠落PDFの検証がスキップされ、検査成功と誤認する恐れ。Claude指示：期待PDFの取得・存在・ページ数・SHA-256照合を必須化し、取得失敗時は非ゼロ終了、異常系テストを追加。文面：前「楽譜をダウンロード」→後（未検証の場合のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001｜最優先・継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴・Actions成功ログとの照合証跡なし。再現計画：読み取りで実行SHA・migration一覧を照合し、ステージングで保存・削除・予約処理を検証。影響（条件付き）：未適用なら管理操作が失敗する恐れ。Claude指示：適用済／未適用／不明を証拠付きで分類、本番適用は承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001｜高・継続／コード確認**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:289-291`。根拠：`setSubmitting(true)` 後の `await submitOrder(payload())` に `finally` がなく、rejectで復帰できない経路。再現計画：通信断・reject・タイムアウト注入と連打でボタン復帰・入力保持・重複登録を確認。影響（推定）：申込離脱・再送混乱。Claude指示：try/catch/finally、冪等性、入力保持、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001｜高・継続／コード上の懸念**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用 `filterTeachers(true)` が現在のカテゴリ・楽器条件を保持する一方、候補選択後は条件が置換され得る。再現計画：弦カテゴリ選択→ピアノ候補選択→候補件数と結果件数を比較。影響（推定）：誤った0件表示による離脱。Claude指示：候補選択後の条件を仮適用して件数算出、複合条件テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（選択後の実数）。
5. **SCORE-NEW-001｜高・コード上解消／Actions未検証**。対象：`.github/workflows/score-migrate.yml:85,96`。根拠：後続の公開用コミット処理は `if: success()` へ変更済み。再現計画：移行失敗注入でコミットが走らないことを確認。影響：旧来の部分保存リスクを低減。ただし上記SCORE-NEW-002は残る。Claude指示：失敗注入テストとActionsログで実行上の解消を検証。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・未検証

- **WEB-001**：`frontend/src/components/forms/WebConsultForm.tsx:140-142` のreject時 `finally` 不足は継続。改善文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」。Claude指示：try/catch/finally、二重送信防止、異常系テスト。
- **TPL-001**：`templates/core/template.js` のメールアプリ起動後の未送信注文消失リスクは未解決。改善文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」。送信キャンセル後の注文保持を検証。
- **UI/アクセシビリティ**：`CLAUDE.md` はゴールド文字on白2.80:1、淡色入力枠on白1.32:1の問題を記載。実使用箇所、一般利用者・生徒・講師・管理者のスマホ/PC導線、モーダル・フォーカス・キーボード・読み上げ、ウィジェット統一、管理操作数、6言語の文字あふれは未実測。
- **仕様・セキュリティ**：料金・48h/72h/7日納期・円/USD・国内銀行振込・通知メール・レッスン予約・Apple CalDAV・添付撤廃の本番整合は未検証。部分一致認証の試行制限・権限・削除の誤操作防止・ふりがな保存例外も継続監視。Apple Calendarの同期仕様は確認したが実行ログ・Secretsは未確認。
- **実施限界**：GitHubの静的コード・仕様・差分のみ検証。公開/プレビュー画面のブラウザ実操作、実機、ビルド/E2E、Actions実行、Supabase/Stripe/メール/CalDAVの本番接続は未実施。再現手順は計画であり、実施済みではない。監査対象はmain、書込先は監査ブランチの本ファイルのみ。本体コード・他ファイル・main・本番設定・PRマージは変更しない。

---

# 最新監査サマリー（2026-12-06 02:18 JST）

**新規の問題なし（GitHub静的コードの確認範囲）。新規0／継続4／コード上の解消1（重要度上位5）。** 前回01:22のmain `220c1f2c` と最新mainをGitHub compareで照合し、**追加0コミット・変更0ファイル**。前回の監査報告を全文保持し、主要ファイルを再取得してSHAの一致を確認した。対象ファイルblob：0:0c5f646b4e6a、1:fbed30b57d77、2:f00ec9578014、3:190303629b36、4:abff9d157e0d、5:eaf84c9c2fb7、6:5c9b9f12f271、7:81da89f6d746。CLAUDE.mdの確定仕様は前回と同一mainのため変更なし。コードのリスクと実害は区別する。

## 重要度上位5件

1. **SCORE-NEW-002／高・継続（静的確認）**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：PDF取得失敗を無視する経路と、取得できたPDFだけを検査する条件が残る。再現：テストブランチでPDF取得を故意に失敗させ、検査が非ゼロ終了するか確認。影響（推定）：未取得PDFの品質チェックを通過扱いにする可能性。Claude指示：取得失敗時は必ずエラー、変更PDF全件の存在・ページ数・SHA-256検証、異常系テスト。文面：前「楽譜をダウンロード」→後（検証未完了時のみ）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」
2. **OPS-001／最優先・継続（本番未確認）**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration履歴と成功ログの照合証跡なし。再現：本番migration一覧とActions成功ログを読み取り照合し、ステージングで保存・削除を検証。影響（条件付き）：未適用なら管理操作が失敗。Claude指示：適用済・未適用・不明を証跡で分類し、本番適用は承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **ORDER-NEW-001／高・継続（静的確認）**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx`。根拠：`setSubmitting(true)`後の`await submitOrder(payload())`で例外時のfinallyがない。再現：通信拒否・タイムアウト注入、入力保持・送信ボタン復帰を確認。影響（推定）：送信中固定、再送混乱。Claude指示：try/catch/finally、冪等性、role=alert、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **TEACH-NEW-001／高・継続（静的確認）**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`、`frontend/src/lib/teacherSuggest.ts`。根拠：補完候補の件数計算に既存カテゴリ・楽器条件を保持し、候補選択後の置換条件とずれる可能性。再現：弦カテゴリを指定しピアノ候補を選び、候補件数と結果件数を比較。影響（推定）：誤った0件表示で離脱。Claude指示：選択後のフィルタを仮適用して件数を算出し組合せテスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実件数）。
5. **SCORE-NEW-001／高・コード上解消（Actions未検証）**。対象：`.github/workflows/score-migrate.yml`。根拠：失敗後のコミットを許す`if: always()`が`if: success()`に修正済み。再現：移行処理失敗を注入しコミットされないことを検証。影響：不完全な公開用データの保存リスクを低減。Claude指示：Actions失敗注入テストで確証を得る。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断監視・限界

- `frontend/src/components/forms/WebConsultForm.tsx`の通信例外時の送信中固定、`templates/core/template.js`の未送信注文消失は継続管理。改善文面：「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- 料金・納期48h/72h/7日・円/USD・国内銀行振込・通知・予約・Apple CalDAV・添付撤廃の本番整合は未検証。スマホ/PCの実画面、モーダル・フォーカス・アクセシビリティ、管理画面操作数、6言語の表示崩れ、ビルド/E2E、Actionsログ、本番DB/Stripe/メール/CalDAVも未検証。再現手順は計画であり、実施済みではない。
- 監査対象はmain、書込先は監査ブランチのこの文書のみ。本体コード・他ファイル・main・PRマージ・本番設定は変更しない。

---

# 最新監査サマリー（2026-12-06 01:22 JST）

**新規の問題なし（前回00:21の監査内容に対する追加の確定問題なし）。新規0件／継続4件／コード上の解消1件（上位5件）。** 最新main HEAD `220c1f2c8aa413db47a2cc6d1840fc13fe01b960` をコミット検索で確認。前回記録の比較基点 `0f771f66` からmainは4コミット／20ファイル進行しているが、これは前回00:21の監査が既に確認した変更範囲と一致する。今回、mainの `CLAUDE.md`、`score-migrate.yml`、`score-catalog-check.yml`、`catalogCheck.mjs`、`ServiceOrderForm.tsx`、`TeacherSearch.tsx`、`WebConsultForm.tsx`、`APPLE_CALENDAR.md`、`SEARCH_CONSOLE.md` を再取得し、前回記録の対象コードblob SHAが一致することを確認。実画面・実機・Actions実行成功・本番DB/決済/メール/CalDAVは未検証。コード上の危険性と本番障害を区別する。

## 優先5件（対象／根拠／再現計画／影響／Claude指示／文面改善／状態）

1. **SCORE-NEW-002｜高・継続／静的コード確認、障害未再現**。対象：`.github/workflows/score-migrate.yml`、`.github/workflows/score-catalog-check.yml`、`frontend/scripts/lib/catalogCheck.mjs`。根拠：変更PDFの取得に `gh release download ... || echo "download failed"` があり、取得失敗を許容。検査は `const pdf = pdfs?.get(a.filename); if (pdf)` のときのみ開封・ページ数・SHA照合。再現計画：対象PDFのダウンロードを故意に失敗させ、検査が非ゼロ終了するかを隔離環境で確認。影響（推定）：未取得PDFを検査済みと誤認する。Claude指示：追加・更新PDFは取得失敗をエラー化、期待ファイルの存在・ページ数・SHA-256照合を必須化、異常系テスト追加。文面：前「楽譜をダウンロード」→後（未検証の場合）「この楽譜は現在確認中です。準備完了後にダウンロードできます。」。
2. **OPS-001｜最優先・継続／本番適用未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration一覧と成功ログの照合証跡なし。再現計画：Actions実行SHAと本番適用履歴を読み取りで比較、ステージングで管理操作。影響（条件付き）：未適用の場合、保存・削除・予約処理が失敗。Claude指示：適用済・未適用・不明を証跡で分類し、本番適用は管理人承認後。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」。
3. **ORDER-NEW-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` にfinallyなし。再現計画：reject/通信断/タイムアウトを注入し、入力保持・再送制御・ボタン復帰を確認。影響：送信中固定・二重申込。Claude指示：try/catch/finally、送信結果不明時の冪等性、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」。
4. **TEACH-NEW-001｜高・継続／静的コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数の既存カテゴリ・楽器条件と候補選択後の置換条件に不一致の可能性。再現計画：弦カテゴリ→ピアノ候補選択→件数比較。影響：0件誤認・検索離脱。Claude指示：候補選択後の条件で件数算出、組合せテスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実結果）。
5. **SCORE-NEW-001｜高・コード上解消、実行未検証**。対象：`.github/workflows/score-migrate.yml`。根拠：失敗後コミットを許す `if: always()` が `if: success()` に変更され、カタログ検査が追加済み。再現計画：隔離ブランチで移行失敗を注入しコミット不実行を確認。影響：旧部分保存リスクを軽減、ただしSCORE-NEW-002は継続。Claude指示：Actionsログ・失敗注入テストで確証を得る。文面：前「楽譜をダウンロード」（未完成時）→後「楽譜を準備中です」（未完成時のみ）。

## 横断確認・上位外の未解決課題

- **WEB-001**：`WebConsultForm.tsx`（blob `eaf84c9c2fb720d26e3db211d9a41c56671e56eb`）の送信reject時finally不足は継続。再現：reject注入。Claude指示：try/catch/finally、入力保持、二重送信防止。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」。
- **TPL-001**：`templates/core/template.js` のmailto起動後の未送信注文消失リスクを継続管理。改善文面：「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」。
- **仕様・運用**：`APPLE_CALENDAR.md` に希望/確定CalDAV同期、失敗時最大8回再試行を記載。`SEARCH_CONSOLE.md` は管理人承認前のnoindexを明記。料金・48h/72h/7日納期・円/USD・国内銀行振込・通知/メール・予約・添付撤廃の本番整合は未検証。添付撤廃と残存するアップロードUIの適用範囲は確定仕様の再照合が必要。
- **UI・アクセシビリティ**：承認済みデザインには入力境界のコントラスト不足に関する注意がある。一般利用者・生徒・講師・管理者のスマホ/PC実操作、キーボード・モーダル・フォーカス・6言語の表示崩れは未検証。管理操作数・削除誤操作・部分一致認証の試行制限は継続監視。
- **検証範囲**：GitHubのコード・仕様・履歴を確認。公開/プレビュー画面の実操作、ビルド・E2E、Actions成功ログ、本番Supabase/Stripe/メール/Apple CalDAVは未検証。再現手順は計画であり実施済みではない。書込先は監査ブランチの本ファイルのみ。main・本体コード・PRマージ・本番設定を変更しない。

---

# 最新監査サマリー（2026-12-06 00:21 JST）

**新規の問題候補1件／継続3件／解消1件（上位5件）。** 前回23:15のmain `0f771f667395335d9c88e0c1dd5c41f97a3443dd` から **4コミット／20ファイル**変更（GitHub compare）。追加された `score-catalog-check.yml`、`check-catalog.mjs`、`catalogCheck.mjs`、楽譜移行workflow、SEO仕様・作品ページ・Web相談フォームを再取得。前回のSCORE-NEW-001はworkflowの `if: always()` が `if: success()` に変更され、品質検査も追加されたため**コード上の指摘は解消**。ただし実行成功ログ・実PDFの検証は未取得。

## 重要度上位5件（確認事実／推定リスクを区別）

1. **SCORE-NEW-002｜高・新規／コード確認、実害未再現**。対象：`.github/workflows/score-migrate.yml` の「Check catalog」および `.github/workflows/score-catalog-check.yml` の「Release assets and changed PDFs」、`frontend/scripts/lib/catalogCheck.mjs` の `const pdf = pdfs?.get(a.filename)`。**確認事実**：PDF取得に `gh release download ... || echo "download failed"` を使用し失敗を無視する。検査側は `if (pdf)` のときだけページ数・SHAを検証し、**期待PDFがダウンロードされなかった場合のエラーがない**。リリース上の名前が存在するだけで取得・開封成功とは限らない。**再現計画**：テスト用のPDF取得を意図的に失敗させ、Check catalogが成功扱いになるか確認。**影響（推定）**：破損・取得不能なPDFを検査済みと誤認して公開。**Claude指示**：対象ファイルの取得失敗を即エラーにし、期待する変更PDF全件の存在・PDFinfo・SHA照合を必須にする。既存データは監査警告に分離し、異常系テスト追加。**文面**：前「楽譜をダウンロード」→後（未検証時）「この楽譜は現在確認中です。ダウンロードは準備完了後にご利用いただけます。」。
2. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。**根拠**：本番migration適用一覧と成功ログは未照合。**再現計画**：デプロイActionsの成功ログ・本番migration一覧・ステージング管理操作を照合。**影響（条件付き）**：未適用なら管理操作失敗。**Claude指示**：適用済・未適用・不明を証跡で区別し、承認なしの本番変更は禁止。**文面**：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」。
3. **ORDER-NEW-001｜高・継続／静的コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。**根拠**：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` にfinallyなし。**再現計画**：通信断・reject・タイムアウト注入。**影響**：申込送信中固定・再送混乱。**Claude指示**：try/catch/finally、入力保持、送信結果不明時の再送制御、role=alert、回帰テスト。**文面**：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」。
4. **TEACH-NEW-001｜高・継続／静的コード確認・実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。**根拠**：候補件数用フィルタと候補選択後の条件が不一致の可能性。**再現計画**：弦カテゴリ指定→ピアノ候補を選択→件数比較。**影響**：誤った0件表示で離脱。**Claude指示**：候補選択後の条件を仮適用して件数算出、組合せテスト。**文面**：前「ピアノ 0件」→後「ピアノ ○件」（実際の結果数）。
5. **SCORE-NEW-001｜高・解消（コード上）／実行未検証**。対象：`.github/workflows/score-migrate.yml`。**根拠**：前回の `if: always()` による失敗後コミットが `if: success()` に修正され、Check catalogステップを追加。**再現計画**：移行途中で失敗を注入し、コミットが行われないことをActionsで確認。**影響**：旧リスクは軽減。ただしSCORE-NEW-002の検査抜けは残る。**Claude指示**：失敗注入テストとActionsログで解消を確定。**文面**：前「楽譜をダウンロード」（不完全状態でも表示されうる）→後「楽譜を準備中です」（未完成時のみ）。

## 上位外の継続課題・横断確認

- **WEB-001**：`frontend/src/components/forms/WebConsultForm.tsx` はblobが `eaf84c9c2fb720d26e3db211d9a41c56671e56eb` に変化したが、`await submitContact(payload())` にfinallyがなく、例外時の送信中固定リスクは継続。再現：reject注入。Claude指示：try/catch/finally、入力保持、異常系テスト。文面：前「送信中…」→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。」。
- **TPL-001**：`templates/core/template.js` のmailto起動後の未送信注文消失リスクは未解消確認。文面案：「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **今回の改善**：楽譜品質CI・SEOサイトチェック・構造化データ・作品間リンク・多言語文面の追加を確認。実際のCI成功や画面品質は未検証。新設のPDFチェックは取得漏れがエラーにならない点を要修正。
- **アクセシビリティ**：設計資料ではゴールド文字on白2.80:1、入力枠on白1.32:1を問題として認識。実画面の使用箇所、スマホ/PC、キーボード、モーダル、フォーカス、表示倍率は未実測。
- **仕様整合**：料金・48h/72h/7日納期・円/USD・国内銀行振込・通知メール・予約・Apple CalDAV・添付機能撤廃の本番反映は未照合。現行コードの `ScoreUpload` 利用は過去の「添付機能撤廃」方針との適用範囲を要確認（サービス申込で添付を許す仕様変更の有無は未確認）。
- **限界**：公開/プレビューのブラウザ実操作、スマホ/PC実機、ビルド/E2E、Actions成功ログ、本番Supabase/Stripe/メール/CalDAVは未検証。再現手順は計画であり実施済みではない。変更は監査ブランチの本ファイルだけとし、本体・main・PRマージ・本番設定には触れない。

---

# 最新監査サマリー（2026-12-05 23:15 JST）

**新規の問題なし（確認したmain差分・静的コード範囲）。新規0件／継続5件／解消0件。** 前回22:22のmain `0f771f667395335d9c88e0c1dd5c41f97a3443dd` から最新mainへのGitHub compareは **identical／追加0コミット／変更0ファイル**。既存監査全文とSHAを取得し、未解決履歴を以下に保持した。mainの `CLAUDE.md`、楽譜取り込みworkflow、サービス申込、講師検索、Web相談フォーム、Supabase deploy workflow、Apple Calendar仕様、SEO仕様を再取得。関連コードblob SHAは前回と一致。公開・プレビュー画面のブラウザ操作、実機、ビルド・E2E、Actions成功ログ、本番Supabase/Stripe/メール/CalDAVは未検証。

## 重要度上位5件（確認事実とリスク推定を区別）

1. **SCORE-NEW-001｜高・継続／静的コード確認・障害未再現**。対象 `.github/workflows/score-migrate.yml:45-65`、`tools/score-migration/migrate.py`。根拠：`Migrate` 失敗時も次の `Commit catalog and preview images` が `if: always()` で実行され、変更済みカタログ・JPEGをpush可能。部分成果物の保存意図は未確認。再現：検証ブランチで移行途中の失敗を注入し、公開カタログ、PDF URL、パート譜、プレビューの整合性を確認。影響：未完成作品・リンク切れの公開リスク。Claude指示：公開用データは検証成功時のみコミット、失敗時はログ・一時成果物を分離、異常系テスト追加。文面：前「楽譜をダウンロード」→後（未完成の場合）「楽譜を準備中です。公開準備が整い次第ご利用いただけます。」
2. **ORDER-NEW-001｜高・継続／静的コード確認・障害未再現**。対象 `frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` で例外時のfinallyがない。再現：通信断・reject・タイムアウトを注入しボタン復帰・入力保持を検証。影響：申込不能・重複送信。Claude指示：try/catch/finally、送信結果不明時の再送制御、入力保持、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
3. **TEACH-NEW-001｜高・継続／静的コード確認・実画面未再現**。対象 `frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`scoped=filterTeachers(true)` は既存カテゴリ・楽器条件を保持し、候補選択後の条件置換と不一致の可能性。再現：弦カテゴリ指定→ピアノ候補を選択→候補件数と結果件数比較。影響：誤った0件表示で離脱。Claude指示：選択後のフィルタ条件を仮適用して件数計算、条件組合せ回帰テスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（実際の結果数）。
4. **OPS-001｜最優先・継続／本番適用不明**。対象 `supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動デプロイworkflowは存在するが、本番migration一覧と成功ログを未照合。再現：Actions実行SHA・本番migration一覧を読み取り照合、ステージング管理操作。影響：未適用なら管理機能停止。Claude指示：適用済／未適用／不明を証跡で分類し、本番変更は承認制。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **WEB-001｜高・継続／静的コード確認・障害未再現**。対象 `frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())` のreject時に`setSubmitting(false)`に到達しない。再現：通信断・reject・タイムアウトを注入。影響：相談フォーム送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

## 横断監視・検証限界

- **継続・上位外**：`templates/core/template.js` のmailto起動後の未送信注文消失リスク（TPL-001）、ふりがな保存例外、部分一致認証の試行制限、削除操作の誤操作、Webプラン本番反映の証跡不足を保持。テンプレート文面案：「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **UI/アクセシビリティ**：`CLAUDE.md`のゴールド文字／白背景2.80:1、入力枠1.32:1という設計上の不足を確認。実画面での使用箇所・スマホ/PC操作・キーボード・モーダル・各種エラー状態は未実測。
- **仕様照合**：`docs/lessons/APPLE_CALENDAR.md`の希望／確定CalDAV同期・失敗時最大8回再試行、`docs/seo/SEARCH_CONSOLE.md`の公開前noindexを再確認。円/USD、国内銀行振込、48h/72h/7日納期、通知・メール、添付撤廃の実運用適用は未検証。
- **楽譜**：増量済みカタログのPDF実体、パート譜完備、プレビュー一致、権利確認の実地照合は未実施。新規変更がないため新たな障害発生を断定しない。
- **公開画面・実機・本番**：アクセス可能な公開/プレビュー画面の実操作、ビルド/E2E、GitHub Actions実行ログ、Supabase/Stripe/メール/Apple Calendarの本番連携は未確認。以上は再現計画であり実施済みテストではない。本体コード・他ファイル・main・PRマージ・本番設定は変更しない。

---

# 最新監査サマリー（2026-12-05 22:22 JST）

**新規の問題なし（新規0件／継続5件／解消0件、重要度上位5件）。** 前回21:20監査時のmain推定基点 `f3d67232a4a6f61cf62e3454ce5f7d392dc0d225` から最新main `0f771f667395335d9c88e0c1dd5c41f97a3443dd` まで **4コミット／146ファイル**の差分をGitHub compareで確認。前回監査記録はmainの完全SHAを明記していないため、基点は前回の「3コミット進行」と履歴からの推定。差分は主に楽譜プレビュー画像、`catalog.json`（+5282行）、`intake_approvals.json`（+4162行）、`composers.json`（+49行）、`frontend/tests/stages.test.mjs`（検索テスト修正）、`docs/score-acquisition/excluded-20261205.md`（除外記録追加）、`score-migrate.yml`（トリガーブランチ追加）。今回 `CLAUDE.md`、楽譜取り込みworkflow、サービス申込・講師検索・Web相談フォーム、楽譜除外記録、検索テスト、Apple Calendar仕様、SEO仕様をmainから再取得。サービス申込・講師検索・Web相談のblob SHAは前回と一致。楽譜の受入数・完全性・PDF実体の正常性は未検証。最新の検索テストはベートーヴェン弦楽四重奏曲16作品を前提とするテストを含むが、テストの実行結果は未取得。

## 重要度上位5件（根拠・再現手順・影響・Claude向け修正・改善前後）

1. **SCORE-NEW-001｜高・継続／静的コード確認、障害未再現**。対象：`.github/workflows/score-migrate.yml:45-65`、`tools/score-migration/migrate.py`。根拠：Migrateの失敗後にも `Commit catalog and preview images` が `if: always()` で実行され、変更済みの `catalog.json` とプレビュー画像をpushできる。今回のworkflow変更はpush対象ブランチの追加のみで、この条件は継続。再現計画：テストブランチで途中失敗を注入し、コミット・リンク・PDF・全パートの整合性を確認。影響：不完全な楽譜情報が公開用カタログに混入するリスク。Claude指示：失敗時は一時成果物と監査ログを分離し、公開カタログへの反映は整合性検証成功後に限定、異常系Actionsテスト追加。文面：前「楽譜をダウンロード」→後（未完成時）「楽譜を準備中です。公開準備が整い次第ご利用いただけます。」
2. **ORDER-NEW-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` にfinallyがない。再現計画：通信断・Promise reject・タイムアウト注入、入力保持と二重送信を確認。影響：申込が送信中固定。Claude指示：try/catch/finally、送信結果不明時の再送ガード、role=alert、回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
3. **TEACH-NEW-001｜高・継続／静的コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用の`filterTeachers(true)`が既存のカテゴリ・楽器を保持し、候補選択時はそれらを置換する場合がある。再現計画：弦カテゴリ選択→ピアノ入力・選択→候補数と結果数比較。影響：誤った0件表示と離脱。Claude指示：候補選択後のフィルタ条件で件数を計算し、組合せテスト追加。文面：前「ピアノ 0件」→後「ピアノ ○件」（実結果数）。
4. **OPS-001｜最優先・継続／本番未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`。根拠：本番migration適用一覧・成功ログは未照合。再現計画：Actions実行SHAと本番migration一覧を照合し、ステージングで管理操作。影響：未適用の場合は管理機能失敗。Claude指示：適用済・未適用・不明を証跡で分類し、承認なしの本番適用を禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **WEB-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())` がrejectした場合に`setSubmitting(false)`へ到達しない。再現計画：通信断・reject・タイムアウト注入。影響：相談フォームが送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

## 横断監視・制約

- **TPL-001（高・継続、上位外）**：`templates/core/template.js` のmailto起動後の未送信注文消失リスク。文面改善案「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **楽譜品質・アクセシビリティ**：今回の増量はプレビュー画像とカタログの追加を確認。除外記録には白飛びのハイドン4作品16パート、破損したベートーヴェン総譜2点、書き込み・薄い五線・広告ページ等の注意あり。PDFリンク実体、パート完備、画像alt、モバイル表示は未実測。
- **管理・セキュリティ**：削除・承認・操作数、部分一致認証の試行制限、ふりがな保存例外、権限テストは継続監視。
- **仕様整合**：料金・納期・円/USD・国内銀行振込・通知メール・予約・Apple CalDAV・添付機能撤廃の本番適用状況は未照合。`docs/lessons/APPLE_CALENDAR.md` の再試行8回仕様は確認。`docs/seo/SEARCH_CONSOLE.md` は正式公開前のnoindexを規定。Cloudflare移行は完了確認なし。
- **未実施**：公開/プレビューのブラウザ実操作、スマホ/PC実機、ビルド・E2E、GitHub Actions実行ログ、本番Supabase/Stripe/メール/CalDAV。再現手順は検証計画であり障害発生を断定しない。本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 21:20 JST）

**新規の問題候補1件／継続4件／解消0件（重要度上位5件）。** 前回20:22のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` から **3コミット進行**。比較APIは240ファイルを返却（多数は楽譜プレビューJPEG）。主要差分：`.github/workflows/score-migrate.yml`、`frontend/src/data/scores/catalog.json`、`tools/score-acquisition/intake_approvals.json`、`docs/score-acquisition/excluded-20261205.md`。新規のカタログ増量・楽譜取り込みに伴う運用監査を優先。公開画面の実操作、E2E、本番サービス照合は未実施。

## 重要度上位5件（対象・根拠・再現手順・影響・Claude向け指示・改善前後）

1. **SCORE-NEW-001｜高・新規／コード確認、障害発生は未確認**。対象：`.github/workflows/score-migrate.yml:52-65`、`tools/score-migration/migrate.py`。根拠：Migrateは `set -o pipefail` で失敗を検出する一方、次の「Commit catalog and preview images」は `if: always()` で失敗後にも実行され、変更済みカタログ・JPEGをコミットしpushする。部分成果物の意図的保存という可能性もあるが、未完了状態が公開向けカタログに混入するリスクがある。再現計画：検証ブランチでmigrateの途中失敗を注入し、Actionsが部分カタログをpushするか、PDF実体・プレビュー・パート譜のリンク整合性を検査。影響：楽譜の404・不完全なパート譜表示、検索結果の信頼低下。Claude指示：失敗時の部分保存を明示的に設計し、公開カタログへの反映はファイル存在・URL・パート譜整合性を検証後に限定。失敗時はレポートと一時成果物のみ保持し、成功時にコミットする方式を検討。異常系Actionsテスト追加。文面：前「楽譜をダウンロード」→後（未完了時）「楽譜を準備中です。公開準備が整い次第ご利用いただけます。」
2. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` にfinallyなし。再現計画：通信断・Promise reject・タイムアウトを注入。影響：申込が送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、異常系テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
3. **TEACH-NEW-001｜高・継続／コード確認、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数のscoped条件と候補選択後のフィルタ条件が異なる可能性。再現計画：弦カテゴリ指定→ピアノ候補を選択→候補件数と結果件数比較。影響：講師の誤認・検索離脱。Claude指示：候補選択後のフィルタをシミュレートして件数計算、組合せテスト。文面：前「ピアノ 0件」→後「ピアノ ○件」（選択後の実数）。
4. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`。根拠：本番migration一覧・成功ログは未照合。再現計画：Actionsログと本番migration一覧を読み取り照合。影響：未適用なら管理操作失敗。Claude指示：適用状況を証跡で分類、無承認の本番適用禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **WEB-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：submitContact reject時のfinallyなし。再現計画：通信断・reject・タイムアウト。影響：相談送信中固定。Claude指示：try/catch/finally、入力保持、エラー表示、回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」

## 横断・継続監視

- **TPL-001（高・継続）**：`templates/core/template.js:199-205,353-378,749`、メールアプリ起動後に未送信注文が消える可能性。上位5件から今回は外したが未解決のまま保持。改善文面：「メールアプリで内容を確認して送信してください。まだ注文は確定していません。」
- **新規楽譜差分**：除外記録 `docs/score-acquisition/excluded-20261205.md` は白飛びの16ファイルを記載。受入ファイルの目視品質・PDFリンク・各楽器パートの揃い・画像の代替テキストは未実測。
- **スマホ/PC・アクセシビリティ**：ゴールド文字・淡色入力枠のコントラスト、タップ領域、読み上げ、モーダル・フォーム統一は未実測。
- **管理・仕様**：削除・承認・権限、料金・納期・円/USD・銀行振込・通知メール・レッスン予約・Apple CalDAV・添付機能撤廃範囲は本番未検証。仕様書 `CLAUDE.md` は参照し、正本はdocs各文書とする。
- **検証限界**：GitHub静的ファイルと比較APIを確認。ブラウザ実操作、ビルド、E2E、Actions実行ログ、本番Supabase/Stripe/メール/CalDAVは未検証。リスクは実障害の断定ではない。本体コード、main、PRのマージ、本番環境は変更しない。

---

# 最新監査サマリー（2026-12-05 20:22 JST）

**新規の問題なし（main差分・静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回19:15のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と最新mainをGitHub compareで比較し、**identical／追加0コミット／変更0ファイル**を確認。監査ブランチの既存全文とblob SHAを取得し、過去の未解決課題・全履歴を下に原文保持した。今回mainの `CLAUDE.md`、申込・講師検索・Web相談・テンプレート共通コード、Supabase deploy workflow、Apple Calendar仕様、Web相談決定記録を個別再取得。対象コードのblob SHAは前回と一致。

## 重要度上位5件（新規／継続／解消・根拠・再現計画・影響・Claude向け指示・改善文面）

1. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)` → `await submitOrder(payload())` → `setSubmitting(false)` にtry/catch/finallyがない。reject時は送信中状態が残る可能性。再現計画：ステージングでPromise reject・通信断・タイムアウト・連打を注入し、ボタン復帰と重複受付を検証。影響：レッスン・録音などの申込離脱。Claude指示：finallyによる復帰、catchで入力保持とrole=alert、二重送信防止、通信失敗の回帰テスト。文面：前「送信中…」固定 → 後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数の`scoped=filterTeachers(true)`は現行カテゴリ・楽器条件を残すが候補選択時は条件が置換され得る。再現計画：弦カテゴリ指定→ピアノ候補を表示・選択→表示件数と結果件数を比較。影響：存在する講師が0件と誤認される。Claude指示：選択後のフィルタ条件をシミュレートして候補件数を計算し、カテゴリ・楽器・地域・性別の組合せテスト。文面：前「ピアノ 0件」（選択後に結果がある可能性）→後「ピアノ ○件」（選択後実数）。
3. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動deploy定義は確認したが本番migration一覧・Actions実行成功証跡は未照合。再現計画：実行SHA、Actionsログ、本番migration一覧を読み取り照合、ステージングで管理操作確認。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用済／未適用／不明を証跡で分類、無承認の本番適用禁止。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`のreject時に`setSubmitting(false)`へ到達しない。再現計画：通信断・reject・タイムアウト注入。影響：相談フォームが送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、エラー表示と回帰テスト。文面：前「送信中…」固定 → 後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認、キャンセル未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：`deliver(...)`の後に`showDone`、`opts.onDone(values)`を呼び、メール送信未確認のまま注文消去の可能性。再現計画：注文→メールアプリ起動→送信キャンセル→カート残存確認。影響：未送信注文の消失。Claude指示：メール起動と注文確定を分離、カート保持、コピー・再試行導線、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断監査・限界

- **スマホ／PC・アクセシビリティ**：`CLAUDE.md`の白地ゴールド文字2.80:1、淡色入力枠1.32:1は適用箇所次第でWCAG不適合。実画面の適用箇所、タップ領域、キーボード、読み上げ、モーダル、ウィジェット、多言語の文字あふれは未実測。
- **管理・セキュリティ**：ふりがな保存例外UX-007、部分一致認証の試行制限、削除操作・講師承認、誤操作防止、権限テストは未解決・未検証として継続監視。
- **料金・納期・通貨・メール・通知・予約・添付**：`docs/decisions/0007-web-consult-20261204.md`は新プラン`plan`・`customItems`の本番受付反映にdeploy必須と記載。本番反映証跡未確認。円/USD・国内銀行振込・納期・通知・添付撤廃の適用範囲は未検証。
- **Apple Calendar**：`docs/lessons/APPLE_CALENDAR.md`は希望・確定のCalDAV同期、最大8回の再試行を規定。Secrets登録・本番同期の成功は未確認。
- **配信**：`CLAUDE.md`では本番さくら配信。Cloudflare移行は未確認。
- **実施していない検証**：公開・プレビューのブラウザ実操作、スマホ/PC実機、ビルド・E2E、Actionsログ、本番Supabase/Stripe/メール/Apple Calendar、侵入試験。再現手順は計画であり実施済みではない。「新規の問題なし」は正常性の保証ではない。**本体コード・main・PR・本番は変更していない。**

---

# 最新監査サマリー（2026-12-05 19:15 JST）

**新規の問題なし（静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回18:18のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と現在のmainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**。監査ブランチの既存全文・blob SHAを読み取り、過去の未解決課題・履歴を下に保持。今回mainの `CLAUDE.md`、サービス申込フォーム、講師検索、Web制作相談フォーム、テンプレート共通JS、Supabase deploy workflow、Appleカレンダー仕様、Web相談決定記録を再取得し、関連SHAは前回と一致した。

## 重要度上位5件

1. **ORDER-NEW-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` の処理に例外時の `finally` がなく、reject時に送信中固定の可能性。再現計画：ステージングで通信断／Promise reject／タイムアウトと連打を注入、ボタン復帰・入力保持・二重登録を確認。影響：体験レッスン・録音等の申込離脱。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、異常系回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／コード確認・実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用 `scoped=filterTeachers(true)` は現在のカテゴリ・楽器条件を保持する一方、候補選択後はそれらが置換され得る。再現計画：弦カテゴリ→ピアノ候補→候補件数と選択後の結果件数を比較。影響：誤った0件表示による検索離脱。Claude指示：選択後の条件で候補件数を算出し、カテゴリ・楽器・地域・性別の組合せテスト。文面：前「ピアノ 0件」（選択後は結果あり得る）→後「ピアノ ○件」（選択後の実数）。
3. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：deploy workflowは確認できたが、本番migration履歴とActions実行ログは未照合。再現計画：実行SHA・成功ログ・本番migration一覧を読み取り照合、ステージングで管理操作。影響：未適用なら管理機能停止。Claude指示：適用済／未適用／不明を証跡で分類、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認・障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())` がrejectすると `setSubmitting(false)` に到達しない。再現計画：通信断・reject・タイムアウト注入。影響：Web相談の送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認・送信キャンセル未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：mailto起動後に完了処理 `showDone`→`onDone` が実行され、送信確認なしでカート消去の可能性。再現計画：注文→メール作成→送信キャンセル→カート確認。影響：未送信注文消失。Claude指示：メール起動と受付確定を分離、注文保持、コピー・再試行導線、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断監査・確認限界

- **一般利用者・生徒・講師／スマホ・PC／アクセシビリティ**：`CLAUDE.md` のゴールド文字on白2.80:1、入力枠1.32:1は使用方法次第でWCAG不足。実際の使用箇所・タップ領域・フォーカス・スクリーンリーダー・多言語の文字あふれ・ボタン/モーダル/ウィジェットの全状態は未実測。
- **管理画面・セキュリティ**：ふりがな保存例外UX-007、部分一致認証の試行回数制限、講師承認、削除の誤操作対策・操作数を継続監視。権限・侵入テスト未実施。
- **料金・納期・通貨・通知・メール・予約・添付**：`docs/decisions/0007-web-consult-20261204.md` は新プラン `plan`/`customItems` の本番受付反映にSupabase deployが必要と記載。本番実行証跡未確認。円/USD、国内のみ銀行振込、納期、通知、予約、添付撤廃の対象範囲は本番未検証。サービス申込フォームに `scoreFiles` が残るため添付撤廃の適用範囲を確認すること。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md` は希望/確定のCalDAV同期、失敗時再試行、確定後希望削除を規定。Secretsと本番同期証跡は未確認。
- **配信**：`CLAUDE.md` の本番配信先はさくら。Cloudflare Pages/R2は移行計画と実装を区別。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、ビルド・E2E、Supabase/Stripe/メール/Apple Calendar本番連携、Actionsログ。「新規の問題なし」はmain差分と静的コード確認に限り、全機能の正常性を保証しない。再現手順は実施済みではなく計画。本体コード・main・PRは変更しない。

---

# 最新監査サマリー（2026-12-05 18:18 JST）

**新規の問題なし（静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回17:18のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と最新mainをGitHub compareで比較し **identical／追加0コミット／変更0ファイル**。GitHubコミット検索でも最新mainが同一SHAと確認。監査ブランチの既存全文とblob SHAを取得し、下記に過去の未解決課題と全履歴を原文保持した。今回はmainの `CLAUDE.md`、注文フォーム、講師検索、Web制作相談フォーム、テンプレート共通JS、Supabaseデプロイworkflow、Appleカレンダー仕様、Web相談決定記録を再取得し、関連blob SHAが前回と一致することを確認した。

## 重要度上位5件（根拠・再現手順・影響・Claude修正指示・改善前後の文面）

1. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)` に `finally` がなく、reject時は送信中のままになる可能性。再現計画：ステージングで通信断／Promise reject／連打を注入し、ボタン復帰・入力保持・重複送信を確認。影響：レッスン・録音等の申込離脱。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、通信断・タイムアウト回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数の `scoped=filterTeachers(true)` は既存カテゴリ・楽器条件を保持するが、候補適用後にはその条件が置換され得る。再現計画：弦カテゴリ選択→ピアノ候補→選択後の結果件数と候補件数を比較。影響：誤った0件表示による検索離脱。Claude指示：候補適用後の条件で件数を算出し、カテゴリ・楽器・地域・性別の組合せ回帰テスト。文面：前「ピアノ 0件」（選択後に結果が存在し得る）→後「ピアノ ○件」（選択後の実数）。
3. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動migration適用workflowを確認したが、実行ログと本番migration履歴は未照合。再現計画：Actionsの成功ログ／実行SHAと本番migration一覧を読み取り照合、ステージングで管理操作。影響：未適用時の管理機能停止。Claude指示：適用済・未適用・不明を証跡で分類し、承認なしに本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())` の例外時に `setSubmitting(false)` が実行されない。再現計画：通信断／reject／タイムアウト注入。影響：Web制作相談の送信中固定。Claude指示：try/catch/finally、二重送信防止、入力保持、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認、送信キャンセル未再現**。対象：`templates/core/template.js:353-378` およびカートの `onDone` 実装（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：メール起動後に `showDone` が `opts.onDone` を呼ぶ。送信完了の証明がないままカートを消去し得る。再現計画：注文→メール作成→送信キャンセル→カート確認。影響：未送信注文消失。Claude指示：メール起動と受付確定を区別、注文内容保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断監査・確認限界

- **スマホ/PC・一般利用者/生徒/講師・アクセシビリティ**：`CLAUDE.md`で白地ゴールド文字2.80:1、入力枠1.32:1と明記。これらは使用箇所に応じてWCAG要件を満たさない。実画面の配置、タップ領域、キーボード、スクリーンリーダー、日英表示、モーダル・フォーム・ボタンの全状態は未実測。
- **管理画面・セキュリティ**：ふりがな保存例外UX-007、部分一致認証の試行回数制限、講師承認、削除時の誤操作、管理画面操作数を継続監視。権限・侵入テストは未実施。
- **料金・納期・通貨・通知・メール・予約・添付**：`docs/decisions/0007-web-consult-20261204.md:24,30` は新プラン `plan`/`customItems` の本番受付反映にSupabase deployが必要と明記。実行ログ未照合。日本円/USD、日本国内限定振込、納期、通知、添付撤廃、予約整合性は本番未確認。注文フォームには `scoreFiles` 送信コードが残るため、添付撤廃の適用範囲を仕様で再確認する。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md` は希望/確定のCalDAV同期、失敗時の再試行、確定後の希望削除を規定。Secrets・同期の本番証跡は未確認。
- **配信環境**：`CLAUDE.md`は本番をさくらと記載。Cloudflare Pages/R2への移行は計画と実装の区別が必要。
- **検証限界**：公開・プレビューの実操作、スマホ/PC実機、ビルド・E2E、Supabase/Stripe/メール/Apple Calendarの本番連携、Actions成功ログは未確認。「新規の問題なし」はmain差分・静的コード確認の判定であり、全機能の正常性を保証しない。再現手順は実施済みではなく計画。監査用Markdown以外を変更しない。

---

# 最新監査サマリー（2026-12-05 17:18 JST）

**新規の問題なし（静的コード監査範囲）。新規0件／継続5件／解消0件。** 前回16:19のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と最新mainをGitHub compareで確認し、**identical／追加0コミット／変更0ファイル**。監査ブランチの既存全文とblob SHAを取得し、未解決課題・過去の記録を下に原文のまま保持。今回、mainの`CLAUDE.md`（blob `6ea418fbefa338ada3aa7ad9cf86f2161647c06e`）と注文フォーム（blob `190303629b364fbe4292ca5081399b1e669735ed`）を再取得し、申込処理の例外処理不足を再確認。他の関連ファイルはmainに差分がないことをGitHub compareで確認したが、今回の個別再取得・実機確認は行っていない。

## 重要度上位5件（対象・根拠・再現手順・影響・Claude向け指示・文面）

1. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に`finally`がなく、Promise reject時に解除されない。再現：ステージングで通信断・reject・連打を試し、入力保持とボタン復帰を確認。影響：体験レッスン・録音等の申込離脱。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、通信エラー・タイムアウトの回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／前回コード根拠、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数は既存条件を保持する一方、選択後にカテゴリ・楽器条件が置換され得る。再現：弦カテゴリ→ピアノ候補→選択後の結果件数比較。影響：候補の誤った0件表示。Claude指示：候補適用後のフィルタを仮計算して件数表示、条件組合せのテスト。文面：前「ピアノ 0件」（実際は存在する可能性）→後「ピアノ ○件」（選択後の実数）。
3. **OPS-001｜最優先・継続／本番適用不明**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`。根拠：前回監査で手動migration workflowを確認したが、本番適用履歴と成功ログ未照合。再現：本番migration一覧とActionsの実行SHAを読み取り照合、ステージングで管理操作。影響：未適用時の管理機能停止。Claude指示：適用済／未適用／不明を証跡で分類、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／前回コード根拠、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`。根拠：`await submitContact(payload())`の例外時に`setSubmitting(false)`が実行されない。再現：通信断・reject・タイムアウトを注入。影響：Web制作相談フォームの送信中固定。Claude指示：try/catch/finally、二重送信防止、入力保持、エラー表示・回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／前回コード根拠、実操作未再現**。対象：`templates/core/template.js:199-205,353-378,749`。根拠：mailto起動だけで完了画面に進みカートを消去する。再現：注文→メール作成→送信キャンセル→カート状態確認。影響：未送信注文消失。Claude指示：メール起動と注文確定を区別、カート保持、コピー・再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断確認・監査限界

- **一般利用者・生徒・講師／UI／アクセシビリティ**：`CLAUDE.md`の白地ゴールド文字2.80:1・入力枠1.32:1は既存の要改善事項。実画面の対象箇所・スマホ/PCタップ領域・キーボード操作・スクリーンリーダー・日英文字あふれ、フォーム・モーダル・エラー状態の統一は未実測。
- **管理画面・セキュリティ**：ふりがな保存例外（UX-007）、部分一致認証の試行回数制限、講師承認、削除導線・誤操作対策・操作数を継続監視。実際の権限・脆弱性試験は未実施。
- **仕様整合**：WEB-002（新Web制作プランの本番関数反映）、円/USD・日本限定振込、納期、通知メール、添付機能撤廃、Apple Calendar CalDAV同期は本番未確認。申込フォームには楽譜PDFアップロード実装が残り、全面撤廃の対象範囲は仕様の再照合が必要。
- **インフラ**：`CLAUDE.md`はさくらを現行本番配信先と記載。Cloudflare Pages/R2移行の実施証跡なし。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、ビルド/E2E、Supabase/Stripe/メール/Apple Calendar本番連携、Actionsログ。「新規の問題なし」はコード差分範囲の判定であり、正常動作の保証ではない。今回の再現手順は実施計画。main・本体コード・他ファイル・PRは変更しない。

---

# 最新監査サマリー（2026-12-05 16:19 JST）

**新規の問題なし（GitHub静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回15:15のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と最新mainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**。監査ブランチの前回全文とblob SHAを取得して下記に保持。mainの`CLAUDE.md`、注文フォーム、講師検索、Web相談フォーム、テンプレート共通コード、Supabaseデプロイworkflow、Appleカレンダー仕様、Web相談決定記録を再取得し、各blob SHAは前回と一致した。

## 重要度上位5件（根拠・再現計画・影響・Claude修正指示・改善文面）

1. **ORDER-NEW-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`に例外時finallyがない。再現計画：ステージングで通信断・Promise reject・連打を注入しbusy解除・入力保持を検証。影響：レッスン・録音等の申込再送不能。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、通信断・タイムアウト回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補用`scoped=filterTeachers(true)`は既存カテゴリ・楽器条件を保持し、候補選択後は条件が置換され得る。再現計画：弦カテゴリ指定→ピアノ候補→選択後結果件数と候補件数を比較。影響：0件誤表示による検索離脱。Claude指示：選択後条件をシミュレートして件数計算、カテゴリ・楽器・地域・性別の回帰テスト。文面：前「ピアノ 0件」（実際は存在し得る）→後「ピアノ ○件」（選択後実数）。
3. **OPS-001｜最優先・継続／本番適用未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動migration適用workflowはあるが本番migration履歴・Actions成功証跡は未照合。再現計画：本番migration一覧・deploy SHAを読み取り照合、ステージング管理操作。影響：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証拠で区別、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`の例外時に`setSubmitting(false)`が実行されない。再現計画：通信断・reject・タイムアウト。影響：Web制作相談の送信中固定。Claude指示：try/catch/finally、入力保持、二重送信防止、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認、送信キャンセル未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：mailto起動だけで`showDone`→`onDone`に進みカートを空にする。再現計画：注文→メール作成→送信キャンセル→カート確認。影響：未送信注文消失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断確認・継続監視

- **スマホ／PC・UI・アクセシビリティ**：`CLAUDE.md`の白地ゴールド文字2.80:1、入力枠1.32:1は仕様上の不適合。該当実画面、タップ領域、フォーカス、スクリーンリーダー、日英文字あふれ、共通ウィジェット・モーダルの実機検証は未実施。
- **管理・予約・セキュリティ**：ふりがな保存例外（UX-007）、講師承認、部分一致認証の総当たり対策、削除導線、操作数、エラー表示は上位外の継続監視。本番権限・セキュリティ試験なし。
- **料金・納期・通貨・通知・メール・添付**：Web制作プラン`plan`・`customItems`の本番関数反映（WEB-002）は`docs/decisions/0007-web-consult-20261204.md`にdeploy必須と明記。本番適用未確認。円/USD、国内銀行振込、納期、通知、添付撤廃は継続監視。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md`のCalDAV同期規定を確認。Secrets登録・本番同期未確認。
- **インフラ・広告**：`CLAUDE.md`では現行配信先はさくら。Cloudflare Pages/R2への移行・AdSense本番配信は未検証。
- **検証限界**：公開・プレビュー画面の実操作、スマホ/PC実機、ビルド・E2E、本番Supabase/Stripe/メール/Apple Calendar、Actionsログは未実施。「新規の問題なし」は正常動作の保証ではない。監査Markdown以外は変更しない。

---

# 最新監査サマリー（2026-12-05 15:15 JST）

**新規の問題なし（GitHub静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回14:23のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と今回のmainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**。監査ブランチの前回全文・SHAを取得し、以下に履歴と上位外の未解決課題も保持した。mainの`CLAUDE.md`、注文フォーム、講師検索、Web相談フォーム、テンプレート共通コード、Supabaseデプロイworkflow、Appleカレンダー仕様、Web相談決定記録を再取得。関連コードblob SHAは前回記録と一致。

## 重要度上位5件（対象・根拠・再現手順・影響・Claude修正指示・文面）

1. **ORDER-NEW-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`で例外時のfinallyがない。再現計画：ステージングで通信断・reject・連打を注入し送信中解除と入力保持を確認。影響：レッスン・録音等の申込再送不能。Claude指示：try/catch/finally、二重送信ガード、入力保持、role=alert、reject/タイムアウト回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／静的コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数計算の`scoped=filterTeachers(true)`は既存カテゴリ・楽器条件を保持するが、候補適用後に置換され得る。再現計画：弦楽器カテゴリ→「ピアノ」候補表示→選択後の結果件数と比較。影響：0件誤表示による離脱。Claude指示：候補選択後の条件をシミュレートして件数計算、楽器・地域・性別の回帰テスト。文面：前「ピアノ 0件」（実際は存在し得る）→後「ピアノ ○件」（選択後の実数）。
3. **OPS-001｜最優先・継続／本番適用未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動実行によるmigration適用手順は存在するが、本番migration履歴・Actions成功証跡は未照合。再現計画：本番適用履歴と実行SHAを読み取り照合、ステージングで管理操作を確認。影響：未適用なら管理機能の失敗。Claude指示：適用済／未適用／不明を証拠で区別し、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`の例外時に`setSubmitting(false)`が実行されない。再現計画：通信断・reject・タイムアウト注入。影響：Web制作相談が送信中固定。Claude指示：try/catch/finally、入力保持、重複防止、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／静的コード確認、実操作未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：mailto起動だけで`showDone`→`onDone`に進みカートを空にする。メール送信の確認はない。再現計画：注文→メール作成→送信キャンセル→カート確認。影響：未送信注文消失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断確認・保留

- **スマホ／PC・UI・アクセシビリティ**：`CLAUDE.md`のゴールド文字（白地2.80:1）・淡色入力枠（1.32:1）は不適合。実際の該当画面、タップ領域、キーボード・スクリーンリーダー、言語切替時の文字あふれは未実測。フォーム・ボタン・モーダル・エラー表示の共通化も実機未検証。
- **管理画面・予約・セキュリティ**：ふりがな保存例外（UX-007）、講師承認、部分一致認証の総当たり対策、削除導線、管理画面操作数、エラー表示不統一は上位外で継続監視。本番権限・セキュリティ試験なし。
- **料金・納期・通貨・通知・メール・添付**：Web制作プラン`plan`・`customItems`の本番関数反映（WEB-002）は`docs/decisions/0007-web-consult-20261204.md`にdeploy必須と明記。本番適用未検証。円/USD、国内銀行振込、納期、通知メール、添付撤廃は継続監視。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md`は希望・確定同期を規定。Secrets登録・CalDAV本番同期は未確認。
- **インフラ・広告**：`CLAUDE.md`は現行配信先をさくらと記載。Cloudflare Pages/R2移行は実施証跡なし。AdSense本番配信未検証。
- **検証限界**：公開・プレビュー画面の実操作、スマホ/PC実機、CI/ビルド/E2E、本番Supabase/Stripe/メール/Apple Calendar、Actionsログ、セキュリティ試験は未実施。再現手順は計画であり実施結果ではない。「新規の問題なし」は正常動作の保証ではない。監査用Markdown以外は変更しない。

---

# 最新監査サマリー（2026-12-05 14:23 JST）

**新規の問題なし（GitHub静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回13:14のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と現在のmainをGitHub compareで比較し、**identical／追加0コミット／変更0ファイル**を確認。監査ブランチの既存全文とblob SHAを取得し、以下に原文のまま全履歴・未解決課題を引き継ぐ。mainの`CLAUDE.md`、注文フォーム、講師検索、Web相談、テンプレート、Supabase deploy、Apple Calendar仕様、Web相談決定記録を再取得し、前回指摘のコードblobが一致することを確認した。

## 重要度上位5件（対象・根拠・再現計画・影響・Claude修正指示）

1. **ORDER-NEW-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-296`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`で例外時のfinallyがない。再現計画：ステージングで通信断・reject・連打を注入し送信中解除と入力保持を確認。影響：レッスン・録音等の申込再送不能。Claude指示：try/catch/finally、二重送信ガード、入力保持、role=alert、reject/タイムアウト回帰テスト。文面：前「送信中…」固定→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／静的コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:72-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数計算の`scoped=filterTeachers(true)`は既存カテゴリ・楽器条件を保持するが、候補適用後に置換される可能性。再現計画：弦楽器カテゴリ→「ピアノ」候補表示→選択後の結果件数と比較。影響：0件誤表示による離脱。Claude指示：候補選択後のフィルタをシミュレートして件数計算、楽器・地域・性別の回帰テスト。文面：前「ピアノ 0件」（実際は存在し得る）→後「ピアノ ○件」（選択後の実数）。
3. **OPS-001｜最優先・継続／本番適用未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-84`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動実行によるmigration適用手順は存在するが、本番migration履歴・Actions成功証跡は未照合。再現計画：本番適用履歴と実行SHAを読み取り照合、ステージングで管理操作を確認。影響：未適用なら管理機能の失敗。Claude指示：適用済／未適用／不明を証拠で区別し、承認なく本番適用しない。文面：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／静的コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-145`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`の例外時に`setSubmitting(false)`が実行されない。再現計画：通信断・reject・タイムアウト注入。影響：Web制作相談が送信中固定。Claude指示：try/catch/finally、入力保持、重複防止、エラー表示と回帰テスト。文面：前「送信中…」固定→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／静的コード確認、実操作未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：mailto起動だけで`showDone`→`onDone`に進みカートを空にする。メール送信の確認はない。再現計画：注文→メール作成→送信キャンセル→カート確認。影響：未送信注文消失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断確認と未解決事項

- **スマホ／PC・アクセシビリティ・ウィジェット**：CLAUDE.mdの確定デザイン規約を再確認。白地ゴールド文字2.80:1・淡色入力枠1.32:1は規約上不適合。該当実画面・タップ領域・キーボード・スクリーンリーダー・多言語の文字あふれは未実測。既存検索UIのARIA属性は実機で未検証。
- **管理画面・予約・セキュリティ**：ふりがな保存例外（UX-007）、講師承認、部分一致認証の総当たり対策、削除導線、操作数、エラー表示の不統一は継続監視。本番の権限・セキュリティ試験なし。
- **料金・納期・通貨・通知・メール・添付**：新Web制作プラン`plan`・`customItems`の本番関数反映（WEB-002）は`docs/decisions/0007-web-consult-20261204.md:24,28-30`にdeploy必須と明記。本番適用は未検証。円/USD、国内銀行振込、納期、通知メール、添付撤廃は前回の未解決事項として維持。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md:3-15`で希望・確定同期と最大8回再試行を規定。`supabase-deploy.yml:90-95`ではSecrets未登録時にSONARIA内のみ保存するnotice。実際のSecrets登録・CalDAV同期は未確認。
- **インフラ・広告**：`CLAUDE.md`の現行本番配信はさくら。Cloudflare Pages/R2への将来移行構想は実施証跡未確認。広告・AdSenseの本番配信も未検証。
- **検証限界**：公開・プレビュー画面の実操作、スマホ/PC実機、CI/ビルド/E2E、本番Supabase/Stripe/メール/Apple Calendar、Actionsログ、セキュリティ試験は未実施。再現手順は実施結果ではなく計画。「新規の問題なし」は正常動作の保証ではない。本体コード・main・PR・本番環境は変更しない。

---

# 最新監査サマリー（2026-12-05 13:14 JST）

**新規の問題なし（静的コード確認範囲）。新規0件／継続5件／解消0件。** 前回12:17のmain `3ceda6bbd33c7583609b3fc322034ae5a9477793` と最新mainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**を確認。監査ブランチの前回全文とblob SHAを取得して以下に全履歴を保持。mainの`CLAUDE.md`、注文・講師検索・Web相談・テンプレートの関連コード、Supabaseデプロイworkflow、Web相談決定記録、Apple Calendar仕様を再取得。再現手順は実施済みテストではなく検証計画。

## 重要度上位5件（根拠・再現計画・Claude向け修正指示）

1. **ORDER-NEW-001｜高・継続／コード確認、通信障害未再現。** 対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-293`（blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`にtry/catch/finallyなし。reject時に送信中固定のおそれ。再現計画：ステージングで通信断・Promise reject・連打を注入し、解除・入力保持・再試行を確認。影響：レッスン／録音等の申込離脱。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、通信断回帰テスト。文面：前「送信中…」のまま→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **TEACH-NEW-001｜高・継続／コード確認、実画面未再現。** 対象：`frontend/src/components/teachers/TeacherSearch.tsx:70-116`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`TeacherSuggestInput.tsx`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用`scoped=filterTeachers(true)`は既存カテゴリ・楽器を保持する一方、候補選択後は条件を置換し得る。再現計画：弦楽器カテゴリを指定→ピアノ候補を表示・選択→候補件数と結果件数を比較。影響：誤った0件表示による講師検索離脱。Claude指示：選択後条件をシミュレートして件数計算、楽器・カテゴリ・地域・性別の回帰テスト。文面：前「ピアノ 0件」（選択後は結果あり得る）→後「ピアノ ○件」（選択後結果と一致）。
3. **OPS-001｜最優先・継続／本番未検証。** 対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-85`（blob `369bea2bd51843dcb118fe12e1d9638121144d86`）。根拠：手動実行のmigration適用workflowは存在するが、本番履歴・Actions成功ログ未照合。再現計画：本番migration履歴とdeploy SHAを読み取り照合、ステージング管理操作を検証。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用済／未適用／不明を証跡で判定し、無承認適用禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認、通信障害未再現。** 対象：`frontend/src/components/forms/WebConsultForm.tsx:137-144`（blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`にtry/catch/finallyがなく、rejectで送信中固定のおそれ。再現計画：通信断・reject・タイムアウトを注入。影響：Web制作相談の離脱。Claude指示：finallyで解除、入力保持、重複防止、エラー表示と回帰テスト。文面：前「送信中…」のまま→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認、メール送信キャンセル未再現。** 対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb396d3c77219240036944b56efbdeafd39`）。根拠：`mailto:`起動だけで`showDone`→`onDone`に進み、カートを空にする。実送信は確認できない。再現計画：注文→メール作成画面→送信キャンセル→カートを確認。影響：未送信注文の消失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 横断監査・保留

- **UI／アクセシビリティ**：`CLAUDE.md`の承認済みデザイントークンとコントラスト規則を再確認。白地ゴールド文字2.80:1・入力枠1.32:1は規則上NG。実画面での該当箇所・スマホ/PC実測は未検証。講師検索の候補・折りたたみ・結果表示の実機挙動も未検証。
- **管理・仕様整合**：Web制作新プランの本番Edge Function適用（WEB-002）、ふりがな保存（UX-007）、講師承認、部分一致認証の試行制限、削除導線、料金・納期・円/USD、国内のみ銀行振込、通知・メール、添付撤廃の整合は上位外の未解決事項として継続。
- **Appleカレンダー**：`docs/lessons/APPLE_CALENDAR.md`にCalDAV再試行最大8回、管理画面での状態確認を記載。`supabase-deploy.yml`はSecrets未登録ならSONARIA内のみ保存するnotice。Secrets登録・本番同期は未検証。
- **インフラ・広告**：`CLAUDE.md`の現行配信先はさくら。Cloudflare Pages/R2への将来移行構想は本番実施未確認。AdSense実配信・ポリシー確認は未検証。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、スクリーンリーダー、CI/ビルド/E2E、本番Supabase/Stripe/メール/Apple Calendar、Actionsログ、セキュリティ試験。新規問題なしは正常動作の保証ではない。本体コード・main・PR・本番は変更しない。

---

# 最新監査サマリー（2026-12-05 12:17 JST）

**新規の問題候補1件／継続4件／解消0件（上位5件）。** 前回11:23のmain `e868511801abc0878a417e331ffb53890e9ceed0`から最新main `3ceda6bbd33c7583609b3fc322034ae5a9477793`へ**2コミット・41ファイル変更**（GitHub compare）。変更は講師検索・入力補完、下層ページ共通レイアウト、プロフィール統合、広告枠、Web相談・注文フォームなど。CLAUDE.md・広告仕様・関連コードを再取得。静的検査であり公開画面実操作・ビルド・E2E・本番連携は未検証。

## 重要度上位5件（Claudeへの実装・検証指示）

1. **ORDER-NEW-001｜高・新規／コードで確認、障害未再現**。対象：`frontend/src/components/orders/ServiceOrderForm.tsx:288-293`（main blob `190303629b364fbe4292ca5081399b1e669735ed`）。根拠：`handleSubmit`は`setSubmitting(true)`→`await submitOrder(payload())`→`setSubmitting(false)`でtry/catch/finallyなし。Promiseがrejectした場合、送信中が解除されず入力済みの申込を再送できないリスク。決済側`handlePay`にはfinallyがあるが通常送信にはない。**再現計画**：ステージングで`submitOrder`をreject/通信断にし、申込送信→送信中固定・入力保持・再試行を検証。**影響**：レッスン・運弓運指・録音などの申込離脱、再送不能。**Claude指示**：通常送信にもtry/catch/finally、二重送信ガード、入力保持、role=alert、ネットワーク失敗と連打の回帰テストを追加。決済済みと未決済を混同しない。**文面**：前「送信中…」のまま→後「通信エラーで申込を確認できませんでした。入力内容は保持しています。もう一度お試しください。」（未送信を送信済みと断定しない）。
2. **TEACH-NEW-001｜高・継続／静的コード確認、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:70-114`（blob `abff9d157e0dc212caa87f66f4cc4cde26f9fb13`）、`frontend/src/components/teachers/TeacherSuggestInput.tsx:41-44`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数用`scoped=filterTeachers(true)`が既存カテゴリ・楽器を残すが、候補選択はこれらを置換し得る。**再現計画**：弦カテゴリ→「ピアノ」入力→候補件数と選択後結果数を比較。**影響**：実際に存在する講師が「0件」と誤認され検索離脱。**Claude指示**：候補適用後の条件を先にシミュレートして件数計算、カテゴリ・楽器・地域・性別・複数条件のテスト。**文面**：前「ピアノ 0件」（結果あり得る）→後「ピアノ ○件」（選択後の実件数）。
3. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-85`。根拠：migrationは手動承認のデプロイ手順があるが、本番履歴と実行SHA未照合。**再現計画**：本番migration一覧・Actions成功ログを読み取り照合し、ステージング管理操作確認。**影響**：未適用時に管理機能が失敗。**Claude指示**：適用済／未適用／不明を証跡で分類し、承認なく適用しない。**文面**：前「保存失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
4. **WEB-001｜高・継続／コード確認、障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:137-144`（main blob `60f09de680c7f54f9c66c8ecf60d2a1183bd40a3`）。根拠：`await submitContact(payload())`にtry/catch/finallyなし、rejectで送信中固定リスク。**再現計画**：通信断・reject・タイムアウト注入。**影響**：Web制作相談が再送不能。**Claude指示**：finallyで解除、例外時の入力保持・再試行・重複送信防止・回帰テスト。**文面**：前「送信中…」のまま→後「通信エラーで相談の送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
5. **TPL-001｜高・継続／コード確認、実操作未再現**。対象：`templates/core/template.js:199-205,353-378,749`。根拠：mailto起動のみで`showDone`→`onDone`となりカート消去の可能性、送信確認はできない。**再現計画**：注文→メールアプリ起動→送信キャンセル→カート確認。**影響**：未送信注文消失。**Claude指示**：メール起動と受付確定を分離、カート保持、コピー・再試行・キャンセルテスト。**文面**：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。まだ注文は確定していません。送信するまでは注文内容を保持します。」

## 差分の横断監査と保留事項

- **スマホ／PC・一貫性**：新しい`SearchIconButton.tsx`は40pxの押下領域、aria-label、focus-visibleを実装。講師検索はモバイルのフィルタ折りたたみと`aria-expanded`、結果件数`aria-live`を備える。ページの見出し画像は`PageHero.tsx`と`ContentPage.tsx`でスマホ3:1／PC6:1に統一する方向。実機でタップ・読み上げ・文字切れ・コントラストは未測定。デザインガイドの白背景金文字・淡色枠のコントラスト不足は引き続き監視。
- **プロフィール・多言語・SEO**：`about/page.tsx`に管理人プロフィールを統合、旧`profile/page.tsx`はmeta refreshとリンク、`htaccess.mjs`も変更。静的コード上の導線は確認したが、さくら本番の301と検索エンジンへの反映は未検証。
- **広告・収益**：`docs/ads/ADSENSE_PLAN.md`はAdSense未接続と明記。講師検索は3人ごとに広告、9人表示で最大2枠の実装。広告は掲載順に影響させない設計。実際の広告配信・ポリシー適合は未確認。
- **管理・確定仕様**：新Webプランと本番Edge Functionの整合（WEB-002）、ふりがな保存例外（UX-007）、講師承認、部分一致認証の試行制限、削除操作、料金・納期・円/USD、国内のみ銀行振込、通知・メール・Apple CalDAV、添付廃止は上位外の未解決事項として**引き継ぎ**。本番適用の証跡なしに「解消」としない。
- **インフラ仕様差**：`CLAUDE.md`の現行確定本番配信先はさくら。Cloudflare Pages／R2への移行構想は未反映。移行済みとは判定しない。広告文書もさくらを前提とする。
- **未検証範囲**：公開・プレビュー画面の実操作、実機、CI/ビルド/E2E、Supabase/Stripe/Appleカレンダー本番、Actionsログ、外部送信・セキュリティ検証。再現手順は**実施済みではなく計画**。本体コード、main、PR、本番環境は変更しない。

---

# 最新監査サマリー（2026-12-05 11:23 JST）

**新規の問題なし（静的コード・GitHub差分の確認範囲）。新規0件／継続5件／解消0件。** 前回10:21のmain `e868511801abc0878a417e331ffb53890e9ceed0`と最新mainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**を確認。監査ブランチの既存全文とblob SHAを取得し、未解決課題・履歴を原文のまま以下に引き継ぐ。今回mainから`CLAUDE.md`、講師検索・候補計数、Web制作相談フォーム、テンプレート共通コード、Web相談決定記録、Supabase deploy workflow、Appleカレンダー仕様を再取得し、継続問題の根拠を確認。

## 重要度上位5件（根拠・再現計画・Claude向け修正指示）

1. **TEACH-NEW-001｜高・継続／静的コード確認済、実画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:70-114,144-146`、`frontend/src/lib/teacherSuggest.ts`。根拠：候補件数の母集団`scoped=filterTeachers(true)`は既存のカテゴリ・楽器条件を維持するが、候補選択後にカテゴリ・楽器条件が置換され得る。候補件数と結果件数が食い違うリスク。再現計画：弦カテゴリ選択→「ピアノ」入力→候補件数を記録→候補選択後の結果数と比較。影響：誤った0件表示による検索離脱。Claude指示：候補種類別に置換対象フィルタを除外して件数計算し、楽器・カテゴリ・地域・性別・複数条件の回帰テスト。文面：前「ピアノ 0」（結果が存在する条件）→後「ピアノ ○件」（選択後結果と一致）。
2. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-85`。根拠：workflowは手動承認のうえmigration適用する設計だが、本番適用履歴・Actions実行ログ未照合。再現計画：本番migration履歴と実行コミットSHAを読み取り突合、ステージングで管理操作。影響：未適用の場合に管理画面操作失敗。Claude指示：適用済／未適用／不明を証跡で判定し、承認なく本番適用しない。文面：前「保存失敗理由の表示なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **WEB-001｜高・継続／静的コード確認済、通信障害未再現**。対象：`frontend/src/components/forms/WebConsultForm.tsx:139-144`（blob `48690ea4`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)`で`finally`がない。呼び出しがrejectすると送信中状態が残る可能性。再現計画：reject・通信断・タイムアウトを模擬してbusy解除、入力保持、再試行を検証。影響：送信不能・相談離脱。Claude指示：try/catch/finally、二重送信防止、エラー表示、通信異常テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md:24,30`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml:143-151`。根拠：決定記録は新`plan`・`customItems`の本番反映にdeployが必要と明記。本番関数版は未取得。再現計画：deploy成功SHAと稼働関数版、ステージングの受付番号・通知を照合。影響：旧版なら新プラン相談を拒否する可能性。Claude指示：証跡で本番反映を確認、無承認デプロイ禁止。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を保持して時間をおいてお試しください。」
5. **TPL-001｜高・継続／静的コード確認済、実操作未再現**。対象：`templates/core/template.js:199-205,353-378,749`（blob `42bd1eb3`）。根拠：`mailto:`を起動しただけで`showDone`→`onDone`が実行されカートを空にする。メールの実送信は確認されない。再現計画：注文→メール作成画面→送信キャンセル→カート残存を確認。影響：未送信注文の消失。Claude指示：メール起動時は注文データを保持し、送信未確認表示・再試行・コピー導線と回帰テストを追加。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文はまだ受け付けられていません。送信するまでは注文内容を保持します。」

## 横断監査と限界

- **一般利用者・講師・スマホ/PC・アクセシビリティ**：講師検索の折りたたみ`aria-expanded`・`aria-controls`、候補入力、結果件数を静的確認。実機タッチ・キーボード・スクリーンリーダー・画面コントラスト実測は未検証。デザイン規約上、白地の金文字・淡い入力枠はコントラスト不足の注意がある。
- **生徒・管理画面・セキュリティ**：ふりがな保存、講師承認、状態変更の通信例外、予約の部分一致認証の総当たり対策、削除導線・操作数は過去の未解決課題として維持。今回本番での操作・セキュリティテストなし。
- **確定仕様**：講師掲載無料・料金非掲載、Web制作相談時は決済未確定、国内銀行振込、円/USD、納期、メール通知、Apple CalDAV、添付撤廃などを横断監視。Apple連携仕様は`docs/lessons/APPLE_CALENDAR.md`、workflowではSecrets未設定時に同期しない旨のnoticeあり。本番接続の有無は未検証。
- **公開画面・ビルド・E2E**：今回公開・プレビューの実操作、スマホ/PC実機、ビルド、CI、Supabase/Stripe/メール/Apple本番、Actions実行ログは未検証。再現手順は検証計画であり実施結果ではない。「新規の問題なし」は本番正常の保証ではない。
- **仕様の差異に関する注意**：`CLAUDE.md`は本番配信をさくらと記述しているが、最近のCloudflare Pages/R2移行方針との整合は別途決定記録の更新が必要（今回の上位5件外、移行完了は未確認）。本体・main・PR・本番は変更しない。

---

# 最新監査サマリー（2026-12-05 10:21 JST）

**新規の問題なし（静的コード・差分確認範囲）。新規0件／継続5件／解消0件。** 前回09:21のmain `e868511801abc0878a417e331ffb53890e9ceed0` と現在のmainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**を確認。監査用ブランチの既存全文を取得し、未解決課題と履歴を以下に引き継ぐ。mainの`CLAUDE.md`、講師検索・候補計数、Web制作相談フォーム、Web相談の決定記録、Supabase deploy workflow、テンプレート共通エンジンを再取得。対象コードのblob SHAは前回記録と一致した。

## 重要度上位5件（Claude向け対応・検証指示）

1. **TEACH-NEW-001｜高・継続／コード確認済、画面未再現**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`、`frontend/src/lib/teacherSuggest.ts`。根拠：`scoped=filterTeachers(true)`が既存`category`・`inst`を含む一方、候補選択後は楽器に応じてカテゴリ条件を置換する。候補件数と選択後の結果数が異なり得る。再現計画：弦カテゴリを選択→「ピアノ」入力→候補の件数と選択後の件数を比較。影響：誤った0件による検索離脱。Claude指示：候補適用時に置換されるフィルタを計数前に解除した母集団を使い、カテゴリ・楽器・地域・性別・AND条件の回帰テストを追加。文面：前「ピアノ 0」（実際は結果あり）→後「ピアノ ○件」（選択後の件数と一致）。
2. **OPS-001｜最優先・継続／本番適用未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowは手動承認でmigrationsを適用する設計だが、本番適用履歴・実行ログを確認できていない。再現計画：本番migration履歴・Actions実行SHA照合、ステージングで管理操作。影響：未適用なら管理画面操作が失敗する可能性。Claude指示：適用済／未適用／不明を証跡で分類、無断適用禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **WEB-001｜高・継続／コード確認済、実操作未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx`（blob `48690ea4`）。根拠：送信処理の`setSubmitting(true)`→`await submitContact(...)`→`setSubmitting(false)`に`finally`がなく、reject時に送信中固定となり得る。再現計画：通信断・reject・タイムアウトを注入して送信状態と入力保持を検証。影響：再送不能・申込離脱。Claude指示：try/catch/finally、重複送信防止、入力保持、エラー表示、通信異常テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **WEB-002｜高・継続／本番関数未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は新`plan`・`customItems`の本番反映にdeployが必要と明記。実稼働の関数SHA未取得。再現計画：deploy実行SHA・本番関数・ステージング受付番号と通知を突合。影響：旧関数なら新プラン相談が拒否される可能性。Claude指示：適用状態を証跡で判定し、無承認デプロイ禁止。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
5. **TPL-001｜高・継続／既存コード根拠あり、実操作未検証**。対象：`templates/core/template.js:364-378,749`。根拠：メールアプリの起動と`onDone`でのカート消去の分離が不足。mailto起動は実際の送信を保証しない。再現計画：注文→メール作成画面→送信キャンセル→カート残存確認。影響：未送信注文が消失する可能性。Claude指示：送信未確認ならカートを保持し、キャンセル・再試行・コピーのテストを追加。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」

## 横断点検・制約

- **スマホ／PC導線・アクセシビリティ**：講師検索のフィルタ折りたたみ`aria-expanded`／`aria-controls`、候補計数、検索結果へのスクロールを静的確認。実機タッチ、キーボード、スクリーンリーダー、読み上げ通知は未検証。デザイン規約の金色文字と入力枠のコントラスト注意事項も継続監視。
- **管理画面・予約・セキュリティ**：ふりがな保存例外、講師承認、予約の部分一致認証と総当たり対策、誤操作・削除導線は上位外の未解決事項として引き継ぐ。現行本番の再現確認なし。
- **確定仕様整合**：講師掲載は無料、相談は決済確定前、Web制作相談プラン9,800円／19,800円／見積もり、Apple CalDAV、銀行振込は国内のみ。多言語・通貨・納期・通知メール・添付撤廃と本番実装の完全一致は未検証。
- **公開／プレビュー／テスト**：公開画面の実操作、スマホ・PC実機、CI・ビルド・E2E、Supabase/Stripe/メール/Appleカレンダー本番、Actionsログは今回未検証。記載した再現手順は実施結果ではなく検証計画。「新規の問題なし」は正常稼働保証ではない。
- **変更制限**：mainは読み取りのみ。監査ブランチの本ファイルだけ更新し、アプリコード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 09:21 JST）

**新規の問題なし（今回の静的再確認範囲）。新規0件／継続5件／解消0件。** 前回08:24の監査対象に対して、GitHubのmain最新SHAは `e868511801abc0878a417e331ffb53890e9ceed0`。前回記録が比較した基点 `6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572` からは2コミット・28ファイル差分で、前回08:24の報告と同一の変更集合。前回レポートに監査時点の最終main SHAが明記されていないため「前回から追加0件」とは厳密には断定しない。今回 `CLAUDE.md`、講師検索、入力補完、Web制作相談フォーム、確定決定記録をmainから再取得し、前回の上位問題が引き続き存在することを確認した。前回までの全未解決課題・監査履歴は以下に原文保持する。

## 重要度上位5件（Claude修正・検証指示）

1. **TEACH-NEW-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/teachers/TeacherSearch.tsx`、`frontend/src/lib/teacherSuggest.ts`、`frontend/src/components/teachers/TeacherSuggestInput.tsx`。根拠：`scoped=filterTeachers(true)`は現行カテゴリと楽器を適用する一方、候補選択時`add("inst")`は`category:"all"`へ置換する。候補件数と選択後結果件数が不一致になり得る。再現計画：弦カテゴリ→「ピアノ」入力→候補件数と選択後の件数比較。影響：0件と誤認し検索離脱。Claude指示：置換する条件を候補計数の母集団から除外し、カテゴリ・楽器・地域・性別の置換、複数AND条件のテストを追加。文面：前「ピアノ 0」（実際には該当者あり）→後「ピアノ ○件」（選択後の件数と一致）。
2. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用証跡は取得できず。GitHub Actions実行ログ取得も今回の接続手段では未完了。再現計画：本番migration履歴・workflow実行SHAを読み取り照合、ステージング管理操作を確認。影響：未適用なら管理画面の更新失敗。Claude指示：適用済／未適用／不明を証跡で分類、無承認適用禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx`（blob `48690ea4`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)`のままで`finally`がない。再現計画：送信関数reject・通信断・タイムアウトを模擬。影響：送信中状態の固定、再試行不能。Claude指示：try/catch/finally、入力保持、失敗通知、二重送信防止、回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録に新規`plan`・`customItems`の本番反映にはSupabase deployが必要と明記。実稼働関数版未照合。再現計画：本番デプロイSHA、関数検証、ステージング受付番号と通知を突合。影響：旧関数なら相談受付拒否。Claude指示：本番適用を証跡確認し、無断デプロイしない。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
5. **TPL-001｜高・継続／前回コード確認済、今回実機未検証**。対象：`templates/core/template.js:364-378,749`。根拠：前回のmailto起動とカート消去の分離不足の指摘を継続。今回のmain比較でも当該ファイル変更なし。再現計画：注文→メールアプリ起動→送信キャンセル→カート確認。影響：未送信注文の消失リスク。Claude指示：メールアプリ起動を受付完了とみなさずカート保持、キャンセル・再試行・コピーのテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」

## 横断監査・今回の制約

- **一般利用者／講師**：講師検索の`role=combobox`、`aria-expanded`、`aria-controls`、`aria-activedescendant`、矢印/Enter/Escape/Backspace、IME変換中Enter判定をコード確認。講師結果件数の`aria-live="polite"`も確認。スマホ表示・キーボード実操作・スクリーンリーダーでの実際の通知は未検証。
- **生徒／管理者**：生徒ふりがな保存の例外処理、講師承認、予約部分一致認証の本人誤認・総当たり対策、管理操作の誤操作防止を上位外の継続課題として保持。今回、解消を証明する新たなテスト結果なし。
- **仕様整合**：Web相談プラン9,800円／19,800円／見積もり、カスタマイズ項目、相談時に決済を確定しないこと、講師無料掲載を決定記録・コードと照合。料金・納期・通貨・多言語・通知メール・Appleカレンダー・添付撤廃について本番連携の整合は未検証。
- **公開画面／セキュリティ／テスト**：公開・プレビューのスマホ/PC実操作、ビルド、E2E、本番Supabase/Stripe/メール/Appleカレンダー、Actionsログは今回未検証。再現手順は検証計画であり実施済みではない。新規の問題なしは品質保証を意味しない。
- **変更範囲**：mainは監査対象のみ。監査ブランチの本Markdownだけ更新し、本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 08:24 JST）

**前回07:15からmainは2コミット進行、28ファイル変更。新規1件（静的コードで確認した表示件数の不整合リスク）、継続4件、解消0件。** 比較基点は前回main `6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572`、比較先はGitHubの最新`main`。今回の変更はWeb制作相談プラン（9,800円／19,800円／見積もり）、カスタマイズ項目、講師・楽譜の候補検索、URLクエリ、多言語辞書、検証テスト。mainの`CLAUDE.md`、`docs/decisions/0007-web-consult-20261204.md`と変更コードを取得し照合。比較結果はGitHub compareのファイル統計。以下の「再現」は検証計画であり実機実施済みではない。

## 重要度上位5件

1. **TEACH-NEW-001｜高・新規／コード確認済、実機未検証**。対象：`frontend/src/components/teachers/TeacherSearch.tsx:70-112`、`frontend/src/lib/teacherSuggest.ts`、`frontend/src/components/teachers/TeacherSuggestInput.tsx`。根拠：候補件数の元となる`scoped = filterTeachers(true)`は既存の楽器・カテゴリ条件も適用済みだが、候補選択`add("inst")`は`category:"all"`に置換する。たとえばカテゴリ「弦」を選択後「ピアノ」を入力すると、ピアノ候補の件数は弦カテゴリに絞った集合から数えるため0と表示され得る一方、選択後はカテゴリが解除され実際にはピアノ講師が表示され得る。再現計画：弦楽器講師とピアノ講師を用意→「弦」を選択→「ピアノ」を入力→候補件数と選択後の結果件数を比較。影響：誤った0件表示による離脱・検索不信。Claude指示：候補の種類ごとに置換される条件を除外した母集団で件数を計算し、既存条件とのAND/置換の意味を統一。カテゴリ→個別楽器、個別楽器→カテゴリ等の回帰テストを追加。文面：前「ピアノ 0」（条件置換後に該当者がいる場合）→後「ピアノ 〇件」（実際の選択後結果数と一致）。件数の誤表示は条件付きの静的推論であり実画面未検証。
2. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴・Actions実行ログを未照合。再現計画：本番migration一覧・ログとSQLを読み取り突合、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類し、承認なしに適用しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
3. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:135-145`（今回blob `48690ea4`）。根拠：新しいプラン・カスタマイズ項目が増えたが、`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)`は依然try/finallyなし。再現計画：reject・通信断・タイムアウト時にbusy解除、入力保持、再試行を検証。影響：送信中固定の可能性。Claude指示：try/catch/finally、二重送信防止、エラー通知、通信例外テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
4. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：今回`plan`・`customItems`が追加され、決定記録もSupabase deployが必要と明記。本番受付関数の適用済みバージョンは未確認。再現計画：本番デプロイSHAと関数版・ステージング受付番号・通知を照合。影響：旧関数では新項目が拒否される可能性。Claude指示：本番適用状況を証跡付きで確認、無断デプロイ禁止。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
5. **TPL-001｜高・継続／コード確認済、実機未検証**。対象：`templates/core/template.js:364-378,749`。根拠：前回監査のmailto起動とonDoneによるカート消去の分離不足。今回compareでこのファイルに変更なし。再現計画：注文→メールアプリ起動→送信キャンセル→カート確認。影響：未送信注文消失の可能性。Claude指示：メール起動を受付完了とみなさず、未確認時はカート保持、キャンセル・コピー・再試行テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」

## 追加確認・未解決事項・制約

- **今回の改善確認**：講師候補入力は`role=combobox`、`aria-expanded`、`aria-controls`、`aria-activedescendant`、矢印/Enter/Escape/Backspace対応をコードで確認。講師の料金・年齢絞り込みを追加していないことは確定仕様と整合。楽譜検索の入力補完とURL状態保持も変更あり。スマホ実機・読み上げ・タッチ・日本語IME操作は未検証。
- **価格・文面**：Web制作相談のプラン表示と決定記録に9,800円／19,800円／個別見積もりが記載されている。英語ページの円建て予算、予定価格の対外表示、追加費用案内は継続点検。販売確定・決済は相談時点で行わない。
- **上位外の継続事項**：UX-007（生徒ふりがな保存の例外処理・連打防止）、OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約部分一致認証の本人誤認・総当たり対策、添付撤廃と仕様差、通貨・料金・納期・通知・Appleカレンダー連携・セキュリティ・テスト不足。前回までの全文を以下に保持。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、CI・ビルド・E2E、本番Supabase/Stripe/メール/Appleカレンダー、Actions実行ログ。実機未確認の事項を確定不具合と断定しない。今回の監査は静的コードと仕様・GitHub差分を中心に実施。
- **変更範囲**：監査対象は最新main、書込先は監査ブランチのこのMarkdownのみ。本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 07:15 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** GitHub compareで前回06:23のmain `6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572` と現在のmainを比較し、**identical・追加0コミット・変更0ファイル**を確認。監査用ブランチの前回全文（blob `70edeefbcfd1090b2a4c983f4781c0f6efb57ecd`）を取得し、全未解決事項と過去監査を以下に保持した。mainの`CLAUDE.md`、`docs/workflow.md`、Web相談フォーム、テンプレート共通エンジン、生徒管理、楽譜検索、Appleカレンダー仕様、Supabaseデプロイworkflowを再取得。関連コードのblob SHAは前回記録と一致。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`（blob `2c1db1d1`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にtry/finallyがなく、reject時にbusy解除されない。再現計画：submitContactをreject・タイムアウトさせ、再送・入力保持を検証。影響：送信中固定、再送不能。Claude指示：try/catch/finally、例外案内、入力保持、連打防止、reject/timeoutテスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：workflowは`workflow_dispatch`の手動deploy、本番関数の実稼働版は未照合。再現計画：Actions実行SHA・本番関数版・ステージング受付番号と通知を照合。影響：旧関数なら受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、無断デプロイ禁止。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象：`templates/core/template.js:364-378,749`（blob `42bd1eb3`）。根拠：showDone→onDone経由でカート消去、mailto起動はメール送信完了を保証しない。再現計画：注文→メールアプリを開く→送信キャンセル→カートを確認。影響：未送信注文の消失リスク。Claude指示：メール起動と受付確定を分離し、送信未確認ならカート保持、キャンセル・コピー・再試行テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-80`。根拠：migrationの本番適用履歴・Actionsログ未照合。再現計画：本番migration一覧とActionsログを読み取り比較、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、承認なしで適用しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`（blob `5a180bba`）。根拠：ふりがな保存に局所catch・保存中disabledがなく、前回からコード不変。再現計画：通信断・高遅延下で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

## 今回の追加確認と制限

- `CLAUDE.md`の確定デザイントークン、フォーム状態、講師無料掲載、静的サイト、アクセシビリティ、言語切替、Supabase・Stripe・CalDAV制約を再確認。コード差分なしのため、新規の仕様矛盾は確認できず。
- `frontend/src/components/scores/ScoreSearch.tsx`（blob `2a968db5`）の結果件数`aria-live="polite"`は既存実装。前回の訂正を維持。実際のスクリーンリーダー読み上げ・フォーカス・スマホ実機は未検証。
- **上位外の未解決課題を継続引継ぎ**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約部分一致認証の本人誤認/総当たり対策、添付撤廃と仕様差、英語Web相談の円建て予算。ボタン・モーダル・エラー表示の一貫性、料金・納期・通知・メール・予約・Appleカレンダー・セキュリティ・テスト不足は継続監視。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、スクリーンリーダー、Supabase/Stripe/メール/Appleカレンダー本番、CI・ビルド・E2E、Actions実行ログ。再現手順は実施済みではなく検証計画。「新規の問題なし」は正常稼働の保証ではない。

監査対象はmain。監査Markdown以外の本体コード・main・本番環境・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 06:23 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** GitHub compareで前回05:16のmain `6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572` と最新mainを比較し、**identical・追加0コミット・変更0ファイル**を確認。監査用ブランチの前回全文（blob `53784d91625aa7fdb80b33a0b32737b99f62e041`）を読み、未解決課題・監査履歴を下に保持。今回mainの `CLAUDE.md`、`docs/workflow.md`、Web相談フォーム、テンプレート共通コード、生徒管理、楽譜検索、Appleカレンダー仕様、Supabaseデプロイworkflowを再取得。主要コードblobは前回記録と一致。

## 重要度上位5件（すべて継続）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:128-130`（blob `2c1db1d1`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyなし。再現計画：submitContactのreject/タイムアウトをモックしbusy解除・再試行・入力保持を確認。影響：例外時に送信中固定。Claude指示：try/catch/finally、二重送信防止、role=alert、失敗時入力保持、reject/timeout/連打テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：workflowは`workflow_dispatch`による手動デプロイ（今回コード確認）、本番稼働版・実行ログは未取得。再現計画：Actions実行SHA・関数バージョン・ステージング受付番号/通知を照合。影響：旧関数なら受付失敗のおそれ。Claude指示：適用済／未適用／不明を証跡で判定、無断デプロイ禁止。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:364-378,749`（blob `42bd1eb3`）。根拠：showDone内でonDoneを呼び、注文用onDoneでcartを空にする。mailto起動だけではメール送信完了を保証できない。再現計画：注文→メール作成画面をキャンセル→カート内容確認。影響：未送信注文の消失リスク。Claude指示：メールアプリ起動と受付確定を分離し、送信未確認時カート保持、コピー・再試行・キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:77-80`（blob `369bea2b`）。根拠：migration一覧・適用手順はあるが本番履歴未照合。再現計画：本番migration一覧とActionsログを読み取り比較、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を分類し、承認なしで適用しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`（blob `5a180bba`）。根拠：前回確認のふりがな保存に局所catch・保存中disabledなし、今回blob不変。再現計画：通信断・高遅延下で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

## 追加監査・訂正

- `frontend/src/components/scores/ScoreSearch.tsx:319`に検索結果件数の**`aria-live="polite"`が実装済み**と確認（blob `2a968db5`）。前回の「読み上げ通知を追加検討」は未実装とみなさない。実際に読み上げられるかはスクリーンリーダー未検証。折りたたみの`aria-expanded`とreduced-motion分岐もコード確認済み。
- `CLAUDE.md`の確定仕様（UI状態・デザイン・多言語・権限・決済・講師無料・静的サイト）を再確認。前回以降main差分がないため新規の仕様矛盾は確認できず。上位外のOPS-002、UX-006、UX-008、UX-001、予約部分一致認証の本人誤認/総当たり、添付機能撤廃と仕様差、英語相談の円建て予算は未解決のまま引き継ぐ。
- **未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、キーボード・スクリーンリーダー、Supabase/Stripe/メール/Appleカレンダー本番、CI・ビルド・E2E、Actionsログ。再現手順は実施済みでなく検証計画。「新規の問題なし」は正常稼働の保証ではない。

本体コード・main・本番・PRは変更せず、監査Markdownのみ更新。

---

# 最新監査サマリー（2026-12-05 05:16 JST）

**新規の問題なし（確認できた静的コード範囲）。新規0／継続5／解消0。** mainの最新確認SHAは `6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572`（GitHubコミット検索）。前回04:17の監査はSEO変更2コミットを確認済み。前回の厳密なhead SHAが監査記録にないため、比較基点は `392003551ba1d8a4bf38cd236364b25fb777c83c`（旧main `a8ad93cb` から2コミット進んだ地点）を**推定**して比較し、mainはそこから6コミット進行・多数ファイル変更。対象は画像アセット大量追加、楽譜検索UIのモバイル折りたたみと結果位置改善、各言語辞書、テンプレート画像更新、トップの画像導線。正確な前回差分の断定は避ける。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象 `frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：前回監査の `setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyなし。今回も既存コードを取得。再現計画：送信関数をrejectするモックと通信タイムアウトで確認、入力保持と再送を観察。影響：送信中固定・再送不能の可能性。Claude指示：try/catch/finally、送信中の重複防止、role=alert、タイムアウト・連打テスト。文面：改善前「送信中のまま」→改善後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象 `docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：前回監査で本番デプロイ要件を確認、今回は本番関数版・Actionsログ未取得。再現計画：実行SHA、関数バージョン、ステージング受付番号と通知を照合。影響：旧版なら受付失敗の可能性。Claude指示：適用済／未適用／不明を証拠付きで判定し、無断デプロイ禁止。文面：改善前「送信できませんでした」→改善後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象 `templates/core/template.js`。根拠：既存監査でmailto起動後の完了処理・カート消去を確認。今回の差分は画像とテンプレート内容中心で、core自体の変更なし。再現計画：正式版注文→メールアプリ起動→送信キャンセル→カート保持確認。影響：未送信注文が消えるおそれ。Claude指示：メール起動と注文受付確定を分離、カート保持、コピー・再試行、キャンセルテスト。文面：改善前「メールアプリで送信してください」→改善後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象 `supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration一覧・適用ログ未取得。再現計画：本番適用履歴とworkflowログを読み取り照合、ステージングで管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用済／未適用／不明を分類、承認なしで適用しない。文面：改善前「失敗理由の案内なし」→改善後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象 `frontend/src/admin/lessons/StudentDetailView.tsx:86-98`、blob `5a180bba`。根拠：ふりがな保存で直接await、局所catch・保存中disabledなし。再現計画：通信断・高遅延で保存連打。影響：失敗案内不足、重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時だけreload、回帰テスト。文面：改善前「失敗時の明確な案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

## 今回の変更に対する追加監査（未確定・要検証）

- `frontend/src/components/scores/ScoreSearch.tsx`：スマホの絞り込みを折りたたみ、検索後に結果へスクロール。aria-expanded／aria-controls と reduced-motion の考慮をコードで確認。**実機でのフォーカス移動・スクリーンリーダー通知・URL戻る操作は未検証**。検索結果数変更時に `role=status` または `aria-live` で通知できるか検討。
- `frontend/src/data/images.ts`：ホーム・楽譜・演奏・Web・講師カード画像の差し替えを確認。新規ソースに `assets/photos/generated/marble-desk-violin-original.jpg` という名称が存在する一方、配布テンプレート側は `marble-desk-flowers.jpg`。**画像の実内容を未視認**のため弦楽器描写の規則違反と断定しない。Claudeはソースを目視し、生成画像の弦楽器・弓の禁止方針と、altと実画像の一致を確認すること。
- `frontend/tests/seo.test.mjs`：前回からのTypeScript import互換性、公開静的HTMLの所有確認メタタグをビルドとCIで検証。未実行。

**上位外の未解決課題を継続引継ぎ**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約部分一致認証と本人誤認・総当たり対策、添付撤廃希望と管理仕様の差、英語Web相談の円建て予算。CLAUDE.mdの確定仕様と照合。スマホ/PC導線、アクセシビリティ、共通UI、管理操作数、料金・納期・通貨・多言語・通知・メール・Apple CalDAV・セキュリティ・テストは引き続き監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、Supabase・Stripe・メール・Appleカレンダーの本番稼働、ビルド・E2E・Actionsログ。再現手順は実施済みではなく検証計画。新規の問題なしは正常稼働の保証ではない。監査ファイル以外の本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 04:17 JST）

**新規の問題なし（確認済みのコード範囲）。新規0／継続5／解消0。** 前回03:15のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainをGitHub compareで照合し、**2コミット進行・23ファイル変更**を確認。今回は前回と異なり変更あり。変更はSearch Console/Bingの所有確認メタタグ、SEO/AEO方針、JSON-LD、監修メモ、複数言語辞書、SEOテストが中心。最新mainの `CLAUDE.md`、`docs/seo/SEARCH_CONSOLE.md`、`frontend/src/lib/seo.ts`、`frontend/src/lib/structuredData.ts`、`frontend/src/app/[locale]/layout.tsx`、`frontend/src/app/(root)/layout.tsx`、`frontend/src/app/[locale]/scores/[workId]/page.tsx`、`frontend/src/app/[locale]/lessons/page.tsx`、`frontend/src/data/scores/curatorNotes.ts`、`frontend/tests/seo.test.mjs`を取得して静的点検。既存のWeb相談・テンプレート・生徒管理コードも再取得しblob SHA不変を確認。

**新規変更の検証結果：** 所有確認コードは形式検証付きで未設定なら出力しない（コード確認済）。JSON-LDはページに表示する情報をもとに組み立てる設計。監修メモは該当言語のみ表示。新しいSEOテストは所有確認・監修メモ・構造化データ挿入を対象とする。ただし実行結果未取得。**追加の検証候補（未確定）**：`frontend/tests/seo.test.mjs`のTypeScript直接importが実際のNode/テスト実行環境で動くか、Search Console確認タグが静的ビルド成果物のルートと言語ページ双方に出るか、全言語のJSON-LDがGoogleリッチリザルト検証で警告を出さないかをCIで確認。現段階では不具合と断定しない。

## 重要度上位5件（すべて継続）

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`（blob `2c1db1d1`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)`にtry/finallyなし。再現計画：submitContactをreject/timeoutさせ、送信状態・入力保持・再試行を確認。影響：送信中固定・再送不能のおそれ。Claude指示：try/catch/finally、連打防止、入力保持、role=alert、reject/timeout回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：本番受付関数のデプロイ要件と手動workflowが存在するが、稼働版は未照合。再現計画：Actions実行SHA・ログ・本番関数版とステージングの受付番号・案件・通知を照合。影響：旧版なら相談受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類。本番変更は承認後のみ。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象：`templates/core/template.js`（blob `42bd1eb3`）の`showDone`・`onDone`・カート処理。根拠：mailto起動は送信完了を保証せず、完了処理でカート内容が消去される可能性。再現計画：注文→メール作成をキャンセル→カート保持確認。影響：未送信注文の喪失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴未照合。再現計画：本番migration一覧とActionsログを読み取り照合し、ステージングで管理操作確認。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、更新は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`（blob `5a180bba`）。根拠：ふりがな保存時の直接awaitに局所catchと保存中disabledがない。再現計画：通信断・高遅延下で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題も引継ぎ**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約部分一致認証の本人誤認・総当たり対策、添付撤廃希望と管理仕様の差、英語Web相談の円建て予算。スマホ/PC導線・アクセシビリティ・ウィジェット統一・管理操作数・料金・納期・通貨・多言語・通知・メール・予約・Apple CalDAV・セキュリティ・テストを継続監視。

**未検証**：公開/プレビュー実操作、スマホ/PC実機、アクセシビリティ実測、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行ログ、ビルド・E2E。再現手順は検証計画であり実施済みではない。監査Markdown以外の本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-05 03:15 JST）

**新規の問題なし（確認した静的コード・仕様の範囲）。新規0／継続5／解消0。** 02:15時点のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と現在のmainをGitHub compareで比較し、**identical／追加0コミット／変更0ファイル**を確認。監査ブランチの前回全文（blob `5eddeb3612a6ce5e1d9b29b74dddc7edb71c1165`）を取得し、未解決課題と過去履歴を以下に保持。今回mainの `CLAUDE.md`、`WebConsultForm.tsx`、`template.js`、`StudentDetailView.tsx`、決定記録0007、Supabase deploy workflow、Apple Calendar仕様を再取得し、コードblob SHAが前回記録と一致。再現手順は**検証計画であり実施済みではない**。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`（blob `2c1db1d1`）。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にtry/finallyなし。再現計画：`submitContact`をreject/timeoutさせ、送信中表示・再試行・入力保持を確認。影響：送信中固定、再送不能のおそれ。Claude指示：try/catch/finally、重複送信ガード、入力保持、role=alert、reject/timeout/連打テストを追加。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録に本番受付関数のdeployが必要と明記、workflowは手動実行。本番稼働版は未照合。再現計画：Actions実行SHA・ジョブログ・本番関数版とステージング受付番号・案件・通知を突合。影響：旧版なら相談受付が失敗する可能性。Claude指示：適用済／未適用／不明を証跡で分類、本番変更は別途承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js`の`showDone`・`onDone`・カート処理（blob `42bd1eb3`）。根拠：mailto起動は送信完了を保証せず、完了処理でカート消去の可能性。再現計画：正式版で注文→メール作成をキャンセル→カート内容が残るか確認。影響：未送信注文喪失のおそれ。Claude指示：mailto起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：migration適用手順は存在するが本番適用履歴未照合。再現計画：本番migration一覧とActionsログを読み取り照合し、ステージング管理操作確認。影響：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡で分類し本番更新は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`（blob `5a180bba`）。根拠：ふりがな保存時の直接awaitに局所catchと保存中disabledがない。再現計画：通信断・高遅延下で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題も継続**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約部分一致認証の本人誤認・総当たり対策、添付撤廃希望と管理仕様の差、英語Web相談の円建て予算。一般・生徒・講師のスマホ/PC導線、視認性、アクセシビリティ、UI部品統一、管理操作数、料金・納期・JPY/USD・多言語・通知・メール・予約・Apple CalDAV・セキュリティ・テストは継続監視。AppleカレンダーはDB正本・希望→確定同期・最大8回再試行を仕様で確認したが本番動作未検証。

**未検証**：公開/プレビューの実操作、スマホ/PC実機、アクセシビリティ実測、本番Supabase・Stripe・メール・Appleカレンダー、Actionsジョブログ、ビルド・E2E。静的確認の「新規の問題なし」は本番正常稼働を保証しない。監査対象main、変更先は監査Markdownのみ。本体コード・main・本番・PRは変更しない。

---

# 最新監査サマリー（2026-12-05 02:15 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回01:23のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と今回のmainはGitHub compareで identical（追加0コミット、変更0ファイル）。監査用ファイルのblob `6c95a9ce5607d1318d134c1aacfde0693115956b` を取得し、未解決課題・過去の監査履歴を以下に全文保持した。mainの `CLAUDE.md`、Web相談フォーム、テンプレート共通エンジン、生徒管理、Web相談決定記録、Supabase手動デプロイworkflow、Appleカレンダー仕様を再読。変更SHAは前回の記録と一致。以下の再現手順は**未実施の検証計画**であり、本番障害の確定ではない。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にtry/finallyがない。再現計画：通信例外・timeoutを注入し送信、入力保持・再試行・二重送信を確認。影響：送信中固定・再送不能のおそれ。Claude指示：try/catch/finally、処理中disabled、入力保持、role=alert、reject/timeout/連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：相談フォームは既存contact受付の拡張に依存、workflowは手動デプロイだが稼働関数版は未照合。再現計画：Actions実行SHA・ログと稼働関数版を照合し、ステージングで受付番号・案件・通知を確認。影響：旧版なら受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で区別、本番変更は承認待ち。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js` の`showDone`・`onDone`・カート処理。根拠：mailto起動は送信完了を保証せず、完了処理でカート内容が消える可能性。再現計画：正式版で注文→メール作成をキャンセル→カート保持を確認。影響：未送信注文の喪失。Claude指示：メール起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration適用履歴を取得できていない。再現計画：本番migration一覧・Actionsログを読み取り照合、ステージングで管理操作確認。影響：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証跡で分類、本番更新は別途承認。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`。根拠：ふりがな保存の直接awaitに局所catch・保存中disabledがないことを再確認。再現計画：通信断・高遅延で保存連打。影響：重複要求・保存失敗の案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、失敗テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決も継続**：OPS-002（受付DB・関数整合）、UX-006（講師承認・公開切替例外）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約の部分一致認証と本人誤認・総当たり防止、添付撤廃希望と仕様の相違、英語Web相談の円建て予算、料金・納期・通貨・多言語・通知・メール・予約・Apple CalDAV。Appleカレンダー仕様はDB正本、希望→確定同期と失敗時再試行を規定するが稼働状況未検証。

**未検証**：公開・プレビューの実操作、スマホ/PC実機、アクセシビリティ実測、本番Supabase・Stripe・メール・Appleカレンダー、Actionsログ、ビルド・E2E。静的確認で「新規の問題なし」は正常稼働を保証しない。本体コード・main・本番環境・PRのマージは変更しない。

---

# 最新監査サマリー（2026-12-05 01:23 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回00:15のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainは GitHub compareで **identical（追加0コミット・変更0ファイル）**。監査ブランチの前回全文（blob `cc50799821902ed886e501b157b954f8a44c4f81`）を取得し、未解決課題と履歴を下に保持。mainの `CLAUDE.md`、Web制作相談フォーム、テンプレート共通エンジン、生徒管理コード、Web制作決定記録0007、管理画面UX計画、Appleカレンダー仕様、Supabase deploy workflowを再取得。いずれも前回記録のblob SHAと一致。docsを仕様の正本とするルールを確認した。再現手順は**未実施の検証計画**。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyなし。rejectで送信中固定の可能性。再現：submitContactをreject/timeoutさせ、再試行・入力保持・連打を確認。影響：送信再試行不能。Claude指示：try/catch/finally、連打防止、入力保持、role=alert、通信例外テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は受付関数の本番deployを要求、workflowは手動実行だが本番稼働版未照合。再現：Actions実行SHA・ジョブログ・稼働関数版とステージングの受付番号・案件・通知を突合。影響：旧版なら相談受付失敗。Claude指示：適用済／未適用／不明を証跡で区別し本番変更は別途承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js` の `showDone`・`onDone` とカート処理。根拠：mailto起動は送信完了を保証しないが、showDoneがonDoneを呼ぶ。現行UIはメールアプリ送信の案内済み。再現：正式版注文→メール作成をキャンセル→カート保持確認。影響：未送信注文の内容喪失可能性。Claude指示：mailto起動と受付確定を分離、カート保持、コピー・再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowはmigration反映手順を持つが本番適用履歴未照合。再現：本番migration一覧・Actionsログ・SQLの読み取り照合、ステージング管理操作。影響：未適用なら管理操作失敗。Claude指示：適用済／未適用／不明を証拠付きで分類、本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:86-98`。根拠：ふりがな保存のawaitに局所catchと保存中disabledがない。再現：通信断・高遅延で保存連打。影響：重複要求と失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項も継続**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替の例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり対策、添付機能撤廃希望と管理仕様の差、英語Web相談の円建て予算。スマホ/PC導線、アクセシビリティ、UI部品統一、管理操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー・セキュリティ・テストも継続監視。Appleカレンダー仕様はDBを正本とし、希望→確定の同期・失敗時再試行を規定するが本番動作は未検証。

**未検証**：公開/プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsジョブログ、ビルド・E2E。静的確認での「新規の問題なし」は正常稼働の保証ではない。本体コード・main・本番・PRは変更しない。

---

# 最新監査サマリー（2026-12-05 00:15 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回2026-12-04 23:23 JSTのmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と今回の最新mainは GitHub compareで **identical（追加0コミット・変更0ファイル）**。監査ブランチの既存レポートblob `7dbba5ccfe892357ba9a4a59b0299c25cb44ba1f` を取得し、以下に未解決課題と全監査履歴を保持。mainの `CLAUDE.md`（blob `f3239d02`）、`WebConsultForm.tsx`（`2c1db1d1`）、`template.js`（`42bd1eb3`）、`StudentDetailView.tsx`（`5a180bba`）、決定記録0007（`1719e270`）、管理UX計画（`12929851`）、レッスン予約設計（`40f4ab31`）、Supabase workflow（`369bea2b`）を再取得。確定仕様はdocs優先。再現手順は**未実施の検証計画**。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)` の後の `await submitContact(payload())` に `try/finally` がなく、reject時に `setSubmitting(false)` へ到達しない可能性。再現：submitContactをreject/timeoutさせ送信、再試行・入力保持・連打を確認。影響：送信中表示固定と再送不能。Claude指示：try/catch/finally、二重送信抑止、入力保持、aria-live/role=alert、reject・timeout・連打テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は本番受付関数のdeployを要求。過去のActions成功だけでは稼働版を証明できない。再現：Actions実行SHA・ログ、本番関数バージョン、ステージングの受付番号・案件・通知を照合。影響：旧版なら相談受付失敗。Claude指示：適用済／未適用／不明を証拠付きで区別、本番変更は別途承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js` の `deliver`、`showDone` とカート完了処理。根拠：mailto起動はメール送信を保証しないが、完了処理でカート消去の可能性。既存UIはメールアプリで送信する旨を案内済みで、受付完了誤表示とは断定しない。再現：正式版で注文→メール作成をキャンセル→カート保持を確認。影響：未送信注文の消失。Claude指示：mailto起動と受付確定を分離、カート保持、コピー/再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにmigration反映手順はあるが、本番適用履歴との突合未実施。再現：本番migration一覧・Actionsログ・SQLを読み取り照合、ステージング管理操作。影響：未適用なら管理操作が失敗。Claude指示：適用済／未適用／不明を証跡で分類、本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` ふりがな保存。根拠：`await repo!.lessons.setStudentKana(...)` に局所catch・保存中disabledがない。再現：通信断/高遅延で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項を継続**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替の例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名の部分一致希望と誤認・総当たり対策、添付機能撤廃希望と`docs/admin/ADMIN_UX_PLAN.md`の「残す」の仕様差、英語Web相談の円建て予算。予約設計は氏名＋電話中4桁・一致1名・10:00〜22:00と記載。スマホ/PC導線、アクセシビリティ、ウィジェット/フォーム/モーダル、管理画面の操作数、料金・納期・JPY/USD・多言語・通知・メール・Appleカレンダー・セキュリティ・テストは継続監視。

**未検証**：公開/プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsジョブログ、ビルド・E2E。静的確認での「新規の問題なし」は正常稼働の保証ではない。監査対象main、変更先は監査Markdownのみ。本体コード・main・本番・PRは変更しない。

---

# 最新監査サマリー（2026-12-04 23:23 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回22:23のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` との比較は **identical（追加0コミット、変更0ファイル）**。監査ブランチの既存レポートblob `5e907f811cdac6dafd6eb1112a5ba5f57fbd4102` を取得し、未解決課題と全履歴を下に保持した。mainの `CLAUDE.md`（`f3239d02`）、WebConsultForm（`2c1db1d1`）、template.js（`42bd1eb3`）、StudentDetailView（`5a180bba`）、決定記録0007（`1719e270`）、管理UX計画（`12929851`）、レッスン設計（`40f4ab31`）、Supabase deploy workflow（`369bea2b`）を再取得。docsを仕様の正本として照合した。以下の再現手順は**検証計画であり実機実施済みではない**。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` に `finally` がない。呼出先がrejectした場合に送信中固定の可能性。再現：submitContactをreject/timeoutさせ、再送・入力保持・二重送信を確認。影響：再試行不能。Claude指示：try/catch/finally、二重送信ガード、入力保持、role=alert、通信例外と連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録に受付関数の本番deployが必要と明記。過去のActions成功だけでは現在の本番稼働版を保証しない。再現：Actions実行SHA・ジョブログ・稼働関数版とステージング受付番号/案件/通知を照合。影響：旧版なら相談受付が失敗する可能性。Claude指示：証跡により適用済/未適用/不明を分類し、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:356-378` とカート完了処理。根拠：`showDone` が `opts.onDone(values)` を呼び、mailtoでのメール送信完了は検知できない。現行UIはメールアプリから送信するよう既に案内しており、受付完了誤表示とは断定しない。再現：正式版注文→メールアプリで送信キャンセル→カート保持を確認。影響：未送信注文内容の消失可能性。Claude指示：mailto起動と受付確定を分離、カート保持、コピー・再試行とキャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：migrationと手動deploy手順はあるが、本番migration履歴の照合は未実施。再現：本番migration一覧・Actionsログ・SQLを読み取り照合し、ステージング管理操作。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用済/未適用/不明を証跡で分類、本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` のふりがな保存。根拠：`await repo!.lessons.setStudentKana(...)` に局所catchと保存中disabledがない。再現：通信断/高遅延で保存を連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項を継続**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり対策、添付機能撤廃希望と`docs/admin/ADMIN_UX_PLAN.md`の「残す」の仕様差、Web相談英語版の円建て予算。レッスン設計は氏名＋電話中4桁・一致1名・10:00〜22:00と記載。管理画面のiPhone導線、ウィジェット・ボタン・フォーム・モーダル・エラー表示、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー、アクセシビリティ、セキュリティ、テストを継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsジョブログ、ビルド・E2E。新規問題なしは正常稼働保証ではない。監査対象はmain、変更先は本Markdownのみ。本体コード・main・本番環境・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-04 22:23 JST）

**新規の問題なし（確認可能な静的範囲）。新規0／継続5／解消0。** 前回21:23のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainをGitHub compareで照合し、**identical（追加0コミット、変更0ファイル）**を確認。監査ブランチの前回レポートblob `fb7e113526a3b0844c614e46913c9770e6c3b9af` を読み取り、下に全履歴と上位外の未解決事項を保持した。mainのCLAUDE.md、WebConsultForm、template.js、StudentDetailView、Web相談決定記録0007、管理画面UX計画、レッスン予約設計、Supabase deploy workflowを再取得。前回と同一blobである。仕様の正本はdocs/。

## 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyなし。下位関数がrejectする場合のみ送信中状態が固定される可能性。再現：submitContactをrejectするモックで送信し、ボタン・再送・入力保持を確認。影響：再試行不能。Claude指示：try/catch/finally、二重送信防止、入力保持、role=alert、reject/timeout/連打テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録に受付関数の本番deployが必要と明記。Actionsの過去成功だけでは稼働版を保証しない。再現：実行SHA・ジョブログ・本番関数版・ステージングの受付番号/案件/通知を突合。影響：旧版稼働なら相談受付が失敗する可能性。Claude指示：適用済/未適用/不明を証跡で分類し、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象：`templates/core/template.js` のmailto注文フロー。根拠：メールアプリ起動は送信を保証しないが、完了処理でカート消去の可能性。既存UIはメールアプリから送信するよう案内済みであり「受付完了と誤表示」は断定しない。再現：正式版で注文→メール作成キャンセル→カート状態確認。影響：未送信注文の内容消失。Claude指示：メール起動と受付確定を分離、未確認時カート保持、コピー/再試行、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowのmigration list/db pushを確認したが、本番migration履歴は未照合。再現：本番migration一覧・Actionsジョブログ・SQLを読み取り照合、ステージングで管理操作。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用済/未適用/不明を証跡で分類し、承認なく本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` のふりがな保存。根拠：局所catch・保存中disabled不足の既知状態、blob `5a180bba` 不変。再現：通信断/高遅延で保存連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみ再読込、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項も継続**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり対策、添付機能撤廃希望と`docs/admin/ADMIN_UX_PLAN.md`の「残す」の仕様差、Web相談英語版の円建て予算。予約仕様は`docs/lessons/LESSON_BOOKING_DESIGN.md`で氏名＋電話中4桁・一致1名・10:00〜22:00、Appleカレンダー実機連携・送信元認証・二段階認証は未完了。スマホ/PC導線・アクセシビリティ、ウィジェット/フォーム/モーダル統一、管理操作数、料金・納期・通貨・多言語・通知・セキュリティ・テストは継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsジョブログ、ビルド・E2E。新規問題なしは正常稼働の保証ではない。監査Markdown以外の本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-04 21:23 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回20:19のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainの比較は **identical（追加0コミット、変更0ファイル）**。監査用ブランチの前回文書をblob `c4574acfa0ee0aa56e7cc46ddc2b9417c30b1dc2` で取得し、未解決課題・監査履歴を以下に完全保持した。mainの `CLAUDE.md`、WebConsultForm、template.js、StudentDetailView、決定記録0007、管理UX計画、レッスン設計、Supabase workflowを再取得し、前回記録のblobと一致。仕様の正本はdocs/。以下の再現手順は**実施済みではなく検証計画**。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx` の `handleSubmit`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyなし。下位関数がrejectする場合のみbusy固定の可能性。再現：submitContactをrejectするモックで送信、送信状態解除・再送・入力保持を確認。影響：再試行不能。Claude指示：try/catch/finally、二重送信ガード、入力保持、role=alert、reject/timeout/連打テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は新規Web相談受付に関数deployが必要と明記。過去Actions成功だけでは本番稼働版を保証しない。再現：実行SHA・jobログ・本番関数バージョン・ステージング受付番号/案件/通知を突合。影響：旧版なら受付失敗の可能性。Claude指示：適用済/未適用/不明を証跡で分類し、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象：`templates/core/template.js` のmailto送信と完了処理。根拠：メールアプリ起動は実送信を保証せず、完了処理でカート消去。現行UIはメールアプリからの送信を促しているため「受付完了と誤表示」とは断定しない。再現：正式版で注文→メール作成をキャンセル→カート保持を確認。影響：未送信注文の内容消失。Claude指示：メール起動と受付を区別し、未確認時カート保持、コピー/再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowのmigration list/db pushは確認したが本番migration適用履歴は未照合。再現：本番migration一覧・Actionsログ・SQLを読み取りで突合、ステージングで管理操作。影響：未適用なら管理機能が失敗する可能性。Claude指示：適用済/未適用/不明を証跡で分類、本番変更は承認後。文面：前「失敗理由なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` のふりがな保存。根拠：局所catch・保存中disabled不足の既知状態、blob `5a180bba` 不変。再現：通信断/高遅延で保存連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみ再読込、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項も引き継ぐ**：OPS-002（受付DB/関数整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり対策、添付機能の撤廃希望と`docs/admin/ADMIN_UX_PLAN.md`の「残す」記述の仕様差、Web相談英語版の円建て予算。予約の確定仕様は`docs/lessons/LESSON_BOOKING_DESIGN.md`に氏名＋電話中4桁・一致1名・10:00〜22:00とある。Appleカレンダー実機連携、メール送信元、管理画面二段階認証は同文書で未完了と記載。一般・生徒・講師のスマホ/PC導線、ウィジェット統一、管理操作数、料金・納期・JPY/USD・多言語・通知・アクセシビリティ・セキュリティ・テストを継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsログ、ビルド・E2E。新規問題なしは正常稼働の保証ではない。監査Markdown以外の本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-04 20:19 JST）

**新規の問題なし（確認可能な静的範囲）。新規0／継続5／解消0。** 前回19:17から最新mainは `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` のまま。GitHub compareはidentical（追加0コミット、変更0ファイル）。監査ブランチの前回レポート（更新前blob `9d2f863929a22521e34eaa5077422b7526558116`）を取得し、未解決課題と全履歴を下に保持。mainのCLAUDE.md、WebConsultForm、template.js、StudentDetailView、決定記録0007、管理UX仕様、レッスン設計、Supabase deploy workflowを再取得。コードblobは前回と同じ。仕様正本はdocs/である。

## 重要度上位5件（再現手順は検証計画であり実施済みではない）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx` の `handleSubmit`。根拠：`setSubmitting(true)` → `await submitContact(payload())` → `setSubmitting(false)` でfinallyなし。下位関数がrejectした場合のみbusy固定の可能性。再現：submitContactをrejectさせ確認画面から送信、busy解除と入力保持を確認。影響：再試行不能。Claude指示：try/catch/finally、二重送信ガード、入力保持、タイムアウト・rejectテスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は本番反映にSupabase deployが必要と明記。以前のActions成功だけでは現在の稼働版を証明できない。再現：デプロイ実行SHA、ログ、本番関数バージョンと受付番号・案件・通知を照合。影響：旧版稼働なら相談受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類し、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js` のmailto送信・完了処理。根拠：メールアプリ起動と実送信完了は同一ではなく、完了時にカートを消す既知フロー。現行UIにはメールアプリで送信するよう促す文面が既にあるため「受付完了と明記」とは断定しない。再現：正式版ショップで注文後メール作成をキャンセル、カート保持と完了表示を観察。影響：未送信注文の入力消失。Claude指示：起動と受付を区別し、未確認ならカート保持、コピー・再試行、キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。送信するまでは注文内容を保持します。」
4. **OPS-001｜最優先・継続／本番適用未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：手動deployの設定は確認したが本番DB migration適用履歴を確認できていない。再現：本番migration履歴・Actionsを照合しステージングで管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：読み取り専用で適用済／未適用／不明を区別、変更は承認制。文面：前「失敗理由なし」→後「現在この操作を完了できません。入力内容を保持して再度お試しください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` のふりがな保存。根拠：局所catch・保存中disabled不足の既知状態、blob `5a180bba` は不変。再現：通信断・高遅延で保存を連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみ再読込、回帰テスト。文面：前「失敗時の明確な案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題**：OPS-002（受付・DB・関数整合）、UX-006（講師承認／公開切替の例外処理）、UX-008（講師0人時UI）、UX-001（生徒状態変更）、予約認証の部分一致と本人誤認防止、添付機能の運用方針、Web相談英語版の円建て希望予算。なお `docs/admin/ADMIN_UX_PLAN.md` は「添付を残す」と明記しており、単純な実装不具合とは区別して仕様判断の整合確認が必要。予約は `docs/lessons/LESSON_BOOKING_DESIGN.md` に氏名＋電話中4桁・照合一致1名・10:00〜22:00と記載。Appleカレンダー実機連携、メール送信元、二段階認証は同文書で未完了事項とされる。スマホ／PC導線、ウィジェット統一、料金・納期・JPY/USD・多言語・通知・アクセシビリティ・セキュリティ・テストを引き続き監視。

**未検証**：公開・プレビュー画面の実操作、スマホ／PC実機、本番Supabase・Stripe・メール・Appleカレンダー、今回のActionsログ、ビルド・E2E。新規の問題なしは正常稼働の保証ではない。本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-04 19:17 JST）

**新規の問題なし（静的検査範囲）。新規0／継続5／解消0。** GitHub compareで前回18:20のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainがidentical（追加コミット0・変更ファイル0）と確認。監査用ブランチの既存文書（blob `fecfa71f0200a27198e6f9433d02a6512c6569a5`）を読み、以下に全履歴・未解決事項を保持。mainの `CLAUDE.md`（blob `f3239d02`）、`WebConsultForm.tsx`（`2c1db1d1`）、`template.js`（`42bd1eb3`）、`StudentDetailView.tsx`（`5a180bba`）、決定記録0007（`1719e270`）、Supabase workflow（`369bea2b`）を再取得。確定仕様とコードの静的比較であり、下記再現手順は未実施。

## 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyがない（下位関数がrejectする場合に限る）。再現：送信関数をrejectさせ確認画面から送信、busy解除・再送可否を確認。影響：送信中表示の固定・再試行不能。Claude指示：try/catch/finally、busyガード、入力保持、reject・timeout・連打テスト。文面：前「送信中のままになる可能性」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md:24`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録に受付関数の本番deployが必要と明記。過去のActions成功だけでは稼働関数版の証明にならない。再現：実行SHA・jobログ・本番関数版を照合、ステージングで受付番号・案件・通知を突合。影響：旧版なら相談受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto起動後に`showDone`→`onDone`でカート消去。現行UIはメールアプリからの送信を促しており、受付完了と誤表示しているとは断定しない。再現：正式版注文→メール作成画面でキャンセル→カート状態を確認。影響：未送信注文の内容消失。Claude指示：mailto起動と受付確定を分離し、カート保持・コピー・再試行導線、キャンセル回帰テスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。送信を確認できないため、注文内容は保持しています。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにmigration list/db pushはあるが本番適用履歴の照合なし。再現：本番migration一覧とjobログ・SQLを照合し、ステージング管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用済／未適用／不明を証跡付きで判定、無断反映禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：ふりがな保存のawaitに局所catch・保存中disabledがない。再現：通信断・高遅延で保存を連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題も引き継ぐ**：OPS-002（問い合わせDB/Edge Function整合）、UX-006（講師承認・公開変更の例外処理）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の差、英語版Web相談の円建て予算。一般利用者・生徒・講師のスマホ/PC導線・アクセシビリティ、ウィジェット統一、管理操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー、セキュリティ・テストも継続監視。

**未検証**：公開・プレビューの実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、ビルド・E2E、稼働版。新規の問題なしは正常稼働の保証ではない。監査Markdown以外の本体コード・main・本番・PR状態は変更しない。

---

# 最新監査サマリー（2026-12-04 18:20 JST）

**新規の問題なし（確認できた静的範囲）。新規0／継続5／解消0。** 前回17:23のmain `a8ad93cb` からの差分は identical（追加0コミット、変更0ファイル）。監査対象main `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994`。CLAUDE.md（blob `f3239d02`）、WebConsultForm（`2c1db1d1`）、テンプレート（`42bd1eb3`）、StudentDetailView（`5a180bba`）、Web相談決定記録0007（`1719e270`）、Supabase workflow（`369bea2b`）を読み取り。docsを仕様の正本とするルールを確認。既存監査全履歴と未解決課題は以下に保持。

## 重要度上位5件（手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済、実機未検証**。対象 `frontend/src/components/forms/WebConsultForm.tsx:128-130`。根拠：`setSubmitting(true)` → `await submitContact(payload())` → `setSubmitting(false)` でfinallyがない。下位が例外を吸収すれば実害は出ないため条件付き。再現：submitContactをrejectするモックで送信し、busy状態と入力保持を確認。影響：再送不能・送信状態の誤認。Claude指示：try/catch/finally、連打防止、入力保持、role=alert、タイムアウト／rejectテスト。文面：現状「送信中のままになる可能性」→改善「通信エラーで送信を確認できませんでした。入力内容は保持しています。もう一度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象 `docs/decisions/0007-web-consult-20261204.md:24`、`.github/workflows/supabase-deploy.yml:10,146`、`supabase/functions/_shared/validate.ts`。根拠：新規Web相談の受付には関数のデプロイが必要と明記。過去監査でActions #28成功を確認したが稼働版・受付成功までは未確認。再現：稼働関数版、デプロイ時刻、ステージング受付番号・案件・通知を照合。影響：旧版なら相談受付不可の可能性。Claude指示：適用済／未適用／不明を証跡付き分類。本番変更は承認後のみ。文面：現状「送信できませんでした」→改善「現在、制作相談を受け付けられません。入力内容を控え、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済、実機未検証**。対象 `templates/core/template.js:204,356-378,749`。根拠：mailto起動時は既にメールアプリから送信するよう案内されるが、`showDone`が`onDone`を呼び、カートを消去する。メール送信の確認は不可。再現：正式版で注文→メールアプリで送信キャンセル→カート保持を確認。影響：未送信注文の入力消失。Claude指示：mailto起動と受付確定を分離、カート保持、コピー・再試行、キャンセル回帰テスト。文面：現状「メールアプリで送信してください」→改善「メールアプリで内容を確認して送信してください。送信を確認できないため、注文内容は保持しています。」
4. **OPS-001｜最優先・継続／本番未検証**。対象 `supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：migration本番適用履歴の読み取り証跡なし。再現：本番migration履歴とリポジトリSQL照合、ステージング管理操作。影響：未適用なら管理処理が失敗する可能性。Claude指示：適用済／未適用／不明を分類し、復旧案は承認を待つ。文面：現状「失敗理由の案内なし」→改善「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済、実機未検証**。対象 `frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：ふりがな保存のawaitに局所catchと保存中disabledがない。再現：通信断・遅延状態で保存連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：現状「失敗時の案内なし」→改善「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項を継続**：OPS-002（問い合わせDB/Edge Function整合）、UX-006（講師承認・公開切替の例外処理）、UX-008（講師0人時UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり対策、添付機能撤廃と管理仕様の不一致、Web相談英語版の円建て予算。一般・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット統一、管理操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー・セキュリティ・テストを引き続き対象とする。

**未検証**：公開・プレビュー画面の実操作、実機操作、本番Supabase・Stripe・メール・Appleカレンダー、ビルド・E2E。新規の問題なしは本番正常性を意味しない。監査用Markdown以外のコード・main・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 17:23 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回16:19のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と現在mainのGitHub compareは **identical（追加0コミット・変更0ファイル）**。監査ブランチの既存レポートをblob SHA `d6995f24ec19c54a08303ee979bda9772283ff2c` で読み、過去の未解決課題と監査履歴をすべて保持。mainの `CLAUDE.md`（blob `f3239d02`）、`WebConsultForm.tsx`（`2c1db1d1`）、`template.js`（`42bd1eb3`）、`StudentDetailView.tsx`（`5a180bba`）、決定記録0007（`1719e270`）、Supabase deploy workflow（`369bea2b`）を再取得して前回と同一であることを確認。CLAUDE.mdの承認済みUI、日英、状態、アクセシビリティ、本番承認ルールと照合した。以下の再現手順は未実施の検証計画。

### 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)` → `await submitContact(payload())` → `setSubmitting(false)` にfinallyがなく、reject時にbusy解除されない可能性。再現：submitContactをrejectするモックで確認画面から送信し、再試行可否を確認。影響：再試行不能・受付状況の誤認。Claude指示：try/catch/finally、二重送信防止、入力保持、reject・timeout・連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番稼働版未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録が新受付関数のdeploy必須と明記。過去のActions run #28成功記録はあるが、本番稼働関数の版・受付結果を照合していない。再現：実行SHA・jobログと関数版を確認し、ステージングで受付番号・案件・通知を突合。影響：旧版なら受付失敗の可能性。Claude指示：適用済／未適用／不明を証拠で判定、本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto起動後の完了処理でカートを消去する。現行UIはメールアプリからの送信を促しており、受付完了との誤表示は断定しない。再現：正式版注文→メールアプリで送信キャンセル→カート保持を確認。影響：未送信注文の内容喪失。Claude指示：メールアプリ起動と受付確定を分離、カート保持・コピー・再試行導線とキャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。送信が確認できないため、注文内容はこの画面に保持しています。」
4. **OPS-001｜最優先・継続／本番DB未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにmigration listとdb pushがあるが、本番適用履歴は未取得。再現：jobログと本番migration一覧を読み取り照合しステージングで管理操作。影響：未適用時の管理操作失敗可能性。Claude指示：適用済／未適用／不明を証拠付きで分類、承認なしに本番反映しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：`await repo!.lessons.setStudentKana(...)` に局所catch・保存中disabledがない。再現：通信断・高遅延中に保存連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題も継続**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人時UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の相違、Web相談英語版の円建て予算。一般利用者・生徒・講師のスマホ/PC導線、視認性、アクセシビリティ、ウィジェット・フォーム・モーダル・エラー統一、管理画面操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー、セキュリティ・テスト不足も継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions jobログと稼働版、ビルド・E2E。新規の問題なしは正常稼働の保証ではない。本体コード・main・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 16:19 JST）

**新規の問題なし（確認できた静的範囲）。新規0／継続5／解消0。** 前回15:21のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainのGitHub compareは **identical（追加0コミット・変更0ファイル）**。監査ブランチの前回レポートをblob SHA `a4c07dec38dbc5df2fb8c2c520349f5586ca0e3a` で読み、未解決課題と過去の全監査履歴を以下に保持。mainの `CLAUDE.md`（blob `f3239d02`）、`WebConsultForm.tsx`（`2c1db1d1`）、`template.js`（`42bd1eb3`）、`StudentDetailView.tsx`（`5a180bba`）、`TeachersView.tsx`（`ab64c01a`）、Web相談決定記録0007（`1719e270`）、Supabase deploy workflow（`369bea2b`）を再取得。CLAUDE.mdにある確定UI・日英表示・状態・アクセシビリティ・承認制の本番変更ルールと照合した。以下の再現手順は実施結果ではなく検証計画。

### 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` に `finally` がない。呼び出しがrejectした場合、送信中状態が残る可能性。再現：送信関数をrejectさせ確認画面から送信し、busy表示と再試行を確認。影響：再試行不能・受付誤認。Claude指示：try/catch/finally、二重送信ガード、入力保持、reject/timeout/連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番稼働版未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は受付関数の本番deployが必要と明記。過去の監査ではActions run #28の成功を確認したが、その実行SHA・jobログ・本番関数版・受付結果を今回照合していない。再現：runの対象SHAと関数版を確認し、ステージングで受付番号・案件・通知を照合。影響：旧版の場合は受付失敗の可能性。Claude指示：適用済／未適用／不明を証拠付きで分類し、承認なく本番変更しない。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto起動後に `showDone` → `onDone` でカートを消去する。現行画面はメールアプリから送信が必要と既に案内しており「受付完了と誤表示」とは断定しない。再現：正式版注文→メールアプリで送信をキャンセル→カート保持を確認。影響：未送信注文の内容消失。Claude指示：メールアプリ起動と受付確定を分離し、未確認時はカート保持、コピー・再試行・キャンセルテスト。文面：前「メールアプリで送信してください」→後「メールアプリで内容を確認して送信してください。送信が確認できないため、注文内容はこの画面に保持しています。」
4. **OPS-001｜最優先・継続／本番DB未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにはmigration listとdb pushがあるが、本番適用履歴を取得していない。過去のActions成功だけでは適用版は確定しない。再現：jobログと本番migration履歴を読み取り照合し、ステージングで管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、承認なく本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：ふりがな保存の `await repo!.lessons.setStudentKana(...)` に局所catch・保存中disabledがない。再現：通信断・高遅延で保存連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題も継続**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認・公開変更の例外処理。今回 `TeachersView.tsx` で直接awaitを再確認）、UX-008（講師0人時UI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の相違、Web相談英語版の円建て予算。一般利用者・生徒・講師のスマホ/PC導線、視認性、アクセシビリティ、ウィジェット・フォーム・モーダル・エラーの統一、管理画面操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー、セキュリティ・テスト不足も監視対象。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions jobログと稼働版、ビルド・E2E。新規の問題なしは正常稼働の保証ではない。変更は監査ブランチの本Markdownのみ。main・本体コード・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 15:21 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 14:17時点のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainのGitHub compareは **identical（追加0コミット、変更0ファイル）**。監査用ブランチの既存レポートをblob SHA `cbc82546a57d5c8729053b8f4ad4c3a62bf4802e` で取得し、過去の監査記録と未解決事項をすべて引き継ぐ。mainのCLAUDE.md、WebConsultForm（blob `2c1db1d1`）、template.js（`42bd1eb3`）、StudentDetailView（`5a180bba`）、決定記録0007（`1719e270`）、Supabase deploy workflow（`369bea2b`）を再取得して確認。CLAUDE.mdの確定ルール（日英UI、フォーム状態、アクセシビリティ、承認制の本番変更）と照合。以下は実機での再現ではなくコード上の検査と未実施の再現計画。

### 重要度上位5件

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)` → `await submitContact(payload())` → `setSubmitting(false)` に `finally` がなく、reject時に送信中のまま残る可能性。再現：送信関数をrejectするモックに置き換え確認画面で送信、再試行可否を確認。影響：再試行不能、受付状況の誤認。Claude指示：try/catch/finallyとbusyガード、入力保持、reject/timeout/連打の回帰テスト。文面：改善前「送信中のまま」→改善後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番稼働版未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録は新規Web相談受付にdeployが必要と明記。前回の監査ではActions run #28の成功を確認済みだが、今回jobログ・稼働関数の版・受付結果を取得していない。再現：Actionsの実行SHA・時刻と本番関数版を照合、ステージングで受付番号・案件・通知を確認。影響：旧版なら相談受付不能の可能性。Claude指示：証跡に基づき適用済／未適用／不明に分類、本番変更は承認後。文面：改善前「送信できませんでした」→改善後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto起動後に `showDone` が `onDone` を呼び、カートを消去する。メールアプリで送信する必要がある旨の現行案内は存在し、「受付完了と誤表示」という旧表現は適用しない。再現：正式版注文→メールアプリで送信をキャンセル→カート内容と再試行を確認。影響：未送信の注文情報消失。Claude指示：メールアプリ起動と受付確定を分離、未確認時はカート保持、コピー・再試行・キャンセルテスト。文面：改善前「メールアプリで送信してください」→改善後「メールアプリで内容を確認して送信してください。送信が確認できないため、注文内容はこの画面に保持しています。」
4. **OPS-001｜最優先・継続／本番DB未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowにはmigration listとdb pushがあるが、本番migration適用一覧を取得していない。前回のActions成功だけでは適用版を特定できない。再現：jobログと本番migration履歴の読み取り照合、ステージング管理操作。影響：未適用時に管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で判定し、反映は承認制。文面：改善前「失敗理由の案内なし」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：ふりがな保存の `await repo!.lessons.setStudentKana(...)` に局所catch・保存中disabledがない。再現：通信断・高遅延で保存を連打。影響：失敗案内不足、重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決課題を継続**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認・公開切替の例外処理）、UX-008（講師0人時のUI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の相違、Web相談英語版の円建て希望予算。スマホ/PCの一般利用者・生徒・講師導線、視認性・アクセシビリティ、ウィジェット・フォーム・モーダル統一、管理画面の操作数、料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー、セキュリティ・テスト不足を引き続き監視する。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions jobログと本番稼働版、ビルド・E2E。新規の問題なしは正常稼働の保証ではない。変更は監査用ブランチの本Markdownのみ。本体コード・main・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 14:17 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回13:15のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と現在mainのcompareは **identical（追加0コミット・変更0ファイル）**。監査ブランチの既存ファイルをblob SHA `fa2020ff7de6997976fa4211eead2eef8a5210f9` で取得し、未解決事項・過去の監査履歴を以下に保持した。mainのCLAUDE.md（blob `f3239d02`）、WebConsultForm（`2c1db1d1`）、template.js（`42bd1eb3`）、StudentDetailView（`5a180bba`）、決定記録0007（`1719e270`）、Supabase deploy workflow（`369bea2b`）を再取得。今回 **Supabase deploy の手動実行に成功したActions run #28（ID 47241530646）を取得**。ただし対象commitの関連実行結果であり、Web相談対応版が本番稼働中か、migrationが適用済みかは実行時刻・jobログ・本番DBを未照合のため断定しない。

### 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-134`。根拠：`setSubmitting(true)`→`await submitContact(payload())`→`setSubmitting(false)` にfinallyがない。下位関数がrejectすると送信中のまま残る可能性。再現：submitContactをrejectするモックで送信。影響：再試行不能・受付誤認。Claude指示：try/catch/finally、二重送信防止、入力保持、reject/timeout/連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／Actions成功確認・本番稼働版未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：決定記録はWeb相談受付にdeploy必須と明記。GitHub Actionsで Supabase deploy run #28 のsuccessを取得したが、ジョブの実行日時・デプロイされた関数版・受付結果は未確認。再現：run #28のジョブ・ログ、稼働関数版を照合しステージング受付番号・案件・通知を確認。影響：旧版なら受付失敗の可能性。Claude指示：実行時刻と対象commit、関数版、実送信証跡で適用済／未適用／不明を分類。本番変更は承認後。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto時に送信をユーザーに促す文面は既に存在するが、送信確認なしでonDoneからカート消去に進む。再現：正式版注文→メールアプリで送信キャンセル→カート保持を確認。影響：未送信注文の内容消失。Claude指示：mailto起動と受付確定を分離、カート保持、コピー・再試行、キャンセルテスト。文面：現行「メールアプリで送信してください」→改善「メールアプリで内容を確認して送信してください。送信が確認できないため、注文内容はこの画面に保持しています。」
4. **OPS-001｜最優先・継続／Actions成功確認・DB適用未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：手動deployの成功実行は確認できたが、本番migration履歴は未取得。再現：run #28ジョブログと本番migration一覧の読み取り照合、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用／不明を証跡で分類、承認なしに本番反映しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：`await repo!.lessons.setStudentKana(...)` の局所catch・保存中disabledがない。再現：通信断・高遅延で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決引継ぎ**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人時のUI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の相違、Web相談英語版の円建て希望予算。スマホ/PC導線・アクセシビリティ・ウィジェット統一・料金／納期／通貨／多言語／通知／メール／予約／Appleカレンダー／セキュリティ／テストも継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions jobログと本番稼働版、ビルド・E2E。新規の問題なしは正常稼働の保証ではない。監査対象はmain、変更先はこの監査Markdownのみ。本体コード・main・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 13:15 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回12:15のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と最新mainをGitHub compareで照合し、**identical（追加0コミット・変更0ファイル）**。監査ブランチの既存レポートをblob SHA `222b8d16958d177c3cdb94ce0cab4ffcfe725ed2` で読み取り、以下に過去履歴・上位外の未解決課題をすべて保持した。mainのCLAUDE.md、WebConsultForm、template.js、StudentDetailView、Web相談決定記録0007、Supabaseデプロイworkflowを再取得し、前回記録のblob SHAと一致。CLAUDE.mdはdocsを仕様の正本とし、日英UI、操作状態、アクセシビリティを要求する。

### 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:128-130`。根拠：`setSubmitting(true)` → `await submitContact(payload())` → `setSubmitting(false)` の間にfinallyがない。呼出先がrejectした場合に送信中が残る可能性（通常エラーを返す経路の挙動は別）。再現：submitContactをrejectするモックで送信しbusy表示を確認。影響：再試行不能・受付誤認。Claude指示：try/catch/finally、二重送信ガード、入力保持、タイムアウト・reject・連打の回帰テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md:24`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml:10,146`。根拠：決定記録に本番deployが必要と明記され、workflowは手動起動だが実行履歴・稼働関数版は未取得。再現：Actions成功履歴と稼働版を照合し、ステージング受付番号・案件・通知を検証。影響：旧版ならWeb相談が受付不能の可能性。Claude指示：適用済／未適用／不明を証跡で分類し、本番反映は承認後のみ。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-378,749`。根拠：mailto起動時は`mailtoHeading`・`mailtoDone`によりメールアプリから送信が必要と既に案内される一方、`showDone`で`onDone`が呼ばれカートが消去される。**旧監査の「受付完了と表示される」は現行文面には当てはまらないため訂正**。再現：正式版注文→メールアプリで送信キャンセル→カート保持と再試行を確認。影響：未送信注文内容の消失。Claude指示：mailto起動と受付確定を分離しカートを保持、コピー・再試行を提供、キャンセルテスト追加。文面：現行「メールアプリで送信してください」→改善「メールアプリで内容を確認して送信してください。送信が確認できないため、注文内容はこの画面に保持しています。」販売フラグ等の実運用は別途確認。
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：migrationと手動workflowは存在するが、本番DB適用証跡なし。再現：Actionsと本番migration履歴の読み取り照合、ステージング管理操作。影響：未適用時に管理操作失敗の可能性。Claude指示：適用済／未適用／不明を分類、反映・復旧計画を提示し承認なく本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：`await repo!.lessons.setStudentKana(...)` の保存ハンドラに局所catch・保存中disabledがない。再現：通信断・高遅延で保存連打。影響：重複要求・失敗案内不足。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決引継ぎ**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認・公開切替例外処理）、UX-008（講師0人時のUI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認・総当たり防止、添付機能撤廃希望と管理仕様の相違、Web相談英語版の円建て希望予算。スマホ/PC導線・アクセシビリティ・ウィジェット統一・料金／納期／通貨／多言語／通知／メール／予約／Appleカレンダー／セキュリティ／テストも継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。再現手順は実施済みの結果ではない。「新規の問題なし」は正常稼働保証ではない。監査対象はmain、変更先はこの監査Markdownのみ。本体コード・main・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 12:15 JST）

**新規の問題なし（確認可能な静的範囲）。新規0／継続5／解消0。** GitHubのmainは `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994`。前回11:22の同コミットとのcompareはidentical（追加0コミット・変更0ファイル）。監査用ブランチの既存レポートをblob SHA `eb1c614cc732a4664379a95efbe9ba1d2fc8e9a7` で読み取り、全履歴と上位外の未解決課題を以下に引き継いだ。CLAUDE.md（`f3239d02`）、WebConsultForm（`2c1db1d1`）、テンプレート（`42bd1eb3`）、StudentDetailView（`5a180bba`）、決定記録0007（`1719e270`）、Supabase workflow（`369bea2b`）を再取得。CLAUDE.mdはdocs/を仕様の正本とし、承認済みUI・日本語英語・フォーム/管理/予約/Appleカレンダーの規約を規定。前回からのコード差分はない。

### 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx:125-130`。根拠：`setSubmitting(true)` の後、`await submitContact(payload())` を実行し、`finally` なしで `setSubmitting(false)`。下位関数がrejectした場合のみ停止状態が残る可能性。再現：送信関数をrejectするモックで確認画面から送信しbusy状態を観察。影響：再試行不能、受付誤認。Claude指示：try/catch/finally、二重送信ガード、入力保持、再試行・コピー導線、reject/timeout/連打テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`.github/workflows/supabase-deploy.yml`。根拠：Web制作相談受付の追加と手動 `workflow_dispatch` は確認済みだが、デプロイ履歴・稼働版は未取得。再現：Actions履歴、Edge Function版、テスト受付番号・案件・通知を読み取り照合。影響：旧版が稼働していれば受付失敗の可能性。Claude指示：適用済／未適用／不明を証跡で判定し、承認なしに本番変更しない。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js:204,356-364`。根拠：mailto起動と `showDone(deliver(...))` によりメール実送信確認ができない。再現：正式版注文でメール作成をキャンセルし、完了表示とカート保持を確認。影響：未送信注文の受付誤認・情報消失の可能性（販売フラグと実運用は別途確認）。Claude指示：起動と受付を分離、未確認時カート保持、コピー・再試行、キャンセルテスト。文面：前「ご注文を受け付けました」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。」
4. **OPS-001｜最優先・継続／本番未検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml:10`。根拠：手動デプロイworkflowを確認したが本番migration履歴未取得。再現：Actions・DB migration履歴照合、ステージング管理操作。影響：未適用時に管理機能が失敗し得る。Claude指示：本番読み取り監査と適用／未適用／不明の分類、反映は承認制。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：`await repo!.lessons.setStudentKana(...)` に局所catch・保存中disabledがない既知の状態、blobは前回と一致。再現：通信断・高遅延で保存を連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみ再読込、回帰テスト。文面：前「案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項**：OPS-002（問い合わせ・DB・Edge Function整合）、UX-006（講師承認／公開切替例外処理）、UX-008（講師0人時のUI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認対策、添付機能撤廃と管理仕様の相違、Web相談英語版の円建て希望予算。スマホ/PC導線・アクセシビリティ・ウィジェット統一・料金／納期／通貨／多言語／通知／メール／予約／Appleカレンダー／セキュリティ／テストも継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ／PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。新規問題なしは本番正常性の保証ではない。変更対象はこの監査Markdownのみ。main・本体コード・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 11:22 JST）

**新規の問題なし（静的検査範囲）。新規0／継続5／解消0。** 前回10:21のmain `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` と現mainのGitHub compareは **identical（追加0コミット・変更0ファイル）**。監査用ブランチの既存レポート（更新前blob `7912d563d396f9cb94e3ca90fc8656251221aa28`）を取得し、未解決事項・全履歴を下に保持。mainの `CLAUDE.md`（blob `f3239d02`）、`frontend/src/components/forms/WebConsultForm.tsx`（`2c1db1d1`）、`templates/core/template.js`（`42bd1eb3`）、`frontend/src/admin/lessons/StudentDetailView.tsx`（`5a180bba`）、`docs/decisions/0007-web-consult-20261204.md`（`1719e270`）、`.github/workflows/supabase-deploy.yml`（`369bea2b`）を再取得。仕様・実装の静的照合であり実機再現ではない。

### 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx` の `handleSubmit()`。根拠：`setSubmitting(true)` の後に `await submitContact(payload())`、その後に `setSubmitting(false)` があるが、`finally` がない。呼び出し先が例外を吸収する場合の実害は未確定。再現：submitContactをrejectするモックで確認画面から送信。影響：送信中表示の固定・再試行不能の可能性。Claude指示：try/catch/finally、入力保持、エラー表示、コピー・再試行、タイムアウト・二重押下テストを追加。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」
2. **WEB-002｜高・継続／本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`、`frontend/src/components/forms/WebConsultForm.tsx`。根拠：決定記録は新規 `topic=web` の受付にSupabase deployワークフロー実行が必要と明記。稼働版は未確認。再現：本番関数のデプロイ証跡と受付結果（案件・受付番号・通知）を照合。影響：旧版稼働時は相談受付失敗の可能性。Claude指示：稼働版・Actions履歴を読み取り検証、反映が必要なら承認を得てから実施。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js`。根拠：mailtoで送信成功を検証できない既知の注文フロー。再現：正式版ショップで注文しメール作成をキャンセル、完了表示・カートを確認。影響：注文未送信でも受付誤認・カート喪失の可能性。Claude指示：メールアプリ起動と注文受付を分離、未確認時はカート保持、コピー・再試行、キャンセルテスト。文面：前「ご注文を受け付けました」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。」
4. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：workflowは手動起動だがDB migration履歴を取得していない。再現：Actions履歴と本番DB migration一覧を照合、ステージングで管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用済み／未適用／不明を証跡で分類し、承認前の本番変更を禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`。根拠：ふりがな保存の局所catch・保存中disabled不足は既知、対象blobは前回と同一。再現：通信断・高遅延で保存を連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、busy制御、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**上位外の未解決事項も継続**：OPS-002（問い合わせ／DB／Edge Function整合）、UX-006（講師承認・公開切替の例外処理）、UX-008（講師0人時のUI）、UX-001（生徒状態変更）、予約氏名部分一致と本人誤認対策、添付撤廃希望と管理仕様の不一致、Web相談英語版の円建て希望予算。料金・納期・通貨・多言語・通知・メール・予約・Appleカレンダー・アクセシビリティ・セキュリティ・テスト不足も継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ／PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions履歴、ビルド・E2E。新規の問題なしは本番正常性の保証ではない。変更は監査用ブランチの本Markdownのみ。main・本体コード・本番・PR状態には手を加えない。

---

## 最新監査サマリー（2026-12-04 10:21 JST）

**新規問題2件（静的コード確認）、継続3件、解消0件。** 前回09:18のmain `3b71e496` → 最新main `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994`。GitHub compareで **4コミット／30ファイル変更**。PR #104のテンプレート販売ページ言語切替修正、PR #105のWeb制作相談フォーム・体験版導線追加を確認。最新 `CLAUDE.md`、決定記録0007、新フォーム、受付バリデーション、テンプレート、言語可用性を照合。実機・本番は未検証。

### 重要度上位5件（再現手順は未実施の検証計画）

1. **WEB-001｜高・新規／コード確認済・実機未検証**。対象：`frontend/src/components/forms/WebConsultForm.tsx`（blob `2c1db1d1`、`handleSubmit`）。根拠：`await submitContact(payload())` に `try/catch/finally` がなく、予期せぬreject時に `setSubmitting(false)` が実行されない。再現：受付クライアントをrejectするモックに差替え、確認画面から送信→ボタン・案内を観察。影響：送信中のまま復帰できず、相談が失われたと誤認。Claude指示：例外時も入力・確認内容を保持し、busyをfinallyで解除、エラーを明示し再試行・コピー可能にする。送信失敗／タイムアウト／重複押下テスト。文面：前「送信中のまま」→後「通信エラーで送信を確認できませんでした。入力内容は保持しています。再度お試しください。」なお `submitContact` 内で全例外を吸収している場合の発現は未確認。
2. **WEB-002｜高・新規／仕様・コード確認済・本番未検証**。対象：`docs/decisions/0007-web-consult-20261204.md`、`supabase/functions/_shared/validate.ts`（`validateWebConsult`）、`frontend/src/components/forms/WebConsultForm.tsx`。根拠：新しい `topic=web` の受付は更新したEdge Functionが必要と決定記録に明記。mainマージだけでは本番反映を保証しない。再現：本番/ステージングのデプロイ版を読み取り照合、Web相談を送信して案件・通知・受付番号を確認。影響：旧受付版なら相談を拒否する可能性。Claude指示：Actions・関数バージョン・稼働証跡を確認、未反映なら承認付きの安全な反映計画。失敗時は入力を保持。文面：前「送信できませんでした」→後「現在、制作相談を受け付けられません。入力内容を控えて、しばらくしてからお試しください。」**未デプロイと断定しない**。
3. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js`（今回変更あり）。根拠：`deliver()` のmailto分岐は依然、送信確認なしに `"mailto"` を返す。再現：正式版ショップで注文→メール作成キャンセル→完了画面・カートを確認。影響：未送信注文を受付済みと誤認、カート消失の可能性。Claude指示：メールアプリ起動と送信完了を分け、未送信時カート保持・内容コピー・再試行を実装。文面：前「ご注文を受け付けました」→後「メールアプリで内容を確認して送信してください。注文受付はまだ確認できていません。」正式版の本番稼働は未確認。
4. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：DB migrationの本番適用証跡を未取得。再現：DB migration履歴とActionsを照合し、ステージングで管理操作。影響：未適用なら管理機能が失敗する可能性。Claude指示：適用済み／未適用／不明を区別して復旧案提示、承認なく本番変更しない。文面：前「失敗理由なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
5. **UX-007｜高・継続／前回コード確認済・今回差分対象外**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`。根拠：前回、ふりがな保存に局所catch・busy制御なし。今回差分に当該ファイルなし。再現：通信断・高遅延で保存を連打。影響：失敗案内不足・重複要求。Claude指示：try/catch/finally、disabled、role=alert、入力保持、成功時のみreloadと回帰テスト。文面：前「案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

**その他の未解決課題を保持**：OPS-002（一般問い合わせ・DB・Edge Function整合）、UX-006（講師承認の例外・連打防止）、UX-008（講師0人UI）、UX-001（生徒状態変更）、予約認証の氏名部分一致と本人誤認リスク、添付撤廃と管理仕様の矛盾。料金・納期・JPY/USD・多言語・通知・Appleカレンダー・アクセシビリティ・セキュリティ・テストも継続監視。今回追加のWeb相談英語版は予算が円建て（`webConsult.ts`）であり、海外向けUSD自動判定の確定仕様との整合は**要検証**（見積もり希望予算であり確定請求価格ではない）。新フォームの入力・確認・完了の3段階と送信中制御はコードで確認。実画面のスマホ/PC操作、公開・プレビュー、Supabase・Stripe・メール・Appleカレンダー、本番Actions、ビルド/E2Eは未検証。

**変更範囲**：監査用ブランチのこのMarkdownのみ。main、本体コード、PRマージ、本番変更なし。

---

## 最新監査サマリー（2026-12-04 09:18 JST）

**新規の問題なし（今回確認した静的範囲）。新規0／継続5／解消0。** 前回08:19のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在のmainをGitHub compareし **identical／追加0コミット／変更0ファイル** と確認。監査用ブランチの既存ファイル（更新前blob `40b8e7f392408ba3cf76c1c42473e4bc8069a452`）を読み、全履歴・未解決課題を下に保持。最新mainの `CLAUDE.md`、`templates/core/template.js`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`.github/workflows/supabase-deploy.yml`、`docs/admin/ADMIN_UX_PLAN.md`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`frontend/src/app/[locale]/contact/page.tsx`、`supabase/functions/submit/index.ts` を取得。主要コードのblob SHAは前回と一致。仕様とコードの静的照合であり、画面実機操作・本番動作の確認ではない。

### 重要度上位5件（以下の再現手順は未実施の検証計画）

1. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）。根拠：mailto方式はメールアプリ起動後の実送信を確認できず、完了処理が注文受付扱いとカート消去につながる既知フローが不変。再現：正式版ショップでカート投入→注文→メール作成をキャンセル→完了表示とカート残量を確認。影響：未送信注文の受付誤認、注文内容喪失。Claude指示：mailto起動と受付完了を区別、送信未確認ならカート保持・コピー・再試行導線、キャンセル／未設定／連打テストを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」販売開始状態は未確認。
2. **OPS-001｜最優先・継続／本番適用未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：workflowの手動デプロイ設定は確認できるが本番migration履歴は未取得。再現：Actions成功履歴・DB migration適用履歴の照合、ステージング管理操作。影響：未適用なら管理操作が失敗する可能性。Claude指示：証跡により適用／未適用／不明を分類し、安全な復旧案を提示。本番変更は別途承認。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番整合未確認**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`（blob `ad21c2c9`）、`frontend/src/app/[locale]/contact/page.tsx`（blob `b2626c28`）。根拠：フロント・DB・Edge Functionの稼働版を未照合。再現：ステージングで問い合わせ送信→受付番号・案件・通知を突合し、通信断・連打を検証。影響：版不一致時の受付失敗・重複。Claude指示：デプロイ版照合、入力保持、送信中disabled、冪等性・回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の `setStudentKana` に局所catch・保存中disabledがない既知フローが不変。再現：通信断・高遅延で保存を連打。影響：失敗通知不足・重複要求。Claude指示：try/catch/finally、busy、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`act()` の `setTeacherStatus` 後にreloadするが、局所catch・処理中disabledなし。再現：通信断・遅延中に講師承認・公開切替を連打。影響：状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位外の未解決事項を引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約氏名の部分一致希望と `LESSON_BOOKING_DESIGN.md` のフルネーム照合仕様の差（本人誤認・総当たり防止の検討が必要）、添付撤廃希望と `ADMIN_UX_PLAN.md` の添付維持記述の矛盾。料金・48/72時間・7日納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・スマホ/PC導線・アクセシビリティ・セキュリティ・テスト不足は継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。新規の問題なしは本番正常性の保証ではない。本体コード・main・他ファイル・本番・PR状態は変更しない。

---

# SONARIA｜UX・デバッグ・ホスピタリティ監査（最新版）

## 最新監査サマリー（2026-12-04 08:19 JST）

**新規の問題なし（静的検査範囲）。新規0／継続5／解消0。** 前回07:16のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現mainの比較は **identical／追加0コミット／変更0ファイル**。監査ブランチの前回ファイル（blob `3f13b4fb393004d62be4416bcb91c8127ac90e45`）を読み未解決事項を保持。最新mainの `CLAUDE.md`、`templates/core/template.js`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`.github/workflows/supabase-deploy.yml`、`docs/admin/ADMIN_UX_PLAN.md` を再取得。主要コードのblobは前回と同一。静的な差分なしは実運用の正常性を保証しない。

### 重要度上位5件（再現は未実施の検証手順）

1. **TPL-001｜高・継続／コード確認済・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）。根拠：`deliver()` はmailto起動後直ちに `"mailto"` を返すが送信成功を確認できず、注文完了コールバックがカートを消す既知フロー。再現：正式版でカート投入→メール作成画面をキャンセル→完了表示とカートを確認。影響：未送信を受付済みと誤認、カート喪失。Claude指示：mailtoとサーバー受付を区別し、未送信時はカート保持・内容コピー・再試行を提供、キャンセル・未設定・連打テストを追加。文面：前「ご注文を受け付けました」→後「メールアプリで内容を確認して送信してください。まだ注文受付は確認されていません。」正式版の本番使用は未確認。
2. **OPS-001｜最優先・継続／本番状態未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：手動デプロイworkflowは存在するが本番migration履歴は未取得。再現：Actionsの成功実行とDB migration履歴を読み取り照合、ステージングで管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用済み／未適用／不明を証跡で分類し、復旧案を作成。本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番状態未確認**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：本番フロント・DB・Edge Functionの稼働版を照合できていない。再現：ステージングで問い合わせ→受付番号・案件・通知を突合、通信断・連打も確認。影響：版不一致なら受付失敗・重複の可能性。Claude指示：稼働版照合、入力保持、送信中disabled、冪等性・回帰テスト。文面：前「送信失敗時の案内なし」→後「送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存 `await repo!.lessons.setStudentKana(...)` に局所catchと保存中disabledがなく、ボタンdisabledは変更有無のみ。再現：通信断・遅延中に保存を連打。影響：失敗通知不足・重複要求。Claude指示：try/catch/finally、busy、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`act()` の `await repo.setTeacherStatus(...)` に局所catchと処理中disabledがない。再現：通信断・遅延中に承認／公開切替を連打。影響：状態誤認・重複要求。Claude指示：busy制御、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**継続引継ぎ（上位外）**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約認証の部分一致希望と現行仕様の差（本人誤認・総当たり対策の検討）、添付撤廃希望と `docs/admin/ADMIN_UX_PLAN.md` の「添付ファイルは残す」の矛盾。料金・48/72時間・7日納期・JPY/USD・多言語・通知・メール・Appleカレンダー・スマホ/PC導線・アクセシビリティ・セキュリティ・テスト不足も監視継続。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。上記の再現は検証計画であり実施済み結果ではない。main・本体コード・他ファイル・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 07:16 JST）

**新規の問題なし（確認できた静的範囲）。新規0／継続5／解消0。** 前回06:16のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と最新mainのGitHub compareは **identical（追加0コミット・変更0ファイル）**。最新mainの `CLAUDE.md` と、テンプレート共通エンジン、生徒・講師管理コード、予約・管理仕様、Supabaseデプロイworkflow、テンプレートテスト、販売決定記録を再取得。主要blob SHAは前回と一致。監査用ブランチの既存レポートをSHA付きで取得し、過去の未解決課題・履歴を以下に保持した。

### 重要度上位5件（根拠・再現計画・影響・Claude向け指示・文面）

1. **TPL-001｜高・継続／コード確認済み・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`（blob `447012db`）。根拠：`deliver` のmailto分岐（180–183行）はメールアプリ起動を試みて直ちに `"mailto"` を返し、フォームの完了処理から `onDone` が呼ばれる。送信確認はない。再現計画：正式版で注文フォームをmailto設定→カート投入→メール作成をキャンセル→完了表示・カートを確認。影響：注文受付誤認、カート内容喪失の可能性。Claude指示：メールアプリ起動とサーバー受付完了を分離し、カート保持・内容コピー・再試行導線とキャンセル／未設定／連打テストを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」正式版販売機能の本番稼働は未確認。
2. **OPS-001｜最優先・継続／本番適用未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：workflowに `workflow_dispatch`（10行）があるが、本番DB適用履歴は取得していない。再現計画：Actions実行履歴とDB migration履歴を照合し、ステージングで管理操作。影響：未適用なら管理機能が失敗し得る。Claude指示：適用済み／未適用／不明を証拠で分類し、安全な反映・復旧手順を提示。本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番整合未確認**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：本番フロント・DB・Edge Functionの稼働版は未照合。再現計画：ステージングで問い合わせ送信→受付番号・案件・通知を突合し、通信断と連打も検証。影響：版不一致なら受付失敗や重複登録の可能性。Claude指示：デプロイ版照合、入力保持、送信中disabled、冪等性と回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：88行で `await repo!.lessons.setStudentKana(...)`、97行のdisabled条件は元のふりがなとの一致のみで、処理中制御と局所catchが見当たらない。再現計画：通信断・高遅延中に保存を連打。影響：失敗通知不足、重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：47行の `await repo.setTeacherStatus(...)` に対し局所catch・busy制御がない既知の状態変更フロー。再現計画：通信断・遅延中の承認／公開切替連打。影響：状態誤認、重複要求。Claude指示：処理中disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位外の未解決課題を継承**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更時の例外処理）、予約認証の氏名部分一致希望と現行仕様の差（本人誤認・総当たり防止の検討が必要）、添付撤廃希望と `docs/admin/ADMIN_UX_PLAN.md` 42行の「添付ファイルは残す」という記載の矛盾。料金・納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・スマホ/PC導線・アクセシビリティ・セキュリティ・テスト不足は継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。再現手順は実施済みの結果ではなく検証計画。今回の静的差分なしは正常稼働の保証ではない。本体コード・main・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 06:16 JST）

**新規の問題なし（今回の静的監査範囲）。新規0／継続5／解消0。** GitHub compareで前回05:22のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在のmainが **identical（追加0コミット・変更0ファイル）** と確認。最新mainの `CLAUDE.md`、`templates/core/template.js`、`frontend/tests/webTemplates.test.mjs`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`.github/workflows/supabase-deploy.yml` を取得して再照合。既存監査ファイルのSHAも取得して継承。静的な差分なしは本番動作保証ではない。

### 重要度上位5件（根拠・再現計画・影響・Claude向け修正指示・文面）

1. **TPL-001｜高・継続／コード確認済み、実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`。根拠：注文フォームで `showDone(deliver(...))` が呼ばれ、`showDone` は送信の確認をせず `opts.onDone(values)` を実行する。既知のショップ側 `onDone` はカートを消去し、正式版の表示には「ご注文を受け付けました」がある。再現計画：正式版mailto注文→メール送信せずキャンセル→カートと完了表示を確認。影響：受付誤認、注文情報喪失。Claude指示：mailto起動と受付完了を分離、カート保持、注文内容コピーと再試行、キャンセル・メールアプリ未設定・二重操作のテスト。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」販売フラグはfalseで、本番障害とは断定しない。
2. **OPS-001｜最優先・継続／本番適用未確認**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：デプロイworkflowは手動起動設定だが、本番migration適用履歴の証拠は未取得。再現計画：Actionsの成功履歴とDB migration履歴を照合し、ステージングで管理操作。影響：未適用の場合は管理機能が失敗し得る。Claude指示：適用済み・未適用・不明を証跡で分け、安全な反映・復旧手順を提示し、本番は承認なしに変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番整合未確認**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：本番のDB・Edge Function・フロントのバージョン一致は未検証。再現計画：ステージングで送信し受付番号・案件・通知を照合、通信断・連打も試す。影響：版不一致時に受付失敗・重複の可能性。Claude指示：版照合、入力保持、二重送信防止、回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがなフォームで `await repo!.lessons.setStudentKana(...)` の後に成功メッセージ・reloadがあり、局所catchと保存中disabledがない。再現計画：通信断・遅延中に保存連打。影響：失敗通知不足・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`act` が `await repo.setTeacherStatus(...)` の直後にreloadする一方、局所catch・busy制御がない。再現計画：通信断・遅延中に承認／公開切替を連打。影響：状態誤認・重複要求。Claude指示：処理中disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位外の未解決課題を継承**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約認証の氏名部分一致希望と現行フルネーム照合仕様差（`LESSON_BOOKING_DESIGN.md`。本人誤認・総当たり防止要検討）、添付機能撤廃希望と管理仕様の添付維持の矛盾（`ADMIN_UX_PLAN.md`）。料金・納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・スマホ/PC導線・アクセシビリティ・セキュリティ・テスト不足は継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。再現手順は実施済みでなく検証計画。main・本体コード・他ファイル・本番環境・PR状態を変更しない。

---

## 最新監査サマリー（2026-12-04 05:22 JST）

**新規の問題なし（静的確認範囲）。新規0／継続5／解消0。** 前回04:23のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在のmainをGitHub compareで照合し、**identical／追加0コミット／変更0ファイル**。監査ファイルをblob SHA `9be057badc4580f73b518f81ada56c89cd96f759` で読み、`CLAUDE.md`、`templates/core/template.js`、生徒・講師管理コード、予約・管理仕様、Supabase migration・Edge Function・問い合わせ画面、テンプレート販売仕様・テストを照合。既知の問題は修正された証拠がなく継続扱い。以下の再現手順は未実施の検証計画。

### 重要度上位5件（確認／推測、対象・根拠・再現・影響・Claude向け指示・文面）

1. **TPL-001｜高・継続／コード確認済み・実機未検証**。対象：`templates/core/template.js`、`frontend/tests/webTemplates.test.mjs`。根拠：正式版の`mailto:`起動後、送信完了を検証せず注文完了コールバックがカートを消去する構造。再現計画：正式版注文でメールを送信せず閉じ、受付表示とカートを確認。影響：受付誤認・注文内容消失。Claude指示：メールアプリ起動と受付完了を分離し、注文内容保持・コピー・再試行導線を追加、キャンセル／未設定／連打テストを実装。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」販売フラグ無効のため本番障害は未確認。
2. **OPS-001｜最優先・継続／本番適用は推測禁止・要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：migrationとデプロイ設定は確認できるが本番DB適用履歴は未取得。再現計画：Actions成功履歴と本番migration履歴の読み取り照合、ステージング管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用／未適用／不明を証跡で区別し、安全な反映・復旧計画を示す。本番変更は別途承認。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番整合は未確認**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：フロント・DB・Edge Functionの本番稼働版を照合できていない。再現計画：ステージング問い合わせ→受付番号・案件・通知の照合、通信断・連打。影響：版不一致時の受付失敗・重複の可能性。Claude指示：版照合と入力保持・二重送信防止・回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／既知コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`。根拠：ふりがな保存処理の局所catch・busy制御不足。再現計画：通信断・高遅延時の保存連打。影響：失敗の見落とし・重複要求。Claude指示：try/catch/finally、処理中disabled、role=alert、入力保持、成功時のみ再取得、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／既知コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`。根拠：講師承認・公開変更処理の局所catch・busy制御不足。再現計画：通信断・遅延中の承認／公開切替連打。影響：状態誤認・重複要求。Claude指示：busy制御・失敗通知・審査メモ保持・成功時のみ再取得・状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位5件外の未解決引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約認証の氏名部分一致希望とフルネーム照合仕様差（本人誤認・総当たり対策の要検討）、添付撤廃希望と管理仕様の添付維持の矛盾。料金・納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・スマホ/PC導線・アクセシビリティ・セキュリティ・テスト不足も継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E。今回の「新規の問題なし」は正常稼働の保証ではない。main・本体コード・他ファイル・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 04:23 JST）

**新規の問題なし（静的コード・文書の確認範囲）。新規0／継続5／解消0。** 前回03:22のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と最新mainのGitHub compare結果は **identical／追加0コミット／変更0ファイル**。監査ファイルを現在のblob SHAで取得し、`CLAUDE.md`、`templates/core/template.js`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`.github/workflows/supabase-deploy.yml`、`docs/decisions/0006-web-templates-20261203.md`、`frontend/tests/webTemplates.test.mjs` をmainから取得。主要blob SHAは前回と一致。変更がないため新規問題を検出しなかったが、正常稼働の保証ではない。

### 重要度上位5件

1. **TPL-001｜高・継続／コード確認済み・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`。根拠：`deliver()` は `mailto:` を起動し、注文完了コールバック `onDone` は `cart={}` と保存を実行する。送信完了を確認する仕組みはない。再現計画：正式版注文からメール作成→未送信キャンセル→完了画面とカートを確認。影響：未送信でも注文受付と誤認し入力喪失。Claude指示：メール起動と受付完了を分離、カート保持、注文内容コピー・再試行、キャンセル・未設定・連打のテスト追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認し、送信してください。現時点では注文受付は確認されていません。」販売フラグ無効につき本番販売障害は未確認。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：デプロイ定義は存在するが本番DB migration履歴の証跡なし。再現計画：Actions実行成功SHAと本番DB migration履歴を読み取り照合、ステージングで管理操作。影響：未適用なら管理機能が失敗し得る。Claude指示：適用有無を証跡で分類し、安全な反映順・復旧手順を提示。本番変更は承認後。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：公開フロント・Edge Function・DBの本番適用版は未照合。再現計画：ステージング問い合わせ→受付番号・案件・通知を照合、通信断と連打を確認。影響：版不一致なら受付不能・重複の可能性。Claude指示：デプロイ版を照合し、入力保持・二重送信防止・回帰テスト追加。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の局所catch・busy制御不足が前回と同じコード。再現計画：通信断・遅延中の保存連打。影響：保存失敗の見落とし、重複要求。Claude指示：try/catch/finally・disabled・role=alert・入力保持・成功時のみ再取得、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：講師承認・公開変更の局所catch・busy制御不足が前回と同じコード。再現計画：通信断・高遅延で承認・公開切替を連打。影響：重複要求・公開状態の誤認。Claude指示：処理中disabled・失敗通知・審査メモ保持・成功時のみ再取得・状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位5件外の未解決引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約認証の部分一致希望とフルネーム照合仕様差（本人誤認・総当たり防止の検討）、添付機能撤廃希望と管理仕様書の添付維持の矛盾。料金・納期・JPY/USD・6言語・通知・メール・予約・Appleカレンダー・アクセシビリティ・セキュリティ・テスト不足も継続監視。旧BUS-001はコード上解消、本番稼働は未検証。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2Eテスト。上記再現手順は未実施の検証計画。main・本体コード・本番環境・PRは変更しない。

---

## 最新監査サマリー（2026-12-04 03:22 JST）

**新規の問題なし（今回の静的確認範囲）。新規0／継続5／解消0。** 前回02:17のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在のmainをGitHub compareで比較し、**identical・追加0コミット・変更0ファイル**を確認。監査ファイルをSHA付きで取得し、`CLAUDE.md`、`templates/core/template.js`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`.github/workflows/supabase-deploy.yml`、`docs/decisions/0006-web-templates-20261203.md`、`frontend/tests/webTemplates.test.mjs` をmainから再取得。対象blob SHAは前回記録と一致。以下の再現手順は**未実施の検証計画**であり、本番不具合を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude向け修正指示・文面）

1. **TPL-001｜高・継続／コード確認済み、実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`。根拠：mailto起動後の注文完了コールバックとカート消去が未分離の既知実装は不変。再現：正式版の注文→メール作成を送信せずキャンセル→完了表示とカート内容を確認。影響：未送信でも注文受付と誤認、入力喪失。Claude指示：mailto起動を受付成功と扱わずカートを保持し、コピー・再試行導線、キャンセル／メール未設定／連打テストを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認し、送信してください。現時点では注文受付は確認されていません。」販売フラグ無効につき本番販売障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：workflow設定は既知だが、本番migration適用履歴は未取得。再現：Actions成功履歴と本番DB migration履歴の照合、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済み／未適用を証跡で判定し、反映順と復旧手順を提示。本番変更は承認後のみ。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：公開フロント・DB・Edge Functionの本番版整合が未確認。再現：ステージング問い合わせ送信→受付番号・DB案件・通知を照合、通信断と連打を検証。影響：版不一致なら受付不能・二重登録の可能性。Claude指示：デプロイ版を証跡照合、入力保持・二重送信防止・回帰テストを追加。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の局所catch・busy制御不足が前回から不変。再現：通信断・高遅延時に保存連打。影響：重複要求・保存失敗の見落とし。Claude指示：try/catch/finally、処理中disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：講師承認・公開変更の局所catch・busy制御不足が前回から不変。再現：通信断・高遅延で承認・公開切替を連打。影響：重複要求・公開状態の誤認。Claude指示：処理中disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位5件外の未解決引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更時の例外処理）、予約認証の氏名部分一致希望と`LESSON_BOOKING_DESIGN.md`のフルネーム照合の仕様差（本人誤認・総当たり防止要検討）、添付機能撤廃希望と`ADMIN_UX_PLAN.md`の添付維持仕様差。料金・納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・アクセシビリティ・セキュリティ・テスト不足は引き続き監視し、未検証を解消扱いしない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2Eテスト。今回の「新規の問題なし」は正常稼働の保証ではない。監査対象はmain、書込先は本監査ファイルのみ。main・本体コード・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 02:17 JST）

**新規の問題なし（今回の確認範囲）。新規0／継続5／解消0。** 前回01:16のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と最新mainをGitHub compareで比較：**identical、追加0コミット、変更0ファイル**。監査ファイルをblob SHA `c5b234a9d7e561415f2de97741c0935a7ed88453` で取得し、`CLAUDE.md`、`templates/core/template.js`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`.github/workflows/supabase-deploy.yml`、`docs/decisions/0006-web-templates-20261203.md`、`frontend/tests/webTemplates.test.mjs` をmainから再取得。主要ファイルのblob SHAは前回監査記録と一致。**以下の再現手順は未実施の検証計画**であり、公開・プレビューの実操作、本番DB・Stripe・メール・Appleカレンダー、ビルド・E2Eは未検証。

### 重要度上位5件

1. **TPL-001｜高・継続／コード確認済み、実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`。根拠：`deliver()` のmailto起動は送信確認を返さず、注文完了コールバックがカートを消去する既知の構造は不変。再現：正式版で注文→メール作成画面を送信せずキャンセル→完了表示・カートを確認。影響：未送信の受付誤認、注文内容喪失。Claude修正指示：メール起動と受付成功を分離し、送信確認できない限りカートを保持、コピー・再試行を提供。キャンセル／メール未設定／連打のテスト追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認し、送信してください。現時点では注文受付は確認されていません。」販売フラグfalseのため本番販売障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：手動デプロイ設定を確認したが本番migration適用履歴の証跡は未取得。再現：Actionsの成功履歴とSupabase migration履歴を照合しステージング管理操作を検証。影響：未適用なら管理操作が失敗し得る。Claude指示：適用状況を証跡で分類し、安全な反映順と復旧手順を示す。無断本番変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：公開フロント・DB・Edge Functionの本番版整合未確認。再現：ステージング送信→受付番号・DB案件・通知の一致、通信断・連打を検証。影響：版不一致なら受付失敗・二重登録の可能性。Claude指示：デプロイ版を照合し入力保持・二重送信防止・回帰テストを追加。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存のawaitに局所catch・busy制御不足の既知箇所が不変。再現：通信断・高遅延時に保存を連打。影響：重複要求、失敗の見落とし。Claude指示：try/catch/finally、disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：講師状態変更のawaitに局所catch・busy制御不足の既知箇所が不変。再現：通信断・高遅延時に承認・公開切替を連打。影響：重複要求・状態誤認。Claude指示：処理中disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位5件外の未解決引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、氏名部分一致希望と`LESSON_BOOKING_DESIGN.md`のフルネーム照合仕様差（本人誤認・総当たりリスクの評価が必要）、添付撤廃希望と`ADMIN_UX_PLAN.md`の添付維持仕様差。料金・納期・JPY/USD・多言語・通知・予約・Appleカレンダー・アクセシビリティ・セキュリティ・テスト不足は継続監視する。新規問題なしは今回の静的確認範囲に限る。**本体コード・main・本番環境・PR状態は変更しない。**

---

## 最新監査サマリー（2026-12-04 01:16 JST）

**新規の問題なし（今回の確認範囲）。新規0／継続5／解消0。** 最新main `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac`。前回00:15のmainとのGitHub compareは **identical／追加0コミット／変更0ファイル**。監査ブランチの既存ファイルをSHA付きで取得し、`CLAUDE.md`、`templates/core/template.js`、`frontend/tests/webTemplates.test.mjs`、`docs/decisions/0006-web-templates-20261203.md`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md`、`.github/workflows/supabase-deploy.yml` をmainから再取得し、既知blob SHAが不変であることを確認。PR #91 はopen・未マージ。以下の再現手順は**未実施の検証計画**である。

### 重要度上位5件（新規／継続／解消、根拠、再現、影響、Claude向け指示、文面）

1. **TPL-001｜高・継続／コード確認済み・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`、182行付近・674〜684行付近）、`frontend/tests/webTemplates.test.mjs`。根拠：メールアプリ起動（mailto）と注文完了コールバックによるカート消去が分離されておらず、未送信でも受付済み表示になり得る。再現：正式版で注文→メール作成画面を送信せず閉じる→受付表示とカートを確認。影響：受付誤認・注文内容喪失。Claude指示：メール起動は送信・受付成功とみなさず、送信確認不可ならカート保持、コピー・再試行導線を追加。キャンセル／メール未設定／連打の回帰テストを作る。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」販売フラグfalseのため本番販売障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`、10行の手動起動設定）。根拠：本番migration適用履歴未照合。今回Actions runs APIの直接取得はコネクタで400となり、成功・失敗は不明。再現：GitHub Actions履歴・Supabase migration履歴を照合、ステージング管理操作。影響：未適用時に管理操作が失敗し得る。Claude指示：本番適用有無を証跡で判定、反映順・復旧手順を整理。承認なく本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：本番DB・Edge Function・公開フロントの版整合を確認できていない。再現：ステージングで問い合わせ送信→受付番号・DB案件・通知を突合し、通信断・連打も試す。影響：版不一致なら受付失敗・二重登録の可能性。Claude指示：デプロイ版の証跡取得、入力保持、送信中の再操作禁止、回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、88〜97行）。根拠：`setStudentKana` のawaitに局所catch・保存中disabled制御がない。再現：通信断・高遅延でふりがな保存を連打。影響：失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、47行・147行付近）。根拠：`setTeacherStatus` のawaitに局所catch・busy制御がない。再現：通信断・高遅延で講師承認・公開切替を連打。影響：重複要求・状態誤認。Claude指示：処理中disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**上位5件外の未解決引継ぎ**：UX-008（講師0人時のトップと専用検索UI不統一）、UX-001（生徒状態変更の例外処理）、部分氏名認証希望と`LESSON_BOOKING_DESIGN.md`のフルネーム照合仕様差（本人誤認・総当たり対策が必要）、添付撤廃希望と`ADMIN_UX_PLAN.md`42行の添付維持仕様差。料金・納期・JPY/USD・多言語・通知・メール・予約・Appleカレンダー・アクセシビリティ・セキュリティ・テスト不足は継続監視し、仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行成功、ビルド・E2E。静的監査での「新規の問題なし」は正常稼働の保証ではない。変更対象は本監査ファイルのみ。main・本体コード・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-04 00:15 JST）

**新規の問題なし（今回の静的監査で追加発見なし）。新規0／継続5／解消0（重要度上位5件）。** 前回23:19のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在mainをGitHub compareで照合し、**identical・追加0コミット・変更0ファイル**。監査用ファイルの現行SHAを取得し、`CLAUDE.md`、`templates/core/template.js`、`docs/decisions/0006-web-templates-20261203.md`、`frontend/tests/webTemplates.test.mjs`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md` をmainから再取得。既知の対象コードのblob SHAは前回記録と一致。以下の再現は**実施済みではなく検証手順**。

### 重要度上位5件

1. **TPL-001｜高・継続／コード確認済み・実機未検証**。対象：`templates/core/template.js`（blob `f0a2d39c`）、`frontend/tests/webTemplates.test.mjs`。根拠：正式版のmailto起動後に完了扱いとなり、ショップのカートを空にする既知処理が不変。再現：正式版の注文をメールアプリへ渡し、送信せずキャンセルして完了表示・カートを確認。影響：注文未送信でも受付誤認、カート喪失。Claude修正指示：mailto起動とサーバー受付確定を分離し、送信確認できない限りカートを保持。注文内容コピー・再試行を提供し、キャンセル／未設定／連打のE2Eを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認し、送信してください。現時点では注文受付は確認されていません。」販売開始フラグfalseのため本番販売障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration履歴とActions成功証跡は未照合。検証：Actions実行履歴・DB migration履歴・ステージング管理操作を突合。影響：未適用なら管理操作が失敗する可能性。Claude修正指示：適用済み／未適用を証跡で分類し、安全な適用順と復旧策を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：公開フロント・DB・Edge Functionの本番版整合は未照合。検証：ステージング問い合わせ送信で受付番号・案件・通知・通信断・二重送信を照合。影響：不整合なら受付不能の可能性。Claude修正指示：版整合の証跡取得、失敗時入力保持、二重送信抑止、回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の`setStudentKana`で局所catch・busy制御不足の既知箇所が不変。再現：通信断・遅延中に保存連打。影響：重複要求、失敗の見落とし。Claude修正指示：try/catch/finally、disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`act`の`setTeacherStatus` awaitに局所catch・busy制御がなく、前回から不変。再現：通信断・遅延中に講師承認・公開切替を連打。影響：重複要求、状態誤認。Claude修正指示：処理中の操作禁止、エラー通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外未解決を引継ぎ**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、予約氏名の部分一致希望と`LESSON_BOOKING_DESIGN.md`のフルネーム照合仕様差（誤認・総当たり対策必要）、添付撤廃希望と`ADMIN_UX_PLAN.md`の添付維持仕様差。料金・納期・円/USD・多言語・通知・メール・予約・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足も継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions履歴、ビルド・E2E実行。静的監査の「新規の問題なし」は正常稼働の保証ではない。本体コード・main・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-03 23:19 JST）

**新規の問題なし（今回の静的監査で追加発見なし）。新規0／継続5／解消0（上位5件）。** 前回22:20のmain `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` と現在のmainは同一（GitHub compare: identical、追加0コミット・変更0ファイル）。`CLAUDE.md`、決定記録 `docs/decisions/0006-web-templates-20261203.md`、`templates/core/template.js`、`frontend/tests/webTemplates.test.mjs`、`frontend/src/admin/lessons/StudentDetailView.tsx`、`frontend/src/admin/views/TeachersView.tsx`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/admin/ADMIN_UX_PLAN.md` を再取得。前回の監査記録を維持したまま追記する。

### 重要度上位5件（再現は未実施の検証手順）

1. **TPL-001｜高・継続／コード確認済み、実機未検証**。対象：`templates/core/template.js`、`frontend/tests/webTemplates.test.mjs`。根拠：正式版のmailto起動を受付完了と同等に扱い、ショップのカートを消去する処理が残る（前回と同じblob）。再現：正式版でmailto注文→メール作成画面をキャンセル→カートと完了表示を確認。影響：未送信注文の受付誤認、カート内容喪失。Claude指示：mailto起動と受付確定を分離し、未送信のカート・注文情報を維持。コピー・再試行を提供、キャンセル／メール未設定／二重操作のE2Eを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認し、送信してください。現時点では注文受付は確認されていません。」`0006`で販売開始フラグfalseを再確認。本番障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：本番migration履歴とデプロイ成功証跡が未照合。再現：Actions履歴・本番migration履歴の照合、ステージング管理操作。影響：未適用なら管理機能失敗の可能性。Claude指示：適用有無を証跡で分類し、反映順とロールバックを提案。無断本番変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：本番DB・Edge Function・フロントの版整合未確認。再現：ステージング問い合わせ送信→案件・受付番号・通知を照合し通信断・二重送信を検証。影響：版不一致なら受付失敗の可能性。Claude指示：本番版の照合、送信中の操作制限、入力保持、回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba8f520d3d55392ade391e1f6a419378bc`、88行付近）。根拠：`setStudentKana` のawaitに局所catch・busy制御不足。再現：通信断・高遅延中に保存を連打。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、disabled、role=alert、入力保持、成功時のみ再取得、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a920c681b798dde1d8c15a834d6d2d0c7`、47行付近）。根拠：`setTeacherStatus` のawaitに局所catch・busy制御不足。再現：通信断・高遅延中に講師承認・公開切替を連打。影響：状態誤認・重複要求。Claude指示：busy/disabled、エラー通知、審査メモ保持、成功時のみ再取得、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外の未解決課題も維持**：UX-008（講師0人時の検索UI不統一）、UX-001（生徒状態変更の例外処理）、氏名部分一致希望と`LESSON_BOOKING_DESIGN.md`のフルネーム照合（8行、本人誤認・総当たり防止要検討）、添付撤廃希望と`ADMIN_UX_PLAN.md`の添付維持（42行）の仕様差。料金・納期・円/USD・多言語・通知・メール・予約・Apple CalDAV・アクセシビリティ・セキュリティ・テストは継続監視。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2E実行。新規問題なしは今回確認できた静的範囲の判断であり、全機能の正常動作を保証しない。本体コード・main・本番環境・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-03 22:20 JST）

**新規の問題なし（今回の静的監査で追加発見なし）。新規0／継続5／解消0（上位5件）。** 前回21:20監査の対象main `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac`（今回GitHubブランチAPIで厳密なSHAを取得）と現在のmainは同じ。前回報告で記録した6コミット・16ファイルの差分（基点 `f3fbea436c67445dbd0ecf76609bbffdf160c0a3`）を再確認した。したがって前回からの新たなコード変更は確認されない。監査ファイルの直前版と `CLAUDE.md`、`docs/decisions/0006-web-templates-20261203.md`、`templates/core/template.js`、`templates/README.md`、`frontend/tests/webTemplates.test.mjs` を再取得。テンプレート共通エンジンのblobは `f0a2d39c07d344d0241a2682063836a7a0faab43`。以下の「再現」は実施済みでなく、実機での検証計画。

### 重要度上位5件

1. **TPL-001｜高・継続／コード確認済み、実機未検証**。対象：`templates/core/template.js`（180–184、342–356、674–685行）、`frontend/tests/webTemplates.test.mjs`。根拠：正式版 `mailto` は `window.location.href` 設定のみで `"mailto"` を返す。共通 `showDone` が `onDone` を呼び、ショップ側で `cart={}` と保存する。メール送信・受信の確認なしで注文情報を消し、`orderDoneProd` に「ご注文を受け付けました」がある。再現：正式版の送信先をmailtoに設定→商品をカートに入れて注文→メール作成画面をキャンセル／メールアプリ未設定で戻る→カートと表示を確認。影響：未送信なのに受付完了と誤認し、再注文の内容も失われる可能性。Claude指示：メール起動と受付を分離し、送信未確認ではカートを維持。注文内容コピー・再試行・未送信説明を設け、サーバー受付なら受付応答確認後だけ完了にする。mailtoキャンセル・アプリ未設定・二重操作のE2Eを追加。文面：前「ご注文を受け付けました」→後「メールアプリで注文内容を確認して送信してください。現時点では注文受付は確認されていません。」販売フラグはfalseであり、現時点の本番障害とは断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：過去のコード監査ではデプロイが手動起動であり、本番migration履歴と照合できていない。再現：Actionsの実行結果と本番DB migration履歴を照合し、ステージングで管理操作。影響：未適用時に管理機能が失敗する可能性。Claude指示：証跡で適用済み／未適用を分類、反映順・ロールバック案を提示。本番は承認なく変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別のDB migration、Edge Function、フロントの本番バージョンの一致は未確認。再現：ステージング送信→受付番号・案件・通知を照合し、通信断・二重送信を検証。影響：版不一致なら受付失敗の可能性。Claude指示：バージョン照合、失敗時の入力保持、送信中無効化、重複防止の回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／過去コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（既知blob `5a180bba`）。根拠：`setStudentKana` 直接awaitに局所catch・busy制御がない（前回までの静的確認）。今回main差分にこのファイルは含まれない。再現：通信断・高遅延時にふりがな保存を連打。影響：失敗見落とし、重複要求。Claude指示：try/catch/finally、処理中無効化、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／過去コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（既知blob `ab64c01a`）。根拠：`setTeacherStatus` 直接awaitに局所catch・busy制御がない（前回までの静的確認）。今回main差分にこのファイルは含まれない。再現：通信断・高遅延時に承認・公開切替を連打。影響：状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外未解決を保持**：UX-008（掲載講師0人時のトップと検索ページの空状態不統一）、UX-001（生徒状態変更の例外処理）、レッスン予約の氏名部分一致希望と既存フルネーム照合仕様の差（本人誤認・総当たり対策必須）、添付機能撤廃希望と管理UX文書の維持仕様の差。料金・納期・円/USD・多言語・通知・メール・予約・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。新しいテンプレートは正式販売前（`templateSales.open=false`）。`frontend/tests/webTemplates.test.mjs` は生成物と静的条件の検査を持つが、メールキャンセルの動作テストは確認できない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions成功履歴、ビルド・E2E実行。コード上のリスクを本番障害と断定しない。変更対象は監査用Markdownのみ。main・本体コード・本番・PR状態は変更しない。

---

## 最新監査サマリー（2026-12-03 21:20 JST）

**新規1／継続4／解消0（重要度上位5件）。** 前回20:16のmain `f3fbea436c67445dbd0ecf76609bbffdf160c0a3` から **6コミット・16ファイル変更**（GitHub compare）。今回の変更はテンプレート3種類のコンテンツ・CSS・共通フォーム/ショップエンジンの拡充、説明書・テスト・画像更新。最新mainの関連ファイルを再取得し、既知の講師検索・管理・予約仕様ファイルのblob SHAが前回と一致することを確認した。最新mainの厳密な先頭SHAはこのcompare応答に含まれず未取得。**新規問題あり**（テンプレート正式版の注文受付誤認）。

### 重要度上位5件（確認済み／要検証を区別）

1. **TPL-001｜高・新規／コード確認済み、実機未検証**。対象：`templates/core/template.js`（main blob `f0a2d39c`、特に176–194、329–356、645–689行）、`templates/README.md`、`frontend/tests/webTemplates.test.mjs`。根拠：正式版 `forms.method="mailto"` は `window.location.href="mailto:..."` を設定しただけで `"mailto"` を返し、直後に完了画面へ遷移する。注文フォームの `onDone` はカートを即座に空にする。メールアプリの起動・送信・相手側受信は確認できず、利用者がメールを送らず閉じても注文が処理されたように見える。新しいテストは静的構造・設定を確認するが、メール送信キャンセル・未設定メールアプリを検証していない。再現計画（未実施）：正式版生成→購入者設定を `mailto` と送信先に変更→ショップで商品をカートへ→注文確認→「送信」→メール作成をキャンセル、またはメールクライアント未設定環境で操作→画面表示とカート保持を確認。影響：注文の未送信、購入者・店舗の受付誤認、カート消失。Claude指示：`mailto` 起動を受付完了扱いしない。注文内容・受付番号を画面に残し、利用者がメールアプリで**送信ボタンを押す必要**があることを明示。未送信時に注文を再開・内容コピーできるようにし、送信結果が確認できない限りカートを消さない。サーバー受付方式ではレスポンス/受付IDの検証後にのみ完了を表示。デモと正式版の文言を区別し、キャンセル・アプリ未設定・二重クリックのE2Eを追加。文面：前「メールアプリが開き、入力内容が本文に入ります。内容を確認して送信してください。」→後「メールアプリで注文内容を確認し、送信してください。この画面では注文はまだ受け付けられていません。メールアプリが開かない場合は注文内容をコピーしてお送りください。」※送信済みの検証はできないため断定しない。
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：デプロイworkflowと本番migration履歴を未照合。再現・検証：Actions成功履歴と本番migration履歴を照合しステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用状態を証跡で判定、反映順・ロールバック案提示、本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DB・Edge Function・公開フロントの本番版整合が未確認。再現・検証：ステージングで送信→受付番号・案件・通知を照合（未実施）。影響：不整合なら問い合わせ受付不能の可能性。Claude指示：版整合・二重送信・通信断・入力保持テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存時の `setStudentKana` 直接await、局所catch・busy制御不足（既知、main blob不変）。再現計画：通信断・遅延時に保存連打。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy、disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus` 直接await、局所catch・busy制御不足（既知、main blob不変）。再現計画：通信断・遅延中の承認・公開変更連打。影響：公開状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外・継続**：UX-008（講師0人時のトップと検索専用ページの空状態不統一、関連2ファイルのSHA不変）、UX-001（生徒状態変更の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md` のフルネーム照合と部分一致希望（認証誤認・総当たり対策が必要）、`docs/admin/ADMIN_UX_PLAN.md` の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・予約・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は引き続き監視。テンプレートは販売フラグfalse、販売・配布準備中であり、TPL-001は**将来の正式版を有効化した際の不具合**として扱い、現在の本番障害とは断定しない。

**未検証**：公開・プレビューの実画面操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・E2Eテスト。実行していない再現手順は検証計画。変更対象はこの監査ファイルのみ。本体コード・main・PRは変更・マージしない。

---

## 最新監査サマリー（2026-12-03 20:16 JST）

**新規の問題なし（今回の静的コード確認範囲）。新規0／継続5／解消0。** 前回19:20のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` から **2コミット・25ファイル変更**。最新main `f3fbea436c67445dbd0ecf76609bbffdf160c0a3`。GitHub compareで差分確認。前回の「変更なし」と異なり、Web・AI事業とHTMLテンプレート体験版の実装が追加された。主な差分：`docs/decisions/0006-web-templates-20261203.md`、`frontend/src/app/[locale]/business/web/templates/page.tsx`、`frontend/src/data/webTemplates.ts`、`templates/core/template.js`、`templates/build.mjs`、`frontend/scripts/postbuild.mjs`、`frontend/tests/webTemplates.test.mjs`、CI。今回の確認で、販売フラグ`false`、体験版の`noindex`生成、デモの送信非実施、CIの生成物検査をコード上確認。ただし実際のCI実行成功、公開・プレビューの描画、各端末の操作は未確認。新機能を「本番稼働済み」とは判定しない。

### 重要度上位5件（根拠・再現・影響・Claude向け修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で準備中表示、専用ページは0人でも検索操作を表示。今回のmain差分に両ファイルなし。再現：公開講師0人の状態でトップと専用ページをスマホ/PCで比較（未実施）。影響：結果0件が確定している無駄操作。Claude指示：0人時は共通空状態＋講師登録・SONARIAレッスンへの導線に統一。1人以上の検索・URLクエリ・キーボード操作を保持し、0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：以前確認した手動`workflow_dispatch`と、本番migration適用履歴未照合。今回のmain差分に対象なし。再現：Actions成功履歴と本番migration履歴を照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用状態を証跡で分類し、反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DBのcontact種別追加に対し本番DB・Edge Function・公開フロントの版整合未確認。今回のmain差分に対象なし。再現：ステージング送信で受付番号・案件・通知を照合（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：`setStudentKana`直接awaitで局所catch・busy制御なし。今回もコードを再取得し同じ処理を確認。再現：通信断・高遅延中に保存を連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接await、局所catch・busy制御なし。今回もコードを再取得し同じ処理を確認。再現：通信断・高遅延中に承認・公開変更を連打（未実施）。影響：状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**今回の追加変更に対する注意（新規障害の断定ではない）**：`templates/core/template.js` の体験版フォームは「送信完了（デモ）」表示で実送信しない設計、正式版は送信先未設定で送信不能。配布商品化時は正式版の接続設定・エラー処理・個人情報保護・決済の別途検証が必要。`frontend/tests/webTemplates.test.mjs`は静的構造・生成結果を確認するが、スマホ実操作・フォーム操作のE2E・視覚回帰の成功は確認していない。公開前に日英2言語、3デザイン×5ページ、幅320/375/768/1440px、キーボード・フォーカス・フォーム・カート・予約・noindex・外部通信を検証。今回の新規仕様`0006`ではWeb・AI事業のテンプレート販売準備を認めつつ、販売開始は明示的に禁止しているため、過去の「Web/DXは紹介のみ」方針からの**承認済み仕様変更**として扱い、矛盾と誤認しない。

**枠外継続**：UX-001（生徒の状態変更の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`のフルネーム照合と部分一致希望（本人誤認・総当たり対策が必要）、`docs/admin/ADMIN_UX_PLAN.md`の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。再現手順は検証計画であり本番障害の断定ではない。本体コード・main・本番環境・PR状態は変更しない。

---

# SONARIA｜UX・デバッグ・ホスピタリティ監査（最新版）

## 最新監査サマリー（2026-12-03 19:20 JST）

**新規の問題なし（静的コード・仕様の確認範囲）。新規0／継続5／解消0。** 前回18:21のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し、`identical`（追加コミット0、変更ファイル0）。`CLAUDE.md`、講師検索2コンポーネント、生徒・講師管理コード、予約・管理UX仕様、問い合わせmigration、Supabaseデプロイworkflowを再取得。対象blob SHAは前回記録と一致。GitHub compareはidentical。公開・プレビュー画面は実操作未検証。以下の再現手順は未実施の検証計画であり、本番障害を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude向け修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で準備中表示、専用検索ページは検索UIを維持。再現：講師0人で両ページをスマホ/PC比較（未実施）。影響：検索結果0件が確定している無駄操作。Claude指示：0人時は共通空状態と講師登録・SONARIAレッスン導線、1人以上は検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`、本番migration適用履歴は未照合。再現：Actions成功履歴・本番migration履歴照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用状態を証跡で分類、反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DBのcontact種別追加はコード確認済みだが本番DB・Edge Function・公開フロントの版整合未確認。再現：ステージング送信→受付番号・案件・通知を照合（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版整合を証跡確認し、送信中無効化・入力保持・二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存で`setStudentKana`直接await、局所catch・busy制御なし。再現：通信断・高遅延中の保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接await、局所catch・busy制御なし。再現：通信断・高遅延中の承認・公開変更連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒の却下・アーカイブ・再有効化時の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合・失敗回数制限なしと部分一致希望（本人誤認・総当たり対策が必要）、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。変更対象は本監査ファイルのみ。main・本体コード・本番環境・PRの状態は変更しない。


---

# SONARIA｜UX・デバッグ・ホスピタリティ監査（最新版）

## 最新監査サマリー（2026-12-03 18:21 JST）

**新規の問題なし（静的コード・仕様の確認範囲）。新規0／継続5／解消0。** 前回17:14のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し、`identical`（追加コミット0、変更ファイル0）。`CLAUDE.md`、講師検索2コンポーネント、生徒・講師管理コード、予約・管理UX仕様、問い合わせmigration、Supabaseデプロイworkflowを再取得。対象blob SHAは前回記録と一致。以下の再現手順は未実施の検証計画であり、本番障害を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude向け修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で準備中表示、専用検索ページは検索UIを維持。再現：講師0人で両ページをスマホ/PC比較（未実施）。影響：検索結果0件が確定している無駄操作。Claude指示：0人時は共通空状態と講師登録・SONARIAレッスン導線、1人以上は検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`、本番migration適用履歴は未照合。再現：Actions成功履歴・本番migration履歴照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用状態を証跡で分類、反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DBのcontact種別追加はコード確認済みだが本番DB・Edge Function・公開フロントの版整合未確認。再現：ステージング送信→受付番号・案件・通知を照合（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版整合を証跡確認し、送信中無効化・入力保持・二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存で`setStudentKana`直接await、局所catch・busy制御なし。再現：通信断・高遅延中の保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接await、局所catch・busy制御なし。再現：通信断・高遅延中の承認・公開変更連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒の却下・アーカイブ・再有効化時の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合・失敗回数制限なしと部分一致希望（本人誤認・総当たり対策が必要）、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。変更対象は本監査ファイルのみ。main・本体コード・本番環境・PRの状態は変更しない。

---

## 最新監査サマリー（2026-12-03 17:14 JST）

**新規の問題なし（静的コード・仕様の確認範囲）。新規0／継続5／解消0。** 前回16:19のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し、`identical`（追加コミット0、変更ファイル0）。`CLAUDE.md` と講師検索2ファイル、生徒・講師管理、予約・管理UX仕様、問い合わせmigration、Supabaseデプロイworkflowを再取得し、既知blob SHAとの一致を確認した。以下の再現手順は未実施の検証計画であり、本番障害を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude向け修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で準備中表示へ切替、専用ページは検索UIを残す。再現：0人の状態で両画面をスマホ/PC比較（未実施）。影響：結果0件が確定している検索操作が発生。Claude指示：0人時の共通空状態と講師登録・レッスン導線、1人以上の検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`、本番migration適用履歴未照合。再現：Actionsと本番migration履歴照合、ステージング管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用状態を証跡付きで分類し反映順・ロールバックを提示。本番変更は承認制。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別DB制約変更は存在するが本番DB・Edge Function・フロントの版整合は未確認。再現：ステージング送信で受付番号・案件・通知を照合（未実施）。影響：版不整合なら受付不能の可能性。Claude指示：版照合、送信中無効化、入力保持、通信断・二重送信テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の`setStudentKana`直接await、局所catch・busy制御不足。再現：通信断・高遅延時の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接await、局所catch・busy制御不足。再現：通信断・高遅延時の承認/公開切替連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒の却下・アーカイブ・再有効化時の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合・失敗回数制限なしと部分一致希望（本人誤認・総当たり対策が必要）、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は引き続き監視し、確定仕様を独断変更しない。

**未検証**：公開/プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。変更対象は監査ファイルのみ。main・本体コード・本番環境・PRの状態は変更しない。

---

## 最新監査サマリー（2026-12-03 16:19 JST）

**新規の問題なし（確認できた静的コード・仕様の範囲）。新規0／継続5／解消0。** 前回15:14のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と現在mainをGitHub compareで照合し、`identical`（追加コミット0・変更ファイル0）。`CLAUDE.md`、講師検索2ファイル、生徒・講師管理、予約設計、管理UX設計、問い合わせmigration、Supabaseデプロイworkflowを再取得。関連blob SHAは前回記録と一致。PR #91 はopen。以下の再現手順は**未実施の検証計画**であり、本番障害を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で検索を準備中案内へ切り替えるが、専用ページは検索UIを維持。再現：掲載講師0人で両ページをスマホ/PC比較（未実施）。影響：結果が必ず0件となる無駄な検索操作。Claude指示：0人時は共通空状態と講師登録・SONARIAレッスン導線を表示し、1人以上では検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：deploy workflowは手動`workflow_dispatch`、本番migration履歴は未照合。再現：Actions実行履歴・本番migration履歴を照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用状態を証跡付きで分類し、反映順・ロールバックを提案。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：`contact`種別のDB制約変更が存在するが本番DB・Edge Function・公開フロントの版整合未確認。再現：ステージングから問い合わせを送信し受付番号・案件・通知を照合（未実施）。影響：不整合なら受付不能の可能性。Claude指示：デプロイ版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の`setStudentKana`直接awaitに局所catch・busy制御なし（前回のコード調査を継承、今回blob一致）。再現：通信断・高遅延中の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接awaitに局所catch・busy制御なし（前回のコード調査を継承、今回blob一致）。再現：通信断・高遅延中の承認/公開切替連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）はフルネーム照合・失敗回数制限なしと記載するが、部分一致希望と本人誤認・総当たり対策は未解決。`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）は添付維持と記載し、撤廃希望との相違が残る。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。今回の変更対象は監査ファイルのみ。main・本体・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 15:14 JST）

**新規の問題なし（確認できた静的コード・仕様の範囲）。新規0／継続5／解消0。** 前回14:20のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し `identical`（追加コミット0件、変更ファイル0件）。`CLAUDE.md`、講師検索2ファイル、生徒・講師管理、予約仕様、管理UX仕様、問い合わせmigration、Supabase deploy workflowを再取得し、既知のblob SHAと一致。PR #91 はopen。以下の再現手順は**未実施の検証計画**であり、本番障害を断定しない。

### 重要度上位5件（対象・根拠・再現・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で検索を準備中案内へ切り替えるが、専用ページは検索UIを維持。再現：掲載講師0人で両ページをスマホ/PC比較（未実施）。影響：結果が必ず0件となる無駄な検索操作。Claude指示：0人時は共通空状態と講師登録・SONARIAレッスン導線を表示し、1人以上では検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：deploy workflowは手動`workflow_dispatch`、本番migration履歴は未照合。再現：Actions実行履歴・本番migration履歴を照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用状態を証跡付きで分類し、反映順・ロールバックを提案。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：`contact`種別のDB制約変更が存在するが本番DB・Edge Function・公開フロントの版整合未確認。再現：ステージングから問い合わせを送信し受付番号・案件・通知を照合（未実施）。影響：不整合なら受付不能の可能性。Claude指示：デプロイ版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存の`setStudentKana`直接awaitに局所catch・busy制御なし。再現：通信断・高遅延中の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接awaitに局所catch・busy制御なし。再現：通信断・高遅延中の承認/公開切替連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）はフルネーム照合・失敗回数制限なしと記載するが、部分一致希望と本人誤認・総当たり対策は未解決。`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）は添付維持と記載し、撤廃希望との相違が残る。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。コード上のリスクを本番障害と断定しない。今回の変更対象は監査ファイルのみ。main・本体・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 14:20 JST）

**新規の問題なし（静的に確認できた範囲）。新規0／継続5／解消0。** 前回13:15のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と現在mainをcompareし `identical`、追加コミット0件・変更ファイル0件。今回 `CLAUDE.md`、講師検索2ファイル、生徒・講師管理コード、予約設計、管理UX設計、Supabaseデプロイworkflowを再取得。該当blob SHAは前回記録と一致。以下の再現手順は**未実施の検証計画**であり、稼働中の障害と断定しない。

### 優先度上位5件

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは講師0人時に準備中案内へ切替、専用ページは検索UIを残す。再現：公開講師0人でトップと専用ページをスマホ・PC比較（未実施）。影響：必ず0件になる検索の無駄操作。Claude指示：0人時は共通空状態と講師登録・レッスン導線、1人以上は検索・URLクエリ・キーボード操作を保持し0/1/複数件でテスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：デプロイworkflowは手動 `workflow_dispatch`。本番migration履歴は未照合。再現：Actions履歴と本番migrationを照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用状態の証跡・反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別migrationと本番DB・Edge Function・公開フロントの版整合が未確認。再現：ステージングで送信し受付番号・案件・通知を照合（未実施）。影響：版不一致なら問い合わせ受付不能の可能性。Claude指示：デプロイ版照合、送信中無効化、入力保持、通信断・二重送信の回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存時 `setStudentKana` を直接awaitし局所catch・busy制御がない。再現：通信断・遅延中の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`直接await、局所catch・busy制御なし。再現：通信断・遅延中の承認・公開切替連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒の却下・アーカイブ・再有効化時の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望（本人誤認・総当たりへの対策を要する）、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テストは継続監視し、確定仕様は独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。今回のコード静的監査は本番正常性を保証しない。変更対象はこの監査ファイルのみ。main・本体・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 13:15 JST）

**新規の問題なし（確認できるmainコード・仕様の範囲）。新規0／継続5／解消0。** 前回12:19のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と現在のmainをGitHub compareで照合し、`identical`（追加コミット0、変更ファイル0）。`CLAUDE.md`、講師検索、管理画面、生徒・講師状態変更、予約仕様、管理UX、Supabase migration、デプロイworkflowを再取得し、関連blob SHAが前回記録と一致した。再現手順は**未実施の検証計画**であり、本番障害の断定ではない。

### 重要度上位5件（対象・根拠・再現手順・影響・Claude向け修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは掲載講師0人で準備中案内へ切替、検索専用ページは検索UIを残す。再現：公開講師0人のデータで両ページをスマホ・PC比較（未実施）。影響：必ず0件となる検索の無駄操作。Claude指示：0人時の空状態を統一し、講師登録とSONARIAレッスンへの導線を設置。1人以上では検索・URLクエリ・キーボード操作を維持し0/1/複数件でテスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：デプロイworkflowは手動 `workflow_dispatch`。本番migration履歴未照合。再現：Actions履歴と本番migration履歴を照合しステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：証跡で適用状態を区別し、反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationに`contact`種別があるが、本番DB・Edge Function・フロントの版整合未確認。再現：ステージング送信後、受付番号・案件・通知を照合（未実施）。影響：不整合なら問い合わせ受付不能の可能性。Claude指示：版の照合、送信中無効化、入力保持、二重送信・通信断の回帰テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`）。根拠：ふりがな保存時`setStudentKana`を直接awaitし局所catch・busy制御なし。再現：通信断・遅延中の保存連打（未実施）。影響：保存失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`）。根拠：`setTeacherStatus`を直接awaitし局所catch・busy制御なし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒の却下・アーカイブ・再有効化の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望（部分一致を採用する場合は総当たり・曖昧一致による誤認証を防ぐ設計が必要）、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・通貨・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足を引き続き監視し、確定仕様は独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。今回の監査はコード・文書の静的確認であり、本番正常性を保証しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 12:19 JST）

**新規の問題なし（確認可能なmainコード・仕様の範囲）。新規0／継続5／解消0。** 前回11:19のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と今回mainをGitHub compareで比較し `identical`（追加コミット0件、変更ファイル0件）。`CLAUDE.md` と講師検索2ファイル、生徒・講師管理コード、予約・管理UX仕様、Supabase migration・デプロイworkflowを再取得し、前回のblob SHAと一致。以下の再現手順は**未実施の検証計画**。本番障害と断定しない。

### 重要度上位5件

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`、53・60行）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`、125・242行）。根拠：トップは講師0人時に検索を準備中案内に切り替えるが、専用検索ページでは検索操作が残る。再現：掲載講師0人でトップと検索専用ページをスマホ・PCで比較（未実施）。影響：必ず0件となる検索の無駄操作。Claude指示：0人時の空状態・講師登録／SONARIAレッスン導線を統一し、1人以上の場合は検索・URLクエリ・キーボード操作を維持。0/1/複数件で回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`、10行）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動 `workflow_dispatch`、本番migration適用履歴は未照合。再現：Actions履歴と本番migration履歴を照合しステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済・未適用を証跡で区分し、反映順・ロールバックを提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`、8行）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationに `contact` 種別があるが本番DB・Edge Function・フロントの版整合は未確認。再現：ステージング問い合わせ送信→受付番号・案件・通知を照合（未実施）。影響：不整合なら受付不能の可能性。Claude指示：版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、88行）。根拠：`setStudentKana`直接awaitに局所catch・busyなし。再現：通信断・遅延中に保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、47行）。根拠：`setTeacherStatus`直接awaitに局所catch・busyなし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化時の例外処理）。**仕様差**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`、8行）のフルネーム照合と部分一致希望・総当たり対策、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`、42行）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テストは継続監視。確定仕様を無断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。コード上のリスクを本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 11:19 JST）

**新規の問題なし（確認可能なmainコード・仕様の範囲）。新規0／継続5／解消0。** 前回10:21のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainのGitHub compare結果は `identical`（追加コミット0・変更ファイル0）。`CLAUDE.md` と講師検索2コンポーネント、生徒・講師管理コード、予約・管理UX仕様、Supabase migration・デプロイworkflowを再取得。関連blob SHAは前回と一致。以下の再現手順は未実施の検証計画であり、本番で発生した障害と断定しない。

### 重要度上位5件（対象・根拠・再現手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは講師0人で検索を準備中案内に置換、専用ページは検索・並べ替えUIを維持。再現：掲載講師0人で両画面をスマホ・PC比較（未実施）。影響：結果0件が確定した検索の無駄操作。Claude指示：0人時の空状態を統一、講師登録とSONARIAレッスンへの代替導線、1人以上の検索・URLクエリ・キーボード操作の回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`、本番migration履歴は未照合。再現：Actions成功履歴・本番migration履歴照合とステージング管理操作（未実施）。影響：未適用の場合に管理操作失敗の可能性。Claude指示：証跡で適用状態を区分し、反映順・ロールバック案を提示。本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別のmigrationは存在するが本番DB・Edge Function・フロントの版整合は未確認。再現：ステージング送信から受付番号・案件・通知を照合（未実施）。影響：版不整合なら受付不能の可能性。Claude指示：版の証跡照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：ふりがな保存の`setStudentKana`直接awaitに局所catch・busyなし。再現：通信断・遅延中に保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch・busyなし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望・総当たり対策、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様は無断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。コード上のリスクを本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 10:21 JST）

**新規の問題なし（GitHub mainの確認可能範囲）。新規0／継続5／解消0。** 前回09:16のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し `identical`、追加コミット0・変更ファイル0。CLAUDE.mdと講師検索2コンポーネント、生徒・講師管理コード、予約・管理UX仕様、Supabase migration・デプロイworkflowを再取得し、前回のblob SHAと一致。以下の再現手順は未実施の検証計画。変更がないことは本番動作の正常性を保証しない。

### 重要度上位5件（根拠・再現手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは公開講師0人で準備中表示、検索専用ページは0人でも絞り込み・並べ替えUIを表示。再現：掲載講師0人で両画面をスマホ・PC比較（未実施）。影響：検索しても必ず0件となる無駄操作。Claude指示：0人の空状態を統一し、講師登録とSONARIAレッスンへの導線を提供。1人以上は検索を維持し0/1/複数件・URLクエリ・キーボード操作をテスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`、本番migration適用履歴は未照合。再現：Actions成功履歴・本番migration履歴照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：証跡に基づき適用済/未適用を区分、反映順・ロールバック案を提示、本番無断変更禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DBのcontact種別追加はコード確認済みだが、本番DB・Edge Function・フロントの版整合は未確認。再現：ステージングで送信し受付番号・案件・通知を照合（未実施）。影響：不整合なら受付不能の可能性。Claude指示：版照合、送信中無効化、入力保持、重複送信・通信断テスト。文面：前「失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：ふりがな保存の`setStudentKana`直接await、局所catch・busyなし。再現：通信断・遅延中に保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：講師状態変更の`setTeacherStatus`直接await、局所catch・busyなし。再現：通信断・遅延中に承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、照合失敗回数制限・総当たり耐性の検討；`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。コード上のリスクを本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 09:16 JST）

**新規の問題なし（確認可能なmainコード・仕様の範囲）。新規0／継続5／解消0。** 前回08:15のmain HEAD `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで照合し、`identical`、追加コミット0・変更ファイル0。CLAUDE.md（blob `23c048a8`）、講師検索2コンポーネント、StudentDetailView、TeachersView、レッスン予約仕様、管理UX仕様、Supabase migration・deploy workflowを再取得し、前回記録のblob SHAと一致。GitHub Pagesの公開URLは取得を試みたがアクセス不可。再現手順は検証計画であり、実機で再現済みではない。

### 重要度上位5件（根拠・再現手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは講師0人時に準備中表示へ切替、専用検索ページは0人でも検索UIを表示する。再現：講師0人の状態でトップと検索ページをスマホ/PCで比較（未実施）。影響：結果が必ず0件になる無駄操作。Claude指示：0人時は両画面の空状態と講師登録・SONARIAレッスン導線を統一。1人以上の検索・URLクエリ・キーボード操作を回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは`workflow_dispatch`手動実行。本番migration履歴は未照合。再現：Actions実行成功履歴と本番migration履歴を照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済・未適用を証跡で区別、反映順とロールバックを提案。本番は無断変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLに`contact`種別追加、本番DB・Edge Function・フロントの版一致は未照合。再現：ステージングから送信→受付番号・案件・通知を照合（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版整合を証跡確認、送信中無効化・入力保持・二重送信・通信断テスト。文面：前「失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：ふりがな保存の`setStudentKana`直接await、局所catch・busyなし。再現：通信断・遅延中の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：講師状態変更の`setTeacherStatus`直接await、局所catch・busyなし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、照合失敗回数制限なしの総当たり対策；`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。確定仕様は無断変更しない。

**未検証**：公開/プレビュー実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。コード上のリスクを本番障害と断定しない。本監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 08:15 JST）

**新規の問題なし（確認可能なmainコード・仕様の範囲）。新規0／継続5／解消0。** 前回07:16のmain HEAD `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` とmainをGitHub compareで照合し、`identical`、追加コミット0・変更ファイル0を確認。CLAUDE.md（blob `23c048a8`）、講師検索2ファイル、StudentDetailView、TeachersView、予約・管理UX仕様、Supabase migration・deploy workflowを再取得。関連blob SHAは前回と同一。公開・プレビュー画面の実操作は未実施。再現手順は検証計画であり、実機で再現済みとはしない。

### 重要度上位5件（根拠・再現手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは講師0人時に準備中案内へ切替、専用検索ページは0人でも検索・絞り込みUIを維持。再現：講師0人の状態で両ページをスマホ/PCで比較（未実施）。影響：結果が必ず0件になる無駄操作。Claude指示：専用ページも0人時は準備中・講師登録・SONARIAレッスン導線に統一。1人以上は検索維持。0/1/複数件・URLクエリ・キーボード操作の回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは`workflow_dispatch`手動実行。本番migration適用履歴は未照合。再現：Actions成功履歴と本番migration履歴を照合、ステージング管理操作を検証（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：適用済・未適用を証跡で区別、反映順・ロールバック案を示す。本番は無断変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLに`contact`種別が追加されているが本番DB・Edge Function・フロントの版一致は未照合。再現：ステージングで問い合わせ送信→受付番号・案件作成・通知を照合（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版整合の証跡取得、送信中無効化・入力保持・二重送信/通信断テスト。文面：前「失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：ふりがな保存の`setStudentKana`直接await、局所catch・busyなし。再現：通信断・遅延中に保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：講師承認・公開切替の`setTeacherStatus`直接await、局所catch・busyなし。再現：通信断・遅延中に操作連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、照合失敗回数制限なしに伴う総当たり対策の検討；`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テスト不足は継続監視。仕様の確定事項を独断変更しない。

**未検証**：公開/プレビュー実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト実行。コード上のリスクを本番障害と断定しない。本監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 07:16 JST）

**新規の問題なし（確認可能なコード・仕様の範囲）。新規0／継続5／解消0。** 前回06:19のmain HEAD `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで照合：`identical`、追加コミット0、変更ファイル0。今回、CLAUDE.md、講師検索2コンポーネント、生徒・講師管理コード、レッスン予約仕様、管理UX仕様、Supabaseデプロイworkflowを再取得。各blob SHAは前回監査の記録と一致。以下の再現手順は検証計画であり実機実施済みではない。

### 重要度上位5件（対象・根拠・再現・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは`teachers.length === 0`で準備中表示に切り替えるが専用ページは0件でも検索・並べ替えUIを維持。再現：掲載講師0人で両画面をスマホ/PCで比較（未実施）。影響：必ず0件となる検索の無駄操作。Claude指示：専用ページも0人時は検索操作を隠し準備中・講師登録・SONARIAレッスン導線に統一。1人以上では検索維持、0/1/複数件・URLクエリ・キーボード操作をテスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは手動`workflow_dispatch`。本番migration履歴との照合は未実施。再現：Actions成功履歴と本番migration履歴を照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作が失敗する可能性。Claude指示：本番適用状態を証跡付きで確認し反映順・ロールバックを提案。承認なしで本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別migrationと本番DB・Edge Function・公開フロントの版一致未照合。再現：ステージングから送信し受付番号・案件作成・通知を確認（未実施）。影響：版不一致なら受付不能の可能性。Claude指示：版整合の証跡取得、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：`setStudentKana`直接await、局所catch・busy制御なし。再現：通信断・遅延中に保存を連打（未実施）。影響：失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch・busy制御なし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外で継続**：UX-001（生徒の却下・アーカイブ・再有効化時の例外処理）。仕様差：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、失敗回数制限なしに伴う総当たり耐性の検討；`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テストも監視継続。確定仕様を独断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。コード上のリスクを本番障害と断定しない。本監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 06:19 JST）

**新規の問題なし（確認したコード・仕様の範囲）。新規0／継続5／解消0。** 前回05:16のmain HEAD `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と今回のmainをGitHub compareで照合：identical、追加コミット0、変更ファイル0。CLAUDE.md、講師検索2ファイル、生徒・講師管理コード、予約仕様、管理UX仕様、Supabaseデプロイworkflowを再取得し、既知のblob SHAと一致。再現手順は実施済みではなく検証計画。

### 重要度上位5件（確認状況・根拠・再現・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは`teachers.length === 0`で検索を準備中案内に置換、専用ページは0人でもキーワード・絞り込み・並べ替えを表示。再現：公開講師0人でトップと専用ページをスマホ/PC比較（未実施）。影響：結果が必ず0件の無駄な操作。Claude指示：専用ページも0人時は検索操作を隠して準備中・講師登録・レッスン導線に統一、1人以上では検索維持、0/1/複数件・URLクエリの回帰テスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：workflowは`workflow_dispatch`手動実行、本番適用履歴は未照合。再現：Actions成功履歴と本番migration履歴を読み取り照合、ステージングで管理操作（未実施）。影響：未適用なら管理操作失敗の可能性。Claude指示：適用状況を証跡付きで分類し、安全な反映順・ロールバックを提案。本番は無断変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別のDB変更と本番Edge Function・公開フロントの版整合未確認。再現：ステージング送信で受付番号・案件作成・通知を照合（未実施）。影響：版不一致なら受付失敗の可能性。Claude指示：版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「失敗時の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：`setStudentKana`を直接await、局所catch・busyなし。再現：通信断・遅延中に保存を連打（未実施）。影響：保存失敗の見落としと重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch・busyなし。再現：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：処理中無効化、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外で継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理）。仕様相違：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、照合失敗回数制限なしの総当たり耐性；`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・通貨・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テストは継続監視。確定仕様は無断変更しない。

**未検証**：公開/プレビュー実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド・テスト。コード上のリスクを本番障害と断定しない。本監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 05:16 JST）

**新規の問題なし（mainのコード・仕様を確認できた範囲）。新規0／継続5／解消0。** 前回04:22のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と最新mainをGitHub compareで比較し `identical`、追加コミット0・変更ファイル0。今回、CLAUDE.md、講師検索2コンポーネント、生徒・講師管理コード、予約・管理UX仕様、Supabaseデプロイworkflowを再確認。以下の再現手順は未実施の検証計画である。

### 優先度上位5件（確認状況・根拠・再現手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み、実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）と`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップは`teachers.length === 0`で検索フォームを準備中案内に置換するが、専用検索ページは0人でもキーワード・絞り込み・並べ替え・リセットを表示する。再現：公開講師0人の状態で両ページをスマホ/PCで比較。影響：必ず0件の操作とページ間の案内不統一。Claude指示：0人時は専用ページでも検索操作を隠し、講師登録とSONARIAレッスンへの導線を表示。1人以上では従来の検索を維持。0/1/複数件、クエリ付URL、キーボード操作をテスト。文面：前「検索条件と0件結果」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：デプロイworkflowは手動`workflow_dispatch`、本番migrationの適用履歴は未照合。再現：Actions履歴と本番migration一覧を照合し、ステージング管理操作を検証。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済/未適用を証跡付きで分類し、順序・ロールバック案を提示。承認なしで本番変更しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別のmigrationと本番DB・関数・公開フロントのデプロイ版の整合は未照合。再現：ステージングから問い合わせを送信し受付番号・案件作成・通知を照合。影響：版不一致時に受付失敗の可能性。Claude指示：版照合、二重送信抑止、通信断、送信中無効化、入力保持のテスト。文面：前「送信失敗の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：ふりがな保存の`setStudentKana`を直接awaitし、局所catchとbusy制御がない。再現：通信断・高遅延中に保存を連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`を直接awaitし、局所catchとbusy制御がない。再現：通信断・高遅延中に承認/公開切替を連打（未実施）。影響：公開状態の誤認・重複要求。Claude指示：busy/disabled、失敗通知、審査メモ保持、成功時のみreload、状態遷移テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**優先5件の枠外で継続**：UX-001（生徒却下・アーカイブ・再有効化の例外処理不足）。仕様の相違も継続：`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム照合と部分一致希望、照合回数制限なしの総当たり対策検討、`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティ・セキュリティ・テストは差分なしで継続監視し、未確認事項を解消扱いしない。

**未検証**：公開/プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、ビルド/テスト実行。コード上のリスクを本番障害と断定しない。本ファイル以外・main・本番環境・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 04:22 JST）

**新規の問題なし（main のコード・仕様を確認できた範囲）。新規0／継続5／解消0。** 前回03:21のmain `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9` と今回のmainをGitHub compareで照合：`identical`、追加コミット0件、変更ファイル0件。CLAUDE.md、講師検索2コンポーネント、生徒・講師管理コード、予約仕様、管理UX仕様、Supabaseデプロイworkflowを再取得し、前回のblob SHAと一致。前回のUX-008を含む未解決課題を引き継ぐ。実機での再現は未実施。

### 重要度上位5件（根拠・検証手順・影響・Claude修正指示・文面）

1. **UX-008｜高・継続／コード確認済み・実機未検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（SHA `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（SHA `88c19744`）。根拠：前回発見した講師0人時のトップと専用検索ページの表示条件不一致。両ファイルのSHAに変更なし。検証：掲載講師0人で両ページをスマホ・PC表示して比較（未実施）。影響：0件しか返らない検索条件操作を強いる。Claude指示：0人なら検索UIを準備中案内・講師登録・SONARIAレッスン導線へ置換、1人以上なら検索保持。0/1/複数件で回帰テスト。文面：前「検索条件・0件表示」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）、`docs/audits/PHASE0_AUDIT_20261201.md`。根拠：デプロイworkflowが`workflow_dispatch`の手動起動であることを再確認。本番migration適用は未確認。検証：Actions実行履歴と本番migration履歴を照合、ステージング管理操作。影響：未適用なら管理機能が失敗する可能性。Claude指示：適用状況・反映順・ロールバック案を報告、承認なく本番反映しない。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：前回確認の問い合わせ種別migrationと本番DB・Edge Function・フロントの版整合は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知照合。影響：版不一致なら受付失敗の可能性。Claude指示：デプロイ版照合、送信中無効化、入力保持、重複送信・通信断テスト。文面：前「送信失敗理由の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：前回確認の`setStudentKana`直接await・局所catch/busyなし。SHA不変。検証：通信断・遅延中の保存連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49行）。根拠：前回確認の`setTeacherStatus`直接await・局所catch/busyなし。SHA不変。検証：通信断・遅延中の承認・公開変更連打（未実施）。影響：状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**枠外で継続**：UX-001（生徒却下・アーカイブ・再有効化時の例外処理不足）。仕様矛盾の継続監視：`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）のフルネーム照合・失敗回数制限なしと部分一致希望／総当たり対策、`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持と撤廃希望。料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・フォーム・モーダル・アクセシビリティ・セキュリティ・テストは引き続き監視。CLAUDE.mdはloading/error/disabled、フォーカス・コントラストを要求。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、Supabase・Stripe・メール・Appleカレンダー本番、Actions実行履歴、ビルド・テスト。コード上のリスクを本番障害と断定しない。main・本体コード・本番環境・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 03:21 JST）

**新規1／継続4（優先表示）／解消0。** 前回02:16のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` から **2コミット・20ファイル変更**。最新main `d3cdf52ba0422668475ab87e20cf9b4ce3430ec9`（PR #99取り込み）。トップの可視h1、サービス導線、講師検索、翻訳注記が追加・更新。コードと仕様を確認したが、公開画面実操作・ビルド・本番データは未検証。前回の未解決課題は下部履歴から引き継ぐ。

### 重要度上位5件（根拠・検証手順・影響・Claude修正指示・文面）

1. **UX-008｜高・新規／コード確認済み・表示条件は要実機検証**。対象：`frontend/src/components/home/TeacherQuickSearch.tsx`（blob `7ea70168`）、`frontend/src/components/teachers/TeacherSearch.tsx`（blob `88c19744`）。根拠：トップでは `teachers.length === 0` 時に検索フォームを非表示にして準備中案内へ切り替える一方、講師検索専用ページでは `teachers.length === 0` でもキーワード・条件・並べ替え・リセットの検索UIを表示する。確認：公開講師ゼロの状態でトップと講師検索ページをスマホ・PCで比較（未実施）。影響：必ず0件になる条件選択を利用者にさせ、トップとの案内が不一致。Claude指示：講師0件時は専用ページも検索UIを非表示にし、登録準備中の案内・講師登録導線・管理人レッスンへの代替導線を一貫表示。講師1件以上なら従来検索を保持。0/1/複数件の回帰テスト。文面：前「検索条件・0件表示」→後「現在、掲載講師を準備しています。講師登録をご希望の方はこちら。レッスンをお探しの方はSONARIAのレッスンもご覧ください。」
2. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：前回監査でmigration本番適用不明、workflowは手動 `workflow_dispatch`。検証：Actionsと本番migration履歴照合、ステージング管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用状況を確認し、安全な反映順・ロールバック案を作成。本番無断適用禁止。文面：前「失敗理由の案内なし」→後「現在この操作を完了できません。管理者にお問い合わせください。」
3. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：contact種別追加migrationが存在するが本番DB・Edge Function・フロントの版一致は不明。検証：ステージングで問い合わせ送信→受付番号・案件・通知確認。影響：不整合なら受付失敗の可能性。Claude指示：デプロイ版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗理由の案内なし」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
4. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86–97行）。根拠：`setStudentKana`直接await、局所catch/busyなし。検証：通信断・遅延中に保存を連打（未実施）。影響：失敗見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
5. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45–49行）。根拠：`setTeacherStatus`直接await、局所catch/busyなし。検証：通信断・遅延中の承認・公開変更連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

**優先5件の枠外で継続：UX-001**（生徒却下・アーカイブ・再有効化時の例外処理不足）。下記の前回監査に詳細を保持。**改善確認**：トップに可視h1、楽譜・講師・レッスン導線、欧州4言語のAI翻訳注記と日本語・英語リンク、講師検索0件時の代替レッスン導線をコードで確認。改善の実画面での見やすさ・動作は未確認。

**仕様不整合の継続監視**：`docs/lessons/LESSON_BOOKING_DESIGN.md` のフルネーム照合・失敗回数制限なしと部分一致希望／総当たり対策、`docs/admin/ADMIN_UX_PLAN.md` の添付維持と撤廃希望。料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、フォーム・モーダル統一、アクセシビリティ・セキュリティ・テストは変更差分と既存仕様から継続監視。確定仕様を無断変更しない。

**未検証**：公開・プレビュー実操作、スマホ/PC実機、Supabase・Stripe・メール・Appleカレンダー本番、Actions履歴、テスト実行。コード上のリスクを本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 02:16 JST）

**新規の問題なし（確認できたmainのコード・仕様の範囲）。** 前回01:18のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainを比較：`identical`、追加コミット0件、変更ファイル0件。CLAUDE.md、管理画面の生徒・講師コード、予約仕様、管理UX仕様、問い合わせmigration、Supabaseデプロイworkflowを再取得し、前回のblob SHAと一致。**新規0／継続5／解消0**。再現手順は検証計画であり実操作済みではない。

### 優先度上位5件（対象・根拠・再現／検証・影響・Claude指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：過去監査のmigration未適用指摘。workflowは手動`workflow_dispatch`で、最新mainのコードのみでは本番適用は判定できない。検証：Actions実行履歴・本番migration履歴を照合し、ステージングで管理操作。影響：未適用なら管理操作失敗の可能性。Claude指示：適用済／未適用を整理し安全な適用順・ロールバックを提案、無断で本番適用しない。文面：前「保存できない理由が分からない」→後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLの`submissions_kind_check`に`contact`を追加しているが本番DB・Edge Function・フロントの版一致は未確認。検証：ステージング送信で受付番号・案件・通知を照合。影響：不一致なら問い合わせ受付不能。Claude指示：デプロイ版照合、入力保持・送信中無効化・重複送信防止・通信断の回帰テスト。文面：前「送信失敗の理由が分からない」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：ふりがな保存で`setStudentKana`を直接await、局所catch・busyなし。検証：通信断・遅延中に保存・連打（未実施）。影響：失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch・busyなし。検証：通信断・遅延中の承認・公開変更と連打（未実施）。影響：公開状態の誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121、208〜210行）。根拠：却下・アーカイブ・再有効化で`setStudentStatus`直接await、局所catch・busyなし。検証：通信断・遅延中に状態変更・連打（未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗通知、成功時のみreload、可逆操作への過剰確認は避ける。文面：前「失敗時の案内なし」→後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様の不整合・継続監視**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）のフルネーム照合・失敗回数制限なしと、部分一致希望・総当たり対策の間に未整理事項。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持と撤廃希望の相違。`CLAUDE.md`（SHA `419efc25`）のloading/error/disabled・フォーカス・コントラスト要求。料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、一般利用者／生徒／講師のスマホ/PC導線、フォーム・モーダル・ウィジェット統一、アクセシビリティ、セキュリティ・テスト、BUS-001の解消判定は引き続き監視。確定仕様を無断変更しない。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、テスト実行。コード上の不足を本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 01:18 JST）

**新規の問題なし（GitHub mainで検証できる範囲）。** 前回00:16のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで照合：`identical`、追加コミット0件、変更ファイル0件。CLAUDE.mdと予約・管理UX仕様、生徒・講師管理コード、問い合わせmigration、Supabaseデプロイworkflowを再取得し、前回記録のblob SHAと一致。**新規0／継続5／解消0**。以下の再現手順は提案であり、実操作済みではない。

### 重要度上位5件（対象・根拠・検証・影響・Claude修正指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：既存監査でmigration未反映の指摘があり、workflowは`workflow_dispatch`手動起動。本番反映履歴は未確認。検証：Actionsの成功デプロイと本番migration履歴を照合、ステージングで管理操作。影響：未反映なら管理操作失敗の可能性。Claude指示：適用済み・未適用を分けて報告し、安全な反映順とロールバックを提示。本番へ無断適用しない。文面：前「保存できない理由が分からない」→後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`、6〜8行）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：DBの`submissions_kind_check`に`contact`追加が存在するが、本番DB・Edge Function・公開画面の版一致は未確認。検証：ステージングで問い合わせ送信し受付番号・案件・通知を照合。影響：版不一致で受付不能の可能性。Claude指示：デプロイ版を照合し、送信中無効化・入力保持・二重送信・通信断を回帰テスト。文面：前「送信失敗の理由が分からない」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：`setStudentKana`を直接awaitし、局所catch/busyなし。disabledは値一致のみ。検証：通信断・遅延時の保存と連打（未実施）。影響：失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch/busyなし。検証：通信断・遅延中の承認・公開変更と連打（未実施）。影響：公開状態の誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121、208〜210行）。根拠：却下・アーカイブ・再有効化で`setStudentStatus`直接await、局所catch/busyなし。検証：通信断・遅延中の状態変更と連打（未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗通知、成功時のみreload、可逆操作の確認を過剰に増やさない。文面：前「失敗時の案内なし」→後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様矛盾・継続監視**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）はフルネーム照合と失敗回数制限なしを確定記載する一方、部分一致希望と総当たり耐性は未整理。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持は撤廃希望と相違。`CLAUDE.md`（SHA `419efc25`）はUIのloading/error/disabled、キーボード・フォーカス・コントラストを要求。料金・納期・円/USD・多言語、通知・メール・予約・Apple CalDAV、スマホ/PC導線、ウィジェット・フォーム・モーダル統一、セキュリティ・テスト、BUS-001の解消判定も継続監視。確定仕様を無断変更しない。

**未検証**：公開・プレビュー画面の実操作、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行履歴、テスト実行。コード上の不足を本番障害と断定しない。本ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-03 00:16 JST）

**新規の問題なし（確認可能なmainのコード・仕様に限る）。** 前回23:15のHEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをcompareし、`identical`、追加コミット0、変更ファイル0を確認。CLAUDE.md、レッスン予約・管理UX仕様、生徒・講師管理コード、問い合わせmigration、Supabaseデプロイworkflowを再取得し、前回記録のblob SHAと一致。**新規0／継続5／解消0**。再現手順は未実施の検証計画である。

### 重要度上位5件

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：過去監査でmigration未適用を指摘、workflowは`workflow_dispatch`の手動実行。本番適用履歴は未確認。検証：Actionsの実行履歴と本番migration履歴を照合し、ステージングで管理操作。影響：未適用なら管理操作失敗。Claude指示：適用済み／未適用を判定し、差分・安全な適用順・ロールバック案を報告。承認なく本番適用しない。文面：前「保存できない理由が分からない」→後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`、6〜8行）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：`submissions_kind_check`に`contact`を追加するSQLは存在するが、本番DB・Edge Function・公開フロントの版一致は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知を照合。影響：版不一致なら受付不能。Claude指示：デプロイ版照合、送信中無効化、入力保持、二重送信・通信断テスト。文面：前「送信失敗の理由が分からない」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：`setStudentKana`を直接await、局所catch/busyなし。disabledは値一致のみ。検証：通信遮断・遅延中に保存を連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`を直接await、局所catch/busyなし。検証：通信断・遅延中に承認・公開変更を連打（未実施）。影響：公開状態の誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121、208〜210行）。根拠：却下・アーカイブ・再有効化で`setStudentStatus`を直接await、局所catch/busyなし。検証：通信断・遅延中の状態変更と連打（未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗通知、成功時のみreload、可逆操作に過剰な確認を追加しない。文面：前「失敗時の案内なし」→後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様矛盾・継続監視**：`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）のフルネーム照合・失敗回数制限なしと、部分一致希望・総当たり耐性の検討事項。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持と撤廃希望。CLAUDE.md（SHA `419efc25`）のloading/error/disabled、キーボード・フォーカス・コントラスト基準。料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、スマホ/PC導線、ウィジェット・フォーム・モーダルの一貫性、セキュリティ・テスト不足、BUS-001の解消判定は継続監視。確定仕様を無断変更しない。

**未検証**：公開・プレビュー画面の実操作、本番Supabase・Stripe・メール・Appleカレンダー、Actions実行結果、テスト実行。コード上の不足を本番障害と断定しない。監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-02 23:15 JST）

**新規の問題なし（GitHub mainで確認可能な範囲）。** 前回22:15のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と今回のmainをcompareし、`identical`／追加コミット0／変更ファイル0。CLAUDE.md、レッスン予約・管理UX仕様、管理画面の生徒・講師コード、問い合わせmigration、Supabaseデプロイworkflowを再取得し、前回のblob SHAと一致を確認。**新規0／継続5／解消0**。下記の再現手順は検証計画であり、実機実行済みではない。

### 優先5件（対象・根拠・再現/検証・影響・Claude向け指示・改善文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob `369bea2b`）。根拠：既存監査のmigration未適用指摘、workflowは`workflow_dispatch`の手動起動。**本番未適用と今回断定はできない**。検証：Actions成功実行と本番migration履歴を照合、ステージングで管理操作。影響：未適用なら管理操作失敗。Claude指示：適用済み／未適用を分け、差分・安全な適用順・ロールバック案を提示。本番反映は承認待ち。文面：前「保存できない理由が分からない」→後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（blob `841e00bf`、6〜8行）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLに`contact`種別の制約追加が存在。公開フロント／DB／Edge Functionの本番版一致は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知を照合。影響：版不一致なら受付不能。Claude指示：デプロイ版確認、送信中無効化、入力保持、二重送信・通信断回帰テスト。文面：前「失敗理由が分からない」→後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（blob `5a180bba`、86〜97行）。根拠：`setStudentKana`を直接awaitし局所catch/busyなし。disabledは値一致のみ。検証：通信遮断・遅延中に保存連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（blob `ab64c01a`、45〜49行）。根拠：`setTeacherStatus`直接await、局所catch/busyなし。検証：通信断・遅延中に承認・公開変更連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。文面：前「失敗時の案内なし」→後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121・208〜210行）。根拠：却下・アーカイブ・再有効化の`setStudentStatus`直接awaitに局所catch/busyなし。検証：通信断・遅延中に状態変更連打（未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗通知、成功時のみreload、可逆操作に過剰な確認を追加しない。文面：前「失敗時の案内なし」→後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様差分・継続監視**：`CLAUDE.md`（blob `419efc25`）のloading/error/disabled・フォーカス・キーボード・コントラスト基準を再確認。`docs/lessons/LESSON_BOOKING_DESIGN.md`（blob `40f4ab31`）のフルネーム＋電話中4桁、照合失敗の回数制限なしは部分一致希望・総当たり耐性と要整理。`docs/admin/ADMIN_UX_PLAN.md`（blob `12929851`）の添付維持は撤廃希望と相違。確定仕様は無断変更しない。料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、スマホ/PC導線、フォーム・モーダル・ウィジェット統一、アクセシビリティ、セキュリティ、テスト不足、BUS-001のコード上解消判定は過去の監査記録から引き継ぐ。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase・Stripe・メール・Appleカレンダー、テスト実行、Actions成功履歴。コード上の不足を本番障害と断定しない。本ファイル以外、main、本番、PRは変更しない。

---

## 最新監査サマリー（2026-12-02 22:15 JST）

**新規の問題なし（取得可能なmainのコード・仕様に限る）。** 前回21:20のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで照合し、`identical`、追加コミット0、変更ファイル0を確認。今回、`CLAUDE.md`、生徒・講師管理コード、予約・管理UX仕様、問い合わせmigration、Supabase deploy workflowを再取得し、前回のblob SHAと一致。**新規0／継続5／解消0**。再現手順は検証計画であり実機実施済みではない。

### 優先5件（対象・根拠・再現/検証・影響・Claude修正指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：以前の監査でmigration未適用を指摘。今回workflowの10行に`workflow_dispatch`を確認。本番適用履歴は未取得。検証：Actionsの成功デプロイSHAと本番migration履歴を読み取り照合、ステージングで管理操作を試す。影響：未適用なら管理操作失敗の可能性。Claude指示：差分と安全な適用順を提示し、承認なく本番適用しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`、6〜7行）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせ種別のDB制約変更はコード上存在。本番DB・Edge Function・フロントの版一致は未確認。検証：ステージングで問い合わせ送信、受付番号・案件・通知を照合。影響：版不一致なら受付不能の可能性。Claude指示：デプロイ版照合、入力保持、送信中無効化、二重送信・通信断テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：88行で`setStudentKana`を直接awaitし局所catch/busyなし。検証：通信遮断・遅延下で保存を連打（未実施）。影響：保存失敗の見落とし、重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49行）。根拠：47行で`setTeacherStatus`直接await、局所catch/busyなし。検証：通信遮断・遅延中に承認・公開変更を連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121・208〜210行）。根拠：却下・アーカイブ・再有効化で`setStudentStatus`を直接await、局所catch/busyなし。検証：通信遮断・遅延中に状態変更を連打（未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、可逆操作の確認を過剰に増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合・継続監視**：`CLAUDE.md`（SHA `419efc25`）のloading/error/disabled、フォーカス、キーボード、コントラスト基準を確認。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）8〜9行のフルネーム＋電話中4桁、失敗回数制限なしは部分一致希望・総当たり耐性の検討事項と相違。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）42行の添付維持は撤廃希望と相違。確定仕様の独断変更はしない。料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、公開導線、フォーム・モーダル・ウィジェット統一、アクセシビリティ、セキュリティ・テスト不足、BUS-001のコード上解消判定は過去記録を引き継ぐ。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダー、テスト実行、最新Actions履歴。コード上の不足を本番障害と断定しない。本ファイル以外・main・本番・PRを変更しない。

---

## 最新監査サマリー（2026-12-02 21:20 JST）

**新規の問題なし（確認可能なmainコード・仕様に限る）。** 前回20:17のHEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで直接照合：`identical`、追加コミット0、変更ファイル0。今回、CLAUDE.md、管理画面の生徒・講師コード、予約・管理UX仕様、問い合わせmigration、Supabase deploy workflowを再取得し、前回記録とblob SHA一致を確認。**新規0／継続5／解消0**。再現手順は提案であり実機試験済みではない。

### 優先5件（対象・根拠・再現/検証・影響・Claude修正指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：過去監査のmigration未適用指摘とworkflowの`workflow_dispatch`手動実行設定を確認。本番適用状況は未取得。検証：Actions成功時のSHAと本番migration履歴を照合し、ステージングで管理操作を試す。影響：未反映なら管理操作失敗の可能性。Claude指示：差分と安全な適用順を文書化、承認なく本番適用しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLで`contact`受付の制約追加を確認したが、本番DB・Edge Function・フロントの版一致は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知を照合。影響：版不一致で受付不能の可能性。Claude指示：デプロイ版照合、入力保持、送信中無効化、二重送信・通信断テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：`setStudentKana`を直接awaitし局所catchなし。保存ボタンのdisabledは値の一致判定のみでbusy状態なし。検証：通信遮断・遅延下で保存と連打（未実施）。影響：保存失敗の見落とし・重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜49・148行付近）。根拠：`setTeacherStatus`を直接await、局所catch/busyなし。状態変更ボタンに処理中無効化なし。検証：通信断・遅延中に承認・公開変更を連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121・208〜210行）。根拠：却下・アーカイブ・再有効化の`setStudentStatus`直接awaitに局所catch/busyなし。検証：通信断・遅延下の状態変更と連打（未実施）。影響：生徒状態誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、可逆操作の確認を過剰に増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合・継続監視**：`CLAUDE.md`（SHA `419efc25`）のloading/error/disabled、フォーカス、キーボード、コントラスト基準を確認。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）はフルネーム＋電話中4桁・失敗回数制限なしを記載し、部分一致希望・総当たり耐性の課題が残る。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持と撤廃希望の相違を継続監視。料金・納期・通貨・多言語、通知・メール・Appleカレンダー、公開導線、モーダル・ウィジェット、アクセシビリティ、セキュリティ・テストの既存監視項目とBUS-001のコード上解消判定を保持。仕様は独断で変更しない。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダー、テスト実行、最新Actions履歴。コード上の不足を本番障害と断定しない。監査ファイル以外・main・本番・PRは変更しない。

---


## 最新監査サマリー（2026-12-02 20:17 JST）

**新規の問題なし（確認可能なmainコード・仕様に限る）。** 前回19:23のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで直接照合：`identical`、追加コミット0、変更ファイル0。今回、CLAUDE.md、管理画面の生徒・講師コード、レッスン予約仕様、管理UX計画、問い合わせ画面・migration、Supabaseデプロイworkflowを再取得し、前回記録のblob SHAと一致を確認。**新規0／継続5／解消0**。下記の再現手順は提案であり、実機試験済みではない。

### 優先5件（対象・根拠・再現/検証・影響・Claude修正指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（SHA `369bea2b`）。根拠：過去監査のmigration未適用指摘、デプロイworkflowは手動起動設計。本番適用履歴は取得していない。検証：Actionsの成功実行SHAと本番migration履歴を読み取り照合し、ステージングで管理操作。影響：未適用の場合は管理操作失敗の可能性。Claude指示：差分と安全な適用順を整理し、承認なく本番反映しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`（SHA `b2626c28`）。根拠：contact向けmigrationが存在するが、DB・Edge Function・公開フロントの本番版一致は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知を照合。影響：版不一致なら受付失敗の可能性。Claude指示：デプロイ版照合、入力保持、送信中無効化、二重送信・通信断テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、86〜97行）。根拠：88行で`setStudentKana`を直接await、97行のdisabledは値の一致判定のみで保存中の状態を考慮しない。局所catchなし。再現：通信遮断・遅延下で保存・連打（未実施）。影響：失敗を認識できず重複要求が起こり得る。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、45〜47・148行）。根拠：`setTeacherStatus`直接await、局所catch/busyなし。状態変更ボタンも処理中無効化なし。再現：通信遮断・遅延中に承認・公開変更を連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（119〜121・208・210行）。根拠：却下・アーカイブ・再有効化で`setStudentStatus`直接await、局所catch/busyなし。再現：通信断・遅延下の状態変更・連打（未実施）。影響：生徒状態誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、可逆操作に過剰な確認を追加しない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様とUXの継続監視**：`CLAUDE.md`（SHA `419efc25`）のloading/error/disabled、キーボード操作、コントラスト基準と照合。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）のフルネーム＋電話中4桁・失敗回数制限なしは部分一致希望および総当たり耐性の検討事項と相違。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）の添付維持は撤廃希望と相違。仕様を独断変更しない。料金・納期・円/USD・多言語、通知・メール・Appleカレンダー、スマホ/PC導線、ウィジェット・フォーム・モーダル統一、アクセシビリティ、セキュリティ、テスト不足の既存監視項目を保持。BUS-001のコード上解消判定は維持（本番送信未検証）。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダー、実テスト、最新Actions履歴。コード上の不足と本番障害を区別する。監査用ブランチの本ファイル以外、main、本番環境、PRは変更しない。

---

## 最新監査サマリー（2026-12-02 19:23 JST）

**新規の問題なし（取得可能なmainのコード・文書に限る）。** 前回18:19のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで直接照合：`identical`、追加コミット0、変更ファイル0。今回、CLAUDE.md、管理画面の生徒・講師コード、予約仕様、管理UX仕様、問い合わせmigration、Supabaseデプロイworkflowを再取得。主要blob SHAは前回と同じ。新規0／継続5／解消0。以下の通信断等は**再現試験の提案**であり実行済みの本番障害ではない。

### 重要度上位5件（対象・根拠・検証手順・影響・Claude修正指示・文面）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（blob SHA `369bea2b`）。根拠：既存監査のmigration未反映指摘、workflowの`workflow_dispatch`手動起動を今回再確認。本番適用履歴は未取得。検証：Actionsの成功デプロイSHAと本番migration履歴を読み取り照合、ステージングで管理操作を試す。影響：未反映なら管理操作失敗の可能性。Claude指示：不足migrationと安全な適用順を列挙し、承認なく本番適用しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationの`submissions_kind_check`変更を再確認。DB・Edge Function・フロントの本番版一致は未確認。検証：ステージングで問い合わせ送信→受付番号・案件・通知を照合。影響：版不一致なら受付不能の可能性。Claude指示：デプロイ版照合、入力保持、送信中無効化、二重送信・通信断の回帰テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、88・97行）。根拠：`setStudentKana`の直接awaitと、保存中状態に依存しないdisabledを再確認。局所catch/busyなし。検証：通信遮断・遅延中に保存・連打（未実施）。影響：保存失敗の見落とし、重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、47行）。根拠：`setTeacherStatus`の直接await、局所catch/busyなし。検証：通信遮断・遅延中に承認・公開変更を連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（121・208・210行）。根拠：却下・アーカイブ・再有効化が`setStudentStatus`を直接await、局所catch/busyなし。検証：通信断・遅延中の状態変更と連打（未実施）。影響：状態変更誤認。Claude指示：busy/catch、失敗表示、成功時のみreload、可逆操作に過剰な確認を追加しない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合と未解決監視**：`CLAUDE.md`（SHA `419efc25`）はloading/error/disabled、コントラスト、キーボード操作を要求。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）はフルネーム＋電話中4桁・照合失敗の回数制限なしを確定記載。部分一致希望・総当たり耐性との相違は継続。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）は添付維持を記載し、撤廃希望と相違。承認なく仕様変更しない。実施済み登録、領収書冪等性、料金・納期・円/USD・多言語、通知・メール・Apple CalDAV、スマホ/PC導線、ウィジェット・フォーム・モーダル統一、アクセシビリティ、セキュリティ・テスト不足の監視を継続。BUS-001のコード上解消判定を維持（本番未検証）。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダー、テスト実行、最新Actions履歴。コード上の危険と実際の障害を区別する。監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-02 18:19 JST）

**新規の問題なし（取得可能なコード・仕様の範囲）。** 前回17:14のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と今回のmainはGitHub compareで `identical`、追加コミット0・変更ファイル0。main refも同SHA。CLAUDE.md、管理画面2ファイル、レッスン予約仕様、管理UX計画、問い合わせmigration、Supabaseデプロイworkflowを再取得し、既存の問題が残ることを確認した。新規0／継続5／解消0。以下の再現はコードから導いた試験手順であり、本番での障害発生を意味しない。

### 優先5件（根拠・再現手順・影響・Claude向け指示・文面）

1. **OPS-001｜最優先・継続・本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`（今回確認SHA `369bea2b`）。根拠：過去監査のmigration未反映記録と、workflowが `workflow_dispatch` 手動実行であること。本番の適用履歴は取得できていない。再現・検証：成功したActions実行時のSHAと本番migration履歴を照合し、ステージングで管理操作を試す。影響：未反映なら管理操作が失敗する可能性。Claude指示：適用差分と安全な実施順を文書化し、承認なく本番適用しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続・本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（今回SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationは `submissions_kind_check` に `contact` を追加するが、DB・Edge Function・公開フロントの本番版の一致は未確認。再現・検証：ステージングから一般問い合わせを送信し受付番号、案件表示、通知を確認。影響：版不一致で受付不能の可能性。Claude指示：デプロイ版照合、入力保持、送信中無効化、二重送信・通信断テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続・コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（今回SHA `5a180bba`、ふりがなフォーム）。根拠：`await repo!.lessons.setStudentKana(...)` に局所catch・処理中制御がない。再現：通信遮断・遅延下で保存・連打（未実施）。影響：保存失敗の見落としと重複要求。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時だけreload、通信断回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続・コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（今回SHA `ab64c01a`、`act()`）。根拠：`await repo.setTeacherStatus(...)` に局所catch・busyがなく、承認・公開ボタンも処理中無効化されない。再現：通信遮断・遅延下で状態変更・連打（未実施）。影響：公開状態誤認・重複要求。Claude指示：共通busy、失敗通知、審査メモ保持、成功時だけreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続・コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（却下・アーカイブ・再有効化）。根拠：`setStudentStatus` の直接awaitで局所catch・busy不足。再現：通信断・遅延中の状態変更・連打（未実施）。影響：状態変更誤認。Claude指示：busy/catch、失敗通知、成功時だけreload、可逆操作の確認を過剰に増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様・UX監視**：`CLAUDE.md`（SHA `419efc25`）のloading/error/disabled、アクセシビリティ・コントラスト基準を再確認。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）はフルネーム＋電話中4桁・失敗回数制限なしと記載。部分一致の希望・総当たり耐性との相違を継続監視。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）は添付維持を記載し、撤廃希望と相違。運営者承認なく変更しない。実施済み登録、領収書冪等性、料金・納期・通貨・多言語、通知・メール・Appleカレンダー、公開導線、モーダル・ウィジェット統一、キーボード操作は前回の未解決一覧を維持。BUS-001のコード上解消判定も維持（本番未検証）。

**未検証**：公開・プレビュー画面のスマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダー、テスト実行、最新Actions履歴。推測を本番障害と断定しない。監査文書以外・main・本番・PRは変更しない。

---


## 最新監査サマリー（2026-12-02 17:14 JST）

**新規の問題なし（取得可能なコード・文書の範囲）。** 前回16:16のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainを直接比較し、status=identical、追加コミット0、変更ファイル0を確認。CLAUDE.md（blob SHA `419efc25`）、関連コード、予約・管理仕様、問い合わせmigrationを再取得。新規・解消の判定は今回確認できた証拠に限定する。

### 優先5件（新規0／継続5／解消0）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：過去監査の未適用報告。本番migration履歴は未取得。検証：Actions成功デプロイのSHAと本番migration履歴を照合し、ステージングで管理操作。影響：未反映なら管理機能が失敗する可能性。Claude指示：差分・安全な適用順を報告し、承認なく本番更新しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：SQLは`submissions_kind_check`へ`contact`を追加。フロント／Edge Function／DBの本番版は未照合。検証：ステージングで問い合わせ送信→受付番号・案件・通知を確認。影響：版不一致で受付不能の可能性。Claude指示：デプロイ版照合、通信失敗時の入力保持・連打防止・再試行テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、88行付近）。根拠：ふりがな保存で`await repo!.lessons.setStudentKana(...)`を直接実行、局所catch/busyなし。再現：通信断・遅延中に保存、連打（実操作未実施）。影響：保存失敗の見落とし。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、47行付近）。根拠：`setTeacherStatus`直接await、局所catch/busyなし。再現：通信断・遅延中の承認・公開変更を連打（実操作未実施）。影響：状態誤認・重複要求。Claude指示：共通busy、失敗表示、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（121・208・210行付近）。根拠：却下・アーカイブ・再有効化は`setStudentStatus`直接awaitで局所catch/busy不足。再現：通信断・遅延中の状態変更と連打（実操作未実施）。影響：保存誤認・状態不一致。Claude指示：busy/catch、失敗表示、成功時のみreload、可逆操作に過剰な確認を増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合**：`CLAUDE.md`は各UIのloading/error/disabled、キーボード操作、コントラストを要求。`docs/lessons/LESSON_BOOKING_DESIGN.md`（SHA `40f4ab31`）はフルネーム＋電話中4桁を確定記載。部分一致希望とは相違。`docs/admin/ADMIN_UX_PLAN.md`（SHA `12929851`）は添付維持を記載し、撤廃希望と相違。いずれも独断で仕様変更しない。実施済み登録、領収書、予約照合の総当たり対策、料金・納期・通貨・多言語、通知・メール・Appleカレンダー、スマホ/PC導線、モーダル・フォーム・ウィジェット統一、アクセシビリティ、権利関連は下記未解決課題として継続監視。

**検証範囲の限界**：GitHub Pages `https://mukkoo0701office-max.github.io/SONARIA-Website/` は今回も取得不可。公開・プレビュー実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、テスト実行、最新Actions履歴は未検証。本番障害の発生を断定しない。監査ファイル以外・main・PR・本番環境を変更しない。

---


## 最新監査サマリー（2026-12-02 16:16 JST）

**新規の問題なし（取得可能なコード・文書の範囲）。** 前回15:22のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで直接比較し、status=identical、追加0コミット、変更0ファイルを確認。今回、CLAUDE.md、管理画面の生徒・講師コード、レッスン予約設計、管理UX計画、問い合わせmigrationを再取得。主要コードのblob SHAは前回監査の記録と一致。既存の問題を解消扱いにしない。

### 優先5件（新規0／継続5）

1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：過去監査のmigration未反映記録。本番の現在の適用状況は未取得。再現・検証：Actionsの成功デプロイSHAと本番migration履歴を読み取り照合し、ステージングで管理操作を試す。影響：未反映なら管理操作失敗。Claude指示：適用差分と安全な反映順を提示し、承認なく本番更新しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`（SHA `841e00bf`）、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationで`contact`をCHECK制約へ追加。フロント・Edge Function・DBの本番整合は未確認。再現・検証：ステージングでWeb/DX問い合わせ送信→受付番号、案件表示、通知を照合。影響：版不一致なら相談を受け付けられない可能性。Claude指示：デプロイ履歴の版照合、通信失敗時の入力保持・二重送信防止テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`）。根拠：ふりがな保存の直接awaitに局所busy/catchなし。再現：通信遮断・遅延時の保存、連打（実操作未実施）。影響：保存失敗を見落とす可能性。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`）。根拠：`act()`が`setTeacherStatus`を直接awaitし、局所busy/catchなし。再現：通信断・遅延中の承認・公開変更、連打（実操作未実施）。影響：公開状態の誤認。Claude指示：共通busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`）。根拠：却下・アーカイブ・再有効化の状態変更に局所busy/catch不足。再現：通信断・遅延中の状態変更と連打（実操作未実施）。影響：状態変更の誤認。Claude指示：busy/catch、失敗表示、成功時のみreload、可逆操作の確認増加を避ける。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様・UXの継続監視**：`CLAUDE.md`はloading/error/disabled・キーボード操作・コントラスト基準を要求。`docs/admin/ADMIN_UX_PLAN.md`は添付ファイル維持を明記。`docs/lessons/LESSON_BOOKING_DESIGN.md`はフルネーム＋電話中4桁、失敗回数制限なしを確定記載。過去の部分一致希望・添付撤廃希望との相違は未決定のまま残し、無断変更しない。実施済み登録、領収書の冪等性、予約照合の総当たり耐性、料金・納期・円/USD・6言語、通知・メール・Apple CalDAV、スマホ/PC導線・フォーム・モーダル・ウィジェット統一・アクセシビリティを継続監視。BUS-001問い合わせ導線はコード上解消維持、本番未検証。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、テスト実行、最新Actions履歴。推測を本番障害として断定しない。監査ファイル以外・main・本番・PRは変更しない。

---

## 最新監査サマリー（2026-12-02 15:22 JST）

**新規の問題なし（取得可能なコード・文書の範囲）。** 前回14:14のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで照合し、`identical`、追加0コミット、変更0ファイル。CLAUDE.md、管理画面・予約仕様、管理画面コード、問い合わせmigrationのblob SHAも前回と一致。以下5件は継続であり、本番障害を断定しない。

### 優先5件（対象・根拠・再現・影響・Claude修正指示・改善文面）
1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：過去監査にmigration未反映記録、現時点の本番適用履歴は未取得。検証：Actionsの成功デプロイSHAと本番migration履歴を読み取り照合し、ステージングで管理操作。影響：未反映なら管理操作が失敗しうる。Claude指示：差分・安全な適用順を報告し、承認なく本番変更しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migration SHA `841e00bf` は `submissions_kind_check` に `contact` を追加。本番のDB・Edge Function・フロント版整合は未確認。検証：ステージングでWeb/DX相談を送信し受付番号・案件・通知を確認。影響：版不一致なら受付失敗。Claude指示：各版を照合し、送信失敗時の入力保持・二重送信防止を回帰テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（SHA `5a180bba`、ふりがな保存）。根拠：`setStudentKana` の直接await、局所busy/catch不足。再現：通信遮断・遅延中に保存を連打（実操作未実施）。影響：保存失敗の見落とし。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**。対象：`frontend/src/admin/views/TeachersView.tsx`（SHA `ab64c01a`、講師状態変更）。根拠：`setTeacherStatus` の直接await、局所busy/catch不足。再現：通信断・遅延時に承認／公開変更を連打（実操作未実施）。影響：公開状態の誤認。Claude指示：共通busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`（却下・アーカイブ・再有効化）。根拠：`setStudentStatus` の直接await、局所busy/catch不足。再現：通信遮断・遅延時の状態変更と連打（実操作未実施）。影響：状態変更の誤認。Claude指示：busy/catch、失敗表示、成功時のみreload、可逆操作の確認増加を避ける。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合・継続監視**：`CLAUDE.md`（SHA `419efc25`）はloading/error/disabled、フォーカスと入力境界のコントラストを要求。`docs/admin/ADMIN_UX_PLAN.md`（`12929851`）は添付維持を記載。`docs/lessons/LESSON_BOOKING_DESIGN.md`（`40f4ab31`）はフルネーム＋電話中4桁、照合失敗の回数制限なしを記載。過去の部分一致希望・添付撤廃希望との食い違いは未決定として維持し、自動変更しない。実施済み登録、領収書冪等性、予約照合の総当たり耐性、料金・納期・円/USD・6言語・通知・メール・Apple CalDAV、スマホ/PC導線・ウィジェット統一・アクセシビリティを継続監視。BUS-001の問い合わせ導線はコード上解消維持、本番未検証。

**未検証**：公開・プレビュー画面の実操作、スマホ/PC実機、本番Supabase・Stripe・メール・Appleカレンダー、テスト実行、最新Actions履歴。新規コード差分がないため新たな解消は認定しない。本体・main・他ファイル・本番・PRは変更しない。

---



## 最新監査サマリー（2026-12-02 14:14 JST）

**新規の問題なし（取得可能なコード・文書の範囲）。** 前回13:23のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで照合し、`identical`、追加0コミット、変更0ファイルを確認。前回の未解決課題は引き継ぎ、解消済みBUS-001はコード上解消を維持する（本番未検証）。

### 優先5件（対象・根拠・再現・影響・Claude修正指示・文面）
1. **OPS-001｜最優先・継続／本番要検証**：対象 `docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：過去監査のmigration未反映記録、今回workflowの手動起動設定を再確認。本番適用は未確認。検証：Actionsのデプロイ成功履歴と本番migration履歴を読み取り照合し、ステージングで管理操作を試験。影響：未反映なら管理操作失敗の可能性。Claude指示：適用差分と承認が必要なデプロイ計画を提示、本番変更しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**：対象 `supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：migrationのCHECK制約にcontactが追加されていることを再確認（blob `841e00bf`）。フロント・Edge Function・DBの本番適用は未確認。検証：ステージングでWeb/DX相談送信→受付番号・案件・通知を照合。影響：版不一致なら送信失敗の可能性。Claude指示：適用版照合、送信失敗時の入力保持と二重送信防止を回帰試験。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認済み**：対象 `frontend/src/admin/lessons/StudentDetailView.tsx:88`。根拠：`setStudentKana`直接await、局所catch/busyなし（blob `5a180bba`）。再現：通信断・遅延下でふりがな保存、連打。影響：保存失敗の見落とし・重複操作。Claude指示：try/catch/finally、busy/disabled、role=alert、入力保持、成功時のみreload、通信断テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認済み**：対象 `frontend/src/admin/views/TeachersView.tsx:47`。根拠：`setTeacherStatus`直接await、局所catch/busyなし（blob `ab64c01a`）。再現：通信遮断中に承認・公開変更、連打。影響：公開状態の誤認。Claude指示：共通busy、失敗表示、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認済み**：対象 `frontend/src/admin/lessons/StudentDetailView.tsx:121,208,210`。根拠：`setStudentStatus`直接await、局所catch/busyなし。再現：通信断・遅延・連打で却下／アーカイブ／再有効化。影響：状態変更の誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、不要な確認を増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**仕様照合・継続監視**：`CLAUDE.md`、`docs/admin/ADMIN_UX_PLAN.md`（添付維持と記載）、`docs/lessons/LESSON_BOOKING_DESIGN.md`（フルネーム＋電話中4桁、失敗回数制限なしと記載）を確認。過去の運営者要望との相違は要決定として維持。実施済み登録の連打、領収書冪等性、予約照合の総当たり耐性、料金・納期・円/USD・6言語・通知・メール・Apple CalDAV、スマホ/PC導線・視認性・アクセシビリティを引き続き監視。今回新規コード差分がないため、新たな解消は認定しない。

**未検証**：公開・プレビュー画面の実操作、実機スマホ/PC、本番Supabase・Stripe・メール・Appleカレンダー、実テスト実行。コード上の懸念を本番障害と断定しない。本体・main・他ファイル・本番・PRは変更しない。

---


## 最新監査サマリー（2026-12-02 13:23 JST）

**新規の問題なし（取得できたmainのコード・仕様の範囲）。** 前回12:23のHEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainのGitHub compareは `identical`、追加0コミット・変更0ファイル。前回の未解決課題はすべて継続し、コード上解消済みBUS-001は解消扱いを維持するが本番動作は未確認。

### 優先5件（確認済みと推測を区別）
1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：前回までの監査でmigration未反映の記録。現在の本番適用は未確認（本番障害の断定不可）。再現・検証：Actionsの成功デプロイと本番migration履歴を読み取り照合、ステージングで管理操作を確認。影響：未反映なら管理操作失敗。Claude指示：適用差分を示し、承認なしで本番デプロイしない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：新しいcontact受付はDB/Edge Functionとの整合を要する（過去のコード監査）。本番の各版は未確認。再現：ステージングでWeb/DXから送信し受付番号、案件登録、通知を確認。影響：版不一致時の受付失敗。Claude指示：非破壊の送信試験、デプロイ履歴照合、二重送信・入力保持テスト。改善前「送信失敗の理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／今回コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`。根拠：`await repo!.lessons.setStudentKana(...)`に局所catch/busyなし（blob SHA `5a180bba`）。再現：通信遮断・遅延中に保存と連打（実操作未実施）。影響：失敗の見落とし・二重操作。Claude指示：busy/disabled、try/catch/finally、role=alert、入力保持、成功時のみreload、通信断テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／今回コード確認**。対象：`frontend/src/admin/views/TeachersView.tsx`。根拠：`await repo.setTeacherStatus(...)`に局所catch/busyなし（blob SHA `ab64c01a`）。再現：通信遮断中に承認・公開変更を実行、連打（実操作未実施）。影響：状態変更の誤認。Claude指示：busy、失敗通知、審査メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／今回コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx`。根拠：却下・アーカイブ・再有効化の`setStudentStatus`直接awaitに局所catch/busyなし。再現：通信遮断・連打で状態変更（実操作未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、可逆操作に不要な確認を増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**今回確認済み**：GitHub compare、`CLAUDE.md`（SHA `419efc25`）、`StudentDetailView.tsx`、`TeachersView.tsx`、`docs/admin/ADMIN_UX_PLAN.md`（`12929851`）、`docs/lessons/LESSON_BOOKING_DESIGN.md`（`40f4ab31`）、前回監査全文。いずれも前回の記録と整合。BUS-001の問い合わせ導線はコード上解消済みを維持。

**継続監視**：UX-002の実施済み登録、領収書冪等性、予約認証の総当たり耐性、添付撤廃要望と現行仕様の相違、料金・納期・通貨・6言語・通知・メール・Apple CalDAV、スマホ/PCの視認性・アクセシビリティ。未承認仕様は自動変更しない。

**未検証**：公開・プレビューの実操作、実機スマホ/PC、本番Supabase、Stripe、メール、Appleカレンダー、実際のテスト実行・Actions履歴。コード確認と本番の挙動を混同しない。変更対象は監査ブランチの本ファイルのみ。main・本体・他ファイル・本番・PRマージには触れない。

---


## 最新監査サマリー（2026-12-02 12:23 JST）

**新規の問題なし（確認可能なmainのコード・仕様に限る）。** 前回11:21のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と現在のmainを直接比較。GitHub compareは `identical`、追加0コミット、変更0ファイル。監査記録にある未解決項目は全件引き継ぎ、解消の推定はしない。

### 優先5件（根拠・再現・影響・Claude向け指示・文面）
1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：以前の監査に未反映の指摘。今回workflowを再読し、`workflow_dispatch`と`confirm=deploy`による手動反映を確認。本番適用状態は未確認。検証：Actions成功時のコミットと本番migration履歴を読み取りで照合、ステージングで生徒管理・予約を確認。影響：本番の管理操作が失敗する可能性。Claude指示：差分・デプロイ順を報告し、承認なしに本番変更しない。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：今回migrationを再読し、`submissions_kind_check`に`contact`追加を確認。フロント・Edge Function・DBの本番反映整合は未確認。検証：ステージングでWeb/DX相談を送信し受付番号・案件登録・管理通知を照合。影響：版不一致で相談が届かない可能性。Claude指示：非破壊の送信試験とデプロイ履歴照合、入力保持・二重送信テスト。改善前「送信に失敗した理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` ふりがな保存フォーム。根拠：今回再取得したコードでは`await repo!.lessons.setStudentKana(...)`後に成功表示・reload、局所busy/catchなし。検証：通信断・遅延時に保存・連打。影響：失敗の見落とし、重複操作。Claude指示：busy/disabled、try/catch/finally、role=alert、入力保持、成功時のみreload、通信断回帰テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認**。対象：`frontend/src/admin/views/TeachersView.tsx` の`act()`。根拠：今回再取得したコードは`await repo.setTeacherStatus`→reloadで局所busy/catchなし。検証：通信遮断して承認・公開操作、連打、審査メモ保持。影響：講師の公開状態の誤認。Claude指示：busy、エラー通知、メモ保持、成功時のみreload、失敗テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` の却下・アーカイブ・再有効化。根拠：今回再取得したコードで`setStudentStatus`直接await、局所busy/catchなし。検証：通信断・遅延・連打。影響：生徒状態の誤認。Claude指示：共通busy/catch、失敗表示、成功時のみreload、可逆操作に余計な確認を追加しない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

### 仕様・UX・検証範囲
- **確認済み**：main比較、`CLAUDE.md`、`StudentDetailView.tsx`（SHA `5a180bba`）、`TeachersView.tsx`（`ab64c01a`）、`ADMIN_UX_PLAN.md`（`12929851`）、`LESSON_BOOKING_DESIGN.md`（`40f4ab31`）、`supabase-deploy.yml`（`369bea2b`）、contact migration（`841e00bf`）、前回監査全文。
- **コード上解消を維持**：BUS-001の問い合わせページへのフォーム追加。本番送信は未検証。UX-002のレッスン実施済み登録、領収書冪等性、予約照合の総当たり耐性、添付仕様、料金・納期・円/USD・6言語・通知・メール・Apple CalDAV・アクセシビリティは継続監視。仕様上、`ADMIN_UX_PLAN.md`は添付維持、`LESSON_BOOKING_DESIGN.md`はフルネーム＋電話中4桁照合と回数制限なしを明記。運営者の過去要望との相違は未承認のまま自動変更しない。
- **未検証**：スマホ/PCの公開・プレビュー画面の実操作、本番Supabase、Stripe、メール、Appleカレンダー、テスト実行結果。コード上の危険と本番障害を区別する。
- **保存範囲**：監査ブランチの本ファイルのみ。本体コード・main・他ファイル・本番・PRマージは変更しない。

---

## 最新監査サマリー（2026-12-02 11:21 JST）

**新規の問題なし（取得できたmainのコードと文書に限る）。** 前回10:23のHEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と現在のmainを直接比較し、identical／追加0コミット／変更0ファイルを確認。未解決課題は前回から全件引き継ぐ。変更履歴に新規差分はない。

### 優先5件（確認・推測・再現・影響・Claude指示）
1. **OPS-001｜最優先・継続／本番要検証**。対象：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。根拠：以前の監査でmigration未反映の指摘。workflowは手動起動式（コード確認済み）だが現在の本番適用状態は未確認。再現・検証：Actionsの成功デプロイSHAと本番migration履歴を読み取りで照合し、ステージングで生徒管理・予約の保存を試す。影響：管理操作が失敗する可能性。Claude指示：本番変更をせず適用差分を列挙し、承認が必要なデプロイ計画を提示。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」（文面提案）。
2. **OPS-002｜高・継続／本番要検証**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/app/[locale]/contact/page.tsx`。根拠：問い合わせページは`ContactForm`を描画（コード確認済み）。新しいcontact種別のDB・Edge Function適用状況は未確認。再現：ステージングでWeb/DX→問い合わせ送信→受付番号と管理案件の整合を検証。影響：本番の版不一致時に相談受付が失敗する可能性。Claude指示：フロント・Edge Function・DBのリリース版を照合、送信失敗時の入力保持と冪等性をテスト。改善前「送信に失敗した理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` 88行。根拠：ふりがな保存が`await setStudentKana`の直接呼び出しで、局所的busy/catchなし。再現：通信遮断して保存、遅延時に連打（実機未実施）。影響：保存失敗を認識しづらい。Claude指示：busy/disabled、try/catch/finally、role=alert、入力保持、成功時のみreload、通信断テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認**。対象：`frontend/src/admin/views/TeachersView.tsx` 47行。根拠：`act()`で`await setTeacherStatus`後にreload、局所的busy/catchなし。再現：通信遮断・遅延中に承認/公開操作（実機未実施）。影響：公開状態誤認・重複操作の恐れ。Claude指示：共通busyと失敗表示、入力メモ保持、成功時のみreload、回帰テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認**。対象：`frontend/src/admin/lessons/StudentDetailView.tsx` 121・208・210行付近。根拠：生徒の却下・アーカイブ・再有効化が`setStudentStatus`直接awaitで、局所的busy/catchなし。再現：通信断・連打時の操作を検証（実機未実施）。影響：生徒状態の誤認。Claude指示：共通busy/catch、成功時のみreload、可逆操作に不要な確認を増やさない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

**コード上解消維持**：BUS-001は`contact/page.tsx`の`ContactForm`描画を再確認。本番送信の成功は未確認。UX-002（レッスン実施済み操作）、領収書、予約照合の総当たり耐性、添付仕様の矛盾、円/USD・納期・6言語・メール通知・Apple CalDAV・アクセシビリティは引き続き監視。仕様書`ADMIN_UX_PLAN.md`は添付維持、`LESSON_BOOKING_DESIGN.md`はフルネーム＋電話中4桁を規定しており、過去の希望との不一致を勝手に変更しない。

**取得・限界**：mainの比較、`CLAUDE.md`（SHA `419efc25`）、`StudentDetailView.tsx`（`5a180bba`）、`TeachersView.tsx`（`ab64c01a`）、`contact/page.tsx`（`b2626c28`）、`ADMIN_UX_PLAN.md`（`12929851`）、`LESSON_BOOKING_DESIGN.md`（`40f4ab31`）、`supabase-deploy.yml`（`369bea2b`）を確認。公開GitHub Pages日本語トップは閲覧不可。スマホ/PC実操作、本番Supabase、Stripe、メール、Appleカレンダーは未検証。確認できない事象を本番障害と断定しない。

**変更範囲**：監査用ブランチの本ファイルだけを上書き。main、本体コード、他ファイル、PRマージ、本番環境には触れない。

---

## 最新監査サマリー（2026-12-02 10:23 JST）

- **新規の問題なし（確認可能なmainコード・文書の範囲）**。前回09:15のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と現在のmainを直接比較し、`status=identical`、追加0コミット、変更0ファイルを確認。既存未解決課題を全件引き継ぐ。
- **確認済み**：`CLAUDE.md`（SHA `419efc25`）、`StudentDetailView.tsx`（`5a180bba`）、`TeachersView.tsx`（`ab64c01a`）、`contact/page.tsx`（`b2626c28`）、`ADMIN_UX_PLAN.md`（`12929851`）、`LESSON_BOOKING_DESIGN.md`（`40f4ab31`）、`supabase-deploy.yml`（`369bea2b`）を直接再取得。前回記録のSHAと一致。
- **上位5件・すべて継続**：OPS-001（最優先・本番要検証）、OPS-002（高・本番要検証）、UX-007（高・コード確認）、UX-006（高・コード確認）、UX-001（高・コード確認）。対象ファイル、根拠、再現・検証手順、影響、Claude向け修正指示、改善前後の文面は以下の詳細節を保持。
- **追加コード照合**：`StudentDetailView.tsx` のふりがな保存（88行）、生徒状態変更（121/208/210行）、`TeachersView.tsx` の講師状態変更（47行）は直接awaitであり、処理中制御・catchを確認できない。コード上の欠陥として継続、実機での再現は未実施。
- **文面改善例**：ふりがな保存は改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」講師状態変更は改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
- **Claude向け共通修正指示**：既存の共通UIを利用し、busy/disabled、try/catch/finally、role=alert、入力保持、成功時のみ再取得、通信断・遅延・連打の回帰テストを実装。OPS-001/002は本番migrationとEdge Functionのデプロイ状況を確認してから判定し、無断で本番変更しない。
- **解消維持**：BUS-001の問い合わせフォーム導線は`contact/page.tsx`に`ContactForm`描画があるためコード上解消。実送信は未確認。UX-002、領収書冪等性、予約認証、添付仕様、通貨・料金・納期、通知・メール、Appleカレンダー、アクセシビリティは継続監視。
- **本番検証の限界**：Supabaseデプロイworkflowは手動`workflow_dispatch`かつ`confirm=deploy`が必要な設計と確認。ただしActions実行一覧へのアクセスはAPI側で拒否されたため、現在の本番DB適用状態は未確認。GitHub Pages・スマホ/PC実画面・Stripe・メール・Apple CalDAVも未検証。未確認を本番障害と断定しない。
- **変更範囲**：監査用ブランチの本ファイルのみ。main、本体コード、PRマージ、本番環境に変更なし。

---


## 最新監査サマリー（2026-12-02 09:15 JST）

- **新規の問題なし（取得可能なコード・文書の範囲）**。前回08:23のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainを直接比較：**ahead 0／変更ファイル0**。前回の監査ファイルをSHA `c4a8b849566f04dad9bcd8e1d6b161d7fff0e046` で取得し、未解決課題をすべて引き継いだ。
- **確認済み**：`CLAUDE.md` SHA `419efc25`、`ADMIN_UX_PLAN.md` SHA `12929851`、`LESSON_BOOKING_DESIGN.md` SHA `40f4ab31` は前回記録と一致。`StudentDetailView.tsx` SHA `5a180bba`、`TeachersView.tsx` SHA `ab64c01a`、`contact/page.tsx` SHA `b2626c28`、`20261201000024_simple_manage.sql` SHA `dc8d322f` を再取得。
- **上位5件（未解決）**：① OPS-001（最優先・継続・本番要検証：既存migration）② OPS-002（高・継続・本番要検証：contact migration/Edge Function）③ UX-007（高・継続・コード確認：ふりがな保存）④ UX-006（高・継続・コード確認：講師承認・公開）⑤ UX-001（高・継続・コード確認：生徒状態変更）。対象・根拠・再現/検証・影響・Claude指示・改善前後の文面は以下の既存各節を引き継ぐ。
- **追加の直接コード確認**：`StudentDetailView.tsx` のふりがなフォームは `await repo!.lessons.setStudentKana(...)` の後に成功通知・reloadするが、busy/catchなし。`TeachersView.tsx` の `act()` は `await repo.setTeacherStatus(...)` → reloadでbusy/catchなし。通信断・遅延時に失敗表示と二重操作防止がない（コード上の事実）。実機再現は未実施。
- **改善文面（継続）**：ふりがな保存：改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」講師変更：改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」生徒状態変更：改善前「失敗時の案内なし」→改善後「変更できませんでした。もう一度お試しください。」
- **Claude向け共通修正指示**：既存共通UIでbusy/disabled、try/catch/finally、role=alert、入力保持、成功時のみ再取得、通信断・遅延・連打のテストを追加。OPS-001/002は本番の適用状況とActions成功SHAを照合してから判断し、無断デプロイしない。
- **解消維持**：BUS-001は`contact/page.tsx`で`ContactForm`を描画するためコード上解消。ただし本番送信は未確認。UX-002（実施済み）、領収書冪等性、予約認証、添付仕様、料金・納期・円/USD・多言語・通知・メール・Apple CalDAV・アクセシビリティは継続監視。
- **未検証**：GitHub Pages `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/` は閲覧ツールで取得不可。スマホ/PC実操作、本番Supabase migration、Stripe、メール、Appleカレンダー、実際の通知動作は未確認。推測を本番不具合と断定しない。
- **変更範囲**：監査用ブランチの本ファイルのみ。main・本体コード・PRマージ・本番環境は変更しない。

---


 > 監査日時：2026-12-02 08:23 JST
> 対象：最新 `main`、`CLAUDE.md`、`docs/admin/ADMIN_UX_PLAN.md`、`docs/lessons/LESSON_BOOKING_DESIGN.md`、`docs/audits/PHASE0_AUDIT_20261201.md`、関連実装
 > 差分：前回07:15のmain HEAD `fcfd6b804c1b` と現mainは同一（直接compareで0コミット）。新規の問題なし。BUS-001コード上解消維持、OPS-002は本番要検証。
 > 検証範囲：GitHub最新mainのCLAUDE.md、PHASE0監査、LESSON_BOOKING_DESIGN、ADMIN_UX_PLAN、Supabaseデプロイworkflow、教師・生徒・レッスン画面のコードを確認。公開GitHub Pagesの日本語トップはアクセス試行したが取得不可。実機・本番DB・最新Actions・決済・CalDAVは未検証。
> 保存先：`audit/ux-debug-hospitality` の本ファイルのみ。未解決項目を引き継ぐ。

## 優先5件（2026-12-02 07:15時点：新規0・継続5、別途コード上解消1）

### BUS-001｜高・新規・コード確認｜Web/DXの「お問い合わせ」が準備中ページへ遷移し相談できない
- 対象：`frontend/src/components/business/BusinessPage.tsx` の `ConsultSection`、`frontend/src/data/business.ts` の `consult`、`frontend/src/app/[locale]/contact/page.tsx`。
- 根拠：`ConsultSection` は `localizedPath(locale, pagePaths.contact)` に「お問い合わせ」ボタンを配置する。一方、`contact/page.tsx` は `PlaceholderPage` のみを返し、フォームがない。新しいWeb/DX紹介ページのコミット `b53a5da` で新規導線が追加された。問い合わせフォームが実際に存在しないことはコードで確認済み。公開環境での操作は未検証。
- 再現手順：`/ja/business/web/` または `/ja/business/dx/` の「お問い合わせ」を押し `/ja/contact/` に移動。フォームがないことを確認（コード上は再現が見込まれる。実機未確認）。英語ページも同様。
- 影響：開発中商品の相談を受け付けると説明しながら、利用者が相談を送信できず離脱する。誤った期待と信頼低下。
- Claude修正指示：本番で利用可能な一般相談窓口をまず確認。既存の安全な受付があればそこに接続し、なければ「準備中」であることを紹介ページ内に明示し、機能する窓口の実装・検証後にCTAを有効化する。未完成商品の購入・契約受付は追加しない。日英双方、モバイル・キーボード・送信失敗時をテスト。
- 文面：改善前「導入や開発についてのご相談は、お問い合わせページからお寄せください。」「お問い合わせ」→改善後（受付未整備の場合）「Web・業務DX事業のご相談窓口は現在準備中です。受付開始までお待ちください。」（無効なボタンは表示しない）。


### OPS-001｜最優先・継続（監査文書で報告／現時点の本番状態は未検証）｜管理機能とDBのデプロイ不整合
- 対象：`docs/audits/PHASE0_AUDIT_20261201.md` P0-1、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`
- 根拠：mainに追加されたPhase 0監査は、PR #92で追加されたmigrationが本番未反映で、削除・ふりがな保存・重複予約拒否等に影響すると報告。ただし**本監査では最新Actions／本番DBを直接照会していないため現在も未反映とは断定しない**。
- 再現・検証：Actionsの最新デプロイ成功SHAとmigration適用履歴を比較。管理者のテスト環境で、ふりがな保存・削除・予約重複拒否を確認。本番の実データで破壊的テストをしない。
- 影響：フロントに操作が表示されてもバックエンドが未対応で失敗する可能性。
- Claude指示：最初にデプロイ状態を検証。未反映なら運営者の承認を得てデプロイ手順を案内し、成功後にスモークテスト。自動で本番を変更しない。
- 文面：改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」（利用者向け。管理者には設定・接続状況を記録）

### UX-007｜高・継続・コード確認｜ふりがな保存に失敗表示・連打防止なし
- 対象：`frontend/src/admin/lessons/StudentDetailView.tsx`、ふりがなフォーム `onSubmit`
- 根拠：`await repo!.lessons.setStudentKana(d.student.id, kana)` の直接実行後に成功表示。例外のcatch、保存中の無効化がない。予約照合に使うため重要。
- 再現・検証：通信オフラインまたはバックエンド未反映の環境で「保存」を押す。エラー案内と入力保持を確認。通信遅延中に連打。
- 影響：入力したふりがなが保存されず、予約時の本人照合に失敗するおそれ。
- Claude指示：保存中のbusy、catchの復旧案内、成功時のみ通知・再取得。入力を維持し、エラーをrole=alertで表示。API失敗時のコンポーネントテスト。
- 文面：改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」

### UX-006｜高・継続・コード確認｜講師審査の失敗が見えない
- 対象：`frontend/src/admin/views/TeachersView.tsx`、`act(status)`
- 根拠：`await repo.setTeacherStatus(...)` の直接実行。busy/catchなし。審査・公開・非公開に共通。
- 再現・検証：通信を遮断し「承認」「公開」を押す。失敗案内、二重押下、審査メモ保持を確認。
- 影響：公開状態の誤認・重複リクエスト。
- Claude指示：busy・try/catch/finally・role=alert・成功時のみreload、メモ保持、テスト。
- 文面：改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」

### UX-001｜高・継続・コード確認｜生徒の状態変更で失敗が見えない
- 対象：`frontend/src/admin/lessons/StudentDetailView.tsx`、アーカイブ・再有効化・却下
- 根拠：`setStudentStatus` 直接awaitでbusy/catchなし。
- 再現・検証：通信断でアーカイブ／再有効化を押し、失敗案内・連打可否を確認。
- 影響：保存誤認・状態不一致。
- Claude指示：busy・catch・成功時のみreload。可逆操作の余計な確認ダイアログは追加しない。
- 文面：改善前「失敗時の案内なし」→改善後「変更できませんでした。もう一度お試しください。」

### UX-002｜高・継続・コード確認｜実施済み登録の二重押下・失敗（今回の上位5件から継続監視へ移動）
- 対象：`frontend/src/admin/lessons/LessonActionSheet.tsx`、`StudentDetailView.tsx` の実施済みボタン
- 根拠：双方で `repo!.lessons.markHeld(...)` を直接awaitし、busy/catchがない。
- 再現・検証：過去の予約を通信遅延中に連打／通信断で実施済みにする。
- 影響：二重要求、実施済み状態の誤認。
- Claude指示：両画面にbusy/try-catch/finallyを適用し、サーバー側の冪等性をテスト。
- 文面：改善前「失敗時の案内なし」→改善後「実施済みにできませんでした。もう一度お試しください。」

## 継続監視（上位5件以外、未解決を維持）

- **UX-002｜高・継続** 実施済み登録の連打・失敗表示不足は上記の詳細を維持し、修正確認まで未解決。

- **UX-003｜中・要検証** 領収書発行キーのサーバー側冪等性、通信断・再読み込み後の二重発行を統合テスト。対象：`ReceiptPanel.tsx` と発行API。改善文面「発行状況を確認しています。再度発行する前に領収書一覧をご確認ください。」
- **UX-004｜中・継続** 領収書の `issuer_missing` 以外が汎用エラー。入力保持・発行状況不明時の一覧確認を案内。改善文面「発行を完了できませんでした。入力内容は保持されています。領収書一覧をご確認ください。」
- **UX-005｜中・継続** 管理画面の成功／失敗／再試行表示を統一。共通UI利用を優先。
- **新仕様との矛盾｜要決定** `PHASE0_AUDIT_20261201.md` は未承認PR #93の仕様と既存確定仕様の相違を列挙。未承認の権利公開条件・事業別メニュー・法人形態を確定事項として実装しない。
- **楽譜配布権利｜高・要確認** 同監査のP0-2〜P0-5で、pending版の配布、Releases上の公開PDF、作曲家・校訂者の権利リスクが報告されている。法的判断と公開状態は未検証。権利変更・削除は運営者承認が必要。
- **予約認証｜要検証** `LESSON_BOOKING_DESIGN.md` は氏名＋電話中4桁の照合、回数制限なしと定める。総当たりや個人情報推測のリスクを安全性レビューし、確定仕様を無断変更せず改善提案を出す。
- **Appleカレンダー／メール／二段階認証｜要検証** `LESSON_BOOKING_DESIGN.md` に未完了・要設定として記載。連携完了と表現しない。
- **添付機能｜仕様矛盾** `ADMIN_UX_PLAN.md` は添付維持を記載、過去の撤廃要望と相違。確定判断なしに削除しない。
- **多言語・通貨・支払期限** 日本国内の銀行振込と円表示、海外カード決済、返信文・記録の期限一致を回帰監視。
- **アクセシビリティ** ゴールド文字／入力枠のコントラストは `CLAUDE.md` に既知の制約。実画面の該当箇所特定を継続。

## 前回の追加確認（23:17 JST）

- `005fd5069a` → `main` は前回同様28コミット。新規変更は確認されなかった。
- `StudentDetailView.tsx` のふりがな保存は引き続き `await setStudentKana(...)` の直接呼び出しで、busy/catchなし（コード確認）。
- `TeachersView.tsx` の `setTeacherStatus(...)` も引き続き直接await（コード確認）。
- `ReceiptPanel.tsx` はbusyとエラー表示を備えるが、サーバー側の冪等性は未検証。
- `docs/audits/PHASE0_AUDIT_20261201.md` のデプロイ不整合は文書上の報告であり、最新の本番状態を示す証拠はこの回では追加取得していない。
- 公開画面・プレビュー・iPhone実機・Appleカレンダー・Stripeの動作確認は実施できていない。未確認の動作を不具合確定と扱わない。


## 今回の追加確認（2026-12-02 00:23 JST）

- GitHub compare `005fd5069a...main` は **28コミット**。前回報告と同数で、今回の監査では新しいmain変更なし。**新規の問題なし**。
- `CLAUDE.md`（SHA `419efc25`）はUIの loading/error/disabled 状態とアクセシビリティを要求する。以下の既存不備はその基準と不一致。
- `TeachersView.tsx`（SHA `ab64c01a`）の `act()` は `await repo.setTeacherStatus(...)` のまま。保存中無効化、失敗案内、審査メモ保持のテストが必要（UX-006継続）。
- `StudentDetailView.tsx` のふりがな保存、状態変更、実施済み登録はいずれも直接await。catch/busyを確認できず、UX-007・UX-001・UX-002を継続。
- `LessonActionSheet.tsx` は変更・キャンセルの `run()` にbusy/catchがある一方、過去予約の `markHeld()` は直接awaitで一貫していない（UX-002）。
- `LESSON_BOOKING_DESIGN.md` は氏名＋電話中4桁の確認、失敗回数制限なしを確定として記載。本人確認の総当たり耐性は別途セキュリティレビューを要する（仕様変更は運営者承認事項）。
- `supabase-deploy.yml` は手動実行・confirm=deployを要求。PHASE0監査の「未デプロイ」は当時の記録であり、今回の本番未反映を証明しない。OPS-001は要検証のまま。
- 公開プレビュー `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/` の取得を試みたが、閲覧ツールでアクセスできなかった。スマホ/PCの表示や操作に関する新規不具合を断定しない。
- 文面の改善前後、再現手順、Claude修正指示は上位5件の各節を維持。監査対象のコード以外は変更しない。

## 今回の追加確認（2026-12-02 01:22 JST）

- GitHub compare `005fd5069a...main` は前回と同じ **28コミット**。最新mainの追加変更は確認されず、**新規の問題なし**。前回の最優先5件（OPS-001、UX-007、UX-006、UX-001、UX-002）は継続。解消確認はなし。
- `CLAUDE.md`（SHA `419efc25`）を再読。正本は `docs/`、管理画面は通信中・失敗・アクセシビリティを適切に扱う方針。未承認PRの新仕様は確定仕様と混同しない。
- `TeachersView.tsx`（SHA `ab64c01a`）の `act` は引き続き直接 `await repo.setTeacherStatus(...)` → `data.reload()`。busy/catch/画面内エラー表示なし（UX-006、コード確認）。
- `StudentDetailView.tsx`（SHA `5a180bba`）の88行（ふりがな）、121・208・210行（生徒状態）、147行（実施済み）は直接await。各操作の失敗表示・二重押下防止を検証する必要がある（UX-007/001/002、コード確認）。
- `LessonActionSheet.tsx`（SHA `79f324f9`）は変更処理の `run()` にcatchがある一方、192行の `markHeld` は直接await（UX-002、コード確認）。同じ操作の画面間一貫性が不足。
- `docs/audits/PHASE0_AUDIT_20261201.md` はmigration未反映を当時のActions履歴から報告。ただし今回も本番Supabase・最新デプロイ履歴を照会できていないため、現在の未反映は**未検証**（OPS-001）。本番変更は行わない。
- 公開プレビュー `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/` は閲覧ツールで取得不可。スマホ/PCの実画面、Appleカレンダー、Stripe、メール、添付の本番動作は**未検証**。既存の確定仕様とコード上の不一致の監視は継続。
- **Claude修正指示・再現・影響・改善文面**：最優先5件の各節を引き継ぐ。通信断・遅延時の失敗案内、入力保持、処理中ボタン無効化、サーバー冪等性テストを優先。改善前「失敗時の案内なし」→改善後「操作を完了できませんでした。入力内容は保持されています。もう一度お試しください。」（操作ごとの具体的文面は各節参照）。
- 保存先は本監査ファイルのみ。本体コード・main・本番環境には変更を加えない。


## 今回の追加確認（2026-12-02 02:23 JST）

- **新規の問題なし。** GitHub compare `005fd5069a...main` は28コミット（前回と同数）。比較は同じ基準からの累計であり、前回からの追加変更は検出されない。最優先5件は **OPS-001（要検証）、UX-007・UX-006・UX-001・UX-002（継続）**。解消確認なし。
- **確認済み（コード）**：`StudentDetailView.tsx` SHA `5a180bba` のふりがな保存は直接 `await setStudentKana`、保存中状態・catchなし。生徒状態変更・実施済み登録も直接await。通信断／遅延での実機再現は未実施。影響、再現手順、Claude指示、改善前後の文面は上位5件の各節を引き継ぐ。
- **確認済み（コード）**：`TeachersView.tsx` SHA `ab64c01a` の47行は `await repo.setTeacherStatus`、busy/catchなし。講師審査メモ保持・成功時のみreload・処理中無効化をClaudeに要求する（UX-006）。
- **確認済み（コード）**：`LessonActionSheet.tsx` SHA `79f324f9` の変更／キャンセルにはbusy/catchがあるが、192行の実施済み登録は直接await。両画面で統一し、二重要求のサーバー側冪等性を検証する（UX-002）。
- **確認済み（仕様）**：`CLAUDE.md` SHA `419efc25` はloading/error/disabled状態とアクセシビリティを要求。`ADMIN_UX_PLAN.md` は添付ファイル維持と明記しており、撤廃希望との矛盾は未解消。勝手に削除しない。銀行振込は国内円のみ、期限・振込案内の記録整合が必要。
- **要検証（本番）**：`PHASE0_AUDIT_20261201.md` にDB migration未反映の当時の報告があるが、最新Actions実行履歴・本番Supabase適用履歴を取得していないため、現在の障害と断定しない。`supabase-deploy.yml` は手動実行とconfirm=deployを要求する。
- **未検証**：公開／プレビューのスマホ・PC実操作、Stripe、メール、Apple CalDAV、添付の本番挙動。新たな実画面不具合を断定しない。公開URLは `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/`（今回の取得成功は未確認）。
- **改善文面（継続）**：改善前「失敗時の案内なし」→改善後「操作を完了できませんでした。入力内容は保持されています。もう一度お試しください。」個別の具体文面は各課題節を参照。
- **Claudeへの優先指示**：まず本番反映状況を安全に確認し、次に4種類の管理操作のbusy/catch/role=alert/入力保持と失敗時テストを追加。既存のUI共通部品を使い、承認済み仕様・本番・mainを無断変更しない。


## 今回の追加確認（2026-12-02 03:20 JST）

- **新規の問題なし（確認可能なコード・文書の範囲）。** GitHub compare `005fd5069a...main` は引き続き **28コミット**。前回と同数で、監査対象の主要ファイルSHAも変わらない。基準コミットとの差分数であり、独立した前回HEADのSHAを取得した比較ではない点に留意。
- **確認済み（コード）**：`TeachersView.tsx` SHA `ab64c01a` の `act()` は `setTeacherStatus` を直接awaitし、操作単位のbusy/catchなし。UX-006継続。通信断・遅延での実機再現は未実施。
- **確認済み（コード）**：`StudentDetailView.tsx` のふりがな保存、状態変更、実施済み登録は直接await。UX-007、UX-001、UX-002継続。再現手順・影響・Claude修正指示・改善前後の文面は上位5件の各節を参照。
- **確認済み（コード）**：`LessonActionSheet.tsx` SHA `79f324f9` は移動・取消のためのbusy/error状態を持つが、実施済み登録の例外処理は別途統一が必要。UX-002継続。
- **確認済み（仕様）**：`ADMIN_UX_PLAN.md` SHA `12929851` は添付ファイル維持・日本国内のみ銀行振込・円表示を記載。過去の添付撤廃要望との食い違いは運営者確認事項であり、自動変更しない。
- **確認済み（仕様）**：`LESSON_BOOKING_DESIGN.md` SHA `40f4ab31` は予約照合を氏名＋電話中4桁、失敗回数制限なしと記載。推測攻撃のリスクは継続監視。Appleカレンダー実同期・メール送信元認証・二段階認証は実環境での確認が必要。
- **要検証**：`supabase-deploy.yml` SHA `369bea2b` は手動実行と `confirm=deploy` を要求。過去のPHASE0監査による未反映の指摘は、現在の本番状態を証明しない。OPS-001は継続（本番Actions・migration適用履歴未照会）。
- **未検証**：公開・プレビューのスマホ/PC実画面、Stripe、メール、Apple CalDAV、添付アップロード、実DB、アクセシビリティ実測。実際の表示不良・運用障害は断定しない。
- **Claude向け優先順**：①本番migration適用状況を安全に照合、②講師・生徒・実施済み登録に共通busy/try-catch/finally・role=alert・入力保持を導入、③通信断・連打・冪等性の回帰テストを追加。文面例：改善前「失敗時の案内なし」→改善後「操作を完了できませんでした。入力内容は保持されています。もう一度お試しください。」
- **状態**：OPS-001 要検証・継続、UX-007/006/001/002 継続。解消確認なし。監査ファイル以外の変更なし。

## 今回の追加確認（2026-12-02 04:18 JST）

- **差分確認済み**：GitHub compare `005fd5069a...main` は34コミット（前回28から+6）。最新main `02ff33ea8a64` はPR #97のWeb/DX事業紹介ページ追加を含む。変更ファイルに `frontend/src/components/business/BusinessPage.tsx`、`frontend/src/data/business.ts`、`frontend/src/lib/localeAvailability.ts`、フッター・プロフィール・辞書を確認。
- **新規BUS-001（高）**：事業紹介の「お問い合わせ」CTAが `/contact/` に進むが、`contact/page.tsx` は準備中の `PlaceholderPage`。相談を実際には送信できない。コード確認済み。改善前後・再現・影響・Claude指示はBUS-001参照。
- **良い変更（コード確認）**：商品3件は開発中と明記され、`isPurchasable` はfalse固定。Web/DXの入口はプロフィールとフッターに限定。日英以外のページは英語に誘導する設計。購入導線を設けない仕様に整合。ただし実画面とビルドテスト結果は未検証。
- **継続**：OPS-001（本番migration要検証）、UX-007（ふりがな保存）、UX-006（講師状態変更）、UX-001（生徒状態変更）。UX-002（実施済み登録）は未解決のまま継続監視に移動。既存の対象ファイル・再現・影響・改善文面・修正指示は保持。
- **未検証**：公開GitHub Pages `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/business/web/` は閲覧ツールから取得できなかった。iPhone/PC実操作、アクセシビリティ実測、最新Actions、本番DB、Stripe、メール、Appleカレンダーも未検証。表示障害を断定しない。
- **仕様矛盾継続**：添付維持と撤廃希望、電話中4桁の失敗回数無制限、通貨・支払期限・通知等は継続監視。未承認の仕様を勝手に採用しない。
- **保存**：本監査ファイルのみ更新。本体コード、main、PRマージ、本番環境には手を加えない。

## 次回監査・保存
1. 最新mainと前回監査の差分、正本仕様、コード、アクセス可能な画面を確認する。
2. 新規・継続・解消を分類。未解決は解消確認まで残す。重要度上位5件を詳述。
3. 実機・本番・Actions未検証は未検証と明記し、推測を断定しない。
4. このファイルのみ監査用ブランチで上書き。PR #91を維持。main・本体コード・本番環境は変更しない。

## 今回の追加確認（2026-12-02 05:15 JST）

- **新規の問題なし（確認可能なコード・文書の範囲）。** 最新main HEADは `02ff33ea8a64408c6a07d97fa5393b5124b28b39` で、前回04:18の監査記録にあるHEADと一致。直近の変更はPR #97のWeb/DX事業紹介ページ統合。前回からの新規コミットなし。
- **BUS-001｜高・継続・コード確認**：Web/DXの「お問い合わせ」導線が準備中の `/contact/` に到達し、相談フォームがない。対象 `frontend/src/components/business/BusinessPage.tsx`、`frontend/src/data/business.ts`、`frontend/src/app/[locale]/contact/page.tsx`。再現：日本語・英語の事業紹介ページでCTAを押し、遷移先に入力フォームがないことを確認。影響：相談離脱。Claude指示：実在する受付先へ接続、未整備ならCTAを無効化せず非表示にして準備中と説明、日英でテスト。改善前「お問い合わせページからお寄せください」→改善後「Web・業務DX事業のご相談窓口は現在準備中です。受付開始までお待ちください。」
- **OPS-001｜最優先・継続・要検証**：`docs/audits/PHASE0_AUDIT_20261201.md` が報告した本番migration未反映は過去の時点の記録。現時点の本番Supabaseの適用履歴は未取得。再現・影響・Claude指示は上記詳細を継続。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
- **UX-007｜高・継続・コード確認**：`StudentDetailView.tsx` のふりがな保存でbusy/catchが不足。通信断・連打の再現手順、本人照合への影響、入力保持・role=alert・テスト追加のClaude指示は上記を継続。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
- **UX-006｜高・継続・コード確認**：`TeachersView.tsx` の承認・公開変更でbusy/catch不足。通信断で承認を試し、審査メモ保持と失敗表示を検証する。Claude指示：busy/try-catch/finally、成功時のみ再取得。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
- **UX-001｜高・継続・コード確認**：`StudentDetailView.tsx` のアーカイブ・再有効化でbusy/catch不足。通信断・連打時の失敗表示を検証する。Claude指示：状態変更の操作中無効化、エラー表示、成功時のみreload。改善前「失敗時の案内なし」→改善後「変更できませんでした。もう一度お試しください。」
- 上位5件はBUS-001、OPS-001、UX-007、UX-006、UX-001。UX-002（実施済み登録の連打・失敗）は継続監視、解消とは扱わない。
- **確認範囲**：GitHubのmainブランチHEAD・直近コミット、既存監査記録、`CLAUDE.md`、講師管理コードを確認。公開GitHub Pages日本語トップは取得を試みたがアクセス不可。PC・スマホ実操作、Stripe、メール、Appleカレンダー、本番DBの動作は未検証。前回の他のファイルのコード確認結果は引き継ぎであり、今回の再読と区別する。
- **未解決監視**：料金・納期・国内円/海外USD・翻訳・通知の整合、添付撤廃要望と仕様書の相違、予約認証の失敗回数制限、領収書冪等性、楽譜権利を維持。仕様変更・本番DB変更は行わない。
- **Claude向け共通指示**：未承認仕様を確定扱いせず、失敗時の案内・処理中無効化・入力保持・再試行・アクセシビリティを共通部品で実装し、通信断・遅延・日英・モバイルの回帰テストを追加。コード変更は別PRで提案し、本監査では実施しない。


## 追加監査（2026-12-02 06:16 JST）— main の前回差分

- **前回05:15のmain HEAD `02ff33ea8a64` から2コミット進行**。GitHub compare `02ff33ea8a64...main` は24ファイルの変更を示す。主な追加は一般お問い合わせフォーム、受付検証、管理案件・返信、6言語の文面、DB migrationとテスト。今回の変更で **BUS-001 はコード上解消**（本番での稼働は未検証）。
- **BUS-001｜高・解消（コード確認）** 対象：`frontend/src/app/[locale]/contact/page.tsx`、`frontend/src/components/forms/ContactForm.tsx`、`frontend/src/components/business/BusinessPage.tsx`。旧：事業紹介の「お問い合わせ」→準備中ページ。新：`?topic=business` 付きで一般お問い合わせフォームへ遷移し、種類を事前選択。入力・確認・結果表示、氏名、メール、同意、文字数制限、未接続時の案内が追加された。再現：`/ja/business/web/` からCTA→`/ja/contact/?topic=business`、種類選択済み、送信の成功・失敗・未接続表示を検証。影響：従来の相談不能導線はコード上解消。Claude指示：本番反映・送信の実データ保存・管理画面表示・通知をステージングで検証し、6言語/スマホ/キーボードで回帰テスト。文面：改善前「お問い合わせページからお寄せください」（遷移先は準備中）→改善後「お問い合わせ」（入力可能な一般相談フォームへ）。**本番稼働確認までは完全解消とは断定しない。**
- **OPS-002｜高・新規・要検証：新しい相談受付はDB migration依存**。対象：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/_shared/validate.ts`、`supabase/functions/submit/index.ts`。根拠：`contact` kind を新しい CHECK 制約に追加し、受付関数も新種別を受ける。mainのフロントだけデプロイしDB migration/Edge Functionが未反映なら送信失敗のおそれ（**本番未反映は未確認**）。再現：ステージングでフロント・Edge Function・DBの適用版を照合し、`contact` を送信、受付番号と管理案件を検証。影響：相談が送信できない、あるいは管理画面へ届かない可能性。Claude指示：デプロイ順と適用履歴を確認し、非破壊のE2Eスモークテスト、失敗時のログ・管理通知を検証。本番変更は承認待ち。文面：改善前「お問い合わせを送信できませんでした」（一般的な失敗案内）→改善後「送信を確認できませんでした。内容は保持されています。時間をおいて再試行してください。受付番号が表示された場合は再送前にお問い合わせください。」（文面は提案）。
- **OPS-001｜最優先・継続・要検証**：過去の`docs/audits/PHASE0_AUDIT_20261201.md`のmigration未反映指摘は引き続き本番状態未確認。OPS-002とまとめて最新Actions・DB migration履歴を照合。対象・再現・影響・Claude指示・文面は上のOPS-001節を維持。
- **UX-007｜高・継続（前回コード確認を引継ぎ）**：`StudentDetailView.tsx`のふりがな保存のbusy/catch不足。再現・影響・修正指示・文面は上記UX-007節。
- **UX-006｜高・継続（前回コード確認を引継ぎ）**：`TeachersView.tsx`の講師審査のbusy/catch不足。再現・影響・修正指示・文面は上記UX-006節。
- **UX-001｜高・継続（前回コード確認を引継ぎ）**：`StudentDetailView.tsx`の生徒状態変更のbusy/catch不足。再現・影響・修正指示・文面は上記UX-001節。
- **今回の優先5件**：OPS-001、OPS-002、UX-007、UX-006、UX-001。BUS-001はコード上解消として履歴に残し、UX-002と領収書・予約認証・権利・添付・通貨・メール・Appleカレンダー等は継続監視。解消を推定で増やさない。
- **確認済み**：`CLAUDE.md`、変更ファイル一覧、`ContactForm.tsx`、`contact/page.tsx`、`BusinessPage.tsx`、`contact.ts`、`submit.ts`、`validate.ts`、`20261202000025_contact_kind.sql`、`frontend/tests/contact.test.mjs`をGitHub mainから取得。新テストは存在するが実行結果未確認。**未検証**：公開URL `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/contact/` は閲覧ツールで取得できず、実機表示・送信・本番DB・Stripe・メール・Appleカレンダーは未検証。
- **Claude共通指示**：新規フォームと管理画面の既存部品のUI状態（focus/error/loading/disabled）、6言語の文字切れ、スマホ幅、通信断・連打・未接続、サーバー検証と冪等性、相談種別の非課金を回帰テスト。仕様の正本を尊重し、未承認事項を自動変更しない。本監査はコード・main・本番環境・PRのマージを行わない。


## 2026-12-02 07:15 JST 追加監査（前回06:16との差分）

**新規の問題なし。** GitHub compare `fcfd6b804c1bb95334cef748e81a05163a143ba4...main` は identical / 0 commits。main HEAD `fcfd6b804c1b`。前回以降の新しいコード変更はない。前回の課題の未解決・解消判断を維持する。

### 今回の優先5件（未解決）
1. **OPS-001｜最優先・継続／本番要検証**：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`、`.github/workflows/supabase-deploy.yml`。以前の監査がDB未反映を報告。現在の本番状態は不明。再現・検証：Actionsのデプロイ履歴とmigration履歴を読み取りで照合、テスト環境で保存・削除・予約重複拒否。影響：管理操作が失敗する可能性。Claude指示：本番更新は行わず、適用状況の証拠を確認して未反映分を報告。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**：`supabase/migrations/20261202000025_contact_kind.sql`、`supabase/functions/submit/index.ts`、`frontend/src/components/forms/ContactForm.tsx`。新しい `contact` kind のDB制約追加をコード確認。再現・検証：未適用DBの検証環境で問い合わせ送信、適用済み環境と比較。影響：相談フォーム送信失敗。Claude指示：DB/Edge Function/静的フロントのリリース整合を検証し、未適用なら安全なデプロイ計画を提示。改善前「送信できない理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」（本番の障害は未確認）。
3. **UX-007｜高・継続／コード確認**：`frontend/src/admin/lessons/StudentDetailView.tsx` SHA `5a180bba`。ふりがな保存で `await setStudentKana` 直後に成功通知、busy/catchなし。再現：通信断・遅延で保存／連打。影響：予約照合用ふりがなの保存失敗に気づけない。Claude指示：busy・try/catch/finally・role=alert・入力保持・成功時のみreload・通信失敗テスト。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認**：`frontend/src/admin/views/TeachersView.tsx` SHA `ab64c01a`。講師状態変更 `act()` で直接await、busy/catchなし。再現：通信遮断して承認・公開操作／連打。影響：公開状態誤認、重複送信。Claude指示：busy・例外処理・メモ保持・role=alert・成功時のみreload・テスト。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認**：`frontend/src/admin/lessons/StudentDetailView.tsx`。アーカイブ・再有効化・却下で `setStudentStatus` を直接await、busy/catchなし。再現：通信断で操作、遅延中に連打。影響：状態変更の誤認。Claude指示：busy/catch・成功時のみreload・再試行案内。可逆操作に余計な確認を追加しない。改善前「失敗時の案内なし」→改善後「生徒の状態を変更できませんでした。もう一度お試しください。」

### 解消・継続監視と検証範囲
- **BUS-001｜コード上解消・本番未検証**：`ContactForm.tsx` SHA `14fa5085` に入力→確認→結果、必須入力チェック、6言語辞書の連携がある。実送信はOPS-002と一緒に検証。旧「お問い合わせ先が準備中」は最新mainには当てはまらないため、未解決扱いに戻さない。
- **UX-002｜高・継続**：実施済み登録のbusy/catch不足は前節の詳細を維持。**UX-003/004/005**、権利・添付仕様・予約認証・通貨・納期・メール・Appleカレンダー・アクセシビリティも未解決または要検証のまま。確認できない本番障害を断定しない。
- **確認済み**：最新main、CLAUDE.md、ADMIN_UX_PLAN.md、ContactForm、TeachersView、StudentDetailView、contact migrationの内容とSHA、前回監査文書。**未検証**：公開/プレビュー画面の操作・スマホ/PC実機、Stripe、Apple CalDAV、メール、本番Supabase、最新Actionsデプロイ（GitHub APIのworkflow runs取得はコネクタで400エラー）。
- **実装上の留意点**：`ContactForm.handleSubmit` は `await submitContact(payload())` に局所的catchがない。submitContact内部の例外捕捉を別途調査し、ネットワーク例外が外へ漏れないことをテスト。現時点で新規の確定不具合とはしない。
- 本体コード、main、PRのマージ、本番環境は変更しない。保存対象はこの監査ファイルのみ。


## 今回の追加確認（2026-12-02 08:23 JST）

**新規の問題なし。** 前回07:15のmain HEAD `fcfd6b804c1bb95334cef748e81a05163a143ba4` と最新mainをGitHub compareで直接比較し、status=identical、ahead_by=0、変更ファイル0を確認。従来の「基準コミットからの累計」と異なり、今回は前回HEADとの直接比較である。

### 優先5件（新規0・継続5）
1. **OPS-001｜最優先・継続／本番要検証**：`docs/audits/PHASE0_AUDIT_20261201.md`、`supabase/migrations/20261201000024_simple_manage.sql`。過去の監査がDB未反映を報告。現在の本番DB適用履歴は未取得。検証はActions成功SHAとmigration履歴の照合、ステージングでのふりがな・削除・予約重複拒否。影響は管理操作失敗。Claudeは本番を変更せずデプロイ状況を照合する。改善前「保存できない理由が分からない」→改善後「現在この操作を完了できません。管理者にお問い合わせください。」
2. **OPS-002｜高・継続／本番要検証**：`frontend/src/app/[locale]/contact/page.tsx` と問い合わせ受付用migration・Edge Function。コード上は `ContactForm` を描画することを再確認したが、contact種別の本番DB反映・送信成功は未検証。再現・検証はステージングでWeb/DXから問い合わせを送信し、案件登録と失敗時表示を照合。影響は相談機会の損失。Claudeはフロント・Edge Function・DB migrationのバージョン整合を確認。改善前「送信に失敗した理由が分からない」→改善後「お問い合わせを送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」
3. **UX-007｜高・継続／コード確認**：`frontend/src/admin/lessons/StudentDetailView.tsx`。ふりがな保存は `await repo!.lessons.setStudentKana(...)` の直接呼出しでbusy/catchなし。通信遮断時の保存失敗、遅延時の連打を検証。予約照合失敗の恐れ。Claudeはbusy・try/catch/finally・入力保持・role=alert・成功時のみ再取得を追加。改善前「失敗時の案内なし」→改善後「ふりがなを保存できませんでした。入力内容は残っています。もう一度お試しください。」
4. **UX-006｜高・継続／コード確認**：`frontend/src/admin/views/TeachersView.tsx`。 `act()` は `await repo.setTeacherStatus(...)` を直接実行しbusy/catchなし。通信遮断で承認・公開操作を試し、メモ保持と連打を確認。公開状態の誤認リスク。Claudeは共通busy・エラー表示・成功時のみreloadと失敗テストを追加。改善前「失敗時の案内なし」→改善後「講師の状態を変更できませんでした。入力内容は保持されています。もう一度お試しください。」
5. **UX-001｜高・継続／コード確認**：`frontend/src/admin/lessons/StudentDetailView.tsx`。生徒のアーカイブ・再有効化・却下の直接awaitにbusy/catchなし。通信遮断・連打で状態不一致を検証。Claudeはbusy・catch・成功時のみreloadを共通化し、可逆操作への不要な確認を追加しない。改善前「失敗時の案内なし」→改善後「変更できませんでした。もう一度お試しください。」

### その他の確認と限界
- **コード上解消維持**：旧BUS-001の問い合わせ導線は `contact/page.tsx` が `ContactForm` を表示。公開環境の送信動作は未検証。
- **継続監視**：UX-002の実施済み登録連打、領収書冪等性、氏名＋電話中4桁照合の総当たり耐性、添付仕様の相違、料金・納期・円/USD・6言語・通知・メール・Apple CalDAV・テスト不足。特に `LESSON_BOOKING_DESIGN.md` は照合失敗の回数制限なしを明記し、`ADMIN_UX_PLAN.md` は添付維持を記載。仕様の無断変更はしない。
- **実画面未検証**：GitHub Pages日本語トップへのアクセスを試みたが閲覧ツールで取得できなかった。スマホ/PC実操作・アクセシビリティ実測、本番Supabase、Stripe、メール、Appleカレンダーは未検証。確認できない動作を不具合確定としない。
- **保存範囲**：この監査ファイルのみ。main・本体コード・PRのマージ・本番環境の変更なし。


## 2026-12-09 15:22 JST｜定期UX・ホスピタリティ・デバッグ監査

### 差分と検証範囲
- **確認済み**：GitHub compare `bced0c25...main` は ahead 7コミット・変更30ファイル（これは12:17基準の累積であり、14:23からの増分ではない）。最新mainの CLAUDE.md、CI、Cloudflare Pages workflow、管理ログイン、UI設計書、決定0010、Disclosure/FilterPanelを取得して確認。前回14:23の監査で指摘された2件はコード上未解消。
- **新規の問題なし（今回確認できた範囲）**。14:23時点のmain HEAD SHAを監査本文から特定できていないため、前回からの厳密なコミット増分は未確定。未確認部分を新規なしと断定しない。
- **未検証**：straura.jp/Cloudflareプレビューのブラウザ操作、実機スマホ/PC、実CI実行、Supabase/Stripe/メール/Apple CalDAV。コード読解に基づくリスクと本番で再現した障害を区別する。

### 優先5件（根拠・再現・影響・Claudeへの指示）

1. **OPS-CI-001｜最優先・継続／コード確認**：`.github/workflows/cloudflare-pages.yml` と `.github/workflows/ci.yml`。デプロイは独立jobで lint/npm test/翻訳検査の成功を待たない。再現：テスト失敗する変更をPRで検証し、deploy jobの依存関係を確認（実デプロイは行わない）。**推測影響**：品質検査が失敗しても公開される。**Claude指示**：lint・test・build・翻訳・サイト検査を本番デプロイの必須ゲートとし、PRプレビューと本番を分離、失敗時はdeployを実行しない。改善前「ビルド成功なら公開可能」→改善後「必須品質検査が完了していないため、公開を停止しました。」
2. **ADM-AUTH-001｜高・継続／コード確認**：`frontend/src/admin/views/LoginView.tsx`。submitは `await adminAuth.login` と `await refreshSession` にtry/catch/finallyなし。再現：認証処理/セッション更新をrejectさせ、busy解除・再試行可否をテスト。**推測影響**：ログイン送信中で固着、未処理Promise。**Claude指示**：例外捕捉、finallyでbusy解除、パスワードの安全なクリア、role=alert、ログイン/セッション更新失敗のテスト。改善前「送信中…」のまま→改善後「ログインを完了できませんでした。通信状況をご確認のうえ、再度お試しください。」
3. **DOC-UI-001｜高・継続／文書確認**：`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`。旧「5 results per page」「Never show a PDF until rights_status=approved」「Sakura hosting」および旧ブランドSONARIAの表示仕様が残る。再現：本文と決定0004/0008/0009/0010・実装を対照。**推測影響**：Claudeによる仕様の逆戻り。**Claude指示**：承認済みのデザイントークンは維持し、旧条件を「歴史的なプロトタイプ仕様」と明示するか現行決定へ改訂。改善前「Sakura hosting capabilities must be confirmed」→改善後「配信はCloudflare Pages。詳細は決定0008・0010を参照」。改善前「Never show a PDF ... approved」→改善後「pendingを含む公開条件は決定0004に従い、権利上の公開可否を別途検証」。
4. **CAT-QUALITY-001｜高・継続／前回コード監査から継承**：`frontend/scripts/lib/catalogCheck.mjs`。新規作品のパート欠落・公開可能な版なしが警告止まりになる可能性。今回はファイルの再取得・実行は未実施。再現：新規作品にスコアのみ/公開版なしのfixtureを投入し、CI終了コードを確認。**推測影響**：演奏に必要なパート譜が欠けた作品の公開。**Claude指示**：既存作品への警告運用と決定0004を維持しつつ、新規作品の重大不備をfailにする回帰テスト。改善前「検査完了」→改善後「必要なパート譜が揃っていません。公開前に版を確認してください。」
5. **OPS-LAUNCH-001｜最優先・継続／本番未検証**：`docs/decisions/0010-production-launch-straura-jp-20261209.md`、`.github/workflows/cloudflare-pages.yml`、`frontend/src/admin/views/LoginView.tsx`、Supabase/予約通知関連。決定0010は本番公開後にSupabase deploy・ALLOWED_ORIGINS/PUBLIC_SITE_URLの調整を求めるが実適用は未確認。再現：本番設定の読み取りとステージングで問い合わせ・予約・メール・Apple Calendar連携を通し確認。**推測影響**：公開ページは見えるが申込・予約が失敗する。**Claude指示**：秘密情報を公開せず設定整合・CORS・予約・メール・通貨・納期・添付無効化方針・カレンダーを検証、失敗は明示。改善前「送信できませんでした」→改善後「申込を送信できませんでした。入力内容は保持されています。時間をおいて再度お試しください。」

### 継続引継ぎ
検索/講師の共通FilterPanelとDisclosureはコード上導入済み。キーボード操作・フォーカス移動・画面読み上げ・モバイル表示は実機未検証。本人照合429の設計文書との矛盾、レッスン時間9時/10時、通知/銀行振込/円USD/多言語/添付/管理画面の失敗時表示、楽譜権利確認、セキュリティとE2E不足は未解決または未検証として継承。既存の監査記録は削除せず、この追記を最新版の末尾に置く。本体コード・main・PRマージは変更しない。


## 2026-12-09 18:20 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（今回確認できた範囲）。** 前回17:14時点のmain HEAD `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` と最新mainをGitHub compareで直接比較：status=identical、ahead=0、変更ファイル=0。最新mainのCLAUDE.md、CI/Cloudflare配信、管理ログイン、R2同期、UI設計書、AdSenseローダーを再取得し、既知の課題が残存することをコードで確認した。過去の未解決課題・監査履歴は本書の前節を維持する。

### 優先5件（確認済みと推測を区別）

1. **OPS-CI-001｜最優先・継続・コード確認**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：Cloudflare deploy jobは独立しておりCI成功の依存条件がない。再現：検証PRでlint/test失敗時のデプロイ可否を調査（本番公開しない）。推測影響：不合格変更が本番配信される。Claude指示：同一コミットの必須検査成功を公開の条件にし、PRプレビューと本番を分離、回帰テストを追加。文面：改善前「ビルド完了、公開」→改善後「必須検査が完了していないため公開を停止しました」。
2. **R2-INTEGRITY-001｜最優先・継続・コード確認**。対象：`tools/r2/sync-releases.mjs`。根拠：アップロード前にSHA-256を算出するが、`t.sha256`との比較を行わずPUTする。既存マニフェストも`!done.sha256`なら済み判定になる。再現：期待SHA不一致・既存SHA欠落のfixtureでアップロード可否を検証（実R2変更なし）。推測影響：不一致PDFの配信。Claude指示：期待SHAがある場合は照合必須、欠落マニフェストは再検証、テスト追加。文面：改善前「R2に複製しました」→改善後「PDFのSHA-256を照合して複製しました」。
3. **ADM-AUTH-001｜高・継続・コード確認**。対象：`frontend/src/admin/views/LoginView.tsx`。根拠：`adminAuth.login`と`refreshSession`にtry/catch/finallyがない。再現：各Promiseをrejectしbusy・再試行・エラー表示をテスト。推測影響：例外時の画面固着・説明不足。Claude指示：finallyによるbusy解除、エラー通知、パスワードの安全なクリア、テストを追加。文面：改善前「送信中…」のまま→改善後「ログインを完了できませんでした。通信状況をご確認のうえ再度お試しください」。
4. **ADS-SPA-001｜高・継続・コード確認／本番影響未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`、`frontend/tests/adsense.test.mjs`。根拠：除外ページでScriptコンポーネントを非表示にするが、既に読み込まれた外部スクリプトのSPA遷移時の広告描画までは保証しない。再現：広告許可ページ→問い合わせ/法務ページのクライアント遷移と直接表示をE2E比較。推測影響：除外ページに広告が残る。Claude指示：AdSense管理画面のページ除外設定を確認し、SPA E2Eを追加。審査前MODE=offを維持。文面：改善前「除外ページではコードを読み込まない」→改善後「直接アクセス・サイト内遷移の両方で広告が表示されないことを検証する」。
5. **DOC-UI-001｜高・継続・文書確認**。対象：`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`、`CLAUDE.md`。根拠：旧5件表示・rights approved限定・Sakura配信・旧ブランド説明が残る。CLAUDE.mdも改名前後の確定記述が同居。再現：決定0004/0008/0009/0010と文書を対照。推測影響：Claudeが古い仕様へ戻す。Claude指示：承認済みデザインは保持しつつ現行決定を優先し、旧仕様は履歴として明示。文面：改善前「Sakura hosting capabilities must be confirmed」→改善後「本番配信はCloudflare Pages（決定0008・0010）」。

### 継続監視・限界
一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、共通FilterPanel/Disclosure、管理操作数、料金・納期・円/USD・6言語、通知/メール、予約照合429、Apple CalDAV、添付方針、楽譜権利・カタログ検査、Supabase/Stripe本番連携は従来の未解決または要検証として継承。今回のコード確認は本番障害の再現を意味しない。公開/プレビュー画面の実ブラウザ操作、実機、CI実行、本番サービス連携は未検証。本体コード・main・他ファイル・PRマージは変更しない。


## 2026-12-09 20:19 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** GitHub compare による前回19:20の main HEAD `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` と今回 main の比較は `identical`、追加0コミット・変更0ファイル。今回、main の `CLAUDE.md`、`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`、`tools/r2/sync-releases.mjs`、`frontend/src/admin/views/LoginView.tsx`、`frontend/src/components/ads/AdSenseLoader.tsx`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` を再取得し確認した。従前の監査本文・未解決課題を削除せず引き継ぐ。

### 優先5件（対象・根拠・再現・影響・Claude向け修正）

1. **OPS-CI-001｜最優先・継続・コード確認**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：Cloudflare の `deploy` は `npm ci`、ビルド、production checksを実行するが、別ワークフローCIのlint・npm test・翻訳検査成功への依存はない。再現：隔離PR/テスト環境で lint/test を失敗させ、公開ジョブの実行条件を確認。本番へ失敗コードを公開しない。**推測影響**：不合格の変更が本番へ配信されうる。**Claude指示**：同一SHAの必須品質検査成功を公開前提に設定し、PRプレビューと本番を分離、失敗時は停止。改善前「ビルド成功のため公開」→改善後「必須品質検査が完了していないため公開を停止しました」。

2. **R2-INTEGRITY-001｜最優先・継続・コード確認**。対象：`tools/r2/sync-releases.mjs`。根拠：済み判定は `(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` を使い、既存マニフェストのSHA欠落を許容する。前回確認のアップロード前照合不足も継続。再現：期待SHAと実PDFが異なるケース・既存マニフェストSHA欠落をモックし、PUT・skipの動作を検証。**推測影響**：不一致のPDFが配信される。**Claude指示**：期待SHAがある場合は実ファイルの照合を必須にし、不一致は失敗、欠落マニフェストは再検証、回帰テスト追加。改善前「R2へ複製しました」→改善後「PDFのSHA-256を照合して複製しました」。

3. **ADM-AUTH-001｜高・継続・コード確認**。対象：`frontend/src/admin/views/LoginView.tsx`。根拠：`submit` 内で `adminAuth.login` をawaitした後に `setBusy(false)` を呼ぶがtry/finallyがない。`refreshSession`の例外も捕捉しない。再現：ログイン・セッション更新Promiseをrejectさせ、busy解除と再試行を確認。**推測影響**：送信中のまま固着、未処理例外。**Claude指示**：try/catch/finallyで状態を復旧、パスワードを消去、role=alertで案内、例外系テスト追加。改善前「送信中…」のまま→改善後「ログインを完了できませんでした。通信状況をご確認のうえ再度お試しください」。

4. **ADS-SPA-001｜高・継続・コード確認／実害未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。根拠：除外パスではScriptを返さないが、許可ページで既に読み込まれた広告スクリプトのSPA遷移後の挙動までは保証しない。再現：広告有効の検証環境で許可ページから問い合わせ/法務へクライアント遷移、直接アクセスと比較。**推測影響**：除外ページへの広告残存。**Claude指示**：AdSense側のページ除外を確認し、遷移E2Eを追加。審査前は広告無効を維持。改善前「除外ページでは広告コードを読み込まない」→改善後「直接アクセス・サイト内遷移の双方で広告が表示されないことを確認する」。

5. **DOC-UI-001｜高・継続・文書確認**。対象：`CLAUDE.md`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`。根拠：CLAUDE.mdに「正式名称STRAURA」と「正式名称SONARIAのまま」が同居。UI設計書に「5 results per page」「rights_status=approvedまでPDF非公開」「SONARIA / SONG × ARIA」が残存。再現：決定0004/0009/0010と文書・実装を照合。**推測影響**：Claudeが旧仕様へ回帰。**Claude指示**：現行決定を優先、旧仕様を履歴として明示し、承認済みデザインの外観は保持。改善前「Never show a PDF ... approved」→改善後「pendingを含む公開条件は決定0004に従い、法的な再配布可否は別途検証する」。

### 監査範囲と未検証事項

利用者・生徒・講師のスマホ/PC導線、フォーカス・コントラスト・読み上げ、検索FilterPanel、フォーム・モーダル、管理操作数、料金・納期・円/USD・6言語、メール・通知、予約の本人照合429・時間帯、Appleカレンダー、添付廃止、権利・カタログ検査、Supabase・Stripe等は従来の未解決・要検証事項を継承。公開・プレビューの実ブラウザ操作、実機、CI実行、本番サービス連携は今回未実施。コード上の懸念を本番障害と断定しない。本体コード・他ファイル・mainは変更せずPRをマージしない。


## 2026-12-09 22:19 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回21:16のmain HEAD `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` と今回mainのGitHub compareは identical（追加0コミット、変更0ファイル）。今回、mainの `CLAUDE.md`、`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`、`tools/r2/sync-releases.mjs`、`frontend/src/admin/views/LoginView.tsx`、`frontend/src/components/ads/AdSenseLoader.tsx`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` を再取得し、blob SHAを確認。新規の実行時障害を確認したものではない。既存監査履歴と未解決課題は上記全文を維持。

### 優先5件（根拠・再現・影響・Claude修正指示）

1. **OPS-CI-001｜最優先・継続・設定確認**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：別CIのlint/test成功を本番deployの必須依存としていない構成（前回から対象ファイルSHA不変）。再現：隔離環境でテストを失敗させdeploy条件を確認。推測影響：不合格コードの公開。Claude指示：同一コミットSHAの必須チェック成功後のみ本番配信し、PRプレビューと分離する。文面改善前「ビルド成功のため公開」→改善後「必須検査が完了していないため公開を停止しました」。

2. **R2-INTEGRITY-001｜最優先・継続・コード確認**。対象：`tools/r2/sync-releases.mjs`。根拠：既存マニフェストSHA欠落を済み判定で許容し、期待SHAと実体SHAの厳格な照合が不足（前回からSHA不変）。再現：期待SHA不一致とマニフェストSHA欠落をモックしてPUT/skipを検査。推測影響：誤版PDFの配信。Claude指示：アップロード前照合を必須化し、不一致停止・欠落時再検証・回帰テストを実装。改善前「R2へ複製しました」→改善後「PDFのSHA-256を照合して複製しました」。

3. **ADM-AUTH-001｜高・継続・コード確認**。対象：`frontend/src/admin/views/LoginView.tsx`。根拠：ログイン/セッション更新のPromise例外時にbusy解除を保証するfinallyがない（SHA不変）。再現：ログインPromiseをrejectさせ送信状態と通知を確認。推測影響：操作不能と再試行困難。Claude指示：try/catch/finally、role=alert、パスワードクリア、例外テストを追加。改善前「送信中…」のまま→改善後「ログインを完了できませんでした。通信状況をご確認のうえ再度お試しください」。

4. **ADS-SPA-001｜高・継続・コード確認／本番影響未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。根拠：除外パスでScriptを返さないが、先にロードされた外部広告の遷移後描画を保証しない。再現：広告許可ページ→問い合わせ/法務ページのSPA遷移と直アクセスをE2E比較。推測影響：除外ページへの広告残存。Claude指示：AdSense管理画面の除外設定とE2Eを併用し、審査前MODE=off維持。改善前「除外ページで広告コードを読み込まない」→改善後「直接アクセス・サイト内遷移の双方で広告が表示されないことを検証する」。

5. **DOC-UI-001｜高・継続・文書確認**。対象：`CLAUDE.md`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`。根拠：旧ブランド・5件表示・approved限定公開などの記述が現行決定/実装と混在（SHA不変）。再現：決定0004/0008/0009/0010と対照。推測影響：自動修正時の仕様回帰。Claude指示：現行決定を優先し旧記述を履歴と明記、承認済みUI外観は保持。改善前「approvedまでPDF非公開」→改善後「pendingを含む公開条件は決定0004に従い、再配布権利は別途検証」。

### 継続監視と検証限界

利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、共通ウィジェット・フォーム・モーダル、管理操作数、料金・納期・通貨・多言語、通知・メール・予約・Appleカレンダー・添付方針、カタログ権利・品質、Supabase/Stripe本番連携は既存監査の未解決/要検証を引き継ぐ。公開/プレビューの実ブラウザ操作、実機、CI実行、決済やメール等の本番接続は未実施。コード上の懸念と実害を区別する。本体コード・他ファイル・mainは変更せず、PRをマージしない。


## 2026-12-09 23:16 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（確認範囲）。** 前回22:19のmain HEAD `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` と今回mainのGitHub compareは identical（追加0コミット、変更0ファイル）。最新mainの `CLAUDE.md`、`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`、`tools/r2/sync-releases.mjs`、`frontend/src/admin/views/LoginView.tsx`、`frontend/src/components/ads/AdSenseLoader.tsx`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md` を取得。既存監査の未解決事項・履歴は上記全文を保持。公開 `https://straura.jp/` は閲覧ツールで取得不可（表示・動作未検証）。

### 重要度上位5件（確認済みと推測を区別）

1. **OPS-CI-001｜最優先・継続｜設定確認済み**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：deployワークフローは独立しており、CIのlint/test/翻訳検査の成功を同一SHAで必須依存にしていない。再現：隔離したPR環境でlint/testを意図的に失敗させdeployの起動・公開条件を検証（本番に失敗コードを公開しない）。**推測影響**：品質検査に不合格のコードが公開される。**Claude修正指示**：本番デプロイを同一SHAの必須検査成功後に限定し、PRプレビューと本番の条件を分離、失敗時は公開停止。**文面改善前→後**：「ビルド成功のため公開」→「必須品質検査が完了していないため公開を停止しました」。

2. **R2-INTEGRITY-001｜最優先・継続｜コード確認済み**。対象：`tools/r2/sync-releases.mjs`。根拠：既存manifestにSHAが欠けてもスキップしうる条件があり、期待SHAと実PDFのアップロード前照合が不足。再現：期待SHA不一致とmanifest SHA欠落のモックを使いPUT/skipを検査。**推測影響**：誤版・破損PDFの配信。**Claude修正指示**：期待SHAがある場合は実ファイルを照合し不一致で停止、SHA欠落manifestは再検証、回帰テスト追加。**文面改善前→後**：「R2へ複製しました」→「PDFのSHA-256一致を確認して複製しました」。

3. **ADM-AUTH-001｜高・継続｜コード確認済み**。対象：`frontend/src/admin/views/LoginView.tsx`。根拠：`adminAuth.login`と`refreshSession`のawaitをtry/catch/finallyで保護していない。再現：それぞれのPromiseをrejectさせbusy解除・再試行・エラー表示を確認。**推測影響**：送信中のまま固着、再試行困難。**Claude修正指示**：finallyでbusy解除、catchでrole=alert表示、パスワード消去、例外系テスト追加。**文面改善前→後**：「送信中…」のまま→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **ADS-SPA-001｜高・継続｜コード上の懸念、本番実害未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。根拠：除外ページで新たなScriptを返さないだけでは、許可ページで既にロードされた外部自動広告のSPA遷移後の描画を保証できない。再現：広告有効な隔離環境で許可ページから問い合わせ・法務ページへクライアント遷移し直接アクセスと比較。**推測影響**：除外ページへの広告残存。**Claude修正指示**：AdSense側ページ除外を設定・検証し、遷移E2Eを追加。審査前はMODE=offを維持。**文面改善前→後**：「除外ページでは広告コードを読み込まない」→「直接アクセス・サイト内遷移の双方で広告が表示されないことを確認する」。

5. **DOC-UI-001｜高・継続｜文書確認済み**。対象：`CLAUDE.md`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`。根拠：正式名称STRAURAとSONARIAのままという相反する記述、旧検索件数・approved限定公開等が現行決定と混在。再現：決定0004/0008/0009/0010と該当文書を対照。**推測影響**：Claudeの修正で旧仕様へ回帰。**Claude修正指示**：決定文書を優先し旧記述は履歴と明示、承認済みUI外観は保持。**文面改善前→後**：「approvedまでPDF非公開」→「pendingを含む公開条件は決定0004に従い、再配布権利は別途検証」。

### その他の監査対象と限界

一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、共通ボタン・フォーム・モーダル・エラー表示、管理画面操作数、料金・納期・円/USD・多言語、通知・メール・予約・Appleカレンダー・添付廃止、権利・カタログ、Supabase/Stripe等の未解決/要検証事項を従来の監査記録から継承。mainに差分がないため新たなコード起因の不具合は確認していないが、未検証箇所に問題がないという意味ではない。スマホ・PC実機、実ブラウザ操作、CI実行、本番の外部連携は未検証。本体コード・他ファイル・mainは変更せずPRをマージしない。


## 2026-12-10 00:14 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（今回確認範囲）。** 前回main `7454849f865f18d9ef4116b4baa4d09e5fe66cb6` からGitHub compareで **2コミット・3ファイル変更**を確認。変更は `docs/ads/ADSENSE_AUDIT_20261209.md`（+3/-32）、`frontend/src/data/scores/workTexts.json`（+418）、`frontend/translations/status.json`（+812）。変更された解説と翻訳ステータスの内容を取得。AdSense監査文書は29作品の解説を6言語で追加したと記載するが、実ブラウザでの反映・翻訳品質・出典の独立検証は未実施。最新mainの `CLAUDE.md`、CI、R2同期、管理ログイン、広告ローダー、UI設計書も再取得し、既知問題の対象コードが引き続き存在することを確認。公開 `https://straura.jp/` は閲覧ツールで取得不可。

### 重要度上位5件（確認と推測を分離）

1. **OPS-CI-001｜最優先・継続｜設定確認**。対象：`.github/workflows/cloudflare-pages.yml`、`.github/workflows/ci.yml`。根拠：デプロイの独立実行と、必須CI成功を同一SHAで待つ依存関係の不足。再現：隔離PRでlint/test失敗時の本番公開条件を確認（本番を破壊しない）。**推測影響**：品質検査に不合格のコード公開。**Claude指示**：必須検査の成功を同一SHAでゲート化し、プレビューと本番を分離、失敗時は配信停止。文面：改善前「ビルド成功のため公開」→改善後「必須品質検査が完了していないため公開を停止しました」。

2. **R2-INTEGRITY-001｜最優先・継続｜コード確認**。対象：`tools/r2/sync-releases.mjs`。根拠：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` でSHA欠落時もスキップし、PUT直前の実SHAと期待SHAの照合がない。再現：期待SHA不一致、manifest SHA欠落のモックでskip/PUTを検証。**推測影響**：誤版・破損PDFの配信。**Claude指示**：アップロード前のSHA照合、不一致停止、SHA欠落時の再検証、回帰テストを追加。文面：改善前「R2へ複製しました」→改善後「PDFのSHA-256一致を確認して複製しました」。

3. **ADM-AUTH-001｜高・継続｜コード確認**。対象：`frontend/src/admin/views/LoginView.tsx`。根拠：`adminAuth.login` と `refreshSession` のawaitに例外捕捉とfinallyがない。再現：Promise rejectを注入しbusy・再試行・アラートを検証。**推測影響**：ログインが送信中のまま固着する可能性。**Claude指示**：try/catch/finallyで状態を回復し、パスワード消去・role=alert・例外テストを追加。文面：改善前「送信中…」→改善後「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **ADS-SPA-001｜高・継続｜コード上の懸念、本番未確認**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`、`frontend/src/lib/adsense.ts`。根拠：除外パスで新規Scriptを描画しないが、許可ページで既に読み込んだ自動広告の遷移後非表示を保証する処理はない。再現：隔離した広告有効環境で許可ページ→法務・申込ページへのSPA遷移と直アクセスを比較。**推測影響**：除外ページに広告が残る可能性。**Claude指示**：AdSense管理画面のページ除外と遷移E2Eを組み合わせ、承認前MODE=offを維持。文面：改善前「除外ページでは広告コードを読み込まない」→改善後「直接アクセスとサイト内遷移の双方で広告が表示されないことを確認する」。

5. **DOC-UI-001｜高・継続｜文書確認**。対象：`CLAUDE.md`、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`。根拠：前者にSTRAURA確定とSONARIA正式名称の旧記述が同居し、後者には旧検索5件表示・approved限定PDF公開の記述が残る。再現：決定0004/0009/0010と突合。**推測影響**：Claudeによる旧仕様への回帰。**Claude指示**：決定文書を優先し旧記述を履歴として分離、承認済み外観は維持。文面：改善前「approvedまでPDF非公開」→改善後「公開条件は決定0004に従い、再配布権利は別途検証」。

### 継続監視・限界

一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ボタン・フォーム・モーダル・エラー表示、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、権利確認・Supabase・Stripeなどは従来の未解決/要検証課題を全文継承。今回変更された29作品の解説は公開画面の可読性改善の可能性があるが、実ブラウザ・実機・CI・本番連携を確認していないため解消判定はしない。本体コード・他ファイル・mainは変更せずPRもマージしない。


## 2026-12-10 01:19 JST｜差分UX・ホスピタリティ・デバッグ監査

**新規の問題なし（コード・文書の確認範囲）。** GitHub compareで前回のmain `e51bf6649362d196ab4244410a40f520d1f67c9a` と現行mainが同一（0コミット、0変更ファイル）。`CLAUDE.md`、UI設計書、Cloudflare Pages・CI、R2同期、管理画面ログイン、AdSenseローダーをmainから再取得。対象のblob SHAは前回監査から変化なし。新規の不具合発生や既知問題の解消を示す差分はない。以下の未解決事項は前回までの記録を全文継承する。

### 重要度上位5件（確認済みと推測を区別）

1. **OPS-CI-001｜最優先・継続**。対象：`.github/workflows/cloudflare-pages.yml`（04e2ca51）、`.github/workflows/ci.yml`（5b567a04）。**確認済み**：本番デプロイは独立workflowであり、同一SHAのCI lint/test/翻訳検査成功への明示的な依存がない。**再現**：隔離したPRで必須CI失敗を模擬し、deployの実行条件を検査（本番公開はしない）。**影響（推測）**：検査不合格の変更が公開される。**Claude向け修正指示**：本番公開を同一SHAの必須検査成功後に限定し、プレビューを別扱いにする。**文面改善前→後**：「ビルド成功のため公開」→「必須品質検査が完了していないため公開を停止しました」。

2. **R2-INTEGRITY-001｜最優先・継続**。対象：`tools/r2/sync-releases.mjs`（e25a0e83）。**確認済み**：`(!v.sha256 || !done.sha256 || done.sha256 === v.sha256)` はSHA欠落時にもサイズ一致でスキップでき、ダウンロード後に計算したSHAをカタログ期待値と照合せずPUTする。**再現**：期待SHA不一致とmanifest SHA欠落をモックしPUT・skipの動作を確認。**影響（推測）**：誤版・破損PDF配信。**Claude向け修正指示**：期待SHA照合必須、不一致時停止、欠落manifest再検証、回帰テスト追加。**文面改善前→後**：「R2へ複製しました」→「PDFのSHA-256一致を確認して複製しました」。

3. **ADM-AUTH-001｜高・継続**。対象：`frontend/src/admin/views/LoginView.tsx`（bc948e0a）。**確認済み**：`adminAuth.login` と `refreshSession` のawaitにcatch/finallyがない。**再現**：Promise rejectを注入してbusy、パスワード消去、再試行とrole=alertを確認。**影響（推測）**：ログイン送信中の固着・復旧不能。**Claude向け修正指示**：try/catch/finallyで復旧し、例外時の案内とテストを追加。**文面改善前→後**：「送信中…」→「ログイン処理を完了できませんでした。通信状況をご確認のうえ、もう一度お試しください」。

4. **ADS-SPA-001｜高・継続（本番発生未確認）**。対象：`frontend/src/components/ads/AdSenseLoader.tsx`（00241573）、`frontend/src/lib/adsense.ts`。**確認済み**：除外パスでは新規Scriptを描画しないが、許可ページで読み込み済みの外部自動広告の遷移後非表示を保証する実装は確認できない。**再現**：隔離環境で広告許可ページから法務・申込ページへSPA遷移し、直アクセスと比較。**影響（推測）**：除外ページへの広告残留。**Claude向け修正指示**：AdSense側ページ除外とE2E検証を追加し、審査前はMODE=off。**文面改善前→後**：「除外ページでは広告コードを読み込まない」→「直接アクセスとサイト内遷移の両方で広告非表示を検証する」。

5. **DOC-UI-001｜高・継続**。対象：`CLAUDE.md`（95013172）、`docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md`（7fe11873）。**確認済み**：STRAURA確定と「正式名称SONARIAのまま」の記述が同居。UI設計書には旧SONARIA表示、approved限定PDF、さくらホスティング前提などが残る。**再現**：決定0004・0008・0009・0010と照合。**影響（推測）**：Claudeが旧仕様へ回帰する。**Claude向け修正指示**：確定決定を優先し旧記述を履歴欄へ移動、承認済みUIトークンは保持。**文面改善前→後**：「正式名称はSONARIAのまま」→「対外ブランドはSTRAURA。内部識別子はSONARIAを維持」。

### 監査範囲・制約
一般利用者・生徒・講師のスマホ/PC導線、アクセシビリティ、ウィジェット・ボタン・フォーム・モーダル・エラー表示、管理操作数、料金・納期・円/USD・6言語、通知・メール・予約・Appleカレンダー・添付廃止、権利・Supabase・Stripeの未解決/要検証事項は過去記録を引き継ぐ。今回は公開・プレビュー画面のブラウザ操作、実機、CI実行、外部連携の本番動作を確認していないため、正常動作や解消を断定しない。コード変更・main変更・PRマージなし。
