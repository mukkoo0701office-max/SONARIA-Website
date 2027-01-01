// 管理画面のデータ取得・更新の窓口。画面はこのインターフェースだけを使う。
// 現在の実装は「デモ（表示確認用の架空データ、ブラウザのメモリ内だけ）」のみ。
// 将来はサーバー側（認証済みの管理者 API）に接続する実装を追加し、getAdminRepository() で切り替える。
// 注: 本番のデータを静的な HTML／JavaScript に埋め込んではいけない（docs/admin/ADMIN_SYSTEM_DESIGN.md）

import type { BankAccount, NextAction, InquiryBox,
  AdReport,
  AdSettings,
  SiteDailyMetric,
  AnalyticsMetric,
  AuditLog,
  CalendarEvent,
  CaseStatus,
  Inquiry,
  InquiryMessage,
  InquiryStatusHistory,
  Notification,
  NotificationSetting,
  PdfAccessGrant,
  PdfAccessPolicy,
  PdfDownloadEvent,
  ReplyTemplate,
  SuspiciousClient,
  TeacherApplication,
  TeacherApplicationStatus,
  TeacherDirectoryState,
  TeacherDocStatus,
  TrafficBreakdown,
  ActivityKind,
  CaseActivity,
  ReplyDraft,
  PaymentRecord,
  PriceItem,
  Currency,
  WebCampaignAdmin,
  WebQuestionsAdmin,
  WebSlot,
  WebSlotStatus,
  ScoreCommentMode,
  ScoreReactions,
  WorkVideoAction,
  WorkVideoAdminRow,
  WorkVideoRunToday,
  AdPlacementPatch,
  AdPrice,
  AdStats,
  AdvisoryConfig,
  AdvisoryContract,
  AdvisoryDetail,
  AdvisoryPlan,
  AdvisoryPrice,
  SupportPrice,
} from "./types";

export type RepositoryKind = "demo" | "server";

export type InquiryPatch = Partial<Pick<Inquiry, "readState" | "replyState" | "caseStatus" | "scheduledAt" | "dueDate" | "dueTime" | "quote" | "payment" | "internalMemo">>;

import type { LessonRepo } from "./lessons/types";
import type { RevenueRepo } from "./revenue/repo";
import type { SalesProduct } from "@/lib/salesFunnel";

export type TrafficTotals = { pageviews: number; visitors: number; daily: { date: string; pageviews: number; visitors: number }[] };
/** 販売ページの流れの1行（商品ごと。数は GA4 の利用者数） */
export type SalesFunnelRow = { product: SalesProduct; view: number; form: number; submit: number };

export interface AdminRepository {
  /** レッスン予約・生徒管理 */
  lessons: LessonRepo;
  readonly kind: RepositoryKind;

  /** 案件の一覧。box を省くとゴミ箱以外（集計用） */
  listInquiries(box?: InquiryBox): Promise<Inquiry[]>;
  getInquiry(id: string): Promise<Inquiry | null>;
  updateInquiry(id: string, patch: InquiryPatch, note?: string): Promise<Inquiry>;
  listMessages(inquiryId: string): Promise<InquiryMessage[]>;
  saveDraft(inquiryId: string, draft: Pick<InquiryMessage, "subject" | "body" | "templateId">): Promise<InquiryMessage>;
  /** 返信を送る。メール送信サービスが未接続なら status: "not_connected" を返し、送ったことにしない */
  sendReply(inquiryId: string, draft: Pick<InquiryMessage, "subject" | "body" | "templateId">): Promise<InquiryMessage>;
  listStatusHistory(inquiryId: string): Promise<InquiryStatusHistory[]>;
  /** 返信の下書き（自動保存） */
  getReplyDraft(inquiryId: string): Promise<ReplyDraft | null>;
  saveReplyDraft(inquiryId: string, draft: Omit<ReplyDraft, "updatedAt">): Promise<void>;
  /** 対応記録（requestId で二重保存を防ぐ） */
  /** 返信を管理画面から直接送れるか（送信元が設定済みか）。2026-12-21 */
  replyMailReady(): Promise<boolean>;
  /** 返信を送る。宛先はサーバーが案件の行から読む。requestId は記録と同じ送信 ID（押し直しても 2 通にならない） */
  sendReplyMail(inquiryId: string, mail: { subject: string; body: string; requestId: string }): Promise<{ status: "sent" | "not_ready" | "failed"; error?: string }>;
  addActivity(inquiryId: string, a: { kind: ActivityKind; requestId: string; note?: string; amount?: number; occurredAt?: string; data?: Record<string, unknown> }): Promise<void>;
  listActivities(inquiryId: string): Promise<CaseActivity[]>;
  /** アーカイブ（on = false で戻す） */
  archiveInquiry(id: string, on: boolean): Promise<void>;
  /** ゴミ箱（on = false で戻す） */
  trashInquiry(id: string, on: boolean): Promise<void>;
  /** 完全に削除する（元に戻せない）。ゴミ箱の中・支払いの記録が無いものだけ（サーバーが確かめる） */
  deleteInquiry(id: string): Promise<void>;
  listTemplates(): Promise<ReplyTemplate[]>;

