"use client";

// レッスンの希望日（カレンダーで最大 5 日）と、日ごとの希望時間帯（初期値 10:00〜22:00）を選ぶ部品。
// 予約フォーム（LessonBookingForm）と、生徒登録のフォーム（2026-12-19 運営者の指示: 登録したらそのまま希望日を送る）で使う。
// 日付はタップで選ぶ・外す（カレンダーは DayCalendar）。過去の日と、選べる期間（60 日）の外は押せない。時間帯はサイト共通の縦ホイール（シートの中）
import { useEffect, useMemo, useRef, useState } from "react";
import Wheel from "@/components/ui/Wheel";
import { lessonCopy } from "@/data/lessonBooking";
import { LESSON_RULES, timeOptions, toMinutes, type Candidate } from "@/lib/lessons/rules";
import type { Locale } from "@/lib/i18n";
import DayCalendar, { formatDay } from "./DayCalendar";

/** 選んだ希望日の誤り（日が無い・時間帯が逆）。親のフォームが送る前に確かめる */
export function candidateErrors(picked: Candidate[], c: ReturnType<typeof lessonCopy>) {
  return {
    days: picked.length === 0 ? c.errors.days : "",
    range: picked.some((p) => toMinutes(p.from) >= toMinutes(p.to)) ? c.errors.range : "",
  };
}

export default function CandidatePicker({ locale, picked, onChange, errorDays, errorRange }: { locale: Locale; picked: Candidate[]; onChange: (next: Candidate[]) => void; errorDays?: string; errorRange?: string }) {
  const t = lessonCopy(locale).book;
  const max = LESSON_RULES.maxCandidates;
  const [notice, setNotice] = useState("");
  // 時間帯を変えるシート（その日の開始・終了をホイールで選ぶ）
  const [sheet, setSheet] = useState<Candidate | null>(null);
  const times = useMemo(() => timeOptions(), []);

  const fmtDay = (day: string) => formatDay(day, locale);

  function toggle(day: string) {
    setNotice("");
    if (picked.some((p) => p.day === day)) return onChange(picked.filter((p) => p.day !== day));
    if (picked.length >= max) return setNotice(t.maxReached(max));
    onChange([...picked, { day, from: LESSON_RULES.defaultFrom, to: LESSON_RULES.defaultTo }].sort((a, b) => a.day.localeCompare(b.day)));
  }
  const setRange = (day: string, patch: Partial<Candidate>) => onChange(picked.map((p) => (p.day === day ? { ...p, ...patch } : p)));

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="text-[14px] font-semibold">{t.calendar}</legend>
        <p className="mt-1 text-[13px] text-muted" aria-live="polite">{t.selected(picked.length, max)}{notice && <span className="ml-2 font-bold text-ink">{notice}</span>}</p>
        <div className="mt-3">
          <DayCalendar locale={locale} labels={t} isOn={(day) => picked.some((p) => p.day === day)} onPick={toggle} />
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
