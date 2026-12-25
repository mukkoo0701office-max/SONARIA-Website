"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate, fmtMoney, fmtNumber } from "../i18n";
import { caseStatuses, type InquiryPatch } from "../repository";
import { caseTone } from "../theme";
import type { CaseStatus, Inquiry, InquiryMessage, PaymentStatus } from "../types";
import ActivityTimeline from "./reply/ActivityTimeline";
import PaymentPanel from "./payments/PaymentPanel";
import { WebSlotPanel } from "./payments/WebCampaign";
import { useWebQuestionsUnanswered, WebQuestionsPanel, WebQuestionsScheduleWarning } from "./payments/WebQuestions";
import ReplyComposer from "./reply/ReplyComposer";
import DeleteDialog from "../DeleteDialog";
import type { Purpose } from "../replies/engine";
import SubmissionContent from "./reply/SubmissionContent";
import { ActionBar, adminRoutes, BackButton, Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, Field, inputClass, jumpTo, LoadState, Modal, NotConnected, PageTitle } from "../ui";

const paymentStatuses: PaymentStatus[] = ["none", "unbilled", "billed", "paid", "overdue", "refunded"];
const toLocalInput = (iso?: string) => (iso ? iso.slice(0, 16) : "");
const fromLocalInput = (v: string) => (v ? `${v}:00+09:00` : undefined);

