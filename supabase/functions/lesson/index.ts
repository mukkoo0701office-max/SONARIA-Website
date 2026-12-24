// レッスンの公開窓口: 新規生徒の登録申請（register）と、登録済みの生徒の予約申請（request）
// - 照合は「氏名（登録したフルネーム。ふりがなでも可）＋電話番号の中 4 桁」（2026-12-01 運営者の決定）。
//   一致しなければ申請を作らず、どこが違うかは言わずに同じエラー（no_match）を返す。運営者の決定で、失敗の回数制限は設けない
// - verify: 予約フォームの「入力内容を確認する」で、一致するかどうかだけを確かめる（申請は作らない・生徒の情報は返さない）
// - 生徒の個人情報・契約・履歴は返さない。申請は必ず管理人の承認待ち
// - 書き込みは private.lesson_register / private.lesson_request だけ（送信回数の制限・送信 ID での二重防止つき）
// - manage_get / manage_cancel / manage_change（2026-12-21 運営者の指示）: 確定メールのリンク（予約ごとの合言葉）から、
//   生徒が自分で予約を見る・取り消す・日程の変更を依頼する。合言葉は UUID の形だけ受け付け、間違った合言葉は形の違いも含めて
//   同じ not_found を返す。送信回数の制限（送信元ごと）をかける。合言葉はログ・管理人への通知に出さない
// - manage_accept（2026-12-24 運営者の指示）: 管理人が提案した候補の日時から 1 つ選ぶ。選んだ時点で日時が決まる
//   （private.lesson_offer_accept。予約は同じ行のまま日時だけ動かす）。生徒に「日時の変更のお知らせ」、管理人に通知を送る
// 設計: docs/lessons/LESSON_BOOKING_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { syncCalendar } from "../_shared/caldav.ts";
import { isAllowedOrigin, MAX_BODY_BYTES, UUID } from "../_shared/validate.ts";
import { TEST_MAX_PER_HOUR, testMode } from "../_shared/testToken.ts";
import { buildLessonMail, checkCandidates, confirmLabels, INSTRUMENTS, LESSON_RULES, lessonManageUrl, MANAGE_TOKEN, nameKey, phoneDigits, todayInTokyo } from "../_shared/lesson.ts";
import { deliverLessonMail, lessonMailSettings } from "../_shared/lessonMailer.ts";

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
// 予約の管理ページ（合言葉のリンク）の操作の上限（1 時間・1 IP あたり。読む・取り消す・変更の依頼をまとめて数える）[提案]
const maxManagePerHour = Number(Deno.env.get("MANAGE_PER_HOUR") ?? "30") || 30;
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

// 生徒がリンクから取り消したときの「取り消しのお知らせ」（管理人の取り消しと同じ文例・同じ送り方。送信元が未設定なら
// 管理人がメールアプリで送る分として残る）。同じ予約では 1 通だけ（操作 ID を予約から決める）。失敗しても取り消しは戻さない。
// 返り値: 今ここで送れたか（送信元が未設定・失敗なら false。生徒の画面で「メールを送ります」と約束しないため）
async function mailStudentCancel(requestId: string, startsAt: string, endsAt: string, charged: boolean): Promise<boolean> {
  const st = (await sql!`
    select s.full_name as name, s.email, s.instrument, s.locale, b.id as booking_id
      from public.lesson_bookings b join public.students s on s.id = b.student_id
     where b.request_id = ${requestId}::uuid`)[0] as { name: string; email: string; instrument: string; locale: "ja" | "en"; booking_id: string } | undefined;
  if (!st) return false;
  const minutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
  const labels = confirmLabels(new Date(startsAt).toISOString(), new Date(endsAt).toISOString(), minutes, st.instrument, st.locale);
  const m = await lessonMailSettings(sql as never);
  const mail = buildLessonMail({ kind: "cancel", locale: st.locale, name: st.name, ...labels, charged, footer: m.home, signature: m.signature, templates: m.templates });
  const row = (await sql!`select * from private.lesson_mail_record_system(md5(${`student-cancel:${st.booking_id}`})::uuid, ${requestId}::uuid, 'cancel', ${st.email}, ${mail.subject}, ${mail.body})`)[0] as { id: string; status: string };
  if (row.status === "sent" || row.status === "manual") return row.status === "sent";
  return (await deliverLessonMail(sql as never, row.id, st.email, mail)).status === "sent";
}

