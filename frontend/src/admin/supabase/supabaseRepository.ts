// 管理画面のデータ窓口（Supabase 版）。public.submissions を管理画面の型（Inquiry・TeacherApplication）に変換する。
// 接続済み: 問い合わせ・案件（一覧・詳細・状態・既読/返信・メモ・運営側の項目・履歴）、講師申請（一覧・状態）、料金マスタ・金額の確定・決済の記録（読み取り）
// 未接続: 返信メールの送信・収益・アクセス解析・カレンダー・通知・PDF 保護・広告。
//   未接続の項目は空のデータを返す（架空のデータを本番の管理画面に混ぜない）。保存はエラーにする

import { summarizeSalesFunnel } from "@/lib/salesFunnel";
import type { AdminRepository, InquiryPatch } from "../repository";
import type { AnalyticsMetric, NextAction, CalendarEvent,
  ActivityKind,
  AdSettings,
  CaseActivity,
  CaseStatus,
  Inquiry,
  InquiryKind,
  InquiryMessage,
  InquiryStatusHistory,
  PaymentRecord,
  PdfAccessPolicy,
  PriceItem,
  ServerQuote,
  ReplyDraft,
  TeacherApplication,
  TeacherApplicationStatus,
  TeacherDirectoryInfo,
  TeacherDirectoryState,
  TeacherProfile,
  WebCampaignAdmin,
  WebQuestionsAdmin,
  WebSlot,
  ScoreCommentMode,
  ScoreCommentStatus,
  WorkVideoAdminRow,
  WorkVideoSourceFlag,
} from "../types";
import { getDictionary } from "@/data/dictionaries";
import { callFunction, rest, signedFileUrl, SupabaseError } from "./client";
import { createAdvisoryRepo } from "./advisoryRepo";
import { classifyPath } from "../aggregate";
import { createSupabaseLessonRepo } from "../lessons/supabaseLessonRepo";
import { createSupabaseRevenueRepo } from "../revenue/supabaseRevenueRepo";

type Row = {
  id: string;
  receipt_no: string;
  kind: "lesson" | "bowing" | "recording" | "performance_quote" | "teacher_application" | "contact" | "web_order";
  status: string;
  locale: "ja" | "en";
  archived_at?: string | null;
  trashed_at?: string | null;
  is_test?: boolean;
  contact_name: string;
  contact_email: string;
  payload: Record<string, unknown>;
  client_estimate: number | null;
  created_at: string;
  updated_at: string;
  admin_note: string | null;
  read_at: string | null;
  replied_at: string | null;
  admin_data: Record<string, unknown>;
  // 料金・決済（20261128000005_pricing_payments.sql）。この列がない古いデータベースでは undefined
  region?: "jp" | "intl" | null;
  region_detected?: string | null;
  currency?: "JPY" | "USD" | null;
  payment_method?: "card" | "bank_transfer" | null;
  server_quote?: Record<string, unknown> | null;
  confirmed_amount?: number | null;
  confirmed_currency?: "JPY" | "USD" | null;
  confirmed_at?: string | null;
};
type PriceRowDb = { id: string; service: string; item: string; mode: PriceItem["mode"]; jpy: number | null; usd_cents: number | null; effective_from: string; active: boolean; note: string | null; created_at: string };
type PaymentRowDb = {
  id: string; submission_id: string; purpose: PaymentRecord["purpose"]; method: PaymentRecord["method"]; currency: PaymentRecord["currency"]; amount: number; status: PaymentRecord["status"];
  received_amount: number | null; refunded_amount: number; notified_at: string | null; paid_at: string | null; checkout_url: string | null; expires_at: string | null; note: string | null; created_at: string; snapshot?: unknown;
};
const toPrice = (r: PriceRowDb): PriceItem => ({ id: r.id, service: r.service, item: r.item, mode: r.mode, jpy: r.jpy, usdCents: r.usd_cents, effectiveFrom: r.effective_from, active: r.active, note: r.note ?? undefined, createdAt: r.created_at });
const toPayment = (r: PaymentRowDb): PaymentRecord => ({
  id: r.id, inquiryId: r.submission_id, purpose: r.purpose, method: r.method, currency: r.currency, amount: r.amount, status: r.status,
  receivedAmount: r.received_amount ?? undefined, refundedAmount: r.refunded_amount, notifiedAt: r.notified_at ?? undefined, paidAt: r.paid_at ?? undefined,
  checkoutUrl: r.checkout_url ?? undefined, expiresAt: r.expires_at ?? undefined, note: r.note ?? undefined, createdAt: r.created_at,
  auto: isObj(r.snapshot) && r.snapshot.auto === true ? true : undefined,
});
type EventRow = { id: string; submission_id: string; from_status: string | null; to_status: string; note: string | null; changed_at: string; changed_by: string | null };

// 楽譜の「役に立った」とコメント（データベースの admin_score_feedback() の応答）
type ScoreReactionsJson = {
  mode: ScoreCommentMode;
  helpful: { work_id: string; total: number; recent: number }[];
  counts: Record<ScoreCommentStatus, number>;
  comments: { id: string; work_id: string; name: string | null; body: string; locale: string; status: ScoreCommentStatus; created_at: string }[];
};

// 作品ページの演奏動画（データベースの admin_work_videos() の応答）
type WorkVideoJson = {
  rows: {
    work_id: string; video_id: string | null; title: string | null; channel_title: string | null; score: number | null; source_flags: WorkVideoSourceFlag[] | null;
    backups: { video_id: string; title: string; channel_title: string; score: number }[] | null; checked_at: string | null;
    pinned_video_id: string | null; pinned_title: string | null; pinned_checked_at: string | null; blocked: boolean; blocked_video_ids: string[] | null;
    shown: { video_id: string; title: string | null; channel_title: string | null } | null;
  }[];
  today: { day: string; search_calls: number; search_limit: number | null; units: number; works_checked: number; quota_exceeded: boolean; last_error: string | null; updated_at: string } | null;
};
const toWorkVideo = (r: WorkVideoJson["rows"][number]): WorkVideoAdminRow => ({
  workId: r.work_id,
  videoId: r.video_id ?? undefined,
  title: r.title ?? undefined,
  channelTitle: r.channel_title ?? undefined,
  score: r.score ?? undefined,
  sourceFlags: r.source_flags ?? [],
  backups: (r.backups ?? []).map((b) => ({ videoId: b.video_id, title: b.title, channelTitle: b.channel_title, score: b.score })),
  checkedAt: r.checked_at ?? undefined,
  pinnedVideoId: r.pinned_video_id ?? undefined,
  pinnedTitle: r.pinned_title ?? undefined,
  pinnedCheckedAt: r.pinned_checked_at ?? undefined,
  blocked: r.blocked,
  blockedVideoIds: r.blocked_video_ids ?? [],
  shown: r.shown ? { videoId: r.shown.video_id, title: r.shown.title ?? undefined, channelTitle: r.shown.channel_title ?? undefined } : undefined,
});

