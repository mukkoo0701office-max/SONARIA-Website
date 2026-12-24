// レッスン予約・生徒管理（本番の接続）。読み取りは表（管理人だけが読める）、変更は管理人用の関数と Edge Function lesson-admin
import { callFunction, rest, SupabaseError } from "../supabase/client";
import type { Activity, Booking, CalendarSync, Contract, ContractInput, LessonOffer, LessonRepo, LessonRequest, MailRecord, Receipt, ReceiptIssuer, SavedPlace, Student } from "./types";
// 削除した生徒・予約申請は、読み取りの権限（RLS）で管理画面に出ない（migration 20261201000024）

type StudentRow = { id: string; student_no: string | null; status: Student["status"]; full_name: string; name_kana?: string | null; email: string; phone: string; instrument: string; applicant_note: string | null; admin_note: string | null; locale: "ja" | "en"; created_at: string; approved_at: string | null; is_test?: boolean; student_type?: "new" | "existing" | null; place_kind?: "home" | "other" | null; place_text?: string | null };
type ContractRow = { id: string; version: number; plan_type: Contract["plan"]; unit_price: number | null; monthly_fee: number | null; discount: number; discount_reason: string | null; lesson_minutes: number; monthly_count: number | null; ticket_count: number | null; start_date: string; note: string | null; created_at: string; superseded_at: string | null };
type CandRow = { day: string; from_time: string; to_time: string };
type ReplacedRow = { id: string; request_id: string; starts_at: string; ends_at: string; status: Booking["status"] };
type RequestRow = { id: string; request_no: string; status: LessonRequest["status"]; entered_name: string; entered_digits: string; student_id: string | null; created_at: string; lesson_candidates?: CandRow[]; students?: { full_name: string } | null; is_test?: boolean; lesson_bookings?: { starts_at: string; ends_at: string; status: Booking["status"] }[] | { starts_at: string; ends_at: string; status: Booking["status"] } | null; replaced?: ReplacedRow | null };
type BookingRow = { id: string; request_id: string; student_id: string; starts_at: string; ends_at: string; status: Booking["status"]; booked_amount: number; cancel_charged?: boolean; cancel_reason?: "student" | "teacher" | null; first_lesson?: boolean; place_kind?: "home" | "other" | null; place_text?: string | null; students?: { full_name: string } | null };
type ReceiptRow = { id: string; receipt_no: string; student_id: string; issued_on: string; payer_name: string; amount: number; description: string; paid_on: string | null; paid_method: Receipt["paidMethod"]; booking_ids: string[] | null; issuer: ReceiptIssuer; created_at: string; voided_at: string | null; void_reason: string | null; students?: { full_name: string; email: string } | null };
const toReceipt = (r: ReceiptRow): Receipt => ({ id: r.id, receiptNo: r.receipt_no, studentId: r.student_id, issuedOn: r.issued_on, payerName: r.payer_name, amount: r.amount, description: r.description, paidOn: r.paid_on, paidMethod: r.paid_method, bookingIds: r.booking_ids ?? [], issuer: r.issuer, createdAt: r.created_at, voidedAt: r.voided_at, voidReason: r.void_reason });

