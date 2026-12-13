// 管理画面の「アクセス」に GA4（Google アナリティクス）の数字を出す。管理画面からだけ呼ぶ（2026-12-10 運営者の指示）
// - 認証: ログインのトークンを Supabase Auth で確かめ、public.admins に登録された人だけ
// - GA4 Data API（読み取りのみ）をサービスアカウントで呼ぶ。鍵は Supabase の secrets だけに置く（リポジトリに置かない）
//     GA4_PROPERTY_ID          … GA4 のプロパティ ID（数字。G-… の測定 ID ではない）
//     GA4_SERVICE_ACCOUNT_JSON … サービスアカウントの鍵（JSON そのもの。GA4 のプロパティに「閲覧者」として追加しておく）
// - 未設定なら 503 not_configured（画面は「未接続」と出す）
// - GA4 の数字は集計に 24〜48 時間かかることがある。個人を特定できる情報は扱わない（ページ・日付・件数だけ）
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const propertyId = (Deno.env.get("GA4_PROPERTY_ID") ?? "").replace(/^properties\//, "").trim();
const saRaw = Deno.env.get("GA4_SERVICE_ACCOUNT_JSON") ?? "";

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

// ── サービスアカウントでアクセストークンを得る（JWT を RS256 で署名。トークンは 50 分使い回す） ──
type ServiceAccount = { client_email: string; private_key: string };
let cached: { token: string; exp: number } | null = null;

const b64url = (data: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp > now + 60) return cached.token;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/analytics.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  );
  const sig = b64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${sig}` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`token_${res.status}`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: t.access_token, exp: now + Math.min(t.expires_in, 3000) };
  return t.access_token;
}

type Row = { dimensionValues: { value: string }[]; metricValues: { value: string }[] };

async function runReport(sa: ServiceAccount, body: unknown): Promise<Row[]> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken(sa)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`ga4_${res.status}`);
  return ((await res.json()) as { rows?: Row[] }).rows ?? [];
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ymd = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "origin_not_allowed" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);
  const user = await userIdOf(req).catch(() => null);
  if (!user) return json(401, { error: "unauthorized" }, origin);
  const isAdmin = await sql`select 1 from public.admins where user_id = ${user}::uuid`;
  if (!isAdmin.length) return json(403, { error: "forbidden" }, origin);

  let sa: ServiceAccount | null = null;
  try {
    const p = JSON.parse(saRaw) as Partial<ServiceAccount>;
    if (p.client_email && p.private_key) sa = { client_email: p.client_email, private_key: p.private_key };
  } catch {
    sa = null;
  }
  if (!sa || !/^\d+$/.test(propertyId)) return json(503, { error: "not_configured" }, origin);

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json(400, { error: "invalid" }, origin);
  }
  const from = typeof b.from === "string" && ISO.test(b.from) ? b.from : daysAgo(29);
  const to = typeof b.to === "string" && ISO.test(b.to) ? b.to : daysAgo(0);
  const dateRanges = [{ startDate: from, endDate: to }];

  try {
    if (b.action === "status") return json(200, { connected: true }, origin);
    if (b.action === "pages") {
      // 日付 × ページの表示回数と利用者数（管理画面の /admin/ は計測していない）
      const rows = await runReport(sa, {
        dateRanges,
        dimensions: [{ name: "date" }, { name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }],
        limit: 25000,
      });
      return json(200, { rows: rows.map((r) => ({ date: ymd(r.dimensionValues[0].value), path: r.dimensionValues[1].value, pageviews: Number(r.metricValues[0].value), visitors: Number(r.metricValues[1].value) })) }, origin);
    }
    if (b.action === "totals") {
      // 期間の実数（日付・ページに分けない）と日ごとの実数（日付だけで分ける）。訪問者（totalUsers）を重ねて数えないため
      const [all, byDay] = await Promise.all([
        runReport(sa, { dateRanges, metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }] }),
        runReport(sa, { dateRanges, dimensions: [{ name: "date" }], metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }], limit: 400 }),
      ]);
      const first = all[0];
      return json(200, {
        pageviews: first ? Number(first.metricValues[0].value) : 0,
        visitors: first ? Number(first.metricValues[1].value) : 0,
        daily: byDay.map((r) => ({ date: ymd(r.dimensionValues[0].value), pageviews: Number(r.metricValues[0].value), visitors: Number(r.metricValues[1].value) })),
      }, origin);
    }
    if (b.action === "funnel") {
      // 販売ページの流れ（frontend/src/lib/salesFunnel.ts の sales_<段>_<商品> のイベント）。段ごとの利用者数と回数
      const rows = await runReport(sa, {
        dateRanges,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "totalUsers" }, { name: "eventCount" }],
        dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { matchType: "BEGINS_WITH", value: "sales_" } } },
        limit: 100,
      });
      return json(200, { rows: rows.map((r) => ({ event: r.dimensionValues[0].value, users: Number(r.metricValues[0].value), count: Number(r.metricValues[1].value) })) }, origin);
    }
    if (b.action === "breakdown") {
      const dim = b.kind === "device" ? "deviceCategory" : b.kind === "country" ? "country" : "sessionSource";
      const rows = await runReport(sa, {
        dateRanges,
        dimensions: [{ name: dim }],
        metrics: [{ name: "totalUsers" }],
        orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
        limit: 10,
      });
      return json(200, { rows: rows.map((r) => ({ label: r.dimensionValues[0].value || "(not set)", value: Number(r.metricValues[0].value) })) }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    // 権限の付け忘れ（403）などは画面に理由を出す
    return json(502, { error: e instanceof Error ? e.message : "ga4_error" }, origin);
  }
});
