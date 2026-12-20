/*
 * ホームページの内容をまとめたファイルです。文章・料金・営業時間・写真・ページの構成は、このファイルだけを直せば変わります。
 *
 * 書き方の決まり
 *   - 文字は " " で囲みます。文字の中で " を使いたいときは \" と書きます
 *   - 項目と項目のあいだは半角の , で区切ります（: や , を全角で打たないように注意）
 *   - 段落を分けたいときは [ "1つ目の段落", "2つ目の段落" ] と書きます
 *   - 料金は数字だけを書きます（カンマや「円」は自動で付きます）
 *   - 写真は images フォルダに入れ、"images/ファイル名.jpg" と書きます。alt には写っているものを短く書きます
 *   - 使わない項目は "" のように空にしておけば表示されません
 *   - // から行の終わりまでと、この欄のようにスラッシュとアスタリスクで囲んだ部分は説明のメモです。表示されません
 *
 * 直したら npm run check で確かめます。間違いがあれば、何行目をどう直すかが表示されます。
 * GitHub の画面で直した場合は、Actions の「検査」の結果に、同じ内容が表示されます。
 *
 * AI に更新を頼むとき
 *   AI_INSTRUCTIONS.md（AI 向けの決まり）とこのファイルの全文を AI に貼り、「直したい内容」を伝えて「変更後の全文」を返してもらいます。
 *   手順は guide/update.html にあります。
 *   返ってきた全文で、このファイルの中身をまるごと置き換えます（一部だけ貼り付けると壊れやすくなります）。
 *   AI には「書き方の決まりと項目の名前は変えないで」と添えると安全です。
 *
 * ※ これは見本です。教室・講師・地名・行事・料金はすべて架空です。
 */
