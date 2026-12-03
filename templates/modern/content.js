/*
 * ホームページの内容（Modern）。文章・料金・写真・コンサートなどは、このファイルだけを書き換えれば更新できます。
 * - 文字は "" の中を書き換えます。" を使いたいときは \" と書きます
 * - 写真は assets/img/ に置き、ファイル名を書き換えます（width・height は写真の縦横のピクセル数）
 * - 日付は "2027-03-20" の形で書きます（体験版では "today+30" のように今日からの日数で書いています）
 * - 料金は数字だけを書きます（カンマや「円」は自動で付きます）
 * ※ 体験版の人物・公演・商品はすべて架空です。
 */
window.SITE_CONTENT = {
  lang: "ja",
  theme: { layout: "modern" },

  site: {
    name: "KAITO MINASE",
    nameSub: "PIANIST",
    footerNote: "Pianist / Composer. 演奏・録音・レッスンのご依頼はお問い合わせから。",
    contact: { hours: "メールで24時間受付（返信は3日以内）", area: "東京を拠点に、全国・オンライン" },
    sns: [],
  },

  nav: { home: "Home", lessons: "Lesson", shop: "Store", concerts: "Live", contact: "Contact" },

  pages: {
    home: { title: "Pianist Official Site", description: "ピアニスト水瀬海斗のオフィシャルサイト。公演情報、レッスン、音源・楽譜の販売。" },
    lessons: { title: "Lesson", description: "上級者・音大生向けのピアノ個人レッスンとマスタークラスのご案内。" },
    shop: { title: "Store", description: "オリジナル曲の楽譜、ライブ音源、練習用教材の販売。" },
    concerts: { title: "Live", description: "リサイタル・ライブの公演情報とチケットのお申し込み。" },
    contact: { title: "Contact", description: "演奏・録音・レッスンのご依頼、公演についてのお問い合わせ。" },
  },

  home: {
    hero: {
      image: "assets/img/concert-hall-stage.jpg", width: 1920, height: 640, alt: "照明の落ちたコンサートホールのステージ",
      eyebrow: "Pianist / Composer",
      title: "Sound in Motion",
      lead: "クラシックの技術と、現代の響き。ソロ・リサイタルから映像音楽の録音まで、ジャンルを越えて演奏しています。",
      primary: { label: "Next Live", page: "concerts" },
      secondary: { label: "Lesson", page: "lessons" },
    },
    about: {
      heading: "Profile",
      image: "assets/img/home-card-teachers.jpg", width: 890, height: 593, alt: "窓辺のピアノ",
      body: [
        "音楽大学を首席で卒業後、ヨーロッパで研鑽を積む。国内外のコンクールで入賞し、現在はソロ・室内楽・録音の分野で活動。",
        "自作曲を中心にしたリサイタルシリーズ「Motion」を毎年開催。ストリーミングで配信しているピアノ作品は、映像作品にも使われています。",
      ],
      signature: "水瀬 海斗",
    },
    activities: {
      heading: "Works",
      items: [
        { title: "Recital", body: "年2回のリサイタルシリーズと、各地での室内楽公演。" },
        { title: "Recording", body: "映像・広告・ゲームのためのピアノ録音と作曲。" },
        { title: "Masterclass", body: "上級者と音大生のための個人レッスン・公開講座。" },
      ],
    },
    links: {
      heading: "Explore",
      items: [
        { page: "concerts", title: "Live", body: "公演情報・チケット" },
        { page: "shop", title: "Store", body: "楽譜・音源" },
        { page: "contact", title: "Contact", body: "演奏・録音のご依頼" },
      ],
    },
  },

  lessons: {
    intro: {
      image: "assets/img/home-card-teachers.jpg", width: 890, height: 593, alt: "レッスン室のピアノ",
      heading: "Lesson",
      body: "音大生・上級者を対象にした個人レッスンです。表現の幅を広げたい方、本番に向けて仕上げたい方へ。",
    },
    coursesHeading: "Course",
    feesHeading: "Fee",
    feesNote: "料金は1回あたり・税込みです。スタジオ代を含みます。",
    labels: { course: "コース", length: "時間", price: "料金" },
    courses: [
      { id: "single", name: "Single", target: "単発で受けたい方", length: "60分", price: 11000, priceNote: "／回", body: "曲の解釈や本番前の仕上げなど、テーマを決めて1回から受講できます。" },
      { id: "regular", name: "Regular", target: "継続して学びたい方", length: "60分 × 月2回", price: 19800, priceNote: "／月", body: "レパートリーづくりと技術の見直しを、計画的に進めます。" },
      { id: "master", name: "Masterclass", target: "コンクール・受験を控えた方", length: "90分", price: 16500, priceNote: "／回", body: "通し演奏を中心に、本番を想定した具体的なアドバイスを行います。" },
    ],
    schedule: {
      heading: "Schedule",
      rows: [
        { day: "水・木・土", time: "13:00〜21:00" },
        { day: "その他の曜日", time: "公演により調整" },
      ],
      note: "公演・録音の予定により、日程を調整させていただく場合があります。",
    },
    targets: {
      heading: "For",
      items: ["音楽大学に在学中の方", "コンクール・オーディションを控えた方", "演奏活動をしている方", "表現をもう一段深めたい上級者の方"],
    },
    trial: {
      heading: "Trial",
      body: ["初回は30分のカウンセリングと試奏で、目標と課題を整理します。"],
      price: 5500,
    },
    booking: {
      heading: "Booking",
      lead: "コース・希望日・時間帯を選んでお申し込みください。",
      closedWeekdays: [0, 1, 2, 5],
      daysAhead: 60,
      slots: ["13:00〜15:00", "15:00〜17:00", "17:00〜19:00", "19:00〜21:00"],
      doneText: "お申し込みを受け付けました。3日以内に日程確定のご連絡をいたします。",
    },
  },

  shop: {
    intro: { heading: "Store", body: "オリジナル曲の楽譜とライブ音源。ダウンロード商品です。" },
    products: [
      { id: "motion", name: "Motion — Piano Works Vol.1（楽譜）", category: "Score", price: 2800, cover: { label: "MOTION Vol.1", tone: "a" }, body: "リサイタルで演奏している自作曲6曲の楽譜集。", detail: ["リサイタルシリーズ「Motion」で演奏している自作曲6曲を収録した楽譜集です。", "PDF・全48ページ。中級後半〜上級。"] },
      { id: "live", name: "Live at Hall 2026（音源）", category: "Audio", price: 2200, cover: { label: "LIVE 2026", tone: "d" }, body: "リサイタルのライブ録音。ハイレゾ対応。", detail: ["リサイタルのライブ録音を、ホールの響きごと収録しました。", "FLAC（96kHz/24bit）とMP3のセット・全9曲。"] },
      { id: "arr", name: "映画音楽ピアノアレンジ集", category: "Arrangement", price: 1980, cover: { label: "FILM ARRANGEMENTS", tone: "b" }, body: "ライブで好評のアレンジを譜面化。", detail: ["ライブのアンコールで演奏しているアレンジを、演奏しやすく整えて譜面にしました。", "PDF・全5曲。"] },
      { id: "etude", name: "毎日のための指のエチュード", category: "Method", price: 1500, cover: { label: "DAILY ETUDES", tone: "c" }, body: "1日15分の基礎練習メニュー。", detail: ["上級者が毎日の基礎練習に使える、15分で終わるエチュードのメニューです。", "PDF・全24ページ。"] },
    ],
  },

  concerts: {
    intro: { image: "assets/img/recording-studio-mic.jpg", width: 1920, height: 640, alt: "録音スタジオのマイク", heading: "Live", body: "公演情報。チケットはこのページからお申し込みいただけます。" },
    doneText: "お申し込みを受け付けました。チケットの詳細をメールでお送りします。",
    items: [
      { id: "m1", title: "MOTION vol.7 — Solo Piano Recital", date: "today+24", time: "19:00開演", venue: "架空のコンサートホール", image: "assets/img/concert-hall-stage.jpg", width: 1920, height: 640, alt: "ホールのステージ", price: [{ label: "S席", amount: 5500 }, { label: "A席", amount: 4000 }, { label: "U25", amount: 2000 }], body: ["自作の新曲初演を含む、ソロ・リサイタル。"], program: ["水瀬海斗：Motion No.7（初演）", "ラヴェル：夜のガスパール", "ショパン：バラード第4番"] },
      { id: "m2", title: "Piano × Strings Night", date: "today+58", time: "19:30開演", venue: "架空のライブハウス", image: "assets/img/recording-studio-mic.jpg", width: 1920, height: 640, alt: "ステージのマイク", price: [{ label: "前売", amount: 4500 }, { label: "当日", amount: 5000 }], body: ["弦楽四重奏との共演。映画音楽と自作曲のプログラム。"] },
      { id: "m3", title: "MOTION vol.6", date: "today-60", time: "19:00開演", venue: "架空のコンサートホール", image: "assets/img/violin-scroll-score.jpg", width: 960, height: 640, alt: "楽譜", price: [{ label: "S席", amount: 5500 }], body: ["満席のうちに終了しました。ありがとうございました。"] },
    ],
  },

  contact: {
    intro: { heading: "Contact", body: "演奏・録音・レッスンのご依頼、公演についてのお問い合わせはこちらから。" },
    formHeading: "Form",
    types: ["レッスンについて", "演奏・録音のご依頼", "公演について", "その他"],
    labels: { hours: "受付", area: "活動地域" },
    doneText: "お問い合わせありがとうございます。3日以内にお返事いたします。",
  },
};