  // 料金・決済（docs/payments/PAYMENTS_DESIGN.md）
  /** 料金マスタ（履歴を含む全行） */
  listPrices(): Promise<PriceItem[]>;
  /** 料金の追加・改定（有効開始日は今日以降。過去の行は書き換えない） */
  addPrice(p: Omit<PriceItem, "id" | "createdAt">): Promise<PriceItem>;
  /** 金額の確定（決済済みなら拒否される。未払いの古い請求は取り消される） */
  confirmPrice(inquiryId: string, amount: number, currency: Currency, note?: string): Promise<Inquiry>;
  listPayments(inquiryId: string): Promise<PaymentRecord[]>;
  // カード決済（Stripe・Phase 3）。金額は案件の確定金額をサーバーが使う（画面から渡さない）
  /** 決済リンクを作る（未払いの古いリンクは無効になる） */
  createCheckout(inquiryId: string): Promise<{ paymentId: string; url: string; expiresAt: string }>;
  /** 決済リンクを無効にする */
  cancelCheckout(paymentId: string): Promise<void>;
  /** 差額の追加決済のリンクを作る（金額は管理人が入力。確定通貨で請求） */
  createAdditionalCheckout(inquiryId: string, amount: number, note?: string): Promise<{ paymentId: string; url: string; expiresAt: string }>;
  /** カード決済の返金（amount を省くと返金できる残り全額）。記録は Stripe の通知（Webhook）で入る */
  refundCard(paymentId: string, requestId: string, amount?: number): Promise<{ amount: number }>;
  /** 決済の設定チェック（Stripe の鍵・アカウント・試しの決済・Webhook・振込先）。お客さんに試してもらう前に使う */
  checkPayments(): Promise<{ items: { id: string; status: "ok" | "warn" | "ng"; detail?: string }[]; recentFailures: { receipt_no: string; note: string | null; at: string }[] }>;
  /** テスト送信のデータの件数と削除（削除は管理人がボタンを押したときだけ） */
  testDataCounts(): Promise<{ submissions: number; students: number; requests: number }>;
  deleteTestData(): Promise<{ submissions: number; students: number; requests: number }>;
  /** 銀行振込の振込先（申込完了の画面に出す文面）。未設定なら null */
  getBankInfo(): Promise<string | null>;
  /** 振込先（項目ごと）。返信メールに自動で差し込む。未登録なら null */
  getBankAccount(): Promise<BankAccount | null>;
  /** 振込先を登録（null で削除）。申込完了の画面の文面も自動で作り直す */
  setBankAccount(a: BankAccount | null): Promise<BankAccount | null>;
  /** 添付ファイルを開く URL（短時間だけ有効）。ファイルの保存先が無い環境では null */
  attachmentUrl(path: string): Promise<string | null>;
  // 銀行振込の手動管理（Phase 4）。requestId は同じ操作の再送を 1 回にまとめるための ID（画面で 1 操作ごとに作る）
  /** 振込案内を送ったことの記録（確定金額・円のみ）。案件は「入金待ち」へ */
  recordBankNotice(inquiryId: string, requestId: string, note?: string): Promise<PaymentRecord>;
  /** 着金の記録（金額・着金日）。合計で 入金済み／不足／超過 が付く。全額で案件は「入金済み」へ */
  recordBankReceipt(paymentId: string, amount: number, receivedOn: string, requestId: string, note?: string): Promise<PaymentRecord>;
  /** 振込で返金したことの記録 */
  recordBankRefund(paymentId: string, amount: number, requestId: string, note?: string): Promise<PaymentRecord>;
  /** 未払いの請求の取り消し */
  cancelPayment(paymentId: string, note?: string): Promise<PaymentRecord>;

