// レッスン予約・生徒管理（本番の接続）。読み取りは表（管理人だけが読める）、変更は管理人用の関数と Edge Function lesson-admin
import { callFunction, rest } from "../supabase/client";
import type { Activity, Booking, CalendarSync, Contract, ContractInput, LessonRepo, LessonRequest, MailRecord, Student } from "./types";

type StudentRow = { id: string; student_no: string | null; status: Student["status"]; full_name: string; email: string; phone: string; instrument: string; applicant_note: string | null; admin_note: string | null; locale: "ja" | "en"; created_at: string; approved_at: string | null; is_test?: boolean };
type ContractRow = { id: string; version: number; plan_type: Contract["plan"]; unit_price: number | null; monthly_fee: number | null; discount: number; discount_reason: string | null; lesson_minutes: number; monthly_count: number | null; ticket_count: number | null; start_date: string; note: string | null; created_at: string; superseded_at: string | null };
type CandRow = { day: string; from_time: string; to_time: string };
type RequestRow = { id: string; request_no: string; status: LessonRequest["status"]; entered_name: string; entered_digits: string; student_id: string | null; created_at: string; lesson_candidates?: CandRow[]; students?: { full_name: string } | null; is_test?: boolean };
type BookingRow = { id: string; request_id: string; student_id: string; starts_at: string; ends_at: string; status: Booking["status"]; booked_amount: number; students?: { full_name: string } | null };