const KIND: Record<Row["kind"], InquiryKind> = { lesson: "lesson", bowing: "bowing", recording: "recording", performance_quote: "performance", teacher_application: "teacher", contact: "general", web_order: "web" };

// ホームページ制作のキャンペーン（データベースの admin_web_campaign() の応答・web_campaign_slots の行）
type WebSlotJson = { id: string; submission_id: string; receipt_no?: string; name?: string; tier_id: string; tier_label?: string; price_jpy: number; status: WebSlot["status"]; held_until: string | null; extended: boolean; is_test: boolean; created_at: string };
const toWebSlot = (r: WebSlotJson): WebSlot => ({
  id: r.id, inquiryId: r.submission_id, receiptNo: r.receipt_no ?? "", name: r.name ?? "", tierId: r.tier_id, tierLabel: r.tier_label ?? r.tier_id, priceJpy: r.price_jpy,
  status: r.status, heldUntil: r.held_until ?? undefined, extended: r.extended, isTest: r.is_test, createdAt: r.created_at,
});
type WebCampaignJson = {
  status: WebCampaignAdmin["status"]; hold_days: number; revenue_jpy: number;
  tiers: { id: string; sort: number; label_ja: string; price_jpy: number; capacity: number | null; active: boolean; closed_at: string | null; confirmed: number; pending: number }[];
  slots: WebSlotJson[];
  events: { action: WebCampaignAdmin["events"][number]["action"]; data: Record<string, unknown>; note: string | null; created_at: string }[];
};
const CASE: readonly string[] = ["new", "scheduling", "quoted", "awaiting_payment", "paid", "booked", "in_progress", "delivered", "completed", "cancelled"];
const TEACHER: readonly string[] = ["submitted", "under_review", "changes_requested", "approved", "published", "unpublished", "rejected"];

type Obj = Record<string, unknown>;
const FILE_PATH = /^pending\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.pdf$/;
function attachmentsOf(payload: unknown): Inquiry["attachments"] {
  const b = isObj(payload) && isObj(payload.bowing) ? payload.bowing : null;
  const list = b && Array.isArray(b.files) ? b.files : [];
  return list.filter((f): f is Obj => isObj(f) && typeof f.path === "string" && FILE_PATH.test(f.path)).map((f) => ({ name: str(f.name) || "score.pdf", size: typeof f.size === "number" ? f.size : 0, path: f.path as string }));
}
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

// フォームの入力内容を「項目: 値」の一覧にする（入れ子は a.b の形）。連絡先は requester に別に出すので除く
function flatten(v: unknown, prefix = "", out: { label: string; value: string }[] = []) {
  if (isObj(v)) {
    for (const [k, x] of Object.entries(v)) {
      // 添付ファイルは「添付ファイル」欄に出す（保存先のパスを一覧に並べない）
      if (prefix === "bowing" && k === "files") continue;
      if (prefix === "" && ["contact", "customer", "private", "agreements", "consent", "locale", "kind", "service", "createdAt", "status", "estimateTotal", "currency", "billingRegion", "paymentMethod"].includes(k)) continue;
      flatten(x, prefix ? `${prefix}.${k}` : k, out);
    }
  } else if (Array.isArray(v)) {
    if (v.every((x) => !isObj(x) && !Array.isArray(x))) out.push({ label: prefix, value: v.map(str).join(", ") || "—" });
    else v.forEach((x, i) => flatten(x, `${prefix}[${i + 1}]`, out));
  } else {
    const s = str(v).trim();
    if (s !== "") out.push({ label: prefix, value: s });
  }
  return out;
}

// 一般のお問い合わせの件名: 種類の表示名＋本文の冒頭（管理画面は日本語）
function contactSubject(p: Obj): string {
  const topics = getDictionary("ja").contactForm.topic.options as Record<string, string>;
  const topic = topics[str(p.topic)] ?? str(p.topic);
  // ホームページ制作の相談は「制作相談 / テンプレート / 屋号」で見分ける
  if (str(p.topic) === "web" && isObj(p.webConsult)) {
    const w = p.webConsult;
    // デザインが未定（undecided）のときは件名に出さない。企業・事業者向けの見積もり（2026-12-10〜）はデザインを聞かず、常に undecided で届くため
    const tpl = { classic: "Classic", modern: "Modern", natural: "Natural", undecided: "" }[str(w.template)] ?? str(w.template);
    const plan = { template: "説明書", support: "対面サポート", custom: "オーダーメイド" }[str(w.plan)] ?? "";
    return ["制作相談", tpl, plan, str(w.business)].filter(Boolean).join(" / ");
  }
  const head = str(p.message).replace(/\s+/g, " ").trim();
  return [topic, head.length > 30 ? `${head.slice(0, 30)}…` : head].filter(Boolean).join(" / ");
}

// 一覧で見分けやすい件名（フォームの主な選択肢から作る）
function subjectOf(r: Row): string {
  const p = r.payload;
  const pick = (o: unknown, ...keys: string[]) => (isObj(o) ? keys.map((k) => str(o[k])).filter(Boolean).join(" / ") : "");
  const s =
    r.kind === "performance_quote"
      ? pick(p, "ensemble", "budget")
      : r.kind === "lesson"
        ? pick(p.lesson, "plan")
        : r.kind === "bowing"
          ? pick(p.bowing, "type", "pages")
          : r.kind === "recording"
            ? pick(p.recording, "delivery")
            : r.kind === "contact"
              ? contactSubject(p)
              : r.kind === "web_order"
                ? ["ホームページ制作", pick(p.webOrder, "business"), pick(p.campaign, "tier")].filter(Boolean).join(" / ")
                : pick(p.public, "displayName");
  return s ? `${r.receipt_no} · ${s}` : r.receipt_no;
}