  // ホームページ制作のキャンペーン（docs/web-business/02 §2.9）。操作はすべてデータベースの関数が検証し、履歴を残す
  /** キャンペーンの集計・枠の一覧・操作の履歴（表示のたびに期限切れの処理も行う） */
  getWebCampaign(): Promise<WebCampaignAdmin>;
  /** 受付の開始・停止 */
  setWebCampaignStatus(status: "open" | "paused", note?: string): Promise<void>;
  /** 段階の定員の変更（受付済み＋お手続き中より下げられない） */
  setWebTierCapacity(tierId: string, capacity: number, note?: string): Promise<void>;
  /** 通常価格の改定（新しい行を足す。割り当て済みの枠の価格は変わらない） */
  setWebRegularPrice(priceJpy: number, note?: string): Promise<void>;
  /** 案件の枠（無ければ null） */
  getWebSlot(inquiryId: string): Promise<WebSlot | null>;
  /** 仮受付の延長（1 回だけ） */
  extendWebSlot(slotId: string, note?: string): Promise<void>;
  /** 枠の状態の変更（辞退・キャンセル・完了）。辞退・キャンセルは理由が必須 */
  setWebSlotStatus(slotId: string, status: Extract<WebSlotStatus, "withdrawn" | "cancelled" | "consumed">, note?: string): Promise<void>;
  /** 範囲の確認済み（確定金額 = 枠の価格） */
  confirmWebScope(slotId: string, note?: string): Promise<void>;
  /** 銀行振込（後払い）で正式受付にする。範囲の確認済み・期限内の仮受付だけ。入金の前に制作を始められるようになる */
  acceptWebBank(slotId: string, note?: string): Promise<void>;
  // 事前の質問フォーム（docs/web-business/12-questionnaire.md）
  /** 案件の質問フォームの状態と回答 */
  getWebQuestions(inquiryId: string): Promise<WebQuestionsAdmin>;
  /** リンクの出し直し。合言葉は画面で作り、SHA-256（16 進 64 字）だけを渡す。直前のリンクは使えるまま残る */
  reissueWebQuestions(inquiryId: string, keyHash: string): Promise<void>;

  // 作品ページの演奏動画（YouTube）。選び直しは毎日の定期処理（supabase/functions/work-videos-refresh）が行う
  /** 作品ごとの動画と、今日の YouTube の使用量 */
  listWorkVideos(): Promise<{ rows: WorkVideoAdminRow[]; today: WorkVideoRunToday | null }>;
  /** 固定（pin・動画 ID が要る）・固定を外す・いまの動画を止めて次の予備へ・この作品は出さない／戻す */
  setWorkVideo(workId: string, action: WorkVideoAction, videoId?: string): Promise<void>;

  // 楽譜の作品ページの「役に立った」とコメント（決定 0033）
  listScoreReactions(): Promise<ScoreReactions>;
  /** 載せる・隠す・完全に消す（元に戻せない） */
  setScoreComment(id: string, action: "publish" | "hide" | "delete"): Promise<void>;
  setScoreCommentMode(mode: ScoreCommentMode): Promise<void>;

