// レッスンの公開窓口: 新規生徒の登録申請（register）と、登録済みの生徒の予約申請（request）
// - 照合は「氏名＋電話番号の中 4 桁または下 4 桁」。照合の結果は返さない（常に同じ応答。第三者が生徒かどうか確かめられないように）
// - 生徒の個人情報・契約・履歴は返さない。申請は必ず管理人の承認待ち
// - 書き込みは private.lesson_register / private.lesson_request だけ（送信回数の制限・送信 ID での二重防止つき）
// 設計: docs/lessons/LESSON_BOOKING_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { isAllowedOrigin, MAX_BODY_BYTES, UUID } from "../_shared/validate.ts";
import { TEST_MAX_PER_HOUR, testMode } from "../_shared/testToken.ts";
import { buildLessonNotifyMail, checkCandidates, INSTRUMENTS, LESSON_RULES, nameKey, phoneDigits, todayInTokyo, type LessonNotify } from "../_shared/lesson.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const maxPerHour = Number(Deno.env.get("RATE_LIMIT_PER_HOUR") ?? "10") || 10;
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
const notifyTo = Deno.env.get("ADMIN_NOTIFY_EMAIL") ?? "";
const mailFrom = Deno.env.get("MAIL_FROM") || "SONARIA <onboarding@resend.dev>";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 管理画面の場所（通知メールのリンク）。管理画面はプレビューのサイトにある
const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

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
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// 管理人への通知（その申請の管理画面へのリンクと、やること。個人情報は書かない）
async function notifyAdmin(n: LessonNotify, isTest = false) {
  if (!resendKey || !notifyTo) return;
  const base = buildLessonNotifyMail(n);
  const mail = isTest ? { ...base, subject: `【テスト】${base.subject}` } : base;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: mailFrom, to: [notifyTo], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // 通知の失敗で受付を止めない
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "origin_not_allowed" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);
  // テストの送信（合言葉が一致したときだけ）。テストの状態の要約もここから返す（テストの行だけ）
  const mode = await testMode(req, sql as never);
  if (mode === "denied") return json(403, { error: "forbidden" }, origin);
  const testing = mode === true;
  const max = testing ? TEST_MAX_PER_HOUR : maxPerHour;
  const key = req.headers.get("idempotency-key") ?? "";
  if (!UUID.test(key)) return json(400, { error: "invalid", errors: ["idempotency_key"] }, origin);
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: "too_large" }, origin);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid" }, origin);
  }
  // 迷惑送信の対策（画面には見えない入力欄に何か入っていたら、受け付けたふりをして保存しない）
  if (typeof body.website === "string" && body.website !== "") return json(200, { status: "accepted" }, origin);
  if (body.action === "test_summary") {
    if (!testing) return json(403, { error: "forbidden" }, origin);
    const s = ((await sql`select private.test_summary() as s`)[0] as { s: unknown }).s;
    return json(200, { summary: s, adminBase: `${siteUrl}/admin/` }, origin);
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  const locale = body.locale === "en" ? "en" : "ja";

  try {
    if (body.action === "register") {
      const name = str(body.name, 100);
      const email = str(body.email, 254);
      const phone = str(body.phone, 30);
      const digits = phoneDigits(phone);
      const instrument = typeof body.instrument === "string" && (INSTRUMENTS as readonly string[]).includes(body.instrument) ? body.instrument : "";
      const note = str(body.note, 2000);
      const errors = [!name && "name", !EMAIL.test(email) && "email", !digits && "phone", !instrument && "instrument", body.consent !== true && "consent"].filter(Boolean);
      if (errors.length) return json(400, { error: "invalid", errors }, origin);
      const r = (await sql`select private.lesson_register(${ip}, ${key}::uuid, ${name}, ${nameKey(name)}, ${email}, ${phone}, ${digits}, ${instrument}, ${note}, ${locale}, ${max}::int) as r`)[0] as { r: string };
      if (r.r === "rate_limited") return json(429, { error: "rate_limited" }, origin);
      if (r.r === "accepted") {
        if (testing) await sql`select private.mark_test(${key}::uuid)`;
        const s = (await sql`select id from public.students where idempotency_key = ${key}::uuid`)[0] as { id: string } | undefined;
        if (s) await notifyAdmin({ kind: "register", at: new Date(), url: `${siteUrl}/admin/students/detail/?id=${s.id}` }, testing);
        // テストの送信にだけ、管理画面のリンクを返す（一般の送信には返さない）
        if (testing && s) return json(200, { status: "accepted", test: { studentId: s.id, adminUrl: `${siteUrl}/admin/students/detail/?id=${s.id}` } }, origin);
      }
      return json(200, { status: "accepted" }, origin);
    }

    if (body.action === "request") {
      const name = str(body.name, 100);
      const four = typeof body.digits === "string" ? body.digits.normalize("NFKC").replace(/\D/g, "") : "";
      const bad = checkCandidates(body.candidates, todayInTokyo(new Date()));
      const errors = [!name && "name", !/^[0-9]{4}$/.test(four) && "digits", bad && `candidates:${bad}`].filter(Boolean);
      if (errors.length) return json(400, { error: "invalid", errors }, origin);
      const candidates = (body.candidates as { day: string; from: string; to: string }[]).map((c) => ({ day: c.day, from: c.from, to: c.to }));
      const r = (await sql`select private.lesson_request(${ip}, ${key}::uuid, ${name}, ${nameKey(name)}, ${four}, ${JSON.stringify(candidates)}::text::jsonb, ${locale}, ${max}::int, ${LESSON_RULES.maxDaysAhead}::int) as r`)[0] as { r: string };
      if (r.r === "rate_limited") return json(429, { error: "rate_limited" }, origin);
      if (r.r === "invalid") return json(400, { error: "invalid", errors: ["candidates"] }, origin);
      if (r.r === "accepted") {
        if (testing) await sql`select private.mark_test(${key}::uuid)`;
        const q = (await sql`select id, request_no, student_id from public.lesson_requests where idempotency_key = ${key}::uuid`)[0] as { id: string; request_no: string; student_id: string | null } | undefined;
        if (q) await notifyAdmin({ kind: "request", at: new Date(), url: `${siteUrl}/admin/lessons/detail/?id=${q.id}`, requestNo: q.request_no, matched: q.student_id !== null, days: candidates.length }, testing);
        if (testing && q) return json(200, { status: "accepted", test: { requestId: q.id, requestNo: q.request_no, matched: q.student_id !== null, adminUrl: `${siteUrl}/admin/lessons/detail/?id=${q.id}` } }, origin);
      }
      // 照合できたかどうかにかかわらず同じ応答
      return json(200, { status: "accepted" }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("invalid_candidate")) return json(400, { error: "invalid", errors: ["candidates"] }, origin);
    console.error("lesson failed", msg);
    return json(500, { error: "server_error" }, origin);
  }
});
