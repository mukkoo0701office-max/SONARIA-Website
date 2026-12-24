// 管理人のレッスン予約の回答（確定・再調整・その他の連絡・取り消し）とメールの送信。管理画面からだけ呼ぶ
// - 認証: ログインのトークンを Supabase Auth で確かめ、public.admins に登録された人だけ（各 SQL 関数でも確かめる）
// - メール: 送信前に preview で文面を確かめ、確定などの操作と一緒に送る。操作 ID（requestKey）で二重送信を防ぐ
// - 生徒へのメールは、認証済みのドメインの送信元（LESSON_MAIL_FROM）が必要。未設定なら送らずに「失敗（未設定）」と記録し、画面に出す
// - Apple カレンダーへの反映は calendar_events に「あるべき状態」を書くだけ（同期は別の処理）
// - 確定・日時の変更のお知らせには、生徒が自分で取り消し・日程の変更の依頼をするページへのリンクを入れる（2026-12-21）。
//   確定する前の確認では予約の合言葉がまだ無いので仮の文を入れ、送るときに（管理人が直した文面の中でも）本物の URL に置き換える
// - 生徒がリンクから出した「変更の依頼」（replaces_booking のある申請）を確定すると、元の予約をキャンセル料なしで取り消してから
//   新しい予約を確定し（private.lesson_confirm_change。1 つのトランザクション）、生徒には「日時の変更のお知らせ」を送る
// - 日程変更の提案（offer。2026-12-24 運営者の指示）: 確定したレッスンに候補の日時を付けて生徒に送る。生徒は同じ管理ページで選び、
//   選んだ時点で決まる（公開の lesson の manage_accept）。候補の検査は checkOfferOptions とデータベースの両方で行う。取り下げは offer_withdraw
// 設計: docs/lessons/LESSON_BOOKING_DESIGN.md
import postgres from "npm:postgres@3.4.5";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { syncCalendar } from "../_shared/caldav.ts";
import { isAllowedOrigin, UUID } from "../_shared/validate.ts";
import { buildLessonMail, checkOfferOptions, confirmLabels, LESSON_FIRST_PRICE, LESSON_MANAGE_PLACEHOLDER, LESSON_OFFER_PLACEHOLDER, LESSON_RULES, lessonManageUrl, lessonPriceLabel, offerOptionsLabel, todayInTokyo, toMinutes, withManageLink, type LessonMailTemplate, type LessonTemplateKind, type MailKind, type OfferOption } from "../_shared/lesson.ts";
import { deliverLessonMail, lessonMailReady } from "../_shared/lessonMailer.ts";

const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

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

type ReqInfo = { id: string; request_no: string; status: string; locale: "ja" | "en"; name: string; email: string; instrument: string; minutes: number | null; replaces_booking: string | null };

async function requestInfo(id: string): Promise<ReqInfo | null> {
  const rows = await sql!`
    select r.id, r.request_no, r.status, s.locale, s.full_name as name, s.email, s.instrument, c.lesson_minutes as minutes, r.replaces_booking
    from public.lesson_requests r join public.students s on s.id = r.student_id
    left join public.lesson_contracts c on c.student_id = s.id and c.superseded_at is null
    where r.id = ${id}::uuid and r.deleted_at is null and s.deleted_at is null`;
  return (rows[0] as ReqInfo | undefined) ?? null;
}

async function signature(): Promise<string> {
  const r = await sql!`select value from private.settings where key = 'mail_signature'`;
  return (r[0] as { value: string } | undefined)?.value ?? "STRAURA";
}

// 「メールの設定」で保存した文例（2026-12-21）。無い種類は標準の文例
async function mailTemplates(): Promise<Partial<Record<LessonTemplateKind, LessonMailTemplate>>> {
  const r = await sql!`select value from private.settings where key = 'lesson_mail_templates'`;
  try {
    return JSON.parse((r[0] as { value: string } | undefined)?.value ?? "{}");
  } catch {
    return {};
  }
}

