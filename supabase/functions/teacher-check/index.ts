// 講師の AI 確認の順番待ちを処理する（決定 0014）。
// 呼び出し元: 毎時の定期処理（.github/workflows/teacher-check.yml。公開キーで呼ぶ）と、管理画面（写真を承認した直後）
// - 本文 {} … 期限の来た講師を最大 5 人
// - 本文 { id } … その講師だけ（期限が来ていれば）
// - 本文 { action: "digest" } … 週 1 回のまとめ（管理人へのメール。人数と金額だけを返す。6 日以内に送っていれば何もしない）
// データベースの状態が示す仕事だけをするので、誰が何度呼んでも結果は同じ。送信元ごとの回数制限を掛ける
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { runTeacherChecks, weeklyDigest } from "../_shared/teacherCheck.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const maxPerHour = Number(Deno.env.get("TEACHER_CHECK_LIMIT_PER_HOUR") ?? "30") || 30;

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

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  // ブラウザからは許可したサイトだけ。定期処理（Origin なし）は通す
  if (origin && !isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  let id: string | null = null;
  let digest = false;
  try {
    const text = await req.text();
    if (text.length > 500) return json(413, { error: "too_large" }, origin);
    const body = text ? (JSON.parse(text) as { id?: unknown; action?: unknown }) : {};
    if (body.action !== undefined) {
      if (body.action !== "digest") return json(400, { error: "invalid_action" }, origin);
      digest = true;
    }
    if (body.id !== undefined) {
      if (typeof body.id !== "string" || !UUID.test(body.id)) return json(400, { error: "invalid_id" }, origin);
      id = body.id;
    }
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  try {
    const rows = await sql`select private.rate_ok_ns(${ip}, 'teacher_check', ${maxPerHour}::int) as ok`;
    if (!(rows[0] as { ok: boolean } | undefined)?.ok) return json(429, { error: "rate_limited" }, origin);
    if (digest) {
      const r = await weeklyDigest(sql as never);
      return json(200, r, origin);
    }
    const r = await runTeacherChecks(sql as never, { id, limit: id ? 1 : 5, budgetMs: 50000 });
    return json(200, r, origin);
  } catch (e) {
    console.error("teacher-check error", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
