# 11. 無料プランで回る範囲の調査（2026-12-10）

- 依頼: claude-hub Issue #27（親 #26「AI対応ホームページ制作パッケージ」）
- 方法: 各社の公式ヘルプ・料金ページ・ドキュメントを確認した。確認日はすべて 2026-12-10（ただし一部は、その日に取得できた 2026-10〜12 の保存版。ChatGPT のファイル添付のページは取得日が不明）。確認できなかった点は「未確認」「要検証」と書いた
- 使い方: 購入者向けのガイドと販売ページの文言は、この表を根拠にする。数字・ボタン名は変わりやすいので、ガイドでは「確認日つきの表」を一か所に置いて参照する

## 結論

- 次の流れは無料プランだけで成り立つ：**GitHub Free の非公開リポジトリ → Cloudflare Pages Free で自動公開 → 無料の ChatGPT・Claude に content.js と AI 用の指示書を渡して変更案をもらう → 購入者がブラウザで貼り替えてコミット**
- **確認できた範囲では、AI が GitHub に直接書き込む運用は無料では成り立たない。** ChatGPT の GitHub アプリは読み取りだけ（Free で使えるかも未確認）。Claude の GitHub 連携も読み取りだけ。Claude Code は有料プランだけ。ChatGPT の Codex は GitHub に PR を作れるが、無料プランで使えるかは調べていない [要検証]。販売では「AI が直接書き込む」を前提にしない
- 壊したときにいちばん簡単な戻し方は、Cloudflare の「Rollback to this deployment」。GitHub 側は、前の版の全文で上書きし直す手作業になる

## 1. 機能ごとの可否

| 項目 | 判定 | 根拠 |
|---|---|---|
| ChatGPT Free のモデル | 使える | 無料版 FAQ（https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq）。テキストのやり取りは乱用対策つきで使える。添付は別の上限 |
| ChatGPT Free のファイル添付 | 回数の制限あり | 「無料は1日3ファイル」との記載（取得日不明・要再確認）https://help.openai.com/en/articles/8555545-file-uploads-faq |
| ChatGPT Free のプロジェクト | 使える（1プロジェクト5ファイル） | https://help.openai.com/en/articles/10169521-projects-in-chatgpt |
| ChatGPT の GitHub 連携 | 有料に限られる可能性。Free は未確認 | 使えるプランは製品・プランで異なる。機能は読み取りだけ https://help.openai.com/en/articles/11145903/ |
| Claude Free のプロジェクト | 使える。数の上限は要検証 | 料金ページに「5つまで」との記載を見たが、裏付けが取れていない https://claude.com/pricing |
| Claude のファイル添付 | 使える。上限の数字は要検証 | 1ファイルの上限は「500MB」と「30MB」の記載が食い違う。CSS・JS が対応形式かも未確認（本文に貼る運用なら影響なし） https://support.claude.com/en/articles/8241126 |
| Claude の GitHub 連携 | 使える（読み取りだけ・Free を含む） | https://claude.com/docs/connectors/github |
| Claude Free の利用制限 | あり（5時間ごとにリセット、週の上限も） | https://support.claude.com/en/articles/8602283 ・ https://claude.com/pricing |
| Claude Code | 有料プランだけ | https://claude.com/pricing |
| GitHub Free の非公開リポジトリと共同編集者 | 使える（人数の制限なし） | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-access-to-your-personal-repositories/inviting-collaborators-to-a-personal-repository |
| GitHub Actions（非公開） | 月およそ2,000分まで無料 | https://docs.github.com/en/billing/concepts/product-billing/github-actions 。Cloudflare 側でビルドするなら必須ではない |
| ブラウザでのファイル編集 | 手作業 | 鉛筆アイコン →「Preview」→「Commit changes...」→「Commit changes」 https://docs.github.com/en/repositories/working-with-files/managing-files/editing-files |
| 画像のアップロード | 手作業 | 「Add file」→「Upload files」。1ファイル25MiB・一度に100ファイルまで https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository |
| 履歴から戻す | 手作業 | 「Revert」ボタンはマージ済みの PR にだけある https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/reverting-a-pull-request 。直接のコミットは前の版を開いて上書きし直す（1クリックで戻す公式のボタンは見当たらない） |
| 2段階認証 | 一部の利用者だけ必須 | https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/about-mandatory-two-factor-authentication 。購入者には有効にするよう勧める |
| テンプレートリポジトリから作る | 条件つき | https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template 。非公開のテンプレートは、読む権限のある人しか使えない。個人アカウントで購入者を招待すると書き込み権限が付くため使わない |
| GitHub スマホアプリでの編集 | 未確認（記載が食い違う） | 2023年のブログ https://github.blog/news-insights/product-news/file-editing-on-github-mobile-keeps-leveling-up/ と現在のドキュメント https://docs.github.com/en/get-started/using-github/github-mobile が食い違う。スマホはブラウザで github.com を開く方法を案内する |
| Cloudflare Pages の GitHub 連携 | 使える（非公開リポジトリも可） | https://developers.cloudflare.com/pages/get-started/git-integration/ |
| Cloudflare Pages の無料枠 | 月500ビルド・同時1・20分で打ち切り・1サイト20,000ファイル | https://developers.cloudflare.com/pages/platform/limits/ |
| プレビューの検索よけ | 自動で `X-Robots-Tag: noindex` | 初期状態では URL を知っていれば誰でも見られる https://developers.cloudflare.com/pages/configuration/preview-deployments/ |
| 独自ドメイン | 使える（DNS は手作業） | サブドメインは CNAME。example.com そのものはネームサーバーを Cloudflare に移す https://developers.cloudflare.com/pages/configuration/custom-domains/ |
| 公開の巻き戻し | 使える | 「Deployments」→ 前の本番の「…」→「Rollback to this deployment」 https://developers.cloudflare.com/pages/configuration/rollbacks/ |
| Formspree Free | 月50件まで | 商用利用の条件は未確認 https://formspree.io/plans |
| mailto | 使える（注意あり） | 閲覧者のメールアプリが開くだけ。メールアプリが無い端末では動かない |

