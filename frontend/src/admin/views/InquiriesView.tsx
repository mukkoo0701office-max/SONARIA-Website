"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate } from "../i18n";
import { caseStatuses } from "../repository";
import type { Tone } from "../theme";
import { lessonAdminCopy } from "../lessons/copy";
import type { LessonRequest, Student } from "../lessons/types";
import { requestTurn, turnOf, turnOrder, type Turn } from "../turn";
import type { CaseStatus, Inquiry, InquiryBox, InquiryKind } from "../types";
import { adminRoutes, Badge, daysUntil, inputClass, LoadState, PageTitle, Table, useScrollRestore } from "../ui";

// 受信箱の種類: フォームの案件 ＋ レッスンの予約申請・生徒登録（どれもここで見る）
type RowKind = InquiryKind | "lesson_request" | "student";
const kinds: RowKind[] = ["lesson_request", "student", "lesson", "recording", "performance", "teacher", "bowing", "general"];

/** 一覧の 1 行（種類によらず同じ形） */
type Row = {
  key: string;
  href: string;
  kind: RowKind;
  name: string;
  subject: string;
  receiptNo?: string;
  turn: Turn;
  receivedAt: string;
  updatedAt: string;
  dueDate?: string;
  scheduledAt?: string;
  unread: boolean;
  isTest: boolean;
  /** フォームの案件だけ（状態・未読・未返信の絞り込みに使う） */
  inquiry?: Inquiry;
};
type Sort = "turn" | "receivedAt" | "updatedAt" | "dueDate" | "scheduledAt";
const boxes: InquiryBox[] = ["active", "archive", "trash"];
const turnTone: Record<Turn, Tone> = { mine: "navy", scheduled: "info", waiting: "neutral", done: "good" };

// 絞り込みの状態は URL のクエリに残す（再読み込み・戻る操作で保たれる）
function readQuery() {
  const p = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  return {
    q: p.get("q") ?? "",
    kind: (kinds as string[]).includes(p.get("kind") ?? "") ? (p.get("kind") as RowKind) : "all",
    status: (caseStatuses as readonly string[]).includes(p.get("status") ?? "") ? (p.get("status") as CaseStatus) : "all",
    unread: p.get("unread") === "1",
    unreplied: p.get("unreplied") === "1",
    // 既定の並び: 管理人の番 → 予定 → 相手待ち → 完了（同じ番の中は新しい順）
    sort: (["turn", "receivedAt", "updatedAt", "dueDate", "scheduledAt"].includes(p.get("sort") ?? "") ? p.get("sort") : "turn") as Sort,
    box: ((boxes as string[]).includes(p.get("box") ?? "") ? p.get("box") : "active") as InquiryBox,
    tests: p.get("tests") === "1",
  };
}

