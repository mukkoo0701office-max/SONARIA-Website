// Web・AI 顧問の販売ページ（LP）と、広告の案内ページの文言（日本語・英語。2026-12-13 claude-hub Issue #177）
// - 中身は 2026-12-13 に運営者と決めたもの（claude-hub #50・#177）。申込・支払いの仕組みは #175（docs/payments/ADVISORY_DESIGN.md）
// - 料金の数字はここに書かない。申込ページと同じく、データベースの advisory_offer() をページを開いてから読む（components/advisory/AdvisoryOffer.tsx）
// - 回数・時間（月4回・45分・60分・4時間など）は利用規約（data/advisoryTerms.ts）と同じにする。tests/webAdvisory.test.mjs で突き合わせる
// - 申込フォームは日本語だけ（0013 #6）。英語のページからは日本語の申込ページへ案内する
// - 代表の名前は /business/web/ 以下でだけ出してよい（0013）。このページでは出さない
// - 実績・お客様の声は、承諾を得た実例ができるまで出さない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

/** Web・AI 顧問の販売ページ・広告の案内ページ（日本語・英語） */
export const advisoryLpPath = "/business/web/advisory/";
export const adsLpPath = "/business/web/ads/";

type Item = { title: string; body: string };
type Faq = { q: string; a: string };

export type AdvisoryLpCopy = {
  meta: { title: string; description: string };
  /** titleParts: 見出しの区切り。英語は区切りのあいだに空白を入れて表示する（span の端の空白は消えるため、文字列に空白を含めない） */
  hero: { eyebrow: string; titleParts: readonly string[]; lead: string; forWhom: string; badges: readonly string[]; toPricing: string };
  benefits: { heading: string; items: readonly Item[] };
  start: { heading: string; lead: string; items: readonly Item[] };
  monthly: { heading: string; lead: string; items: readonly Item[]; build: Item & { examples: readonly string[]; over: string } };
  excludes: { heading: string; items: readonly string[]; costsHeading: string; costs: readonly string[] };
  pricing: {
    heading: string;
    lead: string;
    notes: readonly string[];
    minTerm: (months: number) => string;
    refund: string;
  };
  flow: { heading: string; lead: string; steps: readonly Item[] };
  faq: { heading: string; items: readonly Faq[]; contact: string };
  links: { terms: string; commerce: string; ads: string; entry: string };
};

/** 料金の表（components/advisory/AdvisoryOffer.tsx が使う。数字はデータベースから） */
export type AdvisoryOfferCopy = {
  caption: string;
  plan: string;
  perMonth: string;
  total: string;
  saving: string;
  none: string;
  names: { monthly: string; semiannual: string; annual: string };
  every: { monthly: string; semiannual: string; annual: string };
  lessThanMonthly: (yen: string) => string;
  yen: (n: number) => string;
  loading: string;
  loadFailed: string;
  preparing: string;
  closed: string;
  apply: string;
  /** 英語のページだけ: 申込フォームが日本語だけであることの注記（日本語のページは空） */
  applyJaNote: string;
};

