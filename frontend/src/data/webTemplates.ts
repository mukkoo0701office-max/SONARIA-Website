// ホームページのデザイン 3 種類の比較ページ（/business/web/templates/）のデータと文言。
// 2026-12-10（docs/decisions/0013）: テンプレートのファイル販売をやめ、制作と初期サポートを含む 1 つのサービスにした。
// 2026-12-10 の整理: 比較ページは個人向けのページ（/business/web/personal/#designs）に統合し、旧 URL は転送だけにした。
// いまこのファイルは、3 つのデザインの名前・特徴・画像（個人向けのページの、横にめくって選ぶ所）と、旧 URL（templateSalesPath）を持つ。
//
// 不変ルール:
//   - 旧プラン（テンプレート＋説明書 9,800 円・対面サポート付き 19,800 円）の価格・文言を出さない（0013）
//   - 料金はここに持たない（正本はデータベース。表示は data/webSales.ts と販売ページ）
//   - 体験版のリンクは、そのデザインで作った対象別の見本サイト（/sample-site/<名前>/。web-kit/samples/ から postbuild で組み立てる。
//     実際の制作と同じ部品で動く。架空の内容・noindex・フォームは送信しない）へ向ける（2026-12-21 向山さんの指示）。
//     旧体験版（/template-demo/<id>/。templates/ から組み立て）は、外からのリンクのために組み立てだけ残す
//   - 未完成の機能を完成済みとして書かない（AI による更新は「編集・確認・公開の手順が要る」と明記する）
//   - 法人は未設立。法人格を名乗らない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

/** 旧ページ（転送だけ。scripts/cloudflare.mjs・templates/page.tsx） */
export const templateSalesPath = "/business/web/templates/";

export type TemplateId = "classic" | "modern" | "natural";
export const templateIds: readonly TemplateId[] = ["classic", "modern", "natural"];

/** デザインごとの見本サイト（web-kit/samples/ の名前）。見本はそれぞれこのデザインで作っている */
export const sampleSiteOf: Record<TemplateId, string> = { classic: "shop", modern: "artist", natural: "school" };

/** 体験版（見本サイト）の URL（basePath なし。リンクでは withBasePath を通す） */
export function demoPath(id: TemplateId): string {
  return `/sample-site/${sampleSiteOf[id]}/`;
}
export function previewImage(id: TemplateId): { src: string; width: number; height: number } {
  return { src: `/images/templates/${id}-preview.jpg`, width: 960, height: 600 };
}

/** スマホ幅で見せる、見本サイトのスマホの画面（assets/photos/build_design_slides.py で切り出す） */
export function phoneImage(id: TemplateId): { src: string; width: number; height: number } {
  return { src: `/images/templates/${id}-phone.jpg`, width: 720, height: 1080 };
}
/** デザインを選ぶ小窓の画像（同上） */
export function thumbImage(id: TemplateId): { src: string; width: number; height: number } {
  return { src: `/images/templates/${id}-thumb.jpg`, width: 360, height: 270 };
}

type TemplateCopy = { name: string; /** 見本の業種（小窓の 2 行目） */ kind: string; tagline: string; for: string; sample: string; features: readonly string[]; previewAlt: string };

type Copy = {
  meta: { title: string; description: string };
  hero: { eyebrow: string; title: string; lead: string; primary: string; secondary: string };
  note: string;
  templatesHeading: string;
  templatesLead: string;
  labels: { for: string; features: string; pages: string; demo: string; demoNote: string; apply: string; applyNote: string };
  carousel: { carousel: string; prev: string; next: string };
  pages: readonly string[];
  templates: Record<TemplateId, TemplateCopy>;
  ai: { heading: string; lead: string; examplesHeading: string; examples: readonly string[]; how: readonly string[]; caution: string };
  sales: { heading: string; body: string; button: string };
  backToWeb: string;
};

