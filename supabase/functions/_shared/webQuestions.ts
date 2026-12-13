// ホームページ制作の「事前の質問フォーム」（docs/web-business/12-questionnaire.md・決定 0018）の検証と合言葉。
// Edge Function（web-questions・submit）と Node のテストの両方から使う。Deno／Node 固有の API は使わない（Web Crypto と btoa だけ）。
// 方針:
//   - 申込で聞いたこと（事業者名・業種・電話・目的・ページの案・素材の状況・公開時期）は聞き直さない
//   - 載せる連絡先は「載せるかどうか」だけを受け取る。住所・電話番号の値は受け取らない（項目が無い）
//   - 知らないキーは拒否し、検査した形（前後の空白を除いた値・決まったキーだけ）に置き換えて保存する
//   - 回答は OpenAI（ChatGPT）に渡さない [確定 2026-12-13]。このファイルから外部へは何も送らない

// ── 選択肢（画面のデータと同じ値にする。画面は別の PR で作る） ─────────────
export const WQ_PERIODS = ["morning", "afternoon", "evening"] as const;
export const WQ_METHODS = ["video", "phone"] as const;
export const WQ_MAIN_ACTIONS = ["contact", "booking", "line", "discord", "phone", "other"] as const;
export const WQ_PAGE_TEXT = ["ready", "partial", "write"] as const;
export const WQ_SHOW_HIDE = ["show", "hide"] as const;
export const WQ_ADDRESS = ["hide", "area", "full"] as const;
export const WQ_YES_NO_UNDECIDED = ["yes", "no", "undecided"] as const;
export const WQ_HIGHLIGHTS = ["qualifications", "achievements", "testimonials", "portraits"] as const;
export const WQ_LOGO = ["have", "none", "want"] as const;
export const WQ_PHOTOS = ["plenty", "some", "none"] as const;
export const WQ_BOOKING = ["none", "external", "custom"] as const;
export const WQ_SNS = ["instagram", "x", "line", "youtube", "facebook", "tiktok", "other"] as const;
export const WQ_FORM_TO = ["same", "other"] as const;
export const WQ_DOMAIN_STATUS = ["have", "new", "unknown"] as const;
export const WQ_ACCOUNT = ["yes", "no", "unknown"] as const;
export const WQ_ADVICE = ["call", "video", "inperson"] as const;

export const WQ_LIMITS = {
  slotsMin: 1,
  slotsMax: 3,
  pagesMin: 1,
  pagesMax: 5, // 標準のページ数（01）
  siteName: 60,
  audience: 200,
  pageTitle: 40,
  accent: 30,
  domain: 253,
  adviceArea: 40,
  notes: 1000,
  // ヒアリングの希望日は、今日から 180 日先まで
  slotDaysAhead: 180,
} as const;

/** 質問フォームの受け口（web-questions）の本文の上限（バイト） */
export const WQ_MAX_BODY_BYTES = 20_000;
/** 回答の入れ子の深さの上限（answers を 0 として数える。pages[0].title で 3） */
const WQ_MAX_DEPTH = 4;

/** 合言葉: 32 バイトの乱数を base64url（パディングなし）にした 43 文字 */
export const WQ_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** データベースに保存する合言葉のハッシュ（SHA-256 の 16 進 64 文字） */
export const WQ_TOKEN_HASH = /^[0-9a-f]{64}$/;

export type WqSlot = { date: string; period: (typeof WQ_PERIODS)[number] };
export type WqAnswers = {
  hearing: { slots: WqSlot[]; method: (typeof WQ_METHODS)[number] };
  site: { name?: string; sameAsBusiness?: true; audience: string; mainAction: (typeof WQ_MAIN_ACTIONS)[number] };
  pages: { title: string; text: (typeof WQ_PAGE_TEXT)[number] }[];
  publicContact: { email: (typeof WQ_SHOW_HIDE)[number]; phone: (typeof WQ_SHOW_HIDE)[number]; address: (typeof WQ_ADDRESS)[number] };
  showHours?: (typeof WQ_YES_NO_UNDECIDED)[number];
  showPrices?: (typeof WQ_YES_NO_UNDECIDED)[number];
  highlights?: (typeof WQ_HIGHLIGHTS)[number][];
  logo: (typeof WQ_LOGO)[number];
  photos: { own: (typeof WQ_PHOTOS)[number]; faces: boolean };
  accent?: string;
  booking: (typeof WQ_BOOKING)[number];
  sns?: (typeof WQ_SNS)[number][];
  formTo?: (typeof WQ_FORM_TO)[number];
  domain: { status: (typeof WQ_DOMAIN_STATUS)[number]; name?: string };
  accounts: { github: (typeof WQ_ACCOUNT)[number]; cloudflare: (typeof WQ_ACCOUNT)[number] };
  advice?: { method: (typeof WQ_ADVICE)[number]; area?: string };
  notes?: string;
};

