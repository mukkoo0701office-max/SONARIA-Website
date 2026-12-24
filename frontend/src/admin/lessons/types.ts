// レッスン予約・生徒管理（管理画面）の型。データベースの表（supabase/migrations/20261129000012_lessons.sql）に対応
import type { LessonMailTemplate, LessonTemplateKind } from "./mailTemplates";
import type { WelcomeMail } from "./welcomeMail";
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
  /** ふりがな（予約のときの照合に使う） */
  nameKana?: string | null;
  email: string;
  phone: string;
  instrument: string;
  applicantNote: string | null;
  adminNote: string | null;
  locale: "ja" | "en";
  createdAt: string;
  approvedAt: string | null;
  /** 新規の生徒か、STRAURA の前から習っている生徒（既存）か（2026-12-19）。null はこの仕組みの前に登録した生徒 */
  studentType?: StudentType | null;
  /** 生徒ごとのレッスン場所（自宅／出張。管理人が入れる。確定のときの初期値。2026-12-19） */
  placeKind?: "home" | "other" | null;
  placeText?: string | null;
};
export type StudentType = "new" | "existing";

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

export type Booking = {
  id: string;
  requestId: string;
  studentId: string;
  startsAt: string;
  endsAt: string;
  status: "booked" | "held" | "cancelled";
  bookedAmount: number;
  /** 取り消し: キャンセル料あり（1 回分として扱う） */
  cancelCharged?: boolean;
  cancelReason?: "student" | "teacher" | null;
  /** 新規の生徒の初回のレッスン（1,000 円。2026-12-19） */
  firstLesson?: boolean;
  /** レッスン場所（確定のときに選ぶ。自宅／その他） */
  placeKind?: "home" | "other" | null;
  placeText?: string | null;
};

/** 確定のときのレッスン場所。自宅は管理画面の設定の文章、その他は管理人が打つ（打ったものは覚えて次から選べる） */
export type LessonPlaceChoice = { kind: "home" } | { kind: "other"; text: string };
export type SavedPlace = { id: string; label: string };

/** 領収書の発行者（屋号・運営者の氏名・住所。管理画面で登録し、リポジトリには置かない） */
export type ReceiptIssuer = { name: string; owner: string; address: string; contact?: string };
export type PaidMethod = "cash" | "transfer" | "card" | "other";
export type Receipt = {
  id: string;
  receiptNo: string;
  studentId: string;
  issuedOn: string;
  payerName: string;
  amount: number;
  description: string;
  paidOn: string | null;
  paidMethod: PaidMethod | null;
  bookingIds: string[];
  issuer: ReceiptIssuer;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
};
export type ReceiptInput = { payerName: string; amount: number; description: string; issuedOn: string; paidOn: string | null; paidMethod: PaidMethod | null; bookingIds: string[] };

export type CalendarSync = { id: string; kind: "tentative" | "confirmed" | "offer"; summary: string; startsAt: string; endsAt: string; desired: "present" | "absent"; syncStatus: "pending" | "synced" | "error"; lastError: string | null };

export type MailRecord = { id: string; kind: string; toEmail: string; subject: string; body: string; status: "queued" | "sent" | "failed" | "manual" | "skipped"; error: string | null; createdAt: string; sentAt: string | null };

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
  /** 確定した予約（一覧で「確定 12/10 14:00」と出す。確定後は希望日を出さない） */
  booking?: { startsAt: string; endsAt: string; status: Booking["status"] } | null;
  /** 生徒が確定メールのリンクから出した「日程の変更の依頼」なら、元の予約（2026-12-21）。確定すると元の予約は取り消される */
  replaces?: { bookingId: string; requestId: string; startsAt: string; endsAt: string; status: Booking["status"] } | null;
};

/** 管理人からの日程変更の提案（2026-12-24）。options は第1候補から順 */
export type OfferStatus = "open" | "accepted" | "declined" | "withdrawn" | "superseded" | "closed";
export type LessonOffer = { id: string; bookingId: string; status: OfferStatus; message: string; createdAt: string; options: { rank: number; startsAt: string; endsAt: string }[] };
/** 返事待ちの提案の候補の時間（ほかの生徒への提案と重なるときの知らせ用） */
export type OfferedTime = { requestId: string; studentName: string; startsAt: string; endsAt: string };

/** 削除の確認画面に出す「これからの確定レッスン」 */
export type DeleteImpact = { startsAt: string; endsAt: string }[];

export type Activity = { id: string; kind: string; note: string | null; createdAt: string; requestId: string | null };

export type RequestDetail = {
  request: LessonRequest;
  student: Student | null;
  contract: Contract | null;
  booking: Booking | null;
  mails: MailRecord[];
  calendar: CalendarSync[];
  history: Booking[]; // その生徒の過去の予約
  /** この予約へのいちばん新しい日程変更の提案（無ければ null） */
  offer: LessonOffer | null;
};

