// 楽譜ページの広告枠（直販の広告。広告枠だけの申込で承認した枠と、既にある顧問のオプションの枠。当たらない表示は AdSense）。公開エンドポイント
// - serve: 分野を受け取り、出す広告（タイトル・文・リンク・画像）か null を返す。順番の回し方と上限はデータベース（private.ad_serve）
// - click: 広告のクリックを数える
// 閲覧者の個人情報（IP・Cookie）は保存しない。送信元ごとの回数の制限だけ、IP のソルト付きハッシュで数える
// 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { CATEGORY } from "../_shared/advisory.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
// 1 つの送信元が 1 時間に数えられる表示・クリックの上限（水増しを抑える）
const servePerHour = Number(Deno.env.get("AD_SERVE_PER_HOUR") ?? "120") || 120;
const clickPerHour = Number(Deno.env.get("AD_CLICK_PER_HOUR") ?? "30") || 30;
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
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
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(200, { ad: null }, origin);

  let body: { action?: unknown; category?: unknown; id?: unknown };
  try {
    const text = await req.text();
    if (text.length > 2000) return json(413, { error: "too_large" }, origin);
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  try {
    if (body.action === "serve") {
      if (typeof body.category !== "string" || !CATEGORY.test(body.category)) return json(400, { error: "invalid" }, origin);
      const r = ((await sql`select private.ad_serve(${body.category}, ${ip}, ${servePerHour}::int) as r`)[0] as {
        r: { id: string; title: string; body: string | null; link: string; image: string | null } | null;
      }).r;
      if (!r) return json(200, { ad: null }, origin);
      // 画像は公開のバケット ad-creatives に置いたものだけ（管理画面から登録）
      const image = r.image && supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/ad-creatives/${r.image}` : null;
      return json(200, { ad: { id: r.id, title: r.title, body: r.body, link: r.link, image } }, origin);
    }
    if (body.action === "click") {
      if (typeof body.id !== "string" || !UUID.test(body.id)) return json(400, { error: "invalid" }, origin);
      await sql`select private.ad_click(${body.id}::uuid, ${ip}, ${clickPerHour}::int)`;
      return json(200, { ok: true }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    // 広告の失敗でページを止めない（画面は AdSense を出す）
    console.error("ads failed", e instanceof Error ? e.message : "unknown");
    return json(200, { ad: null }, origin);
  }
});
