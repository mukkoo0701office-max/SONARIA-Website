// Web 事業・業務DX 事業の紹介ページのデータと文言（統合マスター仕様 PR #93 §1・§6・§7、監査報告書 Phase 1-b・1-c）。
//
// 不変ルール:
//   - SONARIA の主役は音楽事業。Web/DX はメインナビに出さず、管理人プロフィールとフッターからだけ入る
//   - 紹介ページは日本語・英語だけ。他の言語では英語のページへ案内する
//   - 未完成の商品は売らない。購入・申し込み・決済・契約の導線を作らない（受付は一般のご相談だけ）
//   - 「販売中」への変更には、必須テストの合格・運営者の承認・価格／規約／サポート条件の確認が要る。
//     Phase 1 では販売を許す仕組み自体を持たないので、販売中・販売準備にはしない（tests/business.test.mjs で固定）
//   - 法人は未設立。「株式会社」などと名乗らない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

export const businessLocales = ["ja", "en"] as const satisfies readonly Locale[];
export type BusinessLocale = (typeof businessLocales)[number];

/** 日本語・英語以外の言語では英語のページへ案内する */
export function businessLocale(locale: Locale): BusinessLocale {
  return locale === "ja" ? "ja" : "en";
}

export const businessPaths = {
  index: "/business/",
  web: "/business/web/",
  dx: "/business/dx/",
} as const;

export type BusinessUnit = "web" | "dx";

// 商品の状態（PR #93 §1 の 6 段階）
export const productStatuses = ["concept", "development", "testing", "prelaunch", "selling", "stopped"] as const;
export type ProductStatus = (typeof productStatuses)[number];

export type ProductId = "homepage-template" | "booking" | "shift-requests";

export type BusinessProduct = {
  id: ProductId;
  unit: BusinessUnit;
  status: ProductStatus;
};

// 運営者の決定（2026-12-01）: 3 商品とも「開発中」。シフト希望管理は飲食店に限定しない
// 2026-12-03（docs/decisions/0006）: ホームページテンプレートは体験版を公開したので「テスト中」。販売はまだしない
export const businessProducts: readonly BusinessProduct[] = [
  { id: "homepage-template", unit: "web", status: "testing" },
  { id: "booking", unit: "web", status: "development" },
  { id: "shift-requests", unit: "dx", status: "development" },
];

/**
 * 購入・申し込みの導線を出してよいか。Phase 1 では常に false。
 * 販売の承認（テスト合格・運営者の承認・価格と規約の確認）を記録する仕組みは Phase 5 で作る。
 * それまでは状態が何であっても売らない
 */
export function isPurchasable(product: BusinessProduct): false {
  void product;
  return false;
}

type ProductCopy = { name: string; description: string };

type BusinessCopy = {
  statusLabel: string;
  status: Record<ProductStatus, string>;
  notForSale: string;
  productsHeading: string;
  consult: { heading: string; body: string; button: string };
  backToProfile: string;
  products: Record<ProductId, ProductCopy>;
  index: {
    title: string;
    lead: string;
    music: { heading: string; body: string; link: string };
    web: { heading: string; body: string; link: string };
    dx: { heading: string; body: string; link: string };
    notice: string;
  };
  web: {
    title: string;
    lead: string;
    // Web・AI 事業の 3 本柱（docs/decisions/0006）。A のテンプレートだけ販売ページ（体験版）へ進める。B・C は紹介とご相談だけ
    // ページ上部の入口（体験版の比較ページへ）。2026-12-03 指示書: 「制作デザインを無料で体験」をページ上部に
    trial: { body: string; button: string; consult: string };
    servicesHeading: string;
    services: readonly { id: "templates" | "ai" | "custom"; name: string; body: string; link: string | null }[];
    achievementsHeading: string;
    achievements: readonly { name: string; body: string }[];
  };
  dx: { title: string; lead: string };
};

