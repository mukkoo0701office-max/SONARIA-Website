// 申し込みの入力検証（Edge Function と Node のテストの両方から使う。Deno／Node 固有の API は使わない）
// フォームの送信内容（frontend の payload()）に合わせる:
//   - 統合申込 ServiceOrderForm: { service: lesson|bowing|recording, customer: { name, email, remarks }, estimateTotal, ... }
//   - 演奏依頼 PerformanceQuoteForm: { kind: "performance_quote", contact: { name, email }, consent, ... }
//   - 講師登録 TeacherRegistrationForm: { kind: "teacher_application", private: { legalName, email, phone }, public: { displayName, ... }, photo?（写真の保存先）, agreements }
//       公開プロフィールの形と電話番号の規則は _shared/teacher.ts（決定 0014）
//   - 一般のお問い合わせ ContactForm: { kind: "contact", topic, message, contact: { name, email }, consent }（申し込み・購入ではない）
//   - ホームページ制作の相談 WebConsultForm: { kind: "contact", topic: "web", message（任意）, contact, consent,
//       webConsult: { template, business, phone, purpose, customization, features[], deadline, budget, from } }（見積もり相談。購入・決済ではない）
//   - ホームページ制作の申込 WebOrderForm: { kind: "web_order", locale: "ja", contact: { name, email }, consent, agreements: { terms, cancellation },
//       campaign: { tier, priceJpy }（画面で示した段階と価格。サーバーで照合する）, webOrder: { template, business, industry, phone, purpose, pages, materials, launch, message, payment（card・bank_transfer）, from } }
//       日本語だけ（docs/decisions/0013 #6）。支払いはカードか銀行振込（後払い可。0036）で、ヒアリングのあとに行う（ここでは決済しない）

import { normalizeJpPhone, PHOTO_UPLOAD_PATH, TEACHER_LIMITS, validateTeacherPublic, type TeacherPublic } from "./teacher.ts";

export type Kind = "lesson" | "bowing" | "recording" | "performance_quote" | "teacher_application" | "contact" | "web_order";

// 一般のお問い合わせの種類。frontend/src/data/contact.ts の contactTopics と同じ並び・同じ値にする（frontend/tests/contact.test.mjs で確認）
export const CONTACT_TOPICS = ["general", "scores", "teachers", "lessons", "services", "business", "web", "other"] as const;
export const CONTACT_MESSAGE_MAX = 3000;

// ホームページ制作の相談（topic = "web"）。frontend/src/data/webConsult.ts と同じ値にする（frontend/tests/webConsult.test.mjs で確認）
// テンプレートは許可した 3 種類と「未定」だけを受け付ける（URL の ?template= をそのまま信用しない）
export const WEB_TEMPLATES = ["classic", "modern", "natural", "undecided"] as const;
export const WEB_FEATURES = ["booking", "contact", "news", "gallery", "sns", "multilingual", "other"] as const;
export const WEB_DEADLINES = ["", "within1m", "within3m", "within6m", "undecided"] as const;
export const WEB_BUDGETS = ["", "under100k", "100k_300k", "300k_500k", "over500k", "undecided"] as const;
export const WEB_FROM = ["demo", "compare", "web", "home", "contact"] as const;
// 旧プラン（テンプレート単体・対面サポート付き）は 0013 で廃止。相談フォームはオーダーメイド（標準の範囲を超える制作）の見積もりだけを受ける。
// 廃止前に送られた案件の plan は管理画面で読めるよう、受付では値を受け取らない（新しい送信に plan を付けない）
export const WEB_CUSTOM = ["colors", "photos", "pages", "writing", "forms", "domain", "other"] as const;
const WEB_KEYS = ["template", "business", "phone", "purpose", "customization", "customItems", "features", "deadline", "budget", "from"];
const WEB_LIMITS = { business: 100, phone: 30, purpose: 300, customization: 2000 } as const;