// 以前の受付関数は payload を JSON の文字列値として保存していた（修正済み）。その行も読めるようにオブジェクトへ戻す
function withObjectPayload(r: Row): Row {
  const p = r.payload as unknown;
  if (typeof p !== "string") return r;
  try {
    const parsed = JSON.parse(p) as unknown;
    return isObj(parsed) ? { ...r, payload: parsed } : r;
  } catch {
    return r;
  }
}

function toInquiry(row: Row): Inquiry {
  const r = withObjectPayload(row);
  const fields = flatten(r.payload);
  const a = r.admin_data ?? {};
  return {
    id: r.id,
    receiptNo: r.receipt_no,
    kind: KIND[r.kind],
    receivedAt: r.created_at,
    updatedAt: r.updated_at,
    requester: { name: r.contact_name, email: r.contact_email },
    subject: subjectOf(r),
    body: fields.map((f) => `${f.label}: ${f.value}`).join("\n"),
    fields: r.client_estimate != null ? [...fields, { label: "estimate (参考)", value: `¥${r.client_estimate.toLocaleString("ja-JP")}` }] : fields,
    readState: r.read_at ? "read" : "unread",
    replyState: r.replied_at ? "replied" : "unreplied",
    caseStatus: (CASE.includes(r.status) ? r.status : "new") as CaseStatus,
    scheduledAt: str(a.scheduledAt) || undefined,
    dueDate: str(a.dueDate) || undefined,
    dueTime: /^\d{2}:\d{2}$/.test(str(a.dueTime)) ? str(a.dueTime) : undefined,
    quote: isObj(a.quote) ? (a.quote as Inquiry["quote"]) : undefined,
    payment: isObj(a.payment) ? (a.payment as Inquiry["payment"]) : undefined,
    internalMemo: r.admin_note ?? "",
    archivedAt: r.archived_at ?? undefined,
    trashedAt: r.trashed_at ?? undefined,
    isTest: r.is_test === true,
    billing: {
      region: r.region ?? undefined,
      regionDetected: r.region_detected ?? undefined,
      regionGuess: isObj(r.payload) && ((r.payload as Record<string, unknown>).billingRegion === "jp" || (r.payload as Record<string, unknown>).billingRegion === "intl") ? ((r.payload as Record<string, unknown>).billingRegion as "jp" | "intl") : undefined,
      currency: r.currency ?? undefined,
      paymentMethod: r.payment_method ?? undefined,
      serverQuote: r.server_quote ? (r.server_quote as unknown as ServerQuote) : undefined,
      confirmed: r.confirmed_amount != null && r.confirmed_currency ? { amount: r.confirmed_amount, currency: r.confirmed_currency, at: r.confirmed_at ?? "" } : undefined,
    },
    // 運指・運弓の楽譜 PDF（受付関数が実在を確かめた保存先のパス）
    attachments: attachmentsOf(r.payload),
    source: "form",
    // 送信時の原文（整理表示と返信文の組み立てに使う）
    raw: { kind: r.kind, locale: r.locale, payload: r.payload, estimate: r.client_estimate, receiptNo: r.receipt_no, receivedAt: r.created_at },
  };
}

type DraftRow = { purpose: string; locale: "ja" | "en"; selected: string[]; inputs: Record<string, string>; subject: string; body: string; updated_at: string };
type ActivityRow = { id: string; submission_id: string; kind: ActivityKind; occurred_at: string | null; recorded_at: string; note: string | null; amount: number | null; data: Record<string, unknown>; important: boolean };

// 講師ディレクトリの行（public.teacher_profiles。管理人だけが読める。決定 0014）
type TeacherDirRow = {
  id: string; submission_id: string | null; status: TeacherDirectoryInfo["status"]; phone: string | null;
  verification: TeacherDirectoryInfo["verification"]; verification_evidence: Record<string, unknown> | null; doc_status: TeacherDirectoryInfo["docStatus"] | null;
  pending_public: Record<string, unknown> | null; pending_since: string | null;
  content_review: TeacherDirectoryInfo["contentReview"]; content_reason: string | null;
  photo_public_path: string | null; photo_upload_path: string | null; photo_review: TeacherDirectoryInfo["photoReview"]; photo_reason: string | null;
  check_state: TeacherDirectoryInfo["checkState"]; last_check: Record<string, unknown> | null; published_at: string | null;
  // 今の公開プロフィール（講師本人の変更・管理人の反映が入った値）
  display_name: string; name_kana: string; instruments: string[]; prefecture_code: string; municipality_code: string | null; station: string | null; travel_minutes: number | null;
  formats: string[]; age_group: string; school: string; enrollment: "student" | "graduate"; department: string | null; intro: string; external_links: string[];
};

/** 公開プロフィールの JSON（camelCase。submit の payload.public・teacher_profiles.pending_public）を管理画面の型に */
function toTeacherProfile(pub: Obj): TeacherProfile {
  const edu = isObj(pub.education) ? pub.education : {};
  const minutes = typeof pub.travelMinutes === "number" ? pub.travelMinutes : undefined;
  return {
    displayName: str(pub.displayName),
    nameKana: str(pub.nameKana),
    nameRomaji: str(pub.nameRomaji),
    education: { school: str(edu.school), enrollment: edu.enrollment === "student" ? "student" : "graduate", department: str(edu.department) || undefined, gradYear: str(edu.gradYear) || undefined },
    instruments: Array.isArray(pub.instruments) ? pub.instruments.map(str) : [],
    prefectureCode: str(pub.prefectureCode),
    municipalityCode: str(pub.municipalityCode) || undefined,
    station: str(pub.station) || undefined,
    travel: { available: minutes != null, minutes },
    formats: (Array.isArray(pub.formats) ? pub.formats.map(str) : []) as TeacherProfile["formats"],
    ageGroup: str(pub.ageGroup) || undefined,
    videoUrls: [],
    externalLinks: Array.isArray(pub.externalLinks) ? pub.externalLinks.map(str) : [],
    intro: { ja: str(pub.intro), en: "" },
  };
}

