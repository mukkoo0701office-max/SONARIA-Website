未掲載の楽譜342作品の下書き（2027-01-02）

入っている物
- works.json      … 342件。ok 317（新しい作品 299、掲載中などの作品に足す版 18）、hold 20、reject 5
- composers.json  … 新しく足す作曲家 85人（うち3人は hold か reject の作品だけの人。ok の317件で足されるのは82人）
- facts.json・spec.json … IMSLP の作品ページの記載（GitHub Actions が番号で照合して集めた。342件のうち25件は見つからず、下書きのときに作品ページを個別に見た）
- 道具 tools/score-acquisition/apply_prep.py … PDF のフォルダを渡すと、番号で照らして登録データに書き足す

works.json の見方
- key：rest＝まとめ版だけの物、new・add＝12/22 の12本、old＝12/13〜16 の古い物。zip に元の zip の名前
- decision：ok だけを載せる。hold は人が決めるまで載せない。reject は載せない（理由は reason）
- checks：PDF が届いたら見る所。扉の年・© の表示、合本のページ分け、パートがそろうか、重いスキャンなど
- mode が add_edition の物は、target の作品に版を足すだけ（概要文は無い）

載せるときの流れ
1. zip を新しい空のフォルダに展開する（PDF の名前は変えない）
2. python3 tools/score-acquisition/apply_prep.py --pdf-dir <フォルダ>   … 何がそろっているかを見る。何も書かない
3. 中身を見る：checks の所、カラー、読みにくさ、1931年以降の刷りや © の表示。だめな物はその key を外す
4. カラーは白黒に直す。直した PDF も「IMSLP番号」で始まる元の名前のままにし、直した物だけのフォルダを渡す（同じ番号で中身の違う PDF が2つあると止まる）
5. 合本（works.json の部品に combined の印がある物。1つの PDF に複数のパートが入る）は、--splits でページの分け方を渡す。渡さないと道具が止まる
   - ピアノ譜＋パート譜のほか、第1・第2ヴァイオリンだけの物（rest-116・rest-121）、チェロ2本（rest-094）、全パートが1つの物（old-003・old-029）もある
   - 協奏曲の独奏パートは part を solo にし、label に「独奏ヴァイオリン」などと書く。ホルンなど part に名前が無い楽器は other にして label を付ける
   - 分けた PDF を作る --split-dir は、--pdf-dir の外のフォルダにする
   - 道具ではできず、書き込んだ後に手で直す物：new-131（ヴィオラ・チェロを arrangement の版に分け、Kistner 版を1番目に置く）、new-032（ヴァイオリンの分を arrangement: violin-piano の版にする）
6. --keys <載せる key> --date <今日> --write で書き込む。1件でも組み立てられなければ何も書かない
7. intake_approvals.json の note に1文足し、受け入れ用の一時ブランチには、元の PDF と分けた PDF をフォルダに入れずに置く。あとは今までどおり（Score migrate → PR → 検品 → マージ → 本番で確認）

順番があるもの
- add-000 は new-027 の後、rest-125 は rest-124 の後、old-035 は new-131 の後
  （同じ回に --keys で一緒に渡すときも、先の物を左に書く）

確かめた事と、まだの事
- 文とデータは別の目で3回検品し、指摘を直した。PDF の中身はまだ誰も見ていない
- 317件がそろったと仮定した白紙の PDF で道具を動かし、サイトの登録の検査（catalogCheck）はエラー0、翻訳の記録も古い物0
- 権利の状態は全部 pending のまま
