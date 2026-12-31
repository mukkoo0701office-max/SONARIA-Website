// 管理画面のデータモデル（将来のデータベース・API と同じ形を想定）。
// 設計: docs/admin/ADMIN_SYSTEM_DESIGN.md。PR #7 の Supabase スキーマ（applications など）とも対応づけられるようにしている。
// 金額は最小単位の整数（円なら 1 円単位）で持つ。日時は ISO 8601 文字列（UTC またはオフセット付き）

// 送信時の原文（Supabase の申し込みだけ。デモの一部にもある）
import type { RawSubmission } from "./replies/describe";
export type { RawSubmission };

export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string; // YYYY-MM-DDTHH:mm:ss+09:00 など
export type Currency = "JPY" | "USD";
export type Locale = "ja" | "en";
/** 公開サイトの言語（アクセス解析のページの言語。管理画面の表示言語 Locale とは別） */
export type SiteLocale = "ja" | "en" | "de" | "fr" | "es" | "it";

/** データの由来。demo は表示確認用の架空データ（本番の実績として扱わない） */
export type DataSource = "demo" | "manual" | "csv_import" | "stripe" | "adsense" | "amazon_report" | "analytics_api" | "form";

// ── 管理者 ──────────────────────────────────────────────
export type AdminUser = {
  id: string;
  displayName: string;
  email: string;
  role: "owner" | "staff";
  // 認証方式。現在は password のみを想定。将来 passkey（Face ID など）・totp を追加する
  authMethods: ("password" | "passkey" | "totp")[];
  lastLoginAt?: ISODateTime;
};

// ── 問い合わせ・案件 ─────────────────────────────────────
export type InquiryKind = "lesson" | "recording" | "performance" | "teacher" | "bowing" | "general" | "web";

// ── ホームページ制作のキャンペーン（docs/web-business/02。データベースの web_campaign_*） ──
export type WebSlotStatus = "held" | "confirmed" | "expired" | "withdrawn" | "cancelled" | "consumed";
export type WebCampaignTier = { id: string; sort: number; label: string; priceJpy: number; capacity: number | null; active: boolean; closedAt?: string; confirmed: number; pending: number };
export type WebSlot = {
  id: string;
  inquiryId: string;
  receiptNo: string;
  name: string;
  tierId: string;
  tierLabel: string;
  priceJpy: number;
  status: WebSlotStatus;
  heldUntil?: string;
  extended: boolean;
  isTest: boolean;
  createdAt: string;
};
/** 事前の質問フォーム（docs/web-business/12-questionnaire.md。データベースの admin_web_questions()）。合言葉そのものは持たない */
export type WebQuestionsAdmin = {
  /** リンクを発行済みか（この機能より前の申込は false） */
  issued: boolean;
  tokenIssuedAt?: string;
  answered: boolean;
  /** 検査済みの回答（未回答なら null） */
  answers: Record<string, unknown> | null;
  answeredAt?: string;
  updatedAt?: string;
  version: number;
  slotStatus?: WebSlotStatus;
  heldUntil?: string;
  /** お客さまがいま直せるか（枠が期限内の仮受付） */
  editable: boolean;
  /** 未回答（ヒアリングの日程を決める前の警告に使う。止めない。0018 #3） */
  unansweredWarning: boolean;
  /** リンクを出してから 3 日たって未回答 */
  reminderDue: boolean;
};
export type WebCampaignAdmin = {
  status: "open" | "paused" | "closed";
  holdDays: number;
  tiers: WebCampaignTier[];
  revenueJpy: number;
  slots: WebSlot[];
  events: { action: "status" | "capacity" | "price"; data: Record<string, unknown>; note?: string; createdAt: string }[];
};

/** 既読・返信の状態（案件の進行とは別に持つ） */
export type ReadState = "unread" | "read";
export type ReplyState = "unreplied" | "replied";

/** 案件の進行状況 */
export type CaseStatus = "new" | "scheduling" | "quoted" | "awaiting_payment" | "paid" | "booked" | "in_progress" | "delivered" | "completed" | "cancelled";

export type PaymentStatus = "none" | "unbilled" | "billed" | "paid" | "overdue" | "refunded";


