// 楽譜の作品ページの「役に立った」とコメントの受け口（公開エンドポイント。決定 0032）
// - POST だけ。本文は { action: "helpful", work, token, on } か { action: "comment", work, name?, body, locale, website }
// - 数とコメントを読むのは、データベースの公開の関数（public.score_feedback・public.score_comments_list）。この関数は書き込みだけ
// - サイトの Origin だけを受け付ける（ALLOWED_ORIGINS。submit と同じ）
// - 荒らしへの備え: 送信元ごと・サイト全体の回数の制限、URL・連絡先の入った文を断る、人には見えない欄（website）、同じ文の連投をまとめる
// - 保存しないもの: IP アドレス（回数の制限のソルト付きハッシュだけを 1 日）、ブラウザの情報、「役に立った」の元の乱数
// - ログにはエラーの種類だけを出す。コメントの中身は出さない
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin } from "../_shared/validate.ts";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { helpfulHash, SF_MAX_BODY_BYTES, SF_TOKEN, SF_WORK, validateComment } from "../_shared/scoreFeedback.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
// 回数の制限 [提案]
const HELPFUL_PER_HOUR = 60; // 1 つの送信元が 1 時間に押せる回数（取り消しも数える）
const HELPFUL_PER_WORK_DAY = 20; // 1 つの送信元から 1 作品に付けられる数（24 時間）
const HELPFUL_ALL_PER_HOUR = 300; // サイト全体で 1 時間に付けられる数（送信元を書き換えた水増しの歯止め）
const COMMENTS_PER_HOUR = 5; // 1 つの送信元が 1 時間に送れるコメント
const COMMENTS_ALL_PER_HOUR = 60; // サイト全体で 1 時間に受け取るコメント

const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (isAllowedOrigin(origin, origins)) h["Access-Control-Allow-Origin"] = origin as string;
  return h;
}
const json = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "origin_not_allowed" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (new TextEncoder().encode(text).length > SF_MAX_BODY_BYTES) return json(413, { error: "too_long" }, origin);
    const parsed = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not object");
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { error: "invalid" }, origin);
  }
  // 送信元 IP（Supabase のゲートウェイが付ける）。データベースにはソルト付きハッシュだけが 1 日残る
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";

  try {
    if (body.action === "helpful") {
      const { work, token, on } = body;
      if (typeof work !== "string" || !SF_WORK.test(work) || typeof token !== "string" || !SF_TOKEN.test(token) || typeof on !== "boolean") {
        return json(400, { error: "invalid" }, origin);
      }
      const hash = await helpfulHash(work, token);
      const r = ((await sql`select private.score_helpful_set(${work}, ${hash}, ${on}, ${ip}, ${HELPFUL_PER_HOUR}::int, ${HELPFUL_PER_WORK_DAY}::int, ${HELPFUL_ALL_PER_HOUR}::int) as r`)[0] as {
        r: { result: string; helpful: number };
      }).r;
      if (r.result !== "ok") return json(429, { error: "rate_limited", helpful: r.helpful }, origin);
      return json(200, { helpful: r.helpful }, origin);
    }

    if (body.action === "comment") {
      const v = validateComment(body);
      if (!v.ok) return json(400, v.field ? { error: v.error, field: v.field } : { error: v.error }, origin);
      // 人には見えない欄に何か入っていれば自動の書き込み。気づかれないよう、受け取ったのと同じ返事をして捨てる
      if (body.website !== undefined && body.website !== "") return json(200, { status: "pending" }, origin);
      const c = v.value;
      const status = ((await sql`select private.score_comment_add(${c.work}, ${c.name}, ${c.body}, ${c.locale}, ${ip}, ${COMMENTS_PER_HOUR}::int, ${COMMENTS_ALL_PER_HOUR}::int) as s`)[0] as { s: string }).s;
      if (status === "rate_limited") return json(429, { error: "rate_limited" }, origin);
      if (status === "closed") return json(409, { error: "closed" }, origin);
      // 管理人への知らせ（1 日 1 通まで）。失敗しても受け付けは成功のまま
      await dispatchAdminNotifications(sql as unknown as Parameters<typeof dispatchAdminNotifications>[0], 5);
      return json(200, { status }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    const code = typeof e === "object" && e !== null && typeof (e as { code?: unknown }).code === "string" ? (e as { code: string }).code : "";
    console.error("score-feedback failed", e instanceof Error ? e.name : "unknown", code);
    return json(500, { error: "server_error" }, origin);
  }
});
