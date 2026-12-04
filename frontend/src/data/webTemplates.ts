// ホームページテンプレート販売ページのデータと文言（Web・AI 事業。docs/decisions/0006-web-templates-20261203.md）。
//
// 不変ルール:
//   - 販売開始フラグ（templateSales.open）は false で固定。本番の決済・有料 ZIP の安全な配布（優先度 C）が
//     整い、運営者が価格・規約を確認するまで、購入ボタンを押せる状態にしない（tests/webTemplates.test.mjs）
//   - 価格は仮。表示は「予定価格」とし、変更はこのファイルの templatePricing だけで行う
//   - 体験版（/template-demo/<id>/）は templates/ から postbuild で組み立てる。フォームは送信しない
//   - 未完成の機能を完成済みとして書かない（AI による更新は「編集・確認・公開の手順が要る」と明記する）
//   - 法人は未設立。法人格を名乗らない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

export const templateSalesPath = "/business/web/templates/";

/** 販売開始フラグ。false の間は購入ボタンの代わりに「販売準備中」とご相談の案内を出す */
export const templateSales = { open: false } as const;

/** 予定価格（円・税込み表記は未確定のため付けない）。海外向けの価格は未定 */
export const templatePricing = { template: 9800, withSupport: 29800 } as const;

export type TemplateId = "classic" | "modern" | "natural";
export const templateIds: readonly TemplateId[] = ["classic", "modern", "natural"];

/** 体験版の URL（basePath なし。リンクでは withBasePath を通す） */
export function demoPath(id: TemplateId): string {
  return `/template-demo/${id}/`;
}
export function previewImage(id: TemplateId): { src: string; width: number; height: number } {
  return { src: `/images/templates/${id}-preview.jpg`, width: 960, height: 600 };
}

type TemplateCopy = { name: string; tagline: string; for: string; features: readonly string[]; previewAlt: string };

type Copy = {
  meta: { title: string; description: string };
  hero: { eyebrow: string; title: string; lead: string; primary: string; secondary: string };
  status: string;
  templatesHeading: string;
  templatesLead: string;
  labels: { for: string; features: string; pages: string; demo: string; demoNote: string; consult: string; consultNote: string };
  pages: readonly string[];
  templates: Record<TemplateId, TemplateCopy>;
  flow: { heading: string; steps: readonly { title: string; body: string }[] };
  ai: { heading: string; lead: string; examplesHeading: string; examples: readonly string[]; how: readonly string[]; caution: string };
  support: { heading: string; lead: string; items: readonly string[]; note: string };
  pricing: {
    heading: string;
    provisional: string;
    plans: readonly { key: keyof typeof templatePricing; name: string; body: string; includes: readonly string[] }[];
    yen: (n: number) => string;
    extraHeading: string;
    extras: readonly string[];
    overseas: string;
  };
  consult: { heading: string; body: string; button: string };
  backToWeb: string;
};