/** 返信の下書き（案件ごとに 1 件。自動保存） */
export type ReplyDraft = { purpose: string; locale: "ja" | "en"; selected: string[]; inputs: Record<string, string>; subject: string; body: string; updatedAt: string };

/** 対応記録（タイムライン）。occurredAt が空なら実際の日時は不明（recordedAt は記録した日時） */
export type ActivityKind = "reply_sent" | "email" | "line" | "phone" | "other" | "quote_sent" | "quote_changed" | "booked" | "invoiced" | "paid" | "refunded" | "completed" | "cancelled";
export type CaseActivity = { id: string; inquiryId: string; kind: ActivityKind; occurredAt?: string; recordedAt: string; note?: string; amount?: number; data: Record<string, unknown>; important: boolean };

// ── 料金・決済（docs/payments/PAYMENTS_DESIGN.md）────────────────
// 金額は最小単位の整数（JPY は円、USD はセント）
export type BillingRegion = "jp" | "intl";
export type PaymentMethodPref = "card" | "bank_transfer";

/** 受付時にサーバーが料金マスタで計算した金額（変更しない） */
export type ServerQuote =
  | { ok: true; currency: Currency; total: number; base: number; factorTenths: number; lines: { item: string; unitPrice: number; quantity: number; subtotal: number; effectiveFrom: string }[]; computedAt?: string }
  | { ok: false; reason: "quote_required" | "unavailable" | "invalid"; computedAt?: string };

export type CaseBilling = {
  region?: BillingRegion; // 自動判定した料金区分（サーバーの判定を優先、無ければ端末のタイムゾーン）。確定は管理人の確定金額
  regionDetected?: string; // 参考: サーバーで判定したアクセス元の国（ISO 3166-1 alpha-2）
  regionGuess?: BillingRegion; // 参考: 端末のタイムゾーンからの推定
  currency?: Currency;
  paymentMethod?: PaymentMethodPref;
  serverQuote?: ServerQuote;
  confirmed?: { amount: number; currency: Currency; at: string };
};

export type PaymentRecordStatus = "pending" | "link_sent" | "paid" | "underpaid" | "overpaid" | "failed" | "expired" | "cancelled" | "partially_refunded" | "refunded" | "disputed";
export type PaymentRecord = {
  id: string;
  inquiryId: string;
  purpose: "initial" | "additional";
  method: PaymentMethodPref;
  currency: Currency;
  amount: number;
  status: PaymentRecordStatus;
  receivedAmount?: number;
  refundedAmount: number;
  notifiedAt?: string;
  paidAt?: string;
  checkoutUrl?: string;
  expiresAt?: string;
  note?: string;
  /** 申込の直後に自動で作った請求（管理人の操作ではない） */
  auto?: boolean;
  createdAt: string;
};

/** 料金マスタの 1 行（public.price_items） */
export type PriceItem = {
  id: string;
  service: string;
  item: string;
  mode: "per_unit" | "fixed" | "quote";
  jpy: number | null;
  usdCents: number | null;
  effectiveFrom: ISODate;
  active: boolean;
  note?: string;
  createdAt: string;
};

/** 振込先（管理画面で登録。リポジトリには置かない） */
export type BankAccount = { bankName: string; branchName: string; accountType: "普通" | "当座"; accountNumber: string; accountHolder: string };

/** ホームの「やること」（サーバーの next_action_rules から。メールの通知と同じ文言） */
export type NextAction = {
  code: string;
  urgent: boolean;
  title: string;
  steps: string[];
  name: string | null;
  ref: string | null;
  path: string;
  since: string;
  isTest: boolean;
};

/** 一覧の箱: 対応中 / アーカイブ / ゴミ箱 */
export type InquiryBox = "active" | "archive" | "trash";

