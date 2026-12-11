# 楽譜収集キューとサイト掲載の照合（Claude）

- 照合したキュー: 196 件（queue.json last_updated: 2026-12-05）
- 照合先: サイト掲載中の作品（catalog.json）と、旧サイトから移行時に保留した作品（works_meta.py）
- 作品番号（Op.／No.／Hob.／K.）と作曲家・編成で突き合わせ。作品番号が無い・表記が特殊な候補は「未掲載」に入るため、目視で確認すること

| 判定 | 件数 |
|---|---|
| 掲載中と重複 | 119 |
| 旧サイトで保留中の作品 | 0 |
| 原曲は掲載中・編成違い | 4 |
| 未掲載（新規） | 73 |

## 掲載中と重複

| キュー ID | 作品番号 | サイト側 |
|---|---|---|
| `haydn-op20-no4-source-editions` | Op.20 No.4; Hob.III:34 | haydn-string-quartet-op20-4（弦楽四重奏曲 ニ長調・掲載中） |
| `haydn-op33-no1-eulenburg-sieber` | Op.33 No.1; Hob.III:37 | haydn-string-quartet-op33-1（弦楽四重奏曲 ロ短調 Op.33 No.1・掲載中） |
| `haydn-op33-no2-eulenburg-sieber` | Op.33 No.2; Hob.III:38 | haydn-string-quartet-op33-2（弦楽四重奏曲 変ホ長調 Op.33 No.2《冗談》・掲載中） |
| `haydn-op33-no3-eulenburg-sieber` | Op.33 No.3; Hob.III:39 | haydn-string-quartet-op33-3（弦楽四重奏曲 ハ長調 Op.33 No.3《鳥》・掲載中） |
| `haydn-op33-no4-eulenburg-sieber` | Op.33 No.4; Hob.III:40 | haydn-string-quartet-op33-4（弦楽四重奏曲 変ロ長調 Op.33 No.4・掲載中）<br>haydn-string-quartet-op33-6（弦楽四重奏曲 ニ長調 Op.33 No.6・掲載中） |
| `haydn-op33-no5-eulenburg-sieber` | Op.33 No.5; Hob.III:41 | haydn-string-quartet-op33-4（弦楽四重奏曲 変ロ長調 Op.33 No.4・掲載中）<br>haydn-string-quartet-op33-5（弦楽四重奏曲 ト長調 Op.33 No.5・掲載中） |
| `haydn-op33-no6-eulenburg-sieber` | Op.33 No.6; Hob.III:42 | haydn-string-quartet-op33-5（弦楽四重奏曲 ト長調 Op.33 No.5・掲載中）<br>haydn-string-quartet-op33-6（弦楽四重奏曲 ニ長調 Op.33 No.6・掲載中） |
| `haydn-op42-imslp-edition-research` | Op.42; Hob.III:43 | haydn-string-quartet-op42（弦楽四重奏曲 ニ短調 Op.42・掲載中） |
| `haydn-op50-1-imslp-edition-research` | Op.50 No.1; Hob.III:44 | haydn-string-quartet-op50-1（弦楽四重奏曲 変ロ長調 Op.50 No.1・掲載中） |
| `haydn-op50-2-imslp-edition-research` | Op.50 No.2; Hob.III:45 | haydn-string-quartet-op50-2（弦楽四重奏曲 ハ長調 Op.50 No.2・掲載中） |
| `haydn-op50-3-imslp-edition-research` | Op.50 No.3; Hob.III:46 | haydn-string-quartet-op50-3（弦楽四重奏曲 変ホ長調 Op.50 No.3・掲載中） |
| `haydn-op50-no4-artaria-litolff` | Op.50 No.4; Hob.III:47 | haydn-string-quartet-op50-4（弦楽四重奏曲 嬰ヘ短調 Op.50 No.4・掲載中） |
| `haydn-op50-no5-artaria-litolff` | Op.50 No.5; Hob.III:48 | haydn-string-quartet-op50-5（弦楽四重奏曲 ヘ長調 Op.50 No.5《夢》・掲載中） |
| `haydn-op54-no1-eulenburg-historical` | Op.54 No.1; Hob.III:58 | haydn-string-quartet-op54-1（弦楽四重奏曲 ト長調 Op.54 No.1・掲載中） |
| `haydn-op54-no2-eulenburg-historical` | Op.54 No.2; Hob.III:57 | haydn-string-quartet-op54-2（弦楽四重奏曲 ハ長調 Op.54 No.2・掲載中） |
| `haydn-op55-no1-pleyel-score-parts` | Op.55 No.1; Hob.III:60 | haydn-string-quartet-op55-1（弦楽四重奏曲 イ長調 Op.55 No.1・掲載中） |
| `haydn-op55-no3-pleyel-score-parts` | Op.55 No.3; Hob.III:62 | haydn-string-quartet-op55-3（弦楽四重奏曲 変ロ長調 Op.55 No.3・掲載中） |
| `haydn-op64-no1-pleyel-parts` | Op.64 No.1; Hob.III:65 | haydn-string-quartet-op64-1（弦楽四重奏曲 ハ長調 Op.64 No.1・掲載中） |
| `haydn-op64-no2-pleyel-parts` | Op.64 No.2; Hob.III:68 | haydn-string-quartet-op64-2（弦楽四重奏曲 ロ短調 Op.64 No.2・掲載中） |
| `haydn-op64-no3-pleyel-parts` | Op.64 No.3; Hob.III:67 | haydn-string-quartet-op64-3（弦楽四重奏曲 変ロ長調 Op.64 No.3・掲載中） |
| `haydn-op64-no4-pleyel-parts` | Op.64 No.4; Hob.III:66 | haydn-string-quartet-op64-4（弦楽四重奏曲 ト長調 Op.64 No.4・掲載中） |
| `haydn-op64-no5-pleyel-parts` | Op.64 No.5; Hob.III:63 | haydn-string-quartet-lark（弦楽四重奏曲 ニ長調《ひばり》・掲載中） |
| `haydn-op64-no6-pleyel-parts` | Op.64 No.6; Hob.III:64 | haydn-string-quartet-op64-6（弦楽四重奏曲 変ホ長調 Op.64 No.6・掲載中） |
| `haydn-op71-no2-hummel-pleyel-collection` | Op.71 No.2; Hob.III:70 | haydn-string-quartet-op71-2（弦楽四重奏曲 ニ長調 Op.71 No.2・掲載中） |
| `haydn-op71-no3-hummel-pleyel-collection` | Op.71 No.3; Hob.III:71 | haydn-string-quartet-op71-3（弦楽四重奏曲 変ホ長調 Op.71 No.3・掲載中） |
| `haydn-op74-no3-imslp-imbault-hummel` | Op.74 No.3; Hob.III:74 | haydn-string-quartet-op74-3（弦楽四重奏曲 ト短調 Op.74 No.3《騎士》・掲載中） |
| `haydn-op76-no1-hummel-1799-parts` | Op.76 No.1; Hob.III:75 | haydn-string-quartet-op76-1（弦楽四重奏曲 ト長調 Op.76 No.1・掲載中） |
| `haydn-op76-no2-hummel-1799-parts` | Op.76 No.2; Hob.III:76 | haydn-string-quartet-op76-2（弦楽四重奏曲 ニ短調 Op.76 No.2《五度》・掲載中） |
| `haydn-op76-no3-hummel-1799-parts` | Op.76 No.3; Hob.III:77 | haydn-string-quartet-emperor（弦楽四重奏曲 ハ長調《皇帝》・掲載中） |
| `haydn-op76-no4-heckel-longman-set` | Op.76 No.4; Hob.III:78 | haydn-string-quartet-op76-4（弦楽四重奏曲 変ロ長調 Op.76 No.4《日の出》・掲載中） |
| `haydn-op76-no5-heckel-longman-set` | Op.76 No.5; Hob.III:79 | haydn-string-quartet-op76-5（弦楽四重奏曲 ニ長調 Op.76 No.5・掲載中） |
| `haydn-op77-no1-heckel-peters-score-parts` | Op.77 No.1; Hob.III:81 | haydn-string-quartet-op77-1（弦楽四重奏曲 ト長調 Op.77 No.1・掲載中） |
| `haydn-op77-no2-heckel-peters-score-parts` | Op.77 No.2; Hob.III:82 | haydn-string-quartet-op77-2（弦楽四重奏曲 ヘ長調 Op.77 No.2・掲載中） |
| `haydn-op103-hobiii83-incomplete-score-parts` | Op.103; Hob.III:83 | haydn-string-quartet-op103（弦楽四重奏曲 ニ短調 Op.103《未完》・掲載中） |
| `mozart-k80-73f-breitkopf-1881-score-parts` | K.80/73f | mozart-string-quartet-no1-k80（弦楽四重奏曲第1番 ト長調・掲載中） |
| `mozart-k155-134a-breitkopf1881-score-parts` | K.155/134a | mozart-string-quartet-no2-k155（弦楽四重奏曲第2番 ニ長調・掲載中） |
| `mozart-k157-breitkopf-peters` | K.157 | mozart-string-quartet-no4-k157（弦楽四重奏曲第4番 ハ長調・掲載中） |
| `mozart-k158-breitkopf-peters` | K.158 | mozart-string-quartet-no5-k158（弦楽四重奏曲第5番 ヘ長調・掲載中） |
| `mozart-k159-breitkopf-peters` | K.159 | mozart-string-quartet-no6-k159（弦楽四重奏曲第6番 変ロ長調・掲載中） |
| `mozart-string-quartet-no7-k160159a-breitkopf-1881` | K.160/159a | mozart-string-quartet-no7-k160（弦楽四重奏曲第7番 変ホ長調・掲載中） |
| `mozart-string-quartet-no8-k168-breitkopf-1881` | K.168 | mozart-string-quartet-no8-k168（弦楽四重奏曲第8番 ヘ長調・掲載中） |
| `mozart-string-quartet-no9-k169-breitkopf-1881` | K.169 | mozart-string-quartet-no9-k169（弦楽四重奏曲第9番 イ長調・掲載中） |
| `mozart-string-quartet-no10-k170-breitkopf-1882` | K.170 | mozart-string-quartet-no10-k170（弦楽四重奏曲第10番 ハ長調・掲載中） |
| `mozart-string-quartet-no11-k171-breitkopf-1882` | K.171 | mozart-string-quartet-no11-k171（弦楽四重奏曲第11番 変ホ長調・掲載中） |
| `mozart-string-quartet-no12-k172-breitkopf-1882` | K.172 | mozart-string-quartet-no12-k172（弦楽四重奏曲第12番 変ロ長調・掲載中） |
| `mozart-string-quartet-no13-k173-breitkopf-1882` | K.173 | mozart-string-quartet-no13-k173（弦楽四重奏曲第13番 ニ短調・掲載中） |
| `mozart-string-quartet-no14-k387-breitkopf-1882` | K.387 | mozart-string-quartet-no14-k387（弦楽四重奏曲第14番 ト長調《春》・掲載中） |
| `mozart-string-quartet-no15-k421-breitkopf-1882` | K.421/417b | mozart-string-quartet-no15-k421（弦楽四重奏曲第15番 ニ短調・掲載中） |
| `mozart-string-quartet-no16-k428-breitkopf-1882` | K.428/421b | mozart-string-quartet-no16-k428（弦楽四重奏曲第16番 変ホ長調・掲載中） |
| `mozart-string-quartet-no17-k458-breitkopf-1882` | K.458 | mozart-string-quartet-no17-k458（弦楽四重奏曲第17番 変ロ長調《狩》・掲載中） |
| `mozart-string-quartet-no18-k464-breitkopf-1882` | K.464 | mozart-string-quartet-no18-k464（弦楽四重奏曲第18番 イ長調・掲載中） |
| `mozart-string-quartet-no19-k465-breitkopf-1882` | K.465 | mozart-string-quartet-dissonance（弦楽四重奏曲第19番 ハ長調《不協和音》・掲載中） |
| `mozart-string-quartet-no20-k499-breitkopf-1882` | K.499 | mozart-string-quartet-no20-k499（弦楽四重奏曲第20番 ニ長調《ホフマイスター》・掲載中） |
| `mozart-string-quartet-no21-k575-breitkopf-1882` | K.575 | mozart-string-quartet-no21-k575（弦楽四重奏曲第21番 ニ長調《プロイセン王第1番》・掲載中） |
| `mozart-string-quartet-no22-k589-breitkopf-1882` | K.589 | mozart-string-quartet-no22-k589（弦楽四重奏曲第22番 変ロ長調《プロイセン王第2番》・掲載中） |
| `mozart-string-quartet-no23-k590-breitkopf-1882` | K.590 | mozart-string-quartet-no23-k590（弦楽四重奏曲第23番 ヘ長調《プロイセン王第3番》・掲載中） |
| `mozart-violin-sonata-k6-breitkopf-1879` | K.6 | mozart-violin-sonata-k6（ヴァイオリン・ソナタ ハ長調 K.6・掲載中） |
| `mozart-violin-sonata-k7-breitkopf-1879` | K.7 | mozart-violin-sonata-k7（ヴァイオリン・ソナタ ニ長調 K.7・掲載中） |
| `mozart-violin-sonata-k8-breitkopf-1879` | K.8 | mozart-violin-sonata-k8（ヴァイオリン・ソナタ 変ロ長調 K.8・掲載中） |
| `mozart-violin-sonata-k9-breitkopf-1879` | K.9 | mozart-violin-sonata-k9（ヴァイオリン・ソナタ ト長調 K.9・掲載中） |
| `mozart-violin-sonata-k26-breitkopf-1879` | K.26 | mozart-violin-sonata-k26（ヴァイオリン・ソナタ 変ホ長調 K.26・掲載中） |
| `mozart-violin-sonata-k27-breitkopf-1879` | K.27 | mozart-violin-sonata-k27（ヴァイオリン・ソナタ ト長調 K.27・掲載中） |
| `mozart-violin-sonata-k28-breitkopf-1879` | K.28 | mozart-violin-sonata-k28（ヴァイオリン・ソナタ ハ長調 K.28・掲載中） |
| `mozart-violin-sonata-k29-breitkopf-1879` | K.29 | mozart-violin-sonata-k29（ヴァイオリン・ソナタ ニ長調 K.29・掲載中） |
| `mozart-violin-sonata-k30-breitkopf-1879` | K.30 | mozart-violin-sonata-k30（ヴァイオリン・ソナタ ヘ長調 K.30・掲載中） |
| `mozart-violin-sonata-k31-breitkopf-1879` | K.31 | mozart-violin-sonata-k31（ヴァイオリン・ソナタ 変ロ長調 K.31・掲載中） |
| `mozart-violin-sonata-k296-breitkopf-1879` | K.296 | mozart-violin-sonata-k296（ヴァイオリン・ソナタ ハ長調 K.296・掲載中） |
| `mozart-violin-sonata-k301-breitkopf-1879` | K.301/293a | mozart-violin-sonata-k301（ヴァイオリン・ソナタ ト長調 K.301・掲載中） |
| `mozart-violin-sonata-k302-breitkopf-1879` | K.302/293b | mozart-violin-sonata-k302（ヴァイオリン・ソナタ 変ホ長調 K.302・掲載中） |
| `mozart-violin-sonata-k303-breitkopf-1879` | K.303/293c | mozart-violin-sonata-k303（ヴァイオリン・ソナタ ハ長調 K.303・掲載中） |
| `mozart-violin-sonata-k304-breitkopf-1879` | K.304/300c | mozart-violin-sonata-k304（ヴァイオリン・ソナタ ホ短調 K.304・掲載中） |
| `mozart-violin-sonata-k305-breitkopf-1879` | K.305/293d | mozart-violin-sonata-k305（ヴァイオリン・ソナタ イ長調 K.305・掲載中） |
| `mozart-violin-sonata-k306-breitkopf-1879` | K.306/300l | mozart-violin-sonata-k306（ヴァイオリン・ソナタ ニ長調 K.306・掲載中） |
| `mozart-violin-sonata-k376-breitkopf-1879` | K.376/374d | mozart-violin-sonata-k376（ヴァイオリン・ソナタ ヘ長調 K.376・掲載中） |
| `mozart-violin-sonata-k377-breitkopf-1879` | K.377/374e | mozart-violin-sonata-k377（ヴァイオリン・ソナタ ヘ長調 K.377・掲載中） |
| `mozart-violin-sonata-k378-breitkopf-1879` | K.378/317d | mozart-violin-sonata-k378（ヴァイオリン・ソナタ 変ロ長調 K.378・掲載中） |
| `mozart-violin-sonata-k379-breitkopf-1879` | K.379/373a | mozart-violin-sonata-k379（ヴァイオリン・ソナタ ト長調 K.379・掲載中） |
| `mozart-violin-sonata-k380-breitkopf-1879` | K.380/374f | mozart-violin-sonata-k380（ヴァイオリン・ソナタ 変ホ長調 K.380・掲載中） |
| `mozart-violin-sonata-k454-breitkopf-1879` | K.454 | mozart-violin-sonata-k454（ヴァイオリン・ソナタ 変ロ長調 K.454・掲載中） |
| `mozart-violin-sonata-k481-breitkopf-1879` | K.481 | mozart-violin-sonata-k481（ヴァイオリン・ソナタ 変ホ長調 K.481・掲載中） |
| `mozart-violin-sonata-k526-breitkopf-1879` | K.526 | mozart-violin-sonata-k526（ヴァイオリン・ソナタ イ長調 K.526・掲載中） |
| `mozart-violin-sonata-k547-breitkopf-1879` | K.547 | mozart-violin-sonata-k547（ヴァイオリン・ソナタ ヘ長調 K.547・掲載中） |
| `beethoven-op18-no1-roentgen-breitkopf-parts` | Op.18 No.1 | beethoven-string-quartet-1（弦楽四重奏曲第1番 ヘ長調・掲載中） |
| `beethoven-op18-no2-roentgen-breitkopf-parts` | Op.18 No.2 | beethoven-string-quartet-2（弦楽四重奏曲第2番 ト長調・掲載中） |
| `beethoven-op18-no3-roentgen-breitkopf-parts` | Op.18 No.3 | beethoven-string-quartet-3（弦楽四重奏曲第3番 ニ長調・掲載中） |
| `beethoven-op18-no4-roentgen-breitkopf-parts` | Op.18 No.4 | beethoven-string-quartet-4（弦楽四重奏曲第4番 ハ短調・掲載中） |
| `beethoven-op18-no5-roentgen-breitkopf-parts` | Op.18 No.5 | beethoven-string-quartet-5（弦楽四重奏曲第5番 イ長調・掲載中） |
| `beethoven-op18-no6-roentgen-breitkopf-parts` | Op.18 No.6 | beethoven-string-quartet-6（弦楽四重奏曲第6番 変ロ長調・掲載中） |
| `beethoven-op59-no1-simrock-parts-breitkopf-score` | Op.59 No.1 | beethoven-string-quartet-7（弦楽四重奏曲第7番 ヘ長調《ラズモフスキー第1番》・掲載中） |
| `beethoven-op59-no2-simrock-parts-breitkopf-score` | Op.59 No.2 | beethoven-string-quartet-8（弦楽四重奏曲第8番 ホ短調《ラズモフスキー第2番》・掲載中） |
| `beethoven-op59-no3-simrock-parts-breitkopf-score` | Op.59 No.3 | beethoven-string-quartet-9（弦楽四重奏曲第9番 ハ長調《ラズモフスキー第3番》・掲載中） |
| `beethoven-op74-first-edition-parts-breitkopf-score` | Op.74 | beethoven-string-quartet-10（弦楽四重奏曲第10番 変ホ長調《ハープ》・掲載中） |
| `beethoven-op95-first-edition-parts-breitkopf-score` | Op.95 | beethoven-string-quartet-11（弦楽四重奏曲第11番 ヘ短調《セリオーソ》・掲載中） |
| `beethoven-op127-breitkopf-score-historical-parts` | Op.127 | beethoven-string-quartet-12（弦楽四重奏曲第12番 変ホ長調・掲載中） |
| `beethoven-op130-breitkopf-score-historical-parts` | Op.130 | beethoven-string-quartet-13（弦楽四重奏曲第13番 変ロ長調・掲載中） |
| `beethoven-op131-breitkopf-score-schott-parts` | Op.131 | beethoven-string-quartet-14（弦楽四重奏曲第14番 嬰ハ短調・掲載中） |
| `beethoven-op132-breitkopf-score-schott-parts` | Op.132 | beethoven-string-quartet-15（弦楽四重奏曲第15番 イ短調・掲載中） |
| `beethoven-op135-breitkopf-score-schlesinger-parts` | Op.135 | beethoven-string-quartet-16（弦楽四重奏曲第16番 ヘ長調・掲載中） |
| `beethoven-violin-sonata-1-henle-1974-research` | Op.12 No.1 | beethoven-violin-sonata-1（ヴァイオリン・ソナタ第1番 ニ長調・掲載中） |
| `beethoven-violin-sonata-2-henle-1974-research` | Op.12 No.2 | beethoven-violin-sonata-2（ヴァイオリン・ソナタ第2番 イ長調・掲載中） |
| `beethoven-violin-sonata-3-peters-joachim-1901-research` | Op.12 No.3 | beethoven-violin-sonata-3（ヴァイオリン・ソナタ第3番 変ホ長調・掲載中） |
| `beethoven-violin-sonata-4-peters-joachim-1901-research` | Op.23 | beethoven-violin-sonata-4（ヴァイオリン・ソナタ第4番 イ短調・掲載中） |
| `beethoven-violin-sonata-5-peters-joachim-1901-research` | Op.24 | beethoven-violin-sonata-5（ヴァイオリン・ソナタ第5番 ヘ長調《春》・掲載中） |
| `beethoven-violin-sonata-6-first-edition-1803-research` | Op.30 No.1 | beethoven-violin-sonata-6（ヴァイオリン・ソナタ第6番 イ長調・掲載中） |
| `beethoven-violin-sonata-op30-no2-bureau-first-edition` | Op.30 No.2 | beethoven-violin-sonata-7（ヴァイオリン・ソナタ第7番 ハ短調・掲載中） |
| `beethoven-violin-sonata-op30-no3-peters-joachim` | Op.30 No.3 | beethoven-violin-sonata-8（ヴァイオリン・ソナタ第8番 ト長調・掲載中） |
| `beethoven-violin-sonata-9-peters-joachim-1901` | Op.47 | beethoven-violin-sonata-9（ヴァイオリン・ソナタ第9番 イ長調《クロイツェル》・掲載中） |
| `beethoven-violin-sonata-10-peters-joachim-1901` | Op.96 | beethoven-violin-sonata-10（ヴァイオリン・ソナタ第10番 ト長調・掲載中） |
| `beethoven-cello-sonata-op5-no1-artaria-1797` | Op.5 No.1 | beethoven-cello-sonata-1（チェロ・ソナタ第1番 ヘ長調・掲載中） |
| `beethoven-cello-sonata-op5-no2-artaria-1797` | Op.5 No.2 | beethoven-cello-sonata-2（チェロ・ソナタ第2番 ト短調・掲載中） |
| `beethoven-cello-sonata-op69-breitkopf-1809` | Op.69 | beethoven-cello-sonata-3（チェロ・ソナタ第3番 イ長調・掲載中） |
| `beethoven-cello-sonata-op102-no1-artaria-1819` | Op.102 No.1 | beethoven-cello-sonata-4（チェロ・ソナタ第4番 ハ長調・掲載中） |
| `beethoven-cello-sonata-op102-no2-simrock-1816` | Op.102 No.2 | beethoven-cello-sonata-5（チェロ・ソナタ第5番 ニ長調・掲載中） |
| `brahms-string-quartet-op51-no1-simrock-1873` | Op.51 No.1 | brahms-string-quartet-1（弦楽四重奏曲第1番 ハ短調・掲載中） |
| `brahms-string-quartet-op51-no2-simrock-1873` | Op.51 No.2 | brahms-string-quartet-2（弦楽四重奏曲第2番 イ短調・掲載中） |
| `brahms-string-quartet-op67-simrock-1876` | Op.67 | brahms-string-quartet-3（弦楽四重奏曲第3番 変ロ長調・掲載中） |
| `brahms-string-quartet-op67-breitkopf-gal-1926` | Op.67 | brahms-string-quartet-3（弦楽四重奏曲第3番 変ロ長調・掲載中） |
| `brahms-violin-sonata-1-op78-simrock-first` | Op.78 | brahms-violin-sonata-1（ヴァイオリン・ソナタ第1番 ト長調《雨の歌》・掲載中）<br>brahms-violin-sonatas（ヴァイオリン・ソナタ（第1〜3番）・掲載中） |
| `brahms-violin-sonata-2-op100-simrock-first` | Op.100 | brahms-violin-sonata-2（ヴァイオリン・ソナタ第2番 イ長調・掲載中）<br>brahms-violin-sonatas（ヴァイオリン・ソナタ（第1〜3番）・掲載中） |

