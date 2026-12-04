/*
 * ホームページの内容（Natural）。文章・料金・写真・コンサートなどは、このファイルだけを書き換えれば更新できます。
 * - 文字は "" の中を書き換えます。" を使いたいときは \" と書きます
 * - 写真は assets/img/ に置き、ファイル名を書き換えます（width・height は写真の縦横のピクセル数）
 * - 日付は "2027-03-20" の形で書きます（体験版では "today+30" のように今日からの日数で書いています）
 * - 料金は数字だけを書きます（カンマや「円」は自動で付きます）
 * ※ 体験版の教室・人物・公演・商品はすべて架空です。
 */
window.SITE_CONTENT = {
  lang: "ja",
  theme: { layout: "natural" },

  /*
   * フォームの送信先（正式版で設定する）。SONARIA には送られません。
   *   method: "none"   … 送信しない（設定するまでは送信ボタンが押せません）
   *   method: "mailto" … お客さまのメールアプリが開き、入力内容が本文に入ります。to に受け取るメールアドレスを書きます
   *   method: "post"   … ご自身で契約したフォームサービスに送ります。endpoint にサービスの受付 URL を書きます
   * 詳しくは DEPLOY.md をご覧ください。
   */
  forms: { method: "none", to: "", endpoint: "" },

  site: {
    name: "おとのは音楽教室",
    nameSub: "ピアノ・ヴァイオリン・リトミック",
    footerNote: "3歳から大人まで。音楽を「楽しい」から始める、まちの小さな音楽教室です。",
    contact: { hours: "月〜土 10:00〜19:00（日・祝は休み）", area: "駅から歩いて3分。駐輪場あり" },
    sns: [],
  },

  nav: { home: "ホーム", lessons: "レッスン", shop: "教材", concerts: "イベント", contact: "お問い合わせ" },

  pages: {
    home: { title: "まちの小さな音楽教室", description: "3歳から大人まで通える、ピアノ・ヴァイオリン・リトミックの音楽教室です。体験レッスン受付中。" },
    lessons: { title: "レッスン", description: "ピアノ・ヴァイオリン・リトミックのコースと月謝、体験レッスンのご案内。" },
    shop: { title: "教材", description: "教室で使っている練習帳や、おうち練習用の音源をお分けしています。" },
    concerts: { title: "イベント", description: "発表会・ミニコンサート・親子で楽しめる音楽イベントのご案内。" },
    contact: { title: "お問い合わせ", description: "体験レッスン・入会・イベントについてのお問い合わせ。" },
  },

  home: {
    hero: {
      image: "assets/img/recital-room-bright.jpg", width: 1536, height: 1024, alt: "窓から光が入る明るいホールとピアノ",
      eyebrow: "3歳から大人まで",
      title: "音楽を、「楽しい」から。",
      lead: "はじめての楽器でも大丈夫。一人ひとりのペースに合わせて、楽しく続けられるレッスンをしています。",
      primary: { label: "体験レッスンを申し込む", page: "lessons" },
      secondary: { label: "教室について聞く", page: "contact" },
    },
    about: {
      heading: "教室について",
      image: "assets/img/lounge-bookshelf.jpg", width: 1536, height: 1024, alt: "本棚と花のある、くつろげる待合スペース",
      body: [
        "おとのは音楽教室は、ピアノ・ヴァイオリン・リトミックを学べる、まちの小さな教室です。",
        "「練習しなさい」ではなく「弾いてみたい」と思える時間を大切にしています。お子さまはもちろん、大人になってから始める方もたくさん通っています。",
        "講師は全員、音楽大学を卒業した経験豊かなスタッフです。",
      ],
    },
    activities: {
      heading: "教室の特長",
      items: [
        { title: "振替レッスンOK", body: "お休みの日は、同じ月のうちに振り替えられます。忙しいご家庭でも安心です。" },
        { title: "楽器がなくても始められる", body: "最初は教室の楽器で。購入のタイミングもご相談に乗ります。" },
        { title: "年2回の発表の場", body: "発表会とミニコンサートで、練習の成果を家族に聴いてもらえます。" },
      ],
    },
    links: {
      heading: "まずはこちらから",
      items: [
        { page: "lessons", title: "レッスンと月謝", body: "コース・時間・体験レッスン" },
        { page: "concerts", title: "イベント", body: "発表会・ミニコンサート" },
        { page: "contact", title: "お問い合わせ", body: "入会・見学のご相談" },
      ],
    },
  },

  lessons: {
    intro: {
      image: "assets/img/piano-hands.jpg", width: 1536, height: 1024, alt: "ピアノを弾く手元",
      heading: "レッスンと月謝",
      body: "年齢と目的に合わせて、3つのコースからお選びいただけます。どのコースも、無理のないペースで進めます。",
    },
    coursesHeading: "コース",
    feesHeading: "月謝",
    feesNote: "月謝は税込みです。入会金5,500円（体験レッスン当日のご入会で無料）。",
    labels: { course: "コース", length: "時間・回数", price: "月謝" },
    courses: [
      { id: "rhythmic", name: "リトミック", target: "3〜5歳のお子さま", length: "40分 × 月3回", price: 7700, priceNote: "／月", body: "歌・リズム遊び・カスタネットなどで、音楽の基礎を体で感じます。" },
      { id: "piano", name: "ピアノ", target: "年長さん〜大人", length: "30分 × 月3回", price: 9900, priceNote: "／月", body: "好きな曲を弾けるように、楽譜の読み方から一緒に進めます。" },
      { id: "violin", name: "ヴァイオリン", target: "小学生〜大人", length: "30分 × 月3回", price: 11000, priceNote: "／月", body: "小さなサイズの楽器から始められます。合奏の時間もあります。" },
    ],
    schedule: {
      heading: "レッスンの時間",
      rows: [
        { day: "月〜金", time: "14:00〜19:00" },
        { day: "土", time: "10:00〜17:00" },
        { day: "日・祝", time: "お休み" },
      ],
      note: "大人の方は、平日の午前中もご相談いただけます。",
    },
    targets: {
      heading: "こんな方が通っています",
      items: ["音楽を習うのが初めてのお子さま", "家で練習する時間があまり取れない方", "子どもと一緒に習いたい保護者の方", "定年後に新しい趣味を始めたい方"],
    },
    trial: {
      heading: "体験レッスン",
      body: ["30分の体験レッスンは無料です。保護者の方の見学もできます。"],
      price: 0,
    },
    booking: {
      heading: "体験レッスンを申し込む",
      lead: "コースと、来られそうな日にち・時間帯を選んでください。",
      closedWeekdays: [0],
      daysAhead: 40,
      times: ["10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
      maxCandidates: 3,
      doneText: "お申し込みありがとうございます。教室からお電話かメールで日程をご連絡します。",
    },
  },

  shop: {
    intro: { heading: "教材", body: "教室で使っている練習帳や、おうちで一緒に弾ける音源をお分けしています。" },
    products: [
      { id: "note", type: "digital", name: "はじめてのピアノれんしゅう帳", category: "練習用楽譜", price: 1100, cover: { label: "はじめての れんしゅう帳", tone: "a" }, body: "ドレミから始める、イラストつきの練習帳。", detail: ["ドレミの読み方から、両手で簡単な曲を弾けるまでを、イラストつきでまとめました。", "PDF・全32ページ。印刷して使えます。"] },
      { id: "song", type: "digital", name: "季節のうた 伴奏アレンジ集", category: "オリジナルアレンジ譜", price: 1320, cover: { label: "季節のうた", tone: "b" }, body: "童謡を、やさしいピアノ伴奏にアレンジ。", detail: ["春夏秋冬の童謡12曲を、初級の方でも弾けるピアノ伴奏にしました。", "PDF・歌詞つき。"] },
      { id: "audio", type: "digital", name: "おうち練習用 伴奏音源", category: "練習用音源", price: 880, cover: { label: "おうち伴奏音源", tone: "c" }, body: "発表会の曲をゆっくりテンポで収録。", detail: ["発表会でよく弾かれる曲の伴奏を、ゆっくりのテンポで収録しました。", "MP3・全8曲。"] },
      { id: "rhythm", type: "physical", name: "リズムあそびカード", category: "音楽教材", price: 1650, cover: { label: "リズムあそびカード", tone: "d" }, body: "親子で楽しめる、リズム練習のカード。", detail: ["音符と休符のカードを並べて、手拍子でリズム遊びができる教材です。", "厚紙のカード48枚セット。配送、または教室でお渡しします。"] },
    ],
    order: {
      delivery: [
        { value: "ship", label: "おうちに届ける（配送）", note: "入金を確認してから、1週間以内に発送します。" },
        { value: "pickup", label: "教室で受け取る", note: "レッスンのときにお渡しします。送料はかかりません。" },
      ],
      payments: [
        { value: "bank", label: "銀行振込（前払い）", note: "ご注文のあと、振込先をメールでお知らせします。", steps: ["教室から、合計金額と振込先をメールでお知らせします。", "1週間以内にお振り込みください（振込手数料はご負担ください）。", "入金を確認したら、発送または教室でお渡しします。"] },
        { value: "cod", label: "代金引換", only: "ship", fee: 330, needsPhone: true, note: "お届けのときにお支払いください（手数料330円）。", steps: ["教室から、発送日をメールでお知らせします。", "お届けのときに、配達員にお支払いください。"] },
        { value: "cash", label: "現金（教室でお支払い）", only: "pickup", note: "受け取りのときにお支払いください。", steps: ["教室から、お渡しできる日をメールでお知らせします。", "レッスンのときに、商品をお受け取りのうえお支払いください。"] },
      ],
      shipping: { fee: 370, freeOver: 3000 },
      digitalNote: "ダウンロード商品は、入金を確認したあと、メールでお送りします。",
      notice: "オンライン決済はしていません。ご注文のあと、教室からメールでご連絡します。",
    },
    howTo: {
      heading: "ご注文の流れ",
      steps: ["商品をカートに入れて、注文を送信します", "合計金額と振込先を、メールでお知らせします", "お振り込みください（振込手数料はご負担ください）", "入金を確認したら、発送またはデータをお送りします"],
    },
  },

  concerts: {
    intro: { image: "assets/img/hall-piano-chairs.jpg", width: 1536, height: 1024, alt: "客席から見たステージのピアノ", heading: "イベント", body: "発表会や、親子で楽しめるミニコンサートを開いています。どなたでもご参加いただけます。" },
    doneText: "お申し込みありがとうございます。当日は受付でお名前をお伝えください。",
    items: [
      { id: "n1", title: "親子で楽しむ クリスマス・ミニコンサート", date: "today+12", time: "11:00〜12:00", venue: "教室のホール（架空）", image: "assets/img/recital-room-bright.jpg", width: 1536, height: 1024, alt: "明るいホールのピアノ", price: [{ label: "大人", amount: 1000 }, { label: "子ども", amount: 0 }], body: ["講師によるミニコンサートと、みんなで歌うコーナー。0歳から入場できます。"], program: ["ジングル・ベル（みんなで）", "くるみ割り人形より", "きよしこの夜"] },
      { id: "n2", title: "春の発表会", date: "today+70", time: "13:00開演", venue: "架空の市民会館 小ホール", image: "assets/img/hall-piano-chairs.jpg", width: 1536, height: 1024, alt: "ステージのピアノ", price: [{ label: "入場無料（要申込）", amount: 0 }], body: ["教室の生徒さんによる発表会です。"] },
      { id: "n3", title: "夏休み 楽器体験デー", date: "today-90", time: "10:00〜16:00", venue: "教室（架空）", image: "assets/img/piano-hands.jpg", width: 1536, height: 1024, alt: "ピアノを弾く手元", price: [{ label: "参加無料", amount: 0 }], body: ["たくさんのご参加ありがとうございました。"] },
    ],
  },

  contact: {
    intro: { image: "assets/img/desk-headphones-laptop.jpg", width: 1536, height: 1024, alt: "窓辺の机の上のノートとコーヒー", heading: "お問い合わせ", body: "体験レッスン・入会・イベントについて、お気軽にお問い合わせください。" },
    formHeading: "お問い合わせフォーム",
    types: ["レッスンについて", "演奏のご依頼", "イベントについて", "その他"],
    labels: { hours: "受付時間", area: "アクセス" },
    doneText: "お問い合わせありがとうございます。2日以内に、教室からご連絡します。",
  },
};
