"use client";

// 日を押して選ぶ月のカレンダー（日本時間の今日から 60 日）。
// 生徒が希望日を選ぶ部品（CandidatePicker）と、管理人が日程変更の候補を選ぶ部品（admin/lessons/OfferPicker）で同じものを使い、押し心地をそろえる（2026-12-24）
import { useEffect, useState } from "react";
import { addDays, LESSON_RULES, todayInTokyo } from "@/lib/lessons/rules";

/** 日付の表示（例「12月27日(日)」） */
export const formatDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${day}T00:00:00Z`));

function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const out: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= days; d++) out.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return out;
}

export default function DayCalendar({
  locale,
  labels,
  isOn,
  onPick,
  mark,
  note,
  startDay,
}: {
  locale: string;
  labels: { prevMonth: string; nextMonth: string; weekdays: readonly string[] };
  isOn: (day: string) => boolean;
  onPick: (day: string) => void;
  /** 選んだ日の右上に出す印（無ければ ✓）。label は読み上げ用 */
  mark?: (day: string) => { text: string; label: string } | null;
  /** 日付の下に出す小さな文字（例「今」「予約」） */
  note?: (day: string) => { text: string; label: string } | null;
  /** 最初に出す月の日（無ければ今日の月） */
  startDay?: string;
}) {
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  // 静的書き出しのため、今日の日付はブラウザで決める（日本時間）
  useEffect(() => {
    const d = todayInTokyo(new Date());
    const from = startDay && startDay > d && startDay <= addDays(d, LESSON_RULES.maxDaysAhead) ? startDay : d;
    setToday(d);
    setView({ y: Number(from.slice(0, 4)), m: Number(from.slice(5, 7)) - 1 });
  }, [startDay]);

  const last = today ? addDays(today, LESSON_RULES.maxDaysAhead) : null;
  const cells = view ? monthDays(view.y, view.m) : [];
  const monthLabel = view ? new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(Date.UTC(view.y, view.m, 1))) : "";
  const canPrev = !!(view && today && `${view.y}-${String(view.m + 1).padStart(2, "0")}` > today.slice(0, 7));
  const canNext = !!(view && last && `${view.y}-${String(view.m + 1).padStart(2, "0")}` < last.slice(0, 7));
  const shift = (n: number) => setView((v) => (v ? { y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 } : v));

  return (
    <div className="rounded-card border border-line p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label={labels.prevMonth} className="h-11 w-11 rounded-full border border-line text-navy disabled:opacity-30">‹</button>
        <p className="font-bold">{monthLabel}</p>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label={labels.nextMonth} className="h-11 w-11 rounded-full border border-line text-navy disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-muted" aria-hidden="true">
        {labels.weekdays.map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const disabled = !today || !last || day < today || day > last;
          const on = isOn(day);
          const m = on ? (mark?.(day) ?? null) : null;
          const n = disabled ? null : (note?.(day) ?? null);
          return (
            <button
              key={day}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              aria-label={[formatDay(day, locale), m?.label, n?.label].filter(Boolean).join("・")}
              data-day={day}
              onClick={() => onPick(day)}
              className={`relative flex h-11 items-center justify-center rounded-control text-[15px] tabular-nums sm:h-12 ${n ? "pb-1" : ""} ${
                on ? "bg-navy font-bold text-white" : disabled ? "text-muted opacity-40" : "border border-line bg-card text-ink hover:border-navy"
              }`}
            >
              {Number(day.slice(8))}
              {on && <span aria-hidden="true" className={`absolute right-1 whitespace-nowrap leading-tight ${m ? "top-0" : "top-0.5"} ${m && m.text.length <= 5 ? "text-[11px]" : "text-[10px]"} ${m && m.text.length > 5 ? "tracking-tighter" : ""}`}>{m ? m.text : "✓"}</span>}
              {n && <span aria-hidden="true" className={`absolute inset-x-0 bottom-0.5 text-center text-[10px] font-normal leading-tight ${on ? "text-white" : "text-muted"}`}>{n.text}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