const toStudent = (r: StudentRow): Student => ({ id: r.id, studentNo: r.student_no, status: r.status, fullName: r.full_name, nameKana: r.name_kana ?? null, email: r.email, phone: r.phone, instrument: r.instrument, applicantNote: r.applicant_note, adminNote: r.admin_note, locale: r.locale, createdAt: r.created_at, approvedAt: r.approved_at, isTest: r.is_test === true, studentType: r.student_type ?? null, placeKind: r.place_kind ?? null, placeText: r.place_text ?? null });
const toContract = (r: ContractRow): Contract => ({ id: r.id, version: r.version, plan: r.plan_type, unitPrice: r.unit_price, monthlyFee: r.monthly_fee, discount: r.discount, discountReason: r.discount_reason ?? "", minutes: r.lesson_minutes, monthlyCount: r.monthly_count, ticketCount: r.ticket_count, startDate: r.start_date, note: r.note ?? "", createdAt: r.created_at, supersededAt: r.superseded_at });
const hm = (t: string) => t.slice(0, 5);
const bookingOf = (r: RequestRow) => {
  const b = Array.isArray(r.lesson_bookings) ? r.lesson_bookings[0] : r.lesson_bookings;
  return b ? { startsAt: b.starts_at, endsAt: b.ends_at, status: b.status } : null;
};
const toRequest = (r: RequestRow): LessonRequest => ({ id: r.id, requestNo: r.request_no, status: r.status, enteredName: r.entered_name, enteredDigits: r.entered_digits, studentId: r.student_id, createdAt: r.created_at, isTest: r.is_test === true, booking: bookingOf(r), replaces: r.replaced ? { bookingId: r.replaced.id, requestId: r.replaced.request_id, startsAt: r.replaced.starts_at, endsAt: r.replaced.ends_at, status: r.replaced.status } : null, candidates: (r.lesson_candidates ?? []).map((c) => ({ day: c.day, from: hm(c.from_time), to: hm(c.to_time) })).sort((a, b) => a.day.localeCompare(b.day)) });
const toBooking = (r: BookingRow): Booking => ({ id: r.id, requestId: r.request_id, studentId: r.student_id, startsAt: r.starts_at, endsAt: r.ends_at, status: r.status, bookedAmount: r.booked_amount, cancelCharged: r.cancel_charged === true, cancelReason: r.cancel_reason ?? null, firstLesson: r.first_lesson === true, placeKind: r.place_kind ?? null, placeText: r.place_text ?? null });
const enc = encodeURIComponent;
// 予約申請と予約の間には 2 つのつながり（予約 → その申請、変更の依頼 → 元の予約。2026-12-21）があるので、埋め込みでは制約の名前で指定する。
// 合言葉（manage_token）は読まない（リンクにだけ使う）
const OWN_BOOKING = "lesson_bookings!lesson_bookings_request_id_fkey(starts_at,ends_at,status)";
const REPLACED = "replaced:lesson_bookings!lesson_requests_replaces_booking_fkey(id,request_id,starts_at,ends_at,status)";
const BOOKING_COLS = "id,request_id,student_id,starts_at,ends_at,status,booked_amount,cancel_charged,cancel_reason,first_lesson,place_kind,place_text";

// 日程変更の提案（2026-12-24）。画面が先に公開され、データベースへの反映がまだの間（表が無い＝404）は、提案が無いものとして表示する。
// それ以外の失敗は隠さずに投げる
type OfferRow = { id: string; booking_id: string; request_id: string; status: LessonOffer["status"]; message: string | null; created_at: string; students?: { full_name: string } | null; lesson_offer_options: { rank: number; starts_at: string; ends_at: string }[] };
const offerRows = (query: string) =>
  rest<OfferRow[]>(`lesson_offers?select=id,booking_id,request_id,status,message,created_at,students(full_name),lesson_offer_options(rank,starts_at,ends_at)&${query}`).catch((e) => {
    if (e instanceof SupabaseError && e.status === 404) return [];
    throw e;
  });
const toOffer = (r: OfferRow): LessonOffer => ({ id: r.id, bookingId: r.booking_id, status: r.status, message: r.message ?? "", createdAt: r.created_at, options: r.lesson_offer_options.map((o) => ({ rank: o.rank, startsAt: o.starts_at, endsAt: o.ends_at })).sort((a, b) => a.rank - b.rank) });

const contractArgs = (id: string, c: ContractInput) => ({
  p_student: id, p_plan: c.plan, p_unit_price: c.unitPrice, p_monthly_fee: c.monthlyFee, p_discount: c.discount, p_discount_reason: c.discountReason,
  p_minutes: c.minutes, p_monthly_count: c.monthlyCount, p_ticket_count: c.ticketCount, p_start: c.startDate, p_note: c.note,
});

