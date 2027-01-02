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
 * ※ これは見本です。人物・地名・内容はすべて架空です。
 */
export default {
  // ---------- サイト全体 ----------
  site: {
    name: "こもれび ピアノとヴァイオリン（見本）", // 店名・事業者名。ページの左上・タブの名前・検索結果に出ます
    nameSub: "ピアノ・ヴァイオリン", // 店名の下に小さく出す一言。不要なら ""
    description: "架空県こもれび市にある、3歳から大人まで通えるピアノとヴァイオリンの個人レッスンです。", // 事業の説明（検索エンジン向けの情報に使います）
    siteUrl: "", // 公開する URL。例: "https://example.jp/"。決まるまでは "" のまま（sitemap.xml は作られません）
    lang: "ja", // "ja"（日本語）か "en"（英語）
    businessType: "LocalBusiness", // 業種（検索エンジン向け）。迷ったら "LocalBusiness"。例: "HairSalon"・"CafeOrCoffeeShop"・"Store"
    ogImage: "", // SNS で共有したときの写真。"" ならホームの最初の写真を使います
    favicon: "", // ブラウザのタブに出る小さな画像（例: "images/favicon.png"）。不要なら ""
    footerNote: "はじめての楽器でも大丈夫。一人ひとりのペースに合わせたレッスンをしています。", // ページの最下部に出る一言
    notice: "", // ページのいちばん上の帯に出す 1 行（臨時休業のお知らせなど。60 文字まで）。不要なら ""
    noindex: false, // true にすると検索エンジンに載りません（準備中・見本のとき）。公開するときは false
  },

  // ---------- デザイン ----------
  design: {
    template: "natural", // "classic"（落ち着いた冊子風）・"modern"（白黒の大きな写真）・"natural"（やわらかい色と丸い形）
    palette: "default", // 配色。いまは "default" だけです
    accentColor: "", // ボタンとリンクの色を 1 色だけ差し替えるとき。例: "#2F5D50"（濃い色だけ使えます）。そのままなら ""
    hero: "", // ホームのいちばん上の型。"split"（左に文・右に写真）・"center"（中央寄せと丸い写真）・"cover"（全幅の写真）。"" ならデザインごとの決まった形
  },

  // ---------- お店の基本情報（ページの下部・アクセス・検索エンジン向けの情報に使います）----------
  business: {
    phone: "", // 載せてよい電話番号。例: "03-0000-0000"。載せないなら ""
    email: "", // 載せてよいメールアドレス。例: "info@example.jp"。載せないなら ""
    address: {
      postalCode: "", // 郵便番号。例: "000-0000"。載せないなら ""
      region: "架空県", // 都道府県
      city: "こもれび市", // 市区町村
      street: "", // 番地・建物名。地域名までにするときは ""
    },
    hours: [
      // 営業時間。曜日ごとに 1 行ずつ書きます
      { day: "火〜金", time: "14:00〜20:00" },
      { day: "土", time: "10:00〜17:00" },
    ],
    hoursNote: "日曜・月曜・祝日はお休みです。", // 営業時間の補足。不要なら ""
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
      title: "3歳から大人まで通える個人レッスン",
      description: "架空県こもれび市のピアノとヴァイオリンの個人レッスンです。3歳のお子さまから大人の方まで、体験レッスンを受け付けています。",
      sections: [
        {
          type: "hero",
          eyebrow: "3歳から大人まで",
          title: "音楽を、「楽しい」から。",
          lead: "はじめての楽器でも大丈夫。一人ひとりのペースに合わせて、続けやすいレッスンをしています。",
          image: "images/recital-room-bright.jpg",
          alt: "窓から光が入る明るい部屋とピアノ",
          button: { label: "体験レッスンを申し込む", page: "contact#contact-form" },
          button2: { label: "コースと料金を見る", page: "lessons" },
        },
        {
          type: "intro",
          heading: "レッスンについて",
          body: [
            "こもれびは、ピアノとヴァイオリンの講師がひとりで教えている、小さなレッスン室です。",
            "「練習しなさい」ではなく「弾いてみたい」と思える時間を大切にしています。大人になってから始める方も通っています。",
          ],
          image: "images/lounge-bookshelf.jpg",
          alt: "本棚と花のある、くつろげる待合スペース",
        },
        {
          type: "services",
          heading: "レッスンの特長",
          items: [
            { title: "振替レッスンができます", body: "お休みした回は、同じ月のうちに振り替えられます。" },
            { title: "楽器がなくても始められます", body: "最初はレッスン室の楽器を使います。購入の時期もご相談ください。" },
            { title: "年に1回の発表会", body: "練習の成果を、ご家族に聴いてもらえる場をつくっています。" },
          ],
        },
        {
          type: "cta",
          heading: "まずは体験レッスンから",
          body: "30分の体験レッスンで、レッスンの雰囲気と講師との相性を確かめてください。",
          button: { label: "体験レッスンを申し込む", page: "contact#contact-form" },
        },
      ],
    },
    {
      slug: "lessons",
      nav: "コースと料金",
      title: "コースと料金",
      description: "ピアノとヴァイオリンのコース、月謝、体験レッスン、入会までの流れをご案内します。",
      intro: {
        heading: "コースと料金",
        lead: "年齢と目的に合わせて選べます。どのコースも、無理のないペースで進めます。",
        image: "images/piano-hands.jpg",
        alt: "ピアノを弾く手元",
      },
      sections: [
        {
          type: "prices",
          heading: "月謝",
          labels: { name: "コース", price: "月謝（税込）" },
          items: [
            { name: "こどもピアノ", note: "3歳〜小学生・30分×月3回", price: 7000 },
            { name: "ピアノ", note: "中学生以上・45分×月3回", price: 9500 },
            { name: "ヴァイオリン", note: "小学生以上・45分×月3回", price: 10000 },
            { name: "体験レッスン", note: "30分・1回", price: 0 },
          ],
          note: "入会金は5,000円です。教材費は別にかかります。",
        },
        {
          type: "flow",
          heading: "入会までの流れ",
          steps: ["お問い合わせフォームから体験レッスンを申し込む", "日程のご連絡", "体験レッスン（30分）", "入会のお手続き"],
        },
        {
          type: "faq",
          heading: "よくある質問",
          items: [
            { q: "楽器を持っていなくても通えますか？", a: "はい。レッスンではレッスン室の楽器を使います。おうちでの練習用の楽器は、続けられそうだと分かってからで大丈夫です。" },
            { q: "大人からでも始められますか？", a: "はい。大人の生徒さんも通っています。弾きたい曲があれば、そこから始めることもできます。" },
          ],
        },
      ],
    },
    {
      slug: "news",
      nav: "お知らせ",
      title: "お知らせ",
      description: "発表会・休講・体験レッスンの空き状況など、こもれびからのお知らせです。",
      intro: { heading: "お知らせ", lead: "レッスンのお知らせを載せています。" },
      sections: [
        {
          type: "news",
          heading: "最近のお知らせ",
          items: [
            { date: "2027-01-10", title: "春の体験レッスンの受付を始めました", body: "3月末までの火曜〜土曜で受け付けています。" },
            { date: "2026-12-20", title: "年末年始のお休み", body: "12月28日から1月4日までお休みします。" },
          ],
        },
        {
          type: "gallery",
          heading: "レッスン室の様子",
          items: [
            { image: "images/hall-piano-chairs.jpg", alt: "客席から見た発表会の会場とピアノ", caption: "発表会の会場" },
            { image: "images/lounge-bookshelf.jpg", alt: "本棚のある待合スペース", caption: "待合スペース" },
            { image: "images/desk-headphones-laptop.jpg", alt: "窓辺の机とヘッドホン", caption: "自習用の机" },
          ],
        },
      ],
    },
    {
      slug: "access",
      nav: "アクセス",
      title: "アクセス・営業時間",
      description: "レッスン室の場所と営業時間のご案内です。駐輪場があります。",
      intro: { heading: "アクセス・営業時間" },
      sections: [
        {
          type: "access",
          heading: "レッスン室の場所",
          body: "こもれび駅から歩いて5分です。駐輪場があります。お車の方は近くの駐車場をご利用ください。",
          mapUrl: "", // 地図のリンク。Google マップで「共有」→「リンクをコピー」した URL を貼ります
        },
        { type: "hours", heading: "営業時間" },
      ],
    },
    {
      slug: "contact",
      nav: "お問い合わせ",
      title: "お問い合わせ",
      description: "体験レッスン・入会・発表会についてのお問い合わせはこちらから。2日以内にお返事します。",
      intro: { heading: "お問い合わせ", lead: "体験レッスンのお申し込みも、こちらのフォームからどうぞ。" },
      sections: [
        {
          type: "contact-form",
          heading: "お問い合わせフォーム",
          lead: "2日以内にお返事します。",
          types: ["体験レッスンの申し込み", "入会について", "その他"],
          doneText: "お問い合わせありがとうございます。2日以内にお返事します。",
        },
      ],
    },
  ],
};