export type Inquiry = {
  id: string;
  /** アーカイブした日時（一覧から外れる。戻せる） */
  archivedAt?: string;
  /** ゴミ箱に入れた日時（戻せる。完全削除はここからだけ） */
  trashedAt?: string;
  /** テスト送信（Claude のテスト・ツアー）。一覧では既定で隠す */
  isTest?: boolean;
  /** ホームページ制作: 事前の質問フォームに回答済みか（読めないときは undefined） */
  questionsAnswered?: boolean;
  receiptNo: string; // 受付番号（例: SNR-20261127-0001）
  kind: InquiryKind;
  receivedAt: ISODateTime;
  updatedAt: ISODateTime;
  requester: { name: string; email: string };
  subject: string;
  body: string; // 送信内容（フォームの項目を整形したもの）
  fields: { label: string; value: string }[]; // フォームの項目
  readState: ReadState;
  replyState: ReplyState;
  caseStatus: CaseStatus;
  scheduledAt?: ISODateTime; // 演奏・レッスン・録音の実施日時
  dueDate?: ISODate; // 納品締切
  dueTime?: string; // 納品締切の時刻（HH:mm、日本時間）。無ければ日付だけ
  quote?: Quote;
  booking?: Booking;
  payment?: Payment;
  internalMemo: string;
  /** 請求先・通貨・金額（受付時の計算と確定金額） */
  billing?: CaseBilling;
  attachments: { name: string; size: number; path?: string }[]; // path があれば非公開ストレージ（submission-files）の実ファイル
  source: DataSource;
  /** 送信時の原文（変更しない）。これがある案件では、整理表示と返信文の組み立てが使える */
  raw?: RawSubmission;
};

export type InquiryMessage = {
  id: string;
  inquiryId: string;
  direction: "inbound" | "outbound";
  status: "draft" | "queued" | "sent" | "failed" | "not_connected";
  subject: string;
  body: string;
  createdAt: ISODateTime;
  sentAt?: ISODateTime;
  templateId?: string;
};

export type InquiryStatusHistory = {
  id: string;
  inquiryId: string;
  from: CaseStatus | null;
  to: CaseStatus;
  note?: string;
  changedAt: ISODateTime;
  changedBy: string; // AdminUser.id
};

export type Quote = {
  amount: number; // 見積金額
  confirmedAmount?: number; // 確定金額
  currency: Currency;
  issuedAt?: ISODateTime;
  confirmedAt?: ISODateTime;
};

export type Booking = {
  startsAt: ISODateTime;
  endsAt?: ISODateTime;
  place?: string;
};

export type Payment = {
  status: PaymentStatus;
  dueDate?: ISODate;
  dueTime?: string; // 支払い期限の時刻（HH:mm、日本時間）。メールで案内した時刻と同じにする
  paidAt?: ISODateTime;
  amount?: number;
  fee?: number; // 決済手数料
};

export type ReplyTemplate = { id: string; name: Record<Locale, string>; subject: Record<Locale, string>; body: Record<Locale, string> };

// ── 収益 ──────────────────────────────────────────────
export type RevenueCategory = "lesson" | "bowing" | "recording" | "performance" | "web" | "advisory" | "other";
/** 収益 1 件（数え方の正本はデータベースの private.revenue_rows。決定 0042） */
export type RevenueRow = {
  source: "lesson" | "monthly" | "payment" | "invoice" | "manual";
  /** その行の id（月謝は生徒の id。月と組で 1 件） */
  ref: string;
  /** この日の月に入る（レッスンは済んだ日、支払いは入金日。日本時間） */
  day: ISODate;
  category: RevenueCategory;
  title: string;
  /** 円。USD はセント */
  amount: number;
  currency: Currency;
  /** 入金の記録があるか（無いときは「未入金」ではなく「未記録」） */
  paid: boolean;
  paidOn: ISODate | null;
  paidBy: "mark" | "receipt" | "payment" | null;
  note: "first" | "monthly" | "monthly_included" | "ticket" | "no_price" | "cancel_charged" | "refunded_part" | null;
  /** レッスン・月謝の自動の金額（直した額を戻すとき） */
  autoAmount: number | null;
  /** レッスンは予約申請、月謝は生徒、支払いは案件、請求書は契約の id */
  linkId: string | null;
};
/** 日が決まらないまま、希望日が全部過ぎた予約申請 */
export type RevenueWaiting = { requestId: string; name: string; days: ISODate[]; suggested: number | null; monthly: boolean };
export type RevenueData = { today: ISODate; rows: RevenueRow[]; /** 今月のこれからの確定レッスンの数 */ upcoming: number; waiting: RevenueWaiting[] };
export type RevenueEntryInput = { day: ISODate; category: RevenueCategory; title: string; amount: number; paidOn: ISODate | null };