const ja: AdvisoryLpCopy = {
  meta: {
    title: "Web・AI 顧問",
    description: "STRAURA の Web・AI 顧問。ホームページの更新を制作会社に頼まず、ご自身の AI で直せるよう、使い方をお伝えして毎月見守ります。楽器店・工房・音楽教室など、音楽に関わる小さな事業者の方へ。",
  },
  hero: {
    eyebrow: "STRAURA Web・AI 顧問",
    titleParts: ["業者に頼まず、", "自分でサイトを", "直せるように。"],
    lead: "お客様のホームページ専用の「AI 用の取扱説明書」と毎月の相談で、ご自身の AI（Claude など）で更新できるようにする顧問です。更新の代行ではありません。空いた時間を、楽器やお客様に向けていただくためのサービスです。",
    forWhom: "更新のたびに制作会社へ頼んでいる楽器店・工房・音楽教室など、音楽に関わる小さな事業者の方へ。ほかの会社で作ったホームページからの乗り換えも歓迎します。料金は下の表でご確認いただけます。",
    badges: ["月額・3つの払い方", "定例相談 月1回45分", "公開前確認 月4回まで", "月払いは最低契約期間あり"],
    toPricing: "料金と払い方を見る",
  },
  benefits: {
    heading: "更新を待つ時間を、楽器とお客様へ",
    items: [
      { title: "更新を待たなくてよくなる", body: "文章や写真の差し替えのたびに制作会社へ頼み、返事を待つ必要がなくなります。" },
      { title: "サイト以外の事務にも AI を使える", body: "定例の相談では、案内文やメールの下書きなど、ホームページ以外の事務に AI を使う方法もお伝えします。" },
      { title: "海外向けのページを足せる", body: "英語などのページを、ご自身の AI で作って足していく方法をお伝えします。" },
      { title: "毎月、数字で様子が分かる", body: "毎月1枚の報告で、訪問者数と問い合わせ数、来月やると良いことを1つお伝えします。" },
    ],
  },
  start: {
    heading: "最初の1か月で、直し方を身につける",
    lead: "はじめに、お客様のホームページに合わせた道具を用意し、最初の更新を一緒に行います。",
    items: [
      { title: "AI 用の取扱説明書（ZIP ファイル）", body: "そのホームページ専用の説明書です。サイトの決まり、直し方の手順、文章の調子、画像の扱いをまとめます。お客様の AI に読ませて使います。" },
      { title: "ビデオ通話で最初の更新（60分）", body: "画面を見ながら、お客様ご自身の手で最初の更新を終えるところまで一緒に進めます。" },
    ],
  },
  monthly: {
    heading: "毎月、相談と確認で見守ります",
    lead: "最初の1か月から毎月、お客様がご自身で直すのを見守り、困ったところを一緒に解決します。",
    items: [
      { title: "定例の相談（月1回・オンライン45分）", body: "これからの更新の予定や、AI の使い方の相談に乗ります。" },
      { title: "チャットでの相談（平日）", body: "平日にいただいたご相談には、次の営業日までにお返事します。" },
      { title: "公開前の確認（月4回まで）", body: "AI で直したところを、公開の前に確認します。" },
      { title: "月1枚の報告", body: "訪問者数・問い合わせ数と、来月やると良いことを1つお伝えします。" },
    ],
    build: {
      title: "3か月に1つ、小さな仕組みづくり（作業4時間まで）",
      body: "3か月に1つ、ホームページの小さな仕組みを一緒に作ります。",
      examples: ["予約や修理受付のフォーム", "問い合わせへの自動の返信", "SNS の告知文の下書きの手順", "英語のページ"],
      over: "4時間を超えるものは、内容をうかがって別にお見積もりします。",
    },
  },
  excludes: {
    heading: "含まれないことと、別にかかる費用",
    items: [
      "独自のシステムの開発（STRAURA の楽譜検索や管理画面などの仕組みはお渡ししません）",
      "毎回の更新の代行",
      "法律・税金についての助言",
      "24時間の対応",
    ],
    costsHeading: "別にかかる費用",
    costs: ["お客様がお使いになる AI（Claude など）の利用料は、お客様のご負担です。", "ドメイン・サーバーなど、ホームページを公開しておくための費用は、今までどおりお客様のご負担です。"],
  },
  pricing: {
    heading: "料金と払い方。金額はこの表で",
    lead: "払い方は3つから選べます。長い期間で前払いにするほど、1か月あたりの金額が下がります。表示は税込みで、お支払いはクレジットカードだけです。",
    notes: ["料金は税込みです。お支払いはクレジットカードだけです。", "6か月払いと12か月払いは、お申し込みのときにその期間の分を一括でお支払いいただきます。", "どの払い方も、期間ごとに自動で更新し、同じ金額を請求します。", "解約は、次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから手続きできます。今の期間の最後の日まで使え、その日で終わります。"],
    minTerm: (months: number) => `月払いは、最初の${months}か月が契約期間です（最低支払総額は月額の${months}か月分）。途中で解約の手続きをしても、${months}か月目の最後の日まで請求が続きます。`,
    refund: "お客様のご都合で解約した場合、お支払いいただいた料金は返金しません（前払いの残りの期間の分も同じです）。STRAURA の都合で提供できなくなった場合や、誤った請求の場合は返金します。詳しくは利用規約をご覧ください。",
  },
  flow: {
    heading: "申し込みから、最初の更新まで",
    lead: "ほかの会社で作ったホームページの場合は、お申し込みの前に、お問い合わせから今のホームページのアドレスをお送りください。対応できるかをお答えしたうえで、同じ流れで始めます。",
    steps: [
      { title: "お申し込み", body: "払い方を選び、カードでお支払いいただきます。" },
      { title: "今のサイトの確認", body: "ホームページがどこに置かれているか、更新できる権限があるかを一緒に確かめます。今の制作会社への確認は、お客様からお願いします。" },
      { title: "取扱説明書のお渡し", body: "確認した内容をもとに、AI 用の取扱説明書を作ってお渡しします。" },
      { title: "最初の更新", body: "ビデオ通話（60分）で、最初の更新を一緒に行います。あわせて、毎月の相談や確認が始まります。" },
    ],
  },
  faq: {
    heading: "申し込む前の、よくある質問",
    items: [
      { q: "どの AI を使えばよいですか。", a: "Claude をおすすめしていますが、ほかの AI でもかまいません。AI の利用料はお客様のご負担です。無料のプランで足りるかは、ホームページの作りと更新の量によって変わるので、最初の1か月で一緒に確かめます。" },
      { q: "更新を代わりにやってもらえますか。", a: "毎回の更新の代行はしていません。お客様がご自身で直せるよう、直し方をお伝えし、AI で直したところを公開の前に確認します（月4回まで）。" },
      { q: "ほかの会社で作ったホームページでも申し込めますか。", a: "申し込めます。ホームページの作りによって、AI で直せる範囲が変わります。お申し込みの前に、お問い合わせから今のホームページのアドレスをお送りいただければ、対応できるかをお答えします。" },
      { q: "途中でやめられますか。", a: "次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから解約の手続きができます。今の期間の最後の日まで使え、その日で終わります。月払いは最初の3か月が契約期間です。お客様のご都合で解約した場合、お支払いいただいた料金は返金しません。" },
      { q: "楽譜ページに広告を出せますか。", a: "顧問の料金には広告は含まれません。楽譜ページの広告枠は顧問とは別のサービスで、顧問のご契約がなくても、広告枠だけでお申し込みいただけます。" },
      { q: "ホームページを新しく作るところから頼めますか。", a: "新しく作る場合は、ホームページ制作のパッケージ、または企業・事業者向けの個別のお見積もりをご覧ください。" },
    ],
    contact: "対応できるかのご相談は、お問い合わせから",
  },
  links: { terms: "Web・AI 顧問の利用規約", commerce: "特定商取引法に基づく表示", ads: "楽譜ページの広告", entry: "ホームページ制作の入口へ" },
};