// レッスン場所（2026-12-19）: 自宅は管理画面の設定の文章（リポジトリに置かない）、その他は管理人が打った場所
type Place = { kind: "home" } | { kind: "other"; text: string };
async function placeLabel(p: Place | null): Promise<string> {
  if (!p) return "";
  if (p.kind === "other") return p.text;
  const r = await sql!`select value from private.settings where key = 'lesson_home_place'`;
  return ((r[0] as { value: string } | undefined)?.value ?? "").trim();
}

// 確定のメールの【料金】（2026-12-20 運営者の文面）。確定する前の確認では、確定のときと同じ決め方で額を出す（private.lesson_confirm と同じ）
type Price = { first: boolean; amount: number | null };
async function previewPrice(requestId: string): Promise<Price> {
  const r = (await sql!`
    select coalesce(s.student_type = 'new', false) and not exists (
             select 1 from public.lesson_bookings b
              where b.student_id = s.id and (b.status in ('booked', 'held') or (b.status = 'cancelled' and b.cancel_charged))) as first,
           c.plan_type, greatest(coalesce(c.unit_price, 0) - coalesce(c.discount, 0), 0) as unit
      from public.lesson_requests r join public.students s on s.id = r.student_id
      left join public.lesson_contracts c on c.student_id = s.id and c.superseded_at is null
     where r.id = ${requestId}::uuid`)[0] as { first: boolean; plan_type: string | null; unit: number } | undefined;
  if (!r) return { first: false, amount: null };
  if (r.first) return { first: true, amount: LESSON_FIRST_PRICE };
  return { first: false, amount: r.plan_type === "single" || r.plan_type === "custom" ? Number(r.unit) : null };
}

/** 送る文面を作る（確定は日時を入れる） */
type Extra = { startsAt?: string; endsAt?: string; minutes?: number; message?: string; oldStartsAt?: string; oldEndsAt?: string; charged?: boolean; place?: Place | null; price?: Price; manageUrl?: string; formUrl?: string; optionsLabel?: string };
async function compose(info: ReqInfo, kind: MailKind, extra: Extra) {
  const labels = extra.startsAt && extra.endsAt ? confirmLabels(extra.startsAt, extra.endsAt, extra.minutes ?? info.minutes ?? 60, info.instrument, info.locale) : {};
  // 日時の変更: 変更前の日時の表示
  const old = extra.oldStartsAt && extra.oldEndsAt ? confirmLabels(extra.oldStartsAt, extra.oldEndsAt, extra.minutes ?? info.minutes ?? 60, info.instrument, info.locale) : null;
  // 自宅で確定するときは、住所が【レッスン場所】に入るので署名の下には重ねて付けない
  const footer = kind === "confirm" && extra.place?.kind === "home" ? "" : await placeLabel({ kind: "home" });
  const priceLabel = kind === "confirm" && extra.price ? lessonPriceLabel(info.locale, extra.price.first, extra.price.amount) : "";
  return buildLessonMail({ kind, locale: info.locale, name: info.name, ...labels, oldLabel: old ? `${old.dateLabel} ${old.timeLabel}` : undefined, charged: extra.charged, formUrl: extra.formUrl ?? `${siteUrl}/${info.locale}/lessons/book/`, message: extra.message, placeLabel: await placeLabel(extra.place ?? null), priceLabel, footer, manageUrl: extra.manageUrl, optionsLabel: extra.optionsLabel, signature: await signature(), templates: await mailTemplates() });
}

