// 企業・事業者向けのホームページ制作（/business/web/company/）と、その印刷用のサービス資料（/business/web/company/guide/）のデータと文言。
// 2026-12-10 の整理: 旧 /business/web/consult/（見積もりの相談）をこのページの #estimate に統合した。
//
// 不変ルール:
//   - 金額は priceRange が null の間は出さない（「個別お見積もり」だけ）。値を入れたときだけ「目安：〇〇円〜」を出す（tests/webCompany.test.mjs）
//   - 「対応できること」には、STRAURA に組み込んである仕組みだけを挙げる。上限は「このサイト（straura.jp）と同じ水準まで」
//   - 事例は STRAURA 自身のサイトだけ（自社サイトの事例と明記する）。お客様の声は 0 件のため出さない。架空の実績・人数を作らない
//   - 見積もりフォームの受付関数（supabase/functions/_shared/validate.ts）は変えない。12 の機能のうち、既存の値に当たる 5 つは
//     features[] に入れ、12 すべての表示名は message の先頭の 1 行（【希望機能】…）にまとめて送る
//   - 法人は未設立。法人格を名乗らない。代表の名前は /business/web/ 以下でだけ出してよい（0013 #1）
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";
import type { WebFeature } from "@/data/webConsult";

export const webCompanyPath = "/business/web/company/";
export const webCompanyGuidePath = "/business/web/company/guide/";
/** 見積もりフォームの位置（同じページの中） */
export const webEstimateAnchor = "estimate";

// ── 料金の表示 ──
/** 料金の目安。null の間は「個別お見積もり」だけを出す。運営者が目安の金額を決めたら { fromJpy: 金額 } を入れる */
export type WebCompanyPriceRange = { fromJpy: number } | null;
export const priceRange: WebCompanyPriceRange = null;

/** 料金の表示文。range が null なら金額を含まない */
export function companyPriceLabel(range: WebCompanyPriceRange, locale: Locale): string {
  const t = companyCopy(locale).price;
  if (!range) return t.custom;
  return t.from(range.fromJpy.toLocaleString(locale === "ja" ? "ja-JP" : "en-US"));
}

// ── 見積もりフォームの機能チップ ──
export const companyFeatureIds = ["booking", "contact", "members", "crm", "payments", "multilingual", "news", "sales", "aiChat", "operations", "integrations", "other"] as const;
export type CompanyFeatureId = (typeof companyFeatureIds)[number];

/** 受付関数の既存の値（WEB_FEATURES）に当たるものだけ。それ以外は message の先頭の 1 行だけで伝える */
export const companyFeatureToWebFeature: Partial<Record<CompanyFeatureId, WebFeature>> = {
  booking: "booking",
  contact: "contact",
  news: "news",
  multilingual: "multilingual",
  other: "other",
};

/** 選んだチップから、受付関数の features[] を作る（並び順は WEB_FEATURES の順にそろえる必要はないが、重複は作らない） */
export function companyWebFeatures(selected: readonly CompanyFeatureId[]): WebFeature[] {
  const out: WebFeature[] = [];
  for (const id of companyFeatureIds) {
    if (!selected.includes(id)) continue;
    const f = companyFeatureToWebFeature[id];
    if (f && !out.includes(f)) out.push(f);
  }
  return out;
}

/** 希望機能の 1 行（例:「【希望機能】予約システム、決済機能」）。何も選ばなければ空文字 */
export function companyFeatureLine(selected: readonly CompanyFeatureId[], locale: Locale): string {
  const t = companyCopy(locale).form;
  const names = companyFeatureIds.filter((id) => selected.includes(id)).map((id) => t.features[id]);
  return names.length > 0 ? `${t.featureLinePrefix}${names.join(t.featureSep)}` : "";
}

/** 受付関数の message の上限（CONTACT_MESSAGE_MAX と同じ。tests/webCompany.test.mjs で確認） */
export const companyMessageTotalMax = 3000;
/** 希望機能の 1 行の最大の長さ（12 個すべてを選んだとき。日英の長いほう）＋改行 1 文字 */
export function companyFeatureLineMax(): number {
  return Math.max(...(["ja", "en"] as const).map((l) => companyFeatureLine(companyFeatureIds, l).length)) + 1;
}
/** 画面の「ご要望」の入力上限。先頭の 1 行の分だけ下げ、整形後も 3000 字に収まるようにする */
export function companyMessageInputMax(): number {
  return companyMessageTotalMax - companyFeatureLineMax();
}

