// ホームページ制作の相談・見積もり依頼フォーム（docs/decisions/0007-web-consult-20261204.md）。日本語・英語だけ。
//
// 受付はお問い合わせと同じ受付関数（kind = "contact", topic = "web"）・管理画面の「案件」・管理人への通知を使う。
// 新しい案件管理は作らない。見積もりの相談であり、購入・決済はここで確定しない。
// 注: 選択肢の値は受付関数の検証（supabase/functions/_shared/validate.ts の WEB_*）と同じにする（tests/webConsult.test.mjs）
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

export const webConsultPath = "/business/web/consult/";

export const webConsultTemplates = ["classic", "modern", "natural", "undecided"] as const;
export type WebConsultTemplate = (typeof webConsultTemplates)[number];
export const webFeatures = ["booking", "contact", "news", "gallery", "sns", "multilingual", "other"] as const;
export type WebFeature = (typeof webFeatures)[number];
// 申込の内容（2026-12-05 運営者の決定）: テンプレート＋説明書（9,800 円）／対面サポート付き（19,800 円）／オーダーメイド（見積もり）。
// 金額は data/webTemplates.ts の templatePricing を表示に使う（ここには持たない）
export const webPlans = ["template", "support", "custom", "undecided"] as const;
export type WebPlan = (typeof webPlans)[number];
/** よくあるカスタマイズ（選んでもらうと要望を書きやすい） */
export const webCustomItems = ["colors", "photos", "pages", "writing", "forms", "domain", "other"] as const;
export type WebCustomItem = (typeof webCustomItems)[number];
export const webDeadlines = ["", "within1m", "within3m", "within6m", "undecided"] as const;
export type WebDeadline = (typeof webDeadlines)[number];
export const webBudgets = ["", "under100k", "100k_300k", "300k_500k", "over500k", "undecided"] as const;
export type WebBudget = (typeof webBudgets)[number];
/** どこから来たか（体験版・比較ページ・Web 事業ページ・トップ・お問い合わせ）。分析と対応の参考 */
export const webFrom = ["demo", "compare", "web", "home", "contact"] as const;
export type WebFrom = (typeof webFrom)[number];

export const webLimits = { business: 100, phone: 30, purpose: 300, customization: 2000, message: 3000 } as const;

/** 相談フォームへのリンク（テンプレートを選んだ状態で開く） */
export function consultHref(localizedConsultPath: string, template?: WebConsultTemplate, from?: WebFrom): string {
  const q = new URLSearchParams();
  if (template && template !== "undecided") q.set("template", template);
  if (from) q.set("from", from);
  const s = q.toString();
  return s ? `${localizedConsultPath}?${s}` : localizedConsultPath;
}

/** URL の ?template= / ?from= を、許可した値のときだけ読む（外から渡された値をそのまま信用しない） */
export function readConsultQuery(search: string): { template: WebConsultTemplate | null; from: WebFrom | null } {
  const q = new URLSearchParams(search);
  const t = q.get("template") ?? "";
  const f = q.get("from") ?? "";
  return {
    template: (webConsultTemplates as readonly string[]).includes(t) ? (t as WebConsultTemplate) : null,
    from: (webFrom as readonly string[]).includes(f) ? (f as WebFrom) : null,
  };
}

type Copy = {
  meta: { title: string; description: string };
  title: string;
  lead: string;
  notice: string;
  template: { heading: string; change: string; options: Record<WebConsultTemplate, string>; notes: Record<WebConsultTemplate, string>; demo: string };
  plan: { heading: string; options: Record<WebPlan, string>; notes: Record<WebPlan, string>; priceNote: string; yen: (n: number) => string; quote: string };
  project: {
    heading: string;
    purpose: string;
    purposePlaceholder: string;
    features: string;
    featuresHelp: string;
    featureOptions: Record<WebFeature, string>;
    customItems: string;
    customItemsHelp: string;
    customItemOptions: Record<WebCustomItem, string>;
    customization: string;
    customizationHelp: readonly string[];
    customizationPlaceholder: string;
  };
  details: { summary: string; deadline: string; deadlineOptions: Record<Exclude<WebDeadline, "">, string>; budget: string; budgetOptions: Record<Exclude<WebBudget, "">, string>; message: string; messagePlaceholder: string; choose: string };
  contact: { heading: string; business: string; phone: string; phoneHelp: string };
  review: string;
  submit: string;
  note: string;
  confirmHeading: string;
  confirmLead: string;
  sentTitle: string;
  sentBody: string;
  errors: { phone: string };
  back: string;
};

