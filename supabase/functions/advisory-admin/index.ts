// Web・AI 顧問と広告枠の、Stripe を伴う管理人の操作（管理画面からだけ呼ぶ）
// - switch_plan: 払い方の変更を予約する（今の期間の終わりから。Subscription Schedule）
// - ad_create: 顧問のオプションの広告枠を作る → 2026-12-14 からは作らない（データベースが ad_option_closed で断る。決定 0019）
// - ad_checkout: 支払い前の顧問のオプションの広告枠の決済画面を作り直す（期限切れのとき。既にある枠だけ）
// - ad_reject: 広告枠だけの申込の不合格。枠を止め、Stripe のサブスクを即時解約する（返金はしない。向山さんが Stripe で行う）
// - ad_cancel_period_end: 広告枠だけの契約を「月の終わりで止める」（Stripe の cancel_at_period_end）
// - ad_approve: 広告枠だけの申込の合格。広告を出し始め、Stripe の次の請求日を「今日の1か月後」へ動かす（期間は掲載を始めた日から数える。日割りの請求・返金はしない）
// ログイン中のトークンで本人を確かめ、public.admins にいる人だけを通す。金額はデータベースの値だけを使う
// 設計: docs/payments/ADVISORY_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { stripeState } from "../_shared/checkout.ts";
import { CATEGORY, parseActions, PLANS } from "../_shared/advisory.ts";
import { cancelAtPeriodEnd, createSubscriptionCheckout, ensureProduct, runActions, scheduleSwitch } from "../_shared/advisoryStripe.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const AD_BACK_PATH = "business/web/advisory/ad/";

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

async function userIdOf(req: Request): Promise<string | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !supabaseUrl) return null;
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anonKey }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) return null;
  const u = (await res.json()) as { id?: string };
  return typeof u.id === "string" && UUID.test(u.id) ? u.id : null;
}

const KNOWN = ["not_admin", "not_found", "invalid_state", "same_plan", "prices_not_set", "advisory_not_active", "ad_price_not_set", "category_full", "ad_already_in_category", "not_advisory",
  "ad_option_closed", "not_paid", "not_ad", "invalid"];
const dbError = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  return KNOWN.find((k) => m.includes(k)) ?? null;
};

