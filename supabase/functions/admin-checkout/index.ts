// 管理人がカード決済のリンク（Stripe Checkout）を作る・無効にする・差額を追加で請求する・返金する（管理画面からだけ呼ぶ）
// - ログイン中のトークンで本人を確かめ、public.admins にいる人だけを通す
// - 金額は案件の確定金額（データベース）だけを使う。画面から金額を受け取らない
// - 本番の鍵（sk_live_…）は、STRIPE_ALLOW_LIVE=true が設定されるまで拒否する（運営者の承認なしに本番決済をしない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { createSession, expireSessions, refund, stripeHealth, stripeState, type PreparedCard } from "../_shared/checkout.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;

const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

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

const dbError = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  for (const k of ["not_admin", "not_found", "amount_not_confirmed", "already_paid", "invalid_state", "invalid_amount", "web_slot_not_held", "web_price_mismatch", "open_bank_notice"]) if (m.includes(k)) return k;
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

  let body: { action?: unknown; submissionId?: unknown; paymentId?: unknown; amount?: unknown; note?: unknown; requestId?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }

  // 鍵の確認（管理人の確認より後。管理人でない人に設定の有無を教えない）
  const admin = await sql`select 1 from public.admins where user_id = ${userId}::uuid`;
  if (admin.length === 0) return json(403, { error: "not_admin" }, origin);
  // 決済の設定チェック（鍵が未設定でも答える。何が足りないかを管理人に見せるため）
  if (body.action === "health") {
    try {
      const items = await stripeHealth();
      const bank = await sql`select exists (select 1 from private.settings where key = 'bank_transfer_info') as ok`;
      items.push({ id: "bank_info", status: (bank[0] as { ok: boolean }).ok ? "ok" : "warn" });
      // 直近の「決済を開始できなかった」記録（原因の文面つき）
      const fails = await sql`
        select s.receipt_no, p.note, to_char(p.updated_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as at
        from public.payments p join public.submissions s on s.id = p.submission_id
        where p.status = 'cancelled' and (p.snapshot ->> 'auto') = 'true' order by p.updated_at desc limit 5`;
      return json(200, { items, recentFailures: fails }, origin);
    } catch (e) {
      console.error("health failed", e instanceof Error ? e.message : "unknown");
      return json(500, { error: "server_error" }, origin);
    }
  }

  const state = stripeState();
  if (state === "not_configured") return json(503, { error: "stripe_not_configured" }, origin);
  if (state === "live_key_blocked") return json(503, { error: "live_key_blocked" }, origin);

  try {
    if (body.action === "cancel") {
      if (typeof body.paymentId !== "string" || !UUID.test(body.paymentId)) return json(400, { error: "invalid" }, origin);
      const rows = await sql`select private.cancel_card_payment(${body.paymentId}::uuid, ${userId}::uuid) as session`;
      const session = (rows[0] as { session: string | null } | undefined)?.session;
      if (session) await expireSessions([session]);
      return json(200, { status: "cancelled" }, origin);
    }

    // 返金（全額または一部）。Stripe で返金し、記録は Webhook（charge.refunded）で入る
    if (body.action === "refund") {
      if (typeof body.paymentId !== "string" || !UUID.test(body.paymentId)) return json(400, { error: "invalid" }, origin);
      if (typeof body.requestId !== "string" || !UUID.test(body.requestId)) return json(400, { error: "invalid" }, origin);
      const info = (await sql`select private.refundable_card_payment(${body.paymentId}::uuid, ${userId}::uuid) as r`)[0] as { r: { intent: string; refundable: number; currency: string } };
      const amount = body.amount == null ? null : Number(body.amount);
      if (amount != null && (!Number.isInteger(amount) || amount < 1 || amount > info.r.refundable)) return json(400, { error: "invalid_amount" }, origin);
      if (info.r.refundable < 1) return json(409, { error: "invalid_state" }, origin);
      // 同じ操作の再送（連打）は Stripe の Idempotency-Key で 1 回にまとめる
      const ok = await refund(info.r.intent, amount, `refund-${body.requestId}`);
      return ok ? json(200, { status: "refund_requested", amount: amount ?? info.r.refundable, currency: info.r.currency }, origin) : json(502, { error: "stripe_error" }, origin);
    }

    // 決済リンクの作成（初回）または差額の追加決済
    let p: PreparedCard;
    if (body.action === "additional") {
      if (typeof body.submissionId !== "string" || !UUID.test(body.submissionId)) return json(400, { error: "invalid" }, origin);
      const amount = Number(body.amount);
      if (!Number.isInteger(amount)) return json(400, { error: "invalid_amount" }, origin);
      const note = typeof body.note === "string" ? body.note.slice(0, 2000) : "";
      p = ((await sql`select private.prepare_additional_payment(${body.submissionId}::uuid, ${userId}::uuid, ${amount}::int, ${note}) as p`)[0] as { p: PreparedCard }).p;
    } else if (body.action === "create") {
      if (typeof body.submissionId !== "string" || !UUID.test(body.submissionId)) return json(400, { error: "invalid" }, origin);
      const prepared = ((await sql`select private.prepare_card_payment(${body.submissionId}::uuid, ${userId}::uuid) as p`)[0] as { p: PreparedCard & { stale_sessions: string[] } }).p;
      await expireSessions(prepared.stale_sessions ?? []);
      p = { ...prepared, submission_id: body.submissionId };
    } else {
      return json(400, { error: "invalid" }, origin);
    }

    const created = await createSession(p);
    if (!created) {
      // Stripe で作れなかった請求は取り消して残さない
      await sql`select private.cancel_card_payment(${p.payment_id}::uuid, ${userId}::uuid)`.catch(() => {});
      return json(502, { error: "stripe_error" }, origin);
    }
    await sql`select private.attach_checkout(${p.payment_id}::uuid, ${created.session}, ${created.url}, ${created.expires}::timestamptz, ${userId}::uuid)`;
    return json(200, { paymentId: p.payment_id, url: created.url, expiresAt: created.expires, amount: p.amount, currency: p.currency }, origin);
  } catch (e) {
    const known = dbError(e);
    if (known) return json(known === "not_admin" ? 403 : known === "not_found" ? 404 : 409, { error: known }, origin);
    console.error("admin-checkout failed", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