export default function InquiriesView() {
  const { t, locale } = useAdmin();
  const [f, setF] = useState(readQuery);
  const lc = lessonAdminCopy(locale === "en" ? "en" : "ja");
  const data = useAdminData((repo) => repo.listInquiries(f.box), [f.box]);
  // レッスンの予約申請・生徒登録（読めなくても案件の一覧は出す）
  const les = useAdminData(
    (repo) =>
      Promise.all([repo.lessons.listRequests().catch(() => [] as (LessonRequest & { studentName: string | null })[]), repo.lessons.listStudents().catch(() => [] as Student[])]),
    [],
  );
  useScrollRestore(data.status === "ready");

  useEffect(() => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.kind !== "all") p.set("kind", f.kind);
    if (f.status !== "all") p.set("status", f.status);
    if (f.unread) p.set("unread", "1");
    if (f.unreplied) p.set("unreplied", "1");
    if (f.sort !== "turn") p.set("sort", f.sort);
    if (f.box !== "active") p.set("box", f.box);
    if (f.tests) p.set("tests", "1");
    const qs = p.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [f]);

  const allRows = useMemo<Row[]>(() => {
    const out: Row[] = (data.data ?? []).map((i) => ({
      key: `inq-${i.id}`,
      href: adminRoutes.inquiry(i.id),
      kind: i.kind,
      name: i.requester.name,
      subject: i.subject,
      receiptNo: i.receiptNo,
      turn: turnOf(i),
      receivedAt: i.receivedAt,
      updatedAt: i.updatedAt,
      dueDate: i.dueDate,
      scheduledAt: i.scheduledAt,
      unread: i.readState === "unread",
      isTest: !!i.isTest,
      inquiry: i,
    }));
    if (f.box === "trash") return out;
    const [requests, students] = les.data ?? [[], []];
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
    for (const r of requests) {
      // 申し直し・取り消しはアーカイブの箱に、それ以外は対応中に
      const closed = r.status === "closed" || r.status === "cancelled";
      if ((f.box === "archive") !== closed) continue;
      const last = r.candidates.length ? r.candidates[r.candidates.length - 1].day : null;
      out.push({
        key: `req-${r.id}`,
        href: `/admin/lessons/detail/?id=${encodeURIComponent(r.id)}`,
        kind: "lesson_request",
        name: r.studentName ?? r.enteredName,
        subject: `${r.status === "unmatched" ? `${t.inquiries.unmatched}・` : ""}${t.inquiries.wishDays(r.candidates.length, r.candidates.map((c) => md(c.day)).join(", "))}`,
        receiptNo: r.requestNo,
        turn: requestTurn(r.status, last, today),
        receivedAt: r.createdAt,
        updatedAt: r.createdAt,
        unread: false,
        isTest: !!r.isTest,
      });
    }
    for (const st of students) {
      // 承認待ちは対応中、見送りはアーカイブ。在籍中の生徒は「生徒」で見る
      if (f.box === "active" ? st.status !== "pending" : st.status !== "rejected") continue;
      out.push({
        key: `stu-${st.id}`,
        href: `/admin/students/detail/?id=${encodeURIComponent(st.id)}`,
        kind: "student",
        name: st.fullName,
        subject: `${t.inquiries.studentSignup}・${lc.instruments[st.instrument] ?? st.instrument}`,
        turn: st.status === "pending" ? "mine" : "done",
        receivedAt: st.createdAt,
        updatedAt: st.createdAt,
        unread: false,
        isTest: !!st.isTest,
      });
    }
    return out;
  }, [data.data, les.data, f.box, t, lc]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    // 状態・未読・未返信はフォームの案件だけが持つ。指定したらフォームの案件だけにする
    const inquiryOnly = f.status !== "all" || f.unread || f.unreplied;
    const list = allRows.filter(
      (r) =>
        (!q || `${r.name} ${r.subject} ${r.receiptNo ?? ""}`.toLowerCase().includes(q)) &&
        (f.kind === "all" || r.kind === f.kind) &&
        (!inquiryOnly || (!!r.inquiry && (f.status === "all" || r.inquiry.caseStatus === f.status) && (!f.unread || r.inquiry.readState === "unread") && (!f.unreplied || r.inquiry.replyState === "unreplied"))) &&
        (f.tests || !r.isTest),
    );
    if (f.sort === "turn") return list.sort((a, b) => turnOrder[a.turn] - turnOrder[b.turn] || b.receivedAt.localeCompare(a.receivedAt));
    const key = (r: Row) => (f.sort === "dueDate" ? r.dueDate ?? "9999" : f.sort === "scheduledAt" ? r.scheduledAt ?? "9999" : f.sort === "updatedAt" ? r.updatedAt : r.receivedAt);
    return list.sort((a, b) => (f.sort === "receivedAt" || f.sort === "updatedAt" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [allRows, f]);

  const kindLabel = (k: RowKind) => (k === "lesson_request" ? t.inquiries.lessonRequest : k === "student" ? t.inquiries.studentSignup : t.kinds[k]);

  const set = (patch: Partial<typeof f>) => setF((prev) => ({ ...prev, ...patch }));

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${on ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card text-ink hover:bg-subtle"}`;
  const turnBadge = (r: Row) => <Badge tone={turnTone[r.turn]}>{t.inquiries.turn[r.turn]}</Badge>;
  // 締切（納品期限）か予定日時。近いものを目立たせる
  const when = (i: Row) => {
    if (i.dueDate) {
      const d = daysUntil(i.dueDate);
      return <span className={d !== null && d <= 3 ? "font-semibold text-[#8a1c1c]" : ""}>{t.inquiries.due} {fmtDate(i.dueDate, locale)}</span>;
    }
    if (i.scheduledAt) return <span>{t.inquiries.scheduledAt} {fmtDate(i.scheduledAt, locale, true)}</span>;
    return null;
  };

  return (
    <>
      <PageTitle title={t.inquiries.title} />
      <div className="grid gap-3">
        {/* 箱: 対応中 / アーカイブ / ゴミ箱 */}
        <div role="group" aria-label={t.inquiries.boxLabel} className="flex gap-2">
          {boxes.map((b) => (
            <button key={b} type="button" aria-pressed={f.box === b} onClick={() => set({ box: b })} className={chip(f.box === b)}>
              {t.inquiries.boxes[b]}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="inq-q">
          {t.common.search}
        </label>
        <input id="inq-q" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t.inquiries.searchPlaceholder} className={`${inputClass} min-h-[44px] text-[16px]`} />
        {/* フォームの種類（横にスクロール） */}
        <div role="group" aria-label={t.inquiries.kindsLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button type="button" aria-pressed={f.kind === "all"} onClick={() => set({ kind: "all" })} className={chip(f.kind === "all")}>
            {t.common.all}
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set({ kind: k })} className={chip(f.kind === k)}>
              {kindLabel(k)}
            </button>
          ))}
        </div>
        {/* 細かい条件は閉じておく */}
        <details className="rounded-card border border-line bg-card px-4 py-2" open={f.status !== "all" || f.unread || f.unreplied || f.sort !== "turn" || f.tests}>
          <summary className="min-h-[36px] cursor-pointer py-1.5 text-[14px] font-semibold text-navy">{t.inquiries.moreFilters}</summary>
          <div className="grid gap-3 pb-2 pt-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] text-muted" htmlFor="inq-status">
                {t.inquiries.status}
              </label>
              <select id="inq-status" value={f.status} onChange={(e) => set({ status: e.target.value as CaseStatus | "all" })} className={`${inputClass} text-[16px]`}>
                <option value="all">{t.common.all}</option>
                {caseStatuses.map((st) => (
                  <option key={st} value={st}>
                    {t.caseStatus[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-muted" htmlFor="inq-sort">
                {t.common.sortBy}
              </label>
              <select id="inq-sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as Sort })} className={`${inputClass} text-[16px]`}>
                <option value="turn">{t.inquiries.turn.mine}</option>
                <option value="receivedAt">{t.inquiries.receivedAt}</option>
                <option value="updatedAt">{t.inquiries.updatedAt}</option>
                <option value="dueDate">{t.inquiries.dueDate}</option>
                <option value="scheduledAt">{t.inquiries.scheduledAt}</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] sm:col-span-2">
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.unread} onChange={(e) => set({ unread: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.onlyUnread}
              </label>
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.unreplied} onChange={(e) => set({ unreplied: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.onlyUnreplied}
              </label>
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.tests} onChange={(e) => set({ tests: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.showTests}
              </label>
            </div>
          </div>
        </details>
        <div className="flex items-center justify-between text-[13px] text-muted">
          <span aria-live="polite">{t.inquiries.count(rows.length)}</span>
        </div>
        {f.box === "trash" && <p className="rounded-control border border-line bg-subtle px-4 py-3 text-[13px] leading-relaxed">{t.inquiries.trashNote}</p>}
      </div>

      <div className="mt-3">
        <LoadState status={data.status === "loading" && !data.data ? "loading" : data.status} empty={rows.length === 0} onRetry={data.reload}>
          {/* PC: 表（氏名と要件を先頭に） */}
          <div className="hidden rounded-card border border-line bg-card p-4 md:block">
            <Table
              caption={t.inquiries.title}
              head={
                <tr>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.requester}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.subject}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.status}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.receivedAt}</th>
                  <th className="py-2 font-semibold">
                    {t.inquiries.due}／{t.inquiries.scheduledAt}
                  </th>
                </tr>
              }
            >
              {rows.map((i) => (
                <tr key={i.key} className="border-t border-line align-top hover:bg-subtle">
                  <td className="py-3 pr-3">
                    <Link href={i.href} className={`text-[15px] text-navy underline-offset-2 hover:underline ${i.unread ? "font-bold" : "font-semibold"}`}>
                      {i.name}
                    </Link>
                    <span className="block font-mono text-[11px] text-muted">{i.receiptNo ?? ""}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block text-[12px] text-muted">
                      {kindLabel(i.kind)}
                      {i.isTest && ` ・${t.inquiries.test}`}
                    </span>
                    {i.subject}
                  </td>
                  <td className="py-3 pr-3">{turnBadge(i)}</td>
                  <td className="whitespace-nowrap py-3 pr-3">{fmtDate(i.receivedAt, locale, true)}</td>
                  <td className="whitespace-nowrap py-3">{when(i) ?? "—"}</td>
                </tr>
              ))}
            </Table>
          </div>

          {/* スマホ: カード。1 行目に氏名（大）、2 行目に要件、3 行目に受付日・締切 */}
          <ul className="grid gap-2 md:hidden">
            {rows.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className="block rounded-card border border-line bg-card px-4 py-3 active:bg-subtle">
                  <div className="flex items-start justify-between gap-3">
                    <p className={`min-w-0 truncate text-[17px] text-ink ${i.unread ? "font-bold" : "font-semibold"}`}>
                      {i.unread && <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 -translate-y-0.5 rounded-full bg-navy" />}
                      {i.name}
                      {i.unread && <span className="sr-only">（{t.readState.unread}）</span>}
                    </p>
                    <span className="flex-none">{turnBadge(i)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[15px] leading-snug">
                    <span className="text-muted">{kindLabel(i.kind)}・</span>
                    {i.subject}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] text-muted">
                    <span>{fmtDate(i.receivedAt, locale, true)}</span>
                    {when(i)}
                    {i.isTest && <span className="font-semibold">【{t.inquiries.test}】</span>}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </LoadState>
      </div>
    </>
  );
}
