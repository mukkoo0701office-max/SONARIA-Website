"use client";

// 管理画面の「アクセス」。2026-12-11 運営者の要望で、人が読みやすい順に組み直した:
// 期間の合計（PV・訪問者と前の期間との比較）→ 推移（既定は日別）と日別の表 → 内訳（言語・流入元・デバイス・国）→ ページ別（閉じておく）
// 2026-12-23 運営者の依頼「ワクワクする・直近の最高数字」で、いちばん上に記録の板（自己ベスト型。records/RecordBoard.tsx）を置き、
// 期間の合計はカウントアップ・小さな折れ線・前の期間との差の札で見せる。期間の既定は、週ごとの伸びが見える 7 日にした
// 数字は GA4（supabase/functions/analytics）から。未接続・読み込み中・エラー・データなしは、それぞれそのまま伝える（作った数字は出さない）

import { useMemo, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { bucket, comparePeriods, comparisonWindows, dailyRows, exactDailyVisitors, lastDays, pageviewsByLocale, periodTotals, previousDays, trafficByDay, type PeriodComparison } from "../aggregate";
import { LineChart, RankBars, Sparkline, type ChartMark } from "../charts";
import { fmtNumber, fmtPercent, fmtShortDate } from "../i18n";
import { recordCopy } from "../records/copy";
import { CountUp } from "../records/motion";
import { RecordBoard, RecordBoardLoading } from "../records/RecordBoard";
import { dayRecord } from "../records/records";
import { useTrafficHistory } from "../records/useHistory";
import { chartPrimary, chartSecondary, toneClass } from "../theme";
import type { AnalyticsMetric } from "../types";
import { salesStepMissing } from "@/lib/salesFunnel";
import { Card, inputClass, LoadState, NotConnected, PageTitle, Segmented, Table } from "../ui";

type Range = 7 | 30 | 90;
type Cat = "all" | AnalyticsMetric["category"];
const cats: AnalyticsMetric["category"][] = ["home", "scores", "work", "teachers", "service", "form", "other"];
// 日別の表で最初に見せる日数（残りは「すべて表示」で開く）
const DAILY_PREVIEW = 7;

export default function AnalyticsView() {
  const { t, locale } = useAdmin();
  const today = new Date();
  const [range, setRange] = useState<Range>(7);
  const [gran, setGran] = useState<"day" | "week" | "month">("day");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Cat>("all");
  const [sort, setSort] = useState<"pageviews" | "visitors" | "path">("pageviews");
  const [allDays, setAllDays] = useState(false);
  const days = lastDays(today, range);
  const prevDays = previousDays(days);
  // 前の期間との比較は、集計の済んだ日だけで行う（今日・昨日を外す。合計の期間とはずれるので画面に日付を出す）
  const cmpWin = comparisonWindows(today, range);

  const data = useAdminData(
    async (r) => {
      const from = days[0];
      const to = days[days.length - 1];
      // 前の期間は別に取る（同じ呼び出しで 2 倍の期間を取ると、GA4 の行数の上限に近づくため）。
      // 比較の窓は今日・昨日を外すぶん 2 日前へずれるので、合計の期間より前を比較の「その前」の初日から取る
      const [connected, metrics, prevMetrics, totals, referrers, devices, countries, downloads, forms, sales] = await Promise.all([
        r.analyticsConnected(),
        r.listAnalytics(from, to),
        // 比較・内訳は読めなくても空にして、今の期間の数字は出す（GA4 の一時的なエラーで画面ごと止めない）
        r.listAnalytics(cmpWin.previous[0], prevDays[prevDays.length - 1]).catch(() => []),
        r.trafficTotals(from, to),
        r.trafficBreakdown("referrer", from, to).catch(() => []),
        r.trafficBreakdown("device", from, to).catch(() => []),
        r.trafficBreakdown("country", from, to).catch(() => []),
        r.scoreDownloads(),
        r.formFunnel(),
        r.salesFunnel(from, to),
      ]);
      return { connected, metrics, prevMetrics, totals, referrers, devices, countries, downloads, forms, sales };
    },
    [range],
  );
  const d = data.data;
  // 記録（数え始めから今日まで）。期間の切り替えとは別に1回だけ読む
  const history = useTrafficHistory();
  const rc = recordCopy[locale];
  const n = (v: number) => fmtNumber(Math.round(v), locale);

  const metrics = d?.metrics ?? [];
  const prevMetrics = d?.prevMetrics ?? [];
  const hasData = metrics.length > 0 || prevMetrics.length > 0;

  // 期間の合計と推移はサイト全体（カテゴリの絞り込みはページ別の表だけに効く）
  // PV は日付×ページの和で日別の表と一致する。訪問者はページごとに重ねて数えないよう、GA4 の日ごとの実数で置き換える
  const byDay = trafficByDay(metrics, days);
  const totals = d?.totals ?? null;
  const traffic = { pv: byDay.pv, visitors: exactDailyVisitors(days, byDay.visitors, totals?.daily ?? null) };
  // 上部の大きな数字は表示中の期間（今日・昨日を含む）の合計。前の期間との比較だけ、集計の済んだ日の窓で行う
  const period = periodTotals(traffic, totals);
  const allMetrics = [...metrics, ...prevMetrics];
  const cmpCur = trafficByDay(allMetrics, cmpWin.current);
  const cmpPrev = trafficByDay(allMetrics, cmpWin.previous);
  const pvCmp = comparePeriods(cmpCur.pv, cmpPrev.pv);
  const visCmp = comparePeriods(cmpCur.visitors, cmpPrev.visitors);
  const prevDaysWithData = cmpPrev.pv.filter((v) => v > 0).length;
  const cmpFrom = fmtShortDate(cmpWin.current[0], locale);
  const cmpTo = fmtShortDate(cmpWin.current[cmpWin.current.length - 1], locale);
  const pvB = bucket(days, traffic.pv, gran);
  const visB = bucket(days, traffic.visitors, gran);
  const rows = dailyRows(days, traffic.pv, traffic.visitors);
  // 小さな折れ線は、集計の済んだ日だけ（比較と同じ窓）。今日の途中の数字で下がって見えないようにする
  const exact = new Map((history.days ?? []).map((x) => [x.date, x.visitors]));
  const spark = { pv: cmpCur.pv, visitors: cmpWin.current.map((day, i) => exact.get(day) ?? cmpCur.visitors[i]) };
  // 自己ベストの日が表示中の期間にあれば、日別のグラフと表に印を付ける
  const bestPv = history.days ? dayRecord(history.days, "pageviews")?.best.date : undefined;
  const bestVisitors = history.days ? dayRecord(history.days, "visitors")?.best.date : undefined;
  const marks: ChartMark[] =
    gran !== "day"
      ? []
      : [
          { seriesKey: "pv", index: days.indexOf(bestPv ?? ""), values: traffic.pv },
          { seriesKey: "visitors", index: days.indexOf(bestVisitors ?? ""), values: traffic.visitors },
        ]
          .filter((m) => m.index >= 0)
          .map((m) => ({ seriesKey: m.seriesKey, index: m.index, label: rc.mark(n(m.values[m.index])) }));
  const bestTag = <span className="mr-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-navy">{rc.best}</span>;
  const shownRows = allDays ? rows : rows.slice(0, DAILY_PREVIEW);

  const localeItems = pageviewsByLocale(metrics).map((x) => ({ key: x.locale, label: t.analytics.localeNames[x.locale], value: x.value }));
  const toItems = (list: { label: string; value: number }[] | undefined) => (list ?? []).map((r) => ({ key: r.label, label: r.label, value: r.value }));

  const pages = useMemo(() => {
    const map = new Map<string, { path: string; category: AnalyticsMetric["category"]; pageviews: number; visitors: number }>();
    for (const m of metrics) {
      if (cat !== "all" && m.category !== cat) continue;
      const row = map.get(m.path) ?? { path: m.path, category: m.category, pageviews: 0, visitors: 0 };
      row.pageviews += m.pageviews;
      row.visitors += m.visitors;
      map.set(m.path, row);
    }
    const query = q.trim().toLowerCase();
    return [...map.values()].filter((r) => !query || r.path.toLowerCase().includes(query)).sort((a, b) => (sort === "path" ? a.path.localeCompare(b.path) : b[sort] - a[sort]));
  }, [metrics, cat, q, sort]);
  const pageCount = useMemo(() => new Set(metrics.map((m) => m.path)).size, [metrics]);

  // 前の期間との比較（前の期間が 0 なら比べない）。比べる窓は合計の期間と違うので、日付と両方の値を出す
  const changeLine = (c: PeriodComparison) =>
    c.ratio === null ? (
      <p className="mt-2 text-[12px] text-muted">{t.analytics.noPrevious}</p>
    ) : (
      <>
        {/* 増えたら緑の札、減ったら灰の札（赤で責めない）。向きは三角と符号でも示す */}
        <p className="mt-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[14px] font-bold tabular-nums ${c.diff > 0 ? toneClass.good : toneClass.neutral}`}>
            {c.diff !== 0 && (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
                <path d={c.diff > 0 ? "M5 1.5 9 8.5H1z" : "M5 8.5 1 1.5h8z"} />
              </svg>
            )}
            {t.analytics.change(fmtPercent(c.ratio, locale, true), `${c.diff > 0 ? "+" : ""}${n(c.diff)}`)}
          </span>
        </p>
        <p className="mt-1.5 text-[12px] text-muted">{t.analytics.vsPrevious(range, cmpFrom, cmpTo)}</p>
        <p className="mt-0.5 text-[12px] text-muted tabular-nums">{t.analytics.compareValues(n(c.current), n(c.previous))}</p>
      </>
    );

  return (
    <>
      <PageTitle
        title={t.analytics.title}
        actions={
          <Segmented
            label={t.common.period}
            value={String(range) as "7" | "30" | "90"}
            onChange={(v) => {
              setRange(Number(v) as Range);
              setAllDays(false);
            }}
            options={(["7", "30", "90"] as const).map((v) => ({ value: v, label: t.common.days(Number(v)) }))}
          />
        }
      />
      {/* GA4 につながっていれば出典の注記、つながっていなければ「未接続」（supabase/functions/analytics） */}
      {d?.connected ? <p className="mt-2 text-xs text-muted">{t.analytics.ga4Note}</p> : <NotConnected>{t.analytics.connectNote}</NotConnected>}
      <LoadState status={data.status === "loading" && !d ? "loading" : data.status} onRetry={data.reload}>
        {/* 0. 自己ベスト（主役）。記録が読めないときは出さない */}
        {d?.connected && (history.days ? <RecordBoard days={history.days} /> : history.loading ? <RecordBoardLoading /> : null)}
        {!hasData ? (
          // 未接続のときは上の「未接続」の案内だけにする。接続済みで 0 件なら、そのことを書く
          d?.connected && <p className="mt-4 rounded-card border border-line bg-card p-5 text-center text-[13px] text-muted">{t.analytics.noData}</p>
        ) : (
          <>
            {/* 1. 期間の合計（PV・訪問者） */}
            <Card title={t.analytics.summaryTitle(range)} id="an-summary" className="mt-4">
              <dl className="grid gap-5 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-line">
                <div className="min-w-0 sm:pr-5">
                  <dt className="text-[13px] font-semibold">
                    {t.analytics.pv}
                    <span className="ml-2 font-normal text-muted">{t.analytics.pvHint}</span>
                  </dt>
                  <dd>
                    <p className="mt-1 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                      <span className="text-[44px] font-bold leading-tight text-navy">
                        <CountUp value={period.pv} format={n} />
                      </span>
                      <Sparkline values={spark.pv} />
                    </p>
                    {changeLine(pvCmp)}
                  </dd>
                </div>
                <div className="min-w-0 border-t border-line pt-5 sm:border-t-0 sm:pl-5 sm:pt-0">
                  <dt className="text-[13px] font-semibold">{t.analytics.visitors}</dt>
                  <dd>
                    <p className="mt-1 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                      <span className="text-[44px] font-bold leading-tight text-navy">
                        <CountUp value={period.visitors} format={n} />
                      </span>
                      <Sparkline values={spark.visitors} />
                    </p>
                    {changeLine(visCmp)}
                    <p className="mt-2 text-[11px] leading-relaxed text-muted">{period.exact ? t.analytics.visitorsExactHint : t.analytics.visitorsHint}</p>
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-[12px] text-muted">{t.analytics.lagNote}</p>
              {pvCmp.ratio !== null && prevDaysWithData < range && <p className="mt-1 text-[12px] text-muted">{t.analytics.partialPrevious(prevDaysWithData, range)}</p>}
            </Card>

            {/* 2. 推移（既定は日別）と日別の表 */}
            <Card
              title={t.analytics.trendTitle(t.analytics.granularity[gran])}
              id="an-trend"
              className="mt-4"
              actions={<Segmented label={t.common.period} value={gran} onChange={setGran} options={(["day", "week", "month"] as const).map((g) => ({ value: g, label: t.analytics.granularity[g] }))} />}
            >
              <LineChart
                title={t.analytics.trendTitle(t.analytics.granularity[gran])}
                labels={pvB.labels.map((l) => (gran === "month" ? l : fmtShortDate(l, locale)))}
                series={[
                  { key: "pv", label: t.analytics.pv, color: chartPrimary, values: pvB.values },
                  { key: "visitors", label: t.analytics.visitors, color: chartSecondary, values: visB.values },
                ]}
                format={n}
                marks={marks}
                pending={d?.connected && gran === "day" ? { points: 2, label: rc.pending } : undefined}
              />
              <h3 className="mt-5 text-[14px] font-bold">{t.analytics.dailyTable}</h3>
              <table id="an-daily" className="mt-2 w-full border-collapse text-left text-[13px]">
                <caption className="sr-only">{t.analytics.dailyTable}</caption>
                <thead className="border-b border-line text-[12px] text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.analytics.date}
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">
                      {t.analytics.pv}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t.analytics.visitors}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shownRows.map((r) => (
                    <tr key={r.date}>
                      <th scope="row" className="py-2 pr-3 font-normal tabular-nums">
                        {fmtShortDate(r.date, locale)}
                      </th>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {r.date === bestPv && bestTag}
                        {n(r.pv)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {r.date === bestVisitors && bestTag}
                        {n(r.visitors)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > DAILY_PREVIEW && (
                <button
                  type="button"
                  aria-expanded={allDays}
                  aria-controls="an-daily"
                  onClick={() => setAllDays((v) => !v)}
                  className="mt-3 min-h-[44px] rounded-button px-2 text-[13px] font-semibold text-navy underline underline-offset-2 hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
                >
                  {allDays ? t.analytics.showFewer(DAILY_PREVIEW) : t.analytics.showAll(rows.length)}
                </button>
              )}
            </Card>

            {/* 3. 内訳（ページ別より上に置く） */}
            <section aria-labelledby="an-breakdowns" className="mt-6">
              <h2 id="an-breakdowns" className="text-[16px] font-bold">
                {t.analytics.breakdowns}
              </h2>
              <p className="mt-1 text-[12px] text-muted">{t.analytics.shareNote}</p>
              <div className="mt-3 grid gap-4 lg:grid-cols-2">
                {(
                  [
                    { id: "an-locales", title: t.analytics.locales, items: localeItems.some((x) => x.value > 0) ? localeItems : [], unit: t.analytics.unitPv },
                    { id: "an-ref", title: t.analytics.referrers, items: toItems(d?.referrers), unit: t.analytics.unitVisitors },
                    { id: "an-dev", title: t.analytics.devices, items: toItems(d?.devices), unit: t.analytics.unitVisitors },
                    { id: "an-country", title: t.analytics.countries, items: toItems(d?.countries).map((x) => ({ ...x, label: rc.countries[x.label] ?? x.label })), unit: t.analytics.unitVisitors },
                  ] as const
                ).map((b) => (
                  <Card key={b.id} title={b.title} id={b.id}>
                    {b.items.length ? <RankBars items={[...b.items]} format={n} showShare /> : <p className="py-4 text-center text-[13px] text-muted">{t.analytics.noBreakdown}</p>}
                    <p className="mt-3 text-[11px] leading-relaxed text-muted">{b.unit}</p>
                  </Card>
                ))}
              </div>
            </section>

            {/* 4. ページ別（必要なときに開く。検索・並べ替え・カテゴリはこの中だけに効く） */}
            <details className="group mt-6 min-w-0 rounded-card border border-line bg-card">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-3 hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy sm:px-5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold">{t.analytics.pagesSummary(pageCount)}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">{t.analytics.pagesHint}</span>
                </span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <div className="border-t border-line p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap gap-2">
                  <label className="sr-only" htmlFor="an-q">
                    {t.common.search}
                  </label>
                  <input id="an-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.common.search} className={`${inputClass} max-w-xs`} />
                  <label className="sr-only" htmlFor="an-sort">
                    {t.common.sortBy}
                  </label>
                  <select id="an-sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={`${inputClass} w-auto`}>
                    <option value="pageviews">
                      {t.common.sortBy}: {t.analytics.pv}
                    </option>
                    <option value="visitors">{t.analytics.visitors}</option>
                    <option value="path">{t.analytics.path}</option>
                  </select>
                  <label className="sr-only" htmlFor="an-cat">
                    {t.analytics.category}
                  </label>
                  <select id="an-cat" value={cat} onChange={(e) => setCat(e.target.value as Cat)} className={`${inputClass} w-auto`}>
                    <option value="all">
                      {t.analytics.category}: {t.common.all}
                    </option>
                    {cats.map((c) => (
                      <option key={c} value={c}>
                        {t.analytics.categories[c]}
                      </option>
                    ))}
                  </select>
                </div>
                {pages.length ? (
                  <Table
                    caption={t.analytics.pages}
                    head={
                      <tr>
                        <th className="py-2 pr-3 font-semibold">{t.analytics.path}</th>
                        <th className="py-2 pr-3 font-semibold">{t.analytics.category}</th>
                        <th className="py-2 pr-3 text-right font-semibold">{t.analytics.pv}</th>
                        <th className="py-2 text-right font-semibold">{t.analytics.visitors}</th>
                      </tr>
                    }
                  >
                    {pages.map((p) => (
                      <tr key={p.path}>
                        <td className="break-all py-2 pr-3 font-mono text-[12px]">{p.path}</td>
                        <td className="py-2 pr-3">{t.analytics.categories[p.category]}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{n(p.pageviews)}</td>
                        <td className="py-2 text-right tabular-nums">{n(p.visitors)}</td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <p className="py-4 text-center text-[13px] text-muted">{t.common.empty}</p>
                )}
              </div>
            </details>
          </>
        )}

        {/* 販売ページの流れ（GA4。商品ごとの「見た → フォームを開いた → 送った」。稼ぐ目標2）。未接続のときは上の案内だけにする */}
        {d?.connected && (
          <Card title={t.analytics.salesTitle} id="an-sales" className="mt-6">
            {d.sales == null ? (
              <p className="py-4 text-center text-[13px] text-muted">{t.analytics.salesError}</p>
            ) : d.sales.length ? (
              <Table
                caption={t.analytics.salesTitle}
                head={
                  <tr>
                    <th className="py-2 pr-3 font-semibold">{t.analytics.salesProduct}</th>
                    <th className="py-2 pr-3 text-right font-semibold">{t.analytics.salesView}</th>
                    <th className="py-2 pr-3 text-right font-semibold">{t.analytics.salesForm}</th>
                    <th className="py-2 pr-3 text-right font-semibold">{t.analytics.salesSubmit}</th>
                    <th className="py-2 text-right font-semibold">{t.analytics.salesRate}</th>
                  </tr>
                }
              >
                {d.sales.map((s) => {
                  const missing = salesStepMissing[s.product];
                  const cell = (step: "view" | "form" | "submit") => (missing.includes(step) ? "—" : n(s[step]));
                  const rate = missing.includes("view") || missing.includes("submit") || !s.view ? "—" : fmtPercent(s.submit / s.view, locale);
                  return (
                    <tr key={s.product}>
                      <td className="py-2 pr-3">{t.analytics.salesProducts[s.product]}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{cell("view")}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{cell("form")}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{cell("submit")}</td>
                      <td className="py-2 text-right tabular-nums">{rate}</td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <p className="py-4 text-center text-[13px] text-muted">{t.analytics.salesEmpty}</p>
            )}
            <p className="mt-2 text-[12px] text-muted">{t.analytics.salesNote}</p>
          </Card>
        )}

        {/* GA4 とは別の集計（人気の楽譜・フォーム） */}
        <Card title={t.analytics.ranking} id="an-dl" className="mt-6">
          {d?.downloads.length ? (
            <RankBars items={d.downloads.map((r) => ({ key: r.workId, label: r.title, value: r.downloads }))} format={n} />
          ) : (
            <p className="py-4 text-center text-[13px] text-muted">{t.analytics.notCollected}</p>
          )}
        </Card>

        <Card title={t.analytics.forms} id="an-forms" className="mt-4">
          {d?.forms.length ? (
            <Table
              caption={t.analytics.forms}
              head={
                <tr>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.kind}</th>
                  <th className="py-2 pr-3 text-right font-semibold">{t.analytics.formViews}</th>
                  <th className="py-2 pr-3 text-right font-semibold">{t.analytics.formSubmits}</th>
                  <th className="py-2 text-right font-semibold">{t.analytics.formRate}</th>
                </tr>
              }
            >
              {d.forms.map((f) => (
                <tr key={f.kind}>
                  <td className="py-2 pr-3">{t.kinds[f.kind as keyof typeof t.kinds] ?? f.kind}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{n(f.views)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{n(f.submissions)}</td>
                  <td className="py-2 text-right tabular-nums">{fmtPercent(f.views ? f.submissions / f.views : 0, locale)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <p className="py-4 text-center text-[13px] text-muted">{t.analytics.notCollected}</p>
          )}
        </Card>
      </LoadState>
    </>
  );
}