const toStudent = (r: StudentRow): Student => ({ id: r.id, studentNo: r.student_no, status: r.status, fullName: r.full_name, email: r.email, phone: r.phone, instrument: r.instrument, applicantNote: r.applicant_note, adminNote: r.admin_note, locale: r.locale, createdAt: r.created_at, approvedAt: r.approved_at, isTest: r.is_test === true });
const toContract = (r: ContractRow): Contract => ({ id: r.id, version: r.version, plan: r.plan_type, unitPrice: r.unit_price, monthlyFee: r.monthly_fee, discount: r.discount, discountReason: r.discount_reason ?? "", minutes: r.lesson_minutes, monthlyCount: r.monthly_count, ticketCount: r.ticket_count, startDate: r.start_date, note: r.note ?? "", createdAt: r.created_at, supersededAt: r.superseded_at });
const hm = (t: string) => t.slice(0, 5);
const toRequest = (r: RequestRow): LessonRequest => ({ id: r.id, requestNo: r.request_no, status: r.status, enteredName: r.entered_name, enteredDigits: r.entered_digits, studentId: r.student_id, createdAt: r.created_at, isTest: r.is_test === true, candidates: (r.lesson_candidates ?? []).map((c) => ({ day: c.day, from: hm(c.from_time), to: hm(c.to_time) })).sort((a, b) => a.day.localeCompare(b.day)) });
const toBooking = (r: BookingRow): Booking => ({ id: r.id, requestId: r.request_id, studentId: r.student_id, startsAt: r.starts_at, endsAt: r.ends_at, status: r.status, bookedAmount: r.booked_amount });
const enc = encodeURIComponent;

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
      const [s, cs, rs, bs, as] = await Promise.all([
        rest<StudentRow[]>(`students?select=*&id=eq.${enc(id)}`),
        rest<ContractRow[]>(`lesson_contracts?select=*&student_id=eq.${enc(id)}&order=version.desc`),
        rest<RequestRow[]>(`lesson_requests?select=*,lesson_candidates(day,from_time,to_time)&student_id=eq.${enc(id)}&order=created_at.desc`),
        rest<BookingRow[]>(`lesson_bookings?select=*&student_id=eq.${enc(id)}&order=starts_at.desc`),
        rest<{ id: string; kind: string; note: string | null; created_at: string; request_id: string | null }[]>(`lesson_activities?select=id,kind,note,created_at,request_id&student_id=eq.${enc(id)}&order=created_at.desc&limit=200`),
      ]);
      if (!s[0]) throw new Error("not_found");
      return {
        student: toStudent(s[0]),
        contracts: cs.map(toContract),
        requests: rs.map(toRequest),
        bookings: bs.map(toBooking),
        activities: as.map((a): Activity => ({ id: a.id, kind: a.kind, note: a.note, createdAt: a.created_at, requestId: a.request_id })),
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
      const rows = await rest<RequestRow[]>("lesson_requests?select=*,lesson_candidates(day,from_time,to_time),students(full_name)&order=created_at.desc&limit=500");
      return rows.map((r) => ({ ...toRequest(r), studentName: r.students?.full_name ?? null }));
    },
    async getRequest(id) {
      const rows = await rest<RequestRow[]>(`lesson_requests?select=*,lesson_candidates(day,from_time,to_time)&id=eq.${enc(id)}`);
      if (!rows[0]) throw new Error("not_found");
      const request = toRequest(rows[0]);
      const sid = request.studentId;
      const [s, c, b, mails, cal, hist] = await Promise.all([
        sid ? rest<StudentRow[]>(`students?select=*&id=eq.${enc(sid)}`) : Promise.resolve([]),
        sid ? rest<ContractRow[]>(`lesson_contracts?select=*&student_id=eq.${enc(sid)}&superseded_at=is.null`) : Promise.resolve([]),
        rest<BookingRow[]>(`lesson_bookings?select=*&request_id=eq.${enc(id)}`),
        rest<{ id: string; kind: string; to_email: string; subject: string; body: string; status: MailRecord["status"]; error: string | null; created_at: string; sent_at: string | null }[]>(`email_notifications?select=*&request_id=eq.${enc(id)}&order=created_at.desc`),
        rest<{ id: string; kind: CalendarSync["kind"]; summary: string; starts_at: string; ends_at: string; desired: CalendarSync["desired"]; sync_status: CalendarSync["syncStatus"]; last_error: string | null }[]>(`calendar_events?select=id,kind,summary,starts_at,ends_at,desired,sync_status,last_error&request_id=eq.${enc(id)}&order=starts_at.asc`),
        sid ? rest<BookingRow[]>(`lesson_bookings?select=*&student_id=eq.${enc(sid)}&order=starts_at.desc&limit=50`) : Promise.resolve([]),
      ]);
      return {
        request,
        student: s[0] ? toStudent(s[0]) : null,
        contract: c[0] ? toContract(c[0]) : null,
        booking: b[0] ? toBooking(b[0]) : null,
        mails: mails.map((m) => ({ id: m.id, kind: m.kind, toEmail: m.to_email, subject: m.subject, body: m.body, status: m.status, error: m.error, createdAt: m.created_at, sentAt: m.sent_at })),
        calendar: cal.map((e) => ({ id: e.id, kind: e.kind, summary: e.summary, startsAt: e.starts_at, endsAt: e.ends_at, desired: e.desired, syncStatus: e.sync_status, lastError: e.last_error })),
        history: hist.map(toBooking).filter((x) => x.requestId !== id),
      };
    },
    async listBookings(fromIso, toIso) {
      const rows = await rest<BookingRow[]>(`lesson_bookings?select=*,students(full_name)&status=neq.cancelled&starts_at=gte.${enc(fromIso)}&starts_at=lt.${enc(toIso)}&order=starts_at.asc`);
      return rows.map((r) => ({ ...toBooking(r), studentName: r.students?.full_name ?? "" }));
    },
    async linkRequest(requestId, studentId) {
      await rest("rpc/admin_lesson_link_request", { method: "POST", body: { p_request: requestId, p_student: studentId } });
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
    async getSignature() {
      return (await rest<string | null>("rpc/admin_get_setting", { method: "POST", body: { p_key: "mail_signature" } })) ?? null;
    },
    async setSignature(text) {
      return (await rest<string | null>("rpc/admin_set_setting", { method: "POST", body: { p_key: "mail_signature", p_value: text } })) ?? null;
    },
  };
}
