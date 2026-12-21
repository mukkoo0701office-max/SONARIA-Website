// 案件（フォームの申込・問い合わせ）への返信を、管理画面から直接送る（2026-12-21。管理画面の点検の 7）
// - 認証: ログインのトークンを Supabase Auth で確かめ、public.admins に登録された人だけ
// - 宛先は画面から受け取らず、案件の行（public.submissions.contact_email）から読む（ほかの宛先へ送れないように）
// - 送信元はレッスンのメールと同じ認証済みドメインの送信元（LESSON_MAIL_FROM）。未設定なら送らず not_ready を返す（画面はメールアプリで開く形に戻る）
// - お客さまの返事の届き先（Reply-To）は REPLY_MAIL_REPLY_TO、無ければ管理人への通知先 ADMIN_NOTIFY_EMAIL。
//   どちらも無いと返事が送信元（受け取らない宛先のことがある）に届いてしまうので、送れない状態（ready = false）にする
// - 送信 ID（requestId）を Resend の Idempotency-Key にし、記録に失敗して押し直しても同じメールは 2 通にならない
// - 送ったことの記録（対応記録・状態）は、送信が成功したあと画面がこれまでどおり記録する
// - 鍵は環境変数から読む（ファイルに書かない）
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
const mailFrom = Deno.env.get("LESSON_MAIL_FROM") ?? "";
const replyTo = (Deno.env.get("REPLY_MAIL_REPLY_TO") || Deno.env.get("ADMIN_NOTIFY_EMAIL") || "").trim();
const resendApi = (Deno.env.get("RESEND_API_BASE") ?? "https://api.resend.com").replace(/\/$/, "");
const ready = Boolean(resendKey && mailFrom && replyTo);

const SUBJECT_MAX = 300;
const BODY_MAX = 20000;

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

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json(400, { error: "invalid" }, origin);
  }

  // 送れる状態か（画面の「このまま送る」を出すかどうか）
  if (b.action === "status") return json(200, { ready }, origin);
  if (b.action !== "send") return json(400, { error: "invalid" }, origin);

  const submissionId = typeof b.submissionId === "string" && UUID.test(b.submissionId) ? b.submissionId : null;
  const requestId = typeof b.requestId === "string" && UUID.test(b.requestId) ? b.requestId : null;
  const subject = typeof b.subject === "string" ? b.subject.trim() : "";
  const body = typeof b.body === "string" ? b.body : "";
  // 件名の改行はヘッダーを壊すので断る
  if (!submissionId || !requestId || !subject || subject.length > SUBJECT_MAX || /[\r\n]/.test(subject) || !body.trim() || body.length > BODY_MAX) return json(400, { error: "invalid" }, origin);
  if (!ready) return json(200, { status: "not_ready" }, origin);

  // 宛先は案件の行から（ゴミ箱の案件には送らない）
  const rows = (await sql`select contact_email from public.submissions where id = ${submissionId}::uuid and trashed_at is null`) as { contact_email: string }[];
  const to = rows[0]?.contact_email?.trim();
  if (!to) return json(404, { error: "not_found" }, origin);

  try {
    const res = await fetch(`${resendApi}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `case-reply-${requestId}` },
      body: JSON.stringify({ from: mailFrom, to: [to], subject, text: body, reply_to: replyTo }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return json(200, { status: "failed", error: `Resend ${res.status}${data.message ? `: ${data.message}` : ""}` }, origin);
    return json(200, { status: "sent", messageId: data.id ?? "" }, origin);
  } catch {
    return json(200, { status: "failed", error: "network" }, origin);
  }
});