// ── 生徒が自分で取り消し・日程の変更の依頼をするページ（2026-12-21）──────────────
/** 予約の管理ページの URL（その申請の予約の合言葉）。予約が無ければ空 */
async function manageUrlOf(requestId: string, locale: "ja" | "en"): Promise<string> {
  const r = (await sql!`select manage_token from public.lesson_bookings where request_id = ${requestId}::uuid`)[0] as { manage_token: string } | undefined;
  return r ? lessonManageUrl(siteUrl, locale, r.manage_token) : "";
}
/** 予約（ID）の管理ページの URL。確定のまま（booked）の予約だけ */
async function manageUrlOfBooking(bookingId: string, locale: "ja" | "en"): Promise<string> {
  const r = (await sql!`select manage_token from public.lesson_bookings where id = ${bookingId}::uuid and status = 'booked'`)[0] as { manage_token: string } | undefined;
  return r ? lessonManageUrl(siteUrl, locale, r.manage_token) : "";
}
/** 変更の依頼の元の予約の日時 */
async function bookingTimes(bookingId: string): Promise<{ starts_at: Date; ends_at: Date } | undefined> {
  return (await sql!`select starts_at, ends_at from public.lesson_bookings where id = ${bookingId}::uuid`)[0] as { starts_at: Date; ends_at: Date } | undefined;
}
/** 送る文面の仮の文を、本物の URL に置き換える（管理人が直した文面にも） */
const linked = (mail: { subject: string; body: string }, url: string) => (url ? { subject: mail.subject, body: withManageLink(mail.body, url) } : mail);

/** 記録してから送る。同じ操作 ID なら、送信済みのものは送り直さない */
async function recordAndSend(key: string, user: string, info: ReqInfo, kind: MailKind, mail: { subject: string; body: string }) {
  const row = (await sql!`select * from private.lesson_mail_record(${key}::uuid, ${user}::uuid, ${info.id}::uuid, ${kind}, ${info.email}, ${mail.subject}, ${mail.body})`)[0] as { id: string; status: string; error: string | null };
  if (row.status === "sent") return { id: row.id, status: "sent" as const };
  return deliver(row.id, info.email, mail);
}

// 送信の本体は生徒の取り消し（lesson）と同じもの（_shared/lessonMailer.ts）
const deliver = (id: string, to: string, mail: { subject: string; body: string }) => deliverLessonMail(sql as never, id, to, mail);

const ERRORS = ["not_admin", "not_found", "invalid_state", "no_contract", "not_candidate", "outside_range", "overlap", "out_of_hours", "no_home_place", "offer_invalid", "offer_same_time", "offer_past", "offer_closed", "offer_stale"];

/** 確定のまま（booked）の予約の日時と長さ。無ければ invalid_state */
async function bookedTimes(requestId: string): Promise<{ startsAt: string; endsAt: string; minutes: number }> {
  const b = (await sql!`select starts_at, ends_at from public.lesson_bookings where request_id = ${requestId}::uuid and status = 'booked'`)[0] as { starts_at: Date; ends_at: Date } | undefined;
  if (!b) throw new Error("invalid_state");
  const s = new Date(b.starts_at);
  const e = new Date(b.ends_at);
  return { startsAt: s.toISOString(), endsAt: e.toISOString(), minutes: Math.round((e.getTime() - s.getTime()) / 60000) };
}

/** 変更・取り消しの前に、画面が見ていた日時のままかを確かめる。同じ操作の送り直し（メールの記録がある）は通す */
async function assertBase(requestId: string, key: string, base: string | null): Promise<void> {
  if (!base) return;
  const moved = (await sql!`
    select exists (select 1 from public.lesson_bookings b where b.request_id = ${requestId}::uuid and b.status = 'booked' and b.starts_at <> ${base}::timestamptz)
      and not exists (select 1 from public.email_notifications n where n.request_key = ${key}::uuid) as v`)[0] as { v: boolean };
  if (moved.v) throw new Error("offer_stale");
}

/** 日程変更の提案のメールに入れるもの（今の予約の日時・候補の並び・ひとこと） */
function offerExtra(info: ReqInfo, bk: { startsAt: string; endsAt: string; minutes: number }, options: OfferOption[], message: string, manageUrl: string): Extra {
  return { oldStartsAt: bk.startsAt, oldEndsAt: bk.endsAt, minutes: bk.minutes, message, manageUrl, optionsLabel: offerOptionsLabel(options, bk.minutes, info.locale) };
}