const ja: Copy = {
  meta: {
    title: "ホームページのデザインを比べる",
    description: "STRAURA のホームページ制作で選べる 3 つのデザイン。体験版を実際に操作して比べられます。",
  },
  hero: {
    eyebrow: "STRAURA ホームページ制作",
    title: "3つのデザインを、実際に操作して比べる。",
    lead: "どのデザインも体験版で試せます。気に入ったデザインをもとに、制作から公開までをお手伝いします。",
    primary: "体験版を比べる",
    secondary: "ホームページ制作の料金とお申し込み",
  },
  note: "料金・お申し込み・含まれる内容は、ホームページ制作のページでご案内しています。",
  templatesHeading: "3つのデザイン",
  templatesLead: "体験版には、ホーム・レッスン・ショップ・コンサート情報・お問い合わせの5ページが入っています。予約フォームやカートも操作できます（送信はされません）。",
  labels: { for: "向いている業種・用途", features: "デザインの特徴", pages: "体験版のページ", demo: "体験版を見る", demoNote: "実際に操作できる見本です（無料・登録不要）", apply: "このデザインで申し込む", applyNote: "送信すると仮受付になります。お支払いはヒアリングのあとです。" },
  carousel: { carousel: "ホームページのデザイン", prev: "前のデザイン", next: "次のデザイン" },
  pages: ["ホーム", "レッスン", "ショップ", "コンサート情報", "お問い合わせ"],
  templates: {
    classic: {
      name: "Classic",
      kind: "楽器店・工房",
      tagline: "上品で落ち着いた、正統派のデザイン",
      for: "クラシックの演奏家・音楽講師・楽器店・工房",
      sample: "見本：楽器店・工房のホームページ（架空）",
      features: ["アイボリーと白に、控えめなゴールド", "細い罫線と、余白を広くとった落ち着いた配置", "左に見出し、右に写真のカタログのような見せ方"],
      previewAlt: "Classic で作った見本（楽器店・工房）のトップページ。左に大きな見出し、右に明るい試弾室のピアノの写真",
    },
    modern: {
      name: "Modern",
      kind: "音楽家",
      tagline: "大胆な写真と、シャープな文字組み",
      for: "ソリスト・アーティスト・現代的な演奏家",
      sample: "見本：若手の音楽家のホームページ（架空）",
      features: ["白と黒だけのモノトーン", "画面いっぱいの白黒写真に大きな名前", "公演の日付を大きな数字で"],
      previewAlt: "Modern で作った見本（若手の音楽家）のトップページ。白黒のホールの写真に、画面いっぱいの名前",
    },
    natural: {
      name: "Natural",
      kind: "音楽教室",
      tagline: "明るく、親しみやすい雰囲気",
      for: "初心者向けの音楽教室・個人レッスン・地域の教室",
      sample: "見本：音楽教室・講師のホームページ（架空）",
      features: ["はちみつ色と日だまりの黄色", "やわらかい形の写真と丸いボタン", "安心感のある、わかりやすい画面"],
      previewAlt: "Natural で作った見本（音楽教室・講師）のトップページ。丸く切り抜いたピアノを弾く手元の写真と、中央寄せの見出し",
    },
  },
  ai: {
    heading: "納品したホームページは、AIへの指示で更新できます。",
    lead: "更新の手順書と、ChatGPT や Claude に渡す指示文の見本をお渡しします。文章・料金・写真は1つのファイルにまとまっているので、AIが安全に書き換えやすい作りです。",
    examplesHeading: "たとえば、こんな更新ができます",
    examples: ["レッスン料金を変更する", "自己紹介を書き換える", "新しいコンサートを掲載する", "写真を差し替える", "ショップの商品を追加する", "お知らせを更新する"],
    how: ["手順書とファイルをAIに渡し、変えたい内容を伝える", "AIが書き換えたファイルを受け取り、ブラウザで表示を確認する", "確認できたら、手順書に沿って公開する"],
    caution: "AIとの会話だけで、自動で公開まで終わるわけではありません。ファイルの確認と、公開の作業が必要です。",
  },
  sales: { heading: "料金とお申し込み", body: "制作・公開の支援・修正 1 回・アドバイス 1 回を含む 1 つのサービスです。先着のキャンペーン価格があります。", button: "ホームページ制作のページへ" },
  backToWeb: "ホームページ制作のページへ",
};

