// ホームページ制作の「事前の質問フォーム」の選択肢と文言（docs/web-business/12-questionnaire.md・決定 0018）。
// 選択肢の値と上限は supabase/functions/_shared/webQuestions.ts（サーバーの検査）と同じにする（tests/webQuestions.test.mjs で確認）。
// 日本語だけ（申込フォームと同じ。0013 #6）。有料の更新サポートには触れない [提案]
import { webApplyPath } from "@/data/webSales";

/** 質問フォームのページ（申込の下。日本語だけ） */
export const webQuestionsPath = `${webApplyPath}questions/`;

// ── 選択肢（サーバーと同じ値） ─────────────────────────────
export const wqPeriods = ["morning", "afternoon", "evening"] as const;
export const wqMethods = ["video", "phone"] as const;
export const wqMainActions = ["contact", "booking", "line", "discord", "phone", "other"] as const;
export const wqPageText = ["ready", "partial", "write"] as const;
export const wqShowHide = ["show", "hide"] as const;
export const wqAddress = ["hide", "area", "full"] as const;
export const wqYesNoUndecided = ["yes", "no", "undecided"] as const;
export const wqHighlights = ["qualifications", "achievements", "testimonials", "portraits"] as const;
export const wqLogo = ["have", "none", "want"] as const;
export const wqPhotos = ["plenty", "some", "none"] as const;
export const wqBooking = ["none", "external", "custom"] as const;
export const wqSns = ["instagram", "x", "line", "youtube", "facebook", "tiktok", "other"] as const;
export const wqFormTo = ["same", "other"] as const;
export const wqDomainStatus = ["have", "new", "unknown"] as const;
export const wqAccount = ["yes", "no", "unknown"] as const;
export const wqAdvice = ["call", "video", "inperson"] as const;

export const wqLimits = {
  slotsMin: 1,
  slotsMax: 3,
  pagesMin: 1,
  pagesMax: 5,
  siteName: 60,
  audience: 200,
  pageTitle: 40,
  accent: 30,
  domain: 253,
  adviceArea: 40,
  notes: 1000,
  slotDaysAhead: 180,
} as const;

export type WqPeriod = (typeof wqPeriods)[number];
export type WqAnswers = {
  hearing: { slots: { date: string; period: WqPeriod }[]; method: (typeof wqMethods)[number] };
  site: { name?: string; sameAsBusiness?: true; audience: string; mainAction: (typeof wqMainActions)[number] };
  pages: { title: string; text: (typeof wqPageText)[number] }[];
  publicContact: { email: (typeof wqShowHide)[number]; phone: (typeof wqShowHide)[number]; address: (typeof wqAddress)[number] };
  showHours?: (typeof wqYesNoUndecided)[number];
  showPrices?: (typeof wqYesNoUndecided)[number];
  highlights?: (typeof wqHighlights)[number][];
  logo: (typeof wqLogo)[number];
  photos: { own: (typeof wqPhotos)[number]; faces: boolean };
  accent?: string;
  booking: (typeof wqBooking)[number];
  sns?: (typeof wqSns)[number][];
  formTo?: (typeof wqFormTo)[number];
  domain: { status: (typeof wqDomainStatus)[number]; name?: string };
  accounts: { github: (typeof wqAccount)[number]; cloudflare: (typeof wqAccount)[number] };
  advice?: { method: (typeof wqAdvice)[number]; area?: string };
  notes?: string;
};

/** リンクの合言葉（43 字の base64url）。サーバーと同じ形 */
export const wqKeyPattern = /^[A-Za-z0-9_-]{43}$/;

/** URL のハッシュ（#t=…）から合言葉を読む。形の違うものは null */
export function readQuestionsKey(hash: string): string | null {
  const m = /^#?t=([^&]*)/.exec(hash);
  if (!m) return null;
  return wqKeyPattern.test(m[1]) ? m[1] : null;
}

/** 確認用ビルドの見本（#t=demo など）。本番のビルドでは使わない */
export const wqDemoKeys = ["demo", "demo-answered", "demo-readonly", "demo-closed"] as const;
export type WqDemoKey = (typeof wqDemoKeys)[number];
export function readDemoKey(hash: string): WqDemoKey | null {
  const m = /^#?t=([^&]*)/.exec(hash);
  return m && (wqDemoKeys as readonly string[]).includes(m[1]) ? (m[1] as WqDemoKey) : null;
}

