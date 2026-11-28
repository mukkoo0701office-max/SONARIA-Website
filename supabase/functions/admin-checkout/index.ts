// 管理人がカード決済のリンク（Stripe Checkout）を作る・無効にする（管理画面からだけ呼ぶ）
// - ログイン中のトークンで本人を確かめ、public.admins にいる人だけを通す
// - 金額は案件の確定金額（データベース）だけを使う。画面から金額を受け取らない
// - 本番の鍵（sk_live_…）は、STRIPE_ALLOW_LIVE=true が設定されるまで拒否する（運営者の承認なしに本番決済をしない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { CHECKOUT_TTL_SECONDS, isLiveKey, sessionParams, type Currency } from "../_shared/stripe.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;

const stripeKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const allowLive = Deno.env.get("STRIPE_ALLOW_LIVE") === "true";
const stripeApi = (Deno.env.get("STRIPE_API_BASE") ?? "https://api.stripe.com").replace(/\/$/, "");
const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

const PAGE_LOCALES = ["ja", "en", "de", "fr", "es", "it"];
const SERVICE_NAMES: Record<string, { ja: string; en: string }> = {
  bowing: { ja: "運指・運弓付け", en: "Fingering and bowing" },
  recording: { ja: "録音", en: "Recording" },
  performance_quote: { ja: "演奏", en: "Performance" },
  lesson: { ja: "レッスン", en: "Lesson" },
};

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin, origins)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
const json = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

/** ログイン中のトークンから利用者 ID を得る（Supabase Auth に問い合わせる） */
async function userIdOf(req: Request): Promise<string | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !supabaseUrl) return null;
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anonKey }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  const u = (await res.json()) as { id?: string };
  return typeof u.id === "string" && UUID.test(u.id) ? u.id : null;
}

async function stripe(path: string, params?: URLSearchParams, idempotencyKey?: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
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
async function expireSessions(ids: string[]) {
  for (const id of ids) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) continue;
    const r = await stripe(`checkout/sessions/${id}/expire`).catch(() => null);
    if (r && !r.ok && r.status !== 400) console.error("expire failed", r.status);
  }
}

const dbError = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  for (const k of ["not_admin", "not_found", "amount_not_confirmed", "already_paid", "invalid_state"]) if (m.includes(k)) return k;
  return null;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  const userId = await userIdOf(req).catch(() => null);
  if (!userId) return json(401, { error: "unauthorized" }, origin);

  let body: { action?: unknown; submissionId?: unknown; paymentId?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }

  // 鍵の確認（管理人の確認より後。管理人でない人に設定の有無を教えない）
  const admin = await sql`select 1 from public.admins where user_id = ${userId}::uuid`;
  if (admin.length === 0) return json(403, { error: "not_admin" }, origin);
  if (!stripeKey) return json(503, { error: "stripe_not_configured" }, origin);
  if (isLiveKey(stripeKey) && !allowLive) return json(503, { error: "live_key_blocked" }, origin);

  try {
    if (body.action === "cancel") {
      if (typeof body.paymentId !== "string" || !UUID.test(body.paymentId)) return json(400, { error: "invalid" }, origin);
      const rows = await sql`select private.cancel_card_payment(${body.paymentId}::uuid, ${userId}::uuid) as session`;
      const session = (rows[0] as { session: string | null } | undefined)?.session;
      if (session) await expireSessions([session]);
      return json(200, { status: "cancelled" }, origin);
    }

    if (body.action !== "create" || typeof body.submissionId !== "string" || !UUID.test(body.submissionId)) return json(400, { error: "invalid" }, origin);
    const prepared = (await sql`select private.prepare_card_payment(${body.submissionId}::uuid, ${userId}::uuid) as p`)[0] as { p: Record<string, unknown> };
    const p = prepared.p as { payment_id: string; amount: number; currency: Currency; receipt_no: string; kind: string; email: string | null; locale: string; page_locale: string | null; stale_sessions: string[] };
    await expireSessions(p.stale_sessions ?? []);

    const loc = p.page_locale && PAGE_LOCALES.includes(p.page_locale) ? p.page_locale : p.locale === "ja" ? "ja" : "en";
    const name = SERVICE_NAMES[p.kind] ?? { ja: "サービス", en: "Service" };
    const back = (status: string) => `${siteUrl}/${loc}/apply/payment/?status=${status}&r=${encodeURIComponent(p.receipt_no)}`;
    const now = Math.floor(Date.now() / 1000);
    const params = sessionParams({
      submissionId: body.submissionId, paymentId: p.payment_id, receiptNo: p.receipt_no, amount: p.amount, currency: p.currency,
      productName: `SONARIA ${loc === "ja" ? name.ja : name.en} (${p.receipt_no})`, customerEmail: p.email,
      successUrl: back("success"), cancelUrl: back("cancel"), nowSeconds: now,
    });
    params.set("locale", loc === "ja" ? "ja" : loc);

    const r = await stripe("checkout/sessions", params, p.payment_id);
    const session = typeof r.data.id === "string" ? r.data.id : null;
    const url = typeof r.data.url === "string" ? r.data.url : null;
    if (!r.ok || !session || !url) {
      // Stripe で作れなかった請求は取り消して残さない
      await sql`select private.cancel_card_payment(${p.payment_id}::uuid, ${userId}::uuid)`.catch(() => {});
      console.error("checkout create failed", r.status);
      return json(502, { error: "stripe_error" }, origin);
    }
    const expires = new Date((typeof r.data.expires_at === "number" ? r.data.expires_at : now + CHECKOUT_TTL_SECONDS) * 1000).toISOString();
    await sql`select private.attach_checkout(${p.payment_id}::uuid, ${session}, ${url}, ${expires}::timestamptz, ${userId}::uuid)`;
    return json(200, { paymentId: p.payment_id, url, expiresAt: expires, amount: p.amount, currency: p.currency }, origin);
  } catch (e) {
    const known = dbError(e);
    if (known) return json(known === "not_admin" ? 403 : known === "not_found" ? 404 : 409, { error: known }, origin);
    console.error("admin-checkout failed", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
