/*
 * ホームページの内容（Classic）。文章・料金・写真・コンサートなどは、このファイルだけを書き換えれば更新できます。
 * - 文字は "" の中を書き換えます。" を使いたいときは \" と書きます
 * - 写真は assets/img/ に置き、ファイル名を書き換えます（width・height は写真の縦横のピクセル数）
 * - 日付は "2027-03-20" の形で書きます（体験版では "today+30" のように今日からの日数で書いています）
 * - 料金は数字だけを書きます（カンマや「円」は自動で付きます）
 * ※ 体験版の人物・教室・公演・商品はすべて架空です。
 */
window.SITE_CONTENT = {
  lang: "ja",
  theme: { layout: "classic" },

  /*
   * フォームの送信先（正式版で設定する）。SONARIA には送られません。
   *   method: "none"   … 送信しない（設定するまでは送信ボタンが押せません）
   *   method: "mailto" … お客さまのメールアプリが開き、入力内容が本文に入ります。to に受け取るメールアドレスを書きます
   *   method: "post"   … ご自身で契約したフォームサービスに送ります。endpoint にサービスの受付 URL を書きます
   * 詳しくは DEPLOY.md をご覧ください。
   */
  forms: { method: "none", to: "", endpoint: "" },

  site: {
    name: "秋山 怜 ヴァイオリン教室",
    nameSub: "REI AKIYAMA VIOLIN STUDIO",
    footerNote: "初めての方から音楽大学を目指す方まで、一人ひとりの音を大切にするレッスンを行っています。",
    contact: { hours: "火〜土 10:00〜20:00（日・月は休み）", area: "東京都内の教室（最寄り駅から徒歩5分）／オンライン" },
    sns: [],
  },

  nav: { home: "ホーム", lessons: "レッスン", shop: "ショップ", concerts: "コンサート", contact: "お問い合わせ" },

  pages: {
    home: { title: "ヴァイオリンのレッスンと演奏活動", description: "ヴァイオリニスト秋山怜の教室と演奏活動のご案内。初心者から音大受験まで、個人レッスンを行っています。" },
    lessons: { title: "レッスン", description: "コース・料金・レッスン時間・体験レッスンのご案内。オンラインで希望日を選んでお申し込みいただけます。" },
    shop: { title: "ショップ", description: "練習用の楽譜、オリジナルアレンジ譜、練習用の伴奏音源などを販売しています。" },
    concerts: { title: "コンサート情報", description: "リサイタル・室内楽などの公演情報とチケットのお申し込み。" },
    contact: { title: "お問い合わせ", description: "レッスン・演奏のご依頼・コンサートについてのお問い合わせはこちらから。" },
  },

  home: {
    hero: {
      image: "assets/img/violin-scroll-score.jpg", width: 960, height: 640, alt: "楽譜の上に置かれたヴァイオリンの渦巻き",
      eyebrow: "Violinist / Teacher",
      title: "音を、ていねいに育てる。",
      lead: "基礎の弓づかいから、音楽大学の受験まで。一人ひとりの手と耳に合わせて、長く続けられる演奏の土台をつくります。",
      primary: { label: "レッスンを見る", page: "lessons" },
      secondary: { label: "体験レッスンのご相談", page: "contact" },
    },
    about: {
      heading: "ごあいさつ",
      image: "assets/img/violin-and-bow-on-score.jpg", width: 750, height: 1107, alt: "楽譜の上のヴァイオリンと弓",
      body: [
        "4歳でヴァイオリンを始め、音楽大学を卒業後、オーケストラと室内楽を中心に演奏活動を続けてきました。",
        "レッスンで大切にしているのは、無理のない構えと、自分の音をよく聴く習慣です。上達の早さよりも、10年後も楽しく弾けていることを目標に、その方のペースに合わせて進めます。",
        "大人になってから始めた方、ブランクのある方も大歓迎です。",
      ],
      signature: "秋山 怜",
    },
    activities: {
      heading: "活動内容",
      items: [
        { title: "個人レッスン", body: "初心者・大人の方・音大受験。教室とオンラインで、月2回から受講できます。" },
        { title: "演奏活動", body: "リサイタル、室内楽、結婚式やパーティーでの演奏のご依頼もお受けしています。" },
        { title: "教材づくり", body: "レッスンで使っている練習用の楽譜や伴奏音源を、ショップでお分けしています。" },
      ],
    },
    links: {
      heading: "ご案内",
      items: [
        { page: "lessons", title: "レッスンのご案内", body: "コース・料金・体験レッスン" },
        { page: "concerts", title: "コンサート情報", body: "次回の公演とチケット" },
        { page: "contact", title: "お問い合わせ", body: "ご質問・演奏のご依頼" },
      ],
    },
  },

  lessons: {
    intro: {
      image: "assets/img/lesson-desk-music-stand.jpg", width: 1920, height: 640, alt: "レッスン室の譜面台",
      heading: "レッスンのご案内",
      body: "すべて個人レッスンです。目的と経験に合わせてコースをお選びください。迷われたら、まずは体験レッスンでご相談ください。",
    },
    coursesHeading: "コース",
    feesHeading: "料金表",
    feesNote: "料金は月額・税込みです。入会金はいただいていません。教材費は別途かかる場合があります。",
    labels: { course: "コース", length: "時間・回数", price: "料金" },
    courses: [
      { id: "basic", name: "はじめてコース", target: "初めての方・大人の方", length: "45分 × 月2回", price: 12000, priceNote: "／月", body: "楽器の持ち方と弓の動かし方から、ゆっくり始めます。楽器のレンタルのご相談もできます。" },
      { id: "standard", name: "スタンダードコース", target: "経験者・ブランクのある方", length: "60分 × 月3回", price: 21000, priceNote: "／月", body: "音階・エチュード・曲を組み合わせ、音色と音程を安定させます。発表会への参加もおすすめです。" },
      { id: "exam", name: "音大受験コース", target: "音楽大学・高校を目指す方", length: "90分 × 月4回", price: 42000, priceNote: "／月", body: "課題曲の仕上げ、楽典・聴音のアドバイス、本番を想定した通し練習まで行います。" },
    ],
    schedule: {
      heading: "レッスン時間",
      rows: [
        { day: "火〜金", time: "14:00〜20:00" },
        { day: "土", time: "10:00〜18:00" },
        { day: "日・月", time: "休み" },
      ],
      note: "オンラインレッスンは、上記の時間内で調整します。",
    },
    targets: {
      heading: "こんな方におすすめです",
      items: ["大人になってからヴァイオリンを始めたい方", "子どもの頃に習っていて、もう一度弾きたい方", "オーケストラやアンサンブルに参加している方", "音楽大学・音楽高校を目指している方"],
    },
    trial: {
      heading: "体験レッスン",
      body: ["30分の体験レッスンで、教室の雰囲気と進め方をお確かめいただけます。楽器をお持ちでない方は、教室の楽器をお使いいただけます。"],
      price: 2000,
    },
    booking: {
      heading: "体験レッスンのお申し込み",
      lead: "ご希望のコース・日にち・時間帯を選んでください。折り返し、日程確定のご連絡をいたします。",
      closedWeekdays: [0, 1],
      daysAhead: 45,
      times: ["10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"],
      maxCandidates: 3,
      doneText: "お申し込みありがとうございます。2日以内に、日程確定のご連絡をいたします。",
    },
  },

  shop: {
    intro: { heading: "ショップ", body: "レッスンで実際に使っている楽譜・音源・教本をお分けしています。ダウンロード商品は、入金を確認したあとメールでお送りします。" },
    products: [
      { id: "scale", type: "digital", name: "毎日の音階練習帳", category: "練習用楽譜", price: 1800, cover: { label: "毎日の音階練習帳", tone: "a" }, body: "1日10分で続けられる、調ごとの音階と分散和音。", detail: ["1日10分で続けられるよう、調ごとに1ページにまとめた音階と分散和音の練習帳です。", "PDF・全36ページ。運指とボウイングの書き込みつき。"] },
      { id: "arr", type: "digital", name: "愛の挨拶（ヴァイオリンとピアノ）", category: "オリジナルアレンジ譜", price: 1200, cover: { label: "愛の挨拶", tone: "b" }, body: "発表会や結婚式で弾きやすい、中級向けのアレンジ。", detail: ["原曲の雰囲気を残しつつ、中級の方が無理なく弾ける音域に整えたアレンジです。", "PDF・ヴァイオリン譜とピアノ譜のセット。"] },
      { id: "audio", type: "digital", name: "練習用ピアノ伴奏音源（10曲）", category: "練習用音源", price: 2400, cover: { label: "ピアノ伴奏音源 10曲", tone: "c" }, body: "テンポ違いの3種類を収録。おうちで合わせる練習に。", detail: ["よく弾かれる小品10曲のピアノ伴奏を、ゆっくり・ふつう・本番のテンポで収録しました。", "MP3・合計30トラック。"] },
      { id: "book", type: "physical", name: "はじめてのボウイング教本（製本版）", category: "音楽教材", price: 2800, cover: { label: "はじめてのボウイング教本", tone: "d" }, body: "弓の基本動作を、写真と図でていねいに解説。", detail: ["弓の持ち方、全弓・半弓、移弦など、最初の1年で身につけたい動きを順番に解説した教本です。", "A5判・全64ページの製本版です。配送、または教室でお渡しします。"] },
    ],
    order: {
      delivery: [
        { value: "ship", label: "配送（ゆうパック）", note: "入金を確認してから、3営業日以内に発送します。" },
        { value: "pickup", label: "教室で受け取る", note: "次のレッスンの日にお渡しします。" },
      ],
      payments: [
        { value: "bank", label: "銀行振込（前払い）", note: "ご注文のあと、振込先をメールでお知らせします。", steps: ["2日以内に、合計金額と振込先をメールでお知らせします。", "メールが届いてから7日以内にお振り込みください（振込手数料はご負担ください）。", "入金を確認したら、商品を発送します。"] },
        { value: "cash", label: "現金（教室でお支払い）", only: "pickup", note: "受け取りのときにお支払いください。", steps: ["ご注文の内容を確認し、受け取り日をメールでお知らせします。", "レッスンの日に、商品をお受け取りのうえ現金でお支払いください。"] },
      ],
      shipping: { fee: 520, freeOver: 5000 },
      digitalNote: "ダウンロード商品（PDF・音源）は、入金を確認したあと、ダウンロード用のリンクをメールでお送りします。",
      notice: "このショップでは、オンライン決済は行っていません。ご注文のあと、メールでお支払い方法をご案内します。",
    },
    howTo: {
      heading: "ご注文の流れ",
      steps: ["商品をカートに入れて、注文を送信します", "合計金額と振込先を、メールでお知らせします", "お振り込みください（振込手数料はご負担ください）", "入金を確認したら、発送またはデータをお送りします"],
    },
  },

  concerts: {
    intro: { image: "assets/img/concert-hall-stage.jpg", width: 1920, height: 640, alt: "コンサートホールのステージ", heading: "コンサート情報", body: "リサイタルや室内楽の公演予定です。チケットはこのページからお申し込みいただけます。" },
    doneText: "お申し込みありがとうございます。チケットのお受け取り方法をメールでお知らせします。",
    items: [
      { id: "c1", title: "秋山怜 ヴァイオリン・リサイタル 〜冬の夜に〜", date: "today+18", time: "19:00開演", venue: "架空の音楽ホール 小ホール", image: "assets/img/concert-hall-stage.jpg", width: 1920, height: 640, alt: "ホールのステージ", price: [{ label: "一般", amount: 4000 }, { label: "学生", amount: 2000 }], body: ["ピアノとのデュオで、冬に聴きたいロマン派の名曲をお届けします。"], program: ["クライスラー：愛の悲しみ", "フランク：ヴァイオリン・ソナタ イ長調", "エルガー：愛の挨拶"] },
      { id: "c2", title: "室内楽の午後 〜弦楽四重奏の楽しみ〜", date: "today+46", time: "14:00開演", venue: "架空のサロン「音の間」", image: "assets/img/violin-scroll-score.jpg", width: 960, height: 640, alt: "楽譜とヴァイオリン", price: [{ label: "一般", amount: 3500 }], body: ["40席の小さなサロンで、弦楽四重奏の名曲を間近でお楽しみください。"], program: ["ハイドン：弦楽四重奏曲「ひばり」", "ドヴォルザーク：弦楽四重奏曲「アメリカ」"] },
      { id: "c3", title: "生徒発表会", date: "today+80", time: "13:30開演", venue: "架空の区民ホール", image: "assets/img/lesson-desk-music-stand.jpg", width: 1920, height: 640, alt: "譜面台", price: [{ label: "入場無料（要申込）", amount: 0 }], body: ["教室の生徒さんによる発表会です。どなたでもお聴きいただけます。"] },
      { id: "c4", title: "秋のリサイタル 〜バッハと現代〜", date: "today-40", time: "19:00開演", venue: "架空の音楽ホール 小ホール", image: "assets/img/recording-studio-mic.jpg", width: 1920, height: 640, alt: "マイクと楽器", price: [{ label: "一般", amount: 4000 }], body: ["無伴奏の作品を中心にしたプログラムでした。ご来場ありがとうございました。"], program: ["バッハ：無伴奏パルティータ第2番", "イザイ：無伴奏ソナタ第2番"] },
    ],
  },

  contact: {
    intro: { image: "assets/img/home-card-scores.jpg", width: 800, height: 534, alt: "机の上の楽譜", heading: "お問い合わせ", body: "レッスン・演奏のご依頼・コンサートについて、お気軽にお問い合わせください。2日以内にお返事いたします。" },
    formHeading: "お問い合わせフォーム",
    types: ["レッスンについて", "演奏のご依頼", "コンサートについて", "その他"],
    labels: { hours: "受付時間", area: "教室" },
    doneText: "お問い合わせありがとうございます。2日以内にお返事いたします。",
  },
};