// ── 講師 ──────────────────────────────────────────────
export type TeacherApplicationStatus = "submitted" | "under_review" | "changes_requested" | "approved" | "published" | "unpublished" | "rejected";

export type TeacherApplication = {
  id: string;
  submittedAt: ISODateTime;
  updatedAt: ISODateTime;
  status: TeacherApplicationStatus;
  // 公開候補（承認後に TeacherProfile へ転記する）
  profile: TeacherProfile;
  // 非公開（審査・連絡用）。公開プロフィールと分けて保存する
  private: {
    legalName: string;
    email: string;
    /** 電話番号（数字だけ。講師のデータから。決定 0014） */
    phone?: string;
    verification: "not_requested" | "requested" | "received" | "verified";
    reviewerNote: string;
  };
  /** 講師ディレクトリのデータ（public.teacher_profiles。決定 0014）。同じメールの講師がいて作られなかった申請などは undefined */
  directory?: TeacherDirectoryInfo;
  source: DataSource;
};

/** 講師ディレクトリの状態（AI の確認・写真・保留中の変更）。管理画面だけで見る */
export type TeacherDirectoryInfo = {
  id: string;
  status: "pending" | "published" | "unpublished" | "rejected";
  /** self_declared: 自己申告 / ai_verified: AI が公開ページの記載で確認 / admin_verified: 管理人が確認書類で確認 */
  verification: "self_declared" | "ai_verified" | "admin_verified";
  /** 確認書類: none 未依頼 / requested 依頼済み / received 受領 / verified 確認済み（2026-12-13） */
  docStatus: TeacherDocStatus;
  evidence?: { url: string; quote: string; model?: string; checkedAt?: string };
  contentReview: "none" | "pending" | "needs_admin";
  contentReason?: string;
  /** 講師本人の変更で、まだ反映していない内容（公開プロフィール） */
  pending?: TeacherProfile;
  pendingSince?: ISODateTime;
  photoPublicPath?: string;
  photoUploadPath?: string;
  photoReview: "none" | "pending" | "approved" | "rejected" | "needs_admin";
  photoReason?: string;
  checkState: "idle" | "queued" | "running" | "deferred";
  /** 最後の確認の要約（AI の判断・読めたページなど） */
  lastCheck?: Record<string, unknown>;
  publishedAt?: ISODateTime;
};

export type TeacherDocStatus = "none" | "requested" | "received" | "verified";

/** 講師ディレクトリ全体の状態（掲載のスイッチ・掲載待ちの人数・AI の月の利用額。2026-12-13 運営者の決定） */
export type TeacherDirectoryState = {
  listingOpen: boolean;
  /** 掲載を始める目安の人数（既定 20） */
  threshold: number;
  openedAt?: ISODateTime;
  /** 掲載待ち（スイッチが入っていれば掲載中）の人数。確かめ済みで公開の状態の講師 */
  waiting: number;
  /** 月ごとの AI の利用（新しい順・最大 12 か月）。金額は 100 万分の 1 ドル単位 */
  aiUsage: { month: string; calls: number; costMicroUsd: number }[];
};

export type TeacherProfile = {
  displayName: string;
  nameKana: string;
  nameRomaji: string;
  photo?: string;
  education: { school: string; enrollment: "student" | "graduate"; department?: string; gradYear?: string };
  career?: string;
  instruments: string[];
  prefectureCode: string;
  /** 市区町村（全国地方公共団体コードの 5 桁。任意。claude-hub #232 段階2） */
  municipalityCode?: string;
  station?: string;
  travel: { available: boolean; minutes?: number };
  formats: ("in_person" | "visiting" | "online")[];
  ageGroup?: string;
  videoUrls: string[];
  externalLinks: string[];
  intro: Record<Locale, string>;
  // 料金は持たない（公開ディレクトリに料金を出さない方針。CLAUDE.md）
};

