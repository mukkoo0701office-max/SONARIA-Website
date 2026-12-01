# Apple カレンダー連携（iCloud CalDAV）

SONARIA のレッスンの予定（【希望】【確定】）を、iPhone の「カレンダー」に自動で写す仕組み。

## 仕組み
- 正本は SONARIA のデータベース（`calendar_events` の「あるべき状態」）。iCloud はその写し
- 写すタイミング: 予約申請を受け付けたとき／確定・再調整・取り消しなどの操作のあと／ホーム・カレンダー・申請の画面を開いたとき
- カレンダー: 「SONARIA レッスン」（無ければ自動で作る。名前は GitHub の Variables `APPLE_CALDAV_CALENDAR` で変えられる）
- 予定の中身
  - タイトル: 【希望】／【確定】＋氏名｜レッスン（テストは【テスト】も）
  - メモ: 次にやること。URL: 管理画面（【希望】はその日を選んだ状態の申請）
  - 名前以外の個人情報は入れない
  - 【希望】は「空き時間」扱い（ほかの予定を押さえない）、【確定】は「予定あり」
- 確定すると【希望】は消え、【確定】が 1 件だけ残る。テストデータを消すと iCloud の予定も消える（`private.calendar_tombstones`）
- 失敗した分は次の機会に再試行（8 回まで）。状態は管理画面「カレンダー」の「Apple カレンダー連携」で見られる

## 設定（最初に一度だけ）
1. https://account.apple.com （Apple ID の管理）にサインイン →「サインインとセキュリティ」→「App 用パスワード」→「+」
   - 名前は「SONARIA」など。表示された `xxxx-xxxx-xxxx-xxxx` をコピー（通常のパスワードは使わない）
2. GitHub の Secrets（https://github.com/mukkoo0701office-max/SONARIA-Website/settings/secrets/actions）に登録
   - `APPLE_CALDAV_USER`: Apple ID のメールアドレス
   - `APPLE_CALDAV_PASSWORD`: 1 の App 用パスワード
3. `Supabase deploy` を実行
4. 管理画面「カレンダー」→「Apple カレンダー連携」→「今すぐ同期」。iPhone の「カレンダー」に「SONARIA レッスン」が出る

## やめるとき
- GitHub の Secrets から 2 つを消して `Supabase deploy` を実行し、Supabase の Secrets（`APPLE_CALDAV_USER`・`APPLE_CALDAV_PASSWORD`）も消す
- App 用パスワードは Apple ID の管理画面でいつでも取り消せる
