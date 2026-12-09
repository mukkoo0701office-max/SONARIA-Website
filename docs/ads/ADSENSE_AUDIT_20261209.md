# AdSense 審査前の監査（2026-12-09）

- 依頼: 運営者「STRAURA｜Google AdSense導入・審査対策・収益化実装」（2026-12-09）
- 対象: main（straura.jp に公開中）・CLAUDE.md・docs・実装。**審査の通過を保証するものではない**
- 参照した Google の公式資料: AdSense 利用資格（answer/9724）、サイトの準備（answer/7299563・10015918）、サイトの接続と確認（answer/7584263・12169212・13996652）、広告の配置のポリシー（answer/1346295）、プログラム ポリシー（publisherpolicies/answer/48182）、EEA・英国・スイスの同意管理の要件（answer/13554116・13554020）、Google の CMP（answer/16918505）

## 結果の一覧

| 区分 | 項目 | 状態 | 対応 |
|---|---|---|---|
| P0 | 権利の確認を優先すべき版（27 作品: © 表記・現代の浄書・EU で保護期間中の作曲者） | 公開中（運営者の決定 0004） | **広告を出さない作品にした**（`adExcludedWorks.json`）。公開を続けるかは運営者の判断（`docs/score-acquisition/rights-triage.md`）。全 380 版が権利確認前（pending） |
| P0 | 承認前に広告が出る | 出ない（ID・モード未設定） | 設定を環境変数にし、`ADSENSE_MODE` が `off` の間は広告コードを読み込まないことを CI で検査 |
| P0 | ダウンロードボタンの近くの広告 | 問題なし | 楽譜の詳細は出典・更新日の後。表記は「広告」のみ。誘導文・矢印なし |
| P1 | www.straura.jp が同じ内容を返す（転送されない） | canonical は straura.jp | **運営者**: Cloudflare の「ルール → リダイレクト ルール」で www → straura.jp（301）を設定 |
| P1 | 解説の無い楽譜ページ（29 作品） | 内容が薄い | **広告を出さない**ようにした。解説の追記は TODO（下の一覧） |
| P1 | 講師ディレクトリが 0 人 | 空の一覧 | 掲載 0 人の間は noindex・sitemap から外す（講師を掲載したら自動で戻る） |
| P1 | プライバシーポリシーの PDF 配信元が GitHub のまま | 事実と違う | Cloudflare に修正（6 言語） |
| P1 | EEA・英国・スイスの同意 | 準備中 | 同意モード（既定で拒否）を GA4 に追加。**運営者**: AdSense の「プライバシーとメッセージ」で Google 認定 CMP のメッセージを作成・公開 |
| P1 | サイトの確認・ads.txt | 仕組みなし | ID を設定すると meta タグと `ads.txt`（公式の形式）を出す。ID が無いときは出さない |
| P2 | 利用規約（サイト全体） | 無い（楽譜の利用条件はある） | AdSense の必須ではない。作るなら運営者が条件を決める |
| P2 | セット物の解説の重複（モーツァルトのソナタ集など 5 種） | 同じ文が 2〜6 作品 | 作品ごとの一文を足すと改善 |
| P2 | 表示速度（Core Web Vitals） | この環境から計測できない | 公開後に Search Console の「ウェブに関する主な指標」で確認。広告コードは読み込み後・1 回だけ |
| P2 | 電気通信事業法の外部送信規律 | 要検証（法務） | プライバシーポリシー §6 に送信先を記載済み |
| P2 | 管理画面の広告分析（AdSense Management API） | 未接続（デモ表示） | 承認後に OAuth（読み取りのみ）で接続 |

## 問題なしと確認した項目

- HTTPS（Cloudflare）・robots.txt（`/admin/` 以外を許可、sitemap を記載）・sitemap.xml・canonical・hreflang（6 言語）
- 本番は noindex なし（管理画面だけ noindex）。確認用の `*.pages.dev` は noindex（重複ページにしない）
- 架空の講師・表示確認用のサンプルは本番に入らない（CI で検査）
- お問い合わせ・運営者（STRAURA について／管理人について）・プライバシーポリシー・特定商取引法に基づく表示・楽譜の利用条件と権利者の窓口がある
- 広告を置かないページ: 依頼フォーム・問い合わせ・講師登録・法務・管理画面

## 解説の無い作品（TODO: 運営者または追記の依頼）

`node -e` で再集計できる（`frontend/src/data/scores/workTexts.json` に `summary.ja` が無い作品）。2026-12-09 時点 29 作品。
- `schubert-string-quartet-12` 弦楽四重奏曲第12番 ハ短調「四重奏断章」 D.703
- `schubert-string-quartet-13` 弦楽四重奏曲第13番 イ短調「ロザムンデ」 D.804
- `schubert-string-quartet-14` 弦楽四重奏曲第14番 ニ短調「死と乙女」 D.810
- `schubert-string-quartet-15` 弦楽四重奏曲第15番 ト長調 D.887
- `schumann-string-quartet-1` 弦楽四重奏曲第1番 イ短調 Op.41-1
- `schumann-string-quartet-2` 弦楽四重奏曲第2番 ヘ長調 Op.41-2
- `schumann-string-quartet-3` 弦楽四重奏曲第3番 イ長調 Op.41-3
- `tchaikovsky-string-quartet-1` 弦楽四重奏曲第1番 ニ長調 Op.11
- `tchaikovsky-string-quartet-2` 弦楽四重奏曲第2番 Op.22
- `tchaikovsky-string-quartet-3` 弦楽四重奏曲第3番 変ホ短調 Op.30
- `verdi-string-quartet` 弦楽四重奏曲 ホ短調
- `smetana-string-quartet-1` 弦楽四重奏曲第1番 ホ短調「わが生涯より」
- `borodin-string-quartet-1` 弦楽四重奏曲第1番 イ長調
- `grieg-string-quartet-1` 弦楽四重奏曲第1番 ト短調 Op.27
- `sibelius-string-quartet` 弦楽四重奏曲 ニ短調「親愛なる声」 Op.56
- `elgar-string-quartet` 弦楽四重奏曲 ホ短調 Op.83
- `dvorak-string-quartet-10` 弦楽四重奏曲第10番 変ホ長調 Op.51
- `dvorak-string-quartet-11` 弦楽四重奏曲第11番 ハ長調 Op.61
- `dvorak-string-quartet-12` 弦楽四重奏曲第12番 ヘ長調「アメリカ」 Op.96
- `dvorak-string-quartet-13` 弦楽四重奏曲第13番 ト長調 Op.106
- `mendelssohn-string-quintet-1` 弦楽五重奏曲第1番 イ長調 Op.18
- `mendelssohn-string-quintet-2` 弦楽五重奏曲第2番 変ロ長調 Op.87
- `brahms-string-quintet-1` 弦楽五重奏曲第1番 ヘ長調 Op.88
- `brahms-string-quintet-2` 弦楽五重奏曲第2番 ト長調 Op.111
- `dvorak-string-quintet-2` 弦楽五重奏曲第2番 ト長調 Op.77（コントラバス入り）
- `dvorak-string-quintet-3` 弦楽五重奏曲第3番 変ホ長調 Op.97
- `bruckner-string-quintet` 弦楽五重奏曲 ヘ長調 WAB 112
- `glazunov-string-quintet` 弦楽五重奏曲 イ長調 Op.39
- `schubert-string-quintet` 弦楽五重奏曲 ハ長調 D.956