/** 掲載のスイッチ・掲載待ちの人数・AI の月の利用額（admin_teacher_directory の戻り値） */
function toDirectoryState(o: Obj): TeacherDirectoryState {
  const usage = Array.isArray(o.aiUsage) ? o.aiUsage.filter(isObj) : [];
  return {
    listingOpen: o.listingOpen === true,
    threshold: typeof o.threshold === "number" ? o.threshold : 20,
    openedAt: typeof o.openedAt === "string" ? o.openedAt : undefined,
    waiting: typeof o.waiting === "number" ? o.waiting : 0,
    aiUsage: usage.map((u) => ({ month: str(u.month), calls: Number(u.calls) || 0, costMicroUsd: Number(u.costMicroUsd) || 0 })),
  };
}

function toDirectory(d: TeacherDirRow): TeacherDirectoryInfo {
  const ev = d.verification_evidence;
  return {
    id: d.id,
    status: d.status,
    verification: d.verification,
    docStatus: d.doc_status ?? "none",
    evidence: ev && typeof ev.url === "string" ? { url: ev.url, quote: str(ev.quote), model: str(ev.model) || undefined, checkedAt: str(ev.checked_at) || undefined } : undefined,
    contentReview: d.content_review,
    contentReason: d.content_reason ?? undefined,
    pending: d.pending_public ? toTeacherProfile(d.pending_public) : undefined,
    pendingSince: d.pending_since ?? undefined,
    photoPublicPath: d.photo_public_path ?? undefined,
    photoUploadPath: d.photo_upload_path ?? undefined,
    photoReview: d.photo_review,
    photoReason: d.photo_reason ?? undefined,
    checkState: d.check_state,
    lastCheck: d.last_check ?? undefined,
    publishedAt: d.published_at ?? undefined,
  };
}

function toTeacher(row: Row, dir?: TeacherDirRow): TeacherApplication {
  const r = withObjectPayload(row);
  const pub = isObj(r.payload.public) ? r.payload.public : {};
  // 講師のデータがあれば、今の公開プロフィールはそちら（講師本人の変更・管理人の反映が入る）。無ければ申請の内容
  const profile: TeacherProfile = toTeacherProfile(pub);
  return {
    id: r.id,
    submittedAt: r.created_at,
    updatedAt: r.updated_at,
    // 受付直後（new）は「申請済み」として扱う
    status: (TEACHER.includes(r.status) ? r.status : "submitted") as TeacherApplicationStatus,
    profile,
    private: { legalName: r.contact_name, email: r.contact_email, phone: dir?.phone ?? undefined, verification: dir && dir.verification !== "self_declared" ? "verified" : "not_requested", reviewerNote: r.admin_note ?? "" },
    directory: dir ? toDirectory(dir) : undefined,
    source: "form",
  };
}

/** 講師のデータの今の公開プロフィール（申請の内容ではなく、反映済みの値） */
function currentProfileOf(d: TeacherDirRow): Partial<TeacherProfile> {
  return toTeacherProfile({
    displayName: d.display_name, nameKana: d.name_kana, instruments: d.instruments, prefectureCode: d.prefecture_code, municipalityCode: d.municipality_code, station: d.station,
    travelMinutes: d.travel_minutes, formats: d.formats, ageGroup: d.age_group, intro: d.intro, externalLinks: d.external_links,
    education: { school: d.school, enrollment: d.enrollment, department: d.department },
  });
}

const notConnected = () => Promise.reject(new SupabaseError(501, "not_connected"));

// 事前の質問フォームに回答済みの申込（一覧の印）。表がまだ無いデータベースでも一覧は出す（読めなければ印を付けない）
async function answeredQuestions(ids?: string[]): Promise<Set<string> | null> {
  try {
    const filter = ids ? `&submission_id=in.(${ids.map(encodeURIComponent).join(",")})` : "";
    const rows = await rest<{ submission_id: string }[]>(`web_questionnaires?select=submission_id&answered_at=not.is.null${filter}&limit=1000`);
    return new Set(rows.map((r) => r.submission_id));
  } catch {
    return null;
  }
}
const withAnswered = (inq: Inquiry, answered: Set<string> | null): Inquiry => (inq.kind === "web" && answered ? { ...inq, questionsAnswered: answered.has(inq.id) } : inq);

type WebQuestionsJson = {
  issued: boolean; token_issued_at: string | null; answered: boolean; answers: Record<string, unknown> | null; answered_at: string | null; updated_at: string | null;
  version: number; slot_status: WebSlot["status"] | null; held_until: string | null; editable: boolean; unanswered_warning: boolean; reminder_due: boolean;
};

async function update(id: string, patch: Obj, note?: string): Promise<Row> {
  return rest<Row>("rpc/admin_update_submission", { method: "POST", body: { p_id: id, p_patch: patch, p_note: note ?? null } });
}