// 生徒が提案の候補を選んだときの「日時の変更のお知らせ」（送り方は取り消しと同じ）。1 つの提案で 1 通だけ。失敗しても日時は決まったまま
async function mailOfferAccepted(offerId: string, requestId: string, t: { startsAt: string; endsAt: string; oldStartsAt: string; oldEndsAt: string }): Promise<boolean> {
  const st = (await sql!`
    select s.full_name as name, s.email, s.instrument, s.locale, b.manage_token as token
      from public.lesson_bookings b join public.students s on s.id = b.student_id
     where b.request_id = ${requestId}::uuid`)[0] as { name: string; email: string; instrument: string; locale: "ja" | "en"; token: string } | undefined;
  if (!st) return false;
  const iso = (v: string) => new Date(v).toISOString();
  const minutes = Math.round((new Date(t.endsAt).getTime() - new Date(t.startsAt).getTime()) / 60000);
  const labels = confirmLabels(iso(t.startsAt), iso(t.endsAt), minutes, st.instrument, st.locale);
  const old = confirmLabels(iso(t.oldStartsAt), iso(t.oldEndsAt), minutes, st.instrument, st.locale);
  const m = await lessonMailSettings(sql as never);
  const mail = buildLessonMail({ kind: "move", locale: st.locale, name: st.name, ...labels, oldLabel: `${old.dateLabel} ${old.timeLabel}`, manageUrl: lessonManageUrl(siteUrl, st.locale, st.token), footer: m.home, signature: m.signature, templates: m.templates });
  const row = (await sql!`select * from private.lesson_mail_record_system(md5(${`offer-accept:${offerId}`})::uuid, ${requestId}::uuid, 'move', ${st.email}, ${mail.subject}, ${mail.body})`)[0] as { id: string; status: string };
  if (row.status === "sent" || row.status === "manual") return row.status === "sent";
  return (await deliverLessonMail(sql as never, row.id, st.email, mail)).status === "sent";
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
      const kana = str(body.kana, 100); // ふりがな（任意。予約のときの照合に使う）
      // 新規の生徒か、STRAURA の前から習っている生徒か（2026-12-19。新規だけ初回のレッスンが 1,000 円）。古い画面からの送信は空のまま
      const studentType = body.studentType === "new" || body.studentType === "existing" ? body.studentType : null;
      // 登録と一緒に送る希望日（2026-12-19。登録したらそのまま予約へ）。
      // 2026-12-22 運営者の決定: 受付の側でも希望日を必須にする。希望日なしの新しい登録は断る（candidates:no_candidates）。
      // 登録済みの生徒の予約（request）と、確定メールのリンク（manage_*）は今までどおり
      const badDates = checkCandidates(body.candidates, todayInTokyo(new Date()));
      const withDates = !badDates;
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

    // ── 予約の管理ページ（確定メールのリンク。2026-12-21）────────────────
    if (body.action === "manage_get" || body.action === "manage_cancel" || body.action === "manage_change" || body.action === "manage_accept") {
      const ok = ((await sql`select private.rate_ok(${`${ip}:manage`}, ${testing ? TEST_MAX_PER_HOUR : maxManagePerHour}::int) as ok`)[0] as { ok: boolean }).ok;
      if (!ok) return json(429, { error: "rate_limited" }, origin);
      // 形の違う合言葉も、知らない合言葉と同じ応答（データベースには問い合わせない）
      const token = typeof body.token === "string" && MANAGE_TOKEN.test(body.token) ? body.token.toLowerCase() : null;
      if (!token) return json(404, { error: "not_found" }, origin);

      if (body.action === "manage_get") {
        const r = ((await sql`select private.lesson_manage_get(${token}::uuid) as r`)[0] as { r: Record<string, unknown> }).r;
        if (r.result !== "ok") return json(404, { error: "not_found" }, origin);
        // 連絡先・契約・料金は返さない（日時・長さ・状態・表示名・楽器・言語・レッスンの日か・変更の依頼が回答待ちか・返事待ちの提案）
        type Offer = { message: string | null; options: { id: string; rank: number; starts_at: string; ends_at: string; state: string }[] };
        const offer = (r.offer ?? null) as Offer | null;
        return json(200, {
          status: "ok",
          lesson: {
            state: r.state,
            startsAt: r.starts_at,
            endsAt: r.ends_at,
            minutes: r.minutes,
            name: r.name,
            instrument: r.instrument,
            locale: r.locale,
            lessonDay: r.lesson_day === true,
            charged: r.charged === true,
            changePending: r.change_pending === true,
            offer: offer ? { message: offer.message ?? "", options: offer.options.map((o) => ({ id: o.id, rank: o.rank, startsAt: o.starts_at, endsAt: o.ends_at, state: o.state })) } : null,
            offerWithdrawn: r.offer_withdrawn === true,
            cancelFree: r.cancel_free === true,
          },
        }, origin);
      }

      if (body.action === "manage_cancel") {
        const r = ((await sql`select private.lesson_manage_cancel(${token}::uuid) as r`)[0] as { r: { result: string; charged?: boolean; request_id?: string; starts_at?: string; ends_at?: string } }).r;
        if (r.result === "not_found") return json(404, { error: "not_found" }, origin);
        if (r.result === "already_cancelled") return json(200, { status: "already_cancelled", charged: r.charged === true }, origin);
        if (r.result === "past") return json(409, { error: "past" }, origin);
        // 取り消しのお知らせ（生徒へ）と、管理人への通知。どちらかが失敗しても、取り消しは済んでいる
        let mailed = false;
        if (r.request_id && r.starts_at && r.ends_at) {
          mailed = await mailStudentCancel(r.request_id, r.starts_at, r.ends_at, r.charged === true).catch((e) => (console.error("lesson manage mail failed", e instanceof Error ? e.message : "unknown"), false));
        }
        await dispatchAdminNotifications(sql as never);
        // 確定の予定を Apple カレンダーから消す（未設定なら何もしない）
        await syncCalendar(sql as never).catch(() => undefined);
        return json(200, { status: "cancelled", charged: r.charged === true, mailed }, origin);
      }

      if (body.action === "manage_accept") {
        const option = typeof body.option === "string" && UUID.test(body.option) ? body.option : null;
        if (!option) return json(400, { error: "invalid" }, origin);
        type Accepted = { result: string; already?: boolean; offer_id?: string; request_id?: string; starts_at?: string; ends_at?: string; old_starts_at?: string; old_ends_at?: string };
        const r = ((await sql`select private.lesson_offer_accept(${token}::uuid, ${option}::uuid) as r`)[0] as { r: Accepted }).r;
        if (r.result === "not_found") return json(404, { error: "not_found" }, origin);
        if (r.result !== "accepted") return json(409, { error: r.result }, origin);
        // 日時の変更のお知らせ（生徒へ）と、管理人への通知。どちらかが失敗しても、日時は決まっている
        let mailed = false;
        if (r.offer_id && r.request_id && r.starts_at && r.ends_at && r.old_starts_at && r.old_ends_at) {
          mailed = await mailOfferAccepted(r.offer_id, r.request_id, { startsAt: r.starts_at, endsAt: r.ends_at, oldStartsAt: r.old_starts_at, oldEndsAt: r.old_ends_at }).catch((e) => (console.error("lesson offer mail failed", e instanceof Error ? e.message : "unknown"), false));
        }
        await dispatchAdminNotifications(sql as never);
        // 確定の予定を動かし、【提案中】の予定を Apple カレンダーから消す（未設定なら何もしない）
        await syncCalendar(sql as never).catch(() => undefined);
        return json(200, { status: "moved", startsAt: r.starts_at, endsAt: r.ends_at, mailed }, origin);
      }

      // manage_change: 新しい希望日（予約フォームと同じ形と決まり）
      const bad = checkCandidates(body.candidates, todayInTokyo(new Date()));
      if (bad) return json(400, { error: "invalid", errors: [`candidates:${bad}`] }, origin);
      const dates = (body.candidates as { day: string; from: string; to: string }[]).map((c) => ({ day: c.day, from: c.from, to: c.to }));
      const r = ((await sql`select private.lesson_manage_change(${token}::uuid, ${key}::uuid, ${JSON.stringify(dates)}::text::jsonb, ${LESSON_RULES.maxDaysAhead}::int) as r`)[0] as { r: { result: string; request_id?: string } }).r;
      if (r.result === "not_found") return json(404, { error: "not_found" }, origin);
      if (r.result === "invalid") return json(400, { error: "invalid", errors: ["candidates"] }, origin);
      if (r.result === "already_cancelled" || r.result === "past" || r.result === "too_late") return json(409, { error: r.result }, origin);
      if (r.result === "accepted") {
        await dispatchAdminNotifications(sql as never);
        // 【希望】の予定を Apple カレンダーへ（未設定なら何もしない）
        await syncCalendar(sql as never).catch(() => undefined);
      }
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
    // 二重予約の最後の守り（private.lesson_slot_guard）
    if (msg.includes("overlap")) return json(409, { error: "slot_taken" }, origin);
    if (msg.includes("invalid_candidate")) return json(400, { error: "invalid", errors: ["candidates"] }, origin);
    console.error("lesson failed", msg);
    return json(500, { error: "server_error" }, origin);
  }
});