export function createSupabaseLessonRepo(): LessonRepo {
  return {
    async listStudents() {
      return (await rest<StudentRow[]>("students?select=*&order=created_at.desc&limit=1000")).map(toStudent);
    },
    async getStudent(id) {
      const [s, cs, rs, bs, as, rcs, offers] = await Promise.all([
        rest<StudentRow[]>(`students?select=*&id=eq.${enc(id)}`),
        rest<ContractRow[]>(`lesson_contracts?select=*&student_id=eq.${enc(id)}&order=version.desc`),
        rest<RequestRow[]>(`lesson_requests?select=*,lesson_candidates(day,from_time,to_time),${REPLACED}&student_id=eq.${enc(id)}&order=created_at.desc`),
        rest<BookingRow[]>(`lesson_bookings?select=${BOOKING_COLS}&student_id=eq.${enc(id)}&order=starts_at.desc`),
        rest<{ id: string; kind: string; note: string | null; created_at: string; request_id: string | null }[]>(`lesson_activities?select=id,kind,note,created_at,request_id&student_id=eq.${enc(id)}&order=created_at.desc&limit=200`),
        rest<ReceiptRow[]>(`lesson_receipts?select=*&student_id=eq.${enc(id)}&order=created_at.desc`),
        offerRows(`student_id=eq.${enc(id)}&status=eq.open`),
      ]);
      if (!s[0]) throw new Error("not_found");
      return {
        student: toStudent(s[0]),
        contracts: cs.map(toContract),
        requests: rs.map(toRequest),
        bookings: bs.map(toBooking),
        activities: as.map((a): Activity => ({ id: a.id, kind: a.kind, note: a.note, createdAt: a.created_at, requestId: a.request_id })),
        receipts: rcs.map(toReceipt),
        openOffers: offers.map(toOffer),
      };
    },
    async approveStudent(id, c) {
      return toStudent(await rest<StudentRow>("rpc/admin_lesson_approve_student", { method: "POST", body: contractArgs(id, c) }));
    },
    async saveContract(id, c) {
      await rest("rpc/admin_lesson_save_contract", { method: "POST", body: contractArgs(id, c) });
    },
    async setStudentStatus(id, status, note) {
      await rest("rpc/admin_lesson_set_student_status", { method: "POST", body: { p_student: id, p_status: status, p_note: note ?? null } });
    },
    async listRequests() {
      const rows = await rest<RequestRow[]>(`lesson_requests?select=*,lesson_candidates(day,from_time,to_time),students(full_name),${OWN_BOOKING},${REPLACED}&order=created_at.desc&limit=500`);
      return rows.map((r) => ({ ...toRequest(r), studentName: r.students?.full_name ?? null }));
    },
    async getRequest(id) {
      const rows = await rest<RequestRow[]>(`lesson_requests?select=*,lesson_candidates(day,from_time,to_time),${REPLACED}&id=eq.${enc(id)}`);
      if (!rows[0]) throw new Error("not_found");
      const request = toRequest(rows[0]);
      const sid = request.studentId;
      const [s, c, b, mails, cal, hist, offers] = await Promise.all([
        sid ? rest<StudentRow[]>(`students?select=*&id=eq.${enc(sid)}`) : Promise.resolve([]),
        sid ? rest<ContractRow[]>(`lesson_contracts?select=*&student_id=eq.${enc(sid)}&superseded_at=is.null`) : Promise.resolve([]),
        rest<BookingRow[]>(`lesson_bookings?select=${BOOKING_COLS}&request_id=eq.${enc(id)}`),
        rest<{ id: string; kind: string; to_email: string; subject: string; body: string; status: MailRecord["status"]; error: string | null; created_at: string; sent_at: string | null }[]>(`email_notifications?select=*&request_id=eq.${enc(id)}&order=created_at.desc`),
        rest<{ id: string; kind: CalendarSync["kind"]; summary: string; starts_at: string; ends_at: string; desired: CalendarSync["desired"]; sync_status: CalendarSync["syncStatus"]; last_error: string | null }[]>(`calendar_events?select=id,kind,summary,starts_at,ends_at,desired,sync_status,last_error&request_id=eq.${enc(id)}&order=starts_at.asc`),
        sid ? rest<BookingRow[]>(`lesson_bookings?select=${BOOKING_COLS}&student_id=eq.${enc(sid)}&order=starts_at.desc&limit=50`) : Promise.resolve([]),
        offerRows(`request_id=eq.${enc(id)}&order=created_at.desc&limit=1`),
      ]);
      return {
        request,
        student: s[0] ? toStudent(s[0]) : null,
        contract: c[0] ? toContract(c[0]) : null,
        booking: b[0] ? toBooking(b[0]) : null,
        mails: mails.map((m) => ({ id: m.id, kind: m.kind, toEmail: m.to_email, subject: m.subject, body: m.body, status: m.status, error: m.error, createdAt: m.created_at, sentAt: m.sent_at })),
        calendar: cal.map((e) => ({ id: e.id, kind: e.kind, summary: e.summary, startsAt: e.starts_at, endsAt: e.ends_at, desired: e.desired, syncStatus: e.sync_status, lastError: e.last_error })),
        history: hist.map(toBooking).filter((x) => x.requestId !== id),
        offer: offers[0] ? toOffer(offers[0]) : null,
      };
    },
    async listBookings(fromIso, toIso) {
      const rows = await rest<(BookingRow & { lesson_requests?: { id: string } | null })[]>(`lesson_bookings?select=${BOOKING_COLS},students(full_name),lesson_requests!lesson_bookings_request_id_fkey(id)&status=neq.cancelled&starts_at=gte.${enc(fromIso)}&starts_at=lt.${enc(toIso)}&order=starts_at.asc`);
      // 削除した生徒・申請の予約は出さない（読み取りの権限で生徒・申請が見えない＝null）
      return rows.filter((r) => r.students && r.lesson_requests).map((r) => ({ ...toBooking(r), studentName: r.students?.full_name ?? "" }));
    },
    async linkRequest(requestId, studentId) {
      await rest("rpc/admin_lesson_link_request", { method: "POST", body: { p_request: requestId, p_student: studentId } });
    },
    async listOfferedTimes() {
      return (await offerRows("status=eq.open")).flatMap((r) => r.lesson_offer_options.map((o) => ({ requestId: r.request_id, studentName: r.students?.full_name ?? "", startsAt: o.starts_at, endsAt: o.ends_at })));
    },
    async withdrawOffer(requestId) {
      await callFunction("lesson-admin", { action: "offer_withdraw", requestId, requestKey: crypto.randomUUID() });
    },
    preview: (requestId, kind, opts) => callFunction("lesson-admin", { action: "preview", requestId, kind, ...opts }),
    respond: (action, requestId, requestKey, opts) => callFunction("lesson-admin", { action, requestId, requestKey, ...opts }),
    resendMail: (notificationId) => callFunction("lesson-admin", { action: "resend", notificationId }),
    calendarStatus: () => callFunction("lesson-admin", { action: "calendar_status" }),
    async markMailSent(notificationId) {
      await rest("rpc/admin_mark_mail_sent", { method: "POST", body: { p_id: notificationId } });
    },
    async markHeld(requestId) {
      await rest("rpc/admin_lesson_mark_held", { method: "POST", body: { p_request: requestId } });
    },
    async getReceipt(id) {
      const rows = await rest<ReceiptRow[]>(`lesson_receipts?select=*,students(full_name,email)&id=eq.${enc(id)}`);
      if (!rows[0]) throw new Error("not_found");
      return { ...toReceipt(rows[0]), studentName: rows[0].students?.full_name ?? "", studentEmail: rows[0].students?.email ?? "" };
    },
    async createReceipt(studentId, v, requestId) {
      return toReceipt(
        await rest<ReceiptRow>("rpc/admin_create_receipt", {
          method: "POST",
          body: { p_student: studentId, p_payer: v.payerName, p_amount: v.amount, p_description: v.description, p_issued_on: v.issuedOn, p_paid_on: v.paidOn, p_paid_method: v.paidMethod, p_booking_ids: v.bookingIds, p_request_id: requestId },
        }),
      );
    },
    async voidReceipt(id, reason) {
      await rest("rpc/admin_void_receipt", { method: "POST", body: { p_id: id, p_reason: reason } });
    },
    getReceiptIssuer: async () => (await rest<ReceiptIssuer | null>("rpc/admin_get_receipt_issuer", { method: "POST", body: {} })) ?? null,
    setReceiptIssuer: (v) => rest<ReceiptIssuer>("rpc/admin_set_receipt_issuer", { method: "POST", body: { p_issuer: v } }),
    async deleteRequest(id) {
      return await rest<{ cancelled: number }>("rpc/admin_lesson_delete_request", { method: "POST", body: { p_id: id } });
    },
    async deleteStudent(id) {
      return await rest<{ cancelled: number }>("rpc/admin_lesson_delete_student", { method: "POST", body: { p_id: id } });
    },
    async deleteImpact(kind, id) {
      const rows = (await rest<{ starts_at: string; ends_at: string }[]>("rpc/admin_delete_impact", { method: "POST", body: { p_kind: kind, p_id: id } })) ?? [];
      return rows.map((r) => ({ startsAt: r.starts_at, endsAt: r.ends_at }));
    },
    async setStudentKana(id, kana) {
      await rest("rpc/admin_lesson_set_student_kana", { method: "POST", body: { p_id: id, p_kana: kana } });
    },
    async getSignature() {
      return (await rest<string | null>("rpc/admin_get_setting", { method: "POST", body: { p_key: "mail_signature" } })) ?? null;
    },
    async setSignature(text) {
      return (await rest<string | null>("rpc/admin_set_setting", { method: "POST", body: { p_key: "mail_signature", p_value: text } })) ?? null;
    },
    async getWelcome() {
      const v = await rest<{ subject?: string; body?: string } | null>("rpc/admin_get_lesson_welcome", { method: "POST", body: {} });
      return v ? { subject: v.subject ?? "", body: v.body ?? "" } : null;
    },
    async setWelcome(t) {
      const v = await rest<{ subject?: string; body?: string }>("rpc/admin_set_lesson_welcome", { method: "POST", body: { p_subject: t.subject, p_body: t.body } });
      return { subject: v?.subject ?? "", body: v?.body ?? "" };
    },
    async getMailTemplates() {
      return (await rest<Record<string, { subject: string; body: string }> | null>("rpc/admin_get_lesson_mail_templates", { method: "POST", body: {} })) ?? {};
    },
    async setMailTemplate(kind, v) {
      return (await rest<Record<string, { subject: string; body: string }> | null>("rpc/admin_set_lesson_mail_template", { method: "POST", body: { p_kind: kind, p_subject: v.subject, p_body: v.body } })) ?? {};
    },
    async setStudentPlace(id, place) {
      await rest("rpc/admin_lesson_set_student_place", { method: "POST", body: { p_id: id, p_kind: place.kind, p_text: place.kind === "other" ? place.text : null } });
    },
    async setStudentType(id, type) {
      await rest("rpc/admin_lesson_set_student_type", { method: "POST", body: { p_id: id, p_type: type } });
    },
    async getLessonHome() {
      return (await rest<string | null>("rpc/admin_get_lesson_home", { method: "POST", body: {} })) || null;
    },
    async setLessonHome(text) {
      return (await rest<string>("rpc/admin_set_lesson_home", { method: "POST", body: { p_text: text } })) ?? "";
    },
    async listPlaces() {
      return (await rest<SavedPlace[]>("lesson_places?select=id,label&hidden=eq.false&order=last_used_at.desc&limit=50")) ?? [];
    },
    async hidePlace(id) {
      await rest("rpc/admin_lesson_hide_place", { method: "POST", body: { p_id: id } });
    },
  };
}