const ja: Copy = {
  meta: {
    title: "ホームページ制作のご相談・お見積もり",
    description: "STRAURA のホームページ制作のご相談・お見積もり依頼。体験版のデザインをもとに、ご希望に合わせてカスタマイズします。",
  },
  title: "ホームページ制作のご相談・お見積もり",
  lead: "体験版のデザインをもとに、あなたのお店や事業に合わせたホームページをお届けします。わかる範囲でご記入ください。内容を確認して、メールでご連絡します。",
  notice: "この時点では、ご購入・お支払いは確定しません。内容を確認したうえで、お支払い方法やお見積もりをメールでご案内します。",
  template: {
    heading: "希望のデザイン",
    change: "デザインを変える",
    options: { classic: "Classic", modern: "Modern", natural: "Natural", undecided: "まだ決めていない" },
    notes: {
      classic: "上品で落ち着いた、正統派のデザイン",
      modern: "大胆な写真と、シャープな文字組み",
      natural: "明るく、親しみやすい雰囲気",
      undecided: "ご相談のうえで決められます",
    },
    demo: "体験版を見る",
  },
  plan: {
    heading: "ご希望のプラン",
    options: { template: "テンプレート＋説明書", support: "対面サポート付き", custom: "オーダーメイド", undecided: "相談して決めたい" },
    notes: {
      template: "テンプレートのデータと、設定・更新の説明書（AI を使った更新方法を含む）をお渡しします。",
      support: "テンプレート＋説明書に加えて、対面で細かなカスタマイズを行い、AI などの使い方をレクチャーします。",
      custom: "デザインや機能を、ご希望に合わせて個別に制作します。お見積もりをお送りします。",
      undecided: "ご要望をうかがって、合うプランをご提案します。",
    },
    priceNote: "料金は予定です。ドメイン・サーバーの費用、AI サービスの利用料金は別途かかります。",
    yen: (n) => `${n.toLocaleString("ja-JP")}円`,
    quote: "お見積もり",
  },
  project: {
    heading: "制作の内容",
    purpose: "ホームページの用途・業種",
    purposePlaceholder: "例: ピアノ教室の生徒募集、カフェの紹介、演奏活動の告知",
    features: "必要な機能",
    featuresHelp: "あてはまるものをすべて選んでください。",
    featureOptions: { booking: "予約フォーム", contact: "問い合わせフォーム", news: "お知らせ・ブログ", gallery: "ギャラリー", sns: "SNS との連携", multilingual: "多言語対応", other: "その他" },
    customItems: "変えたいところ",
    customItemsHelp: "あてはまるものを選んでください。選ばなくてもかまいません。",
    customItemOptions: { colors: "色・フォント", photos: "写真の差し替え", pages: "ページの追加・削除", writing: "文章づくり", forms: "予約・問い合わせフォーム", domain: "ドメイン・公開の設定", other: "その他" },
    customization: "カスタマイズのご希望・備考",
    customizationHelp: ["箇条書きや、思いついた順で大丈夫です。", "参考にしたいサイトの URL や、使いたい写真・ロゴがあれば教えてください。", "「ここが分からない」「これはできる？」といったご質問も、ここに書いてください。"],
    customizationPlaceholder: "例:\n・色を教室のロゴに合わせて緑にしたい\n・レッスン料金の表に「兄弟割引」を入れたい\n・先生の写真を3枚に増やしたい\n・インスタグラムの投稿を載せられる？",
  },
  details: {
    summary: "納期・予算・そのほかの要望（任意）",
    deadline: "希望の納期",
    deadlineOptions: { within1m: "1か月以内", within3m: "3か月以内", within6m: "半年以内", undecided: "決まっていない" },
    budget: "予算の目安",
    budgetOptions: { under100k: "10万円未満", "100k_300k": "10万〜30万円", "300k_500k": "30万〜50万円", over500k: "50万円以上", undecided: "相談して決めたい" },
    message: "そのほかの要望",
    messagePlaceholder: "参考にしたいサイト、公開したい時期の理由など",
    choose: "選択してください",
  },
  contact: { heading: "連絡先", business: "屋号・事業名", phone: "電話番号", phoneHelp: "お電話でのご連絡を希望される場合だけ" },
  review: "入力内容を確認する",
  submit: "この内容で相談する",
  note: "送信しても、料金は発生しません。お見積もりの内容をご確認のうえで、制作をご依頼いただけます。",
  confirmHeading: "入力内容の確認",
  confirmLead: "この内容で相談を送ります。見積もりの相談で、ご購入・お支払いは確定しません。",
  sentTitle: "ご相談を受け付けました",
  sentBody: "ありがとうございます。内容を確認し、お見積もりやご質問をメールでお送りします。",
  errors: { phone: "電話番号を数字で入力してください。" },
  back: "テンプレートの比較に戻る",
};

