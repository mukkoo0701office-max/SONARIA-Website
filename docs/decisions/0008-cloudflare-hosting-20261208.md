# 0008: さくらをやめて Cloudflare で配信する／ドメインは STRAURA（.jp を先に、.com が空けば .com を本命に）

- 日付: 2026-12-08
- 状態: **決定**（運営者がチャットで決定）
- 置き換える決定: [0001](./0001-phase1-static-site.md) の「ホスティング: さくらのレンタルサーバ」、[0004](./0004-launch-decisions-20261128.md) #5「ドメインは SONARIA の名前で取得する」

## 決定

| 項目 | 決定 |
|---|---|
| サイトの配信 | **Cloudflare Pages**（静的書き出しをそのまま載せる）。さくらのレンタルサーバは使わない |
| 公開の仕組み | GitHub Actions（`.github/workflows/cloudflare-pages.yml`）が main への反映ごとに公開。PR ごとに確認用 URL も作る |
| 確認用 URL | `https://sonaria-website.pages.dev`（検索に載せない。独自ドメインを付けた後も `*.pages.dev` は noindex） |
| トップ（/）の言語の振り分け | `frontend/functions/index.js`（Pages Functions。`/` にだけ動く）。順番は .htaccess と同じ（Cookie → ブラウザの第一言語 → 英語） |
| 防御のヘッダー・転送 | `out/_headers`・`out/_redirects`（`frontend/scripts/cloudflare.mjs` がビルド時に作る） |
| ドメイン | 将来のブランド名の第一候補 **STRAURA** で取る（SONARIA の名前で先に公開しない）。**straura.jp を先に取り**（国内向けの保険。Cloudflare では .jp を扱わないため別の登録業者）、**straura.com が空いたら .com を本命にして .jp から転送**する。理由: .jp は Google に日本向けの強い合図となり、6 言語の単一サイトには汎用ドメインが向く。straura.com は 2026-12-08 時点で他人名義の猶予期間（2026-11-28 から）。空く見込みは 2027-01-02〜03 で、2027-01-03 朝に確認する予約あり |
| 楽譜 PDF | ~~0004 #1 のまま（当面 GitHub Releases、アクセスが増える前に Cloudflare R2）~~ → 2026-12-09 R2 へ（[0011](./0011-score-pdfs-r2-20261209.md)） |
| 認証情報 | GitHub の Secrets: `CLOUDFLARE_ACCOUNT_ID`・`CLOUDFLARE_API_TOKEN`（アカウント API トークン。権限は「Cloudflare Pages: 編集」だけ）。運営者が登録済み |

## ブランド名の経緯（2026-12-08）

- 「SONG & ARIA」は、ウェブ検索で同名は見つからなかったが、音楽の普通の言葉の組み合わせで説明的すぎて登録が難しいおそれ、「ARIA」が楽器・音楽ソフトで混み合っていることから見送り
- 「STRAURA」（Strings × AURA）を第一候補に。表記は全大文字の STRAURA（文中は Straura）。「StrAURA」は読みが変わり、混み合った「AURA」が目立つため使わない
- 公開の前に: J-PlatPat の確認 → 出願（41 類・9 類から。弁理士は後でも可）→ STRAURA で公開

## 費用の目安（2026-12-08 時点）

- 配信: 静的ファイルへのアクセスは無料・無制限。トップの振り分けは 1 日 10 万回まで無料
- 無料プランの上限は 1 サイト 20,000 ファイル（有料プランは 100,000）。ワークフローで数え、15,000 で警告・19,000 で止める
- R2: 10GB まで無料（楽譜 PDF は約 2.6GB）
- ドメイン（.com）: 年 11 ドル前後（Cloudflare は原価）

## 残る作業

- [x] straura.jp を取得（2026-12-08、運営者。国内の登録業者。サイトにはまだつながない）
- [ ] straura.jp を Cloudflare の DNS に追加（ネームサーバーの変更。サイトへの接続は出願・公開の承認の後）
- [ ] straura.com: 2027-01-03 朝に空き確認（予約済み）。取れたら .com を本命にして .jp から転送

- [x] Supabase の `ALLOWED_ORIGINS` の既定値に確認用 URL（`https://sonaria-website.pages.dev`）を加えた（反映には Supabase deploy の実行が必要）
- [ ] 独自ドメインを付けるとき: `NEXT_PUBLIC_SITE_URL`・`NEXT_PUBLIC_INDEXABLE` を本番用にし、`docs/brand/BRAND_MIGRATION_PLAN.md` の手順で進める
- [ ] さくらの解約（運営者。サイト以外の用途がないことを確認してから）
- [ ] さくら用の `.htaccess` の生成（`scripts/htaccess.mjs`）は、本番の配信先が確定した後に外す
