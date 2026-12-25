"use client";

// 管理画面の「アクセス」。2026-12-24 運営者が見本を見て決めた、業務用の形（飾り・例え・演出は入れない）:
// 今日／直近 7 日／直近 30 日の訪問者と PV → 日ごとの折れ線（と、押すと開く 1 日ごとの一覧）→ 楽譜・ページの表と、流入元・国・端末・言語の表 → 販売ページの流れ
// 数字は GA4（supabase/functions/analytics）から。未接続・読み込み中・エラー・データなしは、それぞれそのまま伝える（作った数字は出さない）

import { useEffect, useMemo, useRef, useState } from "react";
import { salesStepMissing } from "@/lib/salesFunnel";
import { useAdmin, useAdminData } from "../AdminContext";
import { bestDay, changeRatio, closedDays, dailySeries, firstRecordDay, knownSource, lastDays, mergeByLabel, pageRows, pageviewsByLocale, periodCoverage, previousDays, withShares, workRows, type DailyTraffic, type PageRow } from "../aggregate";
import { TrendChart } from "../charts";
import { fmtNumber, fmtPercent, fmtShortDate } from "../i18n";
import { chartPrimary, chartSoft } from "../theme";
import { inputClass, LoadState, NotConnected, PageTitle } from "../ui";
import { useWorks, type WorkName as Work } from "../works";

type Range = 7 | 30 | 90;
const ranges: readonly Range[] = [7, 30, 90];
// 表で最初に見せる行数
const PREVIEW = 6;
type Names = "ja" | "en";

