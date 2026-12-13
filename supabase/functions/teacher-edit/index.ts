// 講師本人による登録内容の変更（公開エンドポイント。決定 0014）。
// 流れ: メールアドレス → 6 桁のコード（Resend で送信・10 分・5 回まで）→ 編集トークン（30 分・1 回の保存）→ 保存
// - コードの依頼には、登録の有無にかかわらず同じ応答を返す（登録しているかを調べられないようにする）。メールの送信は応答のあとに行う
// - コード・トークンはハッシュだけをデータベースに保存する。IP ごと・メールごとに回数を制限する
// - 公開プロフィールの変更は「保留中の変更」に入り、AI の確認（teacher-check と同じ）を通ってから反映する。電話番号はすぐ反映する（非公開）
// 必要な設定: RESEND_API_KEY（管理人への通知と共通）、TEACHER_MAIL_FROM（送信元。Resend で認証したドメインのアドレス）
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin } from "../_shared/validate.ts";
import {
  buildCodeMail,
  CODE_PATTERN,
  EMAIL_PATTERN,
  makeCode,
  normalizeJpPhone,
  PHOTO_UPLOAD_BUCKET,
  PHOTO_UPLOAD_PATH,
  TOKEN_PATTERN,
  validateTeacherPublic,
} from "../_shared/teacher.ts";
import { inBackground, runTeacherChecks, withTimeout } from "../_shared/teacherCheck.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
const mailFrom = Deno.env.get("TEACHER_MAIL_FROM") ?? "";
// 1 時間あたり: コードの依頼は IP ごと 10 回・メールごと 3 回、照合は IP ごと 30 回
const CODE_IP_MAX = 10;
const CODE_EMAIL_MAX = 3;
const VERIFY_IP_MAX = 30;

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

const randomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
function newToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendCode(to: string, code: string): Promise<void> {
  const mail = buildCodeMail(code);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: mailFrom, to: [to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(8000),
    });
    // 宛先・コードはログに出さない
    if (!res.ok) console.error("teacher code mail failed", res.status);
    await res.body?.cancel().catch(() => {});
  } catch (e) {
    console.error("teacher code mail error", e instanceof Error ? e.message : "unknown");
  }
}

type Body = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "forbidden_origin" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  let body: Body;
  try {
    const text = await req.text();
    if (text.length > 20000) return json(413, { error: "too_large" }, origin);
    const parsed = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not object");
    body = parsed as Body;
  } catch {
    return json(400, { error: "invalid_json" }, origin);
  }
  // 注: x-forwarded-for は前段で書き換えられる可能性があり、IP の回数制限だけでは確実に防げない（決定 0014 に記録）。
  // メールごとの回数制限・コードの誤入力 5 回での無効化・トークンの 1 回限りの保存で抑える
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";

  try {
    switch (body.action) {
      case "request_code": {
        // 送信の設定が無いときは、登録の有無に関係なく「使えない」と返す（送れないのに送ったように見せない）
        if (!resendKey || !mailFrom) return json(503, { error: "mail_not_configured" }, origin);
        const email = str(body.email);
        if (email.length > 254 || !EMAIL_PATTERN.test(email)) return json(400, { error: "invalid_email" }, origin);
        const code = makeCode(randomUint32);
        const r = ((await sql`select private.teacher_code_request(${ip}, ${email}, ${code}, ${CODE_IP_MAX}::int, ${CODE_EMAIL_MAX}::int) as r`)[0] as { r: { result: string; email?: string } }).r;
        if (r.result === "rate_limited") return json(429, { error: "rate_limited" }, origin);
        if (r.result === "issued" && r.email) inBackground(sendCode(r.email, code));
        // 登録がない場合も同じ応答
        return json(200, { status: "sent_if_registered" }, origin);
      }
      case "verify_code": {
        const email = str(body.email);
        const code = str(body.code);
        if (email.length > 254 || !EMAIL_PATTERN.test(email) || !CODE_PATTERN.test(code)) return json(400, { error: "invalid" }, origin);
        const token = newToken();
        const r = ((await sql`select private.teacher_code_verify(${ip}, ${email}, ${code}, ${token}, ${VERIFY_IP_MAX}::int) as r`)[0] as { r: { result: string } }).r;
        if (r.result === "rate_limited") return json(429, { error: "rate_limited" }, origin);
        if (r.result !== "ok") return json(400, { error: "invalid_code" }, origin);
        return json(200, { token }, origin);
      }
      case "get": {
        const token = str(body.token);
        if (!TOKEN_PATTERN.test(token)) return json(401, { error: "invalid_token" }, origin);
        const r = ((await sql`select private.teacher_edit_get(${token}) as r`)[0] as { r: Record<string, unknown> }).r;
        if (r.result !== "ok") return json(401, { error: "invalid_token" }, origin);
        return json(200, r, origin);
      }
      case "save": {
        const token = str(body.token);
        if (!TOKEN_PATTERN.test(token)) return json(401, { error: "invalid_token" }, origin);
        const pv = validateTeacherPublic(body.public);
        if (!pv.ok) return json(400, { error: "invalid", errors: pv.errors }, origin);
        const phone = normalizeJpPhone(str(body.phone));
        if (!phone) return json(400, { error: "invalid", errors: ["phone: invalid"] }, origin);
        const photo = body.photo === undefined || body.photo === null ? null : str(body.photo);
        if (photo !== null) {
          if (!PHOTO_UPLOAD_PATH.test(photo)) return json(400, { error: "invalid", errors: ["photo: invalid path"] }, origin);
          // 写真の権利の確認（2026-12-13 運営者の決定）
          if (body.photoRights !== true) return json(400, { error: "invalid", errors: ["photoRights: required with photo"] }, origin);
          const found = await sql`select 1 from storage.objects where bucket_id = ${PHOTO_UPLOAD_BUCKET} and name = ${photo}`;
          if (found.length !== 1) return json(400, { error: "invalid", errors: ["photo: not uploaded"] }, origin);
        }
        const r = ((await sql`select private.teacher_edit_save(${token}, ${JSON.stringify(pv.value)}::text::jsonb, ${phone}, ${photo}, ${body.removePhoto === true}::boolean) as r`)[0] as {
          r: { result: string; queued?: boolean; id?: string };
        }).r;
        if (r.result !== "saved") return json(401, { error: "invalid_token" }, origin);
        if (r.queued && r.id) inBackground(withTimeout(runTeacherChecks(sql as never, { id: r.id, limit: 1, budgetMs: 45000 }), 50000));
        return json(200, { status: "saved", reviewing: r.queued === true }, origin);
      }
      default:
        return json(400, { error: "unknown_action" }, origin);
    }
  } catch (e) {
    console.error("teacher-edit error", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