/** 日本時間の今日（YYYY-MM-DD） */
export function wqToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
}
export function wqAddDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 見本の回答（確認用ビルドの画面・管理画面のデモ）。架空の内容 */
export function wqDemoAnswers(today: string = wqToday()): WqAnswers {
  return {
    hearing: { slots: [{ date: wqAddDays(today, 5), period: "afternoon" }, { date: wqAddDays(today, 6), period: "evening" }], method: "video" },
    site: { sameAsBusiness: true, audience: "近所の小学生と、その保護者（デモ）", mainAction: "contact" },
    pages: [
      { title: "トップ", text: "partial" },
      { title: "レッスンのご案内", text: "ready" },
      { title: "講師紹介", text: "write" },
    ],
    publicContact: { email: "show", phone: "hide", address: "area" },
    showHours: "yes",
    showPrices: "undecided",
    highlights: ["qualifications", "testimonials"],
    logo: "none",
    photos: { own: "some", faces: false },
    accent: "default",
    booking: "external",
    sns: ["instagram", "line"],
    formTo: "same",
    domain: { status: "new" },
    accounts: { github: "no", cloudflare: "unknown" },
    advice: { method: "video" },
    notes: "体験レッスンの申し込みを増やしたいです。（デモ）",
  };
}

// ── 文言 ──────────────────────────────────────────────
export function webQuestionsCopy() {
  return wqJa;
}
export type WebQuestionsCopy = typeof wqJa;