  // Web・AI 顧問と楽譜ページの広告枠（docs/payments/ADVISORY_DESIGN.md）。状態の変化は Stripe の通知だけで起きる
  /** 受付・最低月数・ポータル・広告の単価と上限、料金の履歴 */
  getAdvisorySettings(): Promise<{ config: AdvisoryConfig; prices: AdvisoryPrice[]; supportPrices: SupportPrice[]; adPrices: AdPrice[] }>;
  /** 料金を足す（有効開始日は今日以降。今日から有効な行は書き換えない） */
  addAdvisoryPrice(plan: AdvisoryPlan, amount: number, effectiveFrom: string, note?: string): Promise<void>;
  /** ホームページの更新サポートの月額を足す（今日から有効な行は書き換えない） */
  addSupportPrice(amount: number, effectiveFrom: string, note?: string): Promise<void>;
  /** 楽譜ページの広告枠だけの申込の料金（月額と1か月の表示回数の上限）を足す（今日から有効な行は書き換えない。決定 0019） */
  addAdPrice(amount: number, monthlyCap: number, effectiveFrom: string, note?: string): Promise<void>;
  /** 設定を変える（渡したキーだけ）。受付を始めるのは 3 つの料金がそろってから（サーバーが確かめる） */
  setAdvisoryConfig(patch: Partial<AdvisoryConfig>): Promise<void>;
  listAdvisory(): Promise<AdvisoryContract[]>;
  getAdvisory(id: string): Promise<AdvisoryDetail>;
  /** 払い方の変更を予約する（今の期間の終わりから） */
  switchAdvisoryPlan(id: string, plan: AdvisoryPlan): Promise<void>;
  /** 顧問のオプションの広告枠を作る（2026-12-14 からはサーバーが ad_option_closed で断る。画面からは呼ばない） */
  createAdPlacement(contractId: string, category: string): Promise<{ placementId: string; amount: number; url: string }>;
  /** 広告枠だけの申込の合格: 下書きを表示用に写して掲載を始め、Stripe の次の請求日を今日の1か月後へ動かす（期間は掲載を始めた日から数える。advisory-admin の ad_approve）。動かせなかったときは "retry"（待ち行列に残り、自動でやり直す） */
  approveAd(placementId: string): Promise<{ stripe: "billing_moved" | "retry" }>;
  /** 広告枠だけの申込の不合格: 理由を残して枠を止め、Stripe のサブスクを即時解約する。返金はしない（向山さんが Stripe の画面で行う） */
  rejectAd(placementId: string, reason: string): Promise<{ stripe: "cancelled" | "retry" }>;
  /** 広告枠だけの契約を「月の終わりで止める」（Stripe の cancel_at_period_end。お客さまの問い合わせを受けて） */
  cancelAdAtPeriodEnd(contractId: string): Promise<{ cancelAt?: string }>;
  /** 支払い前の顧問のオプションの広告枠の決済画面を作り直す */
  adCheckoutAgain(placementId: string): Promise<{ placementId: string; amount: number; url: string }>;
  updateAdPlacement(id: string, patch: AdPlacementPatch): Promise<void>;
  /** 広告の画像を公開のバケット ad-creatives に置き、保存先のパスを返す（中身の登録は updateAdPlacement で） */
  uploadAdImage(placementId: string, file: File): Promise<string>;
  /** 楽譜ページの表示回数（前月・今月）と広告枠ごとの数字 */
  adStats(): Promise<AdStats>;

  listTeacherApplications(): Promise<TeacherApplication[]>;
  setTeacherStatus(id: string, status: TeacherApplicationStatus, note?: string): Promise<TeacherApplication>;
  /** 講師の登録申請を削除（ゴミ箱へ。案件のゴミ箱から戻せる） */
  deleteTeacher(id: string): Promise<void>;
  // 講師ディレクトリ（決定 0014）。引数の id は講師のデータ（teacher_profiles）の id
  /** 講師本人の保留中の変更を反映する／取り消す */
  applyTeacherPending(teacherId: string): Promise<void>;
  discardTeacherPending(teacherId: string): Promise<void>;
  /** 写真の判断（承認・見送り・公開中の写真を外す） */
  setTeacherPhoto(teacherId: string, decision: "approved" | "rejected" | "remove"): Promise<void>;
  /** 在籍・卒業の確認を管理人が確認済みにする／自己申告に戻す */
  setTeacherVerification(teacherId: string, value: "admin_verified" | "self_declared"): Promise<void>;
  /** AI の確認をやり直す */
  recheckTeacher(teacherId: string): Promise<void>;
  /** 確認書類の状態を変える（「確認済み」にすると、管理人の確認ができる） */
  setTeacherDocs(teacherId: string, value: TeacherDocStatus): Promise<void>;
  /** 掲載のスイッチ・掲載待ちの人数・AI の月の利用額 */
  getTeacherDirectory(): Promise<TeacherDirectoryState>;
  /** 掲載のスイッチを入れる・止める */
  setTeacherListing(open: boolean): Promise<TeacherDirectoryState>;
  /** 確認待ちの写真を見るための短時間の URL（非公開のバケット） */
  teacherPhotoPreviewUrl(path: string): Promise<string>;

