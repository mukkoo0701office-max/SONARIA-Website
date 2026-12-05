# SONARIA 楽譜候補調査 — Mozart K.464 / K.465 (2026-12-03 22:24 JST)

## 範囲と安全性
- 参照: main の CLAUDE.md / docs/workflow.md、作業ブランチの docs/score-acquisition/README.md / queue.json。
- PR #10 は open と確認。既存ブランチ coordination/gpt-claude-score-queue に本資料のみ追加。main、PDF、権利ステータス、公開状態は変更しない。
- 対象: Mozart の弦楽四重奏 K.464, K.465。いずれも queue.json に既存候補あり（計196候補）。新規作品レコード追加なし。
- 作品URL: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus) ; https://imslp.org/wiki/String_Quartet_No.19_K.465_(Mozart,_Wolfgang_Amadeus)
- IMSLP作品ページのメタデータ照合のみ。PDFダウンロード・ページ検査・ハッシュ照合なし。各版の日本での再配布権は未承認。

## K.464 — A major / string quartet (Vn I, Vn II, Va, Vc)
| 版・出版社／校訂者 | 総譜IMSLP番号 | Vn I / Vn II / Va / Vc | 検証状態 |
| --- | --- | --- | --- |
| Breitkopf & Härtel 1882, Mozarts Werke Serie XIV (編集委員群、個人帰属未確定) | #64141, 18 pp | 同一版不明 | 原掲載メタデータ確認、PDF未検証 |
| Artaria & Co. 1785 初版、校訂者記載なし | 不明 | #33165 / #33166 / #33167 / #33168 | 4パート掲載、PDF未検証 |
| C.F. Peters ca.1882, Andreas Moser / Hugo Becker | 不明 | #01874 / #01875 / #01876 / #01877 | 4パート掲載、PDF未検証 |
| Gory 2010, Gory編集・出版、CC BY 3.0 と掲載 | #53463, 43 pp | #53464 / #53465 / #53466 / #53467 | 同一版セットの掲載情報あり、PDF/ライセンス運用未検証 |
| Johann André 1824, Plate 4785 | #428116, 32 pp | 不明 | 歴史的総譜、PDF未検証 |
| Bärenreiter 1962, Ludwig Finscher, Urtext | #482555, 34 pp | 不明 | 著作権注記あり、法的判断保留 |

原掲載: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)
比較: Breitkopf歴史的版の由来は比較的追跡しやすいが、同一版パートが未特定。Gory版は総譜・4パートが揃うものの、実ファイル内容、誤植、印刷適性、CC表示・帰属要件を未確認。Bärenreiterは校訂資料として重要だが権利審査なしで再配布候補として承認しない。

## K.465 — C major / string quartet (Vn I, Vn II, Va, Vc)
| 版・出版社／校訂者 | 総譜IMSLP番号 | Vn I / Vn II / Va / Vc | 検証状態 |
| --- | --- | --- | --- |
| Breitkopf & Härtel 1882, Mozarts Werke Serie XIV | #64142, 20 pp | 同一版不明 | 原掲載メタデータ確認、PDF未検証 |
| Artaria & Co. ca.1785 初版 | 不明 | #33169 / #33170 / #33171 / #33172 | 4パート掲載、PDF未検証 |
| C.F. Peters ca.1882, Andreas Moser / Hugo Becker | 不明 | #01878 / #01879 / #01880 / #01881 | 4パート掲載、PDF未検証 |
| Bärenreiter 1962, Ludwig Finscher (Urtext) | #482556, 36 pp (BA 4530) | #251346 / #251347 / #251348 / #251349 (BA 4750) | IMSLP上の出版社・校訂者一致、PDF未検証、版面・権利未承認 |
| Gory 2010, Gory編集・出版、CC BY 3.0 と掲載 | #53468, 43 pp | #53469 / #53470 / #53471 / #53472 | 同一版セット掲載、PDF/ライセンス未検証 |
| Johann André 1824, Plate 4786 | #428117, 36 pp | 不明 | 歴史的総譜、PDF未検証 |

原掲載: https://imslp.org/wiki/String_Quartet_No.19_K.465_(Mozart,_Wolfgang_Amadeus)
**重要な既存キュー訂正候補（この回は破壊的更新をしない）**: K.465既存レコードの edition.part_file_ids #251346–#251349 は、IMSLP原掲載では **Bärenreiter 1962 / Ludwig Finscher** のパートであり、既存キューの parts_publisher=C.F. Peters / parts_editor=Moser; Becker と矛盾する。Petersのパートは別ファイル #01878–#01881。Claudeは既存レコードの来歴を確認し、版・パートの対応を修正すること。Bärenreiter総譜 #482556 (BA 4530) とパート (BA 4750) は同一出版社・校訂者だが、PDF本文と楽章の整合は未検証。

## main / PR / 公開サイトの区別と重複
確認時刻: 2026-12-03 22:24 JST 付近。
- main: frontend/src/data/scores/catalog.json blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`、203作品。K.465は `mozart-string-quartet-dissonance` として登録済み、old-site版に Vn I / Vn II / Va / Vc の4資産パスあり（総譜資産は当該版に未確認）。K.464は作品番号・タイトル照合で一致未発見。
- PR branch: 同 catalog.json blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`、156作品。K.465は同じwork IDで登録済みだが、4資産のPDFパスがmainと異なる。K.464は一致未発見。
- 作業PRの queue.json は読込時 blob SHA `c18a239dac920dddbf75e908c5ef1f7038165175`、196候補。cursor は `K.428/421b metadata audited; next K.458`。K.458、K.464、K.465 の既存候補あり。新規登録不要。K.465の「未収録」判定は禁止。K.464も公開サイトでの未掲載確定は不可。
- preview候補 URL: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ （2026-12-03 今回の外部アクセス失敗）。正式なさくら本番URLは main の frontend/next.config.ts から特定できず、NEXT_PUBLIC_SITE_URL は環境変数依存。公開サイト実掲載・PDF応答・差し替え状況は照合未完了。
- Claudeの新規掲載・削除・差し替えをコミット単位で帰属判定するには追加調査が必要。main と PR のファイルパス差は確認できるが、変更主体・実サイト反映は未確定。

## 次回の作業
1. K.465の既存キューにある #251346–#251349 の出版社誤帰属を、最新blob SHA取得後、他者変更と衝突しない差分だけで訂正する。
2. K.458→K.464→K.465の正式カーソルは、未完了の同一版検査とサイト照合を記録してから進める。今回の調査のみでカーソルを動かさない。
3. 本番URLのデプロイ環境変数を権限内で確認し、公開サイト・main・PRの三者を版・パート・総譜・PDFハッシュ単位で照合する（PDFの取得は本調査タスクでは行わない）。

禁止: PDFダウンロード、権利承認、一般公開、mainへの直接push、既存候補の破壊的上書き。