const en: AdvisoryLpCopy = {
  meta: {
    title: "Web & AI advisory",
    description: "STRAURA's Web & AI advisory: learn to update your website with your own AI instead of asking a web company each time, with monthly guidance. For small music businesses such as instrument shops, workshops and music schools.",
  },
  hero: {
    eyebrow: "STRAURA Web & AI advisory",
    titleParts: ["Update your own website,", "without waiting", "for a web company."],
    lead: "The Web & AI advisory gives you an AI manual made for your website and monthly support, so you can update it with your own AI (such as Claude). We do not make the updates for you. It is designed so that your own AI takes care of the website chores, and you can spend the time you get back on instruments and customers.",
    forWhom: "It is for small music businesses, such as instrument shops, workshops and music schools, that still ask a web company each time their website needs a change. Websites built by other companies are welcome.",
    badges: ["Monthly, 3 ways to pay", "45-minute consultation monthly", "Pre-publish checks: up to 4 a month", "Minimum term for monthly billing"],
    toPricing: "See prices and payment options",
  },
  benefits: {
    heading: "Spend the waiting time on instruments and customers",
    items: [
      { title: "No more waiting for updates", body: "You no longer pay a web company or wait for a reply each time you change text or photos." },
      { title: "Lighter office work", body: "In the monthly meeting, we also show how to use AI for work beyond the website, such as notices and email drafts." },
      { title: "Pages for overseas visitors", body: "We show you how to create pages in English and other languages with your own AI." },
      { title: "Monthly numbers", body: "A one-page monthly report shows visitors, inquiries and one thing worth doing next month." },
    ],
  },
  start: {
    heading: "Learn how to make changes in the first month",
    lead: "We prepare tools made for your website and do the first update together.",
    items: [
      { title: "An AI manual for your website (ZIP file)", body: "A manual made only for your website: its rules, how to make changes, the writing tone and how to handle images. You give it to your AI to read." },
      { title: "First update over a video call (60 minutes)", body: "Looking at the screen together, you finish your first update with your own hands." },
    ],
  },
  monthly: {
    heading: "Every month, we consult and check with you",
    lead: "Every month, starting from the first, we support you as you make changes yourself and solve problems together.",
    items: [
      { title: "A regular meeting (once a month, 45 minutes online)", body: "We talk about your upcoming updates and how to use AI." },
      { title: "Chat support (weekdays)", body: "Questions sent on a weekday are answered by the next business day." },
      { title: "Checks before publishing (up to 4 times a month)", body: "We check the changes you made with AI before they go live." },
      { title: "A one-page monthly report", body: "Visitors, inquiries and one thing worth doing next month." },
    ],
    build: {
      title: "One small feature every 3 months (up to 4 hours of work)",
      body: "Every 3 months, we build one small feature for your website together.",
      examples: ["A booking or repair request form", "Automatic replies to inquiries", "Steps for drafting social media announcements", "An English page"],
      over: "Work beyond 4 hours is quoted separately after we hear the details.",
    },
  },
  excludes: {
    heading: "Not included, and other costs",
    items: [
      "Custom system development (we do not provide STRAURA's own systems, such as the score search or the admin screens)",
      "Making each update for you",
      "Legal or tax advice",
      "24-hour support",
    ],
    costsHeading: "Other costs",
    costs: ["The fees for the AI you use (such as Claude) are paid by you.", "Costs of keeping your website online, such as the domain and server, remain yours as before."],
  },
  pricing: {
    heading: "Prices and payment options: see the table",
    lead: "Choose one of three payment options. The longer the prepaid period, the lower the price per month.",
    notes: ["Prices include tax. Payment is by credit card only.", "With the 6-month and 12-month options, you pay for the whole period in one payment when you apply.", "Every option renews automatically at the end of each period, and the same amount is charged again.", "To cancel, use the payment management page (Stripe) or the contact page by the day before the next billing date. You can use the service until the last day of the current period, and it ends on that day."],
    minTerm: (months: number) => `With monthly payment, the first contract term is ${months} months (the minimum total is ${months} months of fees). If you cancel during that term, billing continues until the last day of month ${months}.`,
    refund: "If you cancel for your own reasons, fees already paid are not refunded (including the remaining months of a prepaid period). We refund if STRAURA can no longer provide the service for its own reasons, or if we charged you in error. See the terms of service for details.",
  },
  flow: {
    heading: "From application to your first update",
    lead: "If your website was built by another company, send us its address through the contact page before applying. We will tell you whether we can help, and then you follow the same steps.",
    steps: [
      { title: "Apply", body: "Choose a payment option and pay by card (the application form is in Japanese)." },
      { title: "Check your current website", body: "We check together where your website is hosted and whether you have the rights to update it. Please ask your current web company yourself where needed." },
      { title: "Receive the AI manual", body: "We create the AI manual for your website based on what we checked." },
      { title: "First update", body: "We do the first update together over a video call (60 minutes). The monthly meetings and checks start at the same time." },
    ],
  },
  faq: {
    heading: "Frequently asked questions",
    items: [
      { q: "Which AI should I use?", a: "We recommend Claude, but other AI tools are fine too. The AI fees are paid by you. Whether a free plan is enough depends on your website and how often you update it; we check this together in the first month." },
      { q: "Can you make the updates for me?", a: "We do not make each update for you. We teach you how to make changes yourself and check your AI-made changes before publishing (up to 4 times a month)." },
      { q: "Can I apply with a website built by another company?", a: "Yes. What your AI can change depends on how the website is built. Before applying, send us your website address through the contact page and we will tell you whether we can help." },
      { q: "Can I stop partway?", a: "You can cancel from the payment management page (Stripe) or the contact page by the day before the next billing date. You can use the service until the last day of the current period, and it ends on that day. With monthly payment, the first contract term is 3 months. If you cancel for your own reasons, fees already paid are not refunded." },
      { q: "Can I place an ad on the score pages?", a: "The advisory price does not include ads. Ad slots on the score pages are a separate service; you can apply for an ad slot on its own, with or without the advisory." },
      { q: "Can you build a new website from scratch?", a: "For a new website, see the website production package or the individually quoted plans for companies and businesses." },
    ],
    contact: "Ask through the contact page whether we can help",
  },
  links: { terms: "Web & AI advisory terms of service (Japanese only)", commerce: "Legal notice (Specified Commercial Transactions Act)", ads: "Ads on the score pages", entry: "Back to website production" },
};