export type StudentDetail = { student: Student; contracts: Contract[]; requests: LessonRequest[]; bookings: Booking[]; activities: Activity[]; receipts: Receipt[]; /** 返事待ちの日程変更の提案 */ openOffers: LessonOffer[] };

export type MailPreview = { to: string; subject: string; body: string; mailReady: boolean };
export type CalendarSyncStatus = { configured: boolean; calendar?: string; synced: number; failed: number; counts?: Record<string, number>; lastError?: string | null };
/** sent: 実際に記録・送信した文面（確定の前の確認の仮の文を、変更・キャンセルのリンクに置き換えたもの。2026-12-21） */
export type RespondResult = { mail: { id: string; status: "sent" | "failed" | "manual"; error?: string } | null; booking?: { starts_at: string; ends_at: string; unchanged?: boolean }; sent?: { subject: string; body: string } };

/** move: 確定したレッスンの日時を変える（先生からのリスケ） */
/** offer: 日程変更の候補を生徒に提案する（生徒が選ぶと決まる。2026-12-24） */
export type MailAction = "confirm" | "reschedule" | "message" | "cancel" | "move" | "offer";
/** charge・reason は取り消しのとき（キャンセル料の有無と理由。その都度先生が選ぶ） */
export type ActionOpts = { day?: string; start?: string; message?: string; charge?: boolean; reason?: "student" | "teacher"; place?: LessonPlaceChoice; /** 提案の候補（並びが第1候補から） */ options?: { day: string; start: string }[]; /** 画面が見ていた予約の開始日時（変わっていたらサーバーが断る） */ base?: string };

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
  /** 返事待ちの提案の候補の時間（すべての生徒） */
  listOfferedTimes(): Promise<OfferedTime[]>;
  /** 返事待ちの提案を取り下げる（予約はそのまま。生徒へのメールは送らない） */
  withdrawOffer(requestId: string): Promise<void>;
  preview(requestId: string, kind: MailAction, opts: ActionOpts): Promise<MailPreview>;
  respond(action: MailAction, requestId: string, requestKey: string, opts: ActionOpts & { subject?: string; body?: string }): Promise<RespondResult>;
  resendMail(notificationId: string): Promise<RespondResult>;
  /** Apple カレンダー連携の状態（同期してから数える） */
  calendarStatus(): Promise<CalendarSyncStatus>;
  /** メールアプリで送ったと記録する（送信元が未設定の間） */
  markMailSent(notificationId: string): Promise<void>;
  markHeld(requestId: string): Promise<void>;
  getSignature(): Promise<string | null>;
  getReceipt(id: string): Promise<Receipt & { studentName: string; studentEmail: string }>;
  createReceipt(studentId: string, input: ReceiptInput, requestId: string): Promise<Receipt>;
  voidReceipt(id: string, reason: string): Promise<void>;
  getReceiptIssuer(): Promise<ReceiptIssuer | null>;
  setReceiptIssuer(v: ReceiptIssuer): Promise<ReceiptIssuer>;
  setSignature(text: string): Promise<string | null>;
  /** 生徒登録への返事の文例「登録のお礼と予約のご案内」（未登録なら null） */
  getWelcome(): Promise<WelcomeMail | null>;
  setWelcome(v: WelcomeMail): Promise<WelcomeMail>;
  /** 生徒へのメールの文例（確定・変更・取り消し・再調整）。保存した種類だけ。無い種類は標準（2026-12-21） */
  getMailTemplates(): Promise<Partial<Record<LessonTemplateKind, LessonMailTemplate>>>;
  /** 1 種類を保存する。件名と本文が空なら標準に戻す */
  setMailTemplate(kind: LessonTemplateKind, v: LessonMailTemplate): Promise<Partial<Record<LessonTemplateKind, LessonMailTemplate>>>;
  /** 生徒ごとのレッスン場所（自宅／出張。出張先は覚える） */
  setStudentPlace(id: string, place: LessonPlaceChoice): Promise<void>;
  /** 新規／既存を直す */
  setStudentType(id: string, type: StudentType): Promise<void>;
  /** 自宅のレッスン場所（場所の名前と住所の文章。確定のメールにそのまま入る）。未登録なら null */
  getLessonHome(): Promise<string | null>;
  setLessonHome(text: string): Promise<string>;
  /** その他で打ったことのある場所（新しく使った順） */
  listPlaces(): Promise<SavedPlace[]>;
  /** 覚えた場所を一覧から外す */
  hidePlace(id: string): Promise<void>;
  /** 予約申請の削除（ソフトデリート。これからの確定レッスンは取り消し・メールは送らない）。取り消した件数を返す */
  deleteRequest(id: string): Promise<{ cancelled: number }>;
  /** 生徒の削除（その生徒の予約申請も削除。領収書・実施済みの記録は残す） */
  deleteStudent(id: string): Promise<{ cancelled: number }>;
  /** 削除したときに取り消される、これからの確定レッスン */
  deleteImpact(kind: "request" | "student", id: string): Promise<DeleteImpact>;
  /** ふりがなの登録・修正 */
  setStudentKana(id: string, kana: string): Promise<void>;
}