function validateWebConsult(v: unknown, errors: string[]): void {
  if (!isObj(v)) {
    errors.push("webConsult: required");
    return;
  }
  for (const k of Object.keys(v)) if (!WEB_KEYS.includes(k)) errors.push(`webConsult.${k}: unknown`);
  if (!(WEB_TEMPLATES as readonly string[]).includes(str(v.template))) errors.push("webConsult.template: unknown");
  for (const [k, max] of Object.entries(WEB_LIMITS)) {
    const x = v[k];
    if (x !== undefined && typeof x !== "string") errors.push(`webConsult.${k}: string`);
    else if (str(x).length > max) errors.push(`webConsult.${k}: max ${max}`);
  }
  if (str(v.phone) && !/^[0-9０-９+\-‐ー()（） ]{8,30}$/.test(str(v.phone))) errors.push("webConsult.phone: invalid");
  const f = v.features;
  if (f !== undefined) {
    if (!Array.isArray(f) || f.some((x) => !(WEB_FEATURES as readonly string[]).includes(String(x))) || new Set(f).size !== f.length) errors.push("webConsult.features: invalid");
  }
  const ci = v.customItems;
  if (ci !== undefined) {
    if (!Array.isArray(ci) || ci.some((x) => !(WEB_CUSTOM as readonly string[]).includes(String(x))) || new Set(ci).size !== ci.length) errors.push("webConsult.customItems: invalid");
  }
  if (!(WEB_DEADLINES as readonly string[]).includes(str(v.deadline))) errors.push("webConsult.deadline: unknown");
  if (!(WEB_BUDGETS as readonly string[]).includes(str(v.budget))) errors.push("webConsult.budget: unknown");
  if (v.from !== undefined && !(WEB_FROM as readonly string[]).includes(str(v.from))) errors.push("webConsult.from: unknown");
}

// ── ホームページ制作の申込（kind = "web_order"）。frontend/src/data/webSales.ts と同じ値にする（frontend/tests/webSales.test.mjs で確認）
export const WEB_ORDER_TEMPLATES = WEB_TEMPLATES;
export const WEB_ORDER_MATERIALS = ["", "ready", "partial", "none", "undecided"] as const;
export const WEB_ORDER_LAUNCH = ["", "within1m", "within3m", "within6m", "undecided"] as const;
export const WEB_ORDER_FROM = ["sales", "demo", "compare", "home"] as const;
// 支払い方法。省略（この欄が無かった前の画面）はカードとして扱う（private.accept_web_order）
export const WEB_ORDER_PAYMENTS = ["card", "bank_transfer"] as const;
export const WEB_ORDER_LIMITS = { business: 100, industry: 100, phone: 30, purpose: 300, pages: 300, message: 2000 } as const;
const WEB_ORDER_KEYS = ["template", "business", "industry", "phone", "purpose", "pages", "materials", "launch", "message", "from", "payment"];
// 段階の ID（データベースの web_campaign_tiers.id）の形。値そのものはデータベースが照合する
const TIER_ID = /^[a-z0-9-]{1,60}$/;