## 2. 購入者の最短セットアップ

リポジトリは **購入者が空の非公開リポジトリを作り、STRAURA を共同編集者として招待し、中身を入れ終えたら外す** 方式にする（0013 #5 と同じ。テンプレートリポジトリ方式は使わない）。

1. GitHub のアカウントを作り、2段階認証を有効にする。Cloudflare のアカウントも作る
2. 非公開のリポジトリを作る（「Add a README file」に印を付ける）→「Settings」→「Collaborators」→「Add people」で STRAURA を招待
3. STRAURA が中身を入れる（作業ブランチ → PR。購入者がマージ）
4. Cloudflare：「Workers & Pages」→「Create application」→「Continue to Pages」→「Import an existing Git repository」→ GitHub を選ぶ（Cloudflare の GitHub アプリは「Only select repositories」でこのリポジトリだけ）→「Begin setup」→ ビルドの設定を雛形の README どおりに入れる →「Save and Deploy」
5. `*.pages.dev` の URL で表示を確かめる。独自ドメインは任意（「Custom domains」→「Set up a custom domain」）
6. 納品のとき、購入者が「Collaborators」から STRAURA を「Remove」する

## 3. 無料の AI で更新する手順（推奨）

1. AI 用の指示書と content.js の中身を、**ファイルの添付ではなく本文に貼る**（ChatGPT Free の添付回数の制限を避ける）。毎回使う指示書は、プロジェクトに入れてもよい
2. 「変更後の content.js を全文で出す」「変更点を箇条書きで添える」と指示書に書いておく（部分の差し替えは貼る場所を間違えやすい）
3. GitHub で content.js を開き、鉛筆アイコン → 全文を AI の答えに置き換え →「Preview」→「Commit changes...」→「Commit changes」
4. 数分後に公開中のサイトを確かめる
5. 壊れたら：まず Cloudflare で「Rollback to this deployment」。次に GitHub の content.js を前の版の全文で上書きする（戻さないと、次の保存で壊れた状態が再び公開される）

## 4. 安全面

- 購入者に Personal Access Token・SSH 鍵・Cloudflare の API トークンを作らせない。パスワードや認証コードを STRAURA にも AI にも渡させない
- リポジトリは非公開にする。ただし公開されるサイトの中身はそのまま配信されるので、content.js に細かい住所・個人の電話・秘密の値を書かない
- 共同編集者は書き込みはできるが、リポジトリの削除や公開範囲の変更はできない。外したあとは STRAURA の手元の作業コピーも消す運用にする
- プレビューは検索に出ないが、閲覧の制限ではない。隠したいときは Cloudflare の「Enable access policy」
- AI の答えに、外部の script タグ・見知らぬ URL・フォームの送信先の変更が入っていたら反映しないよう案内する

## 5. 仕様が変わったときの備え

- 変わりやすいもの：ChatGPT のモデル名と添付の回数、Claude の利用制限とプロジェクトの数、Cloudflare のメニュー名、GitHub スマホアプリの編集機能
- ガイドは、ボタン名・上限・出典・確認日を一つの表にまとめ、本文はその表を参照する。年2回と各社の改定時に見直す
- Cloudflare は Pages から Workers への移行ガイドを出している（廃止の記載は無い）。ガイドの「公開」の章を差し替えられるようにしておく

## 6. 販売ページで言ってはいけないこと

| 言わない | 理由 |
|---|---|
| 「AI が自動でサイトを更新します」「AI が GitHub に直接書き込みます」 | 無料では読み取りだけ |
| 「Claude Code で無料で更新」 | 有料プランだけ |
| 「完全無料」「ずっと無料」 | 各社の無料枠は変わる。独自ドメインの費用は別 |
| 「スマホアプリだけで更新できます」 | 未確認 |
| 「誰でも失敗しない」「ワンクリックで元に戻せる」 | GitHub 側を戻すのは手作業 |
| 「プレビューは非公開です」 | 初期状態では URL を知っていれば見られる |

言ってよいのは「無料の ChatGPT・Claude に変更案を作ってもらい、ご自身が GitHub の画面で反映する運用です」まで。

## 7. 未確認・要決定

- [要検証] ChatGPT Free の添付回数（1日3ファイル）が今も正しいか
- [要検証] Formspree 無料プランの商用利用の条件
- [要検証] Claude で JS ファイルを添付できるか、1ファイルの上限、Free のプロジェクト数（本文に貼る運用なら影響なし）
- [要検証] ChatGPT の Codex（GitHub に PR を作れる）が無料プランで使えるか
