// ホームページ制作で選べる 3 つのデザインの比較ページ（/business/web/templates/）のデータと文言（docs/decisions/0006 → 0013 で役割を変更）。
//
// 不変ルール:
//   - 2026-12-10（docs/decisions/0013）: テンプレートのファイル販売（9,800 円）と対面サポート付き（19,800 円）は廃止。
//     このページは「AI対応ホームページ制作パッケージ」で選べる 3 つのデザインの比較ページとして残す（10 §10.1）。
//     料金・含まれるものは販売ページ（/business/web/、data/webPackage.ts）だけに書き、ここに価格を持たない
//   - 販売開始フラグ（templateSales.open）は false で固定。テンプレートのファイルを単体で売る導線を作らない（tests/webTemplates.test.mjs）
//   - 体験版（/template-demo/<id>/）は templates/ から postbuild で組み立てる。フォームは送信しない
//   - 未完成の機能を完成済みとして書かない（AI による更新は「編集・確認・公開の手順が要る」と明記する）
//   - 法人は未設立。法人格を名乗らない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

export const templateSalesPath = "/business/web/templates/";

/** テンプレートのファイル単体の販売フラグ。0013 で単体販売を廃止したため false のまま */
export const templateSales = { open: false } as const;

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
  service: { heading: string; body: string; button: string; consult: string };
};

const ja: Copy = {
  meta: {
    title: "3つのデザインの比較（ホームページ制作）",
    description: "AI対応ホームページ制作パッケージで選べる3つのデザイン（Classic・Modern・Natural）を比べられます。体験版は無料・登録不要です。",
  },
  hero: {
    eyebrow: "STRAURA ホームページ制作",
    title: "3つのデザインを比べる",
    lead: "AI対応ホームページ制作パッケージでは、この3つのデザインから1つを選んで制作します。体験版で、実際に操作して確かめられます。",
    primary: "体験版を比べる",
    secondary: "料金と含まれるものを見る",
  },
  status: "体験版はどなたでも無料でお試しいただけます。体験版のフォームは送信されません。",
  templatesHeading: "3つのデザイン",
  templatesLead: "どのデザインにも、ホーム・レッスン・ショップ・コンサート情報・お問い合わせの5ページが入っています。体験版では、予約フォームやカートを実際に操作できます。",
  labels: { for: "向いている業種・用途", features: "デザインの特徴", pages: "搭載ページ", demo: "体験版を見る", demoNote: "実際に操作できる見本です（無料・登録不要）", consult: "このデザインで相談する", consultNote: "送信しても料金は発生しません" },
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
    heading: "制作の流れ",
    steps: [
      { title: "デザインを選ぶ", body: "3つのデザインから、活動に合うものを選びます。" },
      { title: "体験版で試す", body: "5ページすべてを、実際に操作して確かめられます。" },
      { title: "相談する", body: "相談フォームからご希望をお送りください。内容を確認してご連絡します。" },
      { title: "制作と公開", body: "ヒアリングとお支払いのあと、制作から公開までを支援します。" },
    ],
  },
  ai: {
    heading: "公開後は、AIに相談して更新できます。",
    lead: "納品するホームページには、ChatGPT や Claude に読ませる指示書が付きます。内容は1つのファイルにまとまっているので、AIに相談しながら直しやすい作りです。",
    examplesHeading: "たとえば、こんな更新ができます",
    examples: ["レッスン料金を変更する", "自己紹介を書き換える", "新しいコンサートを掲載する", "写真を差し替える", "ショップの商品を追加する", "お知らせを更新する"],
    how: ["指示書と直したいファイルを、無料の ChatGPT や Claude に読ませ、変えたい内容を伝える", "AIが作った変更案を確かめ、GitHub の画面でファイルに貼り付けて保存する", "保存すると、Cloudflare が新しい内容で公開し直す"],
    caution: "AIとの会話だけで、自動で公開まで終わるわけではありません。変更を GitHub に反映する操作は、ご自身で行います。",
  },
  service: {
    heading: "料金と含まれるもの",
    body: "料金、パッケージに含まれるもの、お申し込みの流れは、ホームページ制作のページでご案内しています。",
    button: "ホームページ制作のページへ",
    consult: "相談フォームへ",
  },
};

const en: Copy = {
  meta: {
    title: "Compare the three designs (website service)",
    description: "Compare the three designs (Classic, Modern and Natural) available in our AI-ready website package. The demos are free, with no sign-up.",
  },
  hero: {
    eyebrow: "STRAURA website service",
    title: "Compare the three designs",
    lead: "In our AI-ready website package, we build your site from one of these three designs. Click through the demos to try them for yourself.",
    primary: "Compare the demos",
    secondary: "See the price and what is included",
  },
  status: "Anyone can try the demos for free. Forms in the demos send nothing.",
  templatesHeading: "Three designs",
  templatesLead: "Every design has five pages: Home, Lessons, Shop, Concerts and Contact. In the demos you can try the booking form and the cart for yourself.",
  labels: { for: "Best for", features: "Design highlights", pages: "Pages", demo: "View the demo", demoNote: "A working sample you can click through (free, no sign-up)", consult: "Ask about this design", consultNote: "Sending the form costs nothing" },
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
      { title: "Get in touch", body: "Send your request through the consultation form and we will reply." },
      { title: "Build and launch", body: "After the hearing and payment, we build your site and help you launch it." },
    ],
  },
  ai: {
    heading: "After launch, update your site with help from AI.",
    lead: "Your site comes with instructions for ChatGPT or Claude to read. All the content lives in a single file, so it is easy to change with an AI assistant's help.",
    examplesHeading: "For example, you can",
    examples: ["Change lesson prices", "Rewrite your biography", "Add a new concert", "Replace photos", "Add products to the shop", "Post an announcement"],
    how: ["Give the instructions and the file you want to change to the free version of ChatGPT or Claude, and say what you want to change", "Check the changes the AI suggests, then paste them into the file on the GitHub website and save", "Once saved, Cloudflare republishes your site with the new content"],
    caution: "Chatting with an AI does not publish your site automatically. You make the change on GitHub yourself.",
  },
  service: {
    heading: "Price and what is included",
    body: "The price, what the package includes and how to order are explained on the website service page.",
    button: "Go to the website service page",
    consult: "Go to the consultation form",
  },
};

export function templateCopy(locale: Locale): Copy {
  return locale === "ja" ? ja : en;
}
