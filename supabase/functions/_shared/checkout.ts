// Stripe Checkout のセッションを作る共通処理（admin-checkout と submit から使う）
// - 金額・通貨はデータベースで準備した値（prepare_* の戻り値）だけを使う。画面から受け取らない
// - 本番の鍵（sk_live_…）は STRIPE_ALLOW_LIVE=true のときだけ使う（運営者の承認なしに本番決済をしない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」「10. 申込の直後の支払い」
import { CHECKOUT_TTL_SECONDS, intentParams, isLiveKey, sessionParams, type Currency } from "./stripe.ts";

const stripeKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const allowLive = Deno.env.get("STRIPE_ALLOW_LIVE") === "true";
const stripeApi = (Deno.env.get("STRIPE_API_BASE") ?? "https://api.stripe.com").replace(/\/$/, "");
export const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

const PAGE_LOCALES = ["ja", "en", "de", "fr", "es", "it"];
const SERVICE_NAMES: Record<string, { ja: string; en: string }> = {
  bowing: { ja: "運指・運弓付け", en: "Fingering and bowing" },
  recording: { ja: "録音", en: "Recording" },
  performance_quote: { ja: "演奏", en: "Performance" },
  lesson: { ja: "レッスン", en: "Lesson" },
};

/** 鍵の状態。ok 以外ならカード決済を作らない */
export function stripeState(): "ok" | "not_configured" | "live_key_blocked" {
  if (!stripeKey) return "not_configured";
  if (isLiveKey(stripeKey) && !allowLive) return "live_key_blocked";
  return "ok";
}

export async function stripe(path: string, params?: URLSearchParams, idempotencyKey?: string, method: "POST" | "GET" = "POST"): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${stripeApi}/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "GET" ? undefined : params?.toString() ?? "",
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

/** 古い請求を Stripe でも無効にする: Checkout（cs_）は失効、フォーム内の決済（pi_）は取り消し（完了済みなら何もしない） */
export async function expireSessions(ids: string[]) {
  for (const id of ids) {
    const path = /^cs_[A-Za-z0-9_]+$/.test(id) ? `checkout/sessions/${id}/expire` : /^pi_[A-Za-z0-9_]+$/.test(id) ? `payment_intents/${id}/cancel` : null;
    if (!path) continue;
    const r = await stripe(path).catch(() => null);
    if (r && !r.ok && r.status !== 400) console.error("expire failed", r.status);
  }
}

/** Stripe のエラー文（記録用。秘密情報は含まれない） */
export function stripeErrorText(data: Record<string, unknown>, status: number): string {
  const e = (typeof data.error === "object" && data.error !== null ? data.error : {}) as Record<string, unknown>;
  const msg = typeof e.message === "string" ? e.message : "";
  return `Stripe ${status}${msg ? `: ${msg}` : ""}`.slice(0, 300);
}

/** フォーム内のカード入力用の決済（PaymentIntent）を作る */
export async function createIntent(p: PreparedCard): Promise<{ ok: true; intent: string; clientSecret: string } | { ok: false; error: string }> {
  const loc = p.page_locale && PAGE_LOCALES.includes(p.page_locale) ? p.page_locale : p.locale === "ja" ? "ja" : "en";
  const name = SERVICE_NAMES[p.kind] ?? { ja: "サービス", en: "Service" };
  const params = intentParams({
    submissionId: p.submission_id, paymentId: p.payment_id, receiptNo: p.receipt_no, amount: p.amount, currency: p.currency,
    description: `SONARIA ${loc === "ja" ? name.ja : name.en} (${p.receipt_no})`, receiptEmail: p.email,
  });
  const r = await stripe("payment_intents", params, `intent-${p.payment_id}`).catch(() => null);
  if (!r) return { ok: false, error: "Stripe: network" };
  const intent = typeof r.data.id === "string" ? r.data.id : null;
  const secret = typeof r.data.client_secret === "string" ? r.data.client_secret : null;
  if (!r.ok || !intent || !secret) {
    const error = stripeErrorText(r.data, r.status);
    console.error("intent create failed", error);
    return { ok: false, error };
  }
  return { ok: true, intent, clientSecret: secret };
}

/** 再送のとき、作成済みの決済の client_secret を Stripe から取り直す（データベースには保存しない） */
export async function retrieveIntent(id: string): Promise<{ status: string; clientSecret: string } | null> {
  if (!/^pi_[A-Za-z0-9_]+$/.test(id)) return null;
  const r = await stripe(`payment_intents/${id}`, undefined, undefined, "GET").catch(() => null);
  if (!r || !r.ok || typeof r.data.client_secret !== "string" || typeof r.data.status !== "string") return null;
  return { status: r.data.status, clientSecret: r.data.client_secret };
}

/** prepare_card_payment / prepare_payment_at_submit / prepare_additional_payment の戻り値 */
export type PreparedCard = {
  payment_id: string;
  submission_id: string;
  amount: number;
  currency: Currency;
  receipt_no: string;
  kind: string;
  email: string | null;
  locale: string;
  page_locale: string | null;
  additional?: boolean;
};

/** Stripe にセッションを作る。作れなければ null（呼び出し側で請求を取り消す。原因は lastError） */
export let lastError = "";
export async function createSession(p: PreparedCard): Promise<{ session: string; url: string; expires: string } | null> {
  lastError = "";
  const loc = p.page_locale && PAGE_LOCALES.includes(p.page_locale) ? p.page_locale : p.locale === "ja" ? "ja" : "en";
  const name = SERVICE_NAMES[p.kind] ?? { ja: "サービス", en: "Service" };
  const extra = p.additional ? (loc === "ja" ? " 追加" : " additional") : "";
  const back = (status: string) => `${siteUrl}/${loc}/apply/payment/?status=${status}&r=${encodeURIComponent(p.receipt_no)}`;
  const now = Math.floor(Date.now() / 1000);
  const params = sessionParams({
    submissionId: p.submission_id, paymentId: p.payment_id, receiptNo: p.receipt_no, amount: p.amount, currency: p.currency,
    productName: `SONARIA ${loc === "ja" ? name.ja : name.en}${extra} (${p.receipt_no})`, customerEmail: p.email,
    successUrl: back("success"), cancelUrl: back("cancel"), nowSeconds: now,
  });
  params.set("locale", loc);
  const r = await stripe("checkout/sessions", params, p.payment_id);
  const session = typeof r.data.id === "string" ? r.data.id : null;
  const url = typeof r.data.url === "string" ? r.data.url : null;
  if (!r.ok || !session || !url) {
    lastError = stripeErrorText(r.data, r.status);
    console.error("checkout create failed", lastError);
    return null;
  }
  const expires = new Date((typeof r.data.expires_at === "number" ? r.data.expires_at : now + CHECKOUT_TTL_SECONDS) * 1000).toISOString();
  return { session, url, expires };
}

/** 返金（全額は amount を省く）。記録は Webhook の charge.refunded で入る */
export async function refund(intent: string, amount: number | null, idempotencyKey: string): Promise<boolean> {
  if (!/^pi_[A-Za-z0-9_]+$/.test(intent)) return false;
  const params = new URLSearchParams();
  params.set("payment_intent", intent);
  if (amount != null) params.set("amount", String(amount));
  params.set("reason", "requested_by_customer");
  const r = await stripe("refunds", params, idempotencyKey).catch(() => null);
  if (!r || !r.ok) console.error("refund failed", r?.status ?? "network");
  return !!r && r.ok;
}
