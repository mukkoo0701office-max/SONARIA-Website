"use client";
import Stepper from "@/components/forms/Stepper";

// 登録済みの生徒のレッスン予約: 氏名（フルネーム。ふりがなでも可）＋確認コード（電話番号の中 4 桁）、カレンダーで希望日（最大 5 日）、
// 日ごとの希望時間帯（初期値 10:00〜22:00）
// - 「入力内容を確認する」で氏名・確認コードをサーバーで照合する（2026-12-01 運営者の決定）。未入力・4 桁でない・一致しない・特定できない
//   のどれでも、同じメッセージを入力欄の近くに出す（どちらが違うかは言わない）。入力済みの内容は消さない・ページは移らない
// - 生徒の情報はどこからも取得しない
// - 日付はタップで選ぶ・外す。過去の日と、選べる期間（60 日）の外は押せない。時間帯はサイト共通の縦ホイール（シートの中）
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Wheel from "@/components/ui/Wheel";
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
  // 氏名・確認コードがサーバーの照合で一致しなかった（入力を変えるまで出しておく）
  const [noMatch, setNoMatch] = useState(false);
  const [verifying, setVerifying] = useState(false);
  // 時間帯を変えるシート（その日の開始・終了をホイールで選ぶ）
  const [sheet, setSheet] = useState<Candidate | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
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
    name: !name.trim() ? c.errors.identity : "",
    digits: !/^[0-9]{4}$/.test(digits.normalize("NFKC")) ? c.errors.identity : "",
    days: picked.length === 0 ? c.errors.days : "",
    range: picked.some((p) => toMinutes(p.from) >= toMinutes(p.to)) ? c.errors.range : "",
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] : "");
  // 氏名・確認コードの誤り（未入力・形式違い・照合の失敗をまとめて 1 つのメッセージに）
  const identityError = noMatch || !!err("name") || !!err("digits");

  async function submit() {
    setSending(true);
    const r = await sendLesson({ action: "request", locale: locale === "en" ? "en" : "ja", name: name.trim(), digits: digits.normalize("NFKC"), candidates: picked, website });
    setSending(false);
    if (r === "no_match") {
      // 入力に戻して、氏名・確認コードの近くにメッセージ（入力済みの内容はそのまま）
      setResult(null);
      setNoMatch(true);
      setShowErrors(true);
      setStep("edit");
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    setResult(r);
    if (r === "sent") setStep("done");
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  // 「入力内容を確認する」: 形式を確かめ、氏名・確認コードをサーバーで照合してから確認の画面へ
  async function review() {
    if (hasErrors) {
      setShowErrors(true);
      if (errors.name || errors.digits) requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    setVerifying(true);
    const r = await sendLesson({ action: "verify", locale: locale === "en" ? "en" : "ja", name: name.trim(), digits: digits.normalize("NFKC") });
    setVerifying(false);
    // invalid は、確認の仕組み（verify）がまだ無いサーバー（反映前）の応答。送信のときにサーバーで照合するので先へ進む
    if (r === "no_match") {
      setNoMatch(true);
      setShowErrors(true);
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    if (r === "error" || r === "rate_limited") {
      setResult(r);
      return;
    }
    // sent（一致）・not_connected（送信の準備中。確認の画面で案内する）
    setResult(null);
    setStep("confirm");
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
        if (!verifying) void review();
      }}
      className="grid gap-5 rounded-card border border-line bg-card p-5 sm:p-8"
    >
      {showErrors && (errors.days || errors.range) && <p role="alert" className="rounded-control border border-navy bg-subtle px-3 py-2 text-[14px] font-bold">{c.errors.fix}</p>}
      <div className="grid gap-[7px]">
        <label htmlFor="book-name" className="text-[14px] font-semibold">{t.name}</label>
        <input
          ref={nameRef}
          id="book-name"
          autoComplete="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNoMatch(false);
          }}
          aria-invalid={identityError}
          aria-describedby={identityError ? "book-identity-error" : undefined}
          className={`${field} ${identityError ? "border-2 border-error" : ""}`}
        />
      </div>
      <div className="grid gap-[7px]">
        <label htmlFor="book-digits" className="text-[14px] font-semibold">{t.digits}</label>
        <input
          id="book-digits"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={digits}
          onChange={(e) => {
            setDigits(e.target.value.replace(/[^0-9０-９]/g, "").slice(0, 4));
            setNoMatch(false);
          }}
          aria-invalid={identityError}
          aria-describedby={identityError ? "book-identity-error book-digits-help" : "book-digits-help"}
          className={`${field} max-w-[160px] tracking-[0.3em] tabular-nums ${identityError ? "border-2 border-error" : ""}`}
        />
        <p id="book-digits-help" className="text-[13px] text-muted">{t.digitsHelp}</p>
      </div>
      {/* 氏名・確認コードの誤り: 2 つの入力欄のすぐ下に 1 つのメッセージ（どちらが違うかは言わない） */}
      {identityError && (
        <p id="book-identity-error" role="alert" className="-mt-2 rounded-control border border-error bg-error-bg px-3 py-2.5 text-[14px] font-bold leading-relaxed text-error">
          {c.errors.identity}
        </p>
      )}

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
          {err("range") && <p className="mt-1 text-[13px] font-bold">{err("range")}</p>}
        </fieldset>
      )}

      <div className="hidden" aria-hidden="true">
        <label htmlFor="book-website">website</label>
        <input id="book-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {result && result !== "sent" && (
        <p role="alert" className="rounded-control border border-navy bg-subtle px-3 py-2 text-[14px]">
          {result === "rate_limited" ? c.result.rateLimited : c.result.error}
        </p>
      )}
      <button type="submit" disabled={verifying} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60 sm:justify-self-start">{verifying ? t.verifying : t.review}</button>
      {/* はじめての方は下から生徒登録へ（ログイン画面の「新規登録」のような位置） */}
      <div className="mt-4 border-t border-line pt-5">
        <p className="text-[14px] font-bold text-ink">{t.registerPrompt}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{t.registerNote}</p>
        <Link href={registerHref} className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-button border border-navy px-5 text-[15px] font-bold text-navy hover:bg-subtle">
          {t.registerLink}
        </Link>
      </div>
    </form>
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
