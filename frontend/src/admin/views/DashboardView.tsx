"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { todoCounts, lastDays } from "../aggregate";
import { LineChart } from "../charts";
import { labApps, startCopy } from "../labEntry";
import { fmtDate, fmtNumber, fmtShortDate } from "../i18n";
import RevenueCard from "../revenue/RevenueCard";
import { chartPrimary, chartSoft, caseTone } from "../theme";
import { countBadges } from "../badges";
import { adminRoutes, Badge, Card, daysUntil, LoadState, PageTitle, StatTile } from "../ui";

export default function DashboardView() {
  const { t, locale, repo } = useAdmin();
  const today = new Date();
  // やること（サーバーの表から。通知メールと同じ文言）。開いたときに、送れていない通知を送り直す
  const next = useAdminData((r) => r.listNextActions(locale === "en" ? "en" : "ja"), [locale]);
  useEffect(() => {
    void repo?.dispatchNotifications().catch(() => undefined);
  }, [repo]);
  const days = lastDays(today, 7);

  const data = useAdminData(async (repo) => {
    // PDF の不審なアクセス・システムのお知らせは、本番でデータの入口が無い（いつも空）ので出さない（2026-12-13 管理画面の整理）
    // 案件の一覧だけは必須。アクセス数・講師の申請・予定は、読めなくても空として出し、画面全体を止めない（2026-12-14。
    // 講師の表の列が本番に無かったときに、ダッシュボードごと読み込めなくなったため）。各画面では今までどおりエラーを出す
    const [inquiries, analytics, teachers, calendar, analyticsConnected] = await Promise.all([
      repo.listInquiries(),
      // 「アクセス」の画面と同じ実人数（ページごとに重ねて数えない）
      repo.trafficTotals(lastDays(today, 7)[0], lastDays(today, 1)[0]).catch(() => null),
      repo.listTeacherApplications().catch(() => []),
      repo.listCalendarEvents().catch(() => []),
      repo.analyticsConnected().catch(() => true), // 確かめられないだけなら「未接続」と言わない（数字は「—」になる）
    ]);
    return { inquiries, analytics, teachers, calendar, analyticsConnected };
  });

  const d = data.data;
  const byDay = days.map((date) => d?.analytics?.daily.find((r) => r.date === date) ?? { date, pageviews: 0, visitors: 0 });
  const todayTraffic = byDay[byDay.length - 1];
  // 読めなかったときは 0 と見せない
  const count = (v: number) => (d?.analytics ? fmtNumber(v, locale) : "—");

  const unread = d?.inquiries.filter((i) => i.readState === "unread") ?? [];
  const unreplied = d?.inquiries.filter((i) => i.replyState === "unreplied" && i.caseStatus !== "cancelled") ?? [];
  const booked = d?.inquiries.filter((i) => i.caseStatus === "booked") ?? [];
  const dueSoon = d?.inquiries.filter((i) => {
    const n = daysUntil(i.dueDate);
    return n !== null && n <= 7 && !["completed", "cancelled", "delivered"].includes(i.caseStatus);
  }) ?? [];
  const teacherPending = d?.teachers.filter((a) => ["submitted", "under_review", "changes_requested"].includes(a.status)) ?? [];
  // 今後の予定は確定した物だけ（【提案中】も出さない）。【希望】（1件の申請で何日分も出る）は1行にまとめ、確定したレッスンが枠から押し出されないようにする（2026-12-21）
  const future = (d?.calendar ?? []).filter((e) => !e.done && (daysUntil(e.start) ?? -1) >= 0).sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  const upcoming = future.filter((e) => e.kind !== "lesson_wish" && e.kind !== "lesson_offer").slice(0, 6);
  const wishRequests = new Set(future.filter((e) => e.kind === "lesson_wish").map((e) => e.requestId ?? e.id)).size;
  // 予定の題名を押したときの行き先（確定レッスンは申請の画面、ほかは案件の画面。無ければカレンダーのその日）
  const eventHref = (e: (typeof future)[number]) =>
    e.kind === "lesson" && e.requestId ? `${adminRoutes.lessons}detail/?id=${encodeURIComponent(e.requestId)}` : e.href ?? (e.inquiryId ? adminRoutes.inquiry(e.inquiryId) : adminRoutes.calendarDay(e.start));
  const overdue = (d?.calendar ?? []).filter((e) => !e.done && (daysUntil(e.start) ?? 0) < 0 && (e.kind === "payment_due" || e.kind === "delivery_due"));
  const todo = todoCounts(d?.inquiries ?? []);

  return (
    <>
      <PageTitle title={t.dashboard.title} />
      {/* 月ごとの収益（2027-01-01 運営者の指示。決定 0042）。開いてすぐ見えるよう、いちばん上。読めなくても下の画面は止めない */}
      <div className="mb-5">
        <RevenueCard />
      </div>
      <LoadState status={data.status === "loading" && !d ? "loading" : data.status === "error" ? "error" : "ready"} onRetry={data.reload}>
        {/* やること: 収益のすぐ下。押すとその案件の画面へ */}
        <section aria-labelledby="next-title" className="mb-5">
          <h2 id="next-title" className="mb-2 text-[17px] font-bold">
            {t.dashboard.nextCount(countBadges(next.data ?? []).dashboard)}
          </h2>
          {next.data && next.data.length === 0 ? (
            <p className="rounded-card border border-line bg-card px-4 py-4 text-[14px] text-muted">{t.dashboard.nextEmpty}</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {(next.data ?? []).map((a, i) => (
                <li key={`${a.code}-${a.path}-${a.ref ?? ""}-${i}`}>
                  <Link href={a.path} className={`flex items-start gap-3 rounded-card border bg-card px-4 py-3 hover:bg-subtle ${a.urgent ? "border-[#dc3c3d]" : "border-line"}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{a.name ?? a.title}</span>
                      <span className="block text-[13px] text-muted">
                        {a.title}
                        {a.ref && `・${a.code === "score_comment_waiting" ? t.reactions.waiting(a.ref) : a.ref}`}・{fmtShortDate(a.since, locale)}
                      </span>
                      {a.steps[0] && <span className="mt-0.5 block text-[13px] text-navy">→ {a.steps[0]}</span>}
                    </span>
                    <span className="flex flex-none flex-col items-end gap-1">
                      {a.urgent && <Badge tone="danger">{t.dashboard.urgent}</Badge>}
                      {a.isTest && <Badge>{t.inquiries.test}</Badge>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="todo-title" className="mb-4">
          <h2 id="todo-title" className="mb-2 text-[15px] font-bold">{t.todo.title}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile label={t.todo.new} value={fmtNumber(todo.new, locale)} tone={todo.new ? "info" : "neutral"} href={`${adminRoutes.inquiries}?todo=new`} />
            <StatTile label={t.todo.scheduling} value={fmtNumber(todo.scheduling, locale)} tone={todo.scheduling ? "warn" : "neutral"} href={`${adminRoutes.inquiries}?todo=scheduling`} />
            <StatTile label={t.todo.priceToConfirm} value={fmtNumber(todo.priceToConfirm, locale)} tone={todo.priceToConfirm ? "warn" : "neutral"} href={`${adminRoutes.inquiries}?todo=priceToConfirm`} />
            <StatTile label={t.todo.awaitingCard} value={fmtNumber(todo.awaitingCard, locale)} tone={todo.awaitingCard ? "info" : "neutral"} href={`${adminRoutes.inquiries}?todo=awaitingCard`} />
            <StatTile label={t.todo.awaitingBank} value={fmtNumber(todo.awaitingBank, locale)} tone={todo.awaitingBank ? "warn" : "neutral"} href={`${adminRoutes.inquiries}?todo=awaitingBank`} />
            <StatTile label={t.todo.inProgress} value={fmtNumber(todo.inProgress, locale)} tone="neutral" href={`${adminRoutes.inquiries}?todo=inProgress`} />
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {/* GA4 につながっていないときだけ「未接続」を出す（0 を本当の数字と取り違えないため。以前は接続の有無に関係なく「デモ」と出ていた） */}
          <StatTile label={t.dashboard.todayPv} value={count(todayTraffic.pageviews)} sub={d && !d.analyticsConnected ? <Badge tone="neutral">{t.common.notConnected}</Badge> : undefined} href={adminRoutes.analytics} />
          <StatTile label={t.dashboard.todayVisitors} value={count(todayTraffic.visitors)} sub={d && !d.analyticsConnected ? <Badge tone="neutral">{t.common.notConnected}</Badge> : undefined} href={adminRoutes.analytics} />
          <StatTile label={t.dashboard.unread} value={fmtNumber(unread.length, locale)} tone={unread.length ? "info" : "neutral"} href={`${adminRoutes.inquiries}?unread=1`} />
          <StatTile label={t.dashboard.unreplied} value={fmtNumber(unreplied.length, locale)} tone={unreplied.length ? "warn" : "neutral"} href={`${adminRoutes.inquiries}?unreplied=1`} />
          <StatTile label={t.dashboard.booked} value={fmtNumber(booked.length, locale)} href={`${adminRoutes.inquiries}?status=booked`} />
          <StatTile label={t.dashboard.dueSoon} value={fmtNumber(dueSoon.length, locale)} sub={t.dashboard.within7} tone={dueSoon.length ? "warn" : "neutral"} href={`${adminRoutes.inquiries}?due=soon&sort=dueDate`} />
          <StatTile label={t.dashboard.teacherPending} value={fmtNumber(teacherPending.length, locale)} tone={teacherPending.length ? "info" : "neutral"} href={adminRoutes.teachers} />
        </div>

        {/* アクセスと締切を横に並べる（PC 幅。2026-12-13 に売上のグラフとシステムのお知らせを外したため並びを組み直した） */}
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <Card title={t.dashboard.access7} id="dash-access">
            {/* 読めなかったときに 0 の線を引かない */}
            {!d || d.analytics ? (
              <LineChart
                title={t.dashboard.access7}
                labels={days.map((x) => fmtShortDate(x, locale))}
                series={[
                  { key: "visitors", label: t.analytics.visitors, color: chartPrimary, values: byDay.map((r) => r.visitors) },
                  { key: "pv", label: t.analytics.pv, color: chartSoft, values: byDay.map((r) => r.pageviews) },
                ]}
                format={(n) => fmtNumber(Math.round(n), locale)}
              />
            ) : (
              <p className="py-8 text-center text-[13px] text-muted">{d.analyticsConnected ? t.analytics.loadFailed : t.common.notConnected}</p>
            )}
          </Card>
          <Card title={t.dashboard.deadlines} id="dash-actions">
            <ul className="grid grid-cols-1 gap-2 text-[13px]">
              {overdue.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone="danger">{t.calendar.overdue}</Badge>
                  {e.inquiryId ? <Link href={adminRoutes.inquiry(e.inquiryId)} className="underline">{e.title}</Link> : e.title}
                </li>
              ))}
              {dueSoon.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone="warn">{t.inquiries.dueDate} {fmtShortDate(i.dueDate!, locale)}</Badge>
                  <Link href={adminRoutes.inquiry(i.id)} className="underline">{i.subject}</Link>
                </li>
              ))}
              {overdue.length === 0 && dueSoon.length === 0 && <li className="text-muted">{t.common.empty}</li>}
            </ul>
          </Card>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Card
            title={t.dashboard.latestInquiries}
            id="dash-latest"
            className="xl:col-span-2"
            actions={
              <Link href={adminRoutes.inquiries} className="text-[13px] text-navy underline">
                {t.dashboard.viewAll}
              </Link>
            }
          >
            <ul className="divide-y divide-line">
              {(d?.inquiries ?? []).slice(0, 5).map((i) => (
                <li key={i.id}>
                  <Link href={adminRoutes.inquiry(i.id)} className="flex flex-wrap items-center gap-2 py-2.5 hover:bg-paper">
                    {i.readState === "unread" && <span className="h-2 w-2 rounded-full bg-[#257de0]" aria-label={t.readState.unread} />}
                    <span className={`min-w-0 flex-1 truncate text-[14px] ${i.readState === "unread" ? "font-bold" : ""}`}>{i.subject}</span>
                    <Badge>{t.kinds[i.kind]}</Badge>
                    <Badge tone={caseTone[i.caseStatus]}>{t.caseStatus[i.caseStatus]}</Badge>
                    {i.replyState === "unreplied" && i.caseStatus !== "cancelled" && <Badge tone="warn">{t.replyState.unreplied}</Badge>}
                    <span className="w-full text-[12px] text-muted sm:w-auto">
                      {i.requester.name}・{fmtDate(i.receivedAt, locale, true)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card title={t.dashboard.upcoming} id="dash-upcoming" actions={<Link href={adminRoutes.calendar} className="text-[13px] text-navy underline">{t.dashboard.viewAll}</Link>}>
            {upcoming.length === 0 && wishRequests === 0 ? (
              <p className="text-[13px] text-muted">{t.calendar.noEvents}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 text-[13px]">
                {upcoming.map((e) => (
                  <li key={e.id} className="flex gap-2">
                    {/* 日付はカレンダーのその日、題名はその予定の画面へ */}
                    <Link href={adminRoutes.calendarDay(e.start)} className="w-16 flex-none tabular-nums text-navy underline">{fmtShortDate(e.start, locale)}</Link>
                    <Link href={eventHref(e)} className="min-w-0 flex-1 hover:bg-paper">
                      <span className="block truncate text-navy underline">{e.title}</span>
                      <span className="text-[11px] text-muted">{t.calendarKind[e.kind]}</span>
                    </Link>
                  </li>
                ))}
                {wishRequests > 0 && (
                  <li>
                    <Link href={`${adminRoutes.inquiries}?kind=lesson_request`} className="text-navy underline">{t.dashboard.wishCount(wishRequests)}</Link>
                  </li>
                )}
              </ul>
            )}
          </Card>
        </div>
        {/* 試作品（別サイト）への入口。ログインのあとは毎回ホームへ直行するので、ここから開く（2026-12-21） */}
        <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          <span>{startCopy[locale].labTitle}:</span>
          {labApps.map((app) => (
            <a key={app.id} href={app.url} target="_blank" rel="noopener noreferrer" className="text-navy underline">
              {app.name[locale]}
              <span className="sr-only">{startCopy[locale].newTab}</span>
            </a>
          ))}
        </p>
      </LoadState>
    </>
  );
}
