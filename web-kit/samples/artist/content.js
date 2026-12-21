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
 * ※ これは見本です。人物・公演・会場・音源・リンク先はすべて架空です。
 */
export default {
  // ---------- サイト全体 ----------
  site: {
    name: "灯ノ宮 澄（見本）", // 名前・屋号。ページの左上・タブの名前・検索結果に出ます
    nameSub: "PIANIST", // 名前の下に小さく出す一言。不要なら ""
    description: "ピアニスト・灯ノ宮 澄（ひのみや すみ）の公式サイトです。公演の予定、プロフィール、音源と動画、演奏のご依頼についてご案内します。", // 説明（検索エンジン向けの情報に使います）
    siteUrl: "", // 公開する URL。例: "https://example.jp/"。決まるまでは "" のまま（sitemap.xml は作られません）
    lang: "ja", // "ja"（日本語）か "en"（英語）
    businessType: "PerformingGroup", // 業種（検索エンジン向け）。迷ったら "LocalBusiness"
    ogImage: "", // SNS で共有したときの写真。"" ならホームの最初の写真を使います
    favicon: "images/favicon.svg", // ブラウザのタブに出る小さな画像。不要なら ""
    footerNote: "ピアニスト。独奏と室内楽を中心に演奏しています。", // ページの最下部に出る一言
    notice: "見本です。人物・公演・会場・音源はすべて架空です。", // ページのいちばん上の帯に出す 1 行。不要なら ""
    noindex: true, // true にすると検索エンジンに載りません（準備中・見本のとき）。公開するときは false
  },

  // ---------- デザイン ----------
  design: {
    template: "modern", // "classic"（落ち着いた冊子風）・"modern"（白黒の大きな写真）・"natural"（やわらかい色と丸い形）
    palette: "default", // 配色。いまは "default" だけです
    accentColor: "", // ボタンとリンクの色を 1 色だけ差し替えるとき。例: "#2F5D50"（濃い色だけ使えます）。そのままなら ""
    hero: "", // ホームのいちばん上の型。"split"（左に文・右に写真）・"center"（中央寄せと丸い写真）・"cover"（全幅の写真）。"" ならデザインごとの決まった形（modern は全幅の白黒写真に大きな名前）
  },

  // ---------- 基本情報（ページの下部・検索エンジン向けの情報に使います）----------
  business: {
    phone: "", // 載せてよい電話番号。載せないなら ""
    email: "contact@example.com", // 載せてよいメールアドレス。載せないなら ""
    address: {
      postalCode: "", // 郵便番号。載せないなら ""
      region: "架空県", // 都道府県（活動の拠点）
      city: "", // 市区町村。載せないなら ""
      street: "", // 番地・建物名。載せないなら ""
    },
    hours: [], // 営業時間。使わないなら [] のまま
    hoursNote: "", // 営業時間の補足。不要なら ""
  },

  // ---------- SNS（ページの下部にリンクが出ます。不要なら [] のまま）----------
  // 例: sns: [ { label: "Instagram", url: "https://www.instagram.com/アカウント名/" } ],
  sns: [
    { label: "YouTube（見本のリンク）", url: "https://example.com/youtube" },
    { label: "Instagram（見本のリンク）", url: "https://example.com/instagram" },
  ],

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
      title: "ピアニスト",
      description: "ピアニスト・灯ノ宮 澄の公式サイトです。これからの公演、プロフィール、音源と動画、演奏のご依頼についてご案内します。",
      sections: [
        {
          type: "hero",
          eyebrow: "ピアニスト　灯ノ宮 澄（ひのみや すみ）",
          title: "SUMI HINOMIYA",
          lead: "独奏と室内楽を中心に演奏しています。次の公演は、2027年2月6日のリサイタルです。",
          image: "images/hall-piano-chairs.jpg",
          alt: "客席から見た、ホールの舞台とグランドピアノ",
          button: { label: "公演の予定を見る", page: "concerts" },
          button2: { label: "演奏を依頼する", page: "contact" },
        },
        {
          type: "events",
          heading: "次の公演",
          past: "hide", // 過ぎた予定の扱い。"show"（「これまで」として残す）か "hide"（出さない）
          items: [
            {
              date: "2027-02-06",
              time: "14:00 開演（13:30 開場）",
              title: "灯ノ宮 澄 ピアノ・リサイタル「夜と朝のあいだ」",
              place: "みなとの森ホール 小ホール（架空）",
              price: "一般 3,000円／学生 1,500円（全席自由）",
              body: "夜想曲と前奏曲を軸に、夜から朝へ向かう1時間半のプログラムです。",
              button: { label: "チケットを申し込む", page: "contact#booking-form" },
            },
            {
              date: "2027-03-14",
              time: "15:00 開演",
              title: "室内楽の午後　ピアノ三重奏",
              place: "サロン・ルミエール（架空）",
              price: "2,500円（40席）",
            },
          ],
        },
        {
          type: "intro",
          heading: "プロフィール",
          body: [
            "架空県生まれ。5歳でピアノを始め、架空音楽大学と同大学院でピアノを学びました。",
            "いまは独奏のほか、弦楽器や歌との共演、小さな会場でのサロンコンサートに力を入れています。弾く前に曲について短く話す、近い距離の演奏会を続けています。",
          ],
          image: "images/piano-hands.jpg",
          alt: "ピアノの鍵盤を弾く手元",
        },
        {
          type: "works",
          heading: "音源・動画",
          items: [
            { kind: "video", title: "夜想曲 第2番（リサイタルより）", meta: "2026年10月・5分", url: "https://example.com/video/nocturne", linkLabel: "動画を見る" },
            { kind: "audio", title: "前奏曲集より 3曲", meta: "2026年録音・9分", url: "https://example.com/audio/preludes", linkLabel: "音源を聴く" },
          ],
        },
        {
          type: "cta",
          heading: "演奏のご依頼",
          body: "演奏会への出演、伴奏、式典やイベントでの演奏を承っています。日程が決まっていなくても、ご相談いただけます。",
          button: { label: "依頼の内容を送る", page: "contact#booking-form" },
        },
      ],
    },
    {
      slug: "concerts",
      nav: "公演",
      title: "公演の予定",
      description: "ピアニスト・灯ノ宮 澄のこれからの公演と、これまでの公演の一覧です。日時・会場・料金・プログラムを載せています。",
      intro: {
        heading: "CONCERTS",
        lead: "これからの公演と、これまでの公演です。チケットは、演奏依頼と同じフォームからお申し込みいただけます。",
      },
      sections: [
        {
          type: "events",
          heading: "これからの公演",
          pastHeading: "これまでの公演",
          items: [
            {
              date: "2027-02-06",
              time: "14:00 開演（13:30 開場）",
              title: "灯ノ宮 澄 ピアノ・リサイタル「夜と朝のあいだ」",
              place: "みなとの森ホール 小ホール（架空）",
              price: "一般 3,000円／学生 1,500円（全席自由）",
              body: "夜想曲と前奏曲を軸に、夜から朝へ向かう1時間半のプログラムです。途中に15分の休憩があります。",
              program: ["ショパン：夜想曲 第2番 変ホ長調 作品9-2", "ドビュッシー：前奏曲集 第1巻より「亜麻色の髪の乙女」「沈める寺」", "シューマン：子供の情景 作品15", "ラヴェル：水の戯れ"],
              button: { label: "チケットを申し込む", page: "contact#booking-form" },
            },
            {
              date: "2027-03-14",
              time: "15:00 開演",
              title: "室内楽の午後　ピアノ三重奏",
              place: "サロン・ルミエール（架空）",
              price: "2,500円（40席）",
              body: "ヴァイオリン、チェロとの三重奏です。演奏の前に、曲について短くお話しします。",
              program: ["ハイドン：ピアノ三重奏曲 ト長調 Hob.XV:25", "メンデルスゾーン：ピアノ三重奏曲 第1番 ニ短調 作品49"],
              button: { label: "チケットを申し込む", page: "contact#booking-form" },
            },
            {
              date: "2027-04-24",
              time: "19:00 開演",
              title: "夜のサロンコンサート",
              place: "珈琲と本の店 つきよみ（架空）",
              price: "2,000円（飲みもの付き・20席）",
              body: "アップライトピアノで弾く、1時間の小さな演奏会です。",
            },
            {
              date: "2026-10-10",
              time: "14:00 開演",
              title: "灯ノ宮 澄 ピアノ・リサイタル",
              place: "みなとの森ホール 小ホール（架空）",
              program: ["バッハ：フランス組曲 第5番 ト長調 BWV816", "ショパン：夜想曲 第2番 変ホ長調 作品9-2", "ブラームス：6つの小品 作品118"],
            },
            {
              date: "2026-07-19",
              time: "15:00 開演",
              title: "夏の室内楽　歌とピアノ",
              place: "サロン・ルミエール（架空）",
            },
          ],
          note: "曲目は変わることがあります。",
        },
      ],
    },
    {
      slug: "profile",
      nav: "プロフィール",
      title: "プロフィール",
      description: "ピアニスト・灯ノ宮 澄のプロフィールです。これまでの歩みと、演奏で大切にしていること、写真を載せています。",
      intro: {
        heading: "PROFILE",
        lead: "灯ノ宮 澄（ひのみや すみ）　ピアニスト",
        image: "images/studio-desk-piano.jpg",
        alt: "机とグランドピアノのある練習室",
      },
      sections: [
        {
          type: "text",
          heading: "演奏について",
          body: [
            "架空県生まれ。5歳でピアノを始め、架空音楽大学と同大学院でピアノを学びました。在学中から、歌や弦楽器の伴奏を数多く受け持ってきました。",
            "独奏では、ショパンやドビュッシーの小品を中心に、短い曲を物語のようにつないだプログラムを組んでいます。室内楽では、相手の息づかいが聞こえる距離で弾くことを大切にしています。",
            "演奏会のほかに、学校や施設での訪問コンサート、合唱団の伴奏も続けています。",
          ],
        },
        {
          type: "history",
          heading: "これまでの歩み",
          items: [
            { year: "2019", text: "架空音楽大学 音楽学部 ピアノ専攻に入学" },
            { year: "2023", text: "同大学を卒業。同大学院に進む" },
            { year: "2025", text: "大学院を修了。はじめてのソロ・リサイタルを開く" },
            { year: "2026", text: "ピアノ三重奏の活動を始める。サロンコンサートの定期開催を始める" },
          ],
          note: "この経歴は見本のための架空のものです。",
        },
        {
          type: "gallery",
          heading: "写真",
          items: [
            { image: "images/hall-piano-chairs.jpg", alt: "客席から見たホールの舞台とグランドピアノ", caption: "リサイタルの会場" },
            { image: "images/dark-lounge-piano.jpg", alt: "照明を落としたサロンとグランドピアノ", caption: "サロンコンサート" },
            { image: "images/daw-studio-desk.jpg", alt: "録音用の机とスピーカー", caption: "録音の日" },
          ],
        },
      ],
    },
    {
      slug: "listen",
      nav: "音源・動画",
      title: "音源・動画",
      description: "ピアニスト・灯ノ宮 澄の演奏の音源と動画の一覧です。リサイタルの録画や、スタジオで録音した小品を、外部のサイトで視聴できます。",
      intro: {
        heading: "LISTEN",
        lead: "演奏の音源と動画です。ボタンを押すと、外部のサイトが開きます。",
      },
      sections: [
        {
          type: "works",
          heading: "動画",
          items: [
            { kind: "video", title: "ショパン：夜想曲 第2番 変ホ長調 作品9-2", meta: "2026年10月 リサイタル・5分", body: "リサイタルのアンコール前に弾いた1曲です。", url: "https://example.com/video/nocturne", linkLabel: "動画を見る" },
            { kind: "video", title: "ブラームス：間奏曲 イ長調 作品118-2", meta: "2026年10月 リサイタル・6分", url: "https://example.com/video/intermezzo", linkLabel: "動画を見る" },
            { kind: "video", title: "メンデルスゾーン：ピアノ三重奏曲 第1番より 第2楽章", meta: "2026年 練習の記録・7分", body: "三重奏のリハーサルを、固定のカメラで撮ったものです。", url: "https://example.com/video/trio", linkLabel: "動画を見る" },
          ],
        },
        {
          type: "works",
          heading: "音源",
          items: [
            { kind: "audio", title: "ドビュッシー：前奏曲集 第1巻より 3曲", meta: "2026年 スタジオ録音・9分", body: "「亜麻色の髪の乙女」「沈める寺」「ミンストレル」。", url: "https://example.com/audio/preludes", linkLabel: "音源を聴く" },
            { kind: "audio", title: "シューマン：子供の情景より「トロイメライ」", meta: "2025年 スタジオ録音・3分", url: "https://example.com/audio/traumerei", linkLabel: "音源を聴く" },
            { kind: "text", title: "プログラムノート：夜と朝のあいだ", meta: "2027年2月のリサイタルに寄せて", body: "曲を選んだ理由と、並べ方について書きました。", url: "https://example.com/notes/night-and-morning", linkLabel: "記事を読む" },
          ],
          note: "この見本では、リンク先はすべて仮のものです。",
        },
      ],
    },
    {
      slug: "contact",
      nav: "演奏依頼",
      title: "演奏のご依頼・チケット",
      description: "ピアニスト・灯ノ宮 澄への演奏のご依頼と、公演のチケットのお申し込みはこちらから。ご希望の日を3つまで選べます。",
      intro: {
        heading: "CONTACT",
        lead: "演奏のご依頼と、公演のチケットのお申し込みを受け付けています。",
      },
      sections: [
        {
          type: "services",
          heading: "お受けしている内容",
          items: [
            { title: "演奏会への出演", body: "独奏、室内楽、協奏曲のソリスト。プログラムのご相談から承ります。" },
            { title: "伴奏", body: "歌、弦楽器、管楽器、合唱の伴奏。発表会や試験、録音にも対応します。" },
            { title: "式典・イベントでの演奏", body: "結婚式、記念式典、店舗や施設での演奏。会場のピアノの有無をお知らせください。" },
            { title: "訪問コンサート", body: "学校、保育園、福祉施設など。対象の年齢に合わせて曲を選びます。" },
          ],
        },
        {
          type: "booking-form",
          heading: "ご依頼・お申し込みフォーム",
          lead: "5日以内にメールでお返事します。出演料は、内容と場所をうかがってからお見積もりします。",
          typeLabel: "ご用件",
          types: ["演奏会への出演の依頼", "伴奏の依頼", "式典・イベントでの演奏の依頼", "訪問コンサートの依頼", "チケットの申し込み", "その他"],
          timeSlots: ["午前", "午後", "夜", "時間は未定"],
          dateNote: "本番や打ち合わせのご希望の日を、3つまで選べます。日程が決まっていないときは、いちばん近い候補だけでかまいません。チケットのお申し込みは、公演の日を選んでください。",
          phone: "none", // 電話番号の欄。"none"（聞かない）・"optional"（任意）・"required"（必須）
          messageLabel: "会場・曲目・ご予算・チケットの枚数など",
          doneText: "ご連絡ありがとうございます。5日以内にメールでお返事します。",
        },
        {
          type: "faq",
          heading: "ご依頼の前に",
          items: [
            { q: "ピアノのない会場でも演奏できますか？", a: "電子ピアノを持ち込んで演奏できます。搬入の経路と電源の位置をお知らせください。" },
            { q: "曲の指定はできますか？", a: "できます。楽譜のご用意が必要な曲は、本番の1か月前までにお知らせください。" },
            { q: "遠方でも来てもらえますか？", a: "うかがいます。交通費と、必要なときは宿泊費を別にお願いしています。" },
          ],
        },
      ],
    },
  ],
};