/** 送信する message（先頭に希望機能の 1 行、その下にご要望） */
export function companyMessage(selected: readonly CompanyFeatureId[], text: string, locale: Locale): string {
  const line = companyFeatureLine(selected, locale);
  const body = text.trim();
  return [line, body].filter(Boolean).join("\n");
}

// ── 文言 ──
type CompanyCopy = {
  meta: { title: string; description: string };
  hero: { eyebrow: string; title: string; titleParts: readonly string[]; lead: string; badges: readonly string[]; estimate: string; guide: string };
  capabilities: { heading: string; lead: string; items: readonly { title: string; body: string }[]; note: string };
  price: { heading: string; label: string; custom: string; from: (yen: string) => string; body: string };
  works: { heading: string; lead: string; siteName: string; siteBody: string; creatorHeading: string; creatorName: string; creatorRole: string; creatorBody: string };
  flow: { heading: string; steps: readonly { title: string; body: string }[] };
  estimate: { heading: string; lead: string; guideLink: string };
  form: {
    featuresLegend: string;
    featuresHelp: string;
    features: Record<CompanyFeatureId, string>;
    featuresRow: string;
    featureLinePrefix: string;
    featureSep: string;
    purpose: string;
    purposePlaceholder: string;
    message: string;
    messagePlaceholder: string;
    note: string;
  };
  guide: {
    meta: { title: string; description: string };
    title: string;
    lead: string;
    print: string;
    printHelp: string;
    contactHeading: string;
    contactBody: string;
    back: string;
  };
  legal: { terms: string; commerce: string };
};

