# 12. 事前の質問フォーム（ヒアリングの前に埋めてもらう）

- 状態: **バックエンドを実装**（2026-12-14。データベース・受け口・受付の応答・テスト）。お客さまのページと管理画面の欄は別の PR で作る
- 決定の記録: [0018](../decisions/0018-web-questionnaire-20261213.md)（2026-12-13 向山さんの YES。claude-hub #147）
- 関係する設計: 08 §8.3（ヒアリングの前に埋めてもらう）、10 §10.2（申込の完了画面）、05 §5.1（仕様書の下書き）、06 §6.2（制作の流れ）
- 決定区分は CLAUDE.md と同じ（[確定] 運営者の決定／[提案] 推奨案／[要決定]／[要検証]）

## 12.1 ねらい

ヒアリング（30 分）の前に、決めてもらうことを質問フォームで先にそろえる。ヒアリングでは確かめるだけにして、作業時間を短くする（08）。

申込（`/business/web/apply/`）で聞いたことは聞き直さない。事業者名・業種・お名前・メール・電話・サイトの目的・必要なページの案・写真や文章の用意の状況・公開の希望時期・その他（参考サイトの URL を含む）は申込の内容を使う。

## 12.2 開き方 [確定 2026-12-13]

1. 申込の完了画面に、その人だけが開けるリンクを出す
2. 向山有輝が送る最初の連絡メール（ヒアリングの日程の相談）にも、同じリンクを載せる
3. 自動の受付メールは今までどおり送らない（0007）

リンクは `…/business/web/questions/#<合言葉>` の形を想定する（画面の PR で決める）。合言葉を URL のハッシュ（`#` のあと）に置くと、サーバーのログやリファラーに残らない [提案]。

## 12.3 項目 [確定 2026-12-13]

※ は必須。文字数は前後の空白を除いて数える。

| キー | 内容 | 値 |
|---|---|---|
| `hearing.slots` ※ | ヒアリングの希望日時 | 1〜3 件。各 `{ date: "YYYY-MM-DD", period: "morning" \| "afternoon" \| "evening" }`。今日（日本時間）から 180 日先まで。同じ日時の重複は不可 |
| `hearing.method` ※ | ヒアリングの方法 | `video` \| `phone` |
| `site.name` | サイトの名前 | 60 字まで。事業者名と同じなら `site.sameAsBusiness: true`（両方は不可） |
| `site.audience` ※ | 主な利用者 | 200 字まで |
| `site.mainAction` ※ | いちばん押してほしいボタン | `contact` \| `booking` \| `line` \| `discord` \| `phone` \| `other` |
| `pages` ※ | ページごとの文章の用意 | 1〜5 件。各 `{ title: 40 字まで, text: "ready" \| "partial" \| "write" }` |
| `publicContact` ※ | 載せる連絡先 | `{ email: "show" \| "hide", phone: "show" \| "hide", address: "hide" \| "area" \| "full" }`。**載せるかどうかだけ**。住所・電話番号の値は受け取らない |
| `showHours` | 営業時間を載せるか | `yes` \| `no` \| `undecided` |
| `showPrices` | 料金を載せるか | 同上 |
| `highlights` | 載せたいもの | 複数。`qualifications` \| `achievements` \| `testimonials` \| `portraits` |
| `logo` ※ | ロゴ | `have` \| `none` \| `want` |
| `photos` ※ | 写真 | `{ own: "plenty" \| "some" \| "none", faces: boolean }`（人物の顔が写る写真があるか） |
| `accent` | 色の希望 | `default` か 30 字まで |
| `booking` ※ | 予約 | `none` \| `external`（いま使っている予約サービスへのリンク）\| `custom` |
| `sns` | SNS | 複数。`instagram` \| `x` \| `line` \| `youtube` \| `facebook` \| `tiktok` \| `other` |
| `formTo` | フォームの送り先 | `same`（申込のメール）\| `other` |
| `domain` ※ | ドメイン | `{ status: "have" \| "new" \| "unknown", name?: 253 字まで・ドメインの形 }`。日本語ドメインも可 |
| `accounts` ※ | アカウントの有無 | `{ github: "yes" \| "no" \| "unknown", cloudflare: 同 }` |
| `advice` | アドバイス（導入サポート）の方法 | `{ method: "call" \| "video" \| "inperson", area?: 40 字まで }`。`area` は `inperson` のときだけ |
| `notes` | そのほか | 1000 字まで |

- 知らないキーは、どの深さでも拒否する。本文は 20KB まで、入れ子は 4 段まで
- 検査した形（決まったキーだけ・前後の空白を除いた値・ドメインは小文字）に置き換えて保存する
- 項目の定義の正本は `supabase/functions/_shared/webQuestions.ts`。画面の選択肢はこれと同じ値にする
- 参考サイトの URL は申込の「その他」と重なるので項目に入れない [提案]
- 質問フォームでは有料の更新サポート（08 §8.4）に触れない [提案]。売り込みに見えないようにする

