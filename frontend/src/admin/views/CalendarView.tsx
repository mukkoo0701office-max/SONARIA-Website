"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import ConfirmSheet from "../lessons/ConfirmSheet";
import LessonActionSheet from "../lessons/LessonActionSheet";
import type { CalendarSyncStatus } from "../lessons/types";
import { useAdmin, useAdminData } from "../AdminContext";
import { calendarGroupColor, calendarGroupOf, calendarGroups } from "../theme";
import type { CalendarEvent } from "../types";
import { adminRoutes, Badge, buttonSecondary, Card, daysUntil, LoadState, PageTitle, Segmented, useHorizontalSwipe } from "../ui";

type View = "month" | "week" | "day";
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfWeek = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // 月曜はじまり
  return x;
};

/** 時間の重なり（終日の予定は除く） */
// 重なりの警告は確定した予定どうしだけ（【希望】は時間帯の幅、【提案中】は時間を押さえていないので、重なって当然）
const tentative = (e: CalendarEvent) => e.kind === "lesson_wish" || e.kind === "lesson_offer";
function overlaps(e: CalendarEvent, all: CalendarEvent[]) {
  if (e.allDay || tentative(e)) return false;
  const s = new Date(e.start).getTime();
  const en = new Date(e.end ?? e.start).getTime();
  return all.some((o) => o.id !== e.id && !o.allDay && !tentative(o) && new Date(o.start).getTime() < en && new Date(o.end ?? o.start).getTime() > s);
}

// 開く日と表示の形は URL のクエリで渡せる（?date=YYYY-MM-DD&view=day）。ほかの画面の日付からその日へ飛ぶため（2026-12-21）
// 画面の中のリンクで移ったときは window.location がまだ前の URL のことがあるので、useSearchParams の値から読む
function readQuery(search: string): { view: View; date: Date | null } {
  const p = new URLSearchParams(search);
  const v = p.get("view");
  // ?day= も同じ意味で受ける（生徒管理の画面のリンクが使う形。2026-12-21）
  const raw = p.get("date") ?? p.get("day") ?? "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  return { view: v === "week" || v === "day" || v === "month" ? v : date ? "day" : "month", date: date && !Number.isNaN(date.getTime()) ? date : null };
}