## 原曲は掲載中・編成違い

| キュー ID | 作品番号 | サイト側 |
|---|---|---|
| `haydn-arr-violin-sonata-no7-after-hobiii82` | Violin Sonatas collection No.7 (arr. after Hob.III:82) | haydn-string-quartet-op77-2（弦楽四重奏曲 ヘ長調 Op.77 No.2・掲載中・編成違い） |
| `haydn-arr-violin-sonata-no8-after-hobiii81` | Violin Sonatas collection No.8 (arr. after Hob.III:81) | haydn-string-quartet-op77-1（弦楽四重奏曲 ト長調 Op.77 No.1・掲載中・編成違い） |
| `haydn-arr-cello-piano-grutzmacher-sonata-no7` | Grützmacher arrangement of Haydn historical Violin Sonata collection No.7; after Hob.III:82 / Op.77 No.2 | haydn-string-quartet-op77-2（弦楽四重奏曲 ヘ長調 Op.77 No.2・掲載中・編成違い） |
| `haydn-arr-cello-piano-grutzmacher-sonata-no8` | Grützmacher arrangement of Haydn historical Violin Sonata collection No.8; after Hob.III:81 / Op.77 No.1 | haydn-string-quartet-op77-1（弦楽四重奏曲 ト長調 Op.77 No.1・掲載中・編成違い） |

## キュー内で同じ作品を指す候補（版違い・パート違い）

- brahms string_quartet op:67: `brahms-string-quartet-op67-simrock-1876`, `brahms-string-quartet-op67-breitkopf-gal-1926`

## 作品番号を読み取れなかった候補（目視確認が必要）

- `mozart-violin-fragment-anh48-385e`: K.Anh.48/385E
- `mozart-violin-fragment-anh50-526a`: K.Anh.50/526a
- `mozart-violin-fragment-anh47-546a`: K.Anh.47/546a