export default function AnalyticsView() {
  const { t: all, locale } = useAdmin();
  const t = all.analytics;
  // 開きっぱなしで日をまたいだら、画面に戻ったときに日付を進めて読み直す
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && setToday((d) => (d.toDateString() === new Date().toDateString() ? d : new Date()));
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  const [range, setRange] = useState<Range>(30);
  const n = (v: number) => fmtNumber(Math.round(v), locale);
  const md = (iso: string) => fmtShortDate(iso, locale);

  // 1. 上の数字と折れ線の元（1 年分の日ごとの実数と、期間の人数）。期間の切り替えでは読み直さない。
  // GA4 は同時に受けられる数に上限があるので、一度に全部は頼まない（履歴 → 期間 → 前の期間 → 下の表の順）
  const overview = useAdminData(async (r) => {
    const iso = lastDays(today, 365);
    const w7 = closedDays(today, 7);
    const w30 = closedDays(today, 30);
    const total = (days: string[]) => r.trafficTotals(days[0], days[days.length - 1]);
    const [connected, history] = await Promise.all([r.analyticsConnected(), total(iso)]);
    // つながっているのに日ごとの数字が読めないときは、0 と見せずにエラーにする
    if (connected && !history) throw new Error("analytics_history");
    const daily = history?.daily ?? [];
    const first = firstRecordDay(daily);
    if (first === null) return { connected, daily, cur7: null, prev7: null, cur30: null, prev30: null };
    const [cur7, cur30] = await Promise.all([total(w7), total(w30)]);
    // 前の期間は、比べられるときだけ読む
    const prev = (days: string[]) => (periodCoverage(days, first).comparable ? total(previousDays(days)) : null);
    const [prev7, prev30] = await Promise.all([prev(w7), prev(w30)]);
    return { connected, daily, cur7, prev7, cur30, prev30 };
  }, [today]);
  const ready = overview.data !== undefined && overview.status !== "loading" && firstRecordDay(overview.data.daily) !== null;

  // 2. 下の表（選んだ期間）。1 つが読めなくても、ほかの表は出す（読めなかった表は null）
  const days = closedDays(today, range);
  const detail = useAdminData(
    async (r) => {
      if (!ready) return undefined;
      const [from, to] = [days[0], days[days.length - 1]];
      const [pages, referrers, countries, devices, sales] = await Promise.all([
        r.listAnalytics(from, to).catch(() => null),
        r.trafficBreakdown("referrer", from, to).catch(() => null),
        r.trafficBreakdown("country", from, to).catch(() => null),
        r.trafficBreakdown("device", from, to).catch(() => null),
        r.salesFunnel(from, to),
      ]);
      return { range, pages, referrers, countries, devices, sales };
    },
    [range, today, ready],
  );

  const o = overview.data;
  const d = detail.data;
  const daily = o?.daily ?? [];
  const first = firstRecordDay(daily);
  const best = bestDay(daily);
  const [yesterdayISO, todayISO] = lastDays(today, 2);
  const on = (date: string) => daily.find((r) => r.date === date) ?? { date, pageviews: 0, visitors: 0 };
  const series = dailySeries(days, daily);
  // 記録が 30 日を超えるまでは、90 日を選んでも 30 日と同じ絵になるので押せなくする
  const canUse90 = first !== null && first < closedDays(today, 30)[0];

  const periods = ([7, 30] as const).map((len) => {
    const days = closedDays(today, len);
    const cover = periodCoverage(days, first);
    const cur = len === 7 ? o?.cur7 : o?.cur30;
    const prev = len === 7 ? o?.prev7 : o?.prev30;
    const ratio = (key: "visitors" | "pageviews") => (cover.comparable && cur && prev ? changeRatio(cur[key], prev[key]) : null);
    return {
      len,
      label: t.lastDays(len),
      span: cover.full ? `${md(days[0])}–${md(days[days.length - 1])}` : first && cover.recorded ? t.since(md(first), cover.recorded) : "",
      visitors: cur ? n(cur.visitors) : "—",
      pageviews: cur ? n(cur.pageviews) : "—",
      dVisitors: ratio("visitors"),
      dPageviews: ratio("pageviews"),
    };
  });
  const now = { ...on(todayISO), label: t.today, span: `${md(todayISO)}　${t.counting}` };
  // 記録が今日からなら、昨日の数字は無い
  const past = (key: "visitors" | "pageviews") => t.yesterday(first !== null && first <= yesterdayISO ? n(on(yesterdayISO)[key]) : "—");

  return (
    <>
      <PageTitle title={t.title} />
      {o && !o.connected && (
        <div className="mb-5">
          <NotConnected>{t.connectNote}</NotConnected>
        </div>
      )}
      <LoadState status={overview.status === "loading" && o ? "ready" : overview.status} onRetry={overview.reload}>
        {first === null ? (
          o?.connected && <p className="border-y border-line py-10 text-center text-[14px] text-muted">{t.noData}</p>
        ) : (
          <>
            {/* 今日・7 日・30 日。スマホは表、広い画面は横に 3 つ */}
            <section aria-label={t.summary} id="an-summary">
              <table className="w-full border-collapse tabular-nums md:hidden">
                <thead>
                  <tr className="border-b border-line text-[12px] text-muted">
                    <th scope="col" className="px-0 pb-2 text-left font-normal">
                      <span className="sr-only">{all.common.period}</span>
                    </th>
                    <th scope="col" className="px-0 pb-2 text-right font-normal">
                      {t.visitors}
                    </th>
                    <th scope="col" className="w-[30%] px-0 pb-2 text-right font-normal">
                      {t.pv}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line/60">
                    <th scope="row" className="px-0 py-4 text-left align-bottom font-normal">
                      <span className="block text-[16px] font-semibold">{now.label}</span>
                      <span className="mt-1.5 block text-[12px] text-muted">{now.span}</span>
                    </th>
                    <td className="px-0 py-4 text-right align-bottom">
                      <span className="block text-[42px] font-semibold leading-none tracking-tight">{n(now.visitors)}</span>
                      <span className="mt-2 block text-[12px] text-muted">{past("visitors")}</span>
                    </td>
                    <td className="px-0 py-4 text-right align-bottom">
                      <span className="block text-[22px] font-medium leading-none">{n(now.pageviews)}</span>
                      <span className="mt-2 block text-[12px] text-muted">{past("pageviews")}</span>
                    </td>
                  </tr>
                  {periods.map((p, i) => (
                    <tr key={p.len} className={`border-b ${i === periods.length - 1 ? "border-line" : "border-line/60"}`}>
                      <th scope="row" className="px-0 py-3.5 text-left align-top font-normal">
                        <span className="block text-[15px] font-semibold leading-6">{p.label}</span>
                        <span className="mt-1 block text-[12px] text-muted">{p.dVisitors === null && p.dPageviews === null ? p.span : t.comparedWith(p.len)}</span>
                      </th>
                      <td className="px-0 py-3.5 text-right align-top">
                        <span className="block text-[24px] font-semibold leading-6">{p.visitors}</span>
                        <Delta ratio={p.dVisitors} className="mt-1 text-[12.5px]" />
                      </td>
                      <td className="px-0 py-3.5 text-right align-top">
                        <span className="block text-[18px] font-medium leading-6">{p.pageviews}</span>
                        <Delta ratio={p.dPageviews} className="mt-1 text-[12.5px]" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <dl className="hidden border-y border-line py-5 md:grid md:grid-cols-3">
                {[
                  { ...now, len: 0, visitors: n(now.visitors), pageviews: n(now.pageviews), noteV: past("visitors"), noteP: past("pageviews"), dVisitors: null, dPageviews: null },
                  ...periods.map((p) => ({ ...p, noteV: "", noteP: "" })),
                ].map((p, i) => (
                  <div key={p.len} className={`min-w-0 ${i ? "border-l border-line pl-5 lg:pl-7" : ""} pr-1`}>
                    <dt className="flex flex-wrap items-baseline gap-x-2.5 text-[14px] font-semibold">
                      {p.label}
                      <span className="text-[12px] font-normal text-muted">{p.span}</span>
                    </dt>
                    <dd className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
                      <span className="sr-only">{t.visitors}</span>
                      <span className="text-[40px] font-semibold leading-none tracking-tight">{p.visitors}</span>
                      <span className="text-[14px] text-muted">{t.people}</span>
                      <Note len={p.len} text={p.noteV} ratio={p.dVisitors} label={t.than(p.len)} />
                    </dd>
                    <dd className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
                      <span className="text-[13px] text-muted">{t.pv}</span>
                      <span className="text-[17px] font-medium leading-none">{p.pageviews}</span>
                      <Note len={p.len} text={p.noteP} ratio={p.dPageviews} label={t.than(p.len)} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* 日ごとの推移。期間の切り替えは、下の表にも効く */}
            <section aria-labelledby="an-trend" className="mt-8">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0 sm:flex sm:items-baseline sm:gap-3.5">
                  <h2 id="an-trend" className="text-[17px] font-bold">
                    {t.trend}
                  </h2>
                  {best && <p className="mt-0.5 text-[13px] text-muted tabular-nums sm:mt-0">{t.best(n(best.visitors), md(best.date))}</p>}
                </div>
                <div role="group" aria-label={all.common.period} className="inline-flex flex-none rounded-control border border-line bg-card">
                  {ranges.map((r) => {
                    const off = r === 90 && !canUse90;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={range === r}
                        disabled={off}
                        title={off ? t.needMoreDays : undefined}
                        onClick={() => setRange(r)}
                        className={`relative -m-px min-h-[36px] rounded-control border px-3 text-[13px] tabular-nums after:absolute after:-inset-y-1 after:inset-x-0 sm:px-4 ${range === r ? "border-navy bg-subtle font-semibold text-navy" : off ? "cursor-not-allowed border-transparent text-icon-muted" : "border-transparent text-muted hover:text-ink"}`}
                      >
                        {t.days(r)}
                      </button>
                    );
                  })}
                </div>
              </div>
              {series.length ? (
                <TrendChart
                  key={range}
                  title={t.trend}
                  dayLabel={t.date}
                  labels={series.map((r) => md(r.date))}
                  tips={series.map((r) => longDate(r.date, locale))}
                  series={[
                    { key: "visitors", label: t.visitors, color: chartPrimary, values: series.map((r) => r.visitors) },
                    { key: "pv", label: t.pv, color: chartSoft, values: series.map((r) => r.pageviews) },
                  ]}
                  format={n}
                />
              ) : (
                <p className="border-y border-line py-10 text-center text-[13px] text-muted">{t.fromTomorrow}</p>
              )}
              <DailyPanel today={on(todayISO)} days={series} />
            </section>

            {detail.status === "error" || !d ? (
              <div className="mt-8">
                <LoadState status={detail.status === "error" ? "error" : "loading"} onRetry={detail.reload}>
                  {null}
                </LoadState>
              </div>
            ) : (
              <div aria-busy={detail.status === "loading"} className={detail.status === "loading" ? "opacity-60" : undefined}>
                <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] lg:gap-12">
                  <PagesPanel pages={d.pages} period={t.lastDays(d.range)} />
                  <SourcesPanel data={d} period={t.lastDays(d.range)} />
                </div>
                {o?.connected && <SalesPanel sales={d.sales} period={t.lastDays(d.range)} />}
              </div>
            )}

            <p className="mt-10 border-t border-line pt-4 text-[12px] leading-relaxed text-muted">{t.footnote}</p>
          </>
        )}
      </LoadState>
    </>
  );
}

/** 増減の割合。小数は必ず 1 けた出して、上下でけたをそろえる */
const rate1 = (v: number, locale: Names) => new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);

/** 12月21日（月） */
function longDate(iso: string, locale: Names) {
  const at = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-GB", { month: locale === "ja" ? "long" : "short", day: "numeric", weekday: "short" }).format(at);
}

/** 増減。増えたら緑の ▲、減ったら赤の ▼（色が見分けられなくても形で分かる）。比べられないときは何も出さない */
function Delta({ ratio, className = "" }: { ratio: number | null; className?: string }) {
  const { t, locale } = useAdmin();
  if (ratio === null) return null;
  const flat = Math.abs(ratio) < 0.0005;
  return (
    <span className={`block font-semibold tabular-nums ${flat ? "text-muted" : ratio > 0 ? "text-up" : "text-error"} ${className}`}>
      {!flat && (
        <>
          <span aria-hidden="true" className="mr-1 text-[0.8em]">
            {ratio > 0 ? "▲" : "▼"}
          </span>
          <span className="sr-only">{ratio > 0 ? t.analytics.up : t.analytics.down}</span>
        </>
      )}
      {rate1(Math.abs(ratio), locale)}
    </span>
  );
}

function Note({ len, text, ratio, label }: { len: number; text: string; ratio: number | null; label: string }) {
  if (!len) return <span className="ml-1 text-[13px] text-muted">{text}</span>;
  if (ratio === null) return null;
  return (
    <span className="ml-1 inline-flex items-baseline gap-1.5 whitespace-nowrap text-[13px]">
      <span className="text-muted">{label}</span>
      <Delta ratio={ratio} />
    </span>
  );
}

/** 表の上の切り替え（下線つきの文字）。右端に、いま見ている期間を出す */
function Tabs<T extends string>({ value, options, onChange, label, period }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; period: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div role="group" aria-label={label} className="flex flex-wrap gap-x-5">
        {options.map((x) => (
          <button
            key={x.value}
            type="button"
            aria-pressed={value === x.value}
            onClick={() => onChange(x.value)}
            className={`min-h-[44px] border-b-2 text-[15px] ${value === x.value ? "border-navy font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <span className="flex-none text-[12px] text-muted">{period}</span>
    </div>
  );
}

/**
 * 1 日ごとの訪問者と PV（2026-12-25 運営者の指示。ふだんは閉じておき、押すと開く）。
 * 新しい日が上。今日は集計の途中なのでそう書く。日数は、上の 7・30・90 日の切り替えに合わせる
 */
function DailyPanel({ today, days }: { today: DailyTraffic; days: DailyTraffic[] }) {
  const { t: all, locale } = useAdmin();
  const t = all.analytics;
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const n = (v: number) => fmtNumber(v, locale);
  const rows = [today, ...[...days].reverse()];
  return (
    <div className="mt-4" id="an-daily">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="an-daily-list"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 border-y border-line text-left text-[15px] font-semibold text-navy hover:bg-subtle"
      >
        {t.dailyTitle}
        <span className="inline-flex flex-none items-center gap-1.5 text-[13px]">
          {open ? t.showLess : t.open}
          <Chevron up={open} />
        </span>
      </button>
      <div id="an-daily-list" hidden={!open}>
        <table className="w-full table-fixed border-collapse tabular-nums sm:max-w-[520px]">
          <caption className="sr-only">{t.dailyTitle}</caption>
          <thead>
            <tr className="border-b border-line text-[13px] text-muted">
              <th scope="col" className="px-0 py-2.5 text-left font-normal">
                {t.date}
              </th>
              <th scope="col" className="w-[27%] px-0 py-2.5 text-right font-normal">
                {t.visitors}
              </th>
              <th scope="col" className="w-[27%] px-0 py-2.5 text-right font-normal">
                {t.pv}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60 border-b border-line/60">
            {rows.map((r, i) => (
              <tr key={r.date}>
                <th scope="row" className="px-0 py-2.5 text-left text-[15px] font-normal">
                  {longDate(r.date, locale)}
                  {i === 0 && <span className="ml-2 whitespace-nowrap text-[12px] text-muted">{t.counting}</span>}
                </th>
                <td className="px-0 py-2.5 text-right text-[17px] font-semibold">{n(r.visitors)}</td>
                <td className="px-0 py-2.5 text-right text-[17px]">{n(r.pageviews)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.dailyNote}</p>
        {/* 長い一覧のいちばん下からでも閉じられるように。閉じたら、開いたボタンの所へ戻す */}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            toggle.current?.focus({ preventScroll: true });
            toggle.current?.scrollIntoView({ block: "center" });
          }}
          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold text-navy hover:underline"
        >
          {t.showLess}
          <Chevron up />
        </button>
      </div>
    </div>
  );
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={up ? "rotate-180" : ""}>
      <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
    </svg>
  );
}

type Row = { key: string; name: string; sub?: string; cells: string[] };

/** 数字の表。1 列目が名前、残りは右ぞろえの数字 */
function Figures({ caption, head, rows, mono = false }: { caption: string; head: string[]; rows: Row[]; mono?: boolean }) {
  return (
    <table className="mt-3 w-full table-fixed border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-line text-[12px] text-muted">
          {head.map((h, i) => (
            <th key={h} scope="col" className={`px-0 py-2.5 font-normal ${i ? `text-right ${i === 1 ? "w-[96px]" : "w-[64px]"}` : "text-left"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line/60 border-b border-line/60">
        {rows.map((r) => (
          <tr key={r.key} className="text-[14px]">
            <th scope="row" className="py-2.5 pl-0 pr-3 text-left font-normal leading-snug">
              <span className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2.5">
                <span className={`min-w-0 [overflow-wrap:anywhere] ${mono ? "text-[13px]" : "font-medium"}`}>{r.name}</span>
                {r.sub && <span className="text-[12px] text-muted">{r.sub}</span>}
              </span>
            </th>
            {r.cells.map((c, i) => (
              <td key={i} className={`px-0 py-2.5 text-right tabular-nums ${i ? "" : "font-medium"}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Empty({ failed }: { failed: boolean }) {
  const { t } = useAdmin();
  return <p className="mt-3 border-y border-line py-8 text-center text-[13px] text-muted">{failed ? t.analytics.loadFailed : t.analytics.noBreakdown}</p>;
}

/** 楽譜（作品ページ）と、すべてのページ */
function PagesPanel({ pages, period }: { pages: { path: string; pageviews: number; visitors: number }[] | null; period: string }) {
  const { t: all, locale } = useAdmin();
  const t = all.analytics;
  const [tab, setTab] = useState<"works" | "pages">("works");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const works = useWorks(locale);
  const n = (v: number) => fmtNumber(v, locale);
  const list = useMemo(() => (pages ? { works: workRows(pages), pages: pageRows(pages) } : null), [pages]);

  const toRow = (r: PageRow): Row => {
    const w = tab === "works" ? works?.get(r.key) : undefined;
    return { key: r.key, name: w?.title ?? r.key, sub: w?.composer || undefined, cells: [n(r.visitors), n(r.pageviews)] };
  };
  const rows = (list?.[tab] ?? []).map(toRow);
  const query = q.trim().toLowerCase();
  const hit = open && query ? rows.filter((r) => `${r.name} ${r.sub ?? ""} ${r.key}`.toLowerCase().includes(query)) : rows;
  const shown = open ? hit : rows.slice(0, PREVIEW);

  return (
    <section aria-label={t.pagesAndWorks} id="an-pages" className="min-w-0">
      <Tabs
        label={t.pagesAndWorks}
        period={period}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setOpen(false);
          setQ("");
        }}
        options={[
          { value: "works", label: t.works },
          { value: "pages", label: t.allPages },
        ]}
      />
      {rows.length === 0 ? (
        <Empty failed={!list} />
      ) : (
        <>
          {open && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={all.common.search} placeholder={all.common.search} className={`${inputClass} mt-3 max-w-xs`} />}
          {shown.length ? <Figures caption={tab === "works" ? t.works : t.allPages} head={[tab === "works" ? t.workName : t.path, t.visitorsSum, t.pv]} rows={shown} mono={tab === "pages"} /> : <p className="py-6 text-[13px] text-muted">{all.common.empty}</p>}
          {rows.length > PREVIEW && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold text-navy hover:underline">
              {open ? t.showLess : tab === "works" ? t.showAllWorks(n(rows.length)) : t.showAllPages(n(rows.length))}
              <Chevron up={open} />
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** 流入元・国・端末・言語 */
function SourcesPanel({ data, period }: { data: { pages: { path: string; pageviews: number }[] | null; referrers: { label: string; value: number }[] | null; countries: { label: string; value: number }[] | null; devices: { label: string; value: number }[] | null }; period: string }) {
  const { t: all, locale } = useAdmin();
  const t = all.analytics;
  const [tab, setTab] = useState<"referrers" | "countries" | "devices" | "locales">("referrers");
  const countryName = useMemo(() => countryNamer(locale), [locale]);
  const lists = {
    referrers: data.referrers && mergeByLabel(data.referrers, (raw) => { const k = knownSource(raw); return k ? t.sources[k as keyof typeof t.sources] : raw; }),
    countries: data.countries && mergeByLabel(data.countries, (raw) => (/^\(not set\)$/i.test(raw) ? t.sources.unknown : /^other$/i.test(raw) ? t.sources.other : countryName(raw))),
    devices: data.devices && mergeByLabel(data.devices, (raw) => t.deviceNames[raw.toLowerCase() as keyof typeof t.deviceNames] ?? raw),
    locales: data.pages && pageviewsByLocale(data.pages).filter((x) => x.value > 0).map((x) => ({ label: t.localeNames[x.locale], value: x.value })),
  };
  const list = lists[tab];
  const first = { referrers: t.route, countries: t.countries, devices: t.devices, locales: t.locales }[tab];
  return (
    <section aria-label={t.breakdowns} id="an-breakdowns" className="min-w-0">
      <Tabs
        label={t.breakdowns}
        period={period}
        value={tab}
        onChange={setTab}
        options={[
          { value: "referrers", label: t.referrers },
          { value: "countries", label: t.countries },
          { value: "devices", label: t.devices },
          { value: "locales", label: t.locales },
        ]}
      />
      {list?.length ? (
        <Figures
          caption={first}
          head={[first, tab === "locales" ? t.pv : t.visitors, t.share]}
          rows={withShares(list).map((r) => ({ key: r.label, name: r.label, cells: [fmtNumber(r.value, locale), shareText(r.share, locale)] }))}
        />
      ) : (
        <Empty failed={!list} />
      )}
    </section>
  );
}

const shareText = (v: number, locale: Names) => (v > 0 && v < 0.005 ? `<${fmtPercent(0.01, locale)}` : new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-US", { style: "percent", maximumFractionDigits: 0 }).format(v));

/** 販売ページの流れ（商品ごとの「見た → フォームを開いた → 送った」） */
function SalesPanel({ sales, period }: { sales: { product: keyof typeof salesStepMissing; view: number; form: number; submit: number }[] | null; period: string }) {
  const { t: all, locale } = useAdmin();
  const t = all.analytics;
  return (
    <section aria-labelledby="an-sales" className="mt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="an-sales" className="text-[17px] font-bold">
          {t.salesTitle}
        </h2>
        <span className="flex-none text-[12px] text-muted">{period}</span>
      </div>
      {sales?.length ? (
        <div className="overflow-x-auto">
          <table className="mt-3 w-full border-collapse text-[14px]">
            <caption className="sr-only">{t.salesTitle}</caption>
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                {[t.salesProduct, t.salesView, t.salesForm, t.salesSubmit, t.salesRate].map((h, i) => (
                  <th key={h} scope="col" className={`py-2.5 align-bottom font-normal ${i ? "min-w-[3.6em] pl-2 pr-0 text-right sm:pl-3" : "min-w-[7em] pl-0 text-left"} ${i === 3 ? "whitespace-nowrap" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 border-b border-line/60">
              {sales.map((s) => {
                const missing = salesStepMissing[s.product];
                const cell = (step: "view" | "form" | "submit") => (missing.includes(step) ? "—" : fmtNumber(s[step], locale));
                const rate = missing.includes("view") || missing.includes("submit") || !s.view ? "—" : fmtPercent(s.submit / s.view, locale);
                return (
                  <tr key={s.product}>
                    <th scope="row" className="py-2.5 pl-0 text-left font-medium leading-snug">
                      {t.salesProducts[s.product]}
                    </th>
                    {[cell("view"), cell("form"), cell("submit"), rate].map((c, i) => (
                      <td key={i} className="py-2.5 pl-2 pr-0 text-right tabular-nums sm:pl-3">
                        {c}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 border-y border-line py-8 text-center text-[13px] text-muted">{sales ? t.salesEmpty : t.salesError}</p>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.salesNote}</p>
    </section>
  );
}

/** GA4 の国名（英語）と 2 文字の国コードを、画面の言語の国名にする。知らない名前はそのまま */
function countryNamer(locale: Names): (raw: string) => string {
  const out = new Intl.DisplayNames([locale], { type: "region" });
  const en = new Intl.DisplayNames(["en"], { type: "region" });
  const byName = new Map<string, string>([["hong kong", "HK"], ["macao", "MO"], ["myanmar (burma)", "MM"], ["turkey", "TR"], ["türkiye", "TR"]]);
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = en.of(code);
      if (name && name !== code && !byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), code);
    }
  return (raw) => {
    const code = /^[A-Z]{2}$/.test(raw) ? raw : byName.get(raw.toLowerCase());
    return (code && out.of(code)) || raw;
  };
}
