"use client";

// レッスンの希望日（カレンダーで最大 5 日）と、日ごとの希望時間帯（初期値 10:00〜22:00）を選ぶ部品。
// 予約フォーム（LessonBookingForm）と、生徒登録のフォーム（2026-12-19 運営者の指示: 登録したらそのまま希望日を送る）で使う。
// 日付はタップで選ぶ・外す。過去の日と、選べる期間（60 日）の外は押せない。時間帯はサイト共通の縦ホイール（シートの中）
import { useEffect, useMemo, useRef, useState } from "react";
import Wheel from "@/components/ui/Wheel";
import { lessonCopy } from "@/data/lessonBooking";
import { addDays, LESSON_RULES, timeOptions, todayInTokyo, toMinutes, type Candidate } from "@/lib/lessons/rules";
import type { Locale } from "@/lib/i18n";

/** 選んだ希望日の誤り（日が無い・時間帯が逆）。親のフォームが送る前に確かめる */
export function candidateErrors(picked: Candidate[], c: ReturnType<typeof lessonCopy>) {
  return {
    days: picked.length === 0 ? c.errors.days : "",
    range: picked.some((p) => toMinutes(p.from) >= toMinutes(p.to)) ? c.errors.range : "",
  };
}

function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const out: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= days; d++) out.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return out;
}

