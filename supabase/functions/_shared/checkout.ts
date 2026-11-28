// Stripe Checkout のセッションを作る共通処理（admin-checkout と submit から使う）
// - 金額・通貨はデータベースで準備した値（prepare_* の戻り値）だけを使う。画面から受け取らない
// - 本番の鍵（sk_live_…）は STRIPE_ALLOW_LIVE=true のときだけ使う（運営者の承認なしに本番決済をしない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」「10. 申込の直後の支払い」
import { CHECKOUT_TTL_SECONDS, isLiveKey, sessionParams, type Currency } from "./stripe.ts";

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

export async function stripe(path: string, params?: URLSearchParams, idempotencyKey?: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${stripeApi}/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: params?.toString() ?? "",
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

/** 古いセッションを Stripe でも失効させる（すでに完了・失効していれば何もしない） */
export async function expireSessions(ids: string[]) {
  for (const id of ids) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) continue;
    const r = await stripe(`checkout/sessions/${id}/expire`).catch(() => null);
    if (r && !r.ok && r.status !== 400) console.error("expire failed", r.status);
  }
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

/** Stripe にセッションを作る。作れなければ null（呼び出し側で請求を取り消す） */
export async function createSession(p: PreparedCard): Promise<{ session: string; url: string; expires: string } | null> {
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
    console.error("checkout create failed", r.status);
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