const ja: Copy = {
  meta: {
    title: "音楽家のためのホームページテンプレート",
    description: "音楽家・音楽講師・個人教室のためのホームページテンプレート。3種類のデザインを無料で体験でき、購入後はAIへの指示で文章や料金を更新できます。",
  },
  hero: {
    eyebrow: "SONARIA Web・AI",
    title: "音楽家のホームページを、もっと手軽に。",
    lead: "好きなデザインを選んで、すぐにスタート。購入後はAIを使って、文章や写真、料金などを自分で更新できます。",
    primary: "制作デザインを無料で体験",
    secondary: "制作の相談・お見積もり",
  },
  status: "現在、販売の準備中です。体験版はどなたでもお試しいただけます。価格は予定です。",
  templatesHeading: "3つのデザイン",
  templatesLead: "どのテンプレートにも、ホーム・レッスン・ショップ・コンサート情報・お問い合わせの5ページが入っています。体験版では、予約フォームやカートを実際に操作できます。",
  labels: { for: "向いている業種・用途", features: "デザインの特徴", pages: "搭載ページ", demo: "体験版を見る", demoNote: "実際に操作できる見本です（無料・登録不要）", consult: "このデザインで制作を相談", consultNote: "見積もりのご相談です（料金は発生しません）" },
  pages: ["ホーム", "レッスン", "ショップ", "コンサート情報", "お問い合わせ"],
  templates: {
    classic: {
      name: "Classic",
      tagline: "上品で落ち着いた、正統派のデザイン",
      for: "クラシックの演奏家・音楽講師・個人音楽教室",
      features: ["アイボリーと白に、控えめなゴールド", "縦書きの見出しと五線の罫", "額装したような写真の見せ方"],
      previewAlt: "Classic テンプレートのトップページ。額装したヴァイオリンの写真と縦書きの見出し",
    },
    modern: {
      name: "Modern",
      tagline: "大胆な写真と、シャープな文字組み",
      for: "ソリスト・アーティスト・現代的な演奏家",
      features: ["白と黒だけのモノトーン", "画面いっぱいの白黒写真に大きな名前", "公演の日付を大きな数字で"],
      previewAlt: "Modern テンプレートのトップページ。白黒のホールの写真に大きな名前",
    },
    natural: {
      name: "Natural",
      tagline: "明るく、親しみやすい雰囲気",
      for: "初心者向けの音楽教室・個人レッスン・地域の教室",
      features: ["はちみつ色と日だまりの黄色", "やわらかい形の写真と丸いボタン", "安心感のある、わかりやすい画面"],
      previewAlt: "Natural テンプレートのトップページ。やわらかい形に切り抜いたレッスン室の写真と丸ゴシックの見出し",
    },
  },
  flow: {
    heading: "ご利用の流れ",
    steps: [
      { title: "デザインを選ぶ", body: "3つのデザインから、活動に合うものを選びます。" },
      { title: "体験版で試す", body: "5ページすべてを、実際に操作して確かめられます。" },
      { title: "購入・導入", body: "ご自身で設定するか、導入サポートをご利用ください。" },
      { title: "AIで更新する", body: "料金やコンサート情報の変更は、AIに頼んで更新できます。" },
    ],
  },
  ai: {
    heading: "購入したホームページは、AIへの指示で更新できます。",
    lead: "テンプレートには、ChatGPT や Claude に渡すための説明書と指示文の見本が付きます。内容は1つのファイルにまとまっているので、AIが安全に書き換えやすい作りです。",
    examplesHeading: "たとえば、こんな更新ができます",
    examples: ["レッスン料金を変更する", "自己紹介を書き換える", "新しいコンサートを掲載する", "写真を差し替える", "ショップの商品を追加する", "お知らせを更新する"],
    how: ["説明書とファイルをAIに渡し、変えたい内容を伝える", "AIが書き換えたファイルを受け取り、ブラウザで表示を確認する", "確認できたら、サーバーにアップロードして公開する"],
    caution: "AIとの会話だけで、自動で公開まで終わるわけではありません。お使いのサーバーやAIサービスに合わせて、ファイルの確認とアップロードの作業が必要です。",
  },
  support: {
    heading: "導入サポート（対面）",
    lead: "はじめてホームページを持つ方のために、対面で導入をお手伝いします。",
    items: ["テンプレートの初期設定", "サイト名・プロフィールの設定", "写真の差し替え", "レッスン情報などの入力", "ドメイン・サーバーの設定のお手伝い", "公開作業の補助", "AIを使った更新方法のご説明"],
    note: "オンラインでのサポートも準備しています。お住まいの地域によっては対面でのサポートができない場合があります。",
  },
  pricing: {
    heading: "予定価格",
    provisional: "価格は予定で、変更になる場合があります。現在は販売していません。",
    plans: [
      { key: "template", name: "テンプレート単体", body: "ご自身で設定・公開する方に。", includes: ["テンプレート1種（5ページ）", "更新用の説明書・AI向けの指示文", "サーバーへの公開手順書"] },
      { key: "withSupport", name: "対面導入サポート付き", body: "設定から公開まで、一緒に進めたい方に。", includes: ["テンプレート単体の内容すべて", "対面での初期設定と内容の入力", "公開作業と、AIでの更新方法のご説明"] },
    ],
    yen: (n) => `${n.toLocaleString("ja-JP")}円`,
    extraHeading: "別途かかる費用",
    extras: ["ドメイン・レンタルサーバーの費用", "AIサービスの利用料金（有料プランを使う場合）", "デザインの変更や機能の追加などの開発費用", "予約や問い合わせを実際に受け付けるための外部サービスの費用（体験版のフォームは送信されません）"],
    overseas: "海外からのご購入の価格・方法は未定です。",
  },
  consult: { heading: "制作のご相談・お見積もり", body: "体験版のデザインをもとに、配色・文章・写真・フォームなどをあなたの事業に合わせて制作します。まずは無料でご相談ください。", button: "制作の相談・お見積もり" },
  backToWeb: "Web・AI 事業のページへ",
};

