// Web・AI 顧問・ホームページの更新サポート・楽譜ページの広告枠だけの申込（公開エンドポイント。body の service で分ける。無ければ顧問）
// - 払い方・事業者名・担当者名・メール・同意を受け取り、契約を「申込」で作って、Stripe のサブスクの決済画面の URL を返す
// - 金額はデータベースの今の価格だけを使う。画面で見せた金額と違えば price_changed（作らない）
// - 受付停止・価格未設定・カード決済の鍵が無いときは申込を受けない（払えるふりをしない）
// - 有効にするのは Webhook だけ（戻り先のページでは判定しない）
// - 広告枠（service = "ad"。決定 0019）: 分野・見出し・本文・リンク先も受け取り、下書きとして保存する。支払っても、管理人の承認まで表示しない
// 設計: docs/payments/ADVISORY_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, MAX_BODY_BYTES, UUID } from "../_shared/validate.ts";
import { isTestRequest, TEST_MAX_PER_HOUR } from "../_shared/testToken.ts";
import { stripe, stripeState } from "../_shared/checkout.ts";
import { validateApply } from "../_shared/advisory.ts";
import { createSubscriptionCheckout, ensureProduct } from "../_shared/advisoryStripe.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const maxPerHour = Number(Deno.env.get("RATE_LIMIT_PER_HOUR") ?? "10") || 10;
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
// 広告枠の申込ページは frontend/src/app/[locale]/business/web/ads/apply/（data/adApply.ts の adApplyPath）
const BACK_PATH = { advisory: "business/web/advisory/apply/", support: "business/web/support/apply/", ad: "business/web/ads/apply/" } as const;

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info, idempotency-key, x-sonaria-test",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin, origins)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
const json = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

type Applied = {
  result: string; contract_id?: string; contract_no?: string; status?: string; session?: string | null; plan?: string; months?: number;
  amount?: number; email?: string; locale?: string; product?: string | null; min_until?: string | null;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  const key = req.headers.get("idempotency-key") ?? "";
  if (!UUID.test(key)) return json(400, { error: "invalid_idempotency_key" }, origin);
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return json(413, { error: "too_large" }, origin);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }
  const v = validateApply(body);
  if (!v.ok) return json(400, { error: "invalid", fields: v.errors }, origin);

  // カード決済が使えないときは申込を作らない（鍵が無い・本番の鍵が未承認）
  const state = stripeState();
  if (state !== "ok") return json(503, { error: "card_unavailable" }, origin);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  // テスト送信（合言葉つき）は CI と運営者の確認用。数に入れない
  const test = isTestRequest(req);
  try {
    const max = test ? TEST_MAX_PER_HOUR : maxPerHour;
    const service = v.value.service;
    const ad = v.value.ad;
    // 更新サポートは月払いだけ（private.support_apply）。広告枠は月払いだけ・1 分野（private.ad_apply）。顧問は払い方を選ぶ（private.advisory_apply）
    const a = service === "support"
      ? ((await sql`select private.support_apply(${key}::uuid, ${ip}, ${max}::int,
          ${v.value.amountShown}::int, ${v.value.business}, ${v.value.contact}, ${v.value.email}, ${v.value.locale}, ${test}) as r`)[0] as { r: Applied }).r
      : service === "ad" && ad
      ? ((await sql`select private.ad_apply(${key}::uuid, ${ip}, ${max}::int, ${ad.category},
          ${v.value.amountShown}::int, ${v.value.business}, ${v.value.contact}, ${v.value.email}, ${v.value.locale},
          ${ad.title}, ${ad.body}, ${ad.link}, ${test}) as r`)[0] as { r: Applied }).r
      : ((await sql`select private.advisory_apply(${key}::uuid, ${ip}, ${max}::int, ${v.value.plan},
          ${v.value.amountShown}::int, ${v.value.business}, ${v.value.contact}, ${v.value.email}, ${v.value.locale}, ${test}) as r`)[0] as { r: Applied }).r;
    if (a.result === "rate_limited") return json(429, { error: "rate_limited" }, origin);
    if (a.result === "closed") return json(409, { error: "closed" }, origin);
    if (a.result === "price_changed") return json(409, { error: "price_changed", amount: a.amount }, origin);
    if (a.result === "already_active") return json(409, { error: "already_active" }, origin);
    if (a.result === "category_full") return json(409, { error: "category_full" }, origin);

    // 同じ送信の再送: 決済画面がまだ使えればその URL を返す（請求を増やさない）
    if (a.result === "duplicate") {
      if (a.status !== "applied" || !a.session) return json(200, { contractNo: a.contract_no, status: a.status }, origin);
      const s = await stripe(`checkout/sessions/${a.session}`, undefined, undefined, "GET").catch(() => null);
      const url = s && s.ok && s.data.status === "open" && typeof s.data.url === "string" ? s.data.url : null;
      return json(200, { contractNo: a.contract_no, status: a.status, url }, origin);
    }

    const cfg = (await sql`select stripe_product_advisory as a, stripe_product_support as s, stripe_product_ad_only as o from public.advisory_config where id = 1`)[0] as {
      a: string | null; s: string | null; o: string | null;
    };
    const product = service === "support"
      ? await ensureProduct(sql, "support", cfg.s)
      : service === "ad"
      ? await ensureProduct(sql, "ad_only", cfg.o)
      : await ensureProduct(sql, "advisory", cfg.a);
    const created = product
      ? await createSubscriptionCheckout({
          kind: "advisory", service, minUntil: a.min_until ?? null,
          id: a.contract_id!, contractId: a.contract_id!, product, amount: a.amount!, months: a.months!,
          // 通知（Webhook）での扱いは顧問と同じ契約の流れ（metadata の kind は advisory のまま。契約の service で見分ける）。
          // 広告枠だけの契約もサブスクは契約に結ぶ（顧問のオプションの枠のように広告枠には結ばない）
          customer: null, email: a.email!, locale: a.locale!, backPath: BACK_PATH[service], ref: a.contract_no!,
        })
      : null;
    if (!created) {
      // 決済画面を作れなかった申込は「取りやめ」にする（お客さまには「いまは申し込めない」と出す）。広告枠だけの申込は枠も止める
      if (service === "ad") await sql`select private.ad_apply_abandon(${a.contract_id!}::uuid, 'checkout_failed')`.catch(() => {});
      else await sql`select private.advisory_abandon(${a.contract_id!}::uuid, 'checkout_failed')`.catch(() => {});
      return json(502, { error: "stripe_error" }, origin);
    }
    await sql`select private.advisory_attach_checkout(${a.contract_id!}::uuid, ${created.session})`;
    return json(200, { contractNo: a.contract_no, status: "applied", url: created.url }, origin);
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (m.includes("invalid")) return json(400, { error: "invalid" }, origin);
    console.error("advisory apply failed", m || "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
