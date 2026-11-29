// お客さんのフォームに「いま使える支払い方法」を教える（公開エンドポイント・読み取りだけ）
// - カード: 鍵がそろっていれば公開可能キー（pk_…、公開してよい値）を返す。そろっていなければ使えないと返す（払えるふりをしない）
// - 銀行振込: 振込先が設定されているか（振込先そのものは返さない。申込の完了時だけ受付関数が返す）
// 公開可能キーをサイトのビルドに埋め込まないので、設定を変えてもサイトの作り直しは要らない
// 設計: docs/payments/PAYMENTS_DESIGN.md「12. 設定の確かめ方」
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin } from "../_shared/validate.ts";
import { readiness } from "../_shared/checkout.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin, origins)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET" && req.method !== "POST") return new Response(null, { status: 405, headers: cors(origin) });
  if (!isAllowedOrigin(origin, origins)) return new Response(JSON.stringify({ error: "origin_not_allowed" }), { status: 403, headers: { ...cors(origin), "Content-Type": "application/json" } });
  const r = readiness();
  let bank = false;
  try {
    if (sql) bank = ((await sql`select exists (select 1 from private.settings where key = 'bank_transfer_info') as ok`)[0] as { ok: boolean }).ok;
  } catch (e) {
    console.error("payment-config bank check failed", e instanceof Error ? e.message : "unknown");
  }
  const body = { card: r.ok ? { available: true, publishableKey: r.publishableKey } : { available: false }, bankTransfer: { available: bank } };
  return new Response(JSON.stringify(body), { status: 200, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
});
