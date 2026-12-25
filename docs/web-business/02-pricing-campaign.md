# 2. 料金・キャンペーン管理の仕様

## 2.1 料金 [確定: 運営者の決定 2026-12-10]

| 段階 | 対象 | 価格（税込み） |
|---|---|---|
| 第1期 | 先着 5 名 | **6,000 円** |
| 第2期 | 次の 5 名 | **12,000 円** |
| 第3期（通常） | 11 人目から | **19,800 円**（2026-12-10 本人の指示で確定。見直すときは新しい段階の行を足す） |
| オーダーメイド | 標準の範囲を超える制作 | 見積もり（従来どおり相談フォームから） |

- 名前: 「ホームページ制作スタートキャンペーン」
- 初期 10 名は、実績づくりとサービス改善のためのキャンペーンとして位置づける
- **キャンペーン価格でも、制作実績への掲載やご感想の提出は任意**で、価格や対応には影響しない（販売ページ・申込の確認画面にも書く）
- 支払いはクレジットカード（Stripe）か銀行振込。銀行振込は後払いもできる（2026-12-25。`docs/decisions/0036`）
- **価格の正本は `web_campaign_tiers`**（§2.4）。改定するときは既存の行の価格を書き換えず、新しい段階の行を足して古い行を閉じる。申込の金額は枠のスナップショット（`web_campaign_slots.price_jpy`）で固定する。既存の料金マスタ（`price_items`）には持たせない（置き場所を 2 つにしない）

## 2.2 枠の状態

| 状態 | 意味 | 人数に数えるか |
|---|---|---|
| 仮受付（`held`） | 申込を受け付け、枠を確保した。正式受付の前 | 数える（「お手続き中」として別に表示） |
| 正式受付（`confirmed`） | カードの支払いが完了した、または銀行振込（後払い）で受け付けた | 数える（「受付済み」） |
| 期限切れ（`expired`） | 仮受付の期限（7 日）までに正式受付にならなかった | 数えない（枠を戻す） |
| 辞退（`withdrawn`） | 正式受付の前に本人が取りやめた、または範囲が合わず成立しなかった | 数えない（枠を戻す） |
| キャンセル（`cancelled`） | 正式受付のあと、制作開始の前に取りやめ（支払い済みなら全額返金。後払いで未払いなら請求しない） | 数えない（枠を戻す） |
| 完了・開始後の取りやめ（`consumed`） | 制作を始めた後の取りやめ（返金なし）、または納品済み | 数える（受付済みのまま） |

- 枠を戻した場合、その価格の枠は**次に申し込んだ人**に割り当てる（「先着 5 名」は成立した 5 名を指す）[確定 2026-12-10・運営者が一任]
- 仮受付の期限は **7 日** [確定 2026-12-10・運営者が一任]。管理人が 1 回だけ 7 日延長できる（ヒアリングの日程が合わないときなど）
- 期限切れの処理は、**新しく作る毎時の定期処理**で行う（未実装。Supabase の pg_cron か GitHub Actions の定期実行）。表示用の集計でも期限を過ぎた仮受付は数えない（定期処理の遅れで人数がずれない）
  - 実装（feature/web-sales-p0）: GitHub Actions の毎時の定期実行（`.github/workflows/web-campaign-expire.yml`）が `public.web_campaign_expire_due()` を呼ぶ。既存の keepalive.yml と同じ「公開キーで RPC を呼ぶ」形にそろえ、pg_cron の拡張・新しい秘密情報を増やさない。受付時（`private.accept_web_order`）と管理画面の表示時（`admin_web_campaign`）にも同じ処理を行う

## 2.3 表示（販売ページ・申込フォーム）

```
ホームページ制作スタートキャンペーン
第1期 6,000円　3 / 5名 受付済み（ほか1名お手続き中）
第2期 12,000円　0 / 5名 受付済み
全体 3 / 10名
いまお申し込みいただくと：第1期 6,000円
```

- 数字はデータベースの関数 `web_campaign_status()`（誰でも読める・個人情報なし）が返す**実数**だけを表示する
- サイトは静的な書き出しのため、ページを開いたときに関数を呼んで表示する。読み込めないときは数字を出さず「受付状況を読み込めませんでした」と出す（**仮の数字や作った数字を出さない**）
- 全枠が埋まったら「キャンペーンは終了しました。通常価格 19,800 円」と自動で切り替わる
- 管理人が停止したら「現在、新しいお申し込みを停止しています」と出し、申込フォームを閉じる

## 2.4 データベース [提案]

既存の `submissions`（案件）・`payments`（決済）・`price_items`（料金）を使い、新しく 2 つの表を足す。独立した案件管理は作らない。

```sql
-- キャンペーンの段階（第1期・第2期・通常）
create table public.web_campaign_tiers (
  id text primary key,                 -- 'tier1' / 'tier2' / 'regular'
  campaign text not null,              -- 'start-2026'
  sort int not null,
  label_ja text not null, label_en text not null,
  price_jpy int not null,              -- 6000 / 12000 / 19800
  capacity int,                        -- 5 / 5 / null（通常は上限なし）
  updated_at timestamptz not null default now()
);
-- キャンペーン全体の状態（受付中・停止中）
create table public.web_campaigns (
  id text primary key, status text not null check (status in ('open','paused','closed')),
  hold_days int not null default 7, updated_at timestamptz not null default now()
);
-- 申込ごとの枠
create table public.web_campaign_slots (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions(id),
  tier_id text not null references public.web_campaign_tiers(id),
  price_jpy int not null,              -- 割り当てた時点の価格（スナップショット）
  email_norm text not null,            -- 小文字・前後の空白を除いたメール（二重申込の検出）
  status text not null check (status in ('held','confirmed','expired','withdrawn','cancelled','consumed')),
  held_until timestamptz,
  extended boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- 同じメールで有効な枠は 1 つだけ
create unique index web_slots_one_active_per_email on public.web_campaign_slots (email_norm)
  where status in ('held','confirmed');
```