export function advisoryLpCopy(locale: Locale): AdvisoryLpCopy {
  return locale === "ja" ? ja : en;
}

const offerJa: AdvisoryOfferCopy = {
  caption: "払い方と料金（税込）",
  plan: "払い方",
  perMonth: "1か月あたり",
  total: "お支払いの総額（1回分）",
  saving: "月払いとの差",
  none: "—",
  names: { monthly: "月払い", semiannual: "6か月払い（前払い）", annual: "12か月払い（前払い）" },
  every: { monthly: "毎月", semiannual: "6か月ごと", annual: "12か月ごと" },
  lessThanMonthly: (yen: string) => `月払いより${yen}少ない`,
  yen: (n: number) => `${n.toLocaleString("ja-JP")}円`,
  loading: "料金を読み込んでいます…",
  loadFailed: "料金を読み込めませんでした。時間をおいて、ページを開き直してください。",
  preparing: "料金は準備中です。決まりしだい、このページでお知らせします。",
  closed: "現在、新しいお申し込みを受け付けていません。受付を始めるときは、このページでお知らせします。",
  apply: "お申し込みへ進む",
  applyJaNote: "",
};

const offerEn: AdvisoryOfferCopy = {
  caption: "Payment options and prices (tax included)",
  plan: "Payment option",
  perMonth: "Per month",
  total: "Total per payment",
  saving: "Compared with monthly",
  none: "—",
  names: { monthly: "Monthly", semiannual: "Every 6 months (prepaid)", annual: "Every 12 months (prepaid)" },
  every: { monthly: "every month", semiannual: "every 6 months", annual: "every 12 months" },
  lessThanMonthly: (yen: string) => `${yen} less than monthly`,
  yen: (n: number) => `¥${n.toLocaleString("en-US")}`,
  loading: "Loading prices…",
  loadFailed: "We could not load the prices. Please reopen the page later.",
  preparing: "Prices are being prepared. We will announce them on this page.",
  closed: "We are not accepting new applications at the moment. We will announce on this page when we start.",
  apply: "Apply (Japanese page)",
  applyJaNote: "The application form is in Japanese only.",
};