export default function CandidatePicker({ locale, picked, onChange, errorDays, errorRange }: { locale: Locale; picked: Candidate[]; onChange: (next: Candidate[]) => void; errorDays?: string; errorRange?: string }) {
  const t = lessonCopy(locale).book;
  const max = LESSON_RULES.maxCandidates;
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [notice, setNotice] = useState("");
  // 時間帯を変えるシート（その日の開始・終了をホイールで選ぶ）
  const [sheet, setSheet] = useState<Candidate | null>(null);
  const times = useMemo(() => timeOptions(), []);

  // 静的書き出しのため、今日の日付はブラウザで決める（日本時間）
  useEffect(() => {
    const d = todayInTokyo(new Date());
    setToday(d);
    setView({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 });
  }, []);

  const last = today ? addDays(today, LESSON_RULES.maxDaysAhead) : null;
  const fmtDay = (day: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${day}T00:00:00Z`));

  function toggle(day: string) {
    setNotice("");
    if (picked.some((p) => p.day === day)) return onChange(picked.filter((p) => p.day !== day));
    if (picked.length >= max) return setNotice(t.maxReached(max));
    onChange([...picked, { day, from: LESSON_RULES.defaultFrom, to: LESSON_RULES.defaultTo }].sort((a, b) => a.day.localeCompare(b.day)));
  }
  const setRange = (day: string, patch: Partial<Candidate>) => onChange(picked.map((p) => (p.day === day ? { ...p, ...patch } : p)));

  const cells = view ? monthDays(view.y, view.m) : [];
  const monthLabel = view ? new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(Date.UTC(view.y, view.m, 1))) : "";
  const canPrev = !!(view && today && `${view.y}-${String(view.m + 1).padStart(2, "0")}` > today.slice(0, 7));
  const canNext = !!(view && last && `${view.y}-${String(view.m + 1).padStart(2, "0")}` < last.slice(0, 7));
  const shift = (n: number) => setView((v) => (v ? { y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 } : v));

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="text-[14px] font-semibold">{t.calendar}</legend>
        <p className="mt-1 text-[13px] text-muted" aria-live="polite">{t.selected(picked.length, max)}{notice && <span className="ml-2 font-bold text-ink">{notice}</span>}</p>
        <div className="mt-3 rounded-card border border-line p-3 sm:p-4">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label={t.prevMonth} className="h-11 w-11 rounded-full border border-line text-navy disabled:opacity-30">‹</button>
            <p className="font-bold">{monthLabel}</p>
            <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label={t.nextMonth} className="h-11 w-11 rounded-full border border-line text-navy disabled:opacity-30">›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-muted" aria-hidden="true">
            {t.weekdays.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <span key={`e${i}`} />;
              const disabled = !today || !last || day < today || day > last;
              const on = picked.some((p) => p.day === day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  aria-label={fmtDay(day)}
                  onClick={() => toggle(day)}
                  className={`relative flex h-11 items-center justify-center rounded-control text-[15px] tabular-nums sm:h-12 ${
                    on ? "bg-navy font-bold text-white" : disabled ? "text-muted opacity-40" : "border border-line bg-card text-ink hover:border-navy"
                  }`}
                >
                  {Number(day.slice(8))}
                  {on && <span aria-hidden="true" className="absolute right-1 top-0.5 text-[10px]">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
        {errorDays && <p className="mt-1 text-[13px] font-bold">{errorDays}</p>}
      </fieldset>

      {picked.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="text-[14px] font-semibold">{t.rangeTitle}</legend>
          <p className="mt-1 text-[13px] text-muted">{t.rangeHelp}</p>
          <ul className="mt-3 grid gap-2">
            {picked.map((p) => (
              <li key={p.day} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-control border border-line p-3 sm:grid-cols-[180px_1fr_auto]">
                <span className="col-span-2 font-semibold sm:col-span-1">{fmtDay(p.day)}</span>
                {/* 時間帯を押すと、開始・終了のホイールのシートが開く */}
                <button
                  type="button"
                  onClick={() => setSheet(p)}
                  aria-label={`${t.rangeSheet(fmtDay(p.day))}: ${p.from}〜${p.to}（${t.change}）`}
                  className="inline-flex min-h-[44px] items-center gap-2 justify-self-start rounded-control border border-muted bg-card px-3 text-[16px] font-semibold tabular-nums text-ink hover:border-navy"
                >
                  {p.from}〜{p.to}
                  <span className="text-[12px] font-normal text-navy underline">{t.change}</span>
                </button>
                <button type="button" onClick={() => toggle(p.day)} className="justify-self-end rounded-full border border-line px-3 py-1.5 text-[13px] text-navy hover:bg-subtle">{t.remove}</button>
              </li>
            ))}
          </ul>
          {errorRange && <p className="mt-1 text-[13px] font-bold">{errorRange}</p>}
        </fieldset>
      )}

      {sheet && (
        <RangeSheet
          title={t.rangeSheet(fmtDay(sheet.day))}
          labels={{ start: t.startLabel, end: t.endLabel, apply: t.apply, close: t.close }}
          times={times}
          value={sheet}
          onClose={() => setSheet(null)}
          onApply={(from, to) => {
            setRange(sheet.day, { from, to });
            setSheet(null);
          }}
        />
      )}
    </>
  );
}

// 時間帯のシート（開始・終了の縦ホイール）。スマホでは画面下から、PC では中央に出る。開いている間は後ろのページを動かさない
function RangeSheet({ title, labels, times, value, onClose, onApply }: { title: string; labels: { start: string; end: string; apply: string; close: string }; times: string[]; value: Candidate; onClose: () => void; onApply: (from: string, to: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const starts = useMemo(() => times.slice(0, -1), [times]);
  // 終了は開始より後の時刻だけ（開始を変えて終了が前になったら、選べる最初の時刻になる）
  const ends = useMemo(() => times.filter((x) => toMinutes(x) > toMinutes(from)), [times, from]);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="range-sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 mt-auto w-full max-w-full rounded-t-card border border-line bg-card p-0 text-ink backdrop:bg-ink/40 sm:m-auto sm:max-w-[420px] sm:rounded-card"
    >
      <div className="grid gap-4 p-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <p id="range-sheet-title" className="text-[16px] font-bold">{title}</p>
        <div className="flex items-start justify-center gap-3">
          <div className="grid flex-1 gap-1 text-center">
            <p id="range-start-label" className="text-[13px] font-semibold text-muted">{labels.start}</p>
            <Wheel id="range-start" labelledBy="range-start-label" options={starts} value={from} onChange={setFrom} className="w-full" />
          </div>
          <span aria-hidden="true" className="pt-[120px] text-[18px] text-muted">〜</span>
          <div className="grid flex-1 gap-1 text-center">
            <p id="range-end-label" className="text-[13px] font-semibold text-muted">{labels.end}</p>
            <Wheel id="range-end" labelledBy="range-end-label" options={ends} value={to} onChange={setTo} className="w-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="min-h-[48px] rounded-button border border-navy bg-card text-[15px] font-semibold text-navy hover:bg-subtle">
            {labels.close}
          </button>
          <button type="button" onClick={() => onApply(from, to)} className="min-h-[48px] rounded-button bg-navy text-[15px] font-bold text-white hover:brightness-110">
            {labels.apply}
          </button>
        </div>
      </div>
    </dialog>
  );
}
