// ホームページ制作の販売ページ（/business/web/）のデータと文言。
// 正本: docs/decisions/0013-web-service-redesign-20261210.md、docs/web-business/01・02・10（§10.1）。
//
// 不変ルール:
//   - 商品は 1 つ（AI対応ホームページ制作パッケージ）。プランを分けない。旧プラン（9,800 円／19,800 円の 2 プラン）は出さない
//   - 価格は申込の順番で決まる（第1期 6,000 円・第2期 12,000 円・第3期 19,800 円（暫定））。支払いはクレジットカードのみ
//   - 受付状況（残りの枠）は、データベースの集計関数 web_campaign_status()（02 §2.3）ができるまで数字を出さない。
//     架空の人数・実績・お客様の声を出さない（実績・声の欄は、実際の掲載が始まるまで作らない。03）
//   - AI について保証しない。「無料の ChatGPT や Claude に指示書を読ませて相談し、出てきた変更をご自身で GitHub の画面に貼って反映する」
//     という実際の手順だけを書く。AI の有料プラン・AI が GitHub に直接書き込む機能を前提にしない
//   - 代表・向山有輝の名前は、Web 制作のページに限って出してよい（0013 の例外）
//   - 申込（枠の確保）と決済の画面は未実装（P0）。いまは相談フォーム（/business/web/consult/）へ進める
//   - 法人は未設立。法人格を名乗らない
//   - 日本語・英語だけ（事業紹介のページと同じ。data/business.ts の businessLocales）
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

/** キャンペーンの段階（02 §2.1 [確定 2026-12-10]）。価格の正本は将来 web_campaign_tiers に移る。表示はここだけで行う */
export const webPackageTiers = [
  { id: "tier1", priceJpy: 6000, capacity: 5 },
  { id: "tier2", priceJpy: 12000, capacity: 5 },
  { id: "regular", priceJpy: 19800, capacity: null },
] as const;
export type WebPackageTierId = (typeof webPackageTiers)[number]["id"];

/** 納品後のメール質問の日数（01 §1.2 の [提案]。運営者が数字を決めたらここだけ直す） */
export const webSupportDays = 14;
/** 標準の範囲のページ数（01 §1.2 の [提案]） */
export const webStandardPages = 5;

type Copy = {
  meta: { title: string; description: string };
  hero: { eyebrow: string; title: string; lead: string; priceLabel: string; priceNote: string; primary: string; secondary: string; status: string };
  includes: { heading: string; lead: string; items: readonly { title: string; body: string }[]; note: string };
  ai: { heading: string; lead: string; steps: readonly string[]; caution: readonly string[] };
  excludes: { heading: string; costsHeading: string; costs: readonly string[]; notIncludedHeading: string; notIncluded: readonly string[] };
  designs: { heading: string; lead: string; forLabel: string; demo: string; compare: string };
  flow: { heading: string; steps: readonly { title: string; body: string }[] };
  pricing: {
    heading: string;
    campaign: string;
    tierNames: Record<WebPackageTierId, string>;
    tierTargets: Record<WebPackageTierId, string>;
    provisional: string;
    taxNote: string;
    yen: (n: number) => string;
    notes: readonly string[];
    status: string;
    optional: string;
  };
  maker: { heading: string; name: string; body: string };
  faq: { heading: string; items: readonly { q: string; a: string }[] };
  extra: { heading: string; lead: string; items: readonly { title: string; body: string }[]; button: string };
  cta: { heading: string; body: string; button: string; custom: string };
};