export function advisoryOfferCopy(locale: Locale): AdvisoryOfferCopy {
  return locale === "ja" ? offerJa : offerEn;
}

// ── 広告の案内ページ ──
// 1. 楽譜ページの広告枠: 2026-12-14 の決定（docs/decisions/0019）で Web・AI 顧問から切り離し、広告枠だけで申し込める別のサービスにした。
//    流れは「申込とお支払い → 内容の確認 → 掲載」。申込のボタンは受付中のときだけ出す（components/advisory/AdsApplyLink.tsx。料金はデータベースの ad_offer()）
// 2. 地域の広告枠（講師検索。仕組みはまだ無いので「準備中」とだけ書く。料金の数字も出さない）
// 講師からは広告料・掲載料を取らない（CLAUDE.md の講師ディレクトリの不変ルール）。講師登録のページにはこの案内を置かない
export type AdsLpCopy = {
  meta: { title: string; description: string };
  /** 見出しは語の切れ目（titleParts）でだけ改行する（320px で単語の途中で切れないように） */
  hero: { eyebrow: string; titleParts: readonly string[]; lead: string };
  score: {
    heading: string;
    lead: string;
    facts: readonly Item[];
    priceHeading: string;
    price: readonly string[];
    howHeading: string;
    how: readonly string[];
    contact: string;
  };
  /** 申込のボタン（受付中のときだけ）。止まっている間は preparing だけを出す */
  apply: { label: string; jaNote: string; preparing: string };
  local: { heading: string; label: string; body: readonly string[] };
  links: { terms: string; privacy: string };
};

