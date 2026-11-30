"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate } from "../i18n";
import { caseStatuses } from "../repository";
import type { Tone } from "../theme";
import { turnOf, turnOrder, type Turn } from "../turn";
import type { CaseStatus, Inquiry, InquiryBox, InquiryKind } from "../types";
import { adminRoutes, Badge, daysUntil, inputClass, LoadState, PageTitle, Table, useScrollRestore } from "../ui";

const kinds: InquiryKind[] = ["lesson", "recording", "performance", "teacher", "bowing", "general"];
type Sort = "turn" | "receivedAt" | "updatedAt" | "dueDate" | "scheduledAt";
const boxes: InquiryBox[] = ["active", "archive", "trash"];
const turnTone: Record<Turn, Tone> = { mine: "navy", scheduled: "info", waiting: "neutral", done: "good" };

// 絞り込みの状態は URL のクエリに残す（再読み込み・戻る操作で保たれる）
function readQuery() {
  const p = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  return {
    q: p.get("q") ?? "",
    kind: (kinds as string[]).includes(p.get("kind") ?? "") ? (p.get("kind") as InquiryKind) : "all",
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
  const data = useAdminData((repo) => repo.listInquiries(f.box), [f.box]);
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

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const list = (data.data ?? []).filter(
      (i) =>
        (!q || `${i.requester.name} ${i.subject} ${i.receiptNo}`.toLowerCase().includes(q)) &&
        (f.kind === "all" || i.kind === f.kind) &&
        (f.status === "all" || i.caseStatus === f.status) &&
        (!f.unread || i.readState === "unread") &&
        (!f.unreplied || i.replyState === "unreplied") &&
        (f.tests || !i.isTest),
    );
    if (f.sort === "turn") return list.sort((a, b) => turnOrder[turnOf(a)] - turnOrder[turnOf(b)] || b.receivedAt.localeCompare(a.receivedAt));
    const key = (i: Inquiry) => (f.sort === "dueDate" ? i.dueDate ?? "9999" : f.sort === "scheduledAt" ? i.scheduledAt ?? "9999" : f.sort === "updatedAt" ? i.updatedAt : i.receivedAt);
    return list.sort((a, b) => (f.sort === "receivedAt" || f.sort === "updatedAt" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [data.data, f]);

  const set = (patch: Partial<typeof f>) => setF((prev) => ({ ...prev, ...patch }));

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${on ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card text-ink hover:bg-subtle"}`;
  const turnBadge = (i: Inquiry) => {
    const tn = turnOf(i);
    return <Badge tone={turnTone[tn]}>{t.inquiries.turn[tn]}</Badge>;
  };
  // 締切（納品期限）か予定日時。近いものを目立たせる
  const when = (i: Inquiry) => {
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
              {t.kinds[k]}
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
                <tr key={i.id} className="border-t border-line align-top hover:bg-subtle">
                  <td className="py-3 pr-3">
                    <Link href={adminRoutes.inquiry(i.id)} className={`text-[15px] text-navy underline-offset-2 hover:underline ${i.readState === "unread" ? "font-bold" : "font-semibold"}`}>
                      {i.requester.name}
                    </Link>
                    <span className="block font-mono text-[11px] text-muted">{i.receiptNo}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block text-[12px] text-muted">
                      {t.kinds[i.kind]}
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
              <li key={i.id}>
                <Link href={adminRoutes.inquiry(i.id)} className="block rounded-card border border-line bg-card px-4 py-3 active:bg-subtle">
                  <div className="flex items-start justify-between gap-3">
                    <p className={`min-w-0 truncate text-[17px] text-ink ${i.readState === "unread" ? "font-bold" : "font-semibold"}`}>
                      {i.readState === "unread" && <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 -translate-y-0.5 rounded-full bg-navy" />}
                      {i.requester.name}
                      {i.readState === "unread" && <span className="sr-only">（{t.readState.unread}）</span>}
                    </p>
                    <span className="flex-none">{turnBadge(i)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[15px] leading-snug">
                    <span className="text-muted">{t.kinds[i.kind]}・</span>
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