const ja: CompanyCopy = {
  meta: {
    title: "企業・事業者向けのホームページ制作",
    description: "STRAURA の企業・事業者向けホームページ制作。ホームページ制作から予約管理、業務の効率化、AI の導入まで、事業に必要な機能を組み合わせて構成をご提案します。個別にお見積もりします。",
  },
  hero: {
    eyebrow: "STRAURA ホームページ制作 企業・事業者向け",
    title: "ビジネスに合わせたWebサイトを。",
    titleParts: ["ビジネスに合わせた", "Webサイトを。"],
    lead: "ホームページ制作から予約管理、業務の効率化、AI の導入まで。事業に必要な機能を組み合わせて構成をご提案します。料金は構成を決めてから個別にお見積もりします。見積もりのご依頼に費用はかかりません。",
    badges: ["個別お見積もり", "見積もり無料", "送信しても料金は発生しません", "予約・決済・管理画面・6言語"],
    estimate: "見積もりを依頼する",
    guide: "サービス資料（印刷・PDF 保存用）",
  },
  capabilities: {
    heading: "STRAURA で動いている仕組みまで、対応します",
    lead: "最大で、このサイト（straura.jp）と同じ水準まで対応します。STRAURA に組み込んである仕組みは、次のとおりです。",
    items: [
      { title: "6 言語の表示", body: "日本語・英語・ドイツ語・フランス語・スペイン語・イタリア語。言語ごとの URL と、検索エンジン向けの設定を含みます。" },
      { title: "予約", body: "お客様が希望の日時を送り、事業者が確かめて確定する予約の受付です。" },
      { title: "カード決済", body: "Stripe を使ったクレジットカードのお支払いです。" },
      { title: "管理画面", body: "受け付けた内容・予約・お支払いを確かめ、返信するための画面です。" },
      { title: "フォームの受付と通知", body: "お問い合わせや申込を受け付けて記録し、管理する人に知らせます。" },
    ],
    note: "サーバーや外部サービス（決済・メールの配信など）の利用料と、公開後の運用費は別途かかります。",
  },
  price: {
    heading: "料金は、構成を決めてから個別に",
    label: "料金",
    custom: "個別お見積もり",
    from: (yen) => `目安：${yen}円〜`,
    body: "ご要望をうかがい、構成と金額をご提案します。お見積もりのご依頼に費用はかかりません。内容にご納得いただいてから、ご契約に進みます。サーバーや外部サービスの利用料と、公開後の運用費は別途かかります。",
  },
  works: {
    heading: "作っているのは、STRAURA を動かす担当者です",
    lead: "いまご紹介できるのは、STRAURA 自身のサイトです。お客様の案件ではなく、自社サイトの事例です。",
    siteName: "STRAURA（straura.jp）",
    siteBody: "楽譜と講師の検索、レッスンの予約、カード決済の仕組み、管理画面を備えたサイトです。日本語・英語など 6 言語で公開しています。",
    creatorHeading: "制作者",
    creatorName: "向山 有輝",
    creatorRole: "STRAURA 代表",
    creatorBody: "東京藝術大学音楽学部器楽科を卒業したヴァイオリニストです。2026年に STRAURA を設計・開発して公開し、いまも運用しています。ご相談から公開まで、同じ担当者が対応します。",
  },
  flow: {
    heading: "相談から公開まで、順番にご案内します",
    steps: [
      { title: "ご相談", body: "見積もりフォームから、必要な機能とご要望をお送りください。" },
      { title: "ヒアリング", body: "事業の内容と、いまの業務の進め方をうかがいます。" },
      { title: "お見積もり", body: "構成と金額、制作の期間をご提案します。" },
      { title: "ご契約", body: "内容にご納得いただいてから、ご契約に進みます。" },
      { title: "制作", body: "途中の画面を見ていただきながら作ります。" },
      { title: "公開", body: "公開の作業と、使い方のご説明をします。" },
    ],
  },
  estimate: {
    heading: "見積もりの依頼（無料）",
    lead: "必要な機能を選んで、わかる範囲でご記入ください。送信しても料金は発生しません。内容を確かめて、メールでご連絡します。",
    guideLink: "サービス資料を開く（印刷・PDF 保存用）",
  },
  form: {
    featuresLegend: "必要な機能",
    featuresHelp: "あてはまるものをすべて押してください。もう一度押すと外れます。",
    features: {
      booking: "予約システム",
      contact: "お問い合わせフォーム",
      members: "会員登録・ログイン",
      crm: "顧客管理",
      payments: "決済機能",
      multilingual: "多言語対応",
      news: "ブログ・お知らせ",
      sales: "商品・サービス販売",
      aiChat: "AIチャット",
      operations: "業務管理システム",
      integrations: "外部サービス連携",
      other: "その他",
    },
    featuresRow: "希望機能",
    featureLinePrefix: "【希望機能】",
    featureSep: "、",
    purpose: "事業の内容・Webサイトの目的",
    purposePlaceholder: "例: 整体院の予約受付、スクールの会員向けページ、商品の販売",
    message: "ご要望・ご質問",
    messagePlaceholder: "いまの業務で困っていること、参考にしたいサイト、公開したい時期など",
    note: "送信しても、料金は発生しません。お見積もりの内容をご確認のうえで、ご依頼いただけます。",
  },
  guide: {
    meta: {
      title: "サービス資料（企業・事業者向けホームページ制作）",
      description: "STRAURA の企業・事業者向けホームページ制作のサービス資料。印刷して PDF で保存できます。",
    },
    title: "STRAURA ホームページ制作 サービス資料",
    lead: "企業・事業者向けのホームページ制作のご案内です。",
    print: "印刷して PDF で保存",
    printHelp: "印刷の画面で、送信先に「PDF に保存」を選ぶと PDF になります。",
    contactHeading: "お見積もりのご依頼",
    contactBody: "次のページの見積もりフォームから受け付けています。",
    back: "企業・事業者向けのページに戻る",
  },
  legal: { terms: "ホームページ制作の利用規約", commerce: "特定商取引法に基づく表示" },
};

