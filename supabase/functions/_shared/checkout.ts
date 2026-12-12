// Stripe Checkout のセッションを作る共通処理（admin-checkout と submit から使う）
// - 金額・通貨はデータベースで準備した値（prepare_* の戻り値）だけを使う。画面から受け取らない
// - 本番の鍵（sk_live_…）は STRIPE_ALLOW_LIVE=true のときだけ使う（運営者の承認なしに本番決済をしない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」「10. 申込の直後の支払い」
import { cardReadiness, STRIPE_API_VERSION, CHECKOUT_TTL_SECONDS, intentParams, isLiveKey, missingEvents, sessionParams, type CardReadiness, type Currency } from "./stripe.ts";

const stripeKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const allowLive = Deno.env.get("STRIPE_ALLOW_LIVE") === "true";
const stripeApi = (Deno.env.get("STRIPE_API_BASE") ?? "https://api.stripe.com").replace(/\/$/, "");
// 公開可能キー（pk_…）。公開してよい値。お客さんの画面には payment-config 関数から渡す（サイトの作り直しを不要にする）
const publishableKey = (Deno.env.get("STRIPE_PUBLISHABLE_KEY") ?? "").trim();
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
export const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

const PAGE_LOCALES = ["ja", "en", "de", "fr", "es", "it"];
const SERVICE_NAMES: Record<string, { ja: string; en: string }> = {
  bowing: { ja: "運指・運弓付け", en: "Fingering and bowing" },
  recording: { ja: "録音", en: "Recording" },
  performance_quote: { ja: "演奏", en: "Performance" },
  lesson: { ja: "レッスン", en: "Lesson" },
  // ホームページ制作（docs/decisions/0013。金額はキャンペーン枠のスナップショット）
  web_order: { ja: "ホームページ制作", en: "Website production" },
};

/** 鍵の状態。ok 以外ならカード決済を作らない */
export function stripeState(): "ok" | "not_configured" | "live_key_blocked" {
  if (!stripeKey) return "not_configured";
  if (isLiveKey(stripeKey) && !allowLive) return "live_key_blocked";
  return "ok";
}

/** お客さんのフォームでカード決済を出せるか */
export function readiness(): CardReadiness {
  return cardReadiness(stripeKey, publishableKey, allowLive);
}

export type HealthItem = { id: string; status: "ok" | "warn" | "ng"; detail?: string };

/**
 * Stripe の設定チェック（管理画面の「決済の設定チェック」）。お客さんに試してもらう前に、ここで全部確かめる
 * - 鍵の組み合わせ・Webhook の秘密
 * - Stripe のアカウント（表示名）
 * - 実際に決済（¥50）と決済画面を作ってすぐ取り消す（お金は動かない）
 * - Webhook の送信先と、受け取る通知の過不足
 */
