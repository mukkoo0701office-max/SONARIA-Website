"use client";

// 管理画面「収益」（決定 0042）。月ごとの表（押すと開く内訳）と、先月までの折れ線。数え方の正本はデータベースの private.revenue_rows
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { TrendChart } from "../charts";
import { fmtMoney } from "../i18n";
import { chartPrimary } from "../theme";
import type { RevenueRow, RevenueWaiting } from "../types";
import { adminRoutes, Badge, buttonPrimary, buttonSecondary, Card, LoadState, PageTitle } from "../ui";
import { revenueCopy } from "./copy";
import { byCategory, revenueMonths, type RevenueMonth } from "./months";
import { monthName, usdText } from "./RevenueCard";
import { EntrySheet, LessonSheet, RecordSheet } from "./RevenueSheets";

type Sheet = { kind: "add"; day: string } | { kind: "entry" | "lesson"; row: RevenueRow } | { kind: "record"; item: RevenueWaiting };
const CHART_MONTHS = 12;
const md = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;

export default function RevenueView() {
  const { locale, repo } = useAdmin();
  const c = revenueCopy(locale);
  const asked = useSearchParams()?.get("m") ?? "";
  const data = useAdminData((r) => r.revenue.get());
  const d = data.data;
  const [open, setOpen] = useState<string[]>(/^\d{4}-\d{2}$/.test(asked) ? [asked] : []);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const months = d ? revenueMonths(d.rows, d.today) : [];
  const now = d?.today.slice(0, 7);
  // 今月は途中なので折れ線に入れない（下がったように見えるため）
  const closed = months.filter((m) => m.month !== now).slice(0, CHART_MONTHS).reverse();
  const done = () => {
    setSheet(null);
    data.reload();
  };

  async function markMonth(month: string, n: number) {
    if (!window.confirm(c.markAsk(monthName(month, c.monthLabel), n))) return;
    setBusy(true);
    setFailed(false);
    try {
      await repo!.revenue.markMonthPaid(month);
      data.reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title={c.title} actions={d && <button type="button" className={`${buttonPrimary} min-h-[44px]`} onClick={() => setSheet({ kind: "add", day: d.today })}>{c.add}</button>} />
      <LoadState status={data.status === "loading" && d ? "ready" : data.status} onRetry={data.reload}>
        {d && (
          <div className="grid gap-4">
            {failed && <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">{c.failed}</p>}
            {d.waiting.length > 0 && (
              <Card title={c.waitingTitle(d.waiting.length)} id="rv-waiting">
                <p className="mb-2 text-[13px] text-muted">{c.waitingHelp}</p>
                <ul className="divide-y divide-line">
                  {d.waiting.map((w) => (
                    <li key={w.requestId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(w.requestId)}`} className="inline-flex min-h-[44px] min-w-0 flex-wrap items-center gap-x-2 text-[15px] text-navy underline">
                        <span className="sr-only">{c.waitingOpen}: </span>
                        {w.name} <span className="tabular-nums">{w.days.map(md).join(locale === "ja" ? "、" : ", ")}</span>
                      </Link>
                      <button type="button" className={`${buttonSecondary} min-h-[44px]`} onClick={() => setSheet({ kind: "record", item: w })}>{c.waitingDo}</button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title={c.cardTitle} id="rv-months">
              <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 border-b border-line pb-1.5 text-[12px] font-semibold text-muted">
                <span>{c.month}</span>
                <span className="min-w-[84px] text-right">{c.total}</span>
                <span className="min-w-[76px] whitespace-nowrap text-right">{c.paid}</span>
              </div>
              <ul className="divide-y divide-line">
                {months.map((m) => {
                  const on = open.includes(m.month);
                  return (
                    <li key={m.month}>
                      <button
                        type="button"
                        aria-expanded={on}
                        aria-controls={`rv-${m.month}`}
                        onClick={() => setOpen(on ? open.filter((x) => x !== m.month) : [...open, m.month])}
                        className="grid min-h-[52px] w-full grid-cols-[1fr_auto_auto] items-center gap-x-3 text-left tabular-nums hover:bg-paper"
                      >
                        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[15px]">
                          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={`flex-none text-muted ${on ? "rotate-90" : ""}`}><path d="M3 1.5 7 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          <span className="whitespace-nowrap">{monthName(m.month, c.monthLabel)}</span>
                          {m.month === now && <span className="text-[12px] text-muted">{c.current}</span>}
                        </span>
                        <span className="min-w-[84px] text-right text-[17px] font-bold">
                          <span className="sr-only">{c.total} </span>
                          {fmtMoney(m.total, locale)}
                          {m.usd > 0 && <span className="block text-[12px] font-normal text-muted">{c.usd(usdText(m.usd, locale))}</span>}
                        </span>
                        <span className="min-w-[76px] text-right text-[14px] text-muted"><span className="sr-only">{c.paid} </span>{fmtMoney(m.paid, locale)}</span>
                      </button>
                      {on && (
                        <div id={`rv-${m.month}`} className="mb-3 rounded-control bg-paper px-3 py-2">
                          <MonthRows m={m} busy={busy} upcoming={m.month === now ? d.upcoming : 0} onEdit={(row) => setSheet({ kind: row.source === "manual" ? "entry" : "lesson", row })} onMark={(n) => markMonth(m.month, n)} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>

            {closed.length >= 3 && closed.some((m) => m.total > 0) && (
              <Card title={c.trend} id="rv-trend">
                <TrendChart
                  title={c.trend}
                  dayLabel={c.month}
                  labels={closed.map((m) => c.shortMonth(Number(m.month.slice(5, 7))))}
                  tips={closed.map((m) => monthName(m.month, c.monthLabel))}
                  series={[{ key: "total", label: c.total, color: chartPrimary, values: closed.map((m) => m.total) }]}
                  format={(n) => fmtMoney(Math.round(n), locale)}
                />
              </Card>
            )}

            <details className="rounded-card border border-line bg-card px-4 py-3">
              <summary className="cursor-pointer text-[14px] font-semibold">{c.howTitle}</summary>
              <ul className="mt-2 grid list-disc gap-1 pl-5 text-[13px] leading-relaxed text-muted">
                {c.how.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </details>
          </div>
        )}
      </LoadState>
      {d && sheet?.kind === "add" && <EntrySheet row={null} today={d.today} defaultDay={sheet.day} onClose={() => setSheet(null)} onDone={done} />}
      {d && sheet?.kind === "entry" && <EntrySheet row={sheet.row} today={d.today} defaultDay={sheet.row.day} onClose={() => setSheet(null)} onDone={done} />}
      {d && sheet?.kind === "lesson" && <LessonSheet row={sheet.row} today={d.today} onClose={() => setSheet(null)} onDone={done} />}
      {d && sheet?.kind === "record" && <RecordSheet item={sheet.item} today={d.today} onClose={() => setSheet(null)} onDone={done} />}
    </>
  );
}

/** 1 か月の内訳。レッスンと手入力は押すと直せる。支払いは案件へ */
function MonthRows({ m, busy, upcoming, onEdit, onMark }: { m: RevenueMonth; busy: boolean; upcoming: number; onEdit: (row: RevenueRow) => void; onMark: (n: number) => void }) {
  const { locale } = useAdmin();
  const c = revenueCopy(locale);
  const cats = byCategory(m.rows);
  const unrecorded = m.rows.filter((r) => !r.paid && r.amount > 0).length;
  const line = (r: RevenueRow) => (
    <>
      <span className="w-10 flex-none tabular-nums text-muted">{md(r.day)}</span>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{r.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
          {[c.category[r.category], r.note && c.note[r.note], r.source === "manual" && c.manual, r.autoAmount !== null && r.amount !== r.autoAmount && c.edited].filter(Boolean).join("・")}
          {r.amount > 0 && <Badge tone={r.paid ? "good" : "neutral"}>{r.paid ? c.isPaid : c.notRecorded}</Badge>}
        </span>
      </span>
      <span className="flex-none text-right font-semibold tabular-nums">{r.note === "monthly_included" && r.amount === 0 ? "—" : r.currency === "USD" ? usdText(r.amount, locale) : fmtMoney(r.amount, locale)}</span>
    </>
  );
  const cls = "flex min-h-[52px] w-full items-center gap-2 py-1.5 text-left text-[14px]";
  return (
    <>
      {upcoming > 0 && <p className="py-1 text-[12px] text-muted">{c.upcoming(upcoming)}</p>}
      {m.rows.length === 0 && <p className="py-1 text-[13px] text-muted">{c.none}</p>}
      {cats.length > 1 && <p className="py-1 text-[13px] tabular-nums">{cats.map((x) => `${c.category[x.category]} ${fmtMoney(x.total, locale)}`).join(" ／ ")}</p>}
      <ul className="divide-y divide-line">
        {m.rows.map((r) => (
          <li key={`${r.source}-${r.ref}`}>
            {r.source !== "payment" && r.source !== "invoice" ? (
              <button type="button" onClick={() => onEdit(r)} className={`${cls} hover:bg-card`}>{line(r)}</button>
            ) : (
              <Link href={r.source === "payment" && r.linkId ? adminRoutes.inquiry(r.linkId) : adminRoutes.advisory} className={`${cls} hover:bg-card`}><span className="sr-only">{r.source === "payment" ? c.openCase : c.openContract}: </span>{line(r)}</Link>
            )}
          </li>
        ))}
      </ul>
      {unrecorded > 0 && (
        <button type="button" disabled={busy} onClick={() => onMark(unrecorded)} className={`${buttonSecondary} my-2 min-h-[44px] w-full sm:w-auto`}>{c.markMonth(unrecorded)}</button>
      )}
    </>
  );
}
