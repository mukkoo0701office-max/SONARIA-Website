// ホームページ制作の「事前の質問フォーム」の受け口（公開エンドポイント。docs/web-business/12-questionnaire.md・決定 0018）
// - POST だけ。本文は { action: "load" | "save", token, answers? }
// - サイトの Origin だけを受け付ける（ALLOWED_ORIGINS。submit と同じ）
// - 合言葉は 43 字の base64url を先に検査し、SHA-256 にしてからデータベースの関数へ渡す（合言葉そのものは保存しない）
// - 回数制限は IP ごと 1 時間 20 回（private.rate_ok_ns の名前空間 web_questions）。読み込み・保存の両方を数える
// - ログにはエラーの種類だけを出す。合言葉・回答・IP は出さない
// - 回答は OpenAI（ChatGPT）に渡さない [確定 2026-12-13]。この関数から外部のサービスへは何も送らない
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin } from "../_shared/validate.ts";
import { hashQuestionsToken, validateQuestionnaire, WQ_MAX_BODY_BYTES, WQ_TOKEN } from "../_shared/webQuestions.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
// IP ごと 1 時間あたりの回数 [提案]
const MAX_PER_HOUR = 20;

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
// 回答を含む応答はキャッシュさせない
const json = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

type Body = Record<string, unknown>;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "origin_not_allowed" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  let body: Body;
  try {
    const text = await req.text();
    if (new TextEncoder().encode(text).length > WQ_MAX_BODY_BYTES) return json(413, { error: "too_large" }, origin);
    const parsed = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not object");
    body = parsed as Body;
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }
  for (const k of Object.keys(body)) {
    if (!["action", "token", "answers"].includes(k)) return json(400, { error: "invalid", errors: [`${k}: unknown`] }, origin);
  }
  const action = body.action;
  if (action !== "load" && action !== "save") return json(400, { error: "unknown_action" }, origin);
  // 合言葉の形を先に確かめる（形の違うものはデータベースに問い合わせない）
  const token = typeof body.token === "string" ? body.token : "";
  if (!WQ_TOKEN.test(token)) return json(401, { error: "invalid_token" }, origin);
  if (action === "load" && body.answers !== undefined) return json(400, { error: "invalid", errors: ["answers: not allowed"] }, origin);

  // 送信元 IP（Supabase のゲートウェイが付ける）。データベースにはソルト付きハッシュだけが残る
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";

  try {
    const ok = ((await sql`select private.rate_ok_ns(${ip}, 'web_questions', ${MAX_PER_HOUR}::int) as ok`)[0] as { ok: boolean }).ok;
    if (!ok) return json(429, { error: "rate_limited" }, origin);
    const hash = await hashQuestionsToken(token);

    if (action === "load") {
      const r = ((await sql`select private.web_questions_load(${hash}) as r`)[0] as { r: Record<string, unknown> }).r;
      if (r.result === "not_found") return json(401, { error: "invalid_token" }, origin);
      if (r.result === "closed") return json(410, { error: "closed" }, origin);
      return json(200, {
        receipt: r.receipt_no,
        answered: r.answered === true,
        answers: r.answers ?? null,
        editable: r.editable === true,
        answeredAt: r.answered_at ?? null,
        updatedAt: r.updated_at ?? null,
        version: r.version ?? 0,
      }, origin);
    }

    const v = validateQuestionnaire(body.answers);
    if (!v.ok) return json(400, { error: "invalid", errors: v.errors }, origin);
    // 注: postgres.js は「文字列::jsonb」を JSON の文字列値として保存してしまうため、text を経由して変換する（submit と同じ）
    const r = ((await sql`select private.web_questions_save(${hash}, ${JSON.stringify(v.value)}::text::jsonb) as r`)[0] as { r: Record<string, unknown> }).r;
    switch (r.result) {
      case "saved":
        return json(200, { status: "saved", answeredAt: r.answered_at ?? null, updatedAt: r.updated_at ?? null, version: r.version ?? 0 }, origin);
      case "locked":
        // 範囲の確認が済んだあと（枠が正式受付）。読むだけ
        return json(409, { error: "locked" }, origin);
      case "closed":
        return json(410, { error: "closed" }, origin);
      default:
        return json(401, { error: "invalid_token" }, origin);
    }
  } catch (e) {
    // 合言葉・回答はログに出さない
    // （エラーの種類とデータベースのエラーコードだけ。メッセージの詳細には値が入ることがあるため出さない）
    const code = typeof e === "object" && e !== null && typeof (e as { code?: unknown }).code === "string" ? (e as { code: string }).code : "";
    console.error("web-questions failed", e instanceof Error ? e.name : "unknown", code);
    return json(500, { error: "server_error" }, origin);
  }
});