function validateWebOrder(input: Obj, errors: string[]): { tier: string; priceJpy: number } | null {
  // 日本語だけ（英語のページには申込フォームを出さない）
  if (input.locale !== "ja") errors.push("locale: ja only");
  if (input.consent !== true) errors.push("consent: required");
  const ag = isObj(input.agreements) ? input.agreements : {};
  if (ag.terms !== true || ag.cancellation !== true) errors.push("agreements: all required");
  const w = input.webOrder;
  if (!isObj(w)) {
    errors.push("webOrder: required");
  } else {
    for (const k of Object.keys(w)) if (!WEB_ORDER_KEYS.includes(k)) errors.push(`webOrder.${k}: unknown`);
    if (!(WEB_ORDER_TEMPLATES as readonly string[]).includes(str(w.template))) errors.push("webOrder.template: unknown");
    for (const [k, max] of Object.entries(WEB_ORDER_LIMITS)) {
      const x = w[k];
      if (x !== undefined && typeof x !== "string") errors.push(`webOrder.${k}: string`);
      else if (str(x).length > max) errors.push(`webOrder.${k}: max ${max}`);
    }
    // 事業者名・業種は必須（10-ui-structure §10.2 手順 2）
    if (!str(w.business)) errors.push("webOrder.business: required");
    if (!str(w.industry)) errors.push("webOrder.industry: required");
    if (str(w.phone) && !/^[0-9０-９+\-‐ー()（） ]{8,30}$/.test(str(w.phone))) errors.push("webOrder.phone: invalid");
    if (!(WEB_ORDER_MATERIALS as readonly string[]).includes(str(w.materials))) errors.push("webOrder.materials: unknown");
    if (!(WEB_ORDER_LAUNCH as readonly string[]).includes(str(w.launch))) errors.push("webOrder.launch: unknown");
    if (w.from !== undefined && !(WEB_ORDER_FROM as readonly string[]).includes(str(w.from))) errors.push("webOrder.from: unknown");
    if (w.payment !== undefined && !(WEB_ORDER_PAYMENTS as readonly string[]).includes(str(w.payment))) errors.push("webOrder.payment: unknown");
  }
  const c = isObj(input.campaign) ? input.campaign : {};
  const tier = str(c.tier);
  const price = c.priceJpy;
  if (!TIER_ID.test(tier)) errors.push("campaign.tier: invalid");
  if (typeof price !== "number" || !Number.isInteger(price) || price < 1 || price > 10_000_000) errors.push("campaign.priceJpy: invalid");
  // 金額・通貨の指定は受け取らない（価格はデータベースの段階で決まる）。支払い方法は webOrder.payment だけで受け取る
  for (const k of ["estimateTotal", "paymentMethod", "billingRegion", "currency", "price"]) if (k in input) errors.push(`${k}: not allowed`);
  return TIER_ID.test(tier) && typeof price === "number" && Number.isInteger(price) ? { tier, priceJpy: price } : null;
}

export type Accepted = {
  ok: true;
  kind: Kind;
  locale: "ja" | "en";
  name: string;
  email: string;
  estimate: number | null;
  payload: Record<string, unknown>;
  /** web_order だけ: 画面で示した段階と価格（データベースで照合する） */
  campaign?: { tier: string; priceJpy: number };
  /** teacher_application だけ: 検査・正規化した公開プロフィール、数字だけの電話番号、写真の保存先 */
  teacher?: { public: TeacherPublic; phone: string; photo: string | null };
};
export type Rejected = { ok: false; errors: string[] };

export const MAX_BODY_BYTES = 20_000;
const MAX_STRING = 4_000;
const MAX_ARRAY = 50;
const MAX_DEPTH = 6;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

// 想定外の型・長すぎる文字列・深すぎる入れ子を拒否する（保存する JSON の大きさと形を抑える）
function checkShape(v: unknown, depth: number, path: string, errors: string[]): void {
  if (depth > MAX_DEPTH) {
    errors.push(`${path}: too deep`);
    return;
  }
  if (v === null || typeof v === "boolean") return;
  if (typeof v === "number") {
    if (!Number.isFinite(v)) errors.push(`${path}: invalid number`);
    return;
  }
  if (typeof v === "string") {
    if (v.length > MAX_STRING) errors.push(`${path}: too long`);
    return;
  }
  if (Array.isArray(v)) {
    if (v.length > MAX_ARRAY) errors.push(`${path}: too many items`);
    v.forEach((x, i) => checkShape(x, depth + 1, `${path}[${i}]`, errors));
    return;
  }
  if (isObj(v)) {
    const keys = Object.keys(v);
    if (keys.length > MAX_ARRAY) errors.push(`${path}: too many keys`);
    for (const k of keys) checkShape(v[k], depth + 1, `${path}.${k}`, errors);
    return;
  }
  errors.push(`${path}: unsupported type`);
}

function detectKind(p: Obj): Kind | null {
  if (p.kind === "performance_quote" || p.kind === "teacher_application" || p.kind === "contact" || p.kind === "web_order") return p.kind;
  if (p.service === "lesson" || p.service === "bowing" || p.service === "recording") return p.service;
  return null;
}