const adsJa: AdsLpCopy = {
  meta: {
    title: "楽譜ページの広告",
    description: "STRAURA の楽譜ページに、楽器店・工房などの広告を、楽器の分野ごとに出せます。料金は、1か月に表示する回数の上限を決めた固定の月額です。",
  },
  hero: {
    eyebrow: "STRAURA の広告",
    titleParts: ["楽譜ページに、", "楽器店・", "工房の広告を"],
    lead: "STRAURA の楽譜ページは、楽譜を探して練習する人が開くページです。楽器の分野ごとに、その分野の楽譜を開いた人へ、まっすぐ広告を届けられます。",
  },
  score: {
    heading: "楽譜ページの広告枠",
    lead: "広告枠は、Web・AI 顧問とは別のサービスです。ほかのサービスのご契約がなくても、広告枠だけでお申し込みいただけます。代理店を通さず、STRAURA と直接ご契約いただきます。",
    facts: [
      { title: "出る場所", body: "日本語の楽譜ページの、出典の下にある広告欄です。「広告」と表示し、ダウンロードのボタンの隣には置きません。" },
      { title: "分野ごと", body: "楽器の分野ごとに出します。1社が出せるのは、その分野の表示の3分の1までで、1つの分野に出せるのは3社までです。" },
      { title: "数字のお知らせ", body: "表示回数とクリック数を毎月数えてお知らせします。" },
      { title: "載せる前の確認", body: "見出し・本文・リンク先と画像は、載せる前に STRAURA が確認します。載せられない業種や表現は、利用規約に書いています。" },
    ],
    priceHeading: "料金",
    price: [
      "料金は、1か月に表示する回数の上限を決めた、固定の月額です。実際に表示した回数で金額は変わりません。上限は最大の回数で、最低の表示回数を保証するものではありません。上限は、暦の月（毎月1日から月末まで）ごとに数えます。月の途中から掲載が始まった月も同じで、日割りはしません。",
      "月額と上限の回数は、申込ページに表示します。申込ページには、分野ごとの前の月の表示回数も載せています。",
      "お支払いはクレジットカードです。お申し込みのときに最初の1か月分をお支払いいただきます。この1か月は掲載を始めた日から数え、その後は1か月ごとに自動で更新します。",
      "やめるときは、お支払いの管理画面（Stripe）かお問い合わせから手続きでき、今の1か月の期間の最後の日で止めます。お客様のご都合でやめた場合、その期間の料金は返金しません。",
    ],
    howHeading: "お申し込みから掲載まで",
    how: [
      "申込とお支払い：申込ページで分野と広告の内容を入力し、カードでお支払いいただきます。",
      "内容の確認：お支払いから3営業日以内に、STRAURA が広告の内容とリンク先を確かめ、結果をメールでお知らせします。画像を載せる場合は、確認の結果のご連絡のあとにメールでお送りください。",
      "掲載：問題がなければ掲載を始め、メールでお知らせします。1か月の期間は、掲載を始めた日から数えます。掲載できないときは契約を止め、お支払いいただいた料金をお返しします。",
    ],
    contact: "広告についてのお問い合わせ",
  },
  apply: { label: "申し込む", jaNote: "", preparing: "お申し込みの受付は準備中です。始めるときは、このページでお知らせします。" },
  local: {
    heading: "地域の広告枠",
    label: "準備中",
    body: ["講師検索で、検索された地域に近い楽器店・工房の広告を出す枠を準備しています。料金と始める時期は、決まりしだいこのページでお知らせします。", "講師の方から広告料や掲載料をいただくことはありません。"],
  },
  links: { terms: "楽譜ページの広告枠の利用規約", privacy: "プライバシーポリシー" },
};