// ── アクセス解析 ───────────────────────────────────────
export type AnalyticsMetric = {
  date: ISODate;
  path: string; // /ja/scores/ など
  locale: SiteLocale; // ページの言語（サイトの 6 言語）
  category: "home" | "scores" | "work" | "teachers" | "service" | "form" | "other";
  pageviews: number;
  visitors: number;
  source: DataSource;
};

export type TrafficBreakdown = { label: string; value: number }[];

// ── 通知 ──────────────────────────────────────────────
export type NotificationKind =
  | "new_inquiry"
  | "teacher_application"
  | "unreplied"
  | "booking_confirmed"
  | "delivery_due"
  | "payment_due"
  | "system_error"
  | "suspicious_pdf";

export type Notification = {
  id: string;
  kind: NotificationKind;
  createdAt: ISODateTime;
  title: string;
  relatedId?: string;
  channel: "email" | "dashboard";
  to?: string;
  delivery: "not_connected" | "queued" | "sent" | "failed";
  read: boolean;
};

export type NotificationSetting = { kind: NotificationKind; email: boolean; dashboard: boolean };

export type AuditLog = {
  id: string;
  at: ISODateTime;
  actor: string;
  action: string; // 例: inquiry.status_changed / teacher.published / pdf.policy_changed
  target?: string;
  detail?: string;
};

// ── PDF 保護 ──────────────────────────────────────────
export type PdfProtectionMode = "open" | "protected" | "strict";

export type PdfDownloadEvent = {
  id: string;
  at: ISODateTime;
  assetId: string;
  workId: string;
  clientHash: string; // IP などは保存せず、ハッシュ化した識別子だけを持つ（個人情報を減らす）
  userAgentFamily: string;
  country?: string;
  outcome: "served" | "rate_limited" | "blocked" | "challenged";
};

export type PdfAccessPolicy = {
  mode: PdfProtectionMode;
  perClientPerMinute: number;
  perClientPerDay: number;
  burstThreshold: number; // 短時間の大量取得とみなす件数
  blockKnownAiCrawlers: boolean;
  signedUrlTtlSeconds: number;
  notifyOnSuspicious: boolean;
  updatedAt: ISODateTime;
};

export type PdfAccessGrant = {
  id: string;
  clientName: string; // 例: 大学図書館のアーカイブ
  contact: string;
  scope: "all" | "works";
  workIds?: string[];
  dailyLimit: number;
  expiresOn?: ISODate;
  status: "active" | "revoked";
  createdAt: ISODateTime;
};

export type SuspiciousClient = {
  clientHash: string;
  userAgentFamily: string;
  country?: string;
  downloadsLastHour: number;
  distinctWorks: number;
  firstSeen: ISODateTime;
  lastSeen: ISODateTime;
  state: "watching" | "rate_limited" | "blocked" | "allowed";
  reason: string;
};

// ── カレンダー ─────────────────────────────────────────
// lesson_wish: 生徒の希望日（【希望】）。lesson: 確定したレッスン。lesson_offer: 管理人が提案中の候補（【提案中】。2026-12-24）
export type CalendarEventKind = "performance" | "lesson" | "lesson_wish" | "lesson_offer" | "recording" | "delivery_due" | "payment_due" | "other";

export type CalendarEvent = {
  id: string;
  kind: CalendarEventKind;
  title: string;
  start: ISODateTime;
  end?: ISODateTime;
  allDay: boolean;
  inquiryId?: string;
  /** 開く画面（管理画面のパス）。無ければ inquiryId の案件 */
  href?: string;
  /** レッスンの予約申請（【希望】からは、その場で確定するシート。【確定】【提案中】からは変更のシートを開く） */
  requestId?: string;
  /** 【希望】の日（YYYY-MM-DD） */
  day?: string;
  /** テストのデータ */
  isTest?: boolean;
  done: boolean;
};

// ── 広告（AdSense）──────────────────────────────────────
// 指標の出どころを区別する: adsense_api = AdSense Management API から取得（推定収益・表示回数・ページ RPM など）
//                          site = サイト内の計測から算出（PV・PDF ダウンロード数・ダウンロード率）
export type MetricOrigin = "adsense_api" | "site";

