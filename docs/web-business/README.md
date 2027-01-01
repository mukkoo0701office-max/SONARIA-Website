# STRAURA Web 制作事業 総合設計（2026-12-10）

- 元の指示: 運営者「STRAURA Web制作事業 総合設計指示書」（2026-12-10）と追加の指示（クレジットカード払いのみ・第1期は 6,000 円）
- 状態: **設計（未実装）**。2026-12-10 に運営者が [要決定] の 8 項目に回答（0013）。次は P0 の実装
- 決定の記録: [docs/decisions/0013-web-service-redesign-20261210.md](../decisions/0013-web-service-redesign-20261210.md)
- 決定区分は CLAUDE.md と同じ（[確定] 運営者の決定／[提案] 推奨案／[要決定] 運営者の判断が必要／[要検証] 調査・法務・計測が必要）

## 文書の一覧

| # | 文書 | 内容 |
|---|---|---|
| 1 | [01-service-spec.md](./01-service-spec.md) | 新しいサービスの全体仕様（標準に含むもの・含まないもの・別途の費用・流れ） |
| 2 | [02-pricing-campaign.md](./02-pricing-campaign.md) | 料金とキャンペーン管理（定員・仮受付・正式受付・キャンセル・同時申込・表示の正しさ） |
| 3 | [03-works-testimonials.md](./03-works-testimonials.md) | 制作実績・お客様の声の管理（承諾・非公開・お願いのメール） |
| 4 | [04-template-audit.md](./04-template-audit.md) | Classic・Modern・Natural の監査と改善提案 |
| 5 | [05-master-spec-guide.md](./05-master-spec-guide.md)・[site-spec.template.yaml](./site-spec.template.yaml) | Web 制作マスター仕様書の雛形と、Claude が補ってよい範囲 |
| 6 | [06-automation.md](./06-automation.md) | Claude Code と GitHub による制作の自動化 |
| 7 | [07-discord-salon.md](./07-discord-salon.md) | Discord サロン連携（追加サービス） |
| 8 | [08-time-and-margin.md](./08-time-and-margin.md) | 制作時間と利益の概算 |
| 9 | [09-roadmap.md](./09-roadmap.md) | 優先順位つきの開発ロードマップ |
| 10 | [10-ui-structure.md](./10-ui-structure.md) | ホームページ制作のページ（入口・個人向け・企業向け・資料）と申込・見積もりフォームの画面構成 |
| 11 | [11-free-plan-research.md](./11-free-plan-research.md) | 無料プラン（ChatGPT・Claude・GitHub・Cloudflare）で回る範囲の調査 |
| 12 | [12-questionnaire.md](./12-questionnaire.md) | 事前の質問フォーム（項目・開き方・合言葉・保存。回答は GPT に渡さない。0018） |

## 実装済みと未実装（2026-12-10 時点の main）

| 機能 | 状態 | 場所 |
|---|---|---|
| 3 テンプレート（Classic・Modern・Natural）と体験版 | **実装済み** | `templates/`、`/template-demo/<id>/` |
| ホームページ制作の入口・個人向け・企業向け・資料（2026-12-10 の整理） | **実装済み** | `/business/web/`・`/business/web/personal/`・`/business/web/company/`・`/business/web/company/guide/`（10 §10.0） |
| テンプレート比較ページ | **転送だけ**（個人向けの `#designs` に統合） | `/business/web/templates/` → `/business/web/personal/#designs` |
| Web 制作の見積もりフォーム（お問い合わせ `kind = contact`・`topic = web`。希望機能は message の先頭行） | **実装済み**（企業向けのページに埋め込み） | `/business/web/company/#estimate`（旧 `/business/web/consult/` は転送だけ）、`frontend/src/data/webConsult.ts`・`webCompany.ts` |
| 案件管理・管理人への通知・二重送信防止・送信回数の制限 | **実装済み** | `submissions`、管理画面「案件」 |
| 料金マスタ（新しい行を足して改定）・サーバー側の金額計算 | **実装済み** | `price_items`、`_shared/pricing.ts` |
| カード決済（Stripe Checkout・フォーム内のカード入力・Webhook・返金） | **実装済み・テストモード**（本番の鍵は未承認） | `docs/payments/PAYMENTS_DESIGN.md` §9〜11 |
| 申込者への自動の受付メール | **未実装**（独自ドメインの送信元が未設定。管理人が返信） | — |
| キャンペーン（定員・仮受付・受付状況の表示） | **未実装**（この設計） | 02 |
| 事前の質問フォーム（その人だけが開けるリンク） | **バックエンドだけ実装**（2026-12-14。お客さまのページ・管理画面の欄は未実装） | 12、`supabase/functions/web-questions/`、`public.web_questionnaires` |
| 制作実績・お客様の声 | **未実装**（この設計） | 03 |
| マスター仕様書・制作の自動化（Claude Code） | **未実装**（この設計） | 05・06 |
| Discord サロン連携 | **未実装**（追加サービスの案） | 07 |

## 既存の仕様との相違点

| 既存の仕様 | 新しい設計 | 理由 |
|---|---|---|
| テンプレートのファイル販売（9,800 円）と対面サポート付き（19,800 円）の 2 プラン（0006・0007） | **ファイル販売を廃止**。制作と初期サポートを含む 1 つのサービスに統一 | 運営者の決定（2026-12-10） |
| 価格は予定価格を固定表示 | 第1期 6,000 円（先着 5 名）→ 第2期 12,000 円（次の 5 名）→ 通常価格（2026-12-10 に 19,800 円で確定し、2026-12-26 に 15,000 円の買い切りへ変更）。**受付状況をデータベースの実数で表示** | 同上 |
| 相談フォームは「見積もりの相談。購入・決済はここで確定しない」 | 申込（仮受付・枠の確保）→ ヒアリングで範囲を確定 → **支払い（正式受付。銀行振込は後払いもできる）** → 制作。オーダーメイドは従来どおり見積もり | 同上。仮受付の期限で枠を不当に占有させない |
| Web 事業はレッスン等と同じく銀行振込も可（日本のみ） | 2026-12-10 にクレジットカードのみとしたが、**2026-12-25 に銀行振込（後払いもできる）を足した** | 運営者の指示（0036） |
| STRAURA の文言は主語を STRAURA にし、管理人を前に出さない（CLAUDE.md・style-guide） | Web 制作のページに限り「代表・向山有輝が制作・サポートする」ことを明記する（**新しい例外**） | サービスの中身が個人の制作と支援であるため。運営者が承認（0013・2026-12-10） |
| テンプレートはビルド不要・購入者が自分で設置 | 制作は STRAURA が行うため、**ビルド時に HTML を出力（事前描画）**してよい。納品物は静的ファイルのまま | 検索・SNS で中身が読まれるようにする（04） |
| `/business/web/` は「Web・AI 事業」の紹介（テンプレート・AI 活用支援・オーダーメイド、予約システム） | ホームページ制作の販売ページに置き換えたあと（0013）、同日に**入口（個人向け／企業・事業者向けの 2 択）**へ整理。販売ページは `/business/web/personal/`、見積もりは `/business/web/company/#estimate` | 10 §10.0。運営者が決定（2026-12-10） |
| テンプレートのページ構成は音楽教室向け 5 ページ固定 | 業種に合わせて差し替えられる**汎用の部品（セクション）**を足す | 音楽以外の依頼（友人のサロンなど）に対応する（04） |
