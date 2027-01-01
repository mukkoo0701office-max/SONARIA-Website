// Web 事業・業務DX 事業の紹介ページのデータと文言（統合マスター仕様 PR #93 §1・§6・§7、監査報告書 Phase 1-b・1-c）。
//
// 不変ルール:
//   - STRAURA の主役は音楽事業。Web/DX はメインナビ（headerNav）に出さない
//     例外: ホームページ制作・AI導入は 2026-12-22 の運営者の決定（docs/decisions/0023）で、トップのスライドに 1 枚載せる（音楽のサービスより後ろ）
//   - 紹介ページは日本語・英語だけ。他の言語では英語のページへ案内する
//   - 未完成の商品は売らない。下の商品一覧（予約システム・シフト希望管理など）に購入・申し込み・決済・契約の導線を作らない
//   - 「販売中」への変更には、必須テストの合格・運営者の承認・価格／規約／サポート条件の確認が要る。
//     Phase 1 では販売を許す仕組み自体を持たないので、販売中・販売準備にはしない（tests/business.test.mjs で固定）
//   - 例外: ホームページ制作（/business/web/ 以下）は 2026-12-10 の運営者の決定（docs/decisions/0013）で販売ページに置き換えた。
//     入口（/business/web/）・個人向け（personal）・企業・事業者向け（company）の文言は data/webSales.ts・data/webCompany.ts が持ち、
//     このファイルの商品一覧には含めない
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
  // 2026-12-10 の整理: 入口（web）の下に、個人向け（personal）と企業・事業者向け（company）を置く。sitemap・言語の切り替え・hreflang に自動で入る
  personal: "/business/web/personal/",
  company: "/business/web/company/",
  // 2026-12-13（claude-hub Issue #177）: Web・AI 顧問の販売ページと、広告の案内ページ
  advisory: "/business/web/advisory/",
  ads: "/business/web/ads/",
  dx: "/business/dx/",
} as const;

export type BusinessUnit = "web" | "dx";

// 商品の状態（PR #93 §1 の 6 段階）
export const productStatuses = ["concept", "development", "testing", "prelaunch", "selling", "stopped"] as const;
export type ProductStatus = (typeof productStatuses)[number];

export type ProductId = "booking" | "shift-requests";

export type BusinessProduct = {
  id: ProductId;
  unit: BusinessUnit;
  status: ProductStatus;
  /** 体験版の場所（frontend/public/ の下の静的ファイル。Next のページではない）。体験版は売る導線ではない */
  demoPath?: string;
};

// 運営者の決定（2026-12-01）: 3 商品とも「開発中」。シフト希望管理は飲食店に限定しない
// 2026-12-10（docs/decisions/0013）: ホームページテンプレートの商品はホームページ制作（販売ページ）に置き換えたため、一覧から外した
export const businessProducts: readonly BusinessProduct[] = [
  { id: "booking", unit: "web", status: "development" },
  // 2026-12-13（docs/decisions/0017）: 体験版を /demo/shift/ に置き、ここから入れる。状態は開発中のまま。売る導線は作らない
  { id: "shift-requests", unit: "dx", status: "development", demoPath: "/demo/shift/" },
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

// demo は体験版（BusinessProduct の demoPath）がある商品だけに書く。ボタンの文言と一言の説明
type ProductCopy = { name: string; description: string; demo?: { button: string; note: string } };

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
    booking: {
      name: "予約システム",
      description: "お客様が希望の日時を送り、事業者が承認すると確定のメールが届く予約の仕組みです。料金・予約の時間・メールの文面は、事業者が設定できるようにする予定です。",
    },
    "shift-requests": {
      name: "シフト希望管理",
      description: "スタッフがカレンダーで希望の日付と時間帯を提出し、管理者が必要な人数と希望を見ながらシフトを作る仕組みです。確定したシフトは、スタッフが Web で確認できます。",
      demo: {
        button: "体験版を開く",
        note: "店長とスタッフの両方の画面を、ブラウザだけで試せます。入力した内容は、お使いのブラウザの中だけに保存されます。",
      },
    },
  },
  index: {
    title: "事業紹介",
    lead: "STRAURA は音楽事業を中心に運営しています。あわせて、小規模事業者向けのホームページ制作と、業務DX 事業の準備をしています。",
    music: {
      heading: "音楽事業",
      body: "楽譜ライブラリ・講師検索・レッスン・録音・演奏依頼・コミュニティなど、STRAURA の中心となる事業です。",
      link: "STRAURA のトップへ",
    },
    web: {
      heading: "ホームページ制作",
      body: "個人向けには、3つのデザインから選ぶ、1 回払いの買い切りのホームページ制作を受け付けています。企業・事業者向けには、予約や決済などの機能を組み合わせた制作を、個別にお見積もりします。",
      link: "ホームページ制作について",
    },
    dx: {
      heading: "業務DX 事業",
      body: "シフトの希望集めなど、日々の事務を仕組みにする商品を開発しています。",
      link: "業務DX 事業について",
    },
    notice: "業務DX 事業の商品と予約システムは、販売の準備が整うまで、お申し込み・ご購入・ご契約は受け付けていません。ホームページ制作のお申し込みは、ホームページ制作のページで受け付けています。",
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
    booking: {
      name: "Booking system",
      description: "Customers send the dates and times they would like, and a confirmation email goes out once the business approves. Businesses will be able to set their own prices, booking hours and email wording.",
    },
    "shift-requests": {
      name: "Shift request management",
      description: "Staff pick the dates and time slots they can work on a calendar, and the manager builds the rota from the staffing needs and those requests. Staff can view confirmed shifts on the web.",
      demo: {
        button: "Try the demo",
        note: "Try both the manager's and the staff screens right in your browser. Anything you enter is saved only in your browser.",
      },
    },
  },
  index: {
    title: "Our businesses",
    lead: "STRAURA is first and foremost a music service. Alongside it, we offer website production for small businesses and are preparing business-automation services.",
    music: {
      heading: "Music",
      body: "The core of STRAURA: the score library, teacher directory, lessons, recording, performance requests and community.",
      link: "Go to the STRAURA home page",
    },
    web: {
      heading: "Website production",
      body: "For individuals, a one-price website built from three designs (applications in Japanese only). For companies and businesses, websites with booking, card transactions and other features, quoted individually.",
      link: "About website production",
    },
    dx: {
      heading: "Business automation",
      body: "Tools that turn everyday admin, such as collecting shift requests, into a simple system. Currently in development.",
      link: "About business automation",
    },
    notice: "Orders, purchases and contracts for business-automation products and the booking system will not be accepted until each product is ready for sale. Website production applications are accepted on the website production page (in Japanese).",
  },
  dx: {
    title: "Business automation",
    lead: "We turn the everyday admin of small businesses into simple systems, one piece at a time.",
  },
};

export function businessCopy(locale: Locale): BusinessCopy {
  return businessLocale(locale) === "ja" ? ja : en;
}