export default function CalendarView() {
  const { t, locale } = useAdmin();
  const data = useAdminData((r) => r.listCalendarEvents());
  const sp = useSearchParams();
  const [initial] = useState(() => readQuery(sp?.toString() ?? ""));
  const [view, setView] = useState<View>(initial.view);
  const [cursor, setCursor] = useState(() => initial.date ?? new Date());
  const [sheet, setSheet] = useState<{ requestId: string; day?: string } | null>(null);
  // スマホの月表示: 選んだ日（その日の予定をマス目の下に出す）
  const [selDay, setSelDay] = useState(() => dayKey(initial.date ?? new Date()));
  // 確定したレッスンを押すと、日時の変更・キャンセルのシート
  const [manage, setManage] = useState<string | null>(null);
  // 表示中の日と形を URL に書き戻す（案件を開いて戻っても同じ所に戻る）
  // 開いた直後は書き戻さない（移ってきた直後は URL がまだ前の画面のことがあるため。動かしたときだけ書く）
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!moved) {
      setMoved(true);
      return;
    }
    const p = new URLSearchParams();
    p.set("date", view === "month" ? selDay : dayKey(cursor));
    p.set("view", view);
    window.history.replaceState(null, "", `${window.location.pathname}?${p.toString()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, cursor, selDay]);
  const events = data.data ?? [];
  const todayKey = dayKey(new Date());
  const loc = locale === "ja" ? "ja-JP" : "en-GB";

  const isOverdue = (e: CalendarEvent) => !e.done && (e.kind === "delivery_due" || e.kind === "payment_due") && (daysUntil(e.start) ?? 0) < 0;
  // レッスンの予定は UTC の日時で届くので、日付だけの予定（締切など）以外は、この端末の時刻に直してから日を決める
  // （先頭 10 文字で決めると、日本時間の 0:00〜8:59 のレッスンが前日に出てしまう。2026-12-14）
  const keyOf = (e: CalendarEvent) => (e.start.includes("T") ? dayKey(new Date(e.start)) : e.start.slice(0, 10));
  const timeOf = (e: CalendarEvent) => (e.start.includes("T") ? new Date(e.start).getTime() : new Date(`${e.start}T00:00:00`).getTime());
  const eventsOn = (key: string) => events.filter((e) => keyOf(e) === key).sort((a, b) => timeOf(a) - timeOf(b));
  const time = (iso: string) => new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const [slide, setSlide] = useState<-1 | 0 | 1>(0);
  const swipe = useHorizontalSwipe((dir) => move(dir, true));
  function move(dir: -1 | 1, swiped = false) {
    setSlide(swiped ? dir : 0);
    const d = new Date(cursor);
    if (view === "month") {
      d.setMonth(d.getMonth() + dir, 1);
      // 月を移ったら、その月の今日（無ければ 1 日）を選ぶ
      const now = new Date();
      setSelDay(dayKey(now.getFullYear() === d.getFullYear() && now.getMonth() === d.getMonth() ? now : d));
    }
    else d.setDate(d.getDate() + (view === "week" ? 7 : 1) * dir);
    setCursor(d);
  }

  const title =
    view === "month"
      ? new Intl.DateTimeFormat(loc, { year: "numeric", month: "long" }).format(cursor)
      : view === "week"
        ? (() => {
            const s0 = startOfWeek(cursor);
            const e0 = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() + 6);
            const f = new Intl.DateTimeFormat(loc, { month: "short", day: "numeric" });
            return `${f.format(s0)} – ${f.format(e0)}`;
          })()
        : new Intl.DateTimeFormat(loc, { year: "numeric", month: "short", day: "numeric", weekday: "short" }).format(cursor);

  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: "short" }).format(new Date(2024, 0, 1 + i)));

  function EventChip({ e, compact = false }: { e: CalendarEvent; compact?: boolean }) {
    const over = isOverdue(e);
    const clash = overlaps(e, events);
    const inner = (
      <span
        className={`flex items-start gap-1.5 rounded-[6px] border border-l-[4px] px-1.5 py-1 text-left text-[12px] leading-tight ${over ? "border-[#dc3c3d] bg-[#fdeeee]" : tentative(e) ? "border-dashed border-[#9aa4b2] bg-card text-muted" : "border-line bg-card"} ${e.done ? "opacity-60" : ""}`}
        style={{ borderLeftColor: over ? undefined : calendarGroupColor[calendarGroupOf[e.kind]], borderLeftStyle: "solid" }}
      >
        <span className="min-w-0">
          {!e.allDay && <span className="mr-1 tabular-nums text-muted">{time(e.start)}</span>}
          <span className={compact ? "line-clamp-2" : ""}>{e.title}</span>
          <span className="sr-only">（{t.calendarKind[e.kind]}）</span>
          {over && <span className="ml-1 font-bold text-[#8a1c1c]">{t.calendar.overdue}</span>}
          {clash && (
            <span className="ml-1 text-[#6b4a00]" title={t.calendar.overlap}>
              ⚠<span className="sr-only">{t.calendar.overlap}</span>
            </span>
          )}
        </span>
      </span>
    );
    // 【希望】は、その場で確定するシートを開く（申請の画面へは移らない）
    if (e.kind === "lesson_wish" && e.requestId && !e.done) {
      return (
        <button type="button" onClick={() => setSheet({ requestId: e.requestId!, day: e.day })} className="block w-full hover:brightness-95" aria-label={`${e.title}・${t.calendar.confirmHere}`}>
          {inner}
        </button>
      );
    }
    // 【確定】のレッスンと【提案中】の候補は、日時の変更・提案・キャンセルのシートを開く
    if ((e.kind === "lesson" || e.kind === "lesson_offer") && e.requestId && !e.done) {
      return (
        <button type="button" onClick={() => setManage(e.requestId!)} className="block w-full hover:brightness-95" aria-label={`${e.title}・${t.calendar.manageLesson}`}>
          {inner}
        </button>
      );
    }
    const href = e.href ?? (e.inquiryId ? adminRoutes.inquiry(e.inquiryId) : null);
    return href ? (
      <Link href={href} className="block hover:brightness-95" aria-label={`${e.title}・${t.calendar.openCase}`}>
        {inner}
      </Link>
    ) : (
      inner
    );
  }

  let body: React.ReactNode;
  if (view === "month") {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = startOfWeek(first);
    const cells = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    body = (
      <>
        {/* PC: 月のマス目 */}
        <div className="hidden md:block">
          <div className="grid grid-cols-7 border-b border-line text-center text-[12px] text-muted">
            {weekdays.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((c) => {
              const key = dayKey(c);
              const list = eventsOn(key);
              const inMonth = c.getMonth() === cursor.getMonth();
              return (
                <div key={key} className={`min-h-[104px] border-b border-r border-line p-1 ${inMonth ? "" : "bg-paper"}`}>
                  <p className={`mb-1 text-right text-[12px] tabular-nums ${key === todayKey ? "font-bold text-navy" : inMonth ? "" : "text-muted"}`}>
                    {key === todayKey ? <span className="rounded-full bg-navy px-1.5 py-0.5 text-white">{c.getDate()}</span> : c.getDate()}
                  </p>
                  <div className="grid gap-1">
                    {list.slice(0, 3).map((e) => (
                      <EventChip key={e.id} e={e} compact />
                    ))}
                    {list.length > 3 && (
                      <button type="button" className="text-left text-[11px] text-navy underline" onClick={() => { setCursor(c); setView("day"); }}>
                        +{list.length - 3}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {/* スマホ: 月のマス目（日付と予定の色の点）。日を押すと、その日の予定を下に出す（iPhone のカレンダーと同じ） */}
        <div className="md:hidden">
          <div className="grid grid-cols-7 text-center text-[11px] text-muted">
            {weekdays.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {cells.map((c) => {
              const key = dayKey(c);
              const list = eventsOn(key);
              const inMonth = c.getMonth() === cursor.getMonth();
              const sel = key === selDay;
              const groups = [...new Set(list.map((e) => calendarGroupOf[e.kind]))].slice(0, 3);
              const over = list.some(isOverdue);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={sel}
                  aria-label={`${new Intl.DateTimeFormat(loc, { month: "long", day: "numeric", weekday: "short" }).format(c)}・${t.calendar.dayEvents(list.length)}`}
                  onClick={() => {
                    setSelDay(key);
                    if (!inMonth) setCursor(new Date(c.getFullYear(), c.getMonth(), 1));
                  }}
                  className="flex h-12 flex-col items-center justify-start gap-1 rounded-control pt-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
                >
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[14px] tabular-nums ${sel ? "bg-navy font-bold text-white" : key === todayKey ? "font-bold text-navy ring-1 ring-navy" : inMonth ? "text-ink" : "text-muted"}`}
                  >
                    {c.getDate()}
                  </span>
                  <span aria-hidden="true" className="flex h-1.5 gap-0.5">
                    {groups.map((g) => (
                      <span key={g} className={`h-1.5 w-1.5 rounded-full ${g === "wish" ? "border border-navy bg-card" : ""}`} style={g === "wish" ? undefined : { background: over && g === "deadline" ? "#dc3c3d" : calendarGroupColor[g] }} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 border-t border-line pt-3">
            <p className={`mb-2 text-[14px] font-semibold ${selDay === todayKey ? "text-navy" : ""}`}>
              {new Intl.DateTimeFormat(loc, { month: "long", day: "numeric", weekday: "short" }).format(new Date(`${selDay}T00:00:00`))}
            </p>
            {eventsOn(selDay).length === 0 ? (
              <p className="py-2 text-[13px] text-muted">{t.calendar.noEvents}</p>
            ) : (
              <div className="grid gap-1.5">
                {eventsOn(selDay).map((e) => (
                  <EventChip key={e.id} e={e} />
                ))}
              </div>
            )}
          </div>
        </div>
      </>
    );
  } else if (view === "week") {
    const start = startOfWeek(cursor);
    const daysOfWeek = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    body = (
      <div className="grid gap-2 md:grid-cols-7">
        {daysOfWeek.map((c) => {
          const key = dayKey(c);
          return (
            <div key={key} className={`min-h-[120px] rounded-control border p-2 ${key === todayKey ? "border-navy" : "border-line"}`}>
              <p className="mb-2 text-[12px] font-semibold">{new Intl.DateTimeFormat(loc, { weekday: "short", month: "numeric", day: "numeric" }).format(c)}</p>
              <div className="grid gap-1">
                {eventsOn(key).length === 0 ? <p className="text-[11px] text-muted">—</p> : eventsOn(key).map((e) => <EventChip key={e.id} e={e} />)}
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    const list = eventsOn(dayKey(cursor));
    body =
      list.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted">{t.calendar.noEvents}</p>
      ) : (
        <ol className="grid gap-2">
          {list.map((e) => (
            <li key={e.id} className="grid grid-cols-[80px_1fr] items-start gap-3">
              <span className="pt-1 text-[13px] tabular-nums text-muted">{e.allDay ? t.calendar.allDay : `${time(e.start)}${e.end ? `–${time(e.end)}` : ""}`}</span>
              <EventChip e={e} />
            </li>
          ))}
        </ol>
      );
  }

  return (
    <>
      <PageTitle title={t.calendar.title} />
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => move(-1)} className={buttonSecondary} aria-label={t.calendar.prev}>
              ←
            </button>
            <button type="button" onClick={() => { setCursor(new Date()); setSelDay(dayKey(new Date())); }} className={buttonSecondary}>
              {t.calendar.today}
            </button>
            <button type="button" onClick={() => move(1)} className={buttonSecondary} aria-label={t.calendar.next}>
              →
            </button>
            <h2 className="ml-2 text-[16px] font-bold" aria-live="polite">
              {title}
            </h2>
          </div>
          <Segmented
            label={t.calendar.title}
            value={view}
            onChange={(v) => {
              // 月のマス目で選んだ日を、週・日の表示の起点にする
              if (view === "month" && v !== "month") setCursor(new Date(`${selDay}T00:00:00`));
              // 週・日の表示から月に戻すときは、見ていた日を選ぶ（前に選んだ別の月の日が残らないように）
              if (view !== "month" && v === "month") setSelDay(dayKey(cursor));
              setView(v);
            }} options={(["month", "week", "day"] as const).map((v) => ({ value: v, label: t.calendar.views[v] }))} />
        </div>
        <LoadState status={data.status === "loading" && !data.data ? "loading" : data.status} onRetry={data.reload}>
          {/* スマホ: 左右に払って前・次の月（週・日）へ。ボタンでも同じことができる */}
          <div {...swipe} key={title} data-swipe="calendar" className={slide === 1 ? "admin-slide-next" : slide === -1 ? "admin-slide-prev" : undefined}>
            {body}
          </div>
        </LoadState>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[12px] text-muted" aria-label={t.calendar.legend}>
          {calendarGroups.map((g) => (
            <li key={g} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`inline-block h-3 w-1 rounded-full ${g === "wish" ? "border border-dashed border-navy" : ""}`} style={g === "wish" ? undefined : { background: calendarGroupColor[g] }} />
              {t.calendar.groups[g]}
            </li>
          ))}
          <li>
            <Badge tone="danger">{t.calendar.overdue}</Badge>
          </li>
          <li>⚠ {t.calendar.overlap}</li>
        </ul>
      </Card>
      <AppleSyncCard />
      {manage && <LessonActionSheet requestId={manage} onClose={() => setManage(null)} onDone={() => data.reload()} />}
      {sheet && <ConfirmSheet requestId={sheet.requestId} initialDay={sheet.day} onClose={() => setSheet(null)} onDone={() => data.reload()} />}
    </>
  );
}

// Apple カレンダー連携の状態（開いたときに同期して数える）
function AppleSyncCard() {
  const { t, repo } = useAdmin();
  const [st, setSt] = useState<CalendarSyncStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (!repo) return;
    setBusy(true);
    try {
      setSt(await repo.lessons.calendarStatus());
    } catch {
      setSt(null);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);
  return (
    <Card title={t.calendar.appleTitle}>
      <div className="grid gap-2 text-[13px]">
        {!st ? (
          <p className="text-muted">—</p>
        ) : !st.configured ? (
          <p className="text-muted">{t.calendar.appleOff}</p>
        ) : (
          <>
            <p className="font-semibold">{t.calendar.appleOn(st.calendar ?? "STRAURA レッスン")}</p>
            <p className="tabular-nums">{t.calendar.appleCounts(st.counts?.pending ?? 0, st.counts?.error ?? 0)}</p>
            {st.lastError && <p className="text-[#8a1c1c]">{t.calendar.appleError(st.lastError)}</p>}
          </>
        )}
        <button type="button" disabled={busy} onClick={load} className={`${buttonSecondary} justify-self-start`}>
          {t.calendar.appleSync}
        </button>
      </div>
    </Card>
  );
}