const adsEn: AdsLpCopy = {
  meta: {
    title: "Ads on the score pages",
    description: "Instrument shops, workshops and other businesses can place ads on STRAURA's score pages, by instrument field. The price is a fixed monthly fee with a set monthly impression limit.",
  },
  hero: {
    eyebrow: "Advertising on STRAURA",
    titleParts: ["Ads for instrument shops", "and workshops", "on the score pages"],
    lead: "STRAURA's score pages are opened by people looking for sheet music to practice. Your ad goes straight to the people who open scores in your instrument field.",
  },
  score: {
    heading: "Ad slots on the score pages",
    lead: "Ad slots are a separate service from the Web & AI advisory. You can apply for an ad slot on its own, without any other STRAURA contract. You contract directly with STRAURA, with no agency in between.",
    facts: [
      { title: "Where ads appear", body: "In the ad position below the source information on the Japanese score pages. Ads are labeled \"Ad\" and are never placed next to the download buttons." },
      { title: "By field", body: "Ads are shown by instrument field. One company can take up to one third of the impressions in a field, and up to three companies can advertise in one field." },
      { title: "Monthly numbers", body: "We count impressions and clicks every month and report them to you." },
      { title: "Review before publishing", body: "STRAURA reviews the headline, text, link and image before publishing. Businesses and expressions we cannot accept are listed in the terms of service." },
    ],
    priceHeading: "Price",
    price: [
      "The price is a fixed monthly fee with a set monthly impression limit. It does not change with the actual number of impressions. The limit is a maximum, not a guaranteed minimum. The limit is counted per calendar month (the 1st to the end of the month), including a month in which publication starts partway through; it is not prorated.",
      "The monthly fee and the impression limit are shown on the application page. The application page also shows last month's impressions for each field.",
      "Payment is by credit card. You pay for the first month when you apply. This first month is counted from the day publication starts, and the slot then renews automatically every month from that day.",
      "To stop, use the payment management page (Stripe) or the contact page; the ad stops on the last day of the current one-month period. If you stop for your own reasons, the fee for that period is not refunded.",
    ],
    howHeading: "From application to publication",
    how: [
      "Apply and pay: enter your field and ad content on the application page and pay by card.",
      "Review: within 3 business days of your payment, STRAURA checks the ad content and the link and emails you the result. If you would like an image, send it by email after we contact you about the review.",
      "Publication: if there is no problem, the ad goes live and we let you know by email. If we cannot publish it, we stop the contract and return the fee you paid.",
    ],
    contact: "Questions about ads",
  },
  apply: { label: "Apply (Japanese page)", jaNote: "The application form is in Japanese only.", preparing: "Applications are not open yet. We will announce on this page when we start." },
  local: {
    heading: "Local ad slots",
    label: "Coming soon",
    body: ["We are preparing ad slots that show instrument shops and workshops near the area searched in the teacher search. We will announce the prices and start date on this page.", "Teachers are never charged advertising or listing fees."],
  },
  links: { terms: "Terms of service for ad slots on the score pages (Japanese only)", privacy: "Privacy policy" },
};

export function adsLpCopy(locale: Locale): AdsLpCopy {
  return locale === "ja" ? adsJa : adsEn;
}
