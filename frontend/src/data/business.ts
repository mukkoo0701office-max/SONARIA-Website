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
export const businessProducts: readonly BusinessProduct[] = [
  { id: "homepage-template", unit: "web", status: "development" },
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
  web: { title: string; lead: string; achievementsHeading: string; achievements: readonly { name: string; body: string }[] };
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
      heading: "Web 事業",
      body: "小規模事業者向けのホームページと予約システムを開発しています。",
      link: "Web 事業について",
    },
    dx: {
      heading: "業務DX 事業",
      body: "シフトの希望集めなど、日々の事務を仕組みにする商品を開発しています。",
      link: "業務DX 事業について",
    },
    notice: "Web 事業・業務DX 事業の商品はすべて開発中です。完成して販売の準備が整うまで、お申し込み・ご購入・ご契約は受け付けていません。",
  },
  web: {
    title: "Web 事業",
    lead: "小規模事業者向けに、ホームページと予約システムを開発しています。",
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
      heading: "Web",
      body: "Websites and a booking system for small businesses, currently in development.",
      link: "About the web business",
    },
    dx: {
      heading: "Business automation",
      body: "Tools that turn everyday admin, such as collecting shift requests, into a simple system. Currently in development.",
      link: "About business automation",
    },
    notice: "All web and business-automation products are in development. Orders, purchases and contracts will not be accepted until a product is finished and ready for sale.",
  },
  web: {
    title: "Web",
    lead: "We are developing websites and a booking system for small businesses.",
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