export function createSupabaseRepository(): AdminRepository {
  const select = "select=*";
  return {
    kind: "server",
    lessons: createSupabaseLessonRepo(),
    revenue: createSupabaseRevenueRepo(),
    // Web・AI 顧問と広告枠（docs/payments/ADVISORY_DESIGN.md）
    ...createAdvisoryRepo(),

    async listInquiries(box) {
      // 箱ごとの条件（迷惑な送信だった案件はゴミ箱に入っている）
      const where = box === "trash" ? "trashed_at=not.is.null" : box === "archive" ? "trashed_at=is.null&archived_at=not.is.null" : box === "active" ? "trashed_at=is.null&archived_at=is.null" : "trashed_at=is.null";
      const rows = await rest<Row[]>(`submissions?${select}&kind=neq.teacher_application&${where}&order=created_at.desc&limit=500`);
      const answered = rows.some((r) => r.kind === "web_order") ? await answeredQuestions() : null;
      return rows.map((r) => withAnswered(toInquiry(r), answered));
    },
    async getInquiry(id) {
      const rows = await rest<Row[]>(`submissions?${select}&id=eq.${encodeURIComponent(id)}&limit=1`);
      if (!rows[0]) return null;
      return withAnswered(toInquiry(rows[0]), rows[0].kind === "web_order" ? await answeredQuestions([rows[0].id]) : null);
    },
    async updateInquiry(id, patch: InquiryPatch, note) {
      const p: Obj = {};
      if (patch.caseStatus) p.status = patch.caseStatus;
      if (patch.readState) p.read = patch.readState === "read";
      if (patch.replyState) p.replied = patch.replyState === "replied";
      if (patch.internalMemo !== undefined) p.admin_note = patch.internalMemo;
      const adminData: Obj = {};
      for (const k of ["scheduledAt", "dueDate", "dueTime", "quote", "payment"] as const) if (k in patch) adminData[k] = patch[k] ?? null;
      if (Object.keys(adminData).length) p.admin_data = adminData;
      return toInquiry(await update(id, p, note));
    },
    listMessages: async () => [] as InquiryMessage[],
    saveDraft: notConnected,
    // 返信メールの送信は未接続。送ったことにはしない
    async sendReply(inquiryId, draft) {
      return { id: `not-connected-${Date.now()}`, inquiryId, direction: "outbound", status: "not_connected", createdAt: new Date().toISOString(), ...draft };
    },
    async listStatusHistory(inquiryId) {
      const rows = await rest<EventRow[]>(`submission_events?select=*&submission_id=eq.${encodeURIComponent(inquiryId)}&order=changed_at.asc`);
      return rows.map(
        (e): InquiryStatusHistory => ({ id: e.id, inquiryId: e.submission_id, from: (e.from_status as CaseStatus | null) ?? null, to: e.to_status as CaseStatus, note: e.note ?? undefined, changedAt: e.changed_at, changedBy: e.changed_by ?? "" }),
      );
    },
    async getReplyDraft(id) {
      const rows = await rest<DraftRow[]>(`reply_drafts?select=*&submission_id=eq.${encodeURIComponent(id)}&limit=1`);
      const d = rows[0];
      return d ? ({ purpose: d.purpose, locale: d.locale, selected: d.selected, inputs: d.inputs ?? {}, subject: d.subject, body: d.body, updatedAt: d.updated_at } satisfies ReplyDraft) : null;
    },
    async saveReplyDraft(id, d) {
      const body = { p_submission: id, p_purpose: d.purpose, p_locale: d.locale, p_selected: d.selected, p_inputs: d.inputs, p_subject: d.subject, p_body: d.body };
      // keepalive は 64KB まで（それより長い下書きは通常の送信）
      await rest("rpc/admin_save_reply_draft", { method: "POST", body, keepalive: JSON.stringify(body).length < 60000 });
    },
    async replyMailReady() {
      try {
        return (await callFunction<{ ready: boolean }>("reply-admin", { action: "status" })).ready === true;
      } catch {
        // 関数がまだ無い・読めないときは、メールアプリで開く形のまま
        return false;
      }
    },
    sendReplyMail: (inquiryId, mail) => callFunction("reply-admin", { action: "send", submissionId: inquiryId, ...mail }),
    async addActivity(id, a) {
      await rest("rpc/admin_add_activity", {
        method: "POST",
        body: { p_submission: id, p_kind: a.kind, p_request_id: a.requestId, p_note: a.note ?? null, p_amount: a.amount ?? null, p_occurred_at: a.occurredAt ?? null, p_data: a.data ?? {} },
      });
    },
    async listActivities(id) {
      const rows = await rest<ActivityRow[]>(`case_activities?select=*&submission_id=eq.${encodeURIComponent(id)}&order=recorded_at.asc`);
      return rows.map(
        (x): CaseActivity => ({ id: x.id, inquiryId: x.submission_id, kind: x.kind, occurredAt: x.occurred_at ?? undefined, recordedAt: x.recorded_at, note: x.note ?? undefined, amount: x.amount ?? undefined, data: x.data ?? {}, important: x.important }),
      );
    },
    async archiveInquiry(id, on) {
      await rest("rpc/admin_archive_submission", { method: "POST", body: { p_id: id, p_on: on } });
    },
    async trashInquiry(id, on) {
      await rest("rpc/admin_trash_submission", { method: "POST", body: { p_id: id, p_on: on } });
    },
    async deleteInquiry(id) {
      await rest<string>("rpc/admin_delete_submission", { method: "POST", body: { p_id: id } });
    },
    listTemplates: async () => [],

    // ── 料金・決済 ──
    async listPrices() {
      const rows = await rest<PriceRowDb[]>("price_items?select=*&order=service.asc,item.asc,effective_from.desc");
      return rows.map(toPrice);
    },
    async addPrice(p) {
      const row = await rest<PriceRowDb>("rpc/admin_add_price", {
        method: "POST",
        body: { p_service: p.service, p_item: p.item, p_mode: p.mode, p_jpy: p.jpy, p_usd_cents: p.usdCents, p_effective_from: p.effectiveFrom, p_active: p.active, p_note: p.note ?? null },
      });
      return toPrice(row);
    },
    async confirmPrice(id, amount, currency, note) {
      return toInquiry(await rest<Row>("rpc/admin_confirm_price", { method: "POST", body: { p_id: id, p_amount: amount, p_currency: currency, p_note: note ?? null } }));
    },
    attachmentUrl: (path) => signedFileUrl("submission-files", path),
    createCheckout: (id) => callFunction<{ paymentId: string; url: string; expiresAt: string }>("admin-checkout", { action: "create", submissionId: id }),
    async cancelCheckout(paymentId) {
      await callFunction("admin-checkout", { action: "cancel", paymentId });
    },
    createAdditionalCheckout: (id, amount, note) =>
      callFunction<{ paymentId: string; url: string; expiresAt: string }>("admin-checkout", { action: "additional", submissionId: id, amount, note: note ?? "" }),
    refundCard: (paymentId, requestId, amount) => callFunction<{ amount: number }>("admin-checkout", { action: "refund", paymentId, requestId, amount: amount ?? null }),
    checkPayments: () => callFunction("admin-checkout", { action: "health" }),
    testDataCounts: () => rest("rpc/admin_test_data_counts", { method: "POST", body: {} }),
    deleteTestData: () => rest("rpc/admin_delete_test_data", { method: "POST", body: {} }),
    async getBankInfo() {
      return (await rest<string | null>("rpc/admin_get_bank_info", { method: "POST", body: {} })) ?? null;
    },
    async getBankAccount() {
      const v = await rest<Record<string, string> | null>("rpc/admin_get_bank_account", { method: "POST", body: {} });
      return v ? { bankName: v.bank_name, branchName: v.branch_name, accountType: v.account_type as "普通" | "当座", accountNumber: v.account_number, accountHolder: v.account_holder } : null;
    },
    async setBankAccount(a) {
      const body = a ? { bank_name: a.bankName, branch_name: a.branchName, account_type: a.accountType, account_number: a.accountNumber, account_holder: a.accountHolder } : null;
      const v = await rest<Record<string, string> | null>("rpc/admin_set_bank_account", { method: "POST", body: { p_account: body } });
      return v ? { bankName: v.bank_name, branchName: v.branch_name, accountType: v.account_type as "普通" | "当座", accountNumber: v.account_number, accountHolder: v.account_holder } : null;
    },
    async listPayments(id) {
      const rows = await rest<PaymentRowDb[]>(`payments?select=*&submission_id=eq.${encodeURIComponent(id)}&order=created_at.asc`);
      return rows.map(toPayment);
    },
    async recordBankNotice(id, requestId, note) {
      return toPayment(await rest<PaymentRowDb>("rpc/admin_record_bank_notice", { method: "POST", body: { p_id: id, p_request_id: requestId, p_note: note ?? null } }));
    },
    async recordBankReceipt(paymentId, amount, receivedOn, requestId, note) {
      return toPayment(await rest<PaymentRowDb>("rpc/admin_record_bank_receipt", { method: "POST", body: { p_payment: paymentId, p_amount: amount, p_received_on: receivedOn, p_request_id: requestId, p_note: note ?? null } }));
    },
    async recordBankRefund(paymentId, amount, requestId, note) {
      return toPayment(await rest<PaymentRowDb>("rpc/admin_record_bank_refund", { method: "POST", body: { p_payment: paymentId, p_amount: amount, p_request_id: requestId, p_note: note ?? null } }));
    },
    async cancelPayment(paymentId, note) {
      return toPayment(await rest<PaymentRowDb>("rpc/admin_cancel_payment", { method: "POST", body: { p_payment: paymentId, p_note: note ?? null } }));
    },

    // ── 作品ページの演奏動画 ──
    async listWorkVideos() {
      const r = await rest<WorkVideoJson>("rpc/admin_work_videos", { method: "POST", body: {} });
      const t = r.today;
      return {
        rows: r.rows.map(toWorkVideo),
        today: t ? { day: t.day, searchCalls: t.search_calls, searchLimit: t.search_limit ?? undefined, units: t.units, worksChecked: t.works_checked, quotaExceeded: t.quota_exceeded, lastError: t.last_error ?? undefined, updatedAt: t.updated_at } : null,
      };
    },
    async setWorkVideo(workId, action, videoId) {
      await rest("rpc/admin_work_video_set", { method: "POST", body: { p_work: workId, p_action: action, p_video: videoId ?? null } });
    },

    // ── 楽譜の「役に立った」とコメント ──
    async listScoreReactions() {
      const r = await rest<ScoreReactionsJson>("rpc/admin_score_feedback", { method: "POST", body: {} });
      return {
        mode: r.mode,
        helpful: r.helpful.map((h) => ({ workId: h.work_id, total: h.total, recent: h.recent })),
        counts: r.counts,
        comments: r.comments.map((c) => ({ id: c.id, workId: c.work_id, name: c.name ?? undefined, body: c.body, locale: c.locale, status: c.status, createdAt: c.created_at })),
      };
    },
    async setScoreComment(id, action) {
      await rest("rpc/admin_score_comment_set", { method: "POST", body: { p_id: id, p_action: action } });
    },
    async setScoreCommentMode(mode) {
      await rest("rpc/admin_score_comment_mode", { method: "POST", body: { p_mode: mode } });
    },

    // ── ホームページ制作のキャンペーン ──
    async getWebCampaign() {
      const r = await rest<WebCampaignJson>("rpc/admin_web_campaign", { method: "POST", body: {} });
      return {
        status: r.status,
        holdDays: r.hold_days,
        revenueJpy: r.revenue_jpy,
        tiers: r.tiers.map((t) => ({ id: t.id, sort: t.sort, label: t.label_ja, priceJpy: t.price_jpy, capacity: t.capacity, active: t.active, closedAt: t.closed_at ?? undefined, confirmed: t.confirmed, pending: t.pending })),
        slots: r.slots.map(toWebSlot),
        events: r.events.map((e) => ({ action: e.action, data: e.data ?? {}, note: e.note ?? undefined, createdAt: e.created_at })),
      };
    },
    async setWebCampaignStatus(status, note) {
      await rest("rpc/admin_web_campaign_set_status", { method: "POST", body: { p_status: status, p_note: note ?? null } });
    },
    async setWebTierCapacity(tierId, capacity, note) {
      await rest("rpc/admin_web_tier_set_capacity", { method: "POST", body: { p_tier: tierId, p_capacity: capacity, p_note: note ?? null } });
    },
    async setWebRegularPrice(priceJpy, note) {
      await rest("rpc/admin_web_regular_price", { method: "POST", body: { p_price: priceJpy, p_note: note ?? null } });
    },
    async getWebSlot(inquiryId) {
      const rows = await rest<(WebSlotJson & { web_campaign_tiers: { label_ja: string } | null })[]>(
        `web_campaign_slots?select=*,web_campaign_tiers(label_ja)&submission_id=eq.${encodeURIComponent(inquiryId)}&limit=1`,
      );
      const r = rows[0];
      return r ? toWebSlot({ ...r, tier_label: r.web_campaign_tiers?.label_ja }) : null;
    },
    async extendWebSlot(slotId, note) {
      await rest("rpc/admin_web_slot_extend", { method: "POST", body: { p_slot: slotId, p_note: note ?? null } });
    },
    async setWebSlotStatus(slotId, status, note) {
      await rest("rpc/admin_web_slot_set_status", { method: "POST", body: { p_slot: slotId, p_status: status, p_note: note ?? null } });
    },
    async confirmWebScope(slotId, note) {
      await rest("rpc/admin_web_slot_confirm_scope", { method: "POST", body: { p_slot: slotId, p_note: note ?? null } });
    },
    async acceptWebBank(slotId, note) {
      await rest("rpc/admin_web_slot_accept_bank", { method: "POST", body: { p_slot: slotId, p_note: note ?? null } });
    },
    async getWebQuestions(inquiryId): Promise<WebQuestionsAdmin> {
      const r = await rest<WebQuestionsJson>("rpc/admin_web_questions", { method: "POST", body: { p_submission: inquiryId } });
      return {
        issued: r.issued, tokenIssuedAt: r.token_issued_at ?? undefined, answered: r.answered, answers: r.answers ?? null,
        answeredAt: r.answered_at ?? undefined, updatedAt: r.updated_at ?? undefined, version: r.version ?? 0,
        slotStatus: r.slot_status ?? undefined, heldUntil: r.held_until ?? undefined, editable: r.editable === true,
        unansweredWarning: r.unanswered_warning === true, reminderDue: r.reminder_due === true,
      };
    },
    async reissueWebQuestions(inquiryId, keyHash) {
      // 合言葉そのものは送らない（ハッシュだけ）
      await rest("rpc/admin_web_questions_reissue", { method: "POST", body: { p_submission: inquiryId, p_hash: keyHash } });
    },

    async listTeacherApplications() {
      // ゴミ箱に入れた（削除した）申請は出さない
      const rows = await rest<Row[]>(`submissions?${select}&kind=eq.teacher_application&status=neq.spam&trashed_at=is.null&order=created_at.desc&limit=500`);
      // 講師ディレクトリのデータ（決定 0014）。表がまだ無いデータベース（マイグレーションの反映前）では空として扱う
      let dirs: TeacherDirRow[] = [];
      try {
        dirs = await rest<TeacherDirRow[]>("teacher_profiles?select=id,submission_id,status,phone,verification,verification_evidence,doc_status,pending_public,pending_since,content_review,content_reason,photo_public_path,photo_upload_path,photo_review,photo_reason,check_state,last_check,published_at,display_name,name_kana,instruments,prefecture_code,municipality_code,station,travel_minutes,formats,age_group,school,enrollment,department,intro,external_links&limit=1000");
      } catch (e) {
        if (!(e instanceof SupabaseError && e.status === 404)) throw e;
      }
      const bySub = new Map(dirs.filter((d) => d.submission_id).map((d) => [d.submission_id as string, d]));
      return rows.map((r) => {
        const d = bySub.get(r.id);
        const app = toTeacher(r, d);
        return d ? { ...app, profile: { ...app.profile, ...currentProfileOf(d) } } : app;
      });
    },
    async applyTeacherPending(teacherId) {
      await rest("rpc/admin_teacher_apply_pending", { method: "POST", body: { p_id: teacherId } });
    },
    async discardTeacherPending(teacherId) {
      await rest("rpc/admin_teacher_discard_pending", { method: "POST", body: { p_id: teacherId } });
    },
    async setTeacherPhoto(teacherId, decision) {
      await rest("rpc/admin_teacher_photo", { method: "POST", body: { p_id: teacherId, p_decision: decision } });
      // 承認したら、公開バケットへの複製をすぐに行う（失敗しても毎時の定期処理が続きを行う）
      if (decision === "approved") await callFunction("teacher-check", { id: teacherId }).catch(() => undefined);
    },
    async setTeacherVerification(teacherId, value) {
      await rest("rpc/admin_teacher_verification", { method: "POST", body: { p_id: teacherId, p_value: value } });
    },
    async recheckTeacher(teacherId) {
      await rest("rpc/admin_teacher_recheck", { method: "POST", body: { p_id: teacherId } });
      await callFunction("teacher-check", { id: teacherId }).catch(() => undefined);
    },
    async setTeacherDocs(teacherId, value) {
      await rest("rpc/admin_teacher_docs", { method: "POST", body: { p_id: teacherId, p_value: value } });
    },
    async getTeacherDirectory() {
      return toDirectoryState(await rest<Obj>("rpc/admin_teacher_directory", { method: "POST", body: {} }));
    },
    async setTeacherListing(open) {
      return toDirectoryState(await rest<Obj>("rpc/admin_teacher_set_listing", { method: "POST", body: { p_open: open } }));
    },
    teacherPhotoPreviewUrl: (path) => signedFileUrl("teacher-photo-uploads", path, 300),
    async deleteTeacher(id) {
      await rest("rpc/admin_trash_submission", { method: "POST", body: { p_id: id, p_on: true } });
    },
    async setTeacherStatus(id, status, note) {
      const p: Obj = { status };
      if (note) p.admin_note = note;
      return toTeacher(await update(id, p, note));
    },

    // ── 未接続の機能（空のデータ） ──
    // アクセス解析: GA4 Data API（supabase/functions/analytics。GA4 の鍵が未登録なら 503 not_configured → 空・未接続）
    async listAnalytics(fromISO, toISO) {
      try {
        const r = await callFunction<{ rows: { date: string; path: string; pageviews: number; visitors: number }[] }>("analytics", { action: "pages", from: fromISO, to: toISO });
        return r.rows.map((x) => ({ ...x, ...classifyPath(x.path), source: "analytics_api" as const }));
      } catch (e) {
        if (e instanceof SupabaseError && e.status === 503) return [];
        throw e;
      }
    },
    async trafficBreakdown(kind, fromISO, toISO) {
      try {
        // 画面で選んだ期間に合わせる（関数は from・to を受け取れる。無ければ直近 30 日）
        return (await callFunction<{ rows: { label: string; value: number }[] }>("analytics", { action: "breakdown", kind, from: fromISO, to: toISO })).rows;
      } catch (e) {
        if (e instanceof SupabaseError && e.status === 503) return [];
        throw e;
      }
    },
    async trafficTotals(fromISO, toISO) {
      try {
        return await callFunction<{ pageviews: number; visitors: number; daily: { date: string; pageviews: number; visitors: number }[] }>("analytics", { action: "totals", from: fromISO, to: toISO });
      } catch (e) {
        // 未接続（503）・関数がまだ古い（400 invalid）・GA4 のエラーなど、どの失敗でも null にする。
        // 画面の側で、エラーか「—」にして伝える（0 とは見せない）
        void e;
        return null;
      }
    },
    async analyticsConnected() {
      try {
        return (await callFunction<{ connected: boolean }>("analytics", { action: "status" })).connected;
      } catch (e) {
        // 「未接続」は鍵が無いとき（503）だけ。通信切れ・ログイン切れなどは、未接続と言わずにエラーのまま返す
        if (e instanceof SupabaseError && e.status === 503) return false;
        throw e;
      }
    },
    async salesFunnel(fromISO, toISO) {
      try {
        const r = await callFunction<{ rows: { event: string; users: number; count: number }[] }>("analytics", { action: "funnel", from: fromISO, to: toISO });
        return summarizeSalesFunnel(r.rows);
      } catch {
        // 未接続（503）・関数がまだ古い（400 invalid）・GA4 のエラーは null。画面全体は止めない
        return null;
      }
    },
    async listNextActions(locale) {
      type R = { code: string; urgent: boolean; title_ja: string; steps_ja: string[]; title_en: string; action_en: string; name: string | null; ref: string | null; path: string; since: string; is_test: boolean };
      const rows = (await rest<R[]>("rpc/admin_next_actions", { method: "POST", body: {} })) ?? [];
      // 承認待ちの生徒（生徒登録と一緒に希望日を送った人）の予約申請は、まずその生徒のページへ（2026-12-21 運営者の指示。案件の一覧と同じ）
      const reqIds = rows.filter((r) => r.code === "lesson_request_new").map((r) => /[?&]id=([0-9a-f-]{36})/.exec(r.path)?.[1]).filter((x): x is string => !!x);
      const toStudent = new Map<string, string>();
      if (reqIds.length) {
        const found = await rest<{ id: string; student_id: string | null; students: { status: string } | null }[]>(`lesson_requests?select=id,student_id,students(status)&id=in.(${reqIds.join(",")})`).catch(() => []);
        for (const q of found) if (q.student_id && q.students?.status === "pending") toStudent.set(q.id, `/admin/students/detail/?id=${q.student_id}`);
      }
      const pathOf = (r: R) => {
        const id = r.code === "lesson_request_new" ? /[?&]id=([0-9a-f-]{36})/.exec(r.path)?.[1] : undefined;
        return (id && toStudent.get(id)) || r.path;
      };
      return rows.map((r) => ({ code: r.code, urgent: r.urgent, title: locale === "en" ? r.title_en : r.title_ja, steps: locale === "en" ? [r.action_en] : r.steps_ja, name: r.name, ref: r.ref, path: pathOf(r), since: r.since, isTest: r.is_test }));
    },
    async dispatchNotifications() {
      await callFunction("lesson-admin", { action: "dispatch_notifications" }).catch(() => undefined);
    },
    // カレンダー: レッスンの【希望】【確定】（calendar_events の「あるべき予定」）と、案件の予定日時・締切
    async listCalendarEvents() {
      type CalRow = { id: string; kind: "tentative" | "confirmed" | "offer"; summary: string; starts_at: string; ends_at: string; request_id: string | null; lesson_bookings: { request_id: string; status: string } | null };
      const [cal, inquiries] = await Promise.all([
        rest<CalRow[]>("calendar_events?select=id,kind,summary,starts_at,ends_at,request_id,lesson_bookings(request_id,status)&desired=eq.present&order=starts_at.asc&limit=1000"),
        this.listInquiries(),
      ]);
      const out: CalendarEvent[] = [];
      for (const c of cal) {
        const requestId = c.request_id ?? c.lesson_bookings?.request_id ?? null;
        const day = new Date(new Date(c.starts_at).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
        out.push({
          id: `cal-${c.id}`,
          kind: c.kind === "confirmed" ? "lesson" : c.kind === "offer" ? "lesson_offer" : "lesson_wish",
          title: c.summary,
          start: c.starts_at,
          end: c.ends_at,
          allDay: false,
          // 【希望】はその日を選んだ状態で申請を開く
          href: requestId ? `/admin/lessons/detail/?id=${encodeURIComponent(requestId)}${c.kind === "tentative" ? `&day=${day}` : ""}` : undefined,
          requestId: requestId ?? undefined,
          day: c.kind === "tentative" ? day : undefined,
          isTest: c.summary.includes("【テスト】"),
          done: c.lesson_bookings?.status === "held",
        });
      }
      const closed = (i: Inquiry) => i.caseStatus === "completed" || i.caseStatus === "cancelled";
      for (const i of inquiries) {
        const kind: CalendarEvent["kind"] = i.kind === "lesson" ? "lesson" : i.kind === "performance" ? "performance" : i.kind === "recording" ? "recording" : "other";
        if (i.scheduledAt) out.push({ id: `sch-${i.id}`, kind, title: `${i.requester.name}｜${i.subject}`, start: i.scheduledAt, allDay: !i.scheduledAt.includes("T"), inquiryId: i.id, isTest: i.isTest, done: closed(i) });
        if (i.dueDate) out.push({ id: `due-${i.id}`, kind: "delivery_due", title: `${i.requester.name}｜${i.subject}`, start: i.dueDate, allDay: true, inquiryId: i.id, isTest: i.isTest, done: closed(i) || i.caseStatus === "delivered" });
        // 支払期限も予定に出す（ホームの「期限切れ」はこの予定で数えるのに、作っていなかった。2026-12-21）
        const pay = i.payment;
        if (pay?.dueDate && pay.status !== "none" && pay.status !== "unbilled")
          out.push({ id: `pay-${i.id}`, kind: "payment_due", title: `${i.requester.name}｜${i.subject}`, start: pay.dueDate, allDay: true, inquiryId: i.id, isTest: i.isTest, done: closed(i) || pay.status === "paid" || pay.status === "refunded" || i.caseStatus === "paid" || i.caseStatus === "in_progress" || i.caseStatus === "delivered" });
      }
      return out;
    },
    listNotifications: async () => [],
    getNotificationSettings: async () => ({ email: "", settings: [] }),
    saveNotificationSettings: notConnected,
    getPdfPolicy: async (): Promise<PdfAccessPolicy> => ({
      mode: "open",
      perClientPerMinute: 0,
      perClientPerDay: 0,
      burstThreshold: 0,
      blockKnownAiCrawlers: false,
      signedUrlTtlSeconds: 0,
      notifyOnSuspicious: false,
      updatedAt: "",
    }),
    savePdfPolicy: notConnected,
    listPdfEvents: async () => [],
    listSuspiciousClients: async () => [],
    setClientState: notConnected,
    listPdfGrants: async () => [],
    saveGrant: notConnected,
    revokeGrant: notConnected,
    listAuditLog: async () => [],
    getAdReport: async () => ({ launchDate: null, daily: [], byUnit: [], byPage: [] }),
    siteDaily: async () => [],
    getAdSettings: async (): Promise<AdSettings> => ({
      adsenseEnabled: false,
      publisherId: "",
      pages: { work: false, composer: false, category: false },
      units: [],
      amazonEnabled: false,
      googleManaged: { autoAds: false, vignette: false, anchor: false, cmpConfigured: false, adsTxt: "missing" },
      updatedAt: "",
    }),
    saveAdSettings: notConnected,
  };
}

