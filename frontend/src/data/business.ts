// Web 事業・業務DX 事業の紹介ページのデータと文言（統合マスター仕様 PR #93 §1・§6・§7、監査報告書 Phase 1-b・1-c）。
//
// 不変ルール:
//   - STRAURA の主役は音楽事業。Web/DX はメインナビに出さず、管理人プロフィールとフッターからだけ入る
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
    lead: "STRAURA は音楽事業を中心に運営しています。あわせて、小規模事業者向けの Web 事業と業務DX 事業に取り組んでいます。",
    music: {
      heading: "音楽事業",
      body: "楽譜ライブラリ・講師検索・レッスン・録音・演奏依頼・コミュニティなど、STRAURA の中心となる事業です。",
      link: "STRAURA のトップへ",
    },
    web: {
      heading: "Web・AI 事業",
      body: "3つのデザインから制作し、公開後はご自身で更新できる「AI対応ホームページ制作パッケージ」を、相談フォームから受け付けています。AI の活用支援・予約システムはご相談のみです。",
      link: "ホームページ制作について",
    },
    dx: {
      heading: "業務DX 事業",
      body: "シフトの希望集めなど、日々の事務を仕組みにする商品を開発しています。",
      link: "業務DX 事業について",
    },
    notice: "ホームページ制作は、相談フォームからご相談を受け付けています（お支払いはヒアリングのあと、クレジットカードで）。予約システム・業務DX 事業の商品は、販売の準備が整うまで、お申し込み・ご購入・ご契約は受け付けていません。",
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
    lead: "STRAURA is first and foremost a music service. Alongside it, we work on web and business-automation services for small businesses.",
    music: {
      heading: "Music",
      body: "The core of STRAURA: the score library, teacher directory, lessons, recording, performance requests and community.",
      link: "Go to the STRAURA home page",
    },
    web: {
      heading: "Web & AI",
      body: "Our AI-ready website package: we build your site from one of three designs, and you can update it yourself after launch. Requests are taken through the consultation form. AI adoption support and the booking system are enquiries only.",
      link: "About the website service",
    },
    dx: {
      heading: "Business automation",
      body: "Tools that turn everyday admin, such as collecting shift requests, into a simple system. Currently in development.",
      link: "About business automation",
    },
    notice: "Website requests are taken through the consultation form (you pay by credit card after the hearing). Orders, purchases and contracts for the booking system and business-automation products will not be accepted until each product is ready for sale.",
  },
  dx: {
    title: "Business automation",
    lead: "We turn the everyday admin of small businesses into simple systems, one piece at a time.",
  },
};

export function businessCopy(locale: Locale): BusinessCopy {
  return businessLocale(locale) === "ja" ? ja : en;
}
