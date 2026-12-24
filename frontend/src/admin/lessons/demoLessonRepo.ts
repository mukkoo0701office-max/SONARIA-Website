// レッスン予約・生徒管理のデモ（管理画面のデモモードだけ。架空のデータ。本番のビルドには管理画面ごと含まれない）
import { startOptions } from "@/lib/lessons/rules";
import type { ActionOpts, Booking, CalendarSync, Contract, ContractInput, LessonOffer, LessonRepo, LessonRequest, MailRecord, Receipt, ReceiptIssuer, Student } from "./types";
import type { LessonMailTemplate, LessonTemplateKind } from "./mailTemplates";
import type { WelcomeMail } from "./welcomeMail";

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
    { id: "st-a", studentNo: "ST-0001", status: "active", fullName: "デモ 花子", nameKana: "でも はなこ", email: "demo-hanako@example.com", phone: "090-0000-1234", instrument: "violin", applicantNote: null, adminNote: null, locale: "ja", createdAt: iso(), approvedAt: iso(), studentType: "existing" },
    { id: "st-b", studentNo: null, status: "pending", fullName: "デモ 太郎", email: "demo-taro@example.com", phone: "080-0000-5678", instrument: "cello", applicantNote: "大人の初心者です", adminNote: null, locale: "ja", createdAt: iso(), approvedAt: null, studentType: "new" },
    // 「新規／既存」が未選択の生徒（レッスンの作り直しの前に登録。2026-12-21）。確定の前の知らせと、あとから新規にしたときの料金の付け替えを見る
    { id: "st-c", studentNo: "ST-0002", status: "active", fullName: "デモ 次郎", nameKana: "でも じろう", email: "demo-jiro@example.com", phone: "090-0000-2468", instrument: "violin", applicantNote: null, adminNote: null, locale: "ja", createdAt: iso(), approvedAt: iso() },
  ];
  const contracts: (Contract & { studentId: string })[] = [
    { id: "ct-a1", studentId: "st-a", version: 1, plan: "monthly", unitPrice: null, monthlyFee: 20000, discount: 0, discountReason: "", minutes: 60, monthlyCount: 3, ticketCount: null, startDate: dayAfter(-30), note: "", createdAt: iso(), supersededAt: null },
    { id: "ct-c1", studentId: "st-c", version: 1, plan: "single", unitPrice: 6000, monthlyFee: null, discount: 0, discountReason: "", minutes: 60, monthlyCount: null, ticketCount: null, startDate: dayAfter(-1), note: "", createdAt: iso(), supersededAt: null },
  ];
  const requests: LessonRequest[] = [
    { id: "lr-1", requestNo: "LR-DEMO-0001", status: "pending", enteredName: "デモ 花子", enteredDigits: "1234", studentId: "st-a", createdAt: iso(), candidates: [{ day: dayAfter(3), from: "10:00", to: "20:00" }, { day: dayAfter(5), from: "12:00", to: "18:00" }, { day: dayAfter(9), from: "14:00", to: "20:00" }] },
    // 生徒登録と一緒に届いた希望日（承認待ちの生徒。申請の画面で承認と確定を 1 度にする。2026-12-19）
    { id: "lr-5", requestNo: "LR-DEMO-0005", status: "pending", enteredName: "デモ 太郎", enteredDigits: "0000", studentId: "st-b", createdAt: iso(), candidates: [{ day: dayAfter(6), from: "10:00", to: "18:00" }] },
    { id: "lr-6", requestNo: "LR-DEMO-0006", status: "pending", enteredName: "デモ 次郎", enteredDigits: "2468", studentId: "st-c", createdAt: iso(), candidates: [{ day: dayAfter(8), from: "10:00", to: "18:00" }] },
    { id: "lr-7", requestNo: "LR-DEMO-0007", status: "confirmed", enteredName: "デモ 次郎", enteredDigits: "2468", studentId: "st-c", createdAt: iso(), candidates: [{ day: dayAfter(10), from: "13:00", to: "18:00" }] },
    { id: "lr-2", requestNo: "LR-DEMO-0002", status: "unmatched", enteredName: "デモ はなこ", enteredDigits: "9999", studentId: null, createdAt: iso(), candidates: [{ day: dayAfter(4), from: "10:00", to: "20:00" }] },
    // 確定済み（これからのレッスン）と、実施済み（過去）
    { id: "lr-3", requestNo: "LR-DEMO-0003", status: "confirmed", enteredName: "デモ 花子", enteredDigits: "1234", studentId: "st-a", createdAt: iso(), candidates: [{ day: dayAfter(2), from: "13:00", to: "18:00" }] },
    { id: "lr-4", requestNo: "LR-DEMO-0004", status: "confirmed", enteredName: "デモ 花子", enteredDigits: "1234", studentId: "st-a", createdAt: iso(), candidates: [{ day: dayAfter(-5), from: "13:00", to: "18:00" }] },
    // 生徒が確定メールのリンクから出した日程の変更の依頼（元の予約は lr-3 の bk-3。2026-12-21。次郎の lr-6 と番号が重なっていたので lr-8 に）
    { id: "lr-8", requestNo: "LR-DEMO-0008", status: "pending", enteredName: "デモ 花子", enteredDigits: "1234", studentId: "st-a", createdAt: iso(), candidates: [{ day: dayAfter(4), from: "13:00", to: "19:00" }, { day: dayAfter(7), from: "10:00", to: "16:00" }] },
  ];
  // 変更の依頼 → 元の予約
  const replacesOf: Record<string, string> = { "lr-8": "bk-3" };
  const at = (day: string, hm: string) => new Date(`${day}T${hm}:00+09:00`).toISOString();
  const bookings: Booking[] = [
    { id: "bk-3", requestId: "lr-3", studentId: "st-a", startsAt: at(dayAfter(2), "15:00"), endsAt: at(dayAfter(2), "16:00"), status: "booked", bookedAmount: 0 },
    { id: "bk-4", requestId: "lr-4", studentId: "st-a", startsAt: at(dayAfter(-5), "15:00"), endsAt: at(dayAfter(-5), "16:00"), status: "held", bookedAmount: 0 },
    { id: "bk-7", requestId: "lr-7", studentId: "st-c", startsAt: at(dayAfter(10), "15:00"), endsAt: at(dayAfter(10), "16:00"), status: "booked", bookedAmount: 6000 },
  ];
  // 日程変更の提案（2026-12-24）。次郎の lr-7 は返事待ち
  const span = (day: string, hm: string) => ({ startsAt: at(day, hm), endsAt: new Date(new Date(at(day, hm)).getTime() + 60 * 60000).toISOString() });
  const offers: LessonOffer[] = [
    { id: "of-1", bookingId: "bk-7", status: "open", message: "", createdAt: iso(), options: [{ rank: 1, ...span(dayAfter(11), "15:00") }, { rank: 2, ...span(dayAfter(11), "18:00") }, { rank: 3, ...span(dayAfter(13), "14:00") }] },
  ];
  const openOffer = (bookingId: string | undefined) => offers.find((o) => o.bookingId === bookingId && o.status === "open");
  const closeOffer = (bookingId: string | undefined, status: LessonOffer["status"]) => {
    const o = openOffer(bookingId);
    if (!o) return;
    o.status = status;
    // まだ送っていない提案のメールは「送信不要」に（本番は private.lesson_offer_mail_skip）
    const rid = bookings.find((b) => b.id === bookingId)?.requestId;
    mails.filter((m) => m.requestId === rid && m.kind === "offer" && m.status === "manual").forEach((m) => (m.status = "skipped"));
  };
  const receipts: Receipt[] = [];
  let issuer: ReceiptIssuer | null = { name: "STRAURA", owner: "デモ 運営者", address: "東京都デモ区1-2-3", contact: "" };
  const mails: (MailRecord & { requestId: string })[] = [];
  const calendar: (CalendarSync & { requestId: string })[] = [];
  let signature: string | null = "STRAURA";
  // デモでは文例を入れておかない（住所・連絡先の入った文面を作らない）
  let welcome: WelcomeMail | null = null;
  let mailTemplates: Partial<Record<LessonTemplateKind, LessonMailTemplate>> = {};
  // 自宅のレッスン場所と、その他で打った場所（デモの架空の場所）
  let home: string | null = "デモ教室\n東京都デモ区1-2-3";
  const places: { id: string; label: string; hidden: boolean; usedAt: number }[] = [{ id: "pl-1", label: "デモ会館 第1練習室", hidden: false, usedAt: 1 }];
  const withReplaces = (r: LessonRequest): LessonRequest => {
    const b = bookings.find((x) => x.id === replacesOf[r.id]);
    return { ...r, replaces: b ? { bookingId: b.id, requestId: b.requestId, startsAt: b.startsAt, endsAt: b.endsAt, status: b.status } : null };
  };
  const placeText = (p: ActionOpts["place"]) => (!p ? "" : p.kind === "home" ? (home ?? "") : p.text.trim());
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
      return wait({ student: s, contracts: contracts.filter((c) => c.studentId === sid).sort((a, b) => b.version - a.version), requests: requests.filter((r) => r.studentId === sid), bookings: bookings.filter((b) => b.studentId === sid), activities: [], receipts: receipts.filter((r) => r.studentId === sid), openOffers: offers.filter((o) => o.status === "open" && bookings.some((b) => b.id === o.bookingId && b.studentId === sid)) });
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
    listRequests: async () =>
      wait(
        requests.map((r) => {
          const b = bookings.find((x) => x.requestId === r.id);
          return { ...withReplaces(r), booking: b ? { startsAt: b.startsAt, endsAt: b.endsAt, status: b.status } : null, studentName: students.find((s) => s.id === r.studentId)?.fullName ?? null };
        }),
      ),
    async getRequest(rid) {
      const r = requests.find((x) => x.id === rid);
      if (!r) throw new Error("not_found");
      const s = students.find((x) => x.id === r.studentId) ?? null;
      return wait({ request: withReplaces(r), student: s, contract: s ? current(s.id) : null, booking: bookings.find((b) => b.requestId === rid) ?? null, mails: mails.filter((m) => m.requestId === rid), calendar: calendar.filter((e) => e.requestId === rid), history: bookings.filter((b) => b.studentId === s?.id && b.requestId !== rid), offer: openOffer(bookings.find((b) => b.requestId === rid)?.id) ?? null });
    },
    listBookings: async () => wait(bookings.filter((b) => b.status !== "cancelled").map((b) => ({ ...b, studentName: students.find((s) => s.id === b.studentId)?.fullName ?? "" }))),
    async linkRequest(rid, sid) {
      const r = requests.find((x) => x.id === rid);
      if (!r || r.status !== "unmatched") throw new Error("invalid_state");
      r.studentId = sid;
      r.status = "pending";
      await wait(null);
    },
    listOfferedTimes: async () =>
      wait(
        offers
          .filter((o) => o.status === "open")
          .flatMap((o) => {
            const b = bookings.find((x) => x.id === o.bookingId);
            return o.options.map((p) => ({ requestId: b?.requestId ?? "", studentName: students.find((s) => s.id === b?.studentId)?.fullName ?? "", startsAt: p.startsAt, endsAt: p.endsAt }));
          }),
      ),
    async withdrawOffer(rid) {
      const b = bookings.find((x) => x.requestId === rid);
      if (!openOffer(b?.id)) throw new Error("offer_closed");
      closeOffer(b?.id, "withdrawn");
      await wait(null);
    },
    async preview(rid, kind, opts) {
      const r = requests.find((x) => x.id === rid)!;
      const s = students.find((x) => x.id === r.studentId)!;
      // 変更の依頼を確定するときは「日時の変更のお知らせ」（本番の lesson-admin と同じ）
      if (kind === "confirm" && replacesOf[rid]) kind = "move";
      const subject = kind === "confirm" ? "【STRAURA】レッスン日時確定のお知らせ" : kind === "reschedule" ? "【STRAURA】レッスン日程の再調整について" : kind === "move" ? "【STRAURA】レッスン日時変更のお知らせ" : kind === "cancel" ? "【STRAURA】レッスン取り消しのお知らせ" : "【STRAURA】レッスンについてのご連絡";
      if (kind === "offer") {
        const old = bookings.find((x) => x.requestId === rid && x.status === "booked");
        const fmt = (v: string) => new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(v));
        const lines = (opts.options ?? []).map((o, i) => `第${i + 1}候補：${fmt(at(o.day, o.start))}〜`).join("\n");
        return wait({ to: s.email, subject: "【STRAURA】レッスン日程変更のお願い", body: `${s.fullName}さま\n\n（デモの文面）レッスンの日時を変更させていただきたく、ご連絡いたしました。\n\n【今のご予約】${old ? fmt(old.startsAt) : ""}〜\n\n【候補の日時】\n${lines}${opts.message ? `\n\n${opts.message}` : ""}\n\nお返事はこちらから：\n（送るときに、ここに返事のページのリンクが入ります）\n\n${signature ?? "STRAURA"}`, mailReady: false });
      }
      const where = kind === "confirm" ? placeText(opts.place) : "";
      const body = `${s.fullName}さま\n\n（デモの文面）${kind === "confirm" || kind === "move" ? `${opts.day} ${opts.start}〜\n\n日程の変更・キャンセルはこちらから：\n（確定すると、ここに変更・キャンセルのリンクが入ります）` : opts.message ?? ""}${kind === "cancel" && opts.charge ? "\n日付けが当日となってからのキャンセルのため、今回は1回分として扱わせていただきます。" : ""}${where ? `\n\n【レッスン場所】${where}` : ""}\n\n${signature ?? "STRAURA"}`;
      return wait({ to: s.email, subject, body, mailReady: false });
    },
    async respond(action, rid, _key, opts) {
      const r = requests.find((x) => x.id === rid)!;
      const s = students.find((x) => x.id === r.studentId)!;
      const c = current(s.id);
      // 提案（本番は private.lesson_offer_create）: 前の提案と、生徒から届いている変更の依頼を閉じる
      if (action === "offer") {
        const b = bookings.find((x) => x.requestId === rid && x.status === "booked");
        if (!b || !opts.options?.length) throw new Error("invalid_state");
        const len = new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime();
        closeOffer(b.id, "superseded");
        requests.filter((x) => replacesOf[x.id] === b.id && x.status === "pending").forEach((x) => (x.status = "closed"));
        offers.unshift({ id: id("of"), bookingId: b.id, status: "open", message: opts.message ?? "", createdAt: iso(), options: opts.options.map((o, i) => ({ rank: i + 1, startsAt: at(o.day, o.start), endsAt: new Date(new Date(at(o.day, o.start)).getTime() + len).toISOString() })) });
        const body = (opts.body ?? "").split("（送るときに、ここに返事のページのリンクが入ります）").join("https://example.com/ja/lessons/manage/?t=demo-offer");
        return wait({ mail: mail(rid, "offer", opts.subject ?? "", body, s.email), sent: { subject: opts.subject ?? "", body } });
      }
      if (action === "confirm") {
        const cand = r.candidates.find((x) => x.day === opts.day);
        if (!cand || !c || !opts.start || !startOptions(cand.from, cand.to, c.minutes).includes(opts.start)) throw new Error("outside_range");
        // 変更の依頼: 元の予約をキャンセル料なしで取り消してから確定する（本番は private.lesson_confirm_change）
        const old = bookings.find((x) => x.id === replacesOf[rid] && x.status === "booked");
        if (old) {
          old.status = "cancelled";
          old.cancelCharged = false;
          old.cancelReason = "student";
          const oldReq = requests.find((x) => x.id === old.requestId);
          if (oldReq) oldReq.status = "cancelled";
        }
        const startsAt = new Date(`${opts.day}T${opts.start}:00+09:00`);
        const endsAt = new Date(startsAt.getTime() + c.minutes * 60000);
        // 新規の生徒で、数えるレッスンがまだ無ければ初回（1,000 円）。本番は private.lesson_confirm
        const first = s.studentType === "new" && !bookings.some((b) => b.studentId === s.id && (b.status !== "cancelled" || b.cancelCharged));
        const p = opts.place;
        bookings.push({ id: id("bk"), requestId: rid, studentId: s.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), status: "booked", bookedAmount: first ? 1000 : c.plan === "single" || c.plan === "custom" ? Math.max((c.unitPrice ?? 0) - c.discount, 0) : 0, firstLesson: first, placeKind: p?.kind ?? null, placeText: p?.kind === "other" ? p.text.trim() : null });
        if (p?.kind === "other" && p.text.trim()) {
          const hit = places.find((x) => x.label === p.text.trim());
          if (hit) Object.assign(hit, { hidden: false, usedAt: Date.now() });
          else places.push({ id: id("pl"), label: p.text.trim(), hidden: false, usedAt: Date.now() });
        }
        r.status = "confirmed";
      } else if (action === "reschedule") r.status = "reschedule";
      else if (action === "cancel") {
        r.status = "cancelled";
        bookings
          .filter((b) => b.requestId === rid && b.status === "booked")
          .forEach((b) => {
            b.status = "cancelled";
            b.cancelCharged = opts.charge === true;
            b.cancelReason = opts.reason ?? null;
            closeOffer(b.id, "closed");
          });
      } else if (action === "move") {
        const b = bookings.find((x) => x.requestId === rid && x.status === "booked");
        if (!b || !opts.day || !opts.start) throw new Error("invalid_state");
        const len = new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime();
        closeOffer(b.id, "closed");
        b.startsAt = at(opts.day, opts.start);
        b.endsAt = new Date(new Date(b.startsAt).getTime() + len).toISOString();
      }
      // デモの URL（本物の合言葉は作らない）
      const body = (opts.body ?? "").split("（確定すると、ここに変更・キャンセルのリンクが入ります）").join("https://example.com/ja/lessons/manage/?t=demo");
      const kind = action === "confirm" && replacesOf[rid] ? "move" : action;
      return wait({ mail: mail(rid, kind, opts.subject ?? action, body, s.email), sent: { subject: opts.subject ?? action, body } });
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
    async getReceipt(rid) {
      const r = receipts.find((x) => x.id === rid);
      if (!r) throw new Error("not_found");
      const st = students.find((x) => x.id === r.studentId);
      return wait({ ...r, studentName: st?.fullName ?? "", studentEmail: st?.email ?? "" });
    },
    async createReceipt(sid, v, key) {
      const dup = receipts.find((x) => x.id === `rc-${key}`);
      if (dup) return wait(dup);
      if (!issuer) throw new Error("issuer_missing");
      const r: Receipt = { id: `rc-${key}`, receiptNo: `R${v.issuedOn.slice(0, 4)}-${String(receipts.length + 1).padStart(4, "0")}`, studentId: sid, ...v, issuer: { ...issuer }, createdAt: iso(), voidedAt: null, voidReason: null };
      receipts.unshift(r);
      return wait(r);
    },
    async voidReceipt(rid, reason) {
      const r = receipts.find((x) => x.id === rid);
      if (r && !r.voidedAt) {
        r.voidedAt = iso();
        r.voidReason = reason || null;
      }
      await wait(null);
    },
    getReceiptIssuer: async () => wait(issuer),
    async setReceiptIssuer(v) {
      issuer = { ...v };
      return wait(issuer);
    },
    async deleteRequest(rid) {
      const i = requests.findIndex((r) => r.id === rid);
      if (i < 0) throw new Error("not_found");
      let cancelled = 0;
      for (const b of bookings) if (b.requestId === rid && b.status === "booked" && new Date(b.startsAt).getTime() > Date.now()) {
        b.status = "cancelled";
        cancelled++;
      }
      requests.splice(i, 1);
      return wait({ cancelled });
    },
    async deleteStudent(sid) {
      const i = students.findIndex((s) => s.id === sid);
      if (i < 0) throw new Error("not_found");
      let cancelled = 0;
      for (const r of requests.filter((x) => x.studentId === sid)) cancelled += (await this.deleteRequest(r.id)).cancelled;
      students.splice(i, 1);
      return wait({ cancelled });
    },
    deleteImpact: async (kind, key) =>
      wait(
        bookings
          .filter((b) => b.status === "booked" && new Date(b.startsAt).getTime() > Date.now() && (kind === "request" ? b.requestId === key : b.studentId === key))
          .map((b) => ({ startsAt: b.startsAt, endsAt: b.endsAt })),
      ),
    async setStudentKana(sid, kana) {
      const s = students.find((x) => x.id === sid);
      if (!s) throw new Error("not_found");
      s.nameKana = kana.trim() || null;
      return wait(undefined);
    },
    async setSignature(text) {
      signature = text.trim() || null;
      return wait(signature);
    },
    getWelcome: async () => wait(welcome),
    async setStudentPlace(sid, p) {
      const s = students.find((x) => x.id === sid);
      if (s) Object.assign(s, { placeKind: p.kind, placeText: p.kind === "other" ? p.text.trim() : null });
      if (p.kind === "other" && p.text.trim()) {
        const hit = places.find((x) => x.label === p.text.trim());
        if (hit) Object.assign(hit, { hidden: false, usedAt: Date.now() });
        else places.push({ id: id("pl"), label: p.text.trim(), hidden: false, usedAt: Date.now() });
      }
      await wait(null);
    },
    // 本番の admin_lesson_set_student_type（20261221000039）と同じ: まだ受けていない最初のレッスンの初回の料金を合わせる
    async setStudentType(sid, type) {
      const s = students.find((x) => x.id === sid);
      if (s) s.studentType = type;
      const mine = bookings.filter((b) => b.studentId === sid);
      if (type === "new") {
        const done = mine.some((b) => (b.firstLesson && (b.status === "booked" || b.status === "held")) || b.status === "held" || (b.status === "cancelled" && b.cancelCharged));
        const next = mine.filter((b) => b.status === "booked").sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
        if (!done && next) Object.assign(next, { firstLesson: true, bookedAmount: 1000 });
      } else {
        const ct = current(sid);
        for (const b of mine.filter((x) => x.firstLesson && x.status === "booked")) {
          Object.assign(b, { firstLesson: false, bookedAmount: ct && (ct.plan === "single" || ct.plan === "custom") ? Math.max((ct.unitPrice ?? 0) - ct.discount, 0) : 0 });
        }
      }
      await wait(null);
    },
    getLessonHome: async () => wait(home),
    async setLessonHome(text) {
      home = text.trim() || null;
      return wait(home ?? "");
    },
    listPlaces: async () => wait(places.filter((x) => !x.hidden).sort((a, b) => b.usedAt - a.usedAt).map(({ id: pid, label }) => ({ id: pid, label }))),
    async hidePlace(pid) {
      const x = places.find((p) => p.id === pid);
      if (x) x.hidden = true;
      await wait(null);
    },
    async setWelcome(v) {
      welcome = { subject: v.subject.trim(), body: v.body.trim() };
      return wait(welcome);
    },
    getMailTemplates: async () => wait({ ...mailTemplates }),
    async setMailTemplate(kind, v) {
      if (!v.subject.trim() && !v.body.trim()) {
        const rest = { ...mailTemplates };
        delete rest[kind];
        mailTemplates = rest;
      } else mailTemplates = { ...mailTemplates, [kind]: { subject: v.subject.trim(), body: v.body.trim() } };
      return wait({ ...mailTemplates });
    },
  };
}