export default function InquiryDetailView() {
  const { t, locale, repo } = useAdmin();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => setId(new URLSearchParams(window.location.search).get("id")), []);

  const data = useAdminData(
    async (r) => {
      if (!id) return null;
      const [inquiry, messages, history, templates, activities] = await Promise.all([r.getInquiry(id), r.listMessages(id), r.listStatusHistory(id), r.listTemplates(), r.listActivities(id)]);
      // 開いたら既読にする
      if (inquiry && inquiry.readState === "unread") await r.updateInquiry(id, { readState: "read" });
      return inquiry ? { inquiry: { ...inquiry, readState: "read" as const }, messages, history, templates, activities } : null;
    },
    [id],
  );

  const inq = data.data?.inquiry;
  // 運指・運弓・録音・演奏依頼は「料金・お支払い」で金額と決済を管理する（レッスンは従来の項目のまま）
  const billedOnline = !!inq && (inq.kind === "bowing" || inq.kind === "recording" || inq.kind === "performance" || inq.kind === "web");
  const [form, setForm] = useState<InquiryPatch & { note: string }>({ note: "" });
  // ホームページ制作: 事前の質問フォームが未回答のまま、日程にあたる状態（日程調整中・予約確定）を選ぶ／実施日時を入れると警告する（止めない。決定 0018 #3）
  const wqUnanswered = useWebQuestionsUnanswered({ id: inq?.id ?? "", kind: inq?.kind ?? "general" });
  const warnStatus = wqUnanswered && !!inq && form.caseStatus !== inq.caseStatus && (form.caseStatus === "scheduling" || form.caseStatus === "booked");
  const warnSchedule = wqUnanswered && !!inq && !!form.scheduledAt && form.scheduledAt !== inq.scheduledAt;
  const [flash, setFlash] = useState<string | null>(null);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [preview, setPreview] = useState(false);
  const [sendResult, setSendResult] = useState<InquiryMessage | null>(null);
  // 「次にやること」から返信の目的を選んで開く（作業開始・納品の連絡）
  const [replyRequest, setReplyRequest] = useState<{ purpose: Purpose; n: number } | undefined>(undefined);
  // 整理: アーカイブ・ゴミ箱は 1 タップ（元に戻せる）。完全削除だけ確認の画面（受付番号の入力）
  const router = useRouter();
  const [removeMode, setRemoveMode] = useState<"delete" | null>(null);
  // 削除（ゴミ箱へ。2026-12-01: 削除 →「本当に削除しますか？」→「削除する」。ゴミ箱から戻せる）
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [organizeBusy, setOrganizeBusy] = useState(false);
  const pays = useAdminData((r) => (id ? r.listPayments(id) : Promise.resolve([])), [id]);
  // ホームページ制作の枠。正式受付（confirmed）か納品済み（consumed）になってから、振込の案内と制作開始を勧める
  const webSlot = useAdminData((r) => (inq?.kind === "web" ? r.getWebSlot(inq.id) : Promise.resolve(null)), [inq?.id, inq?.kind, inq?.updatedAt]);
  const webAccepted = webSlot.data?.status === "confirmed" || webSlot.data?.status === "consumed";
  // ホームページ制作: まだ払われていない請求。カードと振込の両方を同時に案内しない（二重払いを防ぐ。データベースでも断る）
  const cardUnpaid = (pays.data ?? []).some((p) => p.purpose === "initial" && p.method === "card" && ["pending", "link_sent"].includes(p.status));
  const bankUnpaid = (pays.data ?? []).some((p) => p.purpose === "initial" && p.method === "bank_transfer" && ["pending", "link_sent", "underpaid"].includes(p.status));
  // 支払い・枠・返信を記録したあと: 案件・支払い・枠をまとめて読み直す（「次にやること」が古いまま残らないように）
  const reloadCase = () => {
    data.reload();
    pays.reload();
    webSlot.reload();
  };
  // 同じメールアドレスの過去の案件（名前では結び付けない。誤った名寄せを避ける）
  const others = useAdminData((r) => r.listInquiries(), []);
  // 同じメールアドレスの生徒・講師（名前の下から、その人の画面へ飛ぶため。2026-12-21）
  const people = useAdminData(
    async (r) => {
      const [students, teachers] = await Promise.all([r.lessons.listStudents().catch(() => []), r.listTeacherApplications().catch(() => [])]);
      return { students, teachers };
    },
    [],
  );
  const hasPayments = (pays.data?.length ?? 0) > 0;
  async function organize(action: "archive" | "unarchive" | "trash" | "restore") {
    if (!repo || !inq) return;
    setOrganizeBusy(true);
    setRemoveError(false);
    try {
      if (action === "archive" || action === "unarchive") await repo.archiveInquiry(inq.id, action === "archive");
      else await repo.trashInquiry(inq.id, action === "trash");
      data.reload();
    } catch {
      setRemoveError(true);
    } finally {
      setOrganizeBusy(false);
    }
  }
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState(false);

  async function doRemove() {
    if (!repo || !inq || !removeMode) return;
    setRemoveBusy(true);
    setRemoveError(false);
    try {
      await repo.deleteInquiry(inq.id);
      router.replace(`${adminRoutes.inquiries}?box=trash`);
    } catch {
      setRemoveError(true);
      setRemoveBusy(false);
    }
  }

  // 読み直しても、保存前に書き換えた欄はそのまま残す（返信の記録などで読み直すと消えていた。2026-12-21）
  const lastInq = useRef<{ id: string; vals: InquiryPatch } | null>(null);
  useEffect(() => {
    if (!inq) return;
    const vals: InquiryPatch = { caseStatus: inq.caseStatus, quote: inq.quote, payment: inq.payment, scheduledAt: inq.scheduledAt, dueDate: inq.dueDate, internalMemo: inq.internalMemo };
    const prev = lastInq.current;
    lastInq.current = { id: inq.id, vals };
    if (!prev || prev.id !== inq.id) setForm({ ...vals, note: "" });
    else
      setForm((f) => {
        const next: InquiryPatch & { note: string } = { ...f };
        for (const k of Object.keys(vals) as (keyof InquiryPatch)[]) {
          // 前の値のままの欄だけ新しい値にする（書き換えた欄は残す）
          if (JSON.stringify(f[k]) === JSON.stringify(prev.vals[k])) (next as Record<string, unknown>)[k] = vals[k];
        }
        return next;
      });
    const draft = data.data?.messages.find((m) => m.status === "draft");
    setSubject(draft?.subject ?? "");
    setBody(draft?.body ?? "");
  }, [inq, data.data]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(timer);
  }, [flash]);

  if (!id && data.status !== "loading") return <p>{t.detail.notFound}</p>;

  const money = (n?: number) => (n === undefined ? "—" : fmtMoney(n, locale, inq?.quote?.currency ?? "JPY"));

  function applyTemplate(tid: string) {
    setTemplateId(tid);
    const tpl = data.data?.templates.find((x) => x.id === tid);
    if (!tpl || !inq) return;
    const fill = (s: string) => s.replaceAll("{name}", inq.requester.name).replaceAll("{amount}", money(form.quote?.confirmedAmount ?? form.quote?.amount));
    setSubject(fill(tpl.subject[locale]));
    setBody(fill(tpl.body[locale]));
  }

  async function saveCase(extra?: Partial<InquiryPatch>) {
    if (!repo || !inq) return;
    const { note, ...patch } = { ...form, ...extra };
    setCaseError(null);
    try {
      await repo.updateInquiry(inq.id, patch, note || undefined);
    } catch (e) {
      // 入金確認前は「入金済み」「対応中」にできない（データベースの制約）
      setCaseError(e instanceof Error && e.message.includes("payment_required") ? t.pay.paymentRequired : t.pay.errorGeneric);
      return;
    }
    // 保存したら欄を読み直した値で作り直す（変更メモも空に。同じメモが二度入らないように）
    lastInq.current = null;
    setFlash(t.common.saved);
    data.reload();
  }

  async function saveDraft() {
    if (!repo || !inq) return;
    await repo.saveDraft(inq.id, { subject, body, templateId: templateId || undefined });
    setFlash(t.detail.draftSaved);
    data.reload();
  }

  async function send() {
    if (!repo || !inq) return;
    const msg = await repo.sendReply(inq.id, { subject, body, templateId: templateId || undefined });
    setSendResult(msg);
    setPreview(false);
    // 送信できていないので「返信済み」にはしない（status が sent のときだけ更新する）
    if (msg.status === "sent") await repo.updateInquiry(inq.id, { replyState: "replied" });
    setSubject("");
    setBody("");
    data.reload();
  }

  const setQuote = (patch: Partial<NonNullable<Inquiry["quote"]>>) => setForm((f) => ({ ...f, quote: { amount: 0, currency: "JPY", ...f.quote, ...patch } }));
  const setPayment = (patch: Partial<NonNullable<Inquiry["payment"]>>) => setForm((f) => ({ ...f, payment: { status: "none", ...f.payment, ...patch } }));
  const num = (v: string) => (v === "" ? undefined : Math.max(0, Math.round(Number(v))));

  // 次にやること（1 つだけ）。要点カードの最下段と、下に固定の操作バーで同じものを出す（判定は 1 か所）
  type Step = { label: string; run?: () => void };
  const openReply = (purpose?: Purpose) => {
    if (purpose) setReplyRequest({ purpose, n: Date.now() });
    window.setTimeout(() => jumpTo(inq?.raw ? "r-body" : "d-body", inq?.raw ? "#r-body" : "#d-body"), purpose ? 50 : 0);
  };
  const openBank = (paymentId: string, tries = 10) => {
    // 料金の欄の「着金を記録」を開き、金額の欄へ（金額は残りの額・着金日は今日が入っている）
    const el = document.getElementById(`bank-receipt-${paymentId}`) as HTMLDetailsElement | null;
    // 記録した直後は、画面が読み直しの途中のことがある（欄がまだ無い・開いた欄が作り直されて閉じる）。少し待って開け直す（押しても何も起きない、を防ぐ）
    if (tries > 0) {
      window.setTimeout(() => {
        if (!el || document.getElementById(`bank-receipt-${paymentId}`) !== el) openBank(paymentId, tries - 1);
      }, el ? 400 : 200);
    }
    if (!el) return;
    el.open = true;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    window.setTimeout(() => (document.getElementById(`bank-amt-${paymentId}`) as HTMLInputElement | null)?.focus({ preventScroll: true }), reduce ? 0 : 350);
  };
  const nextStep = (x: Inquiry): Step | null => {
    if (x.trashedAt) return { label: t.detail.restore, run: () => organize("restore") };
    if (x.caseStatus === "completed" || x.caseStatus === "cancelled") return x.archivedAt ? null : { label: t.detail.archive, run: () => organize("archive") };
    const openBankPay = (pays.data ?? []).find((p) => p.method === "bank_transfer" && ["pending", "link_sent", "underpaid"].includes(p.status));
    // ホームページ制作（銀行振込の後払い）: 正式受付 → 制作開始の連絡 → 納品 → 振込先の案内 → 着金の記録。納品の返信文はまだ無い
    if (x.kind === "web" && x.raw && webAccepted) {
      const settled = (pays.data ?? []).some((p) => p.purpose === "initial" && ["paid", "overpaid", "partially_refunded", "refunded", "disputed"].includes(p.status));
      const later = !settled && x.billing?.paymentMethod === "bank_transfer";
      // 受け付けたあとにカードの決済リンクを作った案件は、そのお支払いを待つ（振込先と両方を案内しない）
      if (later && cardUnpaid) return { label: t.detail.nextWaitPay };
      if ((later || x.caseStatus === "paid") && (["new", "scheduling", "quoted", "booked", "paid"].includes(x.caseStatus) || (x.caseStatus === "awaiting_payment" && !openBankPay))) return { label: t.detail.nextWorkStarted, run: () => openReply("work_started") };
      if (later && openBankPay && ["in_progress", "delivered"].includes(x.caseStatus)) return { label: t.detail.nextReceipt, run: () => openBank(openBankPay.id) };
      if (later && x.caseStatus === "delivered") return { label: t.detail.nextBankNotice, run: () => openReply("payment_bank") };
      if (later && x.caseStatus === "in_progress") return { label: t.detail.nextDelivered, run: () => saveCase({ caseStatus: "delivered" }) };
    }
    if (billedOnline && x.kind !== "web" && x.caseStatus === "paid" && x.raw) return { label: t.detail.nextWorkStarted, run: () => openReply("work_started") };
    if (openBankPay && x.caseStatus === "awaiting_payment") return { label: t.detail.nextReceipt, run: () => openBank(openBankPay.id) };
    if (x.replyState === "unreplied") return { label: t.detail.writeReply, run: () => openReply() };
    if (billedOnline && x.kind !== "web" && x.caseStatus === "in_progress" && x.raw) return { label: t.detail.nextDelivery, run: () => openReply("delivery") };
    if (x.caseStatus === "delivered" || x.caseStatus === "in_progress" || x.caseStatus === "booked" || x.caseStatus === "paid") return { label: t.detail.complete, run: () => saveCase({ caseStatus: "completed" }) };
    if (x.caseStatus === "awaiting_payment") return { label: t.detail.nextWaitPay };
    if (x.caseStatus === "quoted") return { label: t.detail.nextWaitReply };
    // 一般のお問い合わせは、返信したら「完了にする」を勧める。ほかの新規の案件は相手の返事待ち
    if (x.kind === "general" && x.caseStatus === "new") return { label: t.detail.complete, run: () => saveCase({ caseStatus: "completed" }) };
    if (x.caseStatus === "new") return { label: t.detail.nextWaitReply };
    return null;
  };
  const step = inq ? nextStep(inq) : null;

  return (
    <>
      <BackButton fallback={adminRoutes.inquiries} label={t.common.back} />
      <LoadState status={data.status === "loading" && !data.data ? "loading" : data.status} onRetry={data.reload}>
        {!inq ? (
          <p className="mt-4">{t.detail.notFound}</p>
        ) : (
          <>
            <div className="mt-3">
              <PageTitle
                title={inq.requester.name}
                lead={`${t.kinds[inq.kind]}・${inq.subject}・${inq.receiptNo}・${fmtDate(inq.receivedAt, locale, true)}`}
                actions={
                  <>
                    <Badge tone={caseTone[inq.caseStatus]}>{t.caseStatus[inq.caseStatus]}</Badge>
                    <Badge tone={inq.replyState === "replied" ? "good" : "warn"}>{t.replyState[inq.replyState]}</Badge>
                  </>
                }
              />
            </div>
            {(() => {
              // 名前のすぐ下に、その人の生徒・講師の画面、ほかの案件、メール・電話（押すとメール・電話のアプリ）
              const email = inq.requester.email.trim().toLowerCase();
              const student = email ? people.data?.students.find((x) => x.email.trim().toLowerCase() === email) : undefined;
              const teacher = email ? people.data?.teachers.find((x) => x.private.email.trim().toLowerCase() === email) : undefined;
              const sameCount = email ? (others.data ?? []).filter((x) => x.id !== inq.id && x.requester.email.trim().toLowerCase() === email).length : 0;
              const pl = (inq.raw?.payload ?? {}) as Record<string, unknown>;
              const pick = (o: unknown) => (o && typeof o === "object" && typeof (o as Record<string, unknown>).phone === "string" ? ((o as Record<string, unknown>).phone as string) : "");
              const phone = (pick(pl) || pick(pl.webConsult) || pick(pl.webOrder)).trim();
              const link = "inline-flex min-h-[36px] items-center rounded-button border border-navy bg-card px-3 text-[13px] text-navy hover:bg-subtle";
              if (!email && !phone) return null;
              return (
                <div className="-mt-3 mb-4 flex flex-wrap gap-2">
                  {student && <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(student.id)}`} className={link}>{t.detail.studentPage}</Link>}
                  {teacher && <Link href={adminRoutes.teacher(teacher.id)} className={link}>{t.detail.teacherPage}</Link>}
                  {sameCount > 0 && <a href="#d-same-email" className={link}>{t.detail.otherCases(sameCount)}</a>}
                  {email && <a href={`mailto:${inq.requester.email.trim()}`} className={`${link} break-all`}>{inq.requester.email.trim()}</a>}
                  {phone && <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className={link}>{phone}</a>}
                </div>
              );
            })()}
            {/* アーカイブ・ゴミ箱の状態と、元に戻すボタン（1 タップで戻せる） */}
            {(inq.trashedAt || inq.archivedAt) && (
              <div role="status" className="mb-3 flex flex-wrap items-center gap-3 rounded-control border border-line bg-subtle px-4 py-3 text-[14px]">
                <span className="min-w-0 flex-1">{inq.trashedAt ? t.detail.trashedNote : t.detail.archivedNote}</span>
                <button type="button" disabled={organizeBusy} onClick={() => organize(inq.trashedAt ? "restore" : "unarchive")} className={buttonPrimary}>
                  {t.detail.restore}
                </button>
              </div>
            )}
            {flash && (
              <p role="status" className="mb-3 rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[13px]">
                {flash}
              </p>
            )}

            {/* 要点: スマホで最初に見たい金額・支払い・期限を 1 枚に（変更は「状態・金額」で） */}
            {(() => {
              const b = inq.billing;
              const cur = b?.confirmed?.currency ?? b?.currency ?? inq.quote?.currency ?? "JPY";
              const money = (n: number) => (cur === "USD" ? `$${(n / 100).toFixed(2)}` : fmtMoney(n, locale, "JPY"));
              const amount = b?.confirmed
                ? `${money(b.confirmed.amount)}（${t.detail.sAmountConfirmed}）`
                : b?.serverQuote && b.serverQuote.ok
                  ? `${money(b.serverQuote.total)}（${t.detail.sAmountAuto}）`
                  : inq.quote?.confirmedAmount
                    ? `${fmtMoney(inq.quote.confirmedAmount, locale)}（${t.detail.sAmountConfirmed}）`
                    : inq.quote?.amount
                      ? `${fmtMoney(inq.quote.amount, locale)}（${t.detail.sAmountQuote}）`
                      : t.detail.sAmountNone;
              const lastPay = (pays.data ?? []).at(-1);
              const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
              const payDue = inq.payment?.dueDate;
              const payOver = !!payDue && payDue < today && lastPay?.status !== "paid" && inq.payment?.status !== "paid";
              const dueOver = !!inq.dueDate && inq.dueDate < today && !["completed", "cancelled", "delivered"].includes(inq.caseStatus);
              const row = (label: string, value: React.ReactNode, warn = false) => (
                <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
                  <dt className="flex-none text-[13px] text-muted">{label}</dt>
                  <dd className={`min-w-0 text-right text-[15px] ${warn ? "font-semibold text-[#8a1c1c]" : "font-semibold"}`}>{value}</dd>
                </div>
              );
              return (
                <section aria-labelledby="d-summary" className="mb-4 rounded-card border border-line bg-card px-4 py-2">
                  <h2 id="d-summary" className="sr-only">
                    {t.detail.summary}
                  </h2>
                  {step && !inq.trashedAt && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2.5">
                      <p className="text-[13px] text-muted">{t.detail.next}</p>
                      {step.run ? (
                        <button type="button" disabled={organizeBusy} onClick={step.run} className={`${buttonPrimary} min-h-[44px] px-5`}>
                          {step.label}
                        </button>
                      ) : (
                        <p className="text-[15px] font-semibold">{step.label}</p>
                      )}
                    </div>
                  )}
                  <dl>
                    {row(t.detail.sAmount, amount)}
                    {b?.paymentMethod && row(t.detail.sMethod, t.detail.sMethods[b.paymentMethod])}
                    {(billedOnline || lastPay) && row(t.detail.sPay, lastPay ? t.pay.status[lastPay.status] : t.detail.sPayNone, lastPay?.status === "disputed")}
                    {/* 日付は押すとカレンダーのその日へ（2026-12-21） */}
                    {inq.scheduledAt && row(t.detail.sScheduled, <Link href={adminRoutes.calendarDay(inq.scheduledAt)} className="underline">{fmtDate(inq.scheduledAt, locale, inq.scheduledAt.includes("T"))}</Link>)}
                    {row(t.detail.sPayDue, payDue ? <Link href={adminRoutes.calendarDay(payDue)} className="underline">{`${fmtDate(payDue, locale)}${inq.payment?.dueTime ? ` ${inq.payment.dueTime}` : ""}${payOver ? `・${t.detail.sOverdue}` : ""}`}</Link> : t.detail.sUnset, payOver)}
                    {row(t.detail.sDue, inq.dueDate ? <Link href={adminRoutes.calendarDay(inq.dueDate)} className="underline">{`${fmtDate(inq.dueDate, locale)}${inq.dueTime ? ` ${inq.dueTime}` : ""}${dueOver ? `・${t.detail.sOverdue}` : ""}`}</Link> : t.detail.sUnset, dueOver)}
                  </dl>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    {inq.attachments.length > 0 ? (
                      <button type="button" className="text-[14px] font-semibold text-navy underline" onClick={() => jumpTo("d-files")}>
                        {t.detail.sFiles(inq.attachments.length)}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button type="button" className="min-h-[40px] text-[14px] text-navy underline" onClick={() => jumpTo("d-case", "#d-paydue")}>
                      {t.detail.sEdit}
                    </button>
                  </div>
                </section>
              );
            })()}

            <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
              <div className="grid min-w-0 gap-4">
                {inq.raw ? (
                  <SubmissionContent raw={inq.raw} />
                ) : (
                <Card title={t.detail.request} id="d-request">
                  <dl className="grid gap-0 text-[14px]">
                    {inq.fields.map((f) => (
                      <div key={f.label} className="grid gap-1 border-b border-line py-2 last:border-0 sm:grid-cols-[140px_1fr]">
                        <dt className="text-muted">{f.label}</dt>
                        <dd className="whitespace-pre-wrap break-words">{f.value}</dd>
                      </div>
                    ))}
                    <div className="grid gap-1 py-2 sm:grid-cols-[140px_1fr]">
                      <dt className="text-muted">Email</dt>
                      <dd className="break-all">{inq.requester.email}</dd>
                    </div>
                  </dl>
                </Card>
                )}

                {inq.raw ? (
                  <>
                    {/* ホームページ制作は、枠の状態が分かってから開く（使える返信の目的が枠の状態で変わるため） */}
                    {(inq.kind !== "web" || webSlot.data !== undefined || webSlot.status === "error") && (
                      <ReplyComposer inq={{ ...inq, raw: inq.raw }} onRecorded={reloadCase} request={replyRequest} webAccepted={webAccepted} openCard={cardUnpaid} openBank={bankUnpaid} />
                    )}
                    <ActivityTimeline inq={inq} activities={data.data?.activities ?? []} />
                  </>
                ) : (
                <Card title={t.detail.reply} id="d-reply">
                  <NotConnected>{t.detail.mailNotConnected}</NotConnected>
                  {sendResult && (
                    <p role="status" className="mt-3 rounded-control border border-[#f5cf7a] bg-[#fff8e6] p-3 text-[13px]">
                      {sendResult.status === "sent" ? t.detail.msgStatus.sent : t.detail.sendNotConnected}
                    </p>
                  )}
                  <div className="mt-3 grid gap-3">
                    <Field label={t.detail.template} htmlFor="d-template">
                      <select id="d-template" value={templateId} onChange={(e) => applyTemplate(e.target.value)} className={inputClass}>
                        <option value="">{t.detail.templateNone}</option>
                        {data.data?.templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name[locale]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label={t.detail.replySubject} htmlFor="d-subject">
                      <input id="d-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} className={inputClass} />
                    </Field>
                    <Field label={t.detail.replyBody} htmlFor="d-body">
                      <textarea id="d-body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} className={inputClass} />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={saveDraft} disabled={!subject && !body} className={buttonSecondary}>
                        {t.detail.saveDraft}
                      </button>
                      <button type="button" onClick={() => setPreview(true)} disabled={!subject || !body} className={buttonPrimary}>
                        {t.detail.preview}
                      </button>
                    </div>
                  </div>
                </Card>
                )}

                {/* 送受信の記録（旧方式）。原文がある案件は「対応記録」で見るので、空なら出さない */}
                {!(inq.raw && (data.data?.messages ?? []).filter((m) => m.status !== "draft").length === 0) && (
                <Card title={t.detail.history} id="d-history">
                  {data.data && data.data.messages.filter((m) => m.status !== "draft").length === 0 ? (
                    <p className="text-[13px] text-muted">{t.common.empty}</p>
                  ) : (
                    <ol className="grid gap-3">
                      {data.data?.messages
                        .filter((m) => m.status !== "draft")
                        .map((m) => (
                          <li key={m.id} className="rounded-control border border-line p-3">
                            <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                              <Badge tone={m.direction === "inbound" ? "info" : "neutral"}>{m.direction === "inbound" ? t.detail.inbound : t.detail.outbound}</Badge>
                              <Badge tone={m.status === "sent" ? "good" : m.status === "failed" ? "danger" : "warn"}>{t.detail.msgStatus[m.status]}</Badge>
                              {fmtDate(m.createdAt, locale, true)}
                            </div>
                            <p className="mt-2 text-[14px] font-semibold">{m.subject}</p>
                            <p className="mt-1 whitespace-pre-wrap text-[13px]">{m.body}</p>
                          </li>
                        ))}
                    </ol>
                  )}
                </Card>
                )}
              </div>

              <div className="grid min-w-0 content-start gap-4">
                <Card title={t.detail.caseStatus} id="d-case">
                  <div className="grid gap-3">
                    <Field label={t.detail.caseStatus} htmlFor="d-status">
                      <select id="d-status" value={form.caseStatus} onChange={(e) => setForm((f) => ({ ...f, caseStatus: e.target.value as CaseStatus }))} aria-describedby={warnStatus ? "d-status-wq" : undefined} className={inputClass}>
                        {caseStatuses.map((s) => (
                          <option key={s} value={s}>
                            {t.caseStatus[s]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {/* ホームページ制作: 未回答のまま日程を決めようとしたら警告だけ（止めない。決定 0018 #3） */}
                    {warnStatus && <WebQuestionsScheduleWarning id="d-status-wq" />}
                    {!billedOnline && (
                    <>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label={t.detail.quoteAmount} htmlFor="d-quote">
                        <input id="d-quote" type="number" inputMode="numeric" min={0} value={form.quote?.amount ?? ""} onChange={(e) => setQuote({ amount: num(e.target.value) ?? 0 })} className={inputClass} />
                      </Field>
                      <Field label={t.detail.confirmedAmount} htmlFor="d-confirmed">
                        <input id="d-confirmed" type="number" inputMode="numeric" min={0} value={form.quote?.confirmedAmount ?? ""} onChange={(e) => setQuote({ confirmedAmount: num(e.target.value) })} className={inputClass} />
                      </Field>
                    </div>
                    <Field label={t.detail.confirmedAt} htmlFor="d-confirmed-at">
                      <input id="d-confirmed-at" type="datetime-local" value={toLocalInput(form.quote?.confirmedAt)} onChange={(e) => setQuote({ confirmedAt: fromLocalInput(e.target.value) })} className={inputClass} />
                    </Field>
                    </>
                    )}
                    <Field label={t.detail.scheduledAt} htmlFor="d-scheduled">
                      <input id="d-scheduled" type="datetime-local" value={toLocalInput(form.scheduledAt)} onChange={(e) => setForm((f) => ({ ...f, scheduledAt: fromLocalInput(e.target.value) }))} aria-describedby={warnSchedule ? "d-scheduled-wq" : undefined} className={inputClass} />
                    </Field>
                    {warnSchedule && <WebQuestionsScheduleWarning id="d-scheduled-wq" />}
                    <div className="grid grid-cols-2 gap-3">
                      <Field label={t.detail.dueDate} htmlFor="d-due">
                        <input id="d-due" type="date" value={form.dueDate ?? ""} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value || undefined }))} className={inputClass} />
                      </Field>
                      <Field label={t.detail.paymentDue} htmlFor="d-paydue">
                        <input id="d-paydue" type="date" value={form.payment?.dueDate ?? ""} onChange={(e) => setPayment({ dueDate: e.target.value || undefined })} className={inputClass} />
                      </Field>
                    </div>
                    {!billedOnline && (
                    <Field label={t.detail.paymentStatus} htmlFor="d-paystatus">
                      <select id="d-paystatus" value={form.payment?.status ?? "none"} onChange={(e) => setPayment({ status: e.target.value as PaymentStatus })} className={inputClass}>
                        {paymentStatuses.map((s) => (
                          <option key={s} value={s}>
                            {t.payment[s]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    )}
                    <Field label={t.detail.memo} htmlFor="d-memo">
                      <textarea id="d-memo" rows={3} value={form.internalMemo ?? ""} onChange={(e) => setForm((f) => ({ ...f, internalMemo: e.target.value }))} className={inputClass} />
                    </Field>
                    <button type="button" onClick={() => saveCase()} className={buttonPrimary}>
                      {t.detail.saveCase}
                    </button>
                    {caseError && (
                      <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">
                        {caseError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => saveCase({ caseStatus: "completed" })} className={buttonSecondary}>
                        {t.detail.complete}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          // 取り消しは戻せるが、支払い済みなら返金は別に行う必要がある（その旨を確認で伝える）
                          const paid = (pays.data ?? []).some((p) => ["paid", "overpaid", "underpaid", "partially_refunded"].includes(p.status));
                          if (window.confirm(paid ? t.detail.cancelConfirmPaid : t.detail.cancelConfirm)) void saveCase({ caseStatus: "cancelled" });
                        }}
                        className={buttonDanger}
                      >
                        {t.detail.cancelCase}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-line pt-3 text-[13px]">
                      <button type="button" onClick={() => saveCase({ replyState: inq.replyState === "replied" ? "unreplied" : "replied" })} className="underline">
                        {inq.replyState === "replied" ? t.detail.markUnreplied : t.detail.markReplied}
                      </button>
                      {(inq.scheduledAt || inq.dueDate) && (
                        <Link href={adminRoutes.calendarDay((inq.scheduledAt ?? inq.dueDate)!)} className="text-navy underline">
                          {t.detail.calendarLink}
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>

                {/* ホームページ制作: キャンペーンの枠（範囲の確認・延長・辞退）→ 支払い（カードか銀行振込。金額は枠の価格。docs/web-business/02 §2.6・0036） */}
                {inq.kind === "web" && <WebSlotPanel inquiry={inq} onChanged={reloadCase} />}
                {/* 事前の質問フォーム（回答・未回答の警告・リンクの出し直し） */}
                {inq.kind === "web" && <WebQuestionsPanel inquiry={inq} />}
                {billedOnline && <PaymentPanel inquiry={inq} onChanged={reloadCase} fixedPrice={inq.kind === "web"} bankReady={inq.kind !== "web" || webAccepted} />}

                <Card title={t.detail.attachments} id="d-files">
                  {inq.attachments.length === 0 ? (
                    <p className="text-[13px] text-muted">{t.common.empty}</p>
                  ) : (
                    <ul className="grid gap-1 text-[13px]">
                      {inq.attachments.map((a) => (
                        <li key={a.path ?? a.name} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 break-all">{a.name}</span>
                          <span className="flex items-center gap-2">
                            <span className="text-muted">{fmtNumber(Math.round(a.size / 1024), locale)} KB</span>
                            {a.path && <OpenFileButton path={a.path} label={t.detail.openFile} failed={t.detail.openFileFailed} />}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-[12px] text-muted">{t.detail.attachmentsNote}</p>
                </Card>

                <Card title={t.detail.removeTitle} id="d-remove">
                  <div className="grid gap-3 text-[13px]">
                    {!inq.trashedAt ? (
                      <>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={organizeBusy} onClick={() => organize(inq.archivedAt ? "unarchive" : "archive")} className={buttonSecondary}>
                            {inq.archivedAt ? t.detail.unarchive : t.detail.archive}
                          </button>
                          <button type="button" disabled={organizeBusy} onClick={() => setConfirmTrash(true)} className={buttonDanger}>
                            {t.del.button}
                          </button>
                        </div>
                        <p className="text-[12px] text-muted">{t.detail.organizeLead}</p>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={organizeBusy} onClick={() => organize("restore")} className={buttonSecondary}>
                            {t.detail.restore}
                          </button>
                          <button
                            type="button"
                            disabled={hasPayments}
                            onClick={() => {
                              setRemoveMode("delete");
                              setRemoveError(false);
                            }}
                            className={`${buttonDanger} disabled:cursor-not-allowed disabled:opacity-50`}
                          >
                            {t.detail.remove}
                          </button>
                        </div>
                        <p className="text-[12px] text-muted">{hasPayments ? t.detail.hasPayments : t.detail.removeLead}</p>
                      </>
                    )}
                    {removeError && !removeMode && (
                      <p role="alert" className="rounded-control border border-[#f2a7a7] bg-[#fdeeee] p-3 text-[13px]">
                        {t.detail.removeFailed}
                      </p>
                    )}
                  </div>
                </Card>

                {(() => {
                  const email = inq.requester.email.trim().toLowerCase();
                  const same = email ? (others.data ?? []).filter((x) => x.id !== inq.id && x.requester.email.trim().toLowerCase() === email) : [];
                  if (same.length === 0) return null;
                  return (
                    <Card title={`${t.detail.sameEmail}（${same.length}）`} id="d-same-email">
                      <ul className="grid gap-2">
                        {same.slice(0, 8).map((x) => (
                          <li key={x.id}>
                            <Link href={adminRoutes.inquiry(x.id)} className="block rounded-control border border-line px-3 py-2 text-[13px] hover:bg-subtle">
                              <span className="block font-semibold">{x.subject}</span>
                              <span className="text-[12px] text-muted">
                                {t.kinds[x.kind]}・{t.caseStatus[x.caseStatus]}・{fmtDate(x.receivedAt, locale)}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[12px] text-muted">{t.detail.sameEmailNote}</p>
                    </Card>
                  );
                })()}

                <Card title={t.detail.statusHistory} id="d-status-history">
                  {data.data && data.data.history.length === 0 ? (
                    <p className="text-[13px] text-muted">{t.common.empty}</p>
                  ) : (
                    <ol className="grid gap-2 text-[13px]">
                      {data.data?.history.map((h) => (
                        <li key={h.id}>
                          <span className="text-muted">{fmtDate(h.changedAt, locale, true)}</span>
                          <span className="ml-2">
                            {h.from ? t.caseStatus[h.from] : "—"} → <strong>{t.caseStatus[h.to]}</strong>
                          </span>
                          {h.note && <span className="block text-[12px] text-muted">{h.note}</span>}
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
              </div>
            </div>

            {/* 下に固定: この案件で次にやる操作だけ */}
            <ActionBar label={t.detail.actions}>
              {step?.run && (
                <button type="button" disabled={organizeBusy} className={buttonPrimary} onClick={step.run}>
                  {step.label}
                </button>
              )}
              <button type="button" className={buttonSecondary} onClick={() => jumpTo("d-case", "#d-status")}>
                {t.detail.editStatus}
              </button>
            </ActionBar>

            <DeleteDialog
              open={confirmTrash}
              names={[`${inq.requester.name}（${inq.subject}${inq.receiptNo ? `・${inq.receiptNo}` : ""}）`]}
              onClose={() => setConfirmTrash(false)}
              onConfirm={async () => {
                await repo!.trashInquiry(inq.id, true);
                setConfirmTrash(false);
                router.push(adminRoutes.inquiries);
              }}
            />
            <Modal open={removeMode !== null} title={t.detail.remove} onClose={() => setRemoveMode(null)}>
              <p className="text-[14px] font-semibold">
                {inq.receiptNo} · {inq.requester.name}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{t.detail.removeLead}</p>
              {/* 管理番号の手入力は求めない（2026-12-01）。支払いの記録がある案件は完全には消せない（データベースで止める） */}
              <p className="mt-3 text-[15px] font-bold">{t.del.question}</p>
              {removeError && (
                <p role="alert" className="mt-3 rounded-control border border-[#f2a7a7] bg-[#fdeeee] p-3 text-[13px]">
                  {t.detail.removeFailed}
                </p>
              )}
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={doRemove}
                  disabled={removeBusy}
                  className={`${buttonDanger} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {t.detail.removeButton}
                </button>
                <button type="button" onClick={() => setRemoveMode(null)} className={buttonSecondary}>
                  {t.common.cancel}
                </button>
              </div>
            </Modal>

            <Modal open={preview} title={t.detail.preview} onClose={() => setPreview(false)}>
              <p className="text-[12px] text-muted">To: {inq.requester.email}</p>
              <p className="mt-2 text-[15px] font-bold">{subject}</p>
              <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed">{body}</p>
              <div className="mt-4">
                <NotConnected>{t.detail.sendNotConnected}</NotConnected>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={send} className={buttonPrimary}>
                  {t.detail.send}
                </button>
                <button type="button" onClick={() => setPreview(false)} className={buttonSecondary}>
                  {t.common.cancel}
                </button>
              </div>
            </Modal>
          </>
        )}
      </LoadState>
    </>
  );
}

// 非公開の添付ファイルを開く。押したときに 5 分だけ有効な URL を発行して新しいタブで開く（URL は保存しない）
function OpenFileButton({ path, label, failed }: { path: string; label: string; failed: string }) {
  const { repo } = useAdmin();
  const [error, setError] = useState(false);
  async function open() {
    setError(false);
    // ポップアップを止められないよう、先にタブを開いてから URL を入れる
    // 注: "noopener" を付けると戻り値が null になるため、開いたあとに opener を切る
    const w = window.open("", "_blank");
    if (w) w.opener = null;
    try {
      const url = repo ? await repo.attachmentUrl(path) : null;
      if (!url) throw new Error("no_url");
      if (w) w.location.href = url;
      else window.location.assign(url);
    } catch {
      w?.close();
      setError(true);
    }
  }
  return (
    <>
      <button type="button" onClick={open} className={buttonSecondary}>{label}</button>
      {error && <span role="alert" className="text-[12px] text-[#9b2c2c]">{failed}</span>}
    </>
  );
}