const ja: BusinessCopy = {
  statusLabel: "状態",
  status: {
    concept: "構想",
    development: "開発中",
    testing: "テスト中",
    prelaunch: "販売準備中",
    selling: "販売中",
    stopped: "停止中",
  },
  notForSale: "現在、お申し込み・ご購入・ご契約は受け付けていません。",
  productsHeading: "開発中の商品",
  consult: {
    heading: "ご相談",
    body: "導入や開発についてのご相談は、お問い合わせページからお寄せください。",
    button: "お問い合わせ",
  },
  backToProfile: "管理人について",
  products: {
    "homepage-template": {
      name: "ホームページテンプレート",
      description: "テンプレートをもとに、事業に合わせたホームページを用意する仕組みです。",
    },
    booking: {
      name: "予約システム",
      description: "お客さまが希望の日時を送り、事業者が承認すると確定のメールが届く予約の仕組みです。料金・予約の時間・メールの文面は、事業者が設定できるようにする予定です。",
    },
    "shift-requests": {
      name: "シフト希望管理",
      description: "スタッフがカレンダーで希望の日付と時間帯を提出し、管理者が必要な人数と希望を見ながらシフトを作る仕組みです。確定したシフトは、スタッフが Web で確認できるようにする予定です。",
    },
  },
  index: {
    title: "事業紹介",
    lead: "SONARIA は音楽事業を中心に運営しています。あわせて、小規模事業者向けの Web 事業と業務DX 事業を準備しています。",
    music: {
      heading: "音楽事業",
      body: "楽譜ライブラリ・講師検索・レッスン・録音・演奏依頼・コミュニティなど、SONARIA の中心となる事業です。",
      link: "SONARIA のトップへ",
    },
    web: {
      heading: "Web・AI 事業",
      body: "音楽家向けのホームページテンプレート、AI の活用支援、オーダーメイドの Web 制作を準備しています。",
      link: "Web・AI 事業について",
    },
    dx: {
      heading: "業務DX 事業",
      body: "シフトの希望集めなど、日々の事務を仕組みにする商品を開発しています。",
      link: "業務DX 事業について",
    },
    notice: "Web・AI 事業・業務DX 事業の商品は、販売の準備が整うまで、お申し込み・ご購入・ご契約は受け付けていません。ホームページテンプレートは体験版をお試しいただけます。",
  },
  web: {
    title: "Web・AI 事業",
    lead: "音楽家・音楽講師・個人教室をはじめとする小規模事業者のために、ホームページとAIの活用をお手伝いします。",
    trial: { body: "3種類のデザインを、実際に操作して比べられます。気に入ったデザインをもとに、制作のご相談ができます。", button: "制作デザインを無料で体験", consult: "制作の相談・お見積もり" },
    servicesHeading: "サービス",
    services: [
      { id: "templates", name: "ホームページテンプレート", body: "完成済みのデザインを選んで、自分のホームページとして使えます。購入前に、3種類すべてを無料で体験できます（販売準備中）。", link: "テンプレートを見る・無料で体験する" },
      { id: "ai", name: "AI 導入・活用サポート", body: "文章づくり、ホームページの更新、事務作業の効率化など、AIを仕事に取り入れるお手伝いをします。現在はご相談のみ受け付けています。", link: null },
      { id: "custom", name: "オーダーメイドの Web 制作", body: "個人事業主・音楽教室などのための、個別のホームページ制作です。体験版のデザインをもとにしたカスタマイズにも対応します。", link: "制作の相談・お見積もり" },
    ],
    achievementsHeading: "技術開発の実績",
    achievements: [
      { name: "SONARIA（このサイト）", body: "楽譜の検索、レッスンの予約、管理画面、Apple カレンダーとの連携などを開発し、運用しています。" },
      { name: "iOS 音楽アプリ", body: "メトロノーム・チューナー・スケール練習などのアプリを開発しています。" },
    ],
  },
  dx: {
    title: "業務DX 事業",
    lead: "小規模事業者の日々の事務を、必要な部分から仕組みにします。",
  },
};

const en: BusinessCopy = {
  statusLabel: "Status",
  status: {
    concept: "Concept",
    development: "In development",
    testing: "Testing",
    prelaunch: "Preparing for launch",
    selling: "Available",
    stopped: "Discontinued",
  },
  notForSale: "Orders, purchases and contracts are not available yet.",
  productsHeading: "Products in development",
  consult: {
    heading: "Get in touch",
    body: "For questions about using or developing these products, please use the contact page.",
    button: "Contact",
  },
  backToProfile: "About the curator",
  products: {
    "homepage-template": {
      name: "Website templates",
      description: "A way to set up a website for your business, starting from a template.",
    },
    booking: {
      name: "Booking system",
      description: "Customers send the dates and times they would like, and a confirmation email goes out once the business approves. Businesses will be able to set their own prices, booking hours and email wording.",
    },
    "shift-requests": {
      name: "Shift request management",
      description: "Staff pick the dates and time slots they can work on a calendar, and the manager builds the rota from the staffing needs and those requests. Staff will be able to view confirmed shifts on the web.",
    },
  },
  index: {
    title: "Our businesses",
    lead: "SONARIA is first and foremost a music service. Alongside it, we are preparing web and business-automation services for small businesses.",
    music: {
      heading: "Music",
      body: "The core of SONARIA: the score library, teacher directory, lessons, recording, performance requests and community.",
      link: "Go to the SONARIA home page",
    },
    web: {
      heading: "Web & AI",
      body: "Website templates for musicians, AI adoption support and custom websites, in preparation.",
      link: "About Web & AI",
    },
    dx: {
      heading: "Business automation",
      body: "Tools that turn everyday admin, such as collecting shift requests, into a simple system. Currently in development.",
      link: "About business automation",
    },
    notice: "Orders, purchases and contracts for Web & AI and business-automation products will not be accepted until each product is ready for sale. You can already try the website template demos.",
  },
  web: {
    title: "Web & AI",
    lead: "We help musicians, music teachers, small studios and other small businesses with their websites and with putting AI to work.",
    trial: { body: "Click through three working designs and compare them. Then ask us to build your site from the one you like.", button: "Try the designs free", consult: "Ask for a quote" },
    servicesHeading: "Services",
    services: [
      { id: "templates", name: "Website templates", body: "Choose a finished design and use it as your own website. Try all three for free before you buy (coming soon).", link: "See the templates and try them free" },
      { id: "ai", name: "AI adoption support", body: "Help with bringing AI into your work: writing, updating your website and streamlining admin. Enquiries only for now.", link: null },
      { id: "custom", name: "Custom websites", body: "Made-to-order websites for sole traders, music studios and more, including sites tailored from our demo designs.", link: "Ask for a quote" },
    ],
    achievementsHeading: "Development work",
    achievements: [
      { name: "SONARIA (this site)", body: "Score search, lesson booking, an admin dashboard and Apple Calendar sync, developed and run in-house." },
      { name: "iOS music apps", body: "Apps including a metronome, a tuner and a scale trainer." },
    ],
  },
  dx: {
    title: "Business automation",
    lead: "We turn the everyday admin of small businesses into simple systems, one piece at a time.",
  },
};

export function businessCopy(locale: Locale): BusinessCopy {
  return businessLocale(locale) === "ja" ? ja : en;
}