export type AdDailyMetric = {
  date: ISODate;
  estimatedEarnings: number; // AdSense の推定収益（確定前。月末に調整される）
  impressions: number; // 広告表示回数
  adsensePageviews: number; // AdSense が数えたページビュー（ページ RPM の分母）
  source: DataSource;
};

export type AdBreakdownRow = { key: string; label: string; estimatedEarnings: number; impressions: number; adsensePageviews: number };

export type AdReport = {
  launchDate: ISODate | null; // 広告を出し始めた日（導入前後の比較の基準）
  daily: AdDailyMetric[];
  byUnit: AdBreakdownRow[]; // 広告ユニット別
  byPage: AdBreakdownRow[]; // ページ別（AdSense の URL チャネル／ページ別レポート）
};

export type SiteDailyMetric = { date: ISODate; pageviews: number; pdfDownloads: number; workPageviews: number; source: DataSource };

export type AdSettings = {
  // STRAURA 側で管理する設定（data/ads.ts に反映する）
  adsenseEnabled: boolean;
  publisherId: string; // ca-pub-…
  pages: { work: boolean; composer: boolean; category: boolean };
  units: { id: string; page: "work"; placement: "after-downloads"; slot: string; enabled: boolean }[];
  amazonEnabled: boolean;
  // Google 側（AdSense の管理画面）で管理する設定の控え。サイトからは変更できない
  googleManaged: { autoAds: boolean; vignette: boolean; anchor: boolean; cmpConfigured: boolean; adsTxt: "missing" | "ok" };
  updatedAt: ISODateTime;
};

// 作品ページの演奏動画（YouTube。supabase/migrations/20261212000027_work_videos.sql）
export type WorkVideoSourceFlag = "topic" | "licensed" | "official_channel";
export type WorkVideoBackup = { videoId: string; title: string; channelTitle: string; score: number };
export type WorkVideoAdminRow = {
  workId: string;
  videoId?: string; // 自動で選んだ動画
  title?: string;
  channelTitle?: string;
  score?: number;
  sourceFlags: WorkVideoSourceFlag[];
  backups: WorkVideoBackup[];
  checkedAt?: string;
  pinnedVideoId?: string; // 管理人が固定した動画
  pinnedTitle?: string;
  pinnedCheckedAt?: string;
  blocked: boolean; // この作品には動画を出さない
  blockedVideoIds: string[];
  shown?: { videoId: string; title?: string; channelTitle?: string }; // いま作品ページに出ている動画（無ければ undefined）
};
export type WorkVideoRunToday = { day: string; searchCalls: number; searchLimit?: number; units: number; worksChecked: number; quotaExceeded: boolean; lastError?: string; updatedAt: string };
export type WorkVideoAction = "pin" | "unpin" | "block_current" | "disable" | "enable";

// 楽譜の作品ページの「役に立った」とコメント（supabase/migrations/20261224000047_score_feedback.sql。決定 0033）
export type ScoreCommentMode = "review" | "instant" | "closed"; // 見てから載せる・すぐ載せる・受け付けない
export type ScoreCommentStatus = "pending" | "published" | "hidden";
export type ScoreCommentRow = { id: string; workId: string; name?: string; body: string; locale: string; status: ScoreCommentStatus; createdAt: string };
export type ScoreReactions = {
  mode: ScoreCommentMode;
  helpful: { workId: string; total: number; recent: number }[]; // recent は直近 30 日
  counts: Record<ScoreCommentStatus, number>;
  comments: ScoreCommentRow[]; // 確認待ちが先、次に新しい順（500 件まで）
};

// ── Web・AI 顧問と楽譜ページの広告枠（docs/payments/ADVISORY_DESIGN.md） ──
export type AdvisoryPlan = "monthly" | "semiannual" | "annual";
export type AdvisoryStatus = "applied" | "active" | "payment_failed" | "cancelled" | "abandoned";
export type AdvisoryCancelReason = "customer" | "payment_failed" | "admin" | "abandoned";
/** 契約の商品（advisory = Web・AI 顧問、support = ホームページの更新サポート（2026-12-13 claude-hub #206）、
 *  ad = 楽譜ページの広告枠だけの契約（2026-12-14 決定 0019。1 契約 = 1 分野 = 1 枠）） */
