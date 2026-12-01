// レッスン予約・生徒管理のデモ（管理画面のデモモードだけ。架空のデータ。本番のビルドには管理画面ごと含まれない）
import { startOptions } from "@/lib/lessons/rules";
import type { Booking, CalendarSync, Contract, ContractInput, LessonRepo, LessonRequest, MailRecord, Student } from "./types";

const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));
const iso = () => new Date().toISOString();
const dayAfter = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
let seq = 1;
const id = (p: string) => `${p}-${seq++}`;

export function createDemoLessonRepo(): LessonRepo {
  const students: Student[] = [
    { id: "st-a", studentNo: "ST-0001", status: "active", fullName: "デモ 花子", email: "demo-hanako@example.com", phone: "090-0000-1234", instrument: "violin", applicantNote: null, adminNote: null, locale: "ja", createdAt: iso(), approvedAt: iso() },
    { id: "st-b", studentNo: null, status: "pending", fullName: "デモ 太郎", email: "demo-taro@example.com", phone: "080-0000-5678", instrument: "cello", applicantNote: "大人の初心者です", adminNote: null, locale: "ja", createdAt: iso(), approvedAt: null },
  ];
  const contracts: (Contract & { studentId: string })[] = [
    { id: "ct-a1", studentId: "st-a", version: 1, plan: "monthly", unitPrice: null, monthlyFee: 20000, discount: 0, discountReason: "", minutes: 60, monthlyCount: 3, ticketCount: null, startDate: dayAfter(-30), note: "", createdAt: iso(), supersededAt: null },
  ];
  const requests: LessonRequest[] = [
    { id: "lr-1", requestNo: "LR-DEMO-0001", status: "pending", enteredName: "デモ 花子", enteredDigits: "1234", studentId: "st-a", createdAt: iso(), candidates: [{ day: dayAfter(3), from: "10:00", to: "20:00" }, { day: dayAfter(5), from: "12:00", to: "18:00" }, { day: dayAfter(9), from: "14:00", to: "20:00" }] },
    { id: "lr-2", requestNo: "LR-DEMO-0002", status: "unmatched", enteredName: "デモ はなこ", enteredDigits: "9999", studentId: null, createdAt: iso(), candidates: [{ day: dayAfter(4), from: "10:00", to: "20:00" }] },
  ];
  const bookings: Booking[] = [];
  const mails: (MailRecord & { requestId: string })[] = [];
  const calendar: (CalendarSync & { requestId: string })[] = [];
  let signature: string | null = "SONARIA";
  const current = (sid: string) => contracts.find((c) => c.studentId === sid && !c.supersededAt) ?? null;
  const addContract = (sid: string, c: ContractInput) => {
    const prev = contracts.filter((x) => x.studentId === sid);
    prev.forEach((x) => (x.supersededAt ??= iso()));
    contracts.push({ ...c, id: id("ct"), studentId: sid, version: prev.length + 1, createdAt: iso(), supersededAt: null });
  };
  const mail = (requestId: string, kind: string, subject: string, body: string, to: string) => {
    // デモでは送らない（送信元が未設定のときと同じ表示）
    // デモ: 送信元が未設定の本番と同じく「メールアプリで送る分」として残す
    const m = { id: id("mail"), requestId, kind, toEmail: to, subject, body, status: "manual" as "manual" | "sent", error: null as string | null, createdAt: iso(), sentAt: null as string | null };
    mails.unshift(m);
    return { id: m.id, status: "manual" as const };
  };

  return {
    listStudents: async () => wait([...students]),
    async getStudent(sid) {
      const s = students.find((x) => x.id === sid);
      if (!s) throw new Error("not_found");
      return wait({ student: s, contracts: contracts.filter((c) => c.studentId === sid).sort((a, b) => b.version - a.version), requests: requests.filter((r) => r.studentId === sid), bookings: bookings.filter((b) => b.studentId === sid), activities: [] });
    },
    async approveStudent(sid, c) {
      const s = students.find((x) => x.id === sid);
      if (!s || s.status !== "pending") throw new Error("invalid_state");
      addContract(sid, c);
      s.status = "active";
      s.approvedAt = iso();
      s.studentNo = `ST-${String(students.filter((x) => x.studentNo).length + 1).padStart(4, "0")}`;
      return wait(s);
    },
    async saveContract(sid, c) {
      addContract(sid, c);
      await wait(null);
    },
    async setStudentStatus(sid, status) {
      const s = students.find((x) => x.id === sid);
      if (s) s.status = status;
      await wait(null);
    },
    listRequests: async () => wait(requests.map((r) => ({ ...r, studentName: students.find((s) => s.id === r.studentId)?.fullName ?? null }))),
    async getRequest(rid) {
      const r = requests.find((x) => x.id === rid);
      if (!r) throw new Error("not_found");
      const s = students.find((x) => x.id === r.studentId) ?? null;
      return wait({ request: r, student: s, contract: s ? current(s.id) : null, booking: bookings.find((b) => b.requestId === rid) ?? null, mails: mails.filter((m) => m.requestId === rid), calendar: calendar.filter((e) => e.requestId === rid), history: bookings.filter((b) => b.studentId === s?.id && b.requestId !== rid) });
    },
    listBookings: async () => wait(bookings.filter((b) => b.status !== "cancelled").map((b) => ({ ...b, studentName: students.find((s) => s.id === b.studentId)?.fullName ?? "" }))),
    async linkRequest(rid, sid) {
      const r = requests.find((x) => x.id === rid);
      if (!r || r.status !== "unmatched") throw new Error("invalid_state");
      r.studentId = sid;
      r.status = "pending";
      await wait(null);
    },
    async preview(rid, kind, opts) {
      const r = requests.find((x) => x.id === rid)!;
      const s = students.find((x) => x.id === r.studentId)!;
      const subject = kind === "confirm" ? "【SONARIA】レッスン日時確定のお知らせ" : kind === "reschedule" ? "【SONARIA】レッスン日程の再調整について" : "【SONARIA】レッスンについてのご連絡";
      const body = `${s.fullName} 様\n\n（デモの文面）${kind === "confirm" ? `${opts.day} ${opts.start}〜` : opts.message ?? ""}\n\n――――――――――\n${signature ?? "SONARIA"}`;
      return wait({ to: s.email, subject, body, mailReady: false });
    },
    async respond(action, rid, _key, opts) {
      const r = requests.find((x) => x.id === rid)!;
      const s = students.find((x) => x.id === r.studentId)!;
      const c = current(s.id);
      if (action === "confirm") {
        const cand = r.candidates.find((x) => x.day === opts.day);
        if (!cand || !c || !opts.start || !startOptions(cand.from, cand.to, c.minutes).includes(opts.start)) throw new Error("outside_range");
        const startsAt = new Date(`${opts.day}T${opts.start}:00+09:00`);
        const endsAt = new Date(startsAt.getTime() + c.minutes * 60000);
        bookings.push({ id: id("bk"), requestId: rid, studentId: s.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), status: "booked", bookedAmount: c.plan === "single" || c.plan === "custom" ? Math.max((c.unitPrice ?? 0) - c.discount, 0) : 0 });
        r.status = "confirmed";
      } else if (action === "reschedule") r.status = "reschedule";
      else if (action === "cancel") {
        r.status = "cancelled";
        bookings.filter((b) => b.requestId === rid).forEach((b) => (b.status = "cancelled"));
      }
      return wait({ mail: mail(rid, action, opts.subject ?? action, opts.body ?? "", s.email) });
    },
    resendMail: async (mid) => wait({ mail: { id: mid, status: "manual" as const } }),
    calendarStatus: async () => wait({ configured: false, synced: 0, failed: 0, counts: { pending: calendar.length } }),
    async markMailSent(mid) {
      const m = mails.find((x) => x.id === mid);
      if (m) {
        m.status = "sent";
        m.sentAt = iso();
      }
      await wait(null);
    },
    async markHeld(rid) {
      bookings.filter((b) => b.requestId === rid && b.status === "booked").forEach((b) => (b.status = "held"));
      await wait(null);
    },
    getSignature: async () => wait(signature),
    async setSignature(text) {
      signature = text.trim() || null;
      return wait(signature);
    },
  };
}
