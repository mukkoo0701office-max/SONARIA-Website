"use client";
import Stepper from "@/components/forms/Stepper";

// 登録済みの生徒のレッスン予約: 氏名＋電話番号の中 4 桁または下 4 桁、カレンダーで希望日（最大 5 日）、日ごとの希望時間帯（初期値 10:00〜20:00）
// - 照合の結果は画面に出さない（常に「受け付けました」）。生徒の情報はどこからも取得しない
// - 日付はタップで選ぶ・外す。過去の日と、選べる期間（60 日）の外は押せない。時刻はプルダウン（スライダーは使わない）
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { lessonCopy } from "@/data/lessonBooking";
import { pagePaths } from "@/data/site";
import { sendLesson, type LessonSendResult } from "@/lib/lessons/api";
import { addDays, LESSON_RULES, timeOptions, todayInTokyo, toMinutes, type Candidate } from "@/lib/lessons/rules";
import { localizedPath, type Locale } from "@/lib/i18n";

const field = "w-full rounded-control border border-muted bg-card p-[13px] text-ink";

function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const out: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= days; d++) out.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return out;
}

export default function LessonBookingForm({ locale }: { locale: Locale }) {
  const c = lessonCopy(locale);
  const t = c.book;
  const max = LESSON_RULES.maxCandidates;
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [name, setName] = useState("");
  const [digits, setDigits] = useState("");
  const [picked, setPicked] = useState<Candidate[]>([]);
  const [notice, setNotice] = useState("");
  const [website, setWebsite] = useState("");
  const [step, setStep] = useState<"edit" | "confirm" | "done">("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<LessonSendResult | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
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
    setPicked((prev) => {
      if (prev.some((p) => p.day === day)) return prev.filter((p) => p.day !== day);
      if (prev.length >= max) {
        setNotice(t.maxReached(max));
        return prev;
      }
      return [...prev, { day, from: LESSON_RULES.defaultFrom, to: LESSON_RULES.defaultTo }].sort((a, b) => a.day.localeCompare(b.day));
    });
  }
  const setRange = (day: string, patch: Partial<Candidate>) => setPicked((prev) => prev.map((p) => (p.day === day ? { ...p, ...patch } : p)));

  const errors = {
    name: !name.trim() ? c.errors.required : "",
    digits: !/^[0-9]{4}$/.test(digits.normalize("NFKC")) ? c.errors.digits : "",
    days: picked.length === 0 ? c.errors.days : "",
    range: picked.some((p) => toMinutes(p.from) >= toMinutes(p.to)) ? c.errors.range : "",
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] : "");

  async function submit() {
    setSending(true);
    const r = await sendLesson({ action: "request", locale: locale === "en" ? "en" : "ja", name: name.trim(), digits: digits.normalize("NFKC"), candidates: picked, website });
    setSending(false);
    setResult(r);
    if (r === "sent") setStep("done");
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  const registerHref = localizedPath(locale, `${pagePaths.lessons}register/`);

  if (step === "done") {
    return (
      <>
        <Stepper locale={locale} step={step} />
      <div className="rounded-card border border-line bg-card p-6" role="status">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{t.doneTitle}</h2>
        <p className="mt-2 text-[15px] leading-relaxed">{t.doneBody}</p>
      </div>
      </>
    );
  }

  if (step === "confirm") {
    return (
      <>
        <Stepper locale={locale} step={step} />
      <div className="rounded-card border border-line bg-card p-6">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{t.confirmTitle}</h2>
        <dl className="mt-4 grid gap-0 text-[15px]">
          <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[200px_1fr]">
            <dt className="text-muted">{t.name}</dt>
            <dd>{name.trim()}</dd>
          </div>
          {picked.map((p) => (
            <div key={p.day} className="grid gap-1 border-b border-line py-2 last:border-b-0 sm:grid-cols-[200px_1fr]">
              <dt className="text-muted">{fmtDay(p.day)}</dt>
              <dd className="tabular-nums">{p.from}〜{p.to}</dd>
            </div>
          ))}
        </dl>
        {result && result !== "sent" && (
          <p role="alert" className="mt-4 rounded-control border border-navy bg-subtle px-3 py-2 text-[14px]">
            {result === "not_connected" ? c.result.notConnected : result === "rate_limited" ? c.result.rateLimited : result === "invalid" ? c.result.invalid : c.result.error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={submit} disabled={sending} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60">
            {sending ? t.submitting : t.submit}
          </button>
          <button type="button" onClick={() => setStep("edit")} disabled={sending} className="rounded-button border border-navy bg-card px-5 py-3.5 text-[15px] text-navy hover:bg-subtle">
            {t.back}
          </button>
        </div>
      </div>
      </>
    );
  }

  const cells = view ? monthDays(view.y, view.m) : [];
  const monthLabel = view ? new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(Date.UTC(view.y, view.m, 1))) : "";
  const canPrev = !!(view && today && `${view.y}-${String(view.m + 1).padStart(2, "0")}` > today.slice(0, 7));
  const canNext = !!(view && last && `${view.y}-${String(view.m + 1).padStart(2, "0")}` < last.slice(0, 7));
  const shift = (n: number) => setView((v) => (v ? { y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 } : v));

  return (
    <>
      <Stepper locale={locale} step={step} />
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (hasErrors) {
          setShowErrors(true);
          return;
        }
        setResult(null);
        setStep("confirm");
        requestAnimationFrame(() => headingRef.current?.focus());
      }}
      className="grid gap-5 rounded-card border border-line bg-card p-5 sm:p-8"
    >
      {showErrors && hasErrors && <p role="alert" className="rounded-control border border-navy bg-subtle px-3 py-2 text-[14px] font-bold">{c.errors.fix}</p>}
      <div className="grid gap-[7px]">
        <label htmlFor="book-name" className="text-[14px] font-semibold">{t.name}</label>
        <input id="book-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!err("name")} className={field} />
        {err("name") && <p className="text-[13px] font-bold">{err("name")}</p>}
      </div>
      <div className="grid gap-[7px]">
        <label htmlFor="book-digits" className="text-[14px] font-semibold">{t.digits}</label>
        <input id="book-digits" inputMode="numeric" autoComplete="off" maxLength={4} value={digits} onChange={(e) => setDigits(e.target.value.replace(/[^0-9０-９]/g, "").slice(0, 4))} aria-invalid={!!err("digits")} className={`${field} max-w-[160px] tracking-[0.3em] tabular-nums`} />
        <p className="text-[13px] text-muted">{t.digitsHelp}</p>
        {err("digits") && <p className="text-[13px] font-bold">{err("digits")}</p>}
      </div>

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
        {err("days") && <p className="mt-1 text-[13px] font-bold">{err("days")}</p>}
      </fieldset>

      {picked.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="text-[14px] font-semibold">{t.rangeTitle}</legend>
          <p className="mt-1 text-[13px] text-muted">{t.rangeHelp}</p>
          <ul className="mt-3 grid gap-2">
            {picked.map((p) => (
              <li key={p.day} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-control border border-line p-3 sm:grid-cols-[180px_1fr_auto]">
                <span className="col-span-2 font-semibold sm:col-span-1">{fmtDay(p.day)}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <select aria-label={t.fromLabel(fmtDay(p.day))} value={p.from} onChange={(e) => setRange(p.day, { from: e.target.value })} className="rounded-control border border-muted bg-card p-2 tabular-nums">
                    {times.slice(0, -1).map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                  <span aria-hidden="true">〜</span>
                  <select aria-label={t.toLabel(fmtDay(p.day))} value={p.to} onChange={(e) => setRange(p.day, { to: e.target.value })} className="rounded-control border border-muted bg-card p-2 tabular-nums">
                    {times.slice(1).map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </span>
                <button type="button" onClick={() => toggle(p.day)} className="justify-self-end rounded-full border border-line px-3 py-1.5 text-[13px] text-navy hover:bg-subtle">{t.remove}</button>
              </li>
            ))}
          </ul>
          {err("range") && <p className="mt-1 text-[13px] font-bold">{err("range")}</p>}
        </fieldset>
      )}

      <div className="hidden" aria-hidden="true">
        <label htmlFor="book-website">website</label>
        <input id="book-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <button type="submit" className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 sm:justify-self-start">{t.review}</button>
      {/* はじめての方は下から生徒登録へ（ログイン画面の「新規登録」のような位置） */}
      <div className="mt-4 border-t border-line pt-5">
        <p className="text-[14px] font-bold text-ink">{t.registerPrompt}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.registerNote}</p>
        <Link href={registerHref} className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-button border border-navy px-5 text-[15px] font-bold text-navy hover:bg-subtle">
          {t.registerLink}
        </Link>
      </div>
    </form>
    </>
  );
}
