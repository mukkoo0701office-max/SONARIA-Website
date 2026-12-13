// Stripe まわりの純粋関数（import なし。Edge Function と node のテストの両方から使う）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」
// - 決済の金額は案件の確定金額（サーバーの値）だけを使う。画面から金額を受け取らない
// - Webhook は署名を検証してから処理する。入金済みの判定は Webhook だけで行う（戻り先のページでは判定しない）

export type Currency = "JPY" | "USD";

/** 本番の鍵か（運営者の承認なしに本番決済を有効にしないため、既定では本番の鍵を拒否する） */
export function isLiveKey(key: string): boolean {
  return /^(sk|rk)_live_/.test(key);
}

/**
 * Stripe の API の版を固定する（2026-11-29 の不具合の原因: アカウントの既定の版が上がり、payment_method_types が使えなくなった）。
 * 版を固定すれば、Stripe 側の既定の変更で急に動かなくなることがない。画面の Stripe.js も同じ版（STRIPE_JS_URL）にそろえる
 */
export const STRIPE_API_VERSION = "2026-09-30.endive";
export const STRIPE_JS_URL = "https://js.stripe.com/endive/stripe.js";

/** 鍵の種類（テスト・本番）。形が違えば null */
export function keyMode(key: string): "test" | "live" | null {
  const m = /^(sk|rk|pk)_(test|live)_[A-Za-z0-9]+$/.exec(key.trim());
  return m ? (m[2] as "test" | "live") : null;
}

/**
 * お客さんのフォームでカード決済を出せるか（理由つき）。出せないときに「払えるふり」をしないための判定
 * - 秘密鍵（sk_）と公開可能キー（pk_）がそろい、テスト／本番が一致していること
 * - 本番は運営者の承認（allowLive）まで使わない
 */
export type CardReadiness = { ok: true; publishableKey: string } | { ok: false; reason: "no_secret_key" | "no_publishable_key" | "mode_mismatch" | "live_blocked" | "bad_key" };
export function cardReadiness(secretKey: string, publishableKey: string, allowLive: boolean): CardReadiness {
  if (!secretKey) return { ok: false, reason: "no_secret_key" };
  if (!publishableKey) return { ok: false, reason: "no_publishable_key" };
  const sm = keyMode(secretKey);
  const pm = keyMode(publishableKey);
  if (!sm || !pm || !publishableKey.startsWith("pk_") || secretKey.startsWith("pk_")) return { ok: false, reason: "bad_key" };
  if (sm !== pm) return { ok: false, reason: "mode_mismatch" };
  if (sm === "live" && !allowLive) return { ok: false, reason: "live_blocked" };
  return { ok: true, publishableKey: publishableKey.trim() };
}

/** Webhook で受け取る必要のある通知（Stripe の送信先に登録されていること） */
export const REQUIRED_EVENTS = [
  "payment_intent.succeeded",
  "payment_intent.canceled",
  "checkout.session.completed",
  "checkout.session.expired",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.closed",
  // Web・AI 顧問と広告枠（サブスク。docs/payments/ADVISORY_DESIGN.md）
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
] as const;

/** 送信先に登録された通知のうち、足りないもの（"*" はすべて） */
export function missingEvents(enabled: readonly string[]): string[] {
  if (enabled.includes("*")) return [];
  return REQUIRED_EVENTS.filter((e) => !enabled.includes(e));
}

/** Checkout の有効期限（Stripe の上限は 24 時間。少し余裕をみて 23 時間） */
export const CHECKOUT_TTL_SECONDS = 23 * 60 * 60;

export type SessionInput = {
  submissionId: string;
  paymentId: string;
  receiptNo: string;
  amount: number; // 最小単位（円・セント）
  currency: Currency;
  productName: string;
  customerEmail: string | null;
  successUrl: string;
  cancelUrl: string;
  nowSeconds: number;
};

/** Checkout Session の作成パラメータ（application/x-www-form-urlencoded） */
export function sessionParams(i: SessionInput): URLSearchParams {
  if (!Number.isInteger(i.amount) || i.amount < 1) throw new Error("invalid_amount");
  if (i.currency === "JPY" && i.amount < 50) throw new Error("amount_too_small"); // Stripe の最低額（円）
  if (i.currency === "USD" && i.amount < 50) throw new Error("amount_too_small"); // 0.50 USD
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", i.currency.toLowerCase());
  p.set("line_items[0][price_data][unit_amount]", String(i.amount));
  p.set("line_items[0][price_data][product_data][name]", i.productName.slice(0, 250));
  p.set("client_reference_id", i.submissionId);
  p.set("success_url", i.successUrl);
  p.set("cancel_url", i.cancelUrl);
  p.set("expires_at", String(i.nowSeconds + CHECKOUT_TTL_SECONDS));
  p.set("allowed_payment_method_types[0]", "card");
  // 販売者は STRAURA（特定商取引法の表示）。Stripe が販売者になる Managed Payments は使わない（アカウントの既定で有効のため明示的に切る）
  p.set("managed_payments[enabled]", "false");
  if (i.customerEmail) p.set("customer_email", i.customerEmail);
  for (const [k, v] of Object.entries({ submission_id: i.submissionId, payment_id: i.paymentId, receipt_no: i.receiptNo })) {
    p.set(`metadata[${k}]`, v);
    p.set(`payment_intent_data[metadata][${k}]`, v);
  }
  return p;
}