const en: Copy = {
  meta: {
    title: "Website templates for musicians",
    description: "Website templates for musicians, music teachers and small studios. Try all three designs for free; after purchase, update text and prices by asking an AI assistant.",
  },
  hero: {
    eyebrow: "SONARIA Web & AI",
    title: "A website for musicians, made simple.",
    lead: "Pick a design and get started. After purchase, you can update text, photos and prices yourself with the help of AI.",
    primary: "Try the designs free",
    secondary: "Ask for a quote",
  },
  status: "We are preparing to launch. Anyone can try the demos. Prices are provisional.",
  templatesHeading: "Three designs",
  templatesLead: "Every template has five pages: Home, Lessons, Shop, Concerts and Contact. In the demos you can try the booking form and the cart for yourself.",
  labels: { for: "Best for", features: "Design highlights", pages: "Pages", demo: "View the demo", demoNote: "A working sample you can click through (free, no sign-up)", consult: "Ask about a site in this design", consultNote: "A request for a quote (no charge)" },
  pages: ["Home", "Lessons", "Shop", "Concerts", "Contact"],
  templates: {
    classic: {
      name: "Classic",
      tagline: "Elegant, calm and timeless",
      for: "Classical performers, music teachers and private studios",
      features: ["Ivory and white with a touch of gold", "Vertical headings and stave-line rules", "Photos presented like framed prints"],
      previewAlt: "Home page of the Classic template, with a framed violin photo and a vertical heading",
    },
    modern: {
      name: "Modern",
      tagline: "Bold photos, sharp typography",
      for: "Soloists, artists and contemporary performers",
      features: ["Strictly black and white", "Full-width monochrome photo with your name at full size", "Concert dates set in large figures"],
      previewAlt: "Home page of the Modern template, with a monochrome concert hall photo and a large name",
    },
    natural: {
      name: "Natural",
      tagline: "Bright, warm and welcoming",
      for: "Beginner-friendly music schools, private lessons and local studios",
      features: ["Honey and sunshine-yellow tones", "Softly shaped photos and rounded buttons", "Clear, reassuring layout"],
      previewAlt: "Home page of the Natural template, with a softly shaped lesson room photo and rounded headings",
    },
  },
  flow: {
    heading: "How it works",
    steps: [
      { title: "Choose a design", body: "Pick the one that suits your work." },
      { title: "Try the demo", body: "Click through all five pages and try every feature." },
      { title: "Buy and set up", body: "Set it up yourself, or book our setup support." },
      { title: "Update with AI", body: "Ask an AI assistant to change prices, concerts and more." },
    ],
  },
  ai: {
    heading: "Update your website by asking an AI assistant.",
    lead: "Each template comes with a guide and ready-made instructions for ChatGPT or Claude. All the content lives in a single file, so it is easy for an AI to edit safely.",
    examplesHeading: "For example, you can",
    examples: ["Change lesson prices", "Rewrite your biography", "Add a new concert", "Replace photos", "Add products to the shop", "Post an announcement"],
    how: ["Give the guide and the file to the AI and say what you want to change", "Take the edited file and check it in your browser", "Upload it to your server to publish"],
    caution: "Chatting with an AI does not publish your site automatically. Depending on your server and AI service, you will need to check the files and upload them yourself.",
  },
  support: {
    heading: "In-person setup support",
    lead: "If this is your first website, we can help you set it up in person.",
    items: ["Initial setup of the template", "Site name and biography", "Replacing photos", "Entering lesson details", "Help with domain and server settings", "Help with publishing", "How to update the site with AI"],
    note: "Online support is in preparation. In-person support may not be available in every area.",
  },
  pricing: {
    heading: "Planned prices",
    provisional: "Prices are provisional and may change. The templates are not on sale yet.",
    plans: [
      { key: "template", name: "Template only", body: "For those who will set up and publish it themselves.", includes: ["One template (five pages)", "Update guide and AI instructions", "Publishing guide"] },
      { key: "withSupport", name: "With in-person setup", body: "For those who want help from setup to launch.", includes: ["Everything in Template only", "In-person setup and content entry", "Publishing and a walkthrough of AI updates"] },
    ],
    yen: (n) => `¥${n.toLocaleString("en-US")}`,
    extraHeading: "Costs not included",
    extras: ["Domain and web hosting", "AI service fees (if you use a paid plan)", "Custom design changes or new features", "Outside services needed to actually receive bookings and enquiries (forms in the demos send nothing)"],
    overseas: "Prices and purchase options for customers outside Japan have not been decided yet.",
  },
  consult: { heading: "Consultation and quote", body: "Starting from a demo design, we tailor the colours, text, photos and forms to your business. Ask us for a free quote.", button: "Ask for a quote" },
  backToWeb: "Back to Web & AI",
};

/**
 * SONARIA トップページの控えめな入口（日本語・英語のページだけ。Web 事業のページが日英だけのため）。
 * 音楽事業より目立たせない: ピックアップの下に、小さな 1 行の帯で置く
 */
export const homeWebEntry: Record<"ja" | "en", { text: string; button: string }> = {
  ja: { text: "音楽家・教室・お店のホームページ制作もお手伝いしています。", button: "ホームページ制作を無料体験" },
  en: { text: "We also design websites for musicians, studios and small businesses.", button: "Try our website designs free" },
};

export function templateCopy(locale: Locale): Copy {
  return locale === "ja" ? ja : en;
}