// 確定・日時の変更の前の確認（2026-12-01 運営者の指示）: レッスン提供時間（10:00〜22:00）に収まり、ほかの確定レッスンと重ならないこと
// exclude: 変更の依頼の元の予約（確定のときに取り消すので、重なりに数えない。2026-12-21）
async function checkSlot(requestId: string, day: string, start: string, minutes: number, exclude: string | null = null) {
  const from = toMinutes(start);
  if (from < toMinutes(LESSON_RULES.earliest) || from + minutes > toMinutes(LESSON_RULES.latest)) throw new Error("out_of_hours");
  const s = new Date(`${day}T${start}:00+09:00`);
  const e = new Date(s.getTime() + minutes * 60000);
  const clash = await sql!`
    select 1 from public.lesson_bookings b join public.lesson_requests r on r.id = b.request_id
    where b.status = 'booked' and b.request_id <> ${requestId}::uuid and b.id is distinct from ${exclude}::uuid and r.deleted_at is null
      and b.starts_at < ${e.toISOString()}::timestamptz and b.ends_at > ${s.toISOString()}::timestamptz
    limit 1`;
  if (clash.length) throw new Error("overlap");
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
  const id = typeof b.requestId === "string" && UUID.test(b.requestId) ? b.requestId : null;
  const key = typeof b.requestKey === "string" && UUID.test(b.requestKey) ? b.requestKey : null;
  const message = typeof b.message === "string" ? b.message.slice(0, 5000) : "";
  // 管理人がプレビューで直した文面（任意）
  const edited = typeof b.subject === "string" && typeof b.body === "string" ? { subject: b.subject.slice(0, 300), body: b.body.slice(0, 10000) } : null;
  const day = typeof b.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : null;
  const start = typeof b.start === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.start) ? b.start : null;
  // 取り消し: キャンセル料の有無と理由（その都度先生が選ぶ）
  const charge = b.charge === true;
  const reason = b.reason === "student" || b.reason === "teacher" ? b.reason : null;
  // 確定のレッスン場所（自宅／その他）。その他は 1〜300 文字
  const rawPlace = (b.place ?? null) as { kind?: unknown; text?: unknown } | null;
  const otherText = typeof rawPlace?.text === "string" ? rawPlace.text.trim().slice(0, 300) : "";
  const place: Place | null = rawPlace?.kind === "home" ? { kind: "home" } : rawPlace?.kind === "other" && otherText ? { kind: "other", text: otherText } : null;

  try {
    // 管理人への通知で送れていない分を送り直す（ホームを開いたときに呼ぶ）
    if (b.action === "dispatch_notifications") {
      const notify = await dispatchAdminNotifications(sql as never);
      const calendar = await syncCalendar(sql as never).catch(() => null);
      return json(200, { ...notify, calendar }, origin);
    }
    // Apple カレンダー連携の状態（同期してから数える）
    if (b.action === "calendar_status") {
      const r = await syncCalendar(sql as never);
      const counts = (await sql`select sync_status, count(*)::int as n from public.calendar_events group by sync_status`) as { sync_status: string; n: number }[];
      const last = (await sql`select last_error from public.calendar_events where sync_status = 'error' order by updated_at desc limit 1`) as { last_error: string | null }[];
      return json(200, { ...r, counts: Object.fromEntries(counts.map((c) => [c.sync_status, c.n])), lastError: r.error ?? last[0]?.last_error ?? null }, origin);
    }
    // 送り直し（失敗したメール）
    if (b.action === "resend") {
      const nid = typeof b.notificationId === "string" && UUID.test(b.notificationId) ? b.notificationId : null;
      if (!nid) return json(400, { error: "invalid" }, origin);
      const n = (await sql`select id, to_email, subject, body, status from public.email_notifications where id = ${nid}::uuid`)[0] as { id: string; to_email: string; subject: string; body: string; status: string } | undefined;
      if (!n) return json(404, { error: "not_found" }, origin);
      if (n.status === "sent") return json(200, { mail: { id: n.id, status: "sent" } }, origin);
      // 終わった提案のメール（送信不要）は送らない
      if (n.status === "skipped") throw new Error("offer_closed");
      return json(200, { mail: await deliver(n.id, n.to_email, { subject: n.subject, body: n.body }) }, origin);
    }

    if (!id) return json(400, { error: "invalid" }, origin);
    const info = await requestInfo(id);
    if (!info) return json(404, { error: "not_found" }, origin);

    // 送る前の確認（データは変えない）
    if (b.action === "preview") {
      const kind = (["confirm", "reschedule", "message", "cancel", "move", "offer"] as const).find((k) => k === b.kind) ?? "message";
      let extra: Extra = { message };
      // 確定・日時の変更のお知らせのリンクは、確認の段階では仮の文（送るときに本物の URL に置き換える。
      // 確定する前は合言葉がまだ無い。日時の変更でも、管理画面に合言葉を出さないよう仮の文にそろえる）
      const placeholder = LESSON_MANAGE_PLACEHOLDER[info.locale];
      if (kind === "confirm") {
        if (!day || !start || !info.minutes) return json(400, { error: "invalid" }, origin);
        const startsAt = new Date(`${day}T${start}:00+09:00`);
        extra = { startsAt: startsAt.toISOString(), endsAt: new Date(startsAt.getTime() + info.minutes * 60000).toISOString(), minutes: info.minutes, place, price: await previewPrice(id), manageUrl: placeholder };
        // 変更の依頼を確定するときは「日時の変更のお知らせ」（変更前＝元の予約の日時）
        const old = info.replaces_booking ? await bookingTimes(info.replaces_booking) : undefined;
        if (old) {
          const mail = await compose(info, "move", { ...extra, oldStartsAt: new Date(old.starts_at).toISOString(), oldEndsAt: new Date(old.ends_at).toISOString() });
          return json(200, { to: info.email, ...mail, mailReady: lessonMailReady, kind: "move" }, origin);
        }
      }
      // 再調整のお願い: 変更の依頼なら、予約フォームではなく元の予約の管理ページから出し直してもらう
      if (kind === "reschedule" && info.replaces_booking) {
        const url = await manageUrlOfBooking(info.replaces_booking, info.locale);
        if (url) extra = { ...extra, formUrl: url };
      }
      if (kind === "cancel") {
        const bk = (await sql`select starts_at, ends_at from public.lesson_bookings where request_id = ${id}::uuid`)[0] as { starts_at: Date; ends_at: Date } | undefined;
        if (bk) extra = { ...extra, startsAt: new Date(bk.starts_at).toISOString(), endsAt: new Date(bk.ends_at).toISOString(), charged: charge };
      }
      if (kind === "move") {
        const bk = (await sql`select starts_at, ends_at from public.lesson_bookings where request_id = ${id}::uuid and status = 'booked'`)[0] as { starts_at: Date; ends_at: Date } | undefined;
        if (!bk || !day || !start) return json(400, { error: "invalid" }, origin);
        const len = new Date(bk.ends_at).getTime() - new Date(bk.starts_at).getTime();
        const s0 = new Date(`${day}T${start}:00+09:00`);
        extra = { ...extra, startsAt: s0.toISOString(), endsAt: new Date(s0.getTime() + len).toISOString(), minutes: Math.round(len / 60000), oldStartsAt: new Date(bk.starts_at).toISOString(), oldEndsAt: new Date(bk.ends_at).toISOString(), manageUrl: placeholder };
      }
      if (kind === "offer") {
        const bk = await bookedTimes(id);
        const bad = checkOfferOptions(b.options, bk.minutes, todayInTokyo(new Date()));
        if (bad) throw new Error(bad);
        extra = offerExtra(info, bk, b.options as OfferOption[], message, LESSON_OFFER_PLACEHOLDER[info.locale]);
      }
      const mail = await compose(info, kind, extra);
      return json(200, { to: info.email, ...mail, mailReady: lessonMailReady }, origin);
    }

    if (!key) return json(400, { error: "invalid" }, origin);

    if (b.action === "confirm") {
      if (!day || !start) return json(400, { error: "invalid" }, origin);
      // 同じ操作の送り直し（確定済み）は確認しない
      if (info.status !== "confirmed") await checkSlot(id, day, start, info.minutes ?? 60, info.replaces_booking);
      // 自宅を選んだのに自宅の場所が未登録なら、確定しない（場所の無いメールを送らない）
      if (info.status !== "confirmed" && place?.kind === "home" && !(await placeLabel(place))) throw new Error("no_home_place");
      type Confirmed = { already?: boolean; starts_at: string; ends_at: string; minutes?: number; amount?: number; first_lesson?: boolean; old_starts_at?: string | null; old_ends_at?: string | null };
      // 変更の依頼は、元の予約を取り消してから確定する（1 つのトランザクション。失敗したら元の予約は残る）
      const r = info.replaces_booking
        ? ((await sql`select private.lesson_confirm_change(${id}::uuid, ${user}::uuid, ${day}::date, ${start}::time) as r`)[0] as { r: Confirmed }).r
        : ((await sql`select private.lesson_confirm(${id}::uuid, ${user}::uuid, ${day}::date, ${start}::time) as r`)[0] as { r: Confirmed }).r;
      // 場所を予約に記録する（その他は覚えて、次から選べるようにする）。確定済みの送り直しでは記録し直さない（使った回数を増やさない）
      if (place && !r.already) await sql`select private.lesson_set_place(${id}::uuid, ${place.kind}, ${place.kind === "other" ? place.text : null})`;
      const manageUrl = await manageUrlOf(id, info.locale);
      const moved = Boolean(info.replaces_booking && r.old_starts_at && r.old_ends_at);
      const kind: MailKind = moved ? "move" : "confirm";
      const extra: Extra = { startsAt: r.starts_at, endsAt: r.ends_at, minutes: r.minutes ?? info.minutes ?? 60, place, price: { first: !!r.first_lesson, amount: r.amount ?? null }, manageUrl };
      const mail = linked(edited ?? (await compose(info, kind, moved ? { ...extra, oldStartsAt: new Date(r.old_starts_at as string).toISOString(), oldEndsAt: new Date(r.old_ends_at as string).toISOString() } : extra)), manageUrl);
      return json(200, { booking: r, mail: await recordAndSend(key, user, info, kind, mail), sent: mail }, origin);
    }
    if (b.action === "reschedule") {
      await sql`select private.lesson_reschedule(${id}::uuid, ${user}::uuid)`;
      // 変更の依頼なら、元の予約の管理ページから出し直してもらう（元の予約はそのまま）
      const formUrl = info.replaces_booking ? await manageUrlOfBooking(info.replaces_booking, info.locale) : "";
      const mail = edited ?? (await compose(info, "reschedule", formUrl ? { formUrl } : {}));
      return json(200, { mail: await recordAndSend(key, user, info, "reschedule", mail) }, origin);
    }
    if (b.action === "message") {
      if (!message.trim() && !edited) return json(400, { error: "invalid" }, origin);
      const mail = edited ?? (await compose(info, "message", { message }));
      return json(200, { mail: await recordAndSend(key, user, info, "message", mail) }, origin);
    }
    // 画面が見ていた予約の開始日時（開いている間に生徒が候補で決めるなどして動いていたら、変更・取り消し・提案を断る）
    const base = typeof b.base === "string" && !Number.isNaN(Date.parse(b.base)) ? new Date(b.base).toISOString() : null;
    if (b.action === "cancel") {
      await assertBase(id, key, base);
      const bk = (await sql`select starts_at, ends_at from public.lesson_bookings where request_id = ${id}::uuid and status = 'booked'`)[0] as { starts_at: Date; ends_at: Date } | undefined;
      await sql`select private.lesson_cancel_with(${id}::uuid, ${user}::uuid, ${charge}, ${reason ?? ""})`;
      // 確定していた予約だけ、取り消しのメールを送る
      if (!bk) return json(200, { mail: null }, origin);
      const mail = edited ?? (await compose(info, "cancel", { startsAt: new Date(bk.starts_at).toISOString(), endsAt: new Date(bk.ends_at).toISOString(), message, charged: charge }));
      return json(200, { mail: await recordAndSend(key, user, info, "cancel", mail) }, origin);
    }
    // 確定したレッスンの日時を変える（先生からのリスケ）
    if (b.action === "move") {
      if (!day || !start) return json(400, { error: "invalid" }, origin);
      await assertBase(id, key, base);
      const cur = (await sql`select extract(epoch from ends_at - starts_at)::int / 60 as m from public.lesson_bookings where request_id = ${id}::uuid and status = 'booked'`)[0] as { m: number } | undefined;
      if (cur) await checkSlot(id, day, start, cur.m);
      const r = ((await sql`select private.lesson_move(${id}::uuid, ${user}::uuid, ${day}::date, ${start}::time) as r`)[0] as { r: { unchanged: boolean; starts_at: string; ends_at: string; old_starts_at: string; old_ends_at: string; minutes?: number } }).r;
      if (r.unchanged) return json(200, { booking: r, mail: null }, origin);
      const manageUrl = await manageUrlOf(id, info.locale);
      const mail = linked(edited ?? (await compose(info, "move", { startsAt: r.starts_at, endsAt: r.ends_at, minutes: r.minutes, oldStartsAt: r.old_starts_at, oldEndsAt: r.old_ends_at, message, manageUrl })), manageUrl);
      return json(200, { booking: r, mail: await recordAndSend(key, user, info, "move", mail), sent: mail }, origin);
    }
    // 日程変更の候補を生徒に提案する（元の予約はそのまま。生徒が選ぶと決まる）
    if (b.action === "offer") {
      const bk = await bookedTimes(id);
      const bad = checkOfferOptions(b.options, bk.minutes, todayInTokyo(new Date()));
      if (bad) throw new Error(bad);
      const options = (b.options as OfferOption[]).map((o) => ({ day: o.day, start: o.start }));
      const note = message.trim().slice(0, 1000);
      await sql`select private.lesson_offer_create(${id}::uuid, ${user}::uuid, ${key}::uuid, ${JSON.stringify(options)}::text::jsonb, ${note}, ${LESSON_RULES.maxDaysAhead}::int, ${base}::timestamptz)`;
      const manageUrl = await manageUrlOf(id, info.locale);
      const mail = linked(edited ?? (await compose(info, "offer", offerExtra(info, bk, options, note, manageUrl))), manageUrl);
      return json(200, { mail: await recordAndSend(key, user, info, "offer", mail), sent: mail }, origin);
    }
    // 提案の取り下げ（生徒へのメールは送らない。リンクを開くと「取り下げました」と出る）
    if (b.action === "offer_withdraw") {
      await sql`select private.lesson_offer_withdraw(${id}::uuid, ${user}::uuid)`;
      return json(200, { mail: null }, origin);
    }
    return json(400, { error: "invalid" }, origin);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    const known = ERRORS.find((k) => msg.includes(k));
    if (known) return json(known === "not_admin" ? 403 : known === "not_found" ? 404 : 409, { error: known }, origin);
    console.error("lesson-admin failed", msg);
    return json(500, { error: "server_error" }, origin);
  } finally {
    // 予約の操作（確定・再調整・取り消しなど）のあと、Apple カレンダーへ写す（未設定なら何もしない）
    if (["respond", "confirm", "reschedule", "message", "cancel", "move", "offer", "offer_withdraw", "resend"].includes(String(b?.action ?? ""))) await syncCalendar(sql as never).catch(() => undefined);
  }
});
