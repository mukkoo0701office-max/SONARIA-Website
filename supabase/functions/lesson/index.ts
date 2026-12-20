// レッスンの公開窓口: 新規生徒の登録申請（register）と、登録済みの生徒の予約申請（request）
// - 照合は「氏名（登録したフルネーム。ふりがなでも可）＋電話番号の中 4 桁」（2026-12-01 運営者の決定）。
//   一致しなければ申請を作らず、どこが違うかは言わずに同じエラー（no_match）を返す。運営者の決定で、失敗の回数制限は設けない
// - verify: 予約フォームの「入力内容を確認する」で、一致するかどうかだけを確かめる（申請は作らない・生徒の情報は返さない）
// - 生徒の個人情報・契約・履歴は返さない。申請は必ず管理人の承認待ち
// - 書き込みは private.lesson_register / private.lesson_request だけ（送信回数の制限・送信 ID での二重防止つき）
// 設計: docs/lessons/LESSON_BOOKING_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { syncCalendar } from "../_shared/caldav.ts";
import { isAllowedOrigin, MAX_BODY_BYTES, UUID } from "../_shared/validate.ts";
import { TEST_MAX_PER_HOUR, testMode } from "../_shared/testToken.ts";
import { checkCandidates, INSTRUMENTS, LESSON_RULES, nameKey, phoneDigits, todayInTokyo } from "../_shared/lesson.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const maxPerHour = Number(Deno.env.get("RATE_LIMIT_PER_HOUR") ?? "10") || 10;
// 照合（氏名＋確認コード 4 桁）の試行回数の上限（1 時間・1 IP あたり。2026-12-08）。
// 照合の失敗は申請の回数制限に数えない決まり（2026-12-01）のため、そのままでは確認コード（1 万通り）を総当たりで当てられ、
// 他人の名前で予約申請を出したり、登録の有無を確かめたりできてしまう。通常の利用（数回の入力ミス）では届かない回数に制限する
const maxMatchTriesPerHour = Number(Deno.env.get("MATCH_TRIES_PER_HOUR") ?? "60") || 60;
// 同じ氏名への照合の上限（1 時間・送信元を問わず。2026-12-08）。IP を変えながらの総当たりを遅らせる。
// 本人が入力を何度か間違えても届かない回数にする。上限に達するとその氏名は 1 時間照合できない（本人も含む）ので、低すぎる値にしない
const maxMatchTriesPerName = Number(Deno.env.get("MATCH_TRIES_PER_NAME_PER_HOUR") ?? "20") || 20;
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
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
      const kana = str(body.kana, 100); // ふりがな（任意。予約のときの照合に使う）
      // 新規の生徒か、STRAURA の前から習っている生徒か（2026-12-19。新規だけ初回のレッスンが 1,000 円）。古い画面からの送信は空のまま
      const studentType = body.studentType === "new" || body.studentType === "existing" ? body.studentType : null;
      // 登録と一緒に送る希望日（2026-12-19。登録したらそのまま予約へ）。古い画面からの送信は希望日なし
      const withDates = Array.isArray(body.candidates) && body.candidates.length > 0;
      const badDates = withDates ? checkCandidates(body.candidates, todayInTokyo(new Date())) : null;
      const errors = [!name && "name", !EMAIL.test(email) && "email", !digits && "phone", !instrument && "instrument", body.consent !== true && "consent", badDates && `candidates:${badDates}`].filter(Boolean);
      if (errors.length) return json(400, { error: "invalid", errors }, origin);
      const r = (await sql`select private.lesson_register(${ip}, ${key}::uuid, ${name}, ${nameKey(name)}, ${email}, ${phone}, ${digits}, ${instrument}, ${note}, ${locale}, ${max}::int) as r`)[0] as { r: string };
      if (r.r === "rate_limited") return json(429, { error: "rate_limited" }, origin);
      let testStudent: string | null = null;
      if (r.r === "accepted") {
        if (testing) await sql`select private.mark_test(${key}::uuid)`;
        if (kana) await sql`update public.students set name_kana = ${kana} where idempotency_key = ${key}::uuid`;
        if (studentType) await sql`update public.students set student_type = ${studentType} where idempotency_key = ${key}::uuid`;
        const s = (await sql`select id from public.students where idempotency_key = ${key}::uuid`)[0] as { id: string } | undefined;
        // 管理人への通知（送り出し口から。文言は next_action_rules）
        await dispatchAdminNotifications(sql as never);
        testStudent = testing && s ? s.id : null;
      }
      // 登録と一緒に送った希望日の申請を作る（送り直し＝duplicate でも、申請がまだ無ければ作る。関数が送信 ID で重複を防ぐ）
      if (withDates && (r.r === "accepted" || r.r === "duplicate")) {
        const st = (await sql`select id from public.students where idempotency_key = ${key}::uuid and deleted_at is null`)[0] as { id: string } | undefined;
        if (st) {
          const dates = (body.candidates as { day: string; from: string; to: string }[]).map((c) => ({ day: c.day, from: c.from, to: c.to }));
          const made = ((await sql`select private.lesson_request_for_student(${st.id}::uuid, ${key}::uuid, ${JSON.stringify(dates)}::text::jsonb, ${locale}, ${LESSON_RULES.maxDaysAhead}::int) as r`)[0] as { r: string }).r;
          if (made === "accepted" && testing) await sql`select private.mark_test(md5(${key.toLowerCase()} || ':request')::uuid)`;
          if (made === "accepted") await dispatchAdminNotifications(sql as never);
        }
      }
      // テストの送信にだけ、管理画面のリンクを返す（一般の送信には返さない）
      if (testStudent) return json(200, { status: "accepted", test: { studentId: testStudent, adminUrl: `${siteUrl}/admin/students/detail/?id=${testStudent}` } }, origin);
      return json(200, { status: "accepted" }, origin);
    }

    // 入力の確認: 氏名・確認コードが登録と一致するか（一致しなければ no_match。どちらが違うかは言わない）
    if (body.action === "verify" || body.action === "request") {
      const tries = ((await sql`select private.rate_ok(${`${ip}:match`}, ${testing ? TEST_MAX_PER_HOUR : maxMatchTriesPerHour}::int) as ok`)[0] as { ok: boolean }).ok;
      if (!tries) return json(429, { error: "rate_limited" }, origin);
      const nk = nameKey(str(body.name, 100));
      if (nk) {
        const perName = ((await sql`select private.rate_ok(${`name:${nk}`}, ${testing ? TEST_MAX_PER_HOUR : maxMatchTriesPerName}::int) as ok`)[0] as { ok: boolean }).ok;
        if (!perName) return json(429, { error: "rate_limited" }, origin);
      }
    }

    if (body.action === "verify") {
      const name = str(body.name, 100);
      const four = typeof body.digits === "string" ? body.digits.normalize("NFKC").replace(/\D/g, "") : "";
      if (!name || !/^[0-9]{4}$/.test(four)) return json(400, { error: "no_match" }, origin);
      const ok = ((await sql`select private.lesson_verify(${name}, ${four}) as ok`)[0] as { ok: boolean }).ok;
      return ok ? json(200, { status: "ok" }, origin) : json(400, { error: "no_match" }, origin);
    }

    if (body.action === "request") {
      const name = str(body.name, 100);
      const four = typeof body.digits === "string" ? body.digits.normalize("NFKC").replace(/\D/g, "") : "";
      const bad = checkCandidates(body.candidates, todayInTokyo(new Date()));
      const errors = [!name && "name", !/^[0-9]{4}$/.test(four) && "digits", bad && `candidates:${bad}`].filter(Boolean);
      // 氏名・確認コードの未入力・形式違いは、照合の失敗と同じ応答にする
      if (!name || !/^[0-9]{4}$/.test(four)) return json(400, { error: "no_match" }, origin);
      if (errors.length) return json(400, { error: "invalid", errors }, origin);
      const candidates = (body.candidates as { day: string; from: string; to: string }[]).map((c) => ({ day: c.day, from: c.from, to: c.to }));
      const r = (await sql`select private.lesson_request(${ip}, ${key}::uuid, ${name}, ${nameKey(name)}, ${four}, ${JSON.stringify(candidates)}::text::jsonb, ${locale}, ${max}::int, ${LESSON_RULES.maxDaysAhead}::int) as r`)[0] as { r: string };
      if (r.r === "rate_limited") return json(429, { error: "rate_limited" }, origin);
      if (r.r === "invalid") return json(400, { error: "invalid", errors: ["candidates"] }, origin);
      if (r.r === "no_match") return json(400, { error: "no_match" }, origin);
      if (r.r === "accepted") {
        if (testing) await sql`select private.mark_test(${key}::uuid)`;
        const q = (await sql`select id, request_no, student_id from public.lesson_requests where idempotency_key = ${key}::uuid`)[0] as { id: string; request_no: string; student_id: string | null } | undefined;
        await dispatchAdminNotifications(sql as never);
        // 【希望】の予定を Apple カレンダーへ（未設定なら何もしない）
        await syncCalendar(sql as never).catch(() => undefined);
        if (testing && q) return json(200, { status: "accepted", test: { requestId: q.id, requestNo: q.request_no, matched: q.student_id !== null, adminUrl: `${siteUrl}/admin/lessons/detail/?id=${q.id}` } }, origin);
      }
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