const en: Copy = {
  meta: {
    title: "Website design and build: consultation and quote",
    description: "Ask STRAURA for a quote on a website. We start from one of the demo designs and tailor it to your business.",
  },
  title: "Website consultation and quote",
  lead: "We deliver a website for your business, starting from one of the demo designs. Fill in what you can and we will get back to you by email.",
  notice: "Nothing is purchased or paid for at this stage. After reviewing your request, we will email you how to pay or a quote.",
  template: {
    heading: "Preferred design",
    change: "Change design",
    options: { classic: "Classic", modern: "Modern", natural: "Natural", undecided: "Not decided yet" },
    notes: {
      classic: "Elegant, calm and timeless",
      modern: "Bold photos, sharp typography",
      natural: "Bright, warm and welcoming",
      undecided: "We can decide together",
    },
    demo: "View the demo",
  },
  plan: {
    heading: "Plan",
    options: { template: "Template + guide", support: "With in-person support", custom: "Custom-made", undecided: "Not sure yet" },
    notes: {
      template: "You receive the template files and a guide to setting up and updating your site, including how to update it with AI.",
      support: "Everything in Template + guide, plus in-person customisation and a lesson on using AI and other tools.",
      custom: "Design and features made to order. We will send you a quote.",
      undecided: "Tell us what you need and we will suggest a plan.",
    },
    priceNote: "Prices are provisional. Domain and hosting costs and AI service fees are not included.",
    yen: (n) => `¥${n.toLocaleString("en-US")}`,
    quote: "Quote",
  },
  project: {
    heading: "About the website",
    purpose: "Purpose and type of business",
    purposePlaceholder: "e.g. finding students for a piano studio, introducing a café, promoting concerts",
    features: "Features you need",
    featuresHelp: "Choose all that apply.",
    featureOptions: { booking: "Booking form", contact: "Contact form", news: "News or blog", gallery: "Gallery", sns: "Social media links", multilingual: "Multiple languages", other: "Other" },
    customItems: "What you would like to change",
    customItemsHelp: "Choose any that apply (optional).",
    customItemOptions: { colors: "Colours and fonts", photos: "Replacing photos", pages: "Adding or removing pages", writing: "Writing the text", forms: "Booking and contact forms", domain: "Domain and publishing", other: "Other" },
    customization: "Customisation requests and notes",
    customizationHelp: ["Bullet points or rough notes are fine.", "Share links to sites you like, or photos and logos you want to use.", "Questions such as \"Is this possible?\" are welcome here too."],
    customizationPlaceholder: "e.g.\n- Change the colours to match our logo\n- Add a sibling discount to the price table\n- Show three teacher photos\n- Can we show our Instagram posts?",
  },
  details: {
    summary: "Timing, budget and other requests (optional)",
    deadline: "Preferred timing",
    deadlineOptions: { within1m: "Within 1 month", within3m: "Within 3 months", within6m: "Within 6 months", undecided: "Not decided" },
    budget: "Budget",
    budgetOptions: { under100k: "Under ¥100,000", "100k_300k": "¥100,000–300,000", "300k_500k": "¥300,000–500,000", over500k: "Over ¥500,000", undecided: "Happy to discuss" },
    message: "Other requests",
    messagePlaceholder: "Sites you like, reasons for your timing, and so on",
    choose: "Please choose",
  },
  contact: { heading: "Your details", business: "Business name", phone: "Phone", phoneHelp: "Only if you would like us to call you" },
  review: "Review",
  submit: "Send my request",
  note: "Sending this costs nothing. You can decide whether to go ahead after you have seen the quote.",
  confirmHeading: "Review your request",
  confirmLead: "We will send this request. It is a request for a quote; nothing is purchased or paid for.",
  sentTitle: "Request received",
  sentBody: "Thank you. We will review your request and email you a quote or any questions.",
  errors: { phone: "Please enter a phone number using digits." },
  back: "Back to the template comparison",
};

export function webConsultCopy(locale: Locale): Copy {
  return locale === "ja" ? ja : en;
}
