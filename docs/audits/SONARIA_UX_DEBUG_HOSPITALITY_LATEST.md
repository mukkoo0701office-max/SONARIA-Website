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