export type AdvisoryService = "advisory" | "support" | "ad";
export type AdvisoryContract = {
  id: string;
  contractNo: string;
  service: AdvisoryService;
  businessName: string;
  contactName: string;
  email: string;
  plan: AdvisoryPlan;
  months: number;
  amount: number;
  status: AdvisoryStatus;
  minUntil?: string;
  periodStart?: string;
  periodEnd?: string;
  cancelAt?: string;
  cancelledAt?: string;
  cancelReason?: AdvisoryCancelReason;
  pendingPlan?: AdvisoryPlan;
  pendingAmount?: number;
  isTest: boolean;
  createdAt: string;
  /** Stripe の顧客・サブスクの ID（詳細だけ。広告枠の不合格のとき、返金する支払いを Stripe の画面で探すため） */
  stripeCustomer?: string;
  stripeSubscription?: string;
  ads: number;
  /** 支払い済みで、STRAURA の確認（審査）を待っている広告枠の数（広告枠だけの契約） */
  adReview: number;
  opsFailed: number;
};
/** adUnitPerMille・adMonthlyCap は顧問のオプションの広告枠（2026-12-14 から新しく作らない）の単価と上限。広告枠だけの申込は adPrices を使う */
export type AdvisoryConfig = {
  accepting: boolean; minMonths: number; portalUrl?: string; adUnitPerMille?: number; adMonthlyCap?: number; supportAccepting: boolean; supportMinMonths: number; adAccepting: boolean;
};
/** 楽譜ページの広告枠だけの申込の料金の履歴（月額と1か月の表示回数の上限。行を足すだけ。決定 0019） */
export type AdPrice = { id: string; amount: number; monthlyCap: number; effectiveFrom: string; note?: string; createdAt: string };
/** ホームページの更新サポートの月額の履歴（行を足すだけ） */
export type SupportPrice = { id: string; amount: number; effectiveFrom: string; note?: string; createdAt: string };
export type AdvisoryPrice = { id: string; plan: AdvisoryPlan; months: number; amount: number; effectiveFrom: string; note?: string; createdAt: string };
export type AdPlacementStatus = "pending" | "active" | "paused" | "stopped";
export type AdPlacement = {
  id: string;
  contractId: string;
  category: string;
  status: AdPlacementStatus;
  monthlyCap: number;
  /** 顧問のオプションの枠だけ（広告枠だけの契約は持たない） */
  unitPerMille?: number;
  amount: number;
  /** 審査（広告枠だけの契約）。undefined = 顧問のオプションの枠（審査なし） */
  reviewStatus?: "waiting" | "approved" | "rejected";
  /** 申込の中身（下書き）。承認のときに表示用の title・body・linkUrl に写る */
  draftTitle?: string;
  draftBody?: string;
  draftLinkUrl?: string;
  rejectReason?: string;
  reviewedAt?: string;
  title?: string;
  body?: string;
  linkUrl?: string;
  imagePath?: string;
  activatedAt?: string;
  stoppedAt?: string;
  createdAt: string;
};
export type AdvisoryInvoice = { id: string; stripeInvoice?: string; placementId?: string; status: "paid" | "failed"; amount: number; attemptCount: number; periodStart?: string; periodEnd?: string; paidAt?: string; createdAt: string };
export type AdvisoryEvent = { action: string; data: Record<string, unknown>; createdAt: string };
export type AdvisoryStripeOp = { op: "set_cancel_at" | "cancel_now"; subscription: string; status: "pending" | "done" | "failed"; attempts: number; lastError?: string; createdAt: string };
export type AdvisoryDetail = { contract: AdvisoryContract; invoices: AdvisoryInvoice[]; events: AdvisoryEvent[]; ads: AdPlacement[]; stripeOps: AdvisoryStripeOp[] };
export type AdStats = {
  thisMonth: string;
  prevMonth: string;
  categories: { month: string; category: string; served: number; direct: number }[];
  placements: { month: string; placementId: string; impressions: number; clicks: number; businessName?: string; category?: string }[];
  adsenseConnected: boolean;
};
export type AdPlacementPatch = { title?: string | null; body?: string | null; link_url?: string | null; image_path?: string | null; status?: "active" | "paused" };