export function validateSubmission(input: unknown): Accepted | Rejected {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ["body: object required"] };
  checkShape(input, 0, "body", errors);

  const kind = detectKind(input);
  if (!kind) errors.push("kind: unknown");
  const locale = input.locale === "en" ? "en" : input.locale === "ja" ? "ja" : null;
  if (!locale) errors.push("locale: ja or en");

  let name = "";
  let email = "";
  let estimate: number | null = null;
  let campaign: { tier: string; priceJpy: number } | null = null;
  let teacher: Accepted["teacher"] | null = null;

  if (kind === "lesson" || kind === "bowing" || kind === "recording") {
    const c = isObj(input.customer) ? input.customer : {};
    name = str(c.name);
    email = str(c.email);
    if (!isObj(input[kind])) errors.push(`${kind}: details required`);
    // 画面の概算は参考値として保存する（料金の確定は管理人が行う）
    const e = input.estimateTotal;
    if (typeof e === "number" && Number.isInteger(e) && e >= 0 && e <= 10_000_000) estimate = e;
  } else if (kind === "performance_quote") {
    const c = isObj(input.contact) ? input.contact : {};
    name = str(c.name);
    email = str(c.email);
    if (input.consent !== true) errors.push("consent: required");
  } else if (kind === "contact") {
    const c = isObj(input.contact) ? input.contact : {};
    name = str(c.name);
    email = str(c.email);
    if (input.consent !== true) errors.push("consent: required");
    const topic = str(input.topic);
    if (!(CONTACT_TOPICS as readonly string[]).includes(topic)) errors.push("topic: unknown");
    const message = str(input.message);
    if (topic === "web") {
      // 制作の相談: 必須はお名前・メール・同意だけ。要望（message）は任意
      if (message.length > CONTACT_MESSAGE_MAX) errors.push(`message: 0-${CONTACT_MESSAGE_MAX} chars`);
      validateWebConsult(input.webConsult, errors);
    } else {
      if (message.length < 1 || message.length > CONTACT_MESSAGE_MAX) errors.push(`message: 1-${CONTACT_MESSAGE_MAX} chars`);
      if (input.webConsult !== undefined) errors.push("webConsult: only for topic web");
    }
  } else if (kind === "web_order") {
    const c = isObj(input.contact) ? input.contact : {};
    name = str(c.name);
    email = str(c.email);
    campaign = validateWebOrder(input, errors);
  } else if (kind === "teacher_application") {
    const priv = isObj(input.private) ? input.private : {};
    const ag = isObj(input.agreements) ? input.agreements : {};
    name = str(priv.legalName);
    email = str(priv.email);
    if (!name) errors.push("private.legalName: required");
    if (name.length > TEACHER_LIMITS.legalName) errors.push(`private.legalName: max ${TEACHER_LIMITS.legalName}`);
    const pv = validateTeacherPublic(input.public);
    if (!pv.ok) errors.push(...pv.errors);
    // 電話番号は必須・非公開（国内の形だけ）
    const phone = normalizeJpPhone(str(priv.phone));
    if (!phone) errors.push("private.phone: invalid");
    const photo = input.photo === undefined || input.photo === null ? null : str(input.photo);
    if (photo !== null && !PHOTO_UPLOAD_PATH.test(photo)) errors.push("photo: invalid path");
    if (ag.eligibility !== true || ag.publish !== true || ag.privacy !== true) errors.push("agreements: all required");
    // 写真を送るときは、写真の権利の確認が要る（2026-12-13 運営者の決定）
    if (photo !== null && ag.photoRights !== true) errors.push("agreements.photoRights: required with photo");
    if (pv.ok && phone) teacher = { public: pv.value, phone, photo };
  }

  if (kind) {
    if (name.length < 1 || name.length > 100) errors.push("name: 1-100 chars");
    if (email.length > 254 || !EMAIL.test(email)) errors.push("email: invalid");
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, kind: kind as Kind, locale: locale as "ja" | "en", name, email, estimate, payload: input, ...(campaign ? { campaign } : {}), ...(teacher ? { teacher } : {}) };
}

// Origin の許可判定。許可リストは完全一致（末尾スラッシュなし）
export function isAllowedOrigin(origin: string | null, allowed: string[]): boolean {
  return !!origin && allowed.includes(origin);
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