const wqJa = {
  meta: {
    title: "事前の質問フォーム",
    description: "ホームページ制作のヒアリングの前にお答えいただく質問フォームです。",
  },
  title: "事前の質問フォーム",
  lead: "ヒアリングの前に、サイトに載せる内容をお聞きします。選ぶだけの質問が中心で、10 分ほどで終わります。",
  noSecrets: "パスワード・カード番号は書かないでください。住所・電話番号も、ここには書かなくて大丈夫です（載せるかどうかだけお聞きします）。",
  required: "必須",
  optional: "任意",
  state: {
    loading: "読み込んでいます…",
    noLink: "このページは、お申し込みの完了画面か、STRAURA からのメールにあるリンクから開いてください。",
    badLink: "リンクが正しくないか、新しいリンクに切り替わっています。最新のメールにあるリンクから開いてください。分からないときは、お問い合わせからご連絡ください。",
    closed: "このお申し込みの受付期間が終わっているため、質問フォームは開けません。",
    rateLimited: "短い時間に何度も開かれたため、いったん止めています。1 時間ほどおいてから、もう一度開いてください。",
    error: "読み込めませんでした。通信の状態を確かめて、もう一度お試しください。",
    notConnected: "ただいま質問フォームを使えません。お手数ですが、お問い合わせからご連絡ください。",
    retry: "もう一度読み込む",
    contact: "お問い合わせ",
  },
  receipt: (r: string) => `受付番号: ${r}`,
  answeredAt: (d: string) => `回答日時: ${d}`,
  answeredEditable: "回答をお預かりしています。お支払いの前までは、直して送り直せます。",
  readOnly: "お支払いが済み、正式な受付になったため、回答は読むだけになっています。変えたいところは、メールでお知らせください。",
  sections: {
    hearing: "ヒアリングの日時",
    site: "サイトについて",
    pages: "ページごとの文章",
    contact: "サイトに載せる連絡先",
    content: "載せる内容",
    look: "ロゴ・写真・色",
    features: "予約・SNS・フォーム",
    domain: "ドメインとアカウント",
    advice: "公開後のアドバイス",
    notes: "そのほか",
  },
  hearing: {
    slots: "ご希望の日時（3 つまで）",
    slotsHelp: (days: number) => `今日から ${days} 日以内の日を選んでください。`,
    date: (n: number) => `第 ${n} 希望の日付`,
    period: (n: number) => `第 ${n} 希望の時間帯`,
    periods: { morning: "午前（9〜12 時）", afternoon: "午後（12〜17 時）", evening: "夕方以降（17〜21 時）" } satisfies Record<WqPeriod, string>,
    add: "希望を足す",
    remove: "この希望を消す",
    past: "過ぎた日が残っています。新しい日を選び直してください。",
    method: "ヒアリングの方法",
    methods: { video: "ビデオ通話", phone: "電話" } satisfies Record<(typeof wqMethods)[number], string>,
  },
  site: {
    name: "サイトの名前",
    nameHelp: "お申し込みの事業者名と同じなら、下のチェックを入れてください。",
    sameAsBusiness: "事業者名と同じでよい",
    audience: "主に見てほしい人",
    audiencePlaceholder: "例: 近所の小学生と保護者／大人の初心者",
    mainAction: "いちばん押してほしいボタン",
    mainActions: { contact: "お問い合わせ", booking: "予約", line: "LINE の友だち追加", discord: "Discord への参加", phone: "電話をかける", other: "その他" } satisfies Record<(typeof wqMainActions)[number], string>,
  },
  pages: {
    legend: "ページと文章の用意（5 ページまで）",
    help: "お申し込みで書いたページの案をもとに、ページごとに文章の用意を選んでください。",
    title: (n: number) => `${n} ページ目の名前`,
    text: (n: number) => `${n} ページ目の文章`,
    texts: { ready: "用意できている", partial: "一部ある", write: "書いてほしい" } satisfies Record<(typeof wqPageText)[number], string>,
    add: "ページを足す",
    remove: "このページを消す",
  },
  publicContact: {
    help: "載せるかどうかだけお選びください。中身（住所・電話番号）はここには書きません。",
    email: "メールアドレス",
    phone: "電話番号",
    address: "住所",
    showHide: { show: "載せる", hide: "載せない" } satisfies Record<(typeof wqShowHide)[number], string>,
    addresses: { hide: "載せない", area: "市区町村まで", full: "番地まで" } satisfies Record<(typeof wqAddress)[number], string>,
  },
  content: {
    showHours: "営業時間・レッスンの時間",
    showPrices: "料金",
    yesNo: { yes: "載せる", no: "載せない", undecided: "まだ決めていない" } satisfies Record<(typeof wqYesNoUndecided)[number], string>,
    highlights: "載せたいもの",
    highlightOptions: { qualifications: "資格・経歴", achievements: "実績・受賞", testimonials: "お客さまの声", portraits: "ご本人の写真" } satisfies Record<(typeof wqHighlights)[number], string>,
  },
  look: {
    logo: "ロゴ",
    logos: { have: "ある", none: "ない（文字だけでよい）", want: "作ってほしい" } satisfies Record<(typeof wqLogo)[number], string>,
    logoNote: "ロゴの作成は標準の範囲に入らないため、ヒアリングでご相談します。",
    photos: "使える写真",
    photoOptions: { plenty: "たくさんある", some: "少しある", none: "ない" } satisfies Record<(typeof wqPhotos)[number], string>,
    faces: "人の顔が写った写真を載せたい",
    accent: "色の希望",
    accentDefault: "デザインのままでよい",
    accentCustom: "希望の色がある",
    accentPlaceholder: "例: 深い緑／ロゴの紺に合わせたい",
  },
  features: {
    booking: "予約",
    bookings: { none: "使わない", external: "いま使っている予約サービスにつなぐ", custom: "サイトの中で予約を受けたい" } satisfies Record<(typeof wqBooking)[number], string>,
    customNote: "サイトの中の予約は標準の範囲に入らないため、ヒアリングでご相談します。",
    sns: "サイトからつなぐ SNS",
    snsOptions: { instagram: "Instagram", x: "X", line: "LINE", youtube: "YouTube", facebook: "Facebook", tiktok: "TikTok", other: "その他" } satisfies Record<(typeof wqSns)[number], string>,
    formTo: "お問い合わせフォームの届け先",
    formTos: { same: "お申し込みのメールアドレス", other: "別のアドレス（ヒアリングでお聞きします）" } satisfies Record<(typeof wqFormTo)[number], string>,
  },
  domain: {
    status: "ドメイン（例: example.jp）",
    statuses: { have: "持っている", new: "新しく取りたい", unknown: "分からない" } satisfies Record<(typeof wqDomainStatus)[number], string>,
    name: "ドメイン名",
    nameHelp: "持っているもの、または取りたいものがあれば。",
    github: "GitHub のアカウント",
    cloudflare: "Cloudflare のアカウント",
    accounts: { yes: "ある", no: "ない", unknown: "分からない" } satisfies Record<(typeof wqAccount)[number], string>,
    accountsHelp: "無くても大丈夫です。作り方は画面を見ながらご案内します。",
  },
  advice: {
    method: "アドバイス（1 回）の方法",
    methods: { call: "電話", video: "ビデオ通話", inperson: "対面" } satisfies Record<(typeof wqAdvice)[number], string>,
    area: "対面の場合の地域",
    areaPlaceholder: "例: 横浜市",
  },
  notes: {
    label: "そのほか、伝えておきたいこと",
    help: "パスワード・カード番号は書かないでください。",
  },
  errors: {
    required: "選ぶか、入力してください。",
    slots: "希望の日時を 1 つ以上選んでください。",
    slotDate: "今日から 180 日以内の日付を選んでください。",
    duplicateSlot: "同じ日時が重なっています。",
    pages: "ページの名前を入れてください。",
    domain: "ドメインの形（例: example.jp）で入れてください。",
    fix: "入力の足りないところがあります。⚠ の付いた項目を見直してください。",
    send: "送れませんでした。通信の状態を確かめて、もう一度お試しください。",
    invalid: "送れない内容がありました。入力を見直してください。",
    locked: "お支払いが済み、正式な受付になったため、回答は直せなくなりました。変えたいところは、メールでお知らせください。",
  },
  submit: "回答を送る",
  update: "直した回答を送る",
  sending: "送っています…",
  saved: "回答を受け取りました。ありがとうございます。ヒアリングの日程は、メールでご連絡します。",
  savedAgain: "直した回答を受け取りました。",
  edit: "回答を直す",
  sameAsBusinessShown: "事業者名と同じ",
  none: "—",
  demoNote: "確認用の見本です（送信しても保存されません）。",
  // 申込の完了画面に出す案内（WebOrderForm）
  fromApply: {
    heading: "事前の質問フォーム",
    body: "ヒアリングの前に、次のリンクから質問フォームにお答えください。リンクはお客さまだけが開けるものです。ほかの方には共有しないでください。",
    open: "質問フォームを開く",
    copy: "リンクをコピー",
    copied: "コピーしました",
    mail: "このリンクは、最初のご連絡のメールにもお送りします。",
  },
} as const;

