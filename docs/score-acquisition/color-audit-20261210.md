# カラーの楽譜の点検（2026-12-10）

運営者の指示「カラーの楽譜は受け入れない」を受けて、サイトに掲載中の全 PDF（1197 ファイル）をリリースから取り直し、`tools/score-migration/colorcheck.py` と同じ方法で調べた。

## 結果

カラーと判定したのは 17 ファイル。ほかはすべて白黒・グレー（彩度の中央値 0〜5）。

| 作品 | パート | ファイル | 彩度の中央値 / 色の付いた画素の割合 |
|---|---|---|---|
| 弦楽四重奏曲第12番 ハ短調「四重奏断章」 D.703（`schubert-string-quartet-12`） | cello | `Schubert_String-Quartet-No12-D703_Cello.pdf` | 35.0 / 0.087 |
| 弦楽四重奏曲第12番 ハ短調「四重奏断章」 D.703（`schubert-string-quartet-12`） | viola | `Schubert_String-Quartet-No12-D703_Viola.pdf` | 36.0 / 0.028 |
| 弦楽四重奏曲第12番 ハ短調「四重奏断章」 D.703（`schubert-string-quartet-12`） | violin1 | `Schubert_String-Quartet-No12-D703_Violin1.pdf` | 33.0 / 0.124 |
| 弦楽四重奏曲第12番 ハ短調「四重奏断章」 D.703（`schubert-string-quartet-12`） | violin2 | `Schubert_String-Quartet-No12-D703_Violin2.pdf` | 38.0 / 0.100 |
| 弦楽四重奏曲第13番 イ短調「ロザムンデ」 D.804（`schubert-string-quartet-13`） | cello | `Schubert_String-Quartet-No13-D804_Cello.pdf` | 36.0 / 0.198 |
| 弦楽四重奏曲第13番 イ短調「ロザムンデ」 D.804（`schubert-string-quartet-13`） | viola | `Schubert_String-Quartet-No13-D804_Viola.pdf` | 37.0 / 0.230 |
| 弦楽四重奏曲第13番 イ短調「ロザムンデ」 D.804（`schubert-string-quartet-13`） | violin1 | `Schubert_String-Quartet-No13-D804_Violin1.pdf` | 39.0 / 0.226 |
| 弦楽四重奏曲第13番 イ短調「ロザムンデ」 D.804（`schubert-string-quartet-13`） | violin2 | `Schubert_String-Quartet-No13-D804_Violin2.pdf` | 36.0 / 0.139 |
| 弦楽四重奏曲第14番 ニ短調「死と乙女」 D.810（`schubert-string-quartet-14`） | cello | `Schubert_String-Quartet-No14-D810_Cello.pdf` | 37.0 / 0.297 |
| 弦楽四重奏曲第14番 ニ短調「死と乙女」 D.810（`schubert-string-quartet-14`） | viola | `Schubert_String-Quartet-No14-D810_Viola.pdf` | 40.0 / 0.168 |
| 弦楽四重奏曲第14番 ニ短調「死と乙女」 D.810（`schubert-string-quartet-14`） | violin1 | `Schubert_String-Quartet-No14-D810_Violin1.pdf` | 37.0 / 0.355 |
| 弦楽四重奏曲第14番 ニ短調「死と乙女」 D.810（`schubert-string-quartet-14`） | violin2 | `Schubert_String-Quartet-No14-D810_Violin2.pdf` | 39.0 / 0.119 |
| 弦楽四重奏曲第15番 ト長調 D.887（`schubert-string-quartet-15`） | cello | `Schubert_String-Quartet-No15-D887_Cello.pdf` | 36.0 / 0.132 |
| 弦楽四重奏曲第15番 ト長調 D.887（`schubert-string-quartet-15`） | viola | `Schubert_String-Quartet-No15-D887_Viola.pdf` | 35.0 / 0.054 |
| 弦楽四重奏曲第15番 ト長調 D.887（`schubert-string-quartet-15`） | violin1 | `Schubert_String-Quartet-No15-D887_Violin1.pdf` | 40.0 / 0.220 |
| 弦楽四重奏曲第15番 ト長調 D.887（`schubert-string-quartet-15`） | violin2 | `Schubert_String-Quartet-No15-D887_Violin2.pdf` | 40.0 / 0.185 |
| 伝説曲（レジェンド）（`wieniawski-legende`） | solo | `Wieniawski_Legende-Op17_Solo.pdf` | 42.0 / 0.520 |

- シューベルトの弦楽四重奏曲 第12〜15番のパート譜 16 ファイル（C.F. Peters 版、2026-12-08 登録）は、黄ばんだ紙をカラーで撮ったスキャン。受け入れ時の目視をグレーで描画していたため見落とした
- ヴィエニャフスキ「伝説曲」の独奏パートは、1〜2 ページが白黒、3〜4 ページが同じパートのカラーの写し（ペンの書き込みあり）

## 対応（運営者の判断待ち）

掲載中のファイルの差し替え・削除は運営者の承認が必要なため、このブランチでは変更していない。

## 再発防止

- `tools/score-migration/colorcheck.py`: カラー判定（各ページの彩度。1 ページでもカラーならカラー）
- `tools/score-migration/migrate.py`: 受け入れファイルがカラーなら登録せず、ワークフローを失敗させる
- `tools/score-acquisition/intake.py`: 取得物の検査結果に「カラーのスキャン」を出す
- 受け入れ時の目視はカラーで描画する（グレーで描画しない）