const en: CompanyCopy = {
  meta: {
    title: "Websites for companies and businesses",
    description: "Website production by STRAURA for companies and businesses: from the website itself to booking management, streamlined operations and AI adoption. Every project is quoted individually.",
  },
  hero: {
    eyebrow: "STRAURA website production for businesses",
    title: "A website built around your business.",
    titleParts: ["A website built", "around your business."],
    lead: "From the website itself to booking management, streamlined operations and AI adoption. We combine the features your business needs and propose a structure. Admin tasks that systems can handle are left to them, so you have more time for your core business.",
    badges: ["Individual quote", "Free estimate", "No charge for sending a request", "Booking, payments, admin, 6 languages"],
    estimate: "Request a quote",
    guide: "Service overview (printable, Japanese)",
  },
  capabilities: {
    heading: "Up to the systems running on STRAURA",
    lead: "Up to the same level as this site (straura.jp). These are the systems built into STRAURA:",
    items: [
      { title: "Six languages", body: "Japanese, English, German, French, Spanish and Italian, with a URL for each language and search-engine settings." },
      { title: "Booking", body: "Customers send the dates and times they would like, and the business checks and confirms them." },
      { title: "Card payments", body: "Credit card payments through Stripe." },
      { title: "Admin dashboard", body: "A screen for checking enquiries, bookings and payments, and replying to them." },
      { title: "Forms and notifications", body: "Enquiries and applications are received, recorded, and the person in charge is notified." },
    ],
    note: "Fees for servers and external services (payments, email delivery and so on) and running costs after launch are charged separately.",
  },
  price: {
    heading: "Quoted individually, once the plan is set",
    label: "Pricing",
    custom: "Quoted individually",
    from: (yen) => `From ¥${yen}`,
    body: "We listen to what you need and propose a structure and a price. Requesting a quote is free.",
  },
  works: {
    heading: "Built by the person who runs STRAURA",
    lead: "The example we can show today is STRAURA's own website. It is our own site, not a client project.",
    siteName: "STRAURA (straura.jp)",
    siteBody: "A site with score and teacher search, lesson booking, card payments and an admin dashboard, published in six languages including Japanese and English.",
    creatorHeading: "Built by",
    creatorName: "Yuki Mukoyama",
    creatorRole: "Founder of STRAURA",
    creatorBody: "A violinist who graduated from the Tokyo University of the Arts. He designed, built and launched STRAURA in 2026 and still runs it. The same person looks after your project from the first conversation to launch.",
  },
  flow: {
    heading: "From consultation to launch, step by step",
    steps: [
      { title: "Enquiry", body: "Send the features you need and your requests through the quote form." },
      { title: "Consultation call", body: "We learn about your business and how your work runs today." },
      { title: "Quote", body: "We propose a structure, a price and a schedule." },
      { title: "Contract", body: "We go ahead only once you are happy with the proposal." },
      { title: "Build", body: "You review the screens as we build them." },
      { title: "Launch", body: "We publish the site and show you how to use it." },
    ],
  },
  estimate: {
    heading: "Request a quote (free)",
    lead: "Choose the features you need and fill in what you can. We will review your request and reply by email.",
    guideLink: "Open the service overview (printable, Japanese)",
  },
  form: {
    featuresLegend: "Features you need",
    featuresHelp: "Tap everything that applies. Tap again to remove it.",
    features: {
      booking: "Booking system",
      contact: "Contact form",
      members: "Member sign-up and login",
      crm: "Customer management",
      payments: "Payments",
      multilingual: "Multiple languages",
      news: "Blog and news",
      sales: "Selling products or services",
      aiChat: "AI chat",
      operations: "Business management system",
      integrations: "Integration with other services",
      other: "Other",
    },
    featuresRow: "Requested features",
    featureLinePrefix: "[Requested features] ",
    featureSep: ", ",
    purpose: "Your business and the purpose of the website",
    purposePlaceholder: "e.g. online booking for a clinic, a members' area for a school, selling products",
    message: "Requests and questions",
    messagePlaceholder: "What slows your work down today, sites you like, when you would like to launch",
    note: "Sending this costs nothing. You can decide whether to go ahead after you have seen the quote.",
  },
  guide: {
    meta: {
      title: "Service overview (websites for businesses)",
      description: "A printable overview of STRAURA's website production for businesses.",
    },
    title: "STRAURA website production: service overview",
    lead: "An overview of website production for companies and businesses.",
    print: "Print or save as PDF",
    printHelp: "In the print dialog, choose “Save as PDF” as the destination.",
    contactHeading: "Request a quote",
    contactBody: "We accept requests through the quote form on this page:",
    back: "Back to the business page",
  },
  legal: { terms: "Terms for website production (Japanese)", commerce: "Specified Commercial Transactions Act notice" },
};

export function companyCopy(locale: Locale): CompanyCopy {
  return locale === "ja" ? ja : en;
}