/** その人だけが開けるリンク（絶対 URL）。合言葉は URL のハッシュに置く（サーバーのログ・リファラーに残さない） */
export function webQuestionsLink(origin: string, localizedPathWithBase: string, key: string): string {
  return `${origin.replace(/\/$/, "")}${localizedPathWithBase}#t=${key}`;
}

// ── 回答を読みやすい表にする（お客さまの確認画面と管理画面で同じものを使う） ─────────────
// 管理画面はデータベースの回答（検査済み）をそのまま渡す。知らない値は値のまま出す（壊れない）
export type WqSummary = { section: string; rows: [string, string][] }[];

function fmtSlotDate(d: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${d}T00:00:00+09:00`));
}

export function summarizeWqAnswers(input: unknown, t: WebQuestionsCopy = wqJa): WqSummary {
  const a = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const o = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const pick = (map: Record<string, string>, v: unknown) => (typeof v === "string" ? (map[v] ?? v) : t.none);
  const list = (map: Record<string, string>, v: unknown) => (Array.isArray(v) && v.length ? v.map((x) => map[String(x)] ?? String(x)).join("・") : t.none);
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : t.none);

  const hearing = o(a.hearing);
  const slots = Array.isArray(hearing.slots) ? hearing.slots.map(o) : [];
  const site = o(a.site);
  const pages = Array.isArray(a.pages) ? a.pages.map(o) : [];
  const pc = o(a.publicContact);
  const photos = o(a.photos);
  const domain = o(a.domain);
  const accounts = o(a.accounts);
  const advice = o(a.advice);

  return [
    {
      section: t.sections.hearing,
      rows: [
        ...slots.map((s, i): [string, string] => [t.hearing.date(i + 1), `${fmtSlotDate(String(s.date ?? ""))} ${pick(t.hearing.periods, s.period)}`]),
        [t.hearing.method, pick(t.hearing.methods, hearing.method)],
      ],
    },
    {
      section: t.sections.site,
      rows: [
        [t.site.name, site.sameAsBusiness === true ? t.sameAsBusinessShown : text(site.name)],
        [t.site.audience, text(site.audience)],
        [t.site.mainAction, pick(t.site.mainActions, site.mainAction)],
      ],
    },
    { section: t.sections.pages, rows: pages.map((p): [string, string] => [text(p.title), pick(t.pages.texts, p.text)]) },
    {
      section: t.sections.contact,
      rows: [
        [t.publicContact.email, pick(t.publicContact.showHide, pc.email)],
        [t.publicContact.phone, pick(t.publicContact.showHide, pc.phone)],
        [t.publicContact.address, pick(t.publicContact.addresses, pc.address)],
      ],
    },
    {
      section: t.sections.content,
      rows: [
        [t.content.showHours, pick(t.content.yesNo, a.showHours)],
        [t.content.showPrices, pick(t.content.yesNo, a.showPrices)],
        [t.content.highlights, list(t.content.highlightOptions, a.highlights)],
      ],
    },
    {
      section: t.sections.look,
      rows: [
        [t.look.logo, pick(t.look.logos, a.logo)],
        [t.look.photos, pick(t.look.photoOptions, photos.own)],
        [t.look.faces, photos.faces === true ? "はい" : photos.faces === false ? "いいえ" : t.none],
        [t.look.accent, a.accent === "default" ? t.look.accentDefault : text(a.accent)],
      ],
    },
    {
      section: t.sections.features,
      rows: [
        [t.features.booking, pick(t.features.bookings, a.booking)],
        [t.features.sns, list(t.features.snsOptions, a.sns)],
        [t.features.formTo, pick(t.features.formTos, a.formTo)],
      ],
    },
    {
      section: t.sections.domain,
      rows: [
        [t.domain.status, pick(t.domain.statuses, domain.status)],
        [t.domain.name, text(domain.name)],
        [t.domain.github, pick(t.domain.accounts, accounts.github)],
        [t.domain.cloudflare, pick(t.domain.accounts, accounts.cloudflare)],
      ],
    },
    {
      section: t.sections.advice,
      rows: [
        [t.advice.method, pick(t.advice.methods, advice.method)],
        ...(typeof advice.area === "string" && advice.area ? [[t.advice.area, advice.area] as [string, string]] : []),
      ],
    },
    { section: t.sections.notes, rows: [[t.notes.label, text(a.notes)]] },
  ];
}

// ── 入力中の形（未選択を "" で持つ）と、送る形への変換（画面から切り離してテストする） ─────────────
type Opt<T extends string> = T | "";
export type WqDraft = {
  slots: { date: string; period: Opt<WqPeriod> }[];
  method: Opt<(typeof wqMethods)[number]>;
  siteName: string;
  sameAsBusiness: boolean;
  audience: string;
  mainAction: Opt<(typeof wqMainActions)[number]>;
  pages: { title: string; text: Opt<(typeof wqPageText)[number]> }[];
  pcEmail: Opt<(typeof wqShowHide)[number]>;
  pcPhone: Opt<(typeof wqShowHide)[number]>;
  pcAddress: Opt<(typeof wqAddress)[number]>;
  showHours: Opt<(typeof wqYesNoUndecided)[number]>;
  showPrices: Opt<(typeof wqYesNoUndecided)[number]>;
  highlights: (typeof wqHighlights)[number][];
  logo: Opt<(typeof wqLogo)[number]>;
  photosOwn: Opt<(typeof wqPhotos)[number]>;
  faces: boolean;
  accentMode: "" | "default" | "custom";
  accentText: string;
  booking: Opt<(typeof wqBooking)[number]>;
  sns: (typeof wqSns)[number][];
  formTo: Opt<(typeof wqFormTo)[number]>;
  domainStatus: Opt<(typeof wqDomainStatus)[number]>;
  domainName: string;
  github: Opt<(typeof wqAccount)[number]>;
  cloudflare: Opt<(typeof wqAccount)[number]>;
  adviceMethod: Opt<(typeof wqAdvice)[number]>;
  adviceArea: string;
  notes: string;
};

export function wqEmptyDraft(): WqDraft {
  return {
    slots: [{ date: "", period: "" }],
    method: "",
    siteName: "",
    sameAsBusiness: false,
    audience: "",
    mainAction: "",
    pages: [{ title: "", text: "" }],
    pcEmail: "",
    pcPhone: "",
    pcAddress: "",
    showHours: "",
    showPrices: "",
    highlights: [],
    logo: "",
    photosOwn: "",
    faces: false,
    accentMode: "",
    accentText: "",
    booking: "",
    sns: [],
    formTo: "",
    domainStatus: "",
    domainName: "",
    github: "",
    cloudflare: "",
    adviceMethod: "",
    adviceArea: "",
    notes: "",
  };
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | "" => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : "");
const manyOf = <T extends string>(list: readonly T[], v: unknown): T[] => (Array.isArray(v) ? v.filter((x): x is T => typeof x === "string" && (list as readonly string[]).includes(x)) : []);

/** 前回の回答（サーバーが返したもの）を入力中の形にする。知らない値は未選択に戻す */
export function wqDraftFromAnswers(input: unknown): WqDraft {
  const d = wqEmptyDraft();
  if (typeof input !== "object" || input === null) return d;
  const a = input as Record<string, unknown>;
  const o = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  const hearing = o(a.hearing);
  const slots = Array.isArray(hearing.slots) ? hearing.slots.map(o).map((x) => ({ date: s(x.date), period: oneOf(wqPeriods, x.period) })) : [];
  const site = o(a.site);
  const pages = Array.isArray(a.pages) ? a.pages.map(o).map((x) => ({ title: s(x.title), text: oneOf(wqPageText, x.text) })) : [];
  const pc = o(a.publicContact);
  const photos = o(a.photos);
  const domain = o(a.domain);
  const accounts = o(a.accounts);
  const advice = o(a.advice);
  return {
    ...d,
    slots: slots.length ? slots.slice(0, wqLimits.slotsMax) : d.slots,
    method: oneOf(wqMethods, hearing.method),
    siteName: s(site.name),
    sameAsBusiness: site.sameAsBusiness === true,
    audience: s(site.audience),
    mainAction: oneOf(wqMainActions, site.mainAction),
    pages: pages.length ? pages.slice(0, wqLimits.pagesMax) : d.pages,
    pcEmail: oneOf(wqShowHide, pc.email),
    pcPhone: oneOf(wqShowHide, pc.phone),
    pcAddress: oneOf(wqAddress, pc.address),
    showHours: oneOf(wqYesNoUndecided, a.showHours),
    showPrices: oneOf(wqYesNoUndecided, a.showPrices),
    highlights: manyOf(wqHighlights, a.highlights),
    logo: oneOf(wqLogo, a.logo),
    photosOwn: oneOf(wqPhotos, photos.own),
    faces: photos.faces === true,
    accentMode: a.accent === "default" ? "default" : typeof a.accent === "string" && a.accent ? "custom" : "",
    accentText: typeof a.accent === "string" && a.accent !== "default" ? a.accent : "",
    booking: oneOf(wqBooking, a.booking),
    sns: manyOf(wqSns, a.sns),
    formTo: oneOf(wqFormTo, a.formTo),
    domainStatus: oneOf(wqDomainStatus, domain.status),
    domainName: s(domain.name),
    github: oneOf(wqAccount, accounts.github),
    cloudflare: oneOf(wqAccount, accounts.cloudflare),
    adviceMethod: oneOf(wqAdvice, advice.method),
    adviceArea: s(advice.area),
    notes: s(a.notes),
  };
}

/** 過ぎた日・範囲外の日が残っている希望日の番号（0 から） */
export function wqStaleSlots(draft: WqDraft, today: string): number[] {
  const last = wqAddDays(today, wqLimits.slotDaysAhead);
  return draft.slots.map((x, i) => (x.date && (x.date < today || x.date > last) ? i : -1)).filter((i) => i >= 0);
}

const WQ_DOMAIN = /^(?=.{1,253}$)(?:(?!-)[\p{L}\p{N}-]{1,63}(?<!-)\.)+(?:\p{L}{2,63}|xn--[a-z0-9-]{1,59}(?<!-))$/u;

/** 入力中の形を送る形にする。足りない・おかしい項目は errors（キーは画面の項目の id） */
export function wqAnswersFromDraft(d: WqDraft, today: string, t: WebQuestionsCopy = wqJa): { answers: WqAnswers | null; errors: Record<string, string> } {
  const e: Record<string, string> = {};
  const len = (s: string) => [...s.trim()].length;
  const last = wqAddDays(today, wqLimits.slotDaysAhead);
  const slots = d.slots.filter((x) => x.date || x.period);
  if (!slots.length) e["wq-slot-0"] = t.errors.slots;
  d.slots.forEach((x, i) => {
    if (!x.date && !x.period) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || x.date < today || x.date > last) e[`wq-slot-${i}`] = t.errors.slotDate;
    else if (!x.period) e[`wq-slot-${i}`] = t.errors.required;
  });
  const keys = slots.map((x) => `${x.date}|${x.period}`);
  if (new Set(keys).size !== keys.length) e["wq-slot-0"] = t.errors.duplicateSlot;
  if (!d.method) e["wq-method"] = t.errors.required;
  if (!d.sameAsBusiness && len(d.siteName) > wqLimits.siteName) e["wq-site-name"] = t.errors.required;
  if (!d.audience.trim() || len(d.audience) > wqLimits.audience) e["wq-audience"] = t.errors.required;
  if (!d.mainAction) e["wq-main-action"] = t.errors.required;
  const pages = d.pages.filter((p) => p.title.trim() || p.text);
  if (!pages.length) e["wq-page-0"] = t.errors.pages;
  d.pages.forEach((p, i) => {
    if (!p.title.trim() && !p.text) return;
    if (!p.title.trim() || len(p.title) > wqLimits.pageTitle) e[`wq-page-${i}`] = t.errors.pages;
    else if (!p.text) e[`wq-page-${i}`] = t.errors.required;
  });
  if (!d.pcEmail || !d.pcPhone || !d.pcAddress) e["wq-contact"] = t.errors.required;
  if (!d.logo) e["wq-logo"] = t.errors.required;
  if (!d.photosOwn) e["wq-photos"] = t.errors.required;
  if (d.accentMode === "custom" && (!d.accentText.trim() || len(d.accentText) > wqLimits.accent)) e["wq-accent"] = t.errors.required;
  if (!d.booking) e["wq-booking"] = t.errors.required;
  if (!d.domainStatus) e["wq-domain"] = t.errors.required;
  const domainName = d.domainName.trim().toLowerCase();
  if (domainName && !WQ_DOMAIN.test(domainName)) e["wq-domain-name"] = t.errors.domain;
  if (!d.github || !d.cloudflare) e["wq-accounts"] = t.errors.required;
  if (d.adviceMethod === "inperson" && len(d.adviceArea) > wqLimits.adviceArea) e["wq-advice-area"] = t.errors.required;
  if (len(d.notes) > wqLimits.notes) e["wq-notes"] = t.errors.required;
  if (Object.keys(e).length) return { answers: null, errors: e };

  const accent = d.accentMode === "default" ? "default" : d.accentMode === "custom" ? d.accentText.trim() : "";
  const area = d.adviceMethod === "inperson" ? d.adviceArea.trim() : "";
  const answers: WqAnswers = {
    hearing: { slots: slots.map((x) => ({ date: x.date, period: x.period as WqPeriod })), method: d.method as WqAnswers["hearing"]["method"] },
    site: {
      ...(d.sameAsBusiness ? { sameAsBusiness: true as const } : d.siteName.trim() ? { name: d.siteName.trim() } : {}),
      audience: d.audience.trim(),
      mainAction: d.mainAction as WqAnswers["site"]["mainAction"],
    },
    pages: pages.map((p) => ({ title: p.title.trim(), text: p.text as WqAnswers["pages"][number]["text"] })),
    publicContact: { email: d.pcEmail as "show" | "hide", phone: d.pcPhone as "show" | "hide", address: d.pcAddress as WqAnswers["publicContact"]["address"] },
    ...(d.showHours ? { showHours: d.showHours } : {}),
    ...(d.showPrices ? { showPrices: d.showPrices } : {}),
    ...(d.highlights.length ? { highlights: d.highlights } : {}),
    logo: d.logo as WqAnswers["logo"],
    photos: { own: d.photosOwn as WqAnswers["photos"]["own"], faces: d.faces },
    ...(accent ? { accent } : {}),
    booking: d.booking as WqAnswers["booking"],
    ...(d.sns.length ? { sns: d.sns } : {}),
    ...(d.formTo ? { formTo: d.formTo } : {}),
    domain: { status: d.domainStatus as WqAnswers["domain"]["status"], ...(domainName ? { name: domainName } : {}) },
    accounts: { github: d.github as WqAnswers["accounts"]["github"], cloudflare: d.cloudflare as WqAnswers["accounts"]["cloudflare"] },
    ...(d.adviceMethod ? { advice: { method: d.adviceMethod, ...(area ? { area } : {}) } } : {}),
    ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
  };
  return { answers, errors: {} };
}