## 12.4 合言葉の扱い

- 合言葉は 32 バイトの乱数を base64url にした 43 字。受付関数（`submit`）が申込の受付（`accepted`）で作り、応答の `questions.token` で返す。テスト送信でも同じ
- データベースには SHA-256（16 進 64 字）だけを保存する。合言葉そのものは保存しない・ログに出さない
- 同じ送信 ID の再送（`duplicate`）には、申込から 1 時間以内なら作り直して返す。作り直すと前の合言葉は使えない。1 時間を過ぎた再送には返さない [提案]
- 使えるのは枠（`web_campaign_slots`）が `held`（期限内）・`confirmed` のあいだ [提案]
  - `held`（期限内）: 読めて、直せる
  - `confirmed`（入金後の正式受付）: 読むだけ（保存すると 409 `locked`）
  - それ以外（期限切れ・辞退・キャンセル・完了）: 開けない（410 `closed`）
- 管理人は管理画面からリンクを出し直せる。画面で新しい合言葉を作り、ハッシュだけをデータベースに渡す。回答済みでも出し直せて、回答は消えない。前のリンクは使えなくなる。この機能より前の申込（行が無い）にも発行できる

## 12.5 受け口 `web-questions`（Edge Function）

`POST` だけ。本文は `{ action: "load" | "save", token, answers? }`。

| 応答 | 意味 |
|---|---|
| 200 `load` | `{ receipt, answered, answers, editable, answeredAt, updatedAt, version }`。氏名・メール・事業者名・価格は返さない |
| 200 `save` | `{ status: "saved", answeredAt, updatedAt, version }` |
| 400 | 本文・項目の不備（`errors` に項目名） |
| 401 | 合言葉の形が違う、または知らない合言葉（出し直しで古くなったものを含む） |
| 403 | 許可していない Origin |
| 409 | 枠が正式受付で、直せない |
| 410 | 枠が終わっている |
| 413 | 本文が 20KB を超える |
| 429 | 回数の上限（IP ごと 1 時間 20 回。`private.rate_ok_ns` の名前空間 `web_questions`）[提案] |

- 応答は `Cache-Control: no-store`
- ログにはエラーの種類とデータベースのエラーコードだけを出す。合言葉・回答・IP は出さない

## 12.6 保存

- 表 `public.web_questionnaires`（申込ごとに 1 行）。読めるのは管理人だけ（RLS と `is_admin()`）。書き込みは関数からだけ
- 保存期間は申込と同じ。申込を削除すると一緒に消える（`on delete cascade`）[提案]。テストデータの削除でも消える
- 保存するたびに `answer_version` が 1 増える。対応記録（`case_activities`）には「回答が届きました／直されました」だけを残し、回答の中身は書かない

| 関数 | 呼ぶもの | 権限 |
|---|---|---|
| `private.web_questions_issue(p_submission, p_hash)` | `submit`・出し直し | 一般には出さない |
| `private.web_questions_load(p_hash)` | `web-questions` | 一般には出さない |
| `private.web_questions_save(p_hash, p_answers)` | `web-questions` | 一般には出さない |
| `public.admin_web_questions(p_submission)` | 管理画面 | ログインした管理人だけ |
| `public.admin_web_questions_reissue(p_submission, p_hash)` | 管理画面 | ログインした管理人だけ |

## 12.7 管理画面での扱い（画面は別の PR）

- 案件の画面に質問フォームの欄を置き、回答を表にして見せる
- **未回答の人とヒアリングの日程を決めようとしたら、警告だけ出す。止めない** [確定 2026-12-13]。`admin_web_questions` の `unanswered_warning` を使う
- ホームの「やること」に 2 つを足した（メールは送らない）
  - `web_questions_answered`: 回答が届いた → ヒアリングの日程を決める。案件の状態を「予約確定」（またはその先）にすると消える
  - `web_questions_reminder`: リンクを出してから（無ければ申込から）3 日たって未回答 → リンクを出し直して催促する [提案]。出し直すと、また 3 日後まで消える
- 画面の PR で直すもの: `frontend/src/admin/badges.ts` の `CASE_CODES` に 2 つのコードを足す（案件のバッジに数える）、デモの `demoRepository.ts` の文言

## 12.8 回答を誰に渡すか [確定 2026-12-13]

- 回答は ChatGPT（OpenAI）に渡さない。受付の GPT にも、GPT が読む業務の記録にも載せない
- 仕様書（`site-spec.yaml`。05）の下書きは Claude だけで作る。下書きに使うのは申込の内容と質問フォームの回答で、置き場所はお客さまのリポジトリの中だけ（05 §5.3）