export default {
  // ---------- サイト全体 ----------
  site: {
    name: "そらいろ音楽教室（見本）", // 店名・事業者名。ページの左上・タブの名前・検索結果に出ます
    nameSub: "ピアノ・うた", // 店名の下に小さく出す一言。不要なら ""
    description: "架空県そらいろ市にある、3歳から大人まで通えるピアノとうたの教室です。講師3人が、一人ひとりの進み方に合わせて個人レッスンをしています。", // 事業の説明（検索エンジン向けの情報に使います）
    siteUrl: "", // 公開する URL。例: "https://example.jp/"。決まるまでは "" のまま（sitemap.xml は作られません）
    lang: "ja", // "ja"（日本語）か "en"（英語）
    businessType: "MusicSchool", // 業種（検索エンジン向け）。迷ったら "LocalBusiness"
    ogImage: "", // SNS で共有したときの写真。"" ならホームの最初の写真を使います
    favicon: "images/favicon.svg", // ブラウザのタブに出る小さな画像。不要なら ""
    footerNote: "ピアノとうたの個人レッスン。3歳のお子さまから大人の方まで通っています。", // ページの最下部に出る一言
    notice: "見本です。教室・講師・行事・料金はすべて架空です。", // ページのいちばん上の帯に出す 1 行。不要なら ""
    noindex: true, // true にすると検索エンジンに載りません（準備中・見本のとき）。公開するときは false
  },

  // ---------- デザイン ----------
  design: {
    template: "natural", // "classic"（落ち着いた冊子風）・"modern"（白黒の大きな写真）・"natural"（やわらかい色と丸い形）
    palette: "default", // 配色。いまは "default" だけです
    accentColor: "", // ボタンとリンクの色を 1 色だけ差し替えるとき。例: "#2F5D50"（濃い色だけ使えます）。そのままなら ""
    hero: "center", // ホームのいちばん上の型。"split"（左に文・右に写真）・"center"（中央寄せと丸い写真）・"cover"（全幅の写真）。"" ならデザインごとの決まった形
  },

  // ---------- お店の基本情報（ページの下部・アクセス・検索エンジン向けの情報に使います）----------
  business: {
    phone: "03-0000-0000", // 載せてよい電話番号。載せないなら ""
    email: "info@example.com", // 載せてよいメールアドレス。載せないなら ""
    address: {
      postalCode: "000-0000", // 郵便番号。載せないなら ""
      region: "架空県", // 都道府県
      city: "そらいろ市", // 市区町村
      street: "ひなた町0-0-0", // 番地・建物名。地域名までにするときは ""
    },
    hours: [
      // 営業時間。曜日ごとに 1 行ずつ書きます
      { day: "火〜金", time: "10:00〜20:00" },
      { day: "土", time: "10:00〜17:00" },
    ],
    hoursNote: "日曜・月曜・祝日はお休みです。レッスン中は電話に出られないことがあります。", // 営業時間の補足。不要なら ""
  },

  // ---------- SNS（ページの下部にリンクが出ます。不要なら [] のまま）----------
  // 例: sns: [ { label: "Instagram", url: "https://www.instagram.com/アカウント名/" } ],
  sns: [],

  /*
   * ---------- お問い合わせフォームの送信先 ----------
   *   method: "none"   … 送信しない（決まるまでの状態。送信ボタンは押せません）
   *   method: "post"   … フォームサービス（Formspree など。ご自身のアカウント）へ送ります。endpoint に受付 URL を書きます
   *   method: "mailto" … 見た人のメールアプリが開き、入力内容が本文に入ります。to に受け取るメールアドレスを書きます
   * パスワードや API キーは、ここには書きません。
   */
  forms: { method: "none", to: "", endpoint: "" },

  /*
   * ---------- ページ（5 ページまで）----------
   *   1 番目のページがホームになります（URL はサイトの直下）。ほかのページの URL は「/slug/」です
   *   slug        … ページの名前（半角の英小文字・数字・ハイフン）。例: "menu"、"access"
   *   nav         … メニューに出る名前（短く）
   *   title       … ページの題名（タブの名前・検索結果に出ます）
   *   description … ページの説明文（検索結果に出ます。50〜120 文字が目安）
   *   intro       … ページの最初の見出し（ホーム以外）。heading・lead・image・alt
   *   toc         … true にすると、ページの上に「ページ内の移動」（見出しへのリンク）が出ます。長いページ向け
   *   sections    … ページに並べる部品。上から順に表示されます。type で部品の種類を選びます
   *
   * 部品の種類（type）
   *   "hero"         最初の大きな見出し（ホームの一番上）     title・eyebrow・lead・image・alt・button・button2
   *   "intro"        紹介（写真と文章）                         heading・body・image・alt・signature
   *   "services"     サービス・特長の一覧                       heading・lead・items: [{ title, body }]
   *   "highlights"   特長・数字の見せ場（2〜4 点）              heading・lead・items: [{ value: "45", unit: "分", label, body }]
   *   "prices"       料金表                                     heading・lead・items: [{ name, price（数字）か priceText（文字）, note }]・note
   *   "catalog"      取り扱い・商品の一覧（カテゴリつき）       heading・lead・groups: [{ name, body, items: [{ name, tag, body, price か priceText, image, alt }] }]・note・button
   *   "staff"        人の紹介（講師・職人・奏者・スタッフ）     heading・lead・items: [{ name, kana, role, tags: [ … ], body, image, alt }]
   *   "history"      経歴・あゆみ                               heading・items: [{ year: "2024", text }]・note
   *   "events"       予定の一覧（公演・発表会・イベント）       heading・lead・items: [{ date: "2027-03-20", time, title, place, price, body, program: [ … ], button }]・past・pastHeading・emptyText・note
   *   "timetable"    週の時間割                                 heading・lead・days: [ "火", "水" ]・slots: [{ day: "火", start: "15:00", end: "15:30", label, note, status }]・note
   *   "works"        作品・音源・動画の一覧（外のサイトへのリンク） heading・lead・items: [{ kind, title, meta, body, url, linkLabel }]・note
   *   "hours"        営業時間（上の business.hours を表示）     heading・note
   *   "access"       アクセス（住所・営業時間・地図のリンク）   heading・body・mapUrl・mapLabel・image・alt
   *   "faq"          よくある質問                               heading・items: [{ q, a }]
   *   "news"         お知らせ                                   heading・items: [{ date: "2027-01-10", title, body }]
   *   "gallery"      写真ギャラリー                             heading・items: [{ image, alt, caption }]
   *   "flow"         ご利用の流れ                               heading・steps: [ "手順1", "手順2", … ]
   *   "cta"          お問い合わせへの案内                       heading・body・button
   *   "text"         文章だけの段落                             heading・body
   *   "contact-form" お問い合わせフォーム                       heading・lead・types: [ "種類1", … ]・doneText
   *   "booking-form" 予約・相談フォーム（候補の日時を 3 つまで） heading・lead・typeLabel・types: [ … ]・timeSlots: [ "10:00〜12:00", … ]・dateNote・phone・messageLabel・doneText
   *
   * 決まった値を選ぶ項目
   *   events の past      … "show"（過ぎた予定を「これまで」として残す）か "hide"（過ぎた予定を出さない）。日付が過ぎると自動で切り替わります
   *   timetable の status … "open"（空きあり）・"few"（残りわずか）・"full"（満席）。出さないなら ""
   *   works の kind       … "audio"（音源）・"video"（動画）・"score"（楽譜）・"text"（記事）
   *   booking-form の phone … "none"（電話番号を聞かない）・"optional"（任意）・"required"（必須）
   *
   * ボタン（button）は { label: "ボタンの文字", page: "移動先の slug" } と書きます。
   *   ページの中の部品へ移動するときは page: "contact#contact-form" のように # のあとに部品の種類を書きます。
   *   外のサイトへ移動するときは page の代わりに url: "https://…" と書きます。
   */
  pages: [
    {
      slug: "home",
      nav: "ホーム",
      title: "3歳から大人まで通えるピアノとうたの教室",
      description: "架空県そらいろ市のピアノとうたの教室です。3歳のお子さまから大人の方まで、1回45分の個人レッスンをしています。体験レッスンを受け付けています。",
      sections: [
        {
          type: "hero",
          eyebrow: "ピアノ・うた　3歳から大人まで",
          title: "「弾けた」が、毎週ひとつ増える。",
          lead: "そらいろ音楽教室は、ピアノとうたの個人レッスンの教室です。その日の小さな目標を決めて、できたことを一緒に確かめながら進めます。",
          image: "images/piano-hands.jpg",
          alt: "ピアノの鍵盤を弾く手元",
          button: { label: "体験レッスンを申し込む", page: "trial#booking-form" },
          button2: { label: "コースと料金を見る", page: "courses" },
        },
        {
          type: "highlights",
          heading: "教室のあらまし",
          items: [
            { value: "45", unit: "分", label: "1回のレッスン", body: "3歳〜小学2年生は30分です。どのコースも先生と1対1です。" },
            { value: "3", unit: "回", label: "ひと月のレッスン", body: "お休みした回は、同じ月か翌月に振り替えられます。" },
            { value: "6", unit: "分", label: "そらいろ駅から歩いて", body: "教室の前に、自転車を5台とめられます。" },
          ],
        },
        {
          type: "services",
          heading: "コース",
          lead: "目的と年齢に合わせて選べます。迷ったら、体験レッスンのときにご相談ください。",
          items: [
            { title: "こどもピアノ", body: "3歳から小学生。歌ったりリズムを打ったりしながら、楽譜を読む力を少しずつつけます。" },
            { title: "ピアノ", body: "中学生から大人まで。弾きたい曲から始めても、基礎からやり直してもかまいません。" },
            { title: "うた", body: "小学生から大人まで。息の使い方と発音から始め、童謡・合唱曲・ミュージカルの曲などを歌います。" },
          ],
        },
        {
          type: "intro",
          heading: "教室について",
          body: [
            "住宅街の角にある、レッスン室が2つの小さな教室です。大きいほうの部屋にはグランドピアノがあり、年に2回の発表会の前には、ここで本番と同じように弾く練習をします。",
            "おうちでの練習は、長さよりも回数を大切にしています。小さなお子さまには「1日5分を3回」のように、続けやすい形で宿題を出します。",
          ],
          image: "images/recital-room-bright.jpg",
          alt: "窓から光が入るレッスン室とグランドピアノ",
        },
        {
          type: "cta",
          heading: "体験レッスンは30分・1,000円です",
          body: "楽器がなくても大丈夫です。ご希望の日時を3つまで選んでお申し込みください。",
          button: { label: "体験レッスンを申し込む", page: "trial#booking-form" },
        },
      ],
    },
    {
      slug: "courses",
      nav: "コースと料金",
      title: "コースと料金",
      description: "こどもピアノ・ピアノ・うたの各コースの月謝と、入会金、体験レッスンから入会までの流れ、よくある質問をまとめました。",
      intro: {
        heading: "コースと料金",
        lead: "月謝は月3回のレッスンの料金です。入会金のほかに、年会費や施設費はいただいていません。",
      },
      toc: true,
      sections: [
        {
          type: "prices",
          heading: "月謝",
          labels: { name: "コース", price: "月謝（税込）" },
          items: [
            { name: "こどもピアノ（3歳〜小学2年生）", note: "30分×月3回", price: 7700 },
            { name: "こどもピアノ（小学3年生〜6年生）", note: "45分×月3回", price: 9900 },
            { name: "ピアノ（中学生以上）", note: "45分×月3回", price: 11000 },
            { name: "うた（小学生以上）", note: "45分×月3回", price: 11000 },
            { name: "大人の月2回コース", note: "ピアノ・うた　45分×月2回", price: 8250 },
            { name: "体験レッスン", note: "30分・1回", price: 1000 },
          ],
          note: "入会金は5,500円です。教材は実費で、最初の1冊は1,500円前後です。発表会に出る方は、参加費を別にいただきます。",
        },
        {
          type: "flow",
          heading: "体験から入会までの流れ",
          steps: [
            "フォームから、体験レッスンの希望の日時を送ります",
            "教室から、日時と担当の講師をお知らせします",
            "体験レッスン（30分）。終わったあとに、進め方をご相談します",
            "入会を決めたら、曜日と時間を決めてレッスンを始めます",
          ],
        },
        {
          type: "faq",
          heading: "よくある質問",
          items: [
            { q: "家にピアノがなくても始められますか？", a: "始められます。最初の数か月は、教室のピアノだけでも進められます。続けられそうだと分かってから、電子ピアノを含めて楽器の選び方をご相談しましょう。" },
            { q: "保護者はレッスンを見学できますか？", a: "はい。未就学のお子さまは、慣れるまで一緒に入っていただいてかまいません。小学生からは、月に1回の見学の週を設けています。" },
            { q: "お休みしたときの振り替えはできますか？", a: ["前日までにご連絡いただいた回は、同じ月か翌月に振り替えられます。", "当日のお休みは、体調不良のときに限り、月1回まで振り替えます。"] },
            { q: "発表会には必ず出なければいけませんか？", a: "出るかどうかは自由です。人前で弾くのが苦手な方のために、ご家族だけを招く小さな弾きあい会もあります。" },
            { q: "大人の初心者でも大丈夫ですか？", a: "大丈夫です。楽譜が読めないところから始める方も通っています。月2回のコースもあります。" },
          ],
        },
      ],
    },
    {
      slug: "teachers",
      nav: "講師紹介",
      title: "講師紹介",
      description: "そらいろ音楽教室でピアノとうたを教えている3人の講師をご紹介します。担当するコースと、レッスンで大切にしていることを載せています。",
      intro: {
        heading: "講師紹介",
        lead: "3人の講師が教えています。体験レッスンのあと、曜日と相性を見て担当を決めます。",
        image: "images/lounge-bookshelf.jpg",
        alt: "本棚とソファのある待合スペース",
      },
      sections: [
        {
          type: "staff",
          heading: "教えている人",
          items: [
            {
              name: "空野 ひかり",
              kana: "そらの ひかり",
              role: "主宰・ピアノ",
              tags: ["こどもピアノ", "ピアノ", "火・木・土"],
              body: [
                "音楽大学のピアノ科を卒業したあと、楽器店の音楽教室で教え、この教室を開きました。",
                "レッスンの最後に、その日できたことをノートに一行書いてお渡ししています。",
              ],
            },
            {
              name: "朝比奈 透",
              kana: "あさひな とおる",
              role: "ピアノ",
              tags: ["ピアノ", "大人の月2回", "水・金"],
              body: [
                "中学生から大人の方を主に担当しています。合唱の伴奏や、ポップスの弾き語りのレッスンもしています。",
                "「この曲が弾きたい」と楽譜を持ってきてもらえるのが、いちばんうれしいです。",
              ],
            },
            {
              name: "汐見 かなで",
              kana: "しおみ かなで",
              role: "うた・こどもピアノ",
              tags: ["うた", "こどもピアノ", "水・金・土"],
              body: [
                "音楽大学で声楽を学びました。うたのコースと、小さなお子さまのピアノを担当しています。",
                "声は一人ひとり違う楽器です。無理に大きな声を出さず、楽に響く場所を一緒に探します。",
              ],
            },
          ],
        },
        {
          type: "text",
          heading: "レッスンで大切にしていること",
          body: [
            "毎回のレッスンのはじめに、その日の小さな目標を一つ決めます。「この4小節を止まらずに弾く」「この音を伸ばしながら息を吸わない」といった、その場で確かめられる目標です。",
            "できなかった日があっても、責めることはしません。何が難しかったのかを一緒に探し、次の週の宿題を変えます。",
          ],
        },
        {
          type: "cta",
          heading: "講師の希望があれば、お知らせください",
          body: "体験レッスンのフォームに、希望の講師や曜日を書いていただけます。",
          button: { label: "体験レッスンを申し込む", page: "trial#booking-form" },
        },
      ],
    },
    {
      slug: "schedule",
      nav: "時間割と行事",
      title: "週の時間割と行事",
      description: "そらいろ音楽教室のレッスンの時間割と空き状況、発表会や体験会などの行事の予定です。空きのある枠で体験レッスンを受けられます。",
      intro: {
        heading: "時間割と行事",
        lead: "レッスンの枠と空き状況です。空きは月のはじめに更新しています。",
      },
      toc: true,
      sections: [
        {
          type: "timetable",
          heading: "週の時間割",
          days: ["火", "水", "木", "金", "土"],
          slots: [
            { day: "火", start: "15:30", end: "16:00", label: "こどもピアノ", note: "空野", status: "full" },
            { day: "火", start: "16:15", end: "17:00", label: "こどもピアノ", note: "空野", status: "few" },
            { day: "火", start: "17:15", end: "18:00", label: "ピアノ", note: "空野", status: "open" },
            { day: "火", start: "18:30", end: "19:15", label: "ピアノ", note: "空野", status: "full" },
            { day: "水", start: "10:30", end: "11:15", label: "大人の月2回", note: "朝比奈", status: "open" },
            { day: "水", start: "15:30", end: "16:00", label: "こどもピアノ", note: "汐見", status: "open" },
            { day: "水", start: "16:15", end: "17:00", label: "うた", note: "汐見", status: "few" },
            { day: "水", start: "18:30", end: "19:15", label: "ピアノ", note: "朝比奈", status: "full" },
            { day: "木", start: "15:30", end: "16:00", label: "こどもピアノ", note: "空野", status: "full" },
            { day: "木", start: "16:15", end: "17:00", label: "こどもピアノ", note: "空野", status: "full" },
            { day: "木", start: "17:15", end: "18:00", label: "ピアノ", note: "空野", status: "open" },
            { day: "金", start: "10:30", end: "11:15", label: "うた", note: "汐見", status: "open" },
            { day: "金", start: "16:15", end: "17:00", label: "うた", note: "汐見", status: "full" },
            { day: "金", start: "17:15", end: "18:00", label: "ピアノ", note: "朝比奈", status: "few" },
            { day: "金", start: "18:30", end: "19:15", label: "大人の月2回", note: "朝比奈", status: "open" },
            { day: "土", start: "10:00", end: "10:30", label: "こどもピアノ", note: "汐見", status: "full" },
            { day: "土", start: "10:45", end: "11:30", label: "こどもピアノ", note: "空野", status: "few" },
            { day: "土", start: "13:00", end: "13:45", label: "ピアノ", note: "空野", status: "open" },
            { day: "土", start: "14:00", end: "14:45", label: "うた", note: "汐見", status: "open" },
          ],
          note: "ここにない時間をご希望のときは、体験レッスンのフォームでご相談ください。",
        },
        {
          type: "events",
          heading: "行事の予定",
          pastHeading: "これまでの行事",
          items: [
            {
              date: "2027-01-17",
              time: "10:00〜12:00",
              title: "冬の体験会",
              place: "そらいろ音楽教室",
              price: "無料（予約制）",
              body: "ピアノとうたを15分ずつ体験できます。きょうだいでの参加もどうぞ。",
              button: { label: "体験会に申し込む", page: "trial#booking-form" },
            },
            {
              date: "2027-03-21",
              time: "13:30 開演",
              title: "春の発表会",
              place: "そらいろ市民会館 小ホール（架空）",
              price: "入場無料",
              body: "生徒のみなさんが、ピアノの独奏・連弾とうたを披露します。どなたでもお聴きいただけます。",
              program: ["第1部　こどもピアノ", "第2部　ピアノ・うた", "第3部　講師の演奏"],
            },
            {
              date: "2026-11-08",
              time: "14:00〜15:30",
              title: "秋の弾きあい会",
              place: "そらいろ音楽教室",
              body: "ご家族だけをお招きして、レッスン室で1曲ずつ弾きました。",
            },
          ],
        },
      ],
    },
    {
      slug: "trial",
      nav: "体験の申込",
      title: "体験レッスンの申し込み",
      description: "そらいろ音楽教室の体験レッスン（30分・1,000円）の申し込みフォームです。ご希望の日時を3つまで選べます。教室の場所と受付時間もご案内します。",
      intro: {
        heading: "体験レッスンの申し込み",
        lead: "体験レッスンは30分・1,000円です。楽器や楽譜の用意は要りません。",
      },
      sections: [
        {
          type: "booking-form",
          heading: "申し込みフォーム",
          lead: "3日以内に、メールで日時と担当の講師をお知らせします。",
          typeLabel: "体験したいコース",
          types: ["こどもピアノ", "ピアノ", "うた", "大人の月2回コース", "冬の体験会（1月17日）", "まだ決めていない"],
          timeSlots: ["10:00〜12:00", "13:00〜15:00", "15:00〜17:00", "17:00〜19:00"],
          dateNote: "ご都合のよい日時を、3つまで選べます。日曜・月曜・祝日はお休みです。日時は、教室からのお返事で確定します。",
          phone: "optional", // 電話番号の欄。"none"（聞かない）・"optional"（任意）・"required"（必須）
          messageLabel: "お子さまの年齢・ご質問など",
          doneText: "お申し込みありがとうございます。3日以内にメールでお返事します。",
        },
        {
          type: "access",
          heading: "教室の場所",
          body: "そらいろ駅の南口から歩いて6分。パン屋さんの角を曲がった2軒目、水色のドアが目印です。教室の前に自転車を5台とめられます。お車の方は、近くのコインパーキングをご利用ください。",
          mapUrl: "", // 地図のリンク。Google マップで「共有」→「リンクをコピー」した URL を貼ります
          image: "images/desk-headphones-laptop.jpg",
          alt: "窓辺の机と、緑の見える待合スペース",
        },
        { type: "hours", heading: "受付の時間" },
      ],
    },
  ],
};