export type IntentInput = {
  submissionId: string;
  paymentId: string;
  receiptNo: string;
  amount: number;
  currency: Currency;
  description: string;
  receiptEmail: string | null;
};

/** フォーム内のカード入力用の PaymentIntent（カードのみ。確定は画面の Stripe.js が行う） */
export function intentParams(i: IntentInput): URLSearchParams {
  if (!Number.isInteger(i.amount) || i.amount < 50) throw new Error("amount_too_small");
  const p = new URLSearchParams();
  p.set("amount", String(i.amount));
  p.set("currency", i.currency.toLowerCase());
  p.set("allowed_payment_method_types[0]", "card");
  p.set("description", i.description.slice(0, 1000));
  if (i.receiptEmail) p.set("receipt_email", i.receiptEmail);
  for (const [k, v] of Object.entries({ submission_id: i.submissionId, payment_id: i.paymentId, receipt_no: i.receiptNo })) p.set(`metadata[${k}]`, v);
  return p;
}

/** Stripe-Signature ヘッダーを読む（t=…,v1=…,v1=…） */
export function parseSignatureHeader(h: string | null): { t: number; v1: string[] } | null {
  if (!h) return null;
  let t = NaN;
  const v1: string[] = [];
  for (const part of h.split(",")) {
    const [k, v] = part.split("=", 2).map((s) => s.trim());
    if (k === "t") t = Number(v);
    if (k === "v1" && v) v1.push(v);
  }
  return Number.isFinite(t) && v1.length ? { t, v1 } : null;
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

/** 長さが同じ文字列を、時間差の出ない方法で比べる */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function signPayload(secret: string, t: number, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`)));
}

/** Webhook の署名を検証する（許容 5 分。古い通知の再送を受け付けない） */
export async function verifySignature(header: string | null, body: string, secret: string, nowSeconds: number, toleranceSeconds = 300): Promise<boolean> {
  const s = parseSignatureHeader(header);
  if (!s || !secret) return false;
  if (Math.abs(nowSeconds - s.t) > toleranceSeconds) return false;
  const expected = await signPayload(secret, s.t, body);
  return s.v1.some((v) => safeEqual(v, expected));
}

/** 通知から、データベースに反映する内容を取り出す（扱わない種類は null） */
export type StripeChange =
  | { kind: "paid"; session: string | null; intent: string | null; amount: number; currency: Currency; paymentId: string | null }
  | { kind: "failed" | "expired"; session: string | null; intent?: string | null; paymentId: string | null }
  | { kind: "refund"; intent: string; refunded: number; amount: number }
  | { kind: "dispute"; intent: string; status: string };

export function changeFromEvent(event: unknown): StripeChange | null {
  if (typeof event !== "object" || event === null) return null;
  const e = event as { type?: string; data?: { object?: Record<string, unknown> } };
  const o = e.data?.object ?? {};
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : null);
  const meta = (typeof o.metadata === "object" && o.metadata !== null ? o.metadata : {}) as Record<string, unknown>;
  const cur = (v: unknown): Currency | null => (v === "jpy" ? "JPY" : v === "usd" ? "USD" : null);
  switch (e.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = str(o.id);
      const amount = num(o.amount_total);
      const currency = cur(o.currency);
      // カードは完了時点で paid。後払い型（unpaid）はここでは入金にしない
      if (!session || amount == null || !currency || o.payment_status !== "paid") return null;
      return { kind: "paid", session, intent: str(o.payment_intent), amount, currency, paymentId: str(meta.payment_id) };
    }
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = str(o.id);
      if (!session) return null;
      return { kind: e.type === "checkout.session.expired" ? "expired" : "failed", session, paymentId: str(meta.payment_id) };
    }
    // フォーム内のカード入力（PaymentIntent）。Checkout の決済も同じ通知が来るが、決済 ID で見つからなければ無視される
    case "payment_intent.succeeded": {
      const intent = str(o.id);
      const amount = num(o.amount_received) ?? num(o.amount);
      const currency = cur(o.currency);
      if (!intent || !intent.startsWith("pi_") || amount == null || !currency) return null;
      return { kind: "paid", session: null, intent, amount, currency, paymentId: str(meta.payment_id) };
    }
    case "payment_intent.canceled": {
      const intent = str(o.id);
      if (!intent || !intent.startsWith("pi_")) return null;
      return { kind: "failed", session: null, intent, paymentId: str(meta.payment_id) };
    }
    case "charge.refunded": {
      const intent = str(o.payment_intent);
      const refunded = num(o.amount_refunded);
      const amount = num(o.amount);
      if (!intent || refunded == null || amount == null) return null;
      return { kind: "refund", intent, refunded, amount };
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const intent = str(o.payment_intent);
      if (!intent) return null;
      return { kind: "dispute", intent, status: str(o.status) ?? (e.type === "charge.dispute.created" ? "needs_response" : "closed") };
    }
    default:
      return null;
  }
}
