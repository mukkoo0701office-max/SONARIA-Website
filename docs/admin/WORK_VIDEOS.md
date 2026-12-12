# 作品ページの演奏動画（YouTube）

- 決定: 2026-12-12 運営者の承認「作品ごとに YouTube の演奏動画を 1 本、自動で作品ページに添える」
- 仕組み: GitHub Actions（毎日 1 回・`.github/workflows/work-videos-refresh.yml`）→ Supabase の関数 `work-videos-refresh` → YouTube Data API v3（API キー）→ データベースの `work_videos`
- 作品ページ: ページを開いたあとに `public.work_video(作品 ID)` を読み、動画があるときだけ「演奏動画」の欄を出す。サムネイルと再生ボタンだけを先に出し、押したときに youtube-nocookie.com の埋め込みを読み込む。再生回数・高評価の数は出さない
- 管理画面: 「演奏動画」（`/admin/videos/`）で、作品ごとに別の動画に固定する・いまの動画を止めて次の予備に進める・動画を出さない、を操作する
- 鍵は GitHub の Secrets → Supabase の secrets だけに置く（リポジトリに置かない）

## 作品の一覧の渡し方

関数は、サイトが書き出す `https://straura.jp/data/work-videos.json`（`frontend/src/app/data/work-videos.json/route.ts`）を読む。

- 作品の正本は `catalog.json`。データベースに作品の一覧を二重に持たない（作品を足しても、サイトに出れば次の日から対象になる）
- GitHub Actions から一覧を送らせる形にしないのは、公開の関数に誰でも任意の作品 ID を送れてしまうため。関数が自分でサイトから取りにいく
- 中身は検索と照合に使う項目だけ（作品 ID・作曲家の名前・曲名・作品番号）

## 選び方（`supabase/functions/_shared/youtube.ts`）

1. 作品ごとに search.list を 1 回（作曲家・曲名・作品番号。埋め込みできる動画だけ・15 件）
2. videos.list を 1 回（題名・長さ・権利つきか・再生回数・高評価・埋め込みの可否・年齢制限・公開状態）、channels.list を 1 回（チャンネルの説明）
3. 除外: 埋め込み不可・年齢制限・ライブ配信（予定・配信中）・非公開・止めた動画・作曲家も作品も題名に無い動画
4. 点数: 人気 log10(再生回数+1) ＋ 評価（高評価 ÷ 再生回数。4% で満点の 3）＋ 公式（Topic チャンネル +2.5、権利つき +1、オーケストラ・レーベルらしいチャンネル +1.5）− 不一致（題名に作曲家なし −3、作品なし −3、90 秒未満 −8、3 時間超 −2、カバー・弾いてみた・MIDI などの語 −10）
5. 2 点以上の上位 3 本を保存する（1 本目を表示、残りは予備）

## YouTube の上限と規約

- search.list は 1 回 100 単位、無料の上限は 1 日 1 万単位（約 100 回）。1 日の検索は最大 90 回で、データベース（`work_video_runs`）で数える。手で何度実行しても超えない
- 対象は未確認の作品 → 確認が古い順。25 日ごとに選び直す。固定した動画は検索せず、題名だけを取り直す（1 単位）
- 30 日を過ぎた API のデータは公開せず、消す（YouTube API サービスの規約）。保存するのは動画 ID・題名・チャンネル名・点数・出どころの印・予備だけ
- プライバシーポリシーに、YouTube の埋め込み・YouTube API サービスの利用・YouTube 利用規約と Google プライバシーポリシーへのリンクを載せている（6 言語）

## 運営者の作業（1 回だけ）

1. Google Cloud（https://console.cloud.google.com）でプロジェクト `straura-analytics` を開く
2. 「API とサービス」→「ライブラリ」→ **YouTube Data API v3** →「有効にする」
3. 「API とサービス」→「認証情報」→「認証情報を作成」→「API キー」
4. 作ったキーの「キーを制限」→「API の制限」で **YouTube Data API v3** だけを選んで保存する
5. GitHub → Settings → Secrets and variables → Actions → **Secrets** に `YOUTUBE_API_KEY` を登録する
6. Supabase の反映（`supabase-deploy`、入力 `deploy`）を実行する

## 確認

- Actions の「Work videos refresh」を手で実行すると、結果に `searched`（検索した作品数）が出る。管理画面「演奏動画」に今日の使用量が出る
- 鍵が未登録なら関数は何もせず、作品ページに動画の欄は出ない