export async function stripeHealth(): Promise<HealthItem[]> {
  const items: HealthItem[] = [];
  const r = readiness();
  items.push(stripeKey ? (isLiveKey(stripeKey) && !allowLive ? { id: "secret_key", status: "ng", detail: "live_blocked" } : { id: "secret_key", status: "ok", detail: stripeKey.startsWith("sk_test_") || stripeKey.startsWith("rk_test_") ? "test" : "live" }) : { id: "secret_key", status: "ng", detail: "missing" });
  items.push(r.ok ? { id: "publishable_key", status: "ok" } : { id: "publishable_key", status: "ng", detail: r.reason });
  items.push(webhookSecret.startsWith("whsec_") ? { id: "webhook_secret", status: "ok" } : { id: "webhook_secret", status: "ng", detail: "missing" });
  if (!stripeKey || (isLiveKey(stripeKey) && !allowLive)) return items;

  const acct = await stripe("account", undefined, undefined, "GET").catch(() => null);
  if (!acct || !acct.ok) {
    items.push({ id: "account", status: "ng", detail: acct ? stripeErrorText(acct.data, acct.status) : "network" });
    return items;
  }
  const settings = (acct.data.settings ?? {}) as Record<string, Record<string, unknown>>;
  const profile = (acct.data.business_profile ?? {}) as Record<string, unknown>;
  const name = String(settings.dashboard?.display_name ?? profile.name ?? "").trim();
  items.push(name ? { id: "account", status: "ok", detail: name } : { id: "account", status: "warn", detail: "no_name" });

  // 決済（PaymentIntent）を作って取り消す
  const it = new URLSearchParams({ amount: "50", currency: "jpy", "allowed_payment_method_types[0]": "card", description: "STRAURA 設定チェック（自動で取り消し）", "metadata[check]": "true" });
  const ir = await stripe("payment_intents", it).catch(() => null);
  if (ir && ir.ok && typeof ir.data.id === "string") {
    items.push({ id: "intent_trial", status: "ok" });
    await stripe(`payment_intents/${ir.data.id}/cancel`).catch(() => null);
  } else {
    items.push({ id: "intent_trial", status: "ng", detail: ir ? stripeErrorText(ir.data, ir.status) : "network" });
  }

  // 決済画面（Checkout。管理人の決済リンク・差額の追加決済で使う）を作って失効させる
  const now = Math.floor(Date.now() / 1000);
  const cp = sessionParams({ submissionId: "check", paymentId: "check", receiptNo: "check", amount: 50, currency: "JPY", productName: "STRAURA 設定チェック", customerEmail: null, successUrl: `${siteUrl}/`, cancelUrl: `${siteUrl}/`, nowSeconds: now });
  const cr = await stripe("checkout/sessions", cp).catch(() => null);
  if (cr && cr.ok && typeof cr.data.id === "string") {
    items.push({ id: "checkout_trial", status: "ok" });
    await stripe(`checkout/sessions/${cr.data.id}/expire`).catch(() => null);
  } else {
    items.push({ id: "checkout_trial", status: "ng", detail: cr ? stripeErrorText(cr.data, cr.status) : "network" });
  }

  // Webhook の送信先（この Supabase の stripe-webhook）と通知の種類
  // CI ではローカルの関数から本番の送信先の登録を確かめるため、STRIPE_WEBHOOK_URL で上書きできる
  const target = (Deno.env.get("STRIPE_WEBHOOK_URL") || `${supabaseUrl}/functions/v1/stripe-webhook`).replace(/\/$/, "");
  const wr = await stripe("webhook_endpoints?limit=100", undefined, undefined, "GET").catch(() => null);
  if (!wr || !wr.ok) {
    items.push({ id: "webhook_endpoint", status: "ng", detail: wr ? stripeErrorText(wr.data, wr.status) : "network" });
  } else {
    const list = (Array.isArray(wr.data.data) ? wr.data.data : []) as Record<string, unknown>[];
    const ep = list.find((e) => typeof e.url === "string" && e.url.replace(/\/$/, "") === target);
    if (!ep) items.push({ id: "webhook_endpoint", status: "ng", detail: `not_found:${target}` });
    else if (ep.status !== "enabled") items.push({ id: "webhook_endpoint", status: "ng", detail: "disabled" });
    else {
      const missing = missingEvents(Array.isArray(ep.enabled_events) ? (ep.enabled_events as string[]) : []);
      items.push(missing.length ? { id: "webhook_events", status: "ng", detail: missing.join(", ") } : { id: "webhook_events", status: "ok" });
      if (typeof ep.api_version === "string") items.push({ id: "webhook_endpoint", status: "ok", detail: ep.api_version });
      else items.push({ id: "webhook_endpoint", status: "ok" });
    }
  }
  return items;
}

export async function stripe(path: string, params?: URLSearchParams, idempotencyKey?: string, method: "POST" | "GET" | "DELETE" = "POST"): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${stripeApi}/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Stripe-Version": STRIPE_API_VERSION,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? params?.toString() ?? "" : undefined,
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
    description: `STRAURA ${loc === "ja" ? name.ja : name.en} (${p.receipt_no})`, receiptEmail: p.email,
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
    productName: `STRAURA ${loc === "ja" ? name.ja : name.en}${extra} (${p.receipt_no})`, customerEmail: p.email,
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
