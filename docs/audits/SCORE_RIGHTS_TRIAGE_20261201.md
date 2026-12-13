# 楽譜の権利の一次分類（2026-12-01）

- 作成: `tools/score-rights/triage.py`（自動の一次分類）。一覧: [`score-rights-triage-20261201.csv`](./score-rights-triage-20261201.csv)
- **権利ステータス（rights.status）・公開の設定は変えていない。** 現在は全版が `pending` で公開中（決定 0004）
- 基準: 既存の公開基準 [`tools/score-migration/RIGHTS_CRITERIA.md`](../../tools/score-migration/RIGHTS_CRITERIA.md)（日本と米国の両方で保護期間が終わっていること）。参考として、没後 70 年の地域（欧州など）での作品の状態の列を加えた
- **法的な判断ではない。** 公開の可否は管理者が版ごとに目視で決める（統合マスター仕様 §5）。著作権表記の年は OCR から拾っており、誤読がありうる
- 注意: `RIGHTS_CRITERIA.md` の「現在の状態」（本番は approved だけを表示）は決定 0004 より前の記述で、今は pending も本番で公開している

## 件数

| 区分 | 意味 | 版 | ファイル |
|---|---|---|---|
| 高 | 基準を満たさない材料がある（公開を止める候補） | 14 | 86 |
| 要確認 | 自動では判断できない（校訂者・編曲者・初版年・版の特定） | 126 | 401 |
| 低 | 自動の確認では問題が見つからない（目視の確認で approved にできる候補） | 63 | 191 |
| 計 | | 203 | 678 |

没後 70 年の地域で作品が保護期間内の可能性がある版: 16（日本・米国の基準では区分に含めていない。配布地域の制御を作るまでの扱いは運営者が判断）

## 理由の内訳（1 つの版に複数の理由がありうる）

| 理由 | 版 |
|---|---|
| 版を特定できる材料が見つからない | 102 |
| 作曲者が N 年没。初版が N 年以前か確認が必要 | 31 |
| 校訂・編曲の表記。校訂者の没年の確認が必要 | 26 |
| 第三者の浄書・配布サイトの PDF | 8 |
| 新しい校訂を含む場合がある出版社 | 5 |
| 著作権表記に N 年 | 4 |
| 著作権の更新の表記 N 年 | 4 |
| 編曲作品 | 2 |
| 初版が N 年以降 | 1 |
| 第 3 組曲は N 年 | 1 |
| Op.58 は N 年以降 | 1 |
| 弦楽版は N 年以降 | 1 |

## 「高」の版

| 作品ID | 作曲者（没年） | 理由 |
|---|---|---|
| `bach-air-on-the-g-string` | bach（1750） | 第三者の浄書・配布サイトの PDF（- / LilyPond 2.8.1） |
| `bach-double-violin-concerto` | bach（1750） | 第三者の浄書・配布サイトの PDF（Bach, Johann Sebastian / Free sheet musi） |
| `bach-jesu-joy-of-mans-desiring` | bach（1750） | 第三者の浄書・配布サイトの PDF（- / Partition gratuite Free-scores.com） ／ 校訂・編曲の表記（arr.）。校訂者の没年の確認が必要 |
| `bartok-violin-concerto-2` | bartok（1945） | 初版が 1931 年以降（RIGHTS_CRITERIA.md で保留） ／ 作曲者が 1945 年没。初版が 1930 年以前か確認が必要 |
| `brahms-violin-sonata-2` | brahms（1897） | 著作権表記に 1954 年（1931 年以降） |
| `bruch-kol-nidrei` | bruch（1920） | 第三者の浄書・配布サイトの PDF（- / Sibelius version 7.1.3 on Mac OS X L） |
| `mendelssohn-piano-trio-2` | mendelssohn（1847） | 第三者の浄書・配布サイトの PDF（- / dvips(k) 5.96dev Copyright 2007 Radi） |
| `mozart-preludes-and-fugues-k404a` | mozart（1791） | 著作権表記に 1938 年（1931 年以降） ／ 第三者の浄書・配布サイトの PDF（- / dvips(k) 5.96dev Copyright 2007 Radi） ／ 校訂・編曲の表記（herausgegeben）。校訂者の没年の確認が必要 |
| `pachelbel-canon` | pachelbel（1706） | 第三者の浄書・配布サイトの PDF（- / LilyPond 2.11.12） |
| `respighi-ancient-airs-and-dances` | respighi（1936） | 第 3 組曲は 1932 年（RIGHTS_CRITERIA.md で保留） ／ 作曲者が 1936 年没。初版が 1930 年以前か確認が必要 |
| `roussel-string-trio` | roussel（1937） | Op.58 は 1931 年以降（RIGHTS_CRITERIA.md で保留。© 1937 の表記あり） ／ 著作権表記に 1937 年（1931 年以降） ／ 作曲者が 1937 年没。初版が 1930 年以前か確認が必要 |
| `saint-saens-danse-macabre` | saint-saens（1921） | 第三者の浄書・配布サイトの PDF（- / Sibelius version 23.6.0 on macOS 14.） ／ 校訂・編曲の表記（arr.／arr., arranged, revised）。校訂者の没年の確認が必要 |
| `sibelius-andante-festivo` | sibelius（1957） | 弦楽版は 1931 年以降（RIGHTS_CRITERIA.md で保留） ／ 作曲者が 1957 年没。初版が 1930 年以前か確認が必要 |
| `vivaldi-concerto-four-violins-rv580` | vivaldi（1741） | 著作権表記に 1965 年（1931 年以降） ／ 新しい校訂を含む場合がある出版社（ricordi） |

## 次の段階（運営者の承認が必要）

1. 「高」の版を非公開にするか決める（承認後、別 PR で `rights.status` を変更）
2. 「低」の版を管理者が目視で確認し、確認できたものから `approved` に（証拠・確認者・日付を記録）
3. 「要確認」は校訂者・編曲者の没年、初版年を調べてから 1 か 2 へ
4. 公開条件を「approved だけ」に切り替える時期を決める（Phase 0 監査 §8）