  /** 月ごとの収益（決定 0042） */
  revenue: RevenueRepo;

  listAnalytics(fromISO: string, toISO: string): Promise<AnalyticsMetric[]>;
  /** 流入元・デバイス・国の上位 10 件（訪問者）。期間を渡さなければ直近 30 日（supabase/functions/analytics の既定） */
  trafficBreakdown(kind: "referrer" | "device" | "country", fromISO?: string, toISO?: string): Promise<TrafficBreakdown>;
  /**
   * 期間の実数（GA4 で日付・ページに分けずに数えた PV と訪問者）と、日ごとの実数（日付だけで分けた値）。
   * 訪問者はページや日をまたいで重ねて数えない。読めなければ null（画面はエラーか「—」で伝え、0 とは見せない）
   */
  trafficTotals(fromISO: string, toISO: string): Promise<TrafficTotals | null>;
  /** アクセス解析（GA4）がつながっているか。つながっていなければ画面に「未接続」と出す */
  analyticsConnected(): Promise<boolean>;
  /**
   * 販売ページの流れ（商品ごとの「見た」「フォームを開いた」「送った」の利用者数。GA4 のイベント sales_<段>_<商品>）。
   * 未接続・関数が古い・GA4 のエラーは null（画面は「未接続」と出す）
   */
  salesFunnel(fromISO: string, toISO: string): Promise<SalesFunnelRow[] | null>;

  listCalendarEvents(): Promise<CalendarEvent[]>;

  listNotifications(): Promise<Notification[]>;
  /** ホームの「やること」（いまの状態から。メールと同じ文言） */
  listNextActions(locale: "ja" | "en"): Promise<NextAction[]>;
  /** 送れていない管理人への通知を送り直す（ホームを開いたとき。失敗しても無視してよい） */
  dispatchNotifications(): Promise<void>;
  getNotificationSettings(): Promise<{ email: string; settings: NotificationSetting[] }>;
  saveNotificationSettings(settings: NotificationSetting[]): Promise<void>;

  getPdfPolicy(): Promise<PdfAccessPolicy>;
  savePdfPolicy(policy: PdfAccessPolicy): Promise<PdfAccessPolicy>;
  listPdfEvents(): Promise<PdfDownloadEvent[]>;
  listSuspiciousClients(): Promise<SuspiciousClient[]>;
  setClientState(clientHash: string, state: SuspiciousClient["state"]): Promise<void>;
  listPdfGrants(): Promise<PdfAccessGrant[]>;
  saveGrant(grant: Omit<PdfAccessGrant, "id" | "createdAt" | "status">): Promise<PdfAccessGrant>;
  revokeGrant(id: string): Promise<void>;

  listAuditLog(): Promise<AuditLog[]>;

  // 広告（AdSense の指標は AdSense Management API、PV・ダウンロードはサイト内の計測から。どちらも未接続）
  getAdReport(fromISO: string, toISO: string): Promise<AdReport>;
  siteDaily(fromISO: string, toISO: string): Promise<SiteDailyMetric[]>;
  getAdSettings(): Promise<AdSettings>;
  saveAdSettings(settings: AdSettings): Promise<AdSettings>;
}

export const caseStatuses: readonly CaseStatus[] = ["new", "scheduling", "quoted", "awaiting_payment", "paid", "booked", "in_progress", "delivered", "completed", "cancelled"];
export const teacherStatuses: readonly TeacherApplicationStatus[] = ["submitted", "under_review", "changes_requested", "approved", "published", "unpublished", "rejected"];
