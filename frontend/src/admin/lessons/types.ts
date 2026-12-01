// レッスン予約・生徒管理（管理画面）の型。データベースの表（supabase/migrations/20261129000012_lessons.sql）に対応
export type PlanType = "single" | "monthly" | "ticket" | "custom";
export type StudentStatus = "pending" | "active" | "archived" | "rejected";
export type RequestStatus = "pending" | "unmatched" | "confirmed" | "reschedule" | "cancelled" | "closed";

export type Student = {
  /** テスト送信のデータ */
  isTest?: boolean;
  id: string;
  studentNo: string | null;
  status: StudentStatus;
  fullName: string;
  email: string;
  phone: string;
  instrument: string;
  applicantNote: string | null;
  adminNote: string | null;
  locale: "ja" | "en";
  createdAt: string;
  approvedAt: string | null;
};

export type ContractInput = {
  plan: PlanType;
  unitPrice: number | null;
  monthlyFee: number | null;
  discount: number;
  discountReason: string;
  minutes: number;
  monthlyCount: number | null;
  ticketCount: number | null;
  startDate: string;
  note: string;
};

export type Contract = ContractInput & { id: string; version: number; createdAt: string; supersededAt: string | null };

export type Candidate = { day: string; from: string; to: string };

export type Booking = { id: string; requestId: string; studentId: string; startsAt: string; endsAt: string; status: "booked" | "held" | "cancelled"; bookedAmount: number };

export type CalendarSync = { id: string; kind: "tentative" | "confirmed"; summary: string; startsAt: string; endsAt: string; desired: "present" | "absent"; syncStatus: "pending" | "synced" | "error"; lastError: string | null };

export type MailRecord = { id: string; kind: string; toEmail: string; subject: string; body: string; status: "queued" | "sent" | "failed" | "manual"; error: string | null; createdAt: string; sentAt: string | null };

export type LessonRequest = {
  /** テスト送信のデータ */
  isTest?: boolean;
  id: string;
  requestNo: string;
  status: RequestStatus;
  enteredName: string;
  enteredDigits: string;
  studentId: string | null;
  createdAt: string;
  candidates: Candidate[];
};

export type Activity = { id: string; kind: string; note: string | null; createdAt: string; requestId: string | null };

export type RequestDetail = {
  request: LessonRequest;
  student: Student | null;
  contract: Contract | null;
  booking: Booking | null;
  mails: MailRecord[];
  calendar: CalendarSync[];
  history: Booking[]; // その生徒の過去の予約
};

export type StudentDetail = { student: Student; contracts: Contract[]; requests: LessonRequest[]; bookings: Booking[]; activities: Activity[] };

export type MailPreview = { to: string; subject: string; body: string; mailReady: boolean };
export type CalendarSyncStatus = { configured: boolean; calendar?: string; synced: number; failed: number; counts?: Record<string, number>; lastError?: string | null };
export type RespondResult = { mail: { id: string; status: "sent" | "failed" | "manual"; error?: string } | null; booking?: { starts_at: string; ends_at: string } };

export interface LessonRepo {
  listStudents(): Promise<Student[]>;
  getStudent(id: string): Promise<StudentDetail>;
  approveStudent(id: string, c: ContractInput): Promise<Student>;
  saveContract(id: string, c: ContractInput): Promise<void>;
  setStudentStatus(id: string, status: "rejected" | "archived" | "active", note?: string): Promise<void>;
  listRequests(): Promise<(LessonRequest & { studentName: string | null })[]>;
  getRequest(id: string): Promise<RequestDetail>;
  /** 期間内の確定予約（時間の重なりの確認用） */
  listBookings(fromIso: string, toIso: string): Promise<(Booking & { studentName: string })[]>;
  linkRequest(requestId: string, studentId: string): Promise<void>;
  preview(requestId: string, kind: "confirm" | "reschedule" | "message" | "cancel", opts: { day?: string; start?: string; message?: string }): Promise<MailPreview>;
  respond(action: "confirm" | "reschedule" | "message" | "cancel", requestId: string, requestKey: string, opts: { day?: string; start?: string; message?: string; subject?: string; body?: string }): Promise<RespondResult>;
  resendMail(notificationId: string): Promise<RespondResult>;
  /** Apple カレンダー連携の状態（同期してから数える） */
  calendarStatus(): Promise<CalendarSyncStatus>;
  /** メールアプリで送ったと記録する（送信元が未設定の間） */
  markMailSent(notificationId: string): Promise<void>;
  markHeld(requestId: string): Promise<void>;
  getSignature(): Promise<string | null>;
  setSignature(text: string): Promise<string | null>;
}
