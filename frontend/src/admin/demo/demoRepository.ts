// デモ用のリポジトリ（ブラウザのメモリ内だけで動く。再読み込みで元に戻る）。
// メール送信・外部サービスへの接続は一切しない。返信は status: "not_connected" で記録する

import { createDemoLessonRepo } from "../lessons/demoLessonRepo";
import { createDemoRevenueRepo } from "../revenue/demoRevenueRepo";
import { createDemoAdvisory } from "./demoAdvisory";
import type { AdminRepository, InquiryPatch } from "../repository";
import type { BankAccount, NextAction, CaseActivity, InquiryMessage, PaymentRecord, PdfAccessGrant, PdfAccessPolicy, PriceItem, ReplyDraft, ScoreReactions, SuspiciousClient, TeacherApplicationStatus, WebCampaignAdmin, WebQuestionsAdmin, WorkVideoAdminRow } from "../types";
import { wqDemoAnswers } from "../../data/webQuestions";
import { computeQuote, SEED_PRICES } from "../../lib/orders/priceEngine";
import { addDays, createDemoData, isoDateTime, type DemoDataset } from "./demoData";

const wait = <T,>(v: T) => new Promise<T>((resolve) => setTimeout(() => resolve(structuredClone(v)), 120));

/**
 * 撮影・確認用（デモだけ）: URL に ?demo_ga=1 があれば GA4 につながったように見せる。
 * ?demo_ga=new は、記録が 17 日前に始まったばかりの状態（前の 30 日と比べられない・90 日を選べない）を見せる
 */
const demoGa = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("demo_ga"));
const demoGaConnected = () => demoGa() !== null;