- 表はどれも管理人だけが読める（RLS）。公開するのは `web_campaign_status()` の集計だけ
- 変更の履歴は既存の案件の履歴（活動記録）に残す

## 2.5 同時申込でも定員を超えない仕組み [提案]

枠の割り当ては**1 つのデータベース関数の中**で行う。

```
web_campaign_reserve(submission_id, email, expected_tier, expected_price_jpy)
  1. web_campaigns の行を FOR UPDATE でロック（同時の申込はここで順番待ちになる）
  2. status が open でなければ 'paused' を返す
  3. 同じ email_norm の有効な枠があれば 'duplicate' を返す
  4. 段階を sort の順に見て、(held かつ held_until > now()) + confirmed + consumed の数が capacity 未満の最初の段階を選ぶ
  5. 選んだ段階が expected_tier と違う、または段階の価格が expected_price_jpy と違えば 'price_changed'（新しい段階と価格）を返し、枠は作らない
  6. 枠を held で作り、held_until = now() + hold_days を入れ、段階と価格を返す
```

- 受付関数（`submit`）は案件を作るのと同じ処理の中でこの関数を呼ぶ。`price_changed` のときは案件を作らず、画面に「お申し込みの間に第1期の枠が埋まりました。現在の価格は 12,000 円です」と出して、もう一度確認してもらう
- これで**表示した価格とサーバーで確定した価格が必ず一致**する（違えば申込は成立しない）

## 2.6 支払い（正式受付） [提案]

- ヒアリングのあと、管理人が管理画面で「範囲の確認済み」にすると、決済の案内（既存の Stripe の決済リンク、またはフォーム内のカード入力）を作る。金額は**枠のスナップショットの価格**（`price_jpy`）。標準の範囲を超える作業は受けず、追加の見積もりもしない（2026-12-25。0024）
- Webhook で入金を確認したら、枠を `confirmed` にする（既存の入金の記録と同じ処理の中で）
- 支払いの期限は仮受付の期限と同じ。過ぎたら決済の案内も取り消す
- 銀行振込（2026-12-25。0036）: 「範囲の確認済み」のあと、管理人が「銀行振込（後払い）で受け付ける」を押すと `confirmed` になり、入金の前に制作を始められる。振込の請求は `confirmed`・`consumed` のときだけ作れる（データベースで止める）。振込先と期限は、返信の「銀行振込の案内」で送る
- **前提**: Stripe の本番の鍵（運営者の承認）と、特定商取引法の表示・Web 制作の利用規約の追加（2026-12-10 作成。`/legal/commerce/`・`/legal/web/`）

## 2.7 キャンセルの扱い（明文化する文言。2026-12-10 運営者が一任 → この文言を採用。2026-12-25 後払いに合わせて改定）

> 制作を始める前は、いつでも無料で取りやめられます。お支払い済みの場合は、全額を返金します（Stripe の手数料を含め、STRAURA が負担します）。制作を始めたあとの取りやめは返金できず、後払いでまだお支払いいただいていない場合は、料金をお支払いいただきます。取りやめた枠は、次にお申し込みの方に引き継がれます。

- 「制作を始めた」の基準: 仕様書を確定し、制作の開始をメールでお知らせした時点 [提案]
- 当方の都合で制作できない場合は全額を返金する

## 2.8 不正・二重申込の対策

| 対策 | 内容 |
|---|---|
| 送信回数の制限 | 既存の受付関数の制限（1 時間あたりの回数）をそのまま使う |
| 二重申込 | 同じメールで有効な枠は 1 つ（一意の索引）。同じ受付番号の再送は既存の仕組みで同じ結果を返す |
| 枠の占有 | 仮受付は 7 日で自動的に期限切れ。延長は 1 回まで |
| 一人で複数の枠 | 管理人がヒアリングで確認する。同じ事業者の重複は辞退として扱う。カードの重複（Stripe のカード指紋）を管理画面で警告する [提案] |
| ボット | 既存のフォームの対策（ハニーポット・送信間隔）を使う |

## 2.9 管理画面 [提案]

「料金」の画面に「キャンペーン」の欄を足す（新しい画面は作らない）。

- 段階ごとの 受付済み／お手続き中／残り と、売上の合計
- 枠の一覧（受付番号・お名前・段階・価格・状態・期限）。案件の詳細へリンク
- 操作: キャンペーンの停止・再開／段階の定員の変更（受付済みの人数より下げられない）／価格の変更（新しい段階の行を足す方式。**すでに割り当てた枠の価格は変わらない**。変更の直前に画面を開いていた人は §2.5 の `price_changed` で新しい価格を確認してから申し込む）／仮受付の延長（1 回）／枠の手動での解放（理由を入力）
- すべての操作を履歴に残す