const ja: Copy = {
  meta: {
    title: "AI対応ホームページ制作パッケージ",
    description: "3つのデザインから制作し、公開と使い始めまでを支援するホームページ制作。公開後は、無料のAIに相談しながらご自身で更新できます。第1期（先着5名）6,000円。",
  },
  hero: {
    eyebrow: "STRAURA ホームページ制作",
    title: "AI対応ホームページ制作パッケージ",
    lead: "3つのデザインから制作し、公開と使い始めまでを支援します。公開後は、無料のAIに相談しながら、ご自身でホームページを直し、育てていけます。",
    priceLabel: "第1期（先着5名）",
    priceNote: "税込み・制作と初期サポート込み・クレジットカード払い",
    primary: "お申し込みの相談をする",
    secondary: "3つのデザインを見る",
    status: "お申し込みの受付（枠の確保）とお支払いの画面は準備中です。いまは相談フォームからご希望をお送りください。内容を確認し、メールでご連絡します。",
  },
  includes: {
    heading: "パッケージに含まれるもの",
    lead: "料金はひとつで、内容もひとつです。",
    items: [
      { title: "3つのデザインから選べる制作", body: `Classic・Modern・Natural から1つを選んでいただき、事業に合わせて制作します（${webStandardPages}ページまで）。` },
      { title: "初期設定", body: "お客さまご自身の GitHub と Cloudflare のアカウントを、一緒に用意します。ホームページのデータは、お客さまのアカウントに置きます。" },
      { title: "修正1回", body: "公開前のプレビューを見ていただき、直したいところをまとめてお伝えください。1回分を修正します。" },
      { title: "アドバイス1回", body: "通話・ビデオ通話・対面のいずれかで1回。更新のしかたや、使い始めの相談をお受けします。" },
      { title: "更新のガイドとAIへの指示書", body: "文章・料金・写真を直す手順書と、ChatGPT や Claude に読ませる指示書をお渡しします。うまくいかなかったときに元に戻す手順も入っています。" },
      { title: `納品後${webSupportDays}日間のメール質問`, body: `納品から${webSupportDays}日間は、メールでのご質問にお答えします。` },
    ],
    note: "スマホとパソコンでの表示の確認、ページごとのタイトルや説明文など、検索や SNS で読まれるための基本の設定も含みます。",
  },
  ai: {
    heading: "公開後は、無料のAIに相談して更新できます",
    lead: "無料の ChatGPT や Claude に変更案を作ってもらい、ご自身が GitHub の画面で反映する運用です。GitHub と Cloudflare の無料プランで公開・更新でき、月額のサーバー代は通常かかりません（独自ドメインの費用は別です）。",
    steps: [
      "お渡しする指示書と直したいファイルを、無料の ChatGPT や Claude に読ませ、変えたい内容を伝えます。",
      "AIが作った変更案を確かめ、GitHub の画面でファイルに貼り付けて保存します。",
      "保存すると、Cloudflare が新しい内容で公開し直します。",
    ],
    caution: [
      "AIが自動でホームページを直すわけではありません。GitHub に反映する操作は、ご自身で行います。",
      "AIの有料プランや、AIが GitHub に直接書き込む機能は使わない前提で、手順を用意しています。無料プランには利用回数などの制限があり、内容が変わることもあります。",
      "AIの答えが間違っていることもあります。反映する前に、内容を確かめてください。",
    ],
  },
  excludes: {
    heading: "含まれないもの・別途かかる費用",
    costsHeading: "別途かかる費用（お客さまのご契約）",
    costs: [
      "ドメイン代（年1,000〜3,000円程度。お客さまが登録します）",
      "サーバー代（Cloudflare Pages の無料の範囲で足りる想定です。超える場合はお客さまのご契約になります）",
      "AIの有料プランを使う場合の利用料",
      "フォームや予約などの外部サービスを、有料プランで使う場合の料金",
    ],
    notIncludedHeading: "含まれないもの",
    notIncluded: [
      "月額の保守・更新の代行（公開後はご自身で更新できるので、月額のご契約がなくても使い続けられます）",
      `2回目以降の修正、${webStandardPages + 1}ページ目からの追加（お見積もり）`,
      "予約システム・会員機能・ネットショップの決済などの機能の開発（お見積もり）",
      "3つ以外のデザイン、ロゴの制作、写真の撮影",
    ],
  },
  designs: {
    heading: "3つのデザイン",
    lead: "どれも実際に操作できる体験版があります（無料・登録不要）。",
    forLabel: "向いている業種・用途",
    demo: "体験版を見る",
    compare: "3つのデザインを比べる",
  },
  flow: {
    heading: "お申し込みから公開まで",
    steps: [
      { title: "お申し込み", body: "相談フォームから、ご希望をお送りください。" },
      { title: "ヒアリング", body: "事前の質問とオンラインでのお話で、ページの内容と範囲を確かめます。" },
      { title: "お支払い", body: "範囲が決まったら、クレジットカードでお支払いいただきます。" },
      { title: "準備", body: "お客さまの GitHub と Cloudflare のアカウントを、一緒に用意します。" },
      { title: "制作", body: "選んだデザインをもとに、ホームページを作ります。" },
      { title: "プレビュー", body: "公開前の画面を、お客さまの Cloudflare で確かめていただきます。" },
      { title: "修正1回", body: "直したいところをまとめてお伝えいただき、修正します。" },
      { title: "公開", body: "独自ドメインをつなぎ、お客さまのアカウントで公開します。" },
      { title: "アドバイス・引き渡し", body: "通話・ビデオ通話・対面のいずれかで、更新のしかたをお伝えします。" },
      { title: `${webSupportDays}日間のサポート`, body: "納品のあとも、メールでのご質問にお答えします。" },
    ],
  },
  pricing: {
    heading: "料金",
    campaign: "ホームページ制作スタートキャンペーン",
    tierNames: { tier1: "第1期", tier2: "第2期", regular: "第3期" },
    tierTargets: { tier1: "先着5名", tier2: "次の5名", regular: "11人目から" },
    provisional: "（暫定）",
    taxNote: "価格はすべて税込みです。",
    yen: (n) => `${n.toLocaleString("ja-JP")}円`,
    notes: [
      "価格はお申し込みの順番で決まります。どの価格でも、パッケージの内容は同じです。",
      "お支払いはクレジットカードのみです。銀行振込はお受けしていません。",
      "標準の範囲を超える制作は、オーダーメイドとしてお見積もりします。",
    ],
    status: "受付状況（残りの枠）は、集計の仕組みが整いしだい、このページに実際の数で表示します。お申し込みいただいた方に適用される価格は、ご相談への返信でお知らせします。",
    optional: "キャンペーン価格でも、制作実績への掲載やご感想の提出は任意です。価格や対応には影響しません。",
  },
  maker: {
    heading: "制作する人",
    name: "代表・向山有輝",
    body: "STRAURA の代表で、ヴァイオリン奏者です。このサイト（楽譜の検索、レッスンの予約、管理画面など）を自分で開発し、運用しています。制作から公開後のアドバイスまで、同じ担当者が対応します。",
  },
  faq: {
    heading: "よくある質問",
    items: [
      { q: "ドメインやサーバーは、自分で用意するのですか。", a: "ドメインはお客さまのお名前で登録していただきます（年1,000〜3,000円程度）。サーバーは Cloudflare Pages の無料の範囲で足りる想定です。登録と設定は、一緒に進めます。" },
      { q: "GitHub を使ったことがなくても大丈夫ですか。", a: "大丈夫です。アカウントの作成から一緒に進めます。ホームページのデータはお客さまのアカウントに置くので、納品のあともご自身で持ち続けられます。" },
      { q: "公開したあとは、どうやって更新しますか。", a: "お渡しする指示書を無料の ChatGPT や Claude に読ませて変更案を作ってもらい、ご自身で GitHub の画面に貼って保存します。月額の保守のご契約は要りません。" },
      { q: "AIの有料プランは必要ですか。", a: "前提にしていません。無料プランには利用回数などの制限があります。有料プランを使うかどうかは、お客さまがお決めください（料金は別途です）。" },
      { q: "修正は何回できますか。", a: "公開前に1回です。直したいところをまとめてお伝えください。2回目以降の修正は、追加のお見積もりになります。" },
      { q: "キャンセルはできますか。", a: "お支払いの前は、いつでも無料で取りやめられます。お支払いのあと、制作を始める前であれば全額を返金します（Stripe の手数料を含め、STRAURA が負担します）。制作を始めたあとの取りやめは返金できません。取りやめた枠は、次にお申し込みの方に引き継がれます。" },
      { q: "支払い方法は何がありますか。", a: "クレジットカードのみです。ヒアリングで範囲を確かめたあと、お支払いのご案内をお送りします。" },
      { q: "制作実績への掲載や、感想の提出は必要ですか。", a: "どちらも任意です。お断りいただいても、価格や対応は変わりません。" },
    ],
  },
  extra: {
    heading: "追加のご相談",
    lead: "ホームページ制作のほかに、次のご相談も受け付けています。",
    items: [
      { title: "AI の導入・活用のお手伝い", body: "文章づくりや事務作業に AI を取り入れるお手伝いです。現在はご相談のみ受け付けています。" },
      { title: "予約システム", body: "お客さまが希望の日時を送り、事業者が承認すると確定のメールが届く仕組みです。開発中のため、ご相談のみ受け付けています。" },
    ],
    button: "お問い合わせ",
  },
  cta: {
    heading: "お申し込みの相談",
    body: "ご希望のデザインや、作りたいページをお送りください。送信しても料金は発生しません。内容を確認し、メールでご連絡します。",
    button: "お申し込みの相談をする",
    custom: "標準の範囲を超える制作（オーダーメイド）を相談する",
  },
};