export type WqResult = { ok: true; value: WqAnswers } | { ok: false; errors: string[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

const TOP_KEYS = ["hearing", "site", "pages", "publicContact", "showHours", "showPrices", "highlights", "logo", "photos", "accent", "booking", "sns", "formTo", "domain", "accounts", "advice", "notes"];

// ドメインの形（ラベルは 1〜63 字、ハイフンで始まり・終わらない、最後は 2 字以上の文字か xn-- で始まる表記）。
// 日本語ドメイン（例え.jp）と、その xn-- の表記（xn--r8jz45g.jp）、日本語のトップレベル（例: xn--zckzah）を受け付ける
const DOMAIN = /^(?=.{1,253}$)(?:(?!-)[\p{L}\p{N}-]{1,63}(?<!-)\.)+(?:\p{L}{2,63}|xn--[a-z0-9-]{1,59}(?<!-))$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 日本時間の今日（YYYY-MM-DD） */
export function todayTokyo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function isRealDate(s: string): boolean {
  if (!DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// 制御文字（改行・タブ以外）を含む文字列は受け付けない
// deno-lint-ignore no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function depthOf(v: unknown, d = 0): number {
  if (Array.isArray(v)) return v.reduce((m: number, x) => Math.max(m, depthOf(x, d + 1)), d);
  if (isObj(v)) return Object.values(v).reduce((m: number, x) => Math.max(m, depthOf(x, d + 1)), d);
  return d;
}

/**
 * 回答を検査し、保存する形にそろえる。
 * @param today 日本時間の今日（テストで固定する）。ヒアリングの希望日は今日から 180 日先まで
 */
export function validateQuestionnaire(input: unknown, today: string = todayTokyo()): WqResult {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ["answers: object required"] };
  if (depthOf(input) > WQ_MAX_DEPTH) return { ok: false, errors: ["answers: too deep"] };
  for (const k of Object.keys(input)) if (!TOP_KEYS.includes(k)) errors.push(`${k}: unknown`);

  const keysOnly = (o: Obj, allowed: string[], path: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) errors.push(`${path}.${k}: unknown`);
  };
  // 文字列: 前後の空白を除き、長さを確かめる。required なら 1 字以上
  const text = (v: unknown, path: string, max: number, required: boolean): string | undefined => {
    if (v === undefined || v === null) {
      if (required) errors.push(`${path}: required`);
      return undefined;
    }
    if (typeof v !== "string") {
      errors.push(`${path}: string`);
      return undefined;
    }
    const s = v.trim();
    if (CONTROL.test(s)) errors.push(`${path}: invalid`);
    if ([...s].length > max) errors.push(`${path}: max ${max}`);
    if (!s) {
      if (required) errors.push(`${path}: required`);
      return undefined;
    }
    return s;
  };
  const pick = <T extends string>(list: readonly T[], v: unknown, path: string, required: boolean): T | undefined => {
    if (v === undefined || v === null) {
      if (required) errors.push(`${path}: required`);
      return undefined;
    }
    if (!has(list, v)) {
      errors.push(`${path}: unknown`);
      return undefined;
    }
    return v;
  };
  const multi = <T extends string>(list: readonly T[], v: unknown, path: string): T[] | undefined => {
    if (v === undefined || v === null) return undefined;
    if (!Array.isArray(v) || v.length > list.length || v.some((x) => !has(list, x)) || new Set(v).size !== v.length) {
      errors.push(`${path}: invalid`);
      return undefined;
    }
    return v as T[];
  };
  const obj = (v: unknown, path: string, keys: string[]): Obj | undefined => {
    if (!isObj(v)) {
      errors.push(`${path}: required`);
      return undefined;
    }
    keysOnly(v, keys, path);
    return v;
  };

  // ヒアリング: 希望日時（1〜3 件）と方法 ※
  let hearing: WqAnswers["hearing"] | undefined;
  const h = obj(input.hearing, "hearing", ["slots", "method"]);
  if (h) {
    const slots: WqSlot[] = [];
    if (!Array.isArray(h.slots) || h.slots.length < WQ_LIMITS.slotsMin || h.slots.length > WQ_LIMITS.slotsMax) {
      errors.push(`hearing.slots: ${WQ_LIMITS.slotsMin}-${WQ_LIMITS.slotsMax} items`);
    } else {
      const last = addDays(today, WQ_LIMITS.slotDaysAhead);
      h.slots.forEach((s, i) => {
        const p = `hearing.slots[${i}]`;
        if (!isObj(s)) {
          errors.push(`${p}: object`);
          return;
        }
        keysOnly(s, ["date", "period"], p);
        const date = typeof s.date === "string" ? s.date : "";
        if (!isRealDate(date)) errors.push(`${p}.date: invalid`);
        else if (date < today || date > last) errors.push(`${p}.date: out of range`);
        const period = pick(WQ_PERIODS, s.period, `${p}.period`, true);
        if (isRealDate(date) && period) slots.push({ date, period });
      });
      if (new Set(slots.map((s) => `${s.date}|${s.period}`)).size !== slots.length) errors.push("hearing.slots: duplicate");
    }
    const method = pick(WQ_METHODS, h.method, "hearing.method", true);
    if (method) hearing = { slots, method };
  }

  // サイト: 名前（事業者名と同じでよければ sameAsBusiness）・主な利用者 ※・いちばん押してほしいボタン ※
  let site: WqAnswers["site"] | undefined;
  const s = obj(input.site, "site", ["name", "sameAsBusiness", "audience", "mainAction"]);
  if (s) {
    const name = text(s.name, "site.name", WQ_LIMITS.siteName, false);
    if (s.sameAsBusiness !== undefined && s.sameAsBusiness !== true && s.sameAsBusiness !== false) errors.push("site.sameAsBusiness: boolean");
    const same = s.sameAsBusiness === true;
    if (same && name) errors.push("site.name: not with sameAsBusiness");
    const audience = text(s.audience, "site.audience", WQ_LIMITS.audience, true);
    const mainAction = pick(WQ_MAIN_ACTIONS, s.mainAction, "site.mainAction", true);
    if (audience && mainAction) site = { ...(name ? { name } : {}), ...(same ? { sameAsBusiness: true as const } : {}), audience, mainAction };
  }

  // ページごとの文章の用意 ※（1〜5 件）
  const pages: WqAnswers["pages"] = [];
  if (!Array.isArray(input.pages) || input.pages.length < WQ_LIMITS.pagesMin || input.pages.length > WQ_LIMITS.pagesMax) {
    errors.push(`pages: ${WQ_LIMITS.pagesMin}-${WQ_LIMITS.pagesMax} items`);
  } else {
    input.pages.forEach((pg, i) => {
      const p = `pages[${i}]`;
      if (!isObj(pg)) {
        errors.push(`${p}: object`);
        return;
      }
      keysOnly(pg, ["title", "text"], p);
      const title = text(pg.title, `${p}.title`, WQ_LIMITS.pageTitle, true);
      const t = pick(WQ_PAGE_TEXT, pg.text, `${p}.text`, true);
      if (title && t) pages.push({ title, text: t });
    });
  }

  // 載せる連絡先 ※（載せるかどうかだけ。値は受け取らない）
  let publicContact: WqAnswers["publicContact"] | undefined;
  const pc = obj(input.publicContact, "publicContact", ["email", "phone", "address"]);
  if (pc) {
    const email = pick(WQ_SHOW_HIDE, pc.email, "publicContact.email", true);
    const phone = pick(WQ_SHOW_HIDE, pc.phone, "publicContact.phone", true);
    const address = pick(WQ_ADDRESS, pc.address, "publicContact.address", true);
    if (email && phone && address) publicContact = { email, phone, address };
  }

  const showHours = pick(WQ_YES_NO_UNDECIDED, input.showHours, "showHours", false);
  const showPrices = pick(WQ_YES_NO_UNDECIDED, input.showPrices, "showPrices", false);
  const highlights = multi(WQ_HIGHLIGHTS, input.highlights, "highlights");

  // ロゴ ※・写真 ※・色（"default" か 30 字まで）
  const logo = pick(WQ_LOGO, input.logo, "logo", true);
  let photos: WqAnswers["photos"] | undefined;
  const ph = obj(input.photos, "photos", ["own", "faces"]);
  if (ph) {
    const own = pick(WQ_PHOTOS, ph.own, "photos.own", true);
    if (typeof ph.faces !== "boolean") errors.push("photos.faces: boolean");
    else if (own) photos = { own, faces: ph.faces };
  }
  const accent = text(input.accent, "accent", WQ_LIMITS.accent, false);

  // 予約 ※・SNS・フォームの送り先
  const booking = pick(WQ_BOOKING, input.booking, "booking", true);
  const sns = multi(WQ_SNS, input.sns, "sns");
  const formTo = pick(WQ_FORM_TO, input.formTo, "formTo", false);

  // ドメイン ※・アカウント ※
  let domain: WqAnswers["domain"] | undefined;
  const d = obj(input.domain, "domain", ["status", "name"]);
  if (d) {
    const status = pick(WQ_DOMAIN_STATUS, d.status, "domain.status", true);
    let name = text(d.name, "domain.name", WQ_LIMITS.domain, false);
    if (name) {
      name = name.toLowerCase();
      if (!DOMAIN.test(name)) errors.push("domain.name: invalid");
    }
    if (status) domain = { status, ...(name ? { name } : {}) };
  }
  let accounts: WqAnswers["accounts"] | undefined;
  const ac = obj(input.accounts, "accounts", ["github", "cloudflare"]);
  if (ac) {
    const github = pick(WQ_ACCOUNT, ac.github, "accounts.github", true);
    const cloudflare = pick(WQ_ACCOUNT, ac.cloudflare, "accounts.cloudflare", true);
    if (github && cloudflare) accounts = { github, cloudflare };
  }

  // アドバイスの方法（任意）。対面のときだけ地域（40 字）
  let advice: WqAnswers["advice"] | undefined;
  if (input.advice !== undefined && input.advice !== null) {
    const a = obj(input.advice, "advice", ["method", "area"]);
    if (a) {
      const method = pick(WQ_ADVICE, a.method, "advice.method", true);
      const area = text(a.area, "advice.area", WQ_LIMITS.adviceArea, false);
      if (area && method !== "inperson") errors.push("advice.area: only for inperson");
      if (method) advice = { method, ...(area && method === "inperson" ? { area } : {}) };
    }
  }

  const notes = text(input.notes, "notes", WQ_LIMITS.notes, false);

  if (errors.length || !hearing || !site || !publicContact || !logo || !photos || !booking || !domain || !accounts) {
    return { ok: false, errors: errors.length ? errors : ["answers: incomplete"] };
  }
  const value: WqAnswers = {
    hearing, site, pages, publicContact,
    ...(showHours ? { showHours } : {}),
    ...(showPrices ? { showPrices } : {}),
    ...(highlights ? { highlights } : {}),
    logo, photos,
    ...(accent ? { accent } : {}),
    booking,
    ...(sns ? { sns } : {}),
    ...(formTo ? { formTo } : {}),
    domain, accounts,
    ...(advice ? { advice } : {}),
    ...(notes ? { notes } : {}),
  };
  return { ok: true, value };
}

// ── 合言葉 ────────────────────────────────────────────
/** 新しい合言葉（32 バイトの乱数を base64url にした 43 文字）。本人に渡すだけで、データベースにはハッシュだけを保存する */
export function newQuestionsToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 合言葉の SHA-256（16 進 64 文字）。データベースの照合に使う */
export async function hashQuestionsToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