export function createDemoRepository(today: Date = new Date()): AdminRepository {
  const db: DemoDataset & { teacherListingOpen?: boolean } = createDemoData(today);
  // 講師の掲載のスイッチ（2026-12-13 運営者の決定）。デモでは止めた状態から始め、AI の利用額は架空の値
  const demoDirectoryState = () => ({
    listingOpen: db.teacherListingOpen === true,
    threshold: 20,
    waiting: db.teacherApplications.filter((a) => a.status === "published" && a.directory && a.directory.verification !== "self_declared").length,
    aiUsage: [{ month: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`, calls: 12, costMicroUsd: 41000 }],
  });
  let seq = 1000;
  const nextId = (p: string) => `${p}-${++seq}`;
  const now = () => isoDateTime(new Date());
  const drafts = new Map<string, ReplyDraft>();
  const activities: CaseActivity[] = [];
  // 料金マスタ（初期値）と決済の記録（デモ）
  const prices: PriceItem[] = SEED_PRICES.map((r, i) => ({ id: `demo-price-${i}`, service: r.service, item: r.item, mode: r.mode, jpy: r.jpy, usdCents: r.usd_cents, effectiveFrom: r.effective_from, active: r.active, createdAt: isoDateTime(today) }));
  const payments: PaymentRecord[] = [];
  // アクセス（デモの架空の数字）。同じ人が何ページも見る・別の日にも来る分を、決まった割合で差し引く
  const demoAnalytics = (fromISO: string, toISO: string) => {
    const start = demoGa() === "new" ? isoDateTime(addDays(today, -17)).slice(0, 10) : "";
    return db.analytics.filter((m) => m.date >= fromISO && m.date <= toISO && m.date >= start);
  };
  const demoTraffic = (fromISO: string, toISO: string) => {
    const byDate = new Map<string, { date: string; pageviews: number; visitors: number }>();
    for (const m of demoAnalytics(fromISO, toISO)) {
      const row = byDate.get(m.date) ?? { date: m.date, pageviews: 0, visitors: 0 };
      row.pageviews += m.pageviews;
      row.visitors += m.visitors * 0.52;
      byDate.set(m.date, row);
    }
    const daily = [...byDate.values()].map((d) => ({ ...d, visitors: Math.round(d.visitors) })).sort((a, b) => a.date.localeCompare(b.date));
    const sum = (k: "pageviews" | "visitors") => daily.reduce((a, d) => a + d[k], 0);
    return { pageviews: sum("pageviews"), visitors: Math.round(sum("visitors") * 0.86), daily };
  };
  // 振込先（デモ用の架空の文面。本物の口座は管理画面の「料金」でデータベースにだけ保存する）
  const bankInfo: string | null = "デモ銀行 デモ支店（普通）0000000 ストラウラ";
  const seenRequests = new Set<string>();
  // 作品ページの演奏動画（デモ。架空の動画は作らない）
  const workVideos: WorkVideoAdminRow[] = [];
  const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
  const reactions: Omit<ScoreReactions, "counts"> = {
    mode: "review",
    helpful: [
      { workId: "haydn-string-quartet-op64-1", total: 24, recent: 9 },
      { workId: "haydn-string-quartet-op64-4", total: 18, recent: 11 },
      { workId: "bruch-kol-nidrei", total: 7, recent: 1 },
    ],
    comments: [
      { id: "demo-c1", workId: "haydn-string-quartet-op64-1", name: "デモ A", body: "（見本のコメント）譜めくりの位置がちょうどよく、練習でそのまま使えました。", locale: "ja", status: "pending", createdAt: daysAgo(0.2) },
      { id: "demo-c2", workId: "haydn-string-quartet-op64-4", body: "(Sample comment) Clean scan, easy to read on a tablet.", locale: "en", status: "pending", createdAt: daysAgo(1.5) },
      { id: "demo-c3", workId: "bruch-kol-nidrei", name: "デモ B", body: "（見本のコメント）ヴィオラのパート譜、印刷しても文字がつぶれませんでした。", locale: "ja", status: "published", createdAt: daysAgo(6) },
    ],
  };
  // ホームページ制作のキャンペーン（デモ。マイグレーションの初期値と同じ段階・停止中で始まる。枠は無い）
  const webCampaign: WebCampaignAdmin = {
    status: "paused",
    holdDays: 7,
    revenueJpy: 0,
    tiers: [
      { id: "tier1", sort: 1, label: "第1期", priceJpy: 6000, capacity: 5, active: true, confirmed: 0, pending: 0 },
      { id: "tier2", sort: 2, label: "第2期", priceJpy: 12000, capacity: 5, active: true, confirmed: 0, pending: 0 },
      { id: "regular", sort: 3, label: "通常価格", priceJpy: 19800, capacity: null, active: true, confirmed: 0, pending: 0 },
    ],
    slots: [],
    events: [],
  };
  const paidTotal = (inquiryId: string, currency: string) =>
    payments.filter((p) => p.inquiryId === inquiryId && p.currency === currency && p.purpose === "initial" && ["paid", "overpaid", "partially_refunded"].includes(p.status)).reduce((n, p) => n + (p.receivedAmount ?? p.amount) - p.refundedAmount, 0);
  // 返信文の組み立てを試せるよう、1 件目（演奏依頼）に送信時の原文を付ける（デモ）
  const first = db.inquiries.find((i) => i.id === "demo-inq-1");
  if (first) {
    const d = (n: number) => isoDateTime(new Date(today.getTime() + n * 86400000)).slice(0, 10);
    first.raw = {
      kind: "performance_quote",
      locale: "ja",
      receiptNo: first.receiptNo,
      receivedAt: first.receivedAt,
      estimate: null,
      payload: {
        kind: "performance_quote",
        locale: "ja",
        schedule: { mode: "candidates", dates: [{ date: d(48), slot: "afternoon", time: "" }, { date: d(55), slot: "afternoon", time: "" }], period: "" },
        budget: "100to200k",
        ensemble: "quartet",
        instruments: "",
        remarks: "ホテルの宴会場で、歓談中に30分ほど。（デモデータ）",
        contact: { name: first.requester.name, email: first.requester.email },
        consent: true,
      },
    };
  }

  // 料金・決済の表示を試せるよう、運指・運弓と録音の案件に請求先と受付時の計算を付ける（デモ）
  const day = isoDateTime(today).slice(0, 10);
  const bow = db.inquiries.find((i) => i.kind === "bowing");
  if (bow) {
    const q = computeQuote({ service: "bowing", type: "both", pages: 5, delivery: "twoDays" }, SEED_PRICES, "intl", day);
    // 端末の推定（日本以外）とアクセス元の国（日本）が違う例
    bow.billing = { region: "jp", regionDetected: "JP", regionGuess: "intl", currency: "USD", paymentMethod: "card", serverQuote: q.ok ? q : undefined };
  }
  const rec = db.inquiries.find((i) => i.kind === "recording");
  if (rec) {
    const q = computeQuote({ service: "recording", tracks: { violin: 2, cello: 1 }, delivery: "threePlus" }, SEED_PRICES, "jp", day);
    rec.billing = { region: "jp", currency: "JPY", paymentMethod: "bank_transfer", serverQuote: q.ok ? q : undefined };
  }
  // 銀行振込の返信（振込先の自動挿入）を試せるよう、2 件目の録音に確定金額と送信時の原文を付ける（デモ）
  const rec2 = db.inquiries.filter((i) => i.kind === "recording")[1];
  if (rec2) {
    const q = computeQuote({ service: "recording", tracks: { violin: 2, cello: 1 }, delivery: "threePlus" }, SEED_PRICES, "jp", day);
    rec2.billing = { region: "jp", currency: "JPY", paymentMethod: "bank_transfer", serverQuote: q.ok ? q : undefined, confirmed: q.ok ? { amount: q.total, currency: "JPY", at: isoDateTime(today) } : undefined };
    rec2.raw = {
      kind: "recording",
      locale: "ja",
      receiptNo: rec2.receiptNo,
      receivedAt: rec2.receivedAt,
      estimate: q.ok ? q.total : null,
      payload: { service: "recording", locale: "ja", billingRegion: "jp", paymentMethod: "bank_transfer", recording: { tracks: { violin: 2, viola: 0, cello: 1, other: 0 }, delivery: "threePlus" }, customer: { name: rec2.requester.name, email: rec2.requester.email } },
    };
  }

  // ホームページ制作の申込（デモ。確認用ビルドだけ）: 仮受付の枠と、事前の質問フォームの回答（架空）
  const webInqId = "demo-inq-web";
  const webQuestions = new Map<string, WebQuestionsAdmin>();
  {
    const received = isoDateTime(new Date(today.getTime() - 2 * 86400000));
    const receiptNo = "SN-DEMO-WEB01";
    const name = "デモ音楽教室（デモ）";
    db.inquiries.push({
      id: webInqId,
      receiptNo,
      kind: "web",
      receivedAt: received,
      updatedAt: received,
      requester: { name, email: "demo-web@example.com" },
      subject: "ホームページ制作の申込",
      fields: [
        { label: "デザイン", value: "Classic" },
        { label: "業種", value: "音楽教室" },
      ],
      body: "デザイン: Classic\n業種: 音楽教室",
      readState: "read",
      replyState: "unreplied",
      caseStatus: "new",
      internalMemo: "",
      attachments: [],
      source: "demo",
      billing: { region: "jp", currency: "JPY", paymentMethod: "bank_transfer" },
      questionsAnswered: true,
      raw: {
        kind: "web_order",
        locale: "ja",
        receiptNo,
        receivedAt: received,
        estimate: null,
        payload: {
          kind: "web_order", locale: "ja", pageLocale: "ja", contact: { name, email: "demo-web@example.com" }, consent: true, agreements: { terms: true, cancellation: true },
          campaign: { tier: "tier1", priceJpy: 6000 },
          webOrder: { template: "classic", business: name, industry: "音楽教室", phone: "", purpose: "生徒募集（デモ）", pages: "トップ・レッスン・講師紹介", materials: "partial", launch: "within3m", message: "", from: "sales", payment: "bank_transfer" },
        },
      },
    });
    const heldUntil = isoDateTime(new Date(today.getTime() + 5 * 86400000));
    webCampaign.slots.push({ id: "demo-slot-web", inquiryId: webInqId, receiptNo, name, tierId: "tier1", tierLabel: "第1期", priceJpy: 6000, status: "held", heldUntil, extended: false, isTest: false, createdAt: received });
    webCampaign.tiers[0].pending = 1;
    const answeredAt = isoDateTime(new Date(today.getTime() - 86400000));
    webQuestions.set(webInqId, {
      issued: true, tokenIssuedAt: received, answered: true, answers: wqDemoAnswers() as unknown as Record<string, unknown>, answeredAt, updatedAt: answeredAt, version: 1,
      slotStatus: "held", heldUntil, editable: true, unansweredWarning: false, reminderDue: false,
    });
    // 2 件目: まだ回答が無い申込（日程を決めるときの警告を確かめる）
    const web2 = "demo-inq-web2";
    const received2 = isoDateTime(new Date(today.getTime() - 86400000));
    const receipt2 = "SN-DEMO-WEB02";
    const name2 = "デモ整体院（デモ）";
    db.inquiries.push({
      id: web2, receiptNo: receipt2, kind: "web", receivedAt: received2, updatedAt: received2,
      requester: { name: name2, email: "demo-web2@example.com" }, subject: "ホームページ制作の申込",
      fields: [{ label: "デザイン", value: "Natural" }, { label: "業種", value: "整体院" }], body: "デザイン: Natural\n業種: 整体院",
      readState: "read", replyState: "replied", caseStatus: "new", internalMemo: "", attachments: [], source: "demo", questionsAnswered: false,
    });
    const heldUntil2 = isoDateTime(new Date(today.getTime() + 6 * 86400000));
    webCampaign.slots.push({ id: "demo-slot-web2", inquiryId: web2, receiptNo: receipt2, name: name2, tierId: "tier1", tierLabel: "第1期", priceJpy: 6000, status: "held", heldUntil: heldUntil2, extended: false, isTest: false, createdAt: received2 });
    webCampaign.tiers[0].pending = 2;
    webQuestions.set(web2, {
      issued: true, tokenIssuedAt: received2, answered: false, answers: null, version: 0,
      slotStatus: "held", heldUntil: heldUntil2, editable: true, unansweredWarning: true, reminderDue: false,
    });
  }

  // ホームページ制作の後払い（正式受付が済んだもの。データベースの private.web_pay_later と同じ）
  const webPayLater = (i: (typeof db.inquiries)[number]) => {
    const s = webCampaign.slots.find((x) => x.inquiryId === i.id);
    return i.kind === "web" && i.billing?.paymentMethod === "bank_transfer" && (s?.status === "confirmed" || s?.status === "consumed");
  };

  const demoQuestions = (inquiryId: string): WebQuestionsAdmin => {
    const inq = db.inquiries.find((i) => i.id === inquiryId);
    if (!inq) throw new Error("not_found");
    if (inq.kind !== "web") throw new Error("not_web_order");
    const slot = webCampaign.slots.find((x) => x.inquiryId === inquiryId);
    return (
      webQuestions.get(inquiryId) ?? {
        issued: false, answered: false, answers: null, version: 0, slotStatus: slot?.status, heldUntil: slot?.heldUntil,
        editable: slot?.status === "held", unansweredWarning: true, reminderDue: false,
      }
    );
  };

  const lessons = createDemoLessonRepo();
  let demoBank: BankAccount | null = { bankName: "デモ銀行", branchName: "本店", accountType: "普通", accountNumber: "0000000", accountHolder: "ストラウラ（デモ）" };
  // デモ用の「やること」の文言（本番はデータベースの next_action_rules）
  const rule = (code: string, ja: boolean): { title: string; steps: string[] } =>
    ({
      submission_new: ja ? { title: "新しい申込が届きました", steps: ["リンクを開き、申込の内容を確認する", "「返信文をつくる」で最初の返信を送る"] } : { title: "New request received", steps: ["Check the request and send the first reply"] },
      lesson_request_new: ja ? { title: "レッスンの予約申請が届きました", steps: ["日を選び、開始時刻を回して「確定する」"] } : { title: "Lesson booking request", steps: ["Confirm a day or ask to reschedule"] },
      lesson_request_unmatched: ja ? { title: "照合できない予約申請が届きました", steps: ["生徒につなぐか、対応を決める"] } : { title: "Unmatched booking request", steps: ["Link it to a student or decide what to do"] },
      payment_overdue: ja ? { title: "支払い期限を過ぎています", steps: ["入金の有無を確認し、案内し直すか取り消す"] } : { title: "Payment overdue", steps: ["Check the payment, then remind or cancel"] },
      delivery_due_soon: ja ? { title: "納期が近づいています", steps: ["納期と進み具合を確認する"] } : { title: "Delivery due soon", steps: ["Check progress and deliver"] },
      student_new: ja ? { title: "新規生徒の登録申請が届きました", steps: ["契約を入れて「承認して生徒番号を発行」"] } : { title: "New student sign-up", steps: ["Set the contract and approve"] },
      web_start_work: ja ? { title: "後払いで受け付けました。制作を始める連絡がまだです（ホームページ制作）", steps: ["返信の「作業開始」で、確認用のページを送る予定の日を送る"] } : { title: "Pay-later order accepted, start notice not sent (website production)", steps: ["Send the work-started email"] },
      web_bank_notice: ja ? { title: "振込先をまだ案内していません（ホームページ制作）", steps: ["返信の「銀行振込の案内」で、振込先とお支払いの期限を送る"] } : { title: "Bank details not sent yet (website production)", steps: ["Send the bank transfer details"] },
      score_comment_waiting: ja ? { title: "楽譜のページにコメントが届きました（確認待ち）", steps: ["コメントを読み、「載せる」か「隠す」を押す"] } : { title: "Score comments waiting for review", steps: ["Read them, then publish or hide each one"] },
      web_questions_answered: ja ? { title: "質問フォームの回答が届きました", steps: ["回答を読み、ヒアリングの日程を決めて連絡する"] } : { title: "Questionnaire answered", steps: ["Read the answers and schedule the hearing"] },
      web_questions_reminder: ja ? { title: "質問フォームが未回答のままです（3 日）", steps: ["リンクを出し直し、メールで回答をお願いする"] } : { title: "Questionnaire not answered (3 days)", steps: ["Reissue the link and send a reminder"] },
    })[code] ?? { title: code, steps: [] };
  return {
    kind: "demo",
    // Web・AI 顧問と広告枠（架空のデータ）
    ...createDemoAdvisory(today),
    lessons,

    listPrices: () => wait([...prices].sort((a, b) => a.service.localeCompare(b.service) || a.item.localeCompare(b.item) || b.effectiveFrom.localeCompare(a.effectiveFrom))),
    async addPrice(p) {
      const todayStr = isoDateTime(new Date()).slice(0, 10);
      if (p.effectiveFrom < todayStr) throw new Error("past_effective_date");
      const same = prices.find((x) => x.service === p.service && x.item === p.item && x.effectiveFrom === p.effectiveFrom);
      if (same && same.effectiveFrom <= todayStr) throw new Error("effective_today_locked");
      const row: PriceItem = { ...p, id: same?.id ?? nextId("demo-price"), createdAt: now() };
      if (same) Object.assign(same, row);
      else prices.push(row);
      return wait(row);
    },
    async confirmPrice(id, amount, currency, note) {
      const inq = db.inquiries.find((i) => i.id === id);
      if (!inq) throw new Error("not_found");
      if (payments.some((p) => p.inquiryId === id && p.purpose === "initial" && ["paid", "underpaid", "overpaid", "partially_refunded", "refunded", "disputed"].includes(p.status))) throw new Error("already_paid");
      for (const p of payments) if (p.inquiryId === id && p.purpose === "initial" && ["pending", "link_sent"].includes(p.status) && (p.amount !== amount || p.currency !== currency)) p.status = "cancelled";
      const previous = inq.billing?.confirmed?.amount;
      // データベースと同じ: 確定した通貨で料金区分を直し、日本以外は銀行振込からカードに戻す
      const b0 = inq.billing ?? {};
      inq.billing = { ...b0, region: currency === "JPY" ? "jp" : "intl", currency, paymentMethod: currency === "USD" && b0.paymentMethod === "bank_transfer" ? "card" : b0.paymentMethod, confirmed: { amount, currency, at: now() } };
      activities.push({ id: nextId("demo-act"), inquiryId: id, kind: previous == null ? "quote_sent" : "quote_changed", recordedAt: now(), note, amount, data: { currency, previous }, important: true });
      return wait(inq);
    },
    listPayments: (id) => wait(payments.filter((p) => p.inquiryId === id)),
    // デモにはファイルの保存先が無い
    attachmentUrl: async () => null,
    // デモ: Stripe には接続しない（リンクは見本の URL）
    async createCheckout(id) {
      const inq = db.inquiries.find((i) => i.id === id);
      const c = inq?.billing?.confirmed;
      if (!inq || !c) throw new Error("amount_not_confirmed");
      if (payments.some((p) => p.inquiryId === id && p.purpose === "initial" && ["paid", "overpaid", "partially_refunded", "disputed"].includes(p.status))) throw new Error("already_paid");
      if (inq.kind === "web" && payments.some((p) => p.inquiryId === id && p.purpose === "initial" && p.method === "bank_transfer" && ["pending", "link_sent", "underpaid"].includes(p.status))) throw new Error("open_bank_notice");
      for (const p of payments) if (p.inquiryId === id && p.method === "card" && ["pending", "link_sent"].includes(p.status)) p.status = "cancelled";
      const expiresAt = new Date(Date.now() + 23 * 3600 * 1000).toISOString();
      const pay: PaymentRecord = { id: nextId("demo-pay"), inquiryId: id, purpose: "initial", method: "card", currency: c.currency, amount: c.amount, status: "pending", refundedAmount: 0, checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_demo", expiresAt, createdAt: now() };
      payments.push(pay);
      if (["new", "scheduling", "quoted"].includes(inq.caseStatus)) inq.caseStatus = "awaiting_payment";
      return wait({ paymentId: pay.id, url: pay.checkoutUrl as string, expiresAt });
    },
    async cancelCheckout(paymentId) {
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay || pay.method !== "card" || !["pending", "link_sent"].includes(pay.status)) throw new Error("invalid_state");
      pay.status = "cancelled";
    },
    async createAdditionalCheckout(id, amount) {
      const inq = db.inquiries.find((i) => i.id === id);
      const c = inq?.billing?.confirmed;
      if (!inq || !c) throw new Error("amount_not_confirmed");
      if (!Number.isInteger(amount) || amount < 50) throw new Error("invalid_amount");
      const expiresAt = new Date(Date.now() + 23 * 3600 * 1000).toISOString();
      const pay: PaymentRecord = { id: nextId("demo-pay"), inquiryId: id, purpose: "additional", method: "card", currency: c.currency, amount, status: "pending", refundedAmount: 0, checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_demo_additional", expiresAt, createdAt: now() };
      payments.push(pay);
      return wait({ paymentId: pay.id, url: pay.checkoutUrl as string, expiresAt });
    },
    // デモでは Stripe の通知の代わりにすぐ記録する
    async refundCard(paymentId, _requestId, amount) {
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay || pay.method !== "card" || !["paid", "overpaid", "underpaid", "partially_refunded"].includes(pay.status)) throw new Error("invalid_state");
      const left = (pay.receivedAmount ?? pay.amount) - pay.refundedAmount;
      const a = amount ?? left;
      if (!Number.isInteger(a) || a < 1 || a > left) throw new Error("invalid_amount");
      pay.refundedAmount += a;
      pay.status = pay.refundedAmount >= (pay.receivedAmount ?? pay.amount) ? "refunded" : "partially_refunded";
      return wait({ amount: a });
    },
    testDataCounts: async () => wait({ submissions: 0, students: 0, requests: 0 }),
    deleteTestData: async () => wait({ submissions: 0, students: 0, requests: 0 }),
    // デモ: 設定の例（実際の Stripe には接続しない）
    async checkPayments() {
      return wait({
        items: [
          { id: "secret_key", status: "ok" as const, detail: "test" },
          { id: "publishable_key", status: "ng" as const, detail: "no_publishable_key" },
          { id: "webhook_secret", status: "ok" as const },
          { id: "account", status: "warn" as const, detail: "no_name" },
          { id: "intent_trial", status: "ok" as const },
          { id: "checkout_trial", status: "ok" as const },
          { id: "webhook_events", status: "ng" as const, detail: "payment_intent.succeeded, payment_intent.canceled" },
          { id: "webhook_endpoint", status: "ok" as const },
          { id: "bank_info", status: bankInfo ? ("ok" as const) : ("warn" as const) },
        ],
        recentFailures: [],
      });
    },
    // デモ: 架空の振込先（実在しない値）
    getBankAccount: async () => wait(demoBank),
    async setBankAccount(a) {
      demoBank = a;
      return wait(a);
    },
    async getBankInfo() {
      return wait(bankInfo);
    },
    // 銀行振込（データベースの関数と同じ規則。再送の判定は requestId）
    async recordBankNotice(id, requestId, note) {
      const inq = db.inquiries.find((i) => i.id === id);
      if (!inq) throw new Error("not_found");
      const c = inq.billing?.confirmed;
      if (!c) throw new Error("amount_not_confirmed");
      if (c.currency !== "JPY") throw new Error("bank_transfer_jp_only");
      if (payments.some((p) => p.inquiryId === id && p.purpose === "initial" && ["paid", "overpaid", "partially_refunded", "disputed"].includes(p.status))) throw new Error("already_paid");
      if (inq.kind === "web" && payments.some((p) => p.inquiryId === id && p.purpose === "initial" && p.method === "card" && ["pending", "link_sent"].includes(p.status))) throw new Error("open_card_link");
      const seen = seenRequests.has(requestId);
      seenRequests.add(requestId);
      let pay = payments.find((p) => p.inquiryId === id && p.method === "bank_transfer" && p.purpose === "initial" && ["pending", "link_sent", "underpaid"].includes(p.status) && p.amount === c.amount);
      if (seen && pay) return wait(pay);
      if (pay) {
        if (pay.status !== "underpaid") pay.status = "link_sent";
        pay.notifiedAt = now();
      } else {
        pay = { id: nextId("demo-pay"), inquiryId: id, purpose: "initial", method: "bank_transfer", currency: "JPY", amount: c.amount, status: "link_sent", refundedAmount: 0, notifiedAt: now(), note, createdAt: now() };
        payments.push(pay);
      }
      activities.push({ id: nextId("demo-act"), inquiryId: id, kind: "invoiced", recordedAt: now(), note, amount: c.amount, data: { method: "bank_transfer" }, important: true });
      inq.billing = { ...(inq.billing ?? {}), paymentMethod: "bank_transfer" };
      if (["new", "scheduling", "quoted"].includes(inq.caseStatus)) inq.caseStatus = "awaiting_payment";
      return wait(pay);
    },
    async recordBankReceipt(paymentId, amount, receivedOn, requestId, note) {
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay) throw new Error("not_found");
      if (pay.method !== "bank_transfer") throw new Error("not_bank_transfer");
      if (!(amount >= 1)) throw new Error("invalid_amount");
      // 本番の関数と同じく、日本時間の「今日」で比べる（世界標準時だと、日本の 0〜9 時に今日の着金を断ってしまう）
      if (receivedOn > new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)) throw new Error("invalid_date");
      if (seenRequests.has(requestId)) return wait(pay);
      seenRequests.add(requestId);
      const total = (pay.receivedAmount ?? 0) + amount;
      pay.receivedAmount = total;
      pay.status = total === pay.amount ? "paid" : total < pay.amount ? "underpaid" : "overpaid";
      pay.paidAt = `${receivedOn}T00:00:00+09:00`;
      if (note) pay.note = [pay.note, note].filter(Boolean).join(" / ");
      activities.push({ id: nextId("demo-act"), inquiryId: pay.inquiryId, kind: "paid", occurredAt: pay.paidAt, recordedAt: now(), note, amount, data: { method: "bank_transfer" }, important: true });
      const inq = db.inquiries.find((i) => i.id === pay.inquiryId);
      if (inq && (pay.status === "paid" || pay.status === "overpaid") && ["new", "scheduling", "quoted", "awaiting_payment"].includes(inq.caseStatus)) inq.caseStatus = "paid";
      return wait(pay);
    },
    async recordBankRefund(paymentId, amount, requestId, note) {
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay) throw new Error("not_found");
      const received = pay.receivedAmount ?? 0;
      if (!(amount >= 1) || pay.refundedAmount + amount > received) throw new Error("invalid_amount");
      if (seenRequests.has(requestId)) return wait(pay);
      seenRequests.add(requestId);
      pay.refundedAmount += amount;
      const left = received - pay.refundedAmount;
      pay.status = left <= 0 ? "refunded" : pay.status === "overpaid" && left === pay.amount ? "paid" : pay.status === "overpaid" && left > pay.amount ? "overpaid" : "partially_refunded";
      activities.push({ id: nextId("demo-act"), inquiryId: pay.inquiryId, kind: "refunded", recordedAt: now(), note, amount, data: { method: "bank_transfer" }, important: true });
      return wait(pay);
    },
    async cancelPayment(paymentId, note) {
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay || !["pending", "link_sent"].includes(pay.status)) throw new Error("invalid_state");
      pay.status = "cancelled";
      if (note) pay.note = [pay.note, note].filter(Boolean).join(" / ");
      return wait(pay);
    },

    listInquiries: (box) =>
      wait(
        [...db.inquiries]
          .filter((i) => (box === "trash" ? !!i.trashedAt : box === "archive" ? !i.trashedAt && !!i.archivedAt : box === "active" ? !i.trashedAt && !i.archivedAt : !i.trashedAt))
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)),
      ),
    getInquiry: (id) => wait(db.inquiries.find((i) => i.id === id) ?? null),
    async updateInquiry(id, patch: InquiryPatch, note) {
      const inq = db.inquiries.find((i) => i.id === id);
      if (!inq) throw new Error("not_found");
      // データベースと同じ制約: 確定金額がある案件は、入金確認前に「入金済み」「対応中」にできない（ホームページ制作の後払いは「対応中」だけできる）
      const c = inq.billing?.confirmed;
      if (patch.caseStatus && patch.caseStatus !== inq.caseStatus && (patch.caseStatus === "paid" || patch.caseStatus === "in_progress") && c && paidTotal(id, c.currency) < c.amount && !(patch.caseStatus === "in_progress" && webPayLater(inq))) {
        throw new Error("payment_required");
      }
      if (patch.caseStatus && patch.caseStatus !== inq.caseStatus) {
        db.statusHistory.push({ id: nextId("demo-h"), inquiryId: id, from: inq.caseStatus, to: patch.caseStatus, note, changedAt: now(), changedBy: "demo-admin" });
        db.auditLog.unshift({ id: nextId("demo-a"), at: now(), actor: "demo-admin", action: "inquiry.status_changed", target: id, detail: `${inq.caseStatus} → ${patch.caseStatus}` });
      }
      Object.assign(inq, patch, { updatedAt: now() });
      return wait(inq);
    },
    listMessages: (inquiryId) => wait(db.messages.filter((m) => m.inquiryId === inquiryId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
    async saveDraft(inquiryId, draft) {
      const existing = db.messages.find((m) => m.inquiryId === inquiryId && m.status === "draft");
      if (existing) Object.assign(existing, draft, { createdAt: now() });
      const msg: InquiryMessage = existing ?? { id: nextId("demo-msg"), inquiryId, direction: "outbound", status: "draft", createdAt: now(), ...draft };
      if (!existing) db.messages.push(msg);
      return wait(msg);
    },
    async sendReply(inquiryId, draft) {
      // 送信サービス未接続: 送ったことにはしない（履歴に「未接続」として残す）
      db.messages = db.messages.filter((m) => !(m.inquiryId === inquiryId && m.status === "draft"));
      const msg: InquiryMessage = { id: nextId("demo-msg"), inquiryId, direction: "outbound", status: "not_connected", createdAt: now(), ...draft };
      db.messages.push(msg);
      return wait(msg);
    },
    listStatusHistory: (inquiryId) => wait(db.statusHistory.filter((h) => h.inquiryId === inquiryId)),
    getReplyDraft: (id) => wait(drafts.get(id) ?? null),
    async saveReplyDraft(id, draft) {
      drafts.set(id, { ...draft, updatedAt: now() });
      await wait(null);
    },
    // デモ: 送ったことにする（本当には送らない。画面の確認用）
    replyMailReady: () => wait(true),
    sendReplyMail: () => wait({ status: "sent" as const }),
    async addActivity(id, a) {
      if (activities.some((x) => x.data.requestId === a.requestId)) return;
      const important = ["quote_sent", "quote_changed", "booked", "invoiced", "paid", "refunded", "completed", "cancelled"].includes(a.kind);
      activities.push({ id: nextId("demo-act"), inquiryId: id, kind: a.kind, occurredAt: a.occurredAt, recordedAt: now(), note: a.note, amount: a.amount, data: { ...a.data, requestId: a.requestId }, important });
      const inq = db.inquiries.find((i) => i.id === id);
      if (inq && ["reply_sent", "email", "line", "phone"].includes(a.kind)) inq.replyState = "replied";
      if (a.kind === "reply_sent") drafts.delete(id);
      await wait(null);
    },
    listActivities: (id) => wait(activities.filter((x) => x.inquiryId === id)),
    async archiveInquiry(id, on) {
      const i = db.inquiries.find((x) => x.id === id);
      if (i) i.archivedAt = on ? new Date().toISOString() : undefined;
      await wait(null);
    },
    async trashInquiry(id, on) {
      const i = db.inquiries.find((x) => x.id === id);
      if (i) i.trashedAt = on ? new Date().toISOString() : undefined;
      await wait(null);
    },
    async deleteInquiry(id) {
      // データベースと同じ制約: ゴミ箱の中・支払いの記録が無いものだけ
      const i = db.inquiries.find((x) => x.id === id);
      if (!i?.trashedAt) throw new Error("not_in_trash");
      if (payments.some((p) => p.inquiryId === id)) throw new Error("has_payments");
      db.inquiries = db.inquiries.filter((i) => i.id !== id);
      db.statusHistory = db.statusHistory.filter((h) => h.inquiryId !== id);
      db.messages = db.messages.filter((m) => m.inquiryId !== id);
      await wait(null);
    },
    listTemplates: () => wait(db.templates),

    // 演奏動画: デモでは YouTube につながないので、架空の動画は作らない（空の一覧。操作はメモリの中だけ）
    listWorkVideos: () => wait({ rows: workVideos, today: null }),
    async setWorkVideo(workId, action, videoId) {
      let r = workVideos.find((x) => x.workId === workId);
      if (!r) {
        r = { workId, sourceFlags: [], backups: [], blocked: false, blockedVideoIds: [] };
        workVideos.push(r);
      }
      if (action === "pin" && videoId) r.pinnedVideoId = videoId;
      if (action === "unpin" || action === "block_current") {
        if (action === "block_current" && r.pinnedVideoId) r.blockedVideoIds.push(r.pinnedVideoId);
        r.pinnedVideoId = undefined;
      }
      if (action === "disable") r.blocked = true;
      if (action === "enable") r.blocked = false;
      r.shown = r.blocked || !r.pinnedVideoId ? undefined : { videoId: r.pinnedVideoId };
      await wait(null);
    },

    listScoreReactions: () =>
      wait({
        ...reactions,
        counts: { pending: 0, published: 0, hidden: 0, ...Object.fromEntries((["pending", "published", "hidden"] as const).map((k) => [k, reactions.comments.filter((c) => c.status === k).length])) },
      }),
    async setScoreComment(id, action) {
      if (action === "delete") reactions.comments = reactions.comments.filter((c) => c.id !== id);
      else reactions.comments = reactions.comments.map((c) => (c.id === id ? { ...c, status: action === "publish" ? ("published" as const) : ("hidden" as const) } : c));
      await wait(null);
    },
    async setScoreCommentMode(mode) {
      reactions.mode = mode;
      await wait(null);
    },

    getWebCampaign: () => wait(webCampaign),
    async setWebCampaignStatus(status, note) {
      if (webCampaign.status !== status) webCampaign.events.unshift({ action: "status", data: { from: webCampaign.status, to: status }, note, createdAt: now() });
      webCampaign.status = status;
      await wait(null);
    },
    async setWebTierCapacity(tierId, capacity, note) {
      const t = webCampaign.tiers.find((x) => x.id === tierId && x.active);
      if (!t || t.capacity == null) throw new Error("invalid_capacity");
      if (capacity < t.confirmed + t.pending) throw new Error("below_used");
      webCampaign.events.unshift({ action: "capacity", data: { tier: tierId, from: t.capacity, to: capacity }, note, createdAt: now() });
      t.capacity = capacity;
      await wait(null);
    },
    async setWebRegularPrice(priceJpy, note) {
      const old = webCampaign.tiers.find((x) => x.active && x.capacity == null);
      if (!old || !Number.isInteger(priceJpy) || priceJpy < 1) throw new Error("invalid_amount");
      if (old.priceJpy === priceJpy) return;
      old.active = false;
      old.closedAt = now();
      const id = nextId("regular");
      webCampaign.tiers.push({ ...old, id, priceJpy, active: true, closedAt: undefined, confirmed: 0, pending: 0 });
      webCampaign.events.unshift({ action: "price", data: { from_tier: old.id, to_tier: id, from: old.priceJpy, to: priceJpy }, note, createdAt: now() });
      await wait(null);
    },
    getWebSlot: (inquiryId) => wait(webCampaign.slots.find((x) => x.inquiryId === inquiryId) ?? null),
    extendWebSlot: async () => {
      throw new Error("not_found");
    },
    setWebSlotStatus: async () => {
      throw new Error("not_found");
    },
    async confirmWebScope(slotId) {
      const s = webCampaign.slots.find((x) => x.id === slotId);
      const inq = s && db.inquiries.find((i) => i.id === s.inquiryId);
      if (!s || !inq) throw new Error("not_found");
      if (s.status !== "held") throw new Error("invalid_state");
      inq.billing = { ...(inq.billing ?? {}), region: "jp", currency: "JPY", confirmed: { amount: s.priceJpy, currency: "JPY", at: now() } };
      inq.updatedAt = now();
      await wait(null);
    },
    // データベースの admin_web_slot_accept_bank と同じ: 範囲の確認のあと、使える決済リンクが無いときだけ
    async acceptWebBank(slotId) {
      const s = webCampaign.slots.find((x) => x.id === slotId);
      const inq = s && db.inquiries.find((i) => i.id === s.inquiryId);
      if (!s || !inq) throw new Error("not_found");
      if (s.status !== "held") throw new Error("invalid_state");
      if (!inq.billing?.confirmed) throw new Error("amount_not_confirmed");
      if (payments.some((p) => p.inquiryId === inq.id && p.purpose === "initial" && p.method === "card" && ["pending", "link_sent"].includes(p.status))) throw new Error("open_card_link");
      s.status = "confirmed";
      // 質問フォームは、正式受付になると読むだけになる（本番と同じ）
      const q = webQuestions.get(inq.id);
      if (q) webQuestions.set(inq.id, { ...q, slotStatus: "confirmed", editable: false });
      inq.billing = { ...inq.billing, paymentMethod: "bank_transfer" };
      // カードから変えた案件: 入金待ちとカードの期限を外す（本番の admin_web_slot_accept_bank と同じ）
      if (inq.caseStatus === "awaiting_payment") inq.caseStatus = "quoted";
      if (inq.payment) inq.payment = { ...inq.payment, status: "unbilled", dueDate: undefined, dueTime: undefined };
      inq.updatedAt = now();
      activities.push({ id: nextId("demo-act"), inquiryId: inq.id, kind: "other", recordedAt: now(), note: "銀行振込（後払い）で正式受付", amount: s.priceJpy, data: { method: "bank_transfer" }, important: true });
      await wait(null);
    },
    getWebQuestions: async (inquiryId) => wait(demoQuestions(inquiryId)),
    async reissueWebQuestions(inquiryId, keyHash) {
      if (!/^[0-9a-f]{64}$/.test(keyHash)) throw new Error("invalid_hash");
      const cur = demoQuestions(inquiryId);
      if (cur.slotStatus !== "held" && cur.slotStatus !== "confirmed") throw new Error("invalid_state");
      // デモでは合言葉のハッシュも保存しない（画面の流れだけを確かめる）
      webQuestions.set(inquiryId, { ...cur, issued: true, tokenIssuedAt: now(), reminderDue: false });
      activities.push({ id: nextId("demo-act"), inquiryId, kind: "other", recordedAt: now(), note: "事前の質問フォームのリンクを出し直しました（直前のリンクも使えます）", data: {}, important: false });
      await wait(null);
    },
    listTeacherApplications: () => wait([...db.teacherApplications].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))),
    async deleteTeacher(id) {
      db.teacherApplications = db.teacherApplications.filter((a) => a.id !== id);
      await wait(null);
    },
    async setTeacherStatus(id, status: TeacherApplicationStatus, note) {
      const app = db.teacherApplications.find((a) => a.id === id);
      if (!app) throw new Error("not_found");
      db.auditLog.unshift({ id: nextId("demo-a"), at: now(), actor: "demo-admin", action: `teacher.${status}`, target: id, detail: note });
      app.status = status;
      app.updatedAt = now();
      if (note) app.private.reviewerNote = note;
      return wait(app);
    },

    // 講師ディレクトリ（決定 0014）。デモでは記録だけ残す
    async applyTeacherPending(teacherId) {
      const app = db.teacherApplications.find((a) => a.directory?.id === teacherId);
      if (app?.directory?.pending) {
        app.profile = app.directory.pending;
        app.directory = { ...app.directory, pending: undefined, contentReview: "none" };
      }
      await wait(null);
    },
    async discardTeacherPending(teacherId) {
      const app = db.teacherApplications.find((a) => a.directory?.id === teacherId);
      if (app?.directory) app.directory = { ...app.directory, pending: undefined, contentReview: "none" };
      await wait(null);
    },
    async setTeacherPhoto(teacherId, decision) {
      const app = db.teacherApplications.find((a) => a.directory?.id === teacherId);
      if (app?.directory) app.directory = { ...app.directory, photoReview: decision === "remove" ? app.directory.photoReview : decision === "approved" ? "none" : "rejected" };
      await wait(null);
    },
    async setTeacherVerification(teacherId, value) {
      const app = db.teacherApplications.find((a) => a.directory?.id === teacherId);
      if (app?.directory) app.directory = { ...app.directory, verification: value };
      await wait(null);
    },
    recheckTeacher: async () => {
      await wait(null);
    },
    async setTeacherDocs(teacherId, value) {
      const app = db.teacherApplications.find((a) => a.directory?.id === teacherId);
      if (app?.directory) app.directory = { ...app.directory, docStatus: value };
      await wait(null);
    },
    // 掲載のスイッチ（デモ）: 止めた状態から始める。掲載待ちは確かめ済みで公開の状態の講師の数
    getTeacherDirectory: () => wait(demoDirectoryState()),
    async setTeacherListing(open) {
      db.teacherListingOpen = open;
      return wait(demoDirectoryState());
    },
    teacherPhotoPreviewUrl: async () => {
      throw new Error("not_connected");
    },

    revenue: createDemoRevenueRepo(),

    listAnalytics: (fromISO, toISO) => wait(demoAnalytics(fromISO, toISO)),
    // 撮影・確認用: URL に ?demo_ga=1 を付けたときだけ「GA4 につながった」デモにする（販売ページの流れの表を見るため）
    analyticsConnected: () => wait(demoGaConnected()),
    trafficTotals: (fromISO, toISO) => wait(demoTraffic(fromISO, toISO)),
    // 期間の訪問者の数に合わせて、架空の割合で分ける
    trafficBreakdown: (kind, fromISO = "", toISO = "9999") => {
      const base = kind === "referrer" ? db.referrers : kind === "device" ? db.devices : db.countries;
      const all = base.reduce((a, b) => a + b.value, 0);
      const { visitors } = demoTraffic(fromISO, toISO);
      return wait(base.map((b) => ({ label: b.label, value: Math.round((b.value / all) * visitors) })));
    },
    // デモは GA4 につながっていないので null。?demo_ga=1 のときだけ、デモの架空の数字を出す
    salesFunnel: () => wait(demoGaConnected() ? db.salesFunnel : null),

    listCalendarEvents: () => wait(db.calendar),
    async listNextActions(locale) {
      const ja = locale !== "en";
      const out: NextAction[] = [];
      for (const i of db.inquiries) {
        if (i.trashedAt || i.archivedAt || i.caseStatus === "completed" || i.caseStatus === "cancelled") continue;
        if (i.readState !== "unread" && i.replyState !== "unreplied") continue;
        out.push({ code: "submission_new", urgent: false, ...rule("submission_new", ja), name: i.requester.name, ref: i.receiptNo, path: `/admin/inquiries/detail/?id=${i.id}`, since: i.receivedAt, isTest: false });
      }
      const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const soon = new Date(Date.now() + 9 * 3600e3 + 2 * 86400e3).toISOString().slice(0, 10);
      for (const i of db.inquiries) {
        if (i.trashedAt || i.archivedAt || ["completed", "cancelled"].includes(i.caseStatus)) continue;
        const base = { name: i.requester.name, ref: i.receiptNo, path: `/admin/inquiries/detail/?id=${i.id}`, isTest: false };
        if (i.payment?.dueDate && i.payment.dueDate < today && i.payment.status !== "paid") out.push({ code: "payment_overdue", urgent: false, ...rule("payment_overdue", ja), ...base, since: i.payment.dueDate });
        if (i.dueDate && i.dueDate <= soon && i.caseStatus !== "delivered") out.push({ code: "delivery_due_soon", urgent: i.dueDate < today, ...rule("delivery_due_soon", ja), ...base, since: i.dueDate });
      }
      const [reqs, studs] = await Promise.all([lessons.listRequests(), lessons.listStudents()]);
      for (const r of reqs) {
        if (r.status !== "pending" && r.status !== "unmatched") continue;
        const code = r.status === "unmatched" ? "lesson_request_unmatched" : "lesson_request_new";
        // 承認待ちの生徒の申請は、まずその生徒のページへ（本番の listNextActions と同じ）
        const pendingStudent = r.studentId && studs.some((st) => st.id === r.studentId && st.status === "pending");
        out.push({ code, urgent: false, ...rule(code, ja), name: r.studentName ?? r.enteredName, ref: r.requestNo, path: pendingStudent ? `/admin/students/detail/?id=${r.studentId}` : `/admin/lessons/detail/?id=${r.id}`, since: r.createdAt, isTest: false });
      }
      // ホームページ制作: 質問フォームの回答が届いた（日程が決まる前）
      for (const i of db.inquiries) {
        if (i.kind !== "web" || i.trashedAt || i.archivedAt || !["new", "scheduling"].includes(i.caseStatus)) continue;
        const q = webQuestions.get(i.id);
        if (q?.answered && q.answeredAt) out.push({ code: "web_questions_answered", urgent: false, ...rule("web_questions_answered", ja), name: i.requester.name, ref: i.receiptNo, path: `/admin/inquiries/detail/?id=${i.id}`, since: q.answeredAt, isTest: false });
      }
      // ホームページ制作の後払い: 正式受付にしたのに、制作を始めていない
      for (const i of db.inquiries) {
        if (i.trashedAt || i.archivedAt || !["new", "scheduling", "quoted", "booked"].includes(i.caseStatus) || i.readState === "unread" || i.replyState === "unreplied" || !webPayLater(i)) continue;
        out.push({ code: "web_start_work", urgent: false, ...rule("web_start_work", ja), name: i.requester.name, ref: i.receiptNo, path: `/admin/inquiries/detail/?id=${i.id}`, since: i.updatedAt, isTest: false });
      }
      // ホームページ制作の後払い: 納品したのに、振込先をまだ案内していない
      for (const i of db.inquiries) {
        if (i.trashedAt || i.archivedAt || !["delivered", "completed"].includes(i.caseStatus) || !webPayLater(i)) continue;
        if (payments.some((p) => p.inquiryId === i.id && p.purpose === "initial" && !["cancelled", "expired", "failed"].includes(p.status))) continue;
        out.push({ code: "web_bank_notice", urgent: false, ...rule("web_bank_notice", ja), name: i.requester.name, ref: i.receiptNo, path: `/admin/inquiries/detail/?id=${i.id}`, since: i.updatedAt, isTest: false });
      }
      // 楽譜のコメント: 何件あっても 1 行にまとめる（本番の admin_next_actions と同じ）
      const waiting = reactions.comments.filter((c) => c.status === "pending").map((c) => c.createdAt).sort();
      if (waiting.length) out.push({ code: "score_comment_waiting", urgent: false, ...rule("score_comment_waiting", ja), name: null, ref: String(waiting.length), path: "/admin/reactions/", since: waiting[0], isTest: false });
      for (const st of studs) if (st.status === "pending") out.push({ code: "student_new", urgent: false, ...rule("student_new", ja), name: st.fullName, ref: null, path: `/admin/students/detail/?id=${st.id}`, since: st.createdAt, isTest: false });
      return wait(out.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.since.localeCompare(b.since)));
    },
    dispatchNotifications: async () => undefined,

    listNotifications: () => wait([...db.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    getNotificationSettings: () => wait({ email: "", settings: db.notificationSettings }),
    async saveNotificationSettings(settings) {
      db.notificationSettings = settings;
      await wait(null);
    },

    getPdfPolicy: () => wait(db.pdfPolicy),
    async savePdfPolicy(policy: PdfAccessPolicy) {
      db.auditLog.unshift({ id: nextId("demo-a"), at: now(), actor: "demo-admin", action: "pdf.policy_changed", detail: `mode: ${db.pdfPolicy.mode} → ${policy.mode}` });
      db.pdfPolicy = { ...policy, updatedAt: now() };
      return wait(db.pdfPolicy);
    },
    listPdfEvents: () => wait(db.pdfEvents),
    listSuspiciousClients: () => wait(db.suspicious),
    async setClientState(clientHash, state: SuspiciousClient["state"]) {
      const c = db.suspicious.find((s) => s.clientHash === clientHash);
      if (c) c.state = state;
      await wait(null);
    },
    listPdfGrants: () => wait(db.pdfGrants),
    async saveGrant(grant) {
      const g: PdfAccessGrant = { ...grant, id: nextId("demo-g"), createdAt: now(), status: "active" };
      db.pdfGrants.unshift(g);
      return wait(g);
    },
    async revokeGrant(id) {
      const g = db.pdfGrants.find((x) => x.id === id);
      if (g) g.status = "revoked";
      await wait(null);
    },

    listAuditLog: () => wait(db.auditLog),

    async getAdReport(fromISO, toISO) {
      const daily = db.adDaily.filter((d) => d.date >= fromISO && d.date <= toISO);
      const sum = (f: (d: (typeof daily)[number]) => number) => daily.reduce((a, d) => a + f(d), 0);
      const total = { e: sum((d) => d.estimatedEarnings), i: sum((d) => d.impressions), p: sum((d) => d.adsensePageviews) };
      // ページ別は作品ページの PV の比率で按分（デモ用の作り方）
      const weights = [0.42, 0.33, 0.25];
      const byPage = db.adPages.map((path, k) => ({
        key: path,
        label: path,
        estimatedEarnings: Math.round(total.e * weights[k]),
        impressions: Math.round(total.i * weights[k]),
        adsensePageviews: Math.round(total.p * weights[k]),
      }));
      return wait({ launchDate: db.adLaunchDate, daily, byUnit: [{ key: "work-after-downloads", label: "work-after-downloads", estimatedEarnings: total.e, impressions: total.i, adsensePageviews: total.p }], byPage });
    },
    siteDaily: (fromISO, toISO) => wait(db.siteDaily.filter((d) => d.date >= fromISO && d.date <= toISO)),
    getAdSettings: () => wait(db.adSettings),
    async saveAdSettings(settings) {
      db.auditLog.unshift({ id: nextId("demo-a"), at: now(), actor: "demo-admin", action: "ads.settings_changed", detail: `adsense: ${settings.adsenseEnabled ? "on" : "off"}, amazon: ${settings.amazonEnabled ? "on" : "off"}` });
      db.adSettings = { ...settings, updatedAt: now() };
      return wait(db.adSettings);
    },
  };
}