const en: Copy = {
  meta: {
    title: "AI-ready website package",
    description: "We build your website from one of three designs and help you launch it. After launch, you can update it yourself with the help of a free AI assistant. Phase 1 (first 5 customers): ¥6,000.",
  },
  hero: {
    eyebrow: "STRAURA website service",
    title: "AI-ready website package",
    lead: "We build your site from one of three designs and help you launch it and get started. After launch, you can keep improving it yourself, with a free AI assistant to help.",
    priceLabel: "Phase 1 (first 5 customers)",
    priceNote: "Tax included. Build and initial support included. Card payment only",
    primary: "Ask about ordering",
    secondary: "See the three designs",
    status: "Online ordering (reserving a place) and the payment page are still being prepared. For now, please send your request through the consultation form and we will reply by email.",
  },
  includes: {
    heading: "What the package includes",
    lead: "One price, one package.",
    items: [
      { title: "A site built from one of three designs", body: `Choose Classic, Modern or Natural, and we tailor it to your business (up to ${webStandardPages} pages).` },
      { title: "Initial setup", body: "We set up your own GitHub and Cloudflare accounts with you. Your website files live in your accounts." },
      { title: "One round of revisions", body: "Review the preview before launch and send us all your changes at once. We make one round of revisions." },
      { title: "One advice session", body: "By phone, video call or in person. We cover how to update the site and answer questions about getting started." },
      { title: "Update guide and AI instructions", body: "A step-by-step guide to changing text, prices and photos, plus instructions for ChatGPT or Claude to read. It also explains how to undo a change that went wrong." },
      { title: `${webSupportDays} days of email questions`, body: `For ${webSupportDays} days after handover, we answer your questions by email.` },
    ],
    note: "Checks on phones and computers, and basic settings such as page titles and descriptions for search engines and social media, are also included.",
  },
  ai: {
    heading: "After launch, update your site with a free AI assistant",
    lead: "The free version of ChatGPT or Claude drafts the change, and you apply it yourself on the GitHub website. Publishing and updating work on the free plans of GitHub and Cloudflare, so there is normally no monthly hosting fee (your own domain costs extra).",
    steps: [
      "Give the instructions we provide and the file you want to change to the free version of ChatGPT or Claude, and say what you want to change.",
      "Check the changes the AI suggests, then paste them into the file on the GitHub website and save.",
      "Once saved, Cloudflare republishes your site with the new content.",
    ],
    caution: [
      "The AI does not update your site on its own. You make the change on GitHub yourself.",
      "The steps assume you do not use a paid AI plan or any feature that lets an AI write to GitHub directly. Free plans have usage limits, and their terms can change.",
      "AI answers can be wrong. Check the content before you save it.",
    ],
  },
  excludes: {
    heading: "Not included, and costs you pay separately",
    costsHeading: "Costs you pay separately (your own contracts)",
    costs: [
      "Domain name (around ¥1,000–3,000 a year, registered by you)",
      "Hosting (the free tier of Cloudflare Pages should be enough; anything beyond it is under your own contract)",
      "Paid AI plans, if you choose to use one",
      "Paid plans for outside services such as forms or booking, if you need them",
    ],
    notIncludedHeading: "Not included",
    notIncluded: [
      "Monthly maintenance or updates done for you (you can update the site yourself, so it keeps working without a monthly contract)",
      `A second round of revisions, or pages beyond ${webStandardPages} (quoted separately)`,
      "Building features such as booking, member log-in or online shop payments (quoted separately)",
      "Designs other than the three, logo design and photography",
    ],
  },
  designs: {
    heading: "Three designs",
    lead: "Each one has a working demo you can click through (free, no sign-up).",
    forLabel: "Best for",
    demo: "View the demo",
    compare: "Compare the three designs",
  },
  flow: {
    heading: "From order to launch",
    steps: [
      { title: "Request", body: "Send us your request through the consultation form." },
      { title: "Hearing", body: "A short questionnaire and an online conversation to agree the pages and scope." },
      { title: "Payment", body: "Once the scope is agreed, you pay by credit card." },
      { title: "Preparation", body: "We set up your GitHub and Cloudflare accounts together." },
      { title: "Build", body: "We build your site from the design you chose." },
      { title: "Preview", body: "You check the site before launch on your own Cloudflare account." },
      { title: "One revision", body: "Send us your changes all at once and we revise the site." },
      { title: "Launch", body: "We connect your domain and publish the site on your account." },
      { title: "Advice and handover", body: "By phone, video call or in person, we show you how to update the site." },
      { title: `${webSupportDays} days of support`, body: "After handover, we answer your questions by email." },
    ],
  },
  pricing: {
    heading: "Price",
    campaign: "Website launch campaign",
    tierNames: { tier1: "Phase 1", tier2: "Phase 2", regular: "Phase 3" },
    tierTargets: { tier1: "First 5 customers", tier2: "Next 5 customers", regular: "From the 11th customer" },
    provisional: "(provisional)",
    taxNote: "All prices include tax.",
    yen: (n) => `¥${n.toLocaleString("en-US")}`,
    notes: [
      "The price depends on the order in which requests are received. The package is the same at every price.",
      "Credit card is the only payment method. We do not accept bank transfers for this service.",
      "Work beyond the standard scope is quoted separately as a custom project.",
    ],
    status: "Remaining places will be shown here as actual numbers once the counting system is ready. We will tell you which price applies to you when we reply to your request.",
    optional: "Even at campaign prices, being listed as a portfolio example or sending us feedback is entirely optional. It does not affect the price or our service.",
  },
  maker: {
    heading: "Who builds your site",
    name: "Yuki Mukoyama, founder of STRAURA",
    body: "A violinist who also develops and runs this site, including score search, lesson booking and the admin dashboard. The same person handles everything from building your site to the advice session after launch.",
  },
  faq: {
    heading: "Frequently asked questions",
    items: [
      { q: "Do I need to arrange my own domain and hosting?", a: "You register the domain in your own name (around ¥1,000–3,000 a year). The free tier of Cloudflare Pages should be enough for hosting. We go through the registration and setup with you." },
      { q: "I have never used GitHub. Is that a problem?", a: "Not at all. We set up the account with you from the start. Your website files live in your own account, so they stay with you after handover." },
      { q: "How do I update the site after launch?", a: "Give the instructions we provide to the free version of ChatGPT or Claude and ask it to draft the change, then paste it into the file on the GitHub website and save. No monthly maintenance contract is needed." },
      { q: "Do I need a paid AI plan?", a: "No, the steps do not assume one. Free plans have usage limits. Whether to use a paid plan is up to you (at your own cost)." },
      { q: "How many revisions are included?", a: "One round before launch. Please send all your changes at once. Further revisions are quoted separately." },
      { q: "Can I cancel?", a: "Before payment, you can withdraw at any time free of charge. After payment but before we start building, we refund the full amount (STRAURA covers the Stripe fees). Once building has started, we cannot offer a refund. A place that is given up passes to the next person who applies." },
      { q: "How can I pay?", a: "By credit card only. After the hearing confirms the scope, we send you the payment details." },
      { q: "Do I have to be listed as a portfolio example or give feedback?", a: "Neither is required. Saying no does not change the price or our service." },
    ],
  },
  extra: {
    heading: "Other enquiries",
    lead: "Besides websites, we also take enquiries about the following.",
    items: [
      { title: "AI adoption support", body: "Help with bringing AI into your writing and admin work. Enquiries only for now." },
      { title: "Booking system", body: "Customers send the dates and times they would like, and a confirmation email goes out once the business approves. In development, so enquiries only for now." },
    ],
    button: "Contact",
  },
  cta: {
    heading: "Ask about ordering",
    body: "Tell us which design you like and the pages you need. Sending the form costs nothing. We will review it and reply by email.",
    button: "Ask about ordering",
    custom: "Ask about a custom project beyond the standard scope",
  },
};

export function webPackageCopy(locale: Locale): Copy {
  return locale === "ja" ? ja : en;
}