const en: Copy = {
  meta: {
    title: "Compare our website designs",
    description: "The three designs available for STRAURA website production. Try each demo and compare them.",
  },
  hero: {
    eyebrow: "STRAURA website production",
    title: "Click through three designs and compare them.",
    lead: "Every design has a working demo. We build your website from the one you like and help you publish it.",
    primary: "Compare the demos",
    secondary: "About website production",
  },
  note: "Applications are accepted in Japanese only. For a custom website, ask us for a quote.",
  templatesHeading: "Three designs",
  templatesLead: "Each demo has five pages: Home, Lessons, Shop, Concerts and Contact. You can try the booking form and the cart (nothing is sent).",
  labels: { for: "Best for", features: "Design highlights", pages: "Demo pages", demo: "View the demo", demoNote: "A working sample you can click through (free, no sign-up)", apply: "Ask about a site in this design", applyNote: "A request for a quote (no charge)" },
  carousel: { carousel: "Website designs", prev: "Previous design", next: "Next design" },
  pages: ["Home", "Lessons", "Shop", "Concerts", "Contact"],
  templates: {
    classic: {
      name: "Classic",
      kind: "Shop & workshop",
      tagline: "Elegant, calm and timeless",
      for: "Classical performers, music teachers, instrument shops and workshops",
      sample: "Sample: a piano shop and workshop (fictional, in Japanese)",
      features: ["Ivory and white with a touch of gold", "Fine rules and a calm, spacious layout", "Heading on the left, photo on the right, like a catalogue"],
      previewAlt: "Home page of the Classic sample (a piano shop and workshop), with a large heading and a bright piano room photo",
    },
    modern: {
      name: "Modern",
      kind: "Musician",
      tagline: "Bold photos, sharp typography",
      for: "Soloists, artists and contemporary performers",
      sample: "Sample: a young musician (fictional, in Japanese)",
      features: ["Strictly black and white", "Full-width monochrome photo with your name at full size", "Concert dates set in large figures"],
      previewAlt: "Home page of the Modern sample (a young musician), with a monochrome concert hall photo and a full-width name",
    },
    natural: {
      name: "Natural",
      kind: "Music school",
      tagline: "Bright, warm and welcoming",
      for: "Beginner-friendly music schools, private lessons and local studios",
      sample: "Sample: a music school and teacher (fictional, in Japanese)",
      features: ["Honey and sunshine-yellow tones", "Softly shaped photos and rounded buttons", "Clear, reassuring layout"],
      previewAlt: "Home page of the Natural sample (a music school), with a round photo of hands at the piano and a centred heading",
    },
  },
  ai: {
    heading: "Update your finished website by asking an AI assistant.",
    lead: "You receive an update guide and ready-made instructions for ChatGPT or Claude. Text, prices and photos live in a single file, so it is easy for an AI to edit safely.",
    examplesHeading: "For example, you can",
    examples: ["Change lesson prices", "Rewrite your biography", "Add a new concert", "Replace photos", "Add products to the shop", "Post an announcement"],
    how: ["Give the guide and the file to the AI and say what you want to change", "Take the edited file and check it in your browser", "Publish it by following the guide"],
    caution: "Chatting with an AI does not publish your site automatically. You still need to check the files and publish them.",
  },
  sales: { heading: "Prices and applications", body: "One service covering the build, help with publishing, one round of revisions and one advice session. Applications are accepted in Japanese only.", button: "About website production" },
  backToWeb: "About website production",
};

export function templateCopy(locale: Locale): Copy {
  return locale === "ja" ? ja : en;
}