type Prepared = {
  placement_id: string; contract_id: string; amount: number; customer: string | null; email: string; locale: string; contract_no: string; product: string | null;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);
  const userId = await userIdOf(req).catch(() => null);
  if (!userId) return json(401, { error: "unauthorized" }, origin);
  const admin = await sql`select 1 from public.admins where user_id = ${userId}::uuid`;
  if (admin.length === 0) return json(403, { error: "not_admin" }, origin);

  let body: { action?: unknown; contractId?: unknown; placementId?: unknown; plan?: unknown; category?: unknown; reason?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }
  const state = stripeState();
  if (state !== "ok") return json(503, { error: state }, origin);

  try {
    if (body.action === "switch_plan") {
      if (typeof body.contractId !== "string" || !UUID.test(body.contractId) || typeof body.plan !== "string" || !PLANS.includes(body.plan as never)) {
        return json(400, { error: "invalid" }, origin);
      }
      const p = ((await sql`select private.advisory_prepare_switch(${body.contractId}::uuid, ${userId}::uuid, ${body.plan}) as p`)[0] as {
        p: { subscription: string; plan: string; months: number; amount: number; product: string | null };
      }).p;
      const product = await ensureProduct(sql, "advisory", p.product);
      if (!product) return json(502, { error: "stripe_error" }, origin);
      const r = await scheduleSwitch({ subscription: p.subscription, product, amount: p.amount, months: p.months });
      if ("error" in r) {
        console.error("switch failed", r.error);
        return json(502, { error: "stripe_error", detail: r.error }, origin);
      }
      await sql`select private.advisory_record_switch(${body.contractId}::uuid, ${userId}::uuid, ${p.plan}, ${p.amount}::int, ${r.schedule})`;
      return json(200, { status: "scheduled", plan: p.plan, amount: p.amount }, origin);
    }

    if (body.action === "ad_create" || body.action === "ad_checkout") {
      let p: Prepared;
      if (body.action === "ad_create") {
        if (typeof body.contractId !== "string" || !UUID.test(body.contractId) || typeof body.category !== "string" || !CATEGORY.test(body.category)) {
          return json(400, { error: "invalid" }, origin);
        }
        p = ((await sql`select private.ad_prepare(${body.contractId}::uuid, ${userId}::uuid, ${body.category}) as p`)[0] as { p: Prepared }).p;
      } else {
        if (typeof body.placementId !== "string" || !UUID.test(body.placementId)) return json(400, { error: "invalid" }, origin);
        const rows = await sql`
          select a.id as placement_id, a.contract_id, a.amount_jpy as amount, c.stripe_customer as customer, c.email, c.locale, c.contract_no,
                 (select stripe_product_ad from public.advisory_config where id = 1) as product
          from public.ad_placements a join public.advisory_contracts c on c.id = a.contract_id
          where a.id = ${body.placementId}::uuid and a.status = 'pending' and c.status = 'active' and c.service = 'advisory'`;
        if (rows.length === 0) return json(409, { error: "invalid_state" }, origin);
        p = rows[0] as Prepared;
      }
      const product = await ensureProduct(sql, "ad", p.product);
      const created = product
        ? await createSubscriptionCheckout({
            kind: "ad", service: "ad_option", id: p.placement_id, contractId: p.contract_id, product, amount: p.amount, months: 1,
            customer: p.customer, email: p.customer ? null : p.email, locale: p.locale, backPath: AD_BACK_PATH, ref: p.contract_no,
          })
        : null;
      if (!created) {
        if (body.action === "ad_create") await sql`select private.ad_abandon(${p.placement_id}::uuid)`.catch(() => {});
        return json(502, { error: "stripe_error" }, origin);
      }
      await sql`select private.ad_attach_checkout(${p.placement_id}::uuid, ${created.session})`;
      return json(200, { placementId: p.placement_id, amount: p.amount, url: created.url }, origin);
    }

    // 広告枠だけの申込の不合格（決定 0019）。返金の Stripe API は呼ばない
    if (body.action === "ad_reject") {
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (typeof body.placementId !== "string" || !UUID.test(body.placementId) || reason.length < 1 || reason.length > 500) {
        return json(400, { error: "invalid" }, origin);
      }
      const r = ((await sql`select private.ad_reject(${body.placementId}::uuid, ${userId}::uuid, ${reason}) as r`)[0] as {
        r: { contract_id: string; contract_no: string; actions: unknown };
      }).r;
      // 解約に失敗しても不合格の記録は残る（待ち行列に残り、次の Stripe の通知のときにやり直す。8 回失敗したら「要対応」）
      const ok = await runActions(sql, parseActions(r.actions));
      return json(200, { status: "rejected", contractNo: r.contract_no, stripe: ok ? "cancelled" : "retry", refund: "manual_stripe" }, origin);
    }

    // 広告枠だけの申込の合格（決定 0019）。広告を出し始め、Stripe の次の請求日を動かす
    if (body.action === "ad_approve") {
      if (typeof body.placementId !== "string" || !UUID.test(body.placementId)) return json(400, { error: "invalid" }, origin);
      const r = ((await sql`select private.ad_approve(${body.placementId}::uuid, ${userId}::uuid) as r`)[0] as {
        r: { contract_id: string; contract_no: string; placement_id: string; actions: unknown };
      }).r;
      // 請求日を動かせなくても合格の記録は残る（待ち行列に残り、次の Stripe の通知のときにやり直す。8 回失敗したら「要対応」）
      // 鍵が無い・本番の鍵が未承認のときは runActions が操作を見送って true を返すので、実際に Stripe を呼べたかは鍵の状態も見て決める
      const ready = stripeState() === "ok";
      const ok = await runActions(sql, parseActions(r.actions));
      return json(200, { status: "approved", contractNo: r.contract_no, stripe: ready && ok ? "billing_moved" : "retry" }, origin);
    }

    // 広告枠だけの契約を「月の終わりで止める」（お客さまの問い合わせを受けて。ポータルで止めたのと同じ）
    if (body.action === "ad_cancel_period_end") {
      if (typeof body.contractId !== "string" || !UUID.test(body.contractId)) return json(400, { error: "invalid" }, origin);
      const p = ((await sql`select private.ad_cancel_prepare(${body.contractId}::uuid, ${userId}::uuid) as p`)[0] as { p: { subscription: string } }).p;
      const r = await cancelAtPeriodEnd(p.subscription);
      if ("error" in r) {
        console.error("ad cancel at period end failed", r.error);
        return json(502, { error: "stripe_error" }, origin);
      }
      await sql`select private.ad_cancel_record(${body.contractId}::uuid, ${userId}::uuid)`;
      return json(200, { status: "cancel_scheduled", cancelAt: r.cancelAt }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    const known = dbError(e);
    if (known) return json(known === "not_admin" ? 403 : known === "not_found" ? 404 : 409, { error: known }, origin);
    console.error("advisory-admin failed", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
