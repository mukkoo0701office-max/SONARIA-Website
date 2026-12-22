"use client";
import Stepper from "@/components/forms/Stepper";

// レッスンの生徒登録（料金・契約は入力させない。承認のときに管理人が設定する）
// 2026-12-19 運営者の指示: 登録したらそのまま予約へ。登録と一緒にレッスンの希望日（最大 5 日）を送り、管理人は 1 つの画面で承認と確定をする
import Link from "next/link";
import { useRef, useState } from "react";
import CandidatePicker, { candidateErrors } from "./CandidatePicker";
import { lessonCopy } from "@/data/lessonBooking";
import { pagePaths } from "@/data/site";
import { sendLesson, type LessonSendResult } from "@/lib/lessons/api";
import { INSTRUMENTS, phoneDigits, type Candidate, type LessonInstrument } from "@/lib/lessons/rules";
import { localizedPath, type Locale } from "@/lib/i18n";

const field = "w-full rounded-control border border-muted bg-card p-[13px] text-ink";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function StudentRegisterForm({ locale }: { locale: Locale }) {
  const c = lessonCopy(locale);
  const t = c.register;
  const [name, setName] = useState("");
  // ふりがな（予約のときにふりがなで入力しても照合できるように。日本語のページでは必須、英語のページでは任意）
  const [kana, setKana] = useState("");
  const kanaRequired = locale !== "en";
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instrument, setInstrument] = useState<LessonInstrument>("violin");
  // 新規の生徒か、STRAURA の前から習っている生徒か（2026-12-19。新規だけ初回のレッスンが 1,000 円）。選ぶまでは空
  const [studentType, setStudentType] = useState<"new" | "existing" | "">("");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<Candidate[]>([]);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // 迷惑送信の対策（画面には出さない）
  const [step, setStep] = useState<"edit" | "confirm" | "done">("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<LessonSendResult | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors = {
    name: !name.trim() ? c.errors.required : "",
    kana: kanaRequired && !kana.trim() ? c.errors.required : "",
    email: !EMAIL.test(email.trim()) ? c.errors.email : "",
    phone: !phoneDigits(phone) ? c.errors.phone : "",
    studentType: !studentType ? c.errors.studentType : "",
    consent: !consent ? c.errors.consent : "",
    ...candidateErrors(picked, c),
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] : "");

  async function submit() {
    setSending(true);
    const r = await sendLesson({ action: "register", locale: locale === "en" ? "en" : "ja", name: name.trim(), kana: kana.trim(), email: email.trim(), phone: phone.trim(), studentType, instrument, note: note.trim(), consent, website, candidates: picked });
    setSending(false);
    setResult(r);
    if (r === "sent") setStep("done");
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  const bookHref = localizedPath(locale, `${pagePaths.lessons}book/`);

  if (step === "done") {
    return (
      <>
        <Stepper locale={locale} step={step} />
      <div className="rounded-card border border-line bg-card p-6" role="status">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{t.doneTitle}</h2>
        <p className="mt-2 text-[15px] leading-relaxed">{t.doneBody}</p>
        <Link href={bookHref} className="mt-4 inline-block text-navy underline">{t.bookLink}</Link>
      </div>
      </>
    );
  }

  if (step === "confirm") {
    const rows: [string, string][] = [
      [t.name, name.trim()],
      [t.kana, kana.trim() || "—"],
      [t.email, email.trim()],
      [t.phone, phone.trim()],
      [t.studentType, studentType ? t.studentTypes[studentType] : "—"],
      [t.instrument, t.instruments[instrument]],
      [t.note, note.trim() || "—"],
      ...picked.map((p): [string, string] => [new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${p.day}T00:00:00Z`)), `${p.from}〜${p.to}`]),
    ];
    return (
      <>
        <Stepper locale={locale} step={step} />
      <div className="rounded-card border border-line bg-card p-6">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{t.confirmTitle}</h2>
        <dl className="mt-4 grid gap-0 text-[15px]">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 border-b border-line py-2 last:border-b-0 sm:grid-cols-[200px_1fr]">
              <dt className="text-muted">{k}</dt>
              <dd className="whitespace-pre-wrap break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {result && result !== "sent" && (
          <p role="alert" className="mt-4 rounded-control border border-navy bg-subtle px-3 py-2 text-[14px]">
            {result === "not_connected" ? c.result.notConnected : result === "rate_limited" ? c.result.rateLimited : result === "invalid" ? c.result.invalid : result === "no_dates" ? c.result.noDates : c.result.error}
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
      <Field id="reg-name" label={t.name} help={t.nameHelp} error={err("name")}>
        <input id="reg-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!err("name")} className={field} />
      </Field>
      <Field id="reg-kana" label={t.kana} help={t.kanaHelp} error={err("kana")}>
        <input id="reg-kana" autoComplete="off" lang="ja" value={kana} onChange={(e) => setKana(e.target.value)} aria-invalid={!!err("kana")} aria-required={kanaRequired || undefined} className={field} />
      </Field>
      <Field id="reg-email" label={t.email} error={err("email")}>
        <input id="reg-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err("email")} className={field} />
      </Field>
      <Field id="reg-phone" label={t.phone} help={t.phoneHelp} error={err("phone")}>
        <input id="reg-phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!err("phone")} className={field} />
      </Field>
      <fieldset className="grid gap-[7px]" aria-describedby="reg-type-help">
        <legend className="text-[14px] font-semibold">{t.studentType}</legend>
        {(["new", "existing"] as const).map((k) => (
          <label key={k} className="flex min-h-[44px] items-center gap-2 text-[15px]">
            <input type="radio" name="reg-type" value={k} checked={studentType === k} onChange={() => setStudentType(k)} aria-invalid={!!err("studentType")} className="h-5 w-5 accent-navy" />
            {t.studentTypes[k]}
          </label>
        ))}
        <p id="reg-type-help" className="text-[13px] text-muted">{t.studentTypeHelp}</p>
        {err("studentType") && <p className="text-[13px] font-bold">{err("studentType")}</p>}
      </fieldset>
      <Field id="reg-instrument" label={t.instrument}>
        <select id="reg-instrument" value={instrument} onChange={(e) => setInstrument(e.target.value as LessonInstrument)} className={field}>
          {INSTRUMENTS.map((i) => (
            <option key={i} value={i}>{t.instruments[i]}</option>
          ))}
        </select>
      </Field>
      <Field id="reg-note" label={t.note}>
        <textarea id="reg-note" rows={4} maxLength={2000} placeholder={t.notePlaceholder} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      </Field>
      {/* レッスンの希望日（登録と一緒に送る） */}
      <div className="grid gap-1 border-t border-line pt-5">
        <p className="text-[16px] font-bold">{t.datesTitle}</p>
        <p className="text-[13px] text-muted">{t.datesHelp}</p>
      </div>
      <CandidatePicker locale={locale} picked={picked} onChange={setPicked} errorDays={err("days")} errorRange={err("range")} />
      <div className="hidden" aria-hidden="true">
        <label htmlFor="reg-website">website</label>
        <input id="reg-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div>
        <label className="flex items-start gap-2 text-[14px]">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={!!err("consent")} className="mt-1 h-5 w-5 accent-navy" />
          <span>
            <Link href={localizedPath(locale, pagePaths.privacy)} className="text-navy underline">{t.consent}</Link>
          </span>
        </label>
        {err("consent") && <p className="mt-1 text-[13px] font-bold">{err("consent")}</p>}
      </div>
      <button type="submit" className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 sm:justify-self-start">{t.review}</button>
      {/* 登録済みの方は予約へ */}
      <div className="mt-4 border-t border-line pt-5">
        <p className="text-[14px] font-bold text-ink">{t.bookPrompt}</p>
        <Link href={bookHref} className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-button border border-navy px-5 text-[15px] font-bold text-navy hover:bg-subtle">
          {t.bookLink}
        </Link>
      </div>
    </form>
    </>
  );
}

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-[7px]">
      <label htmlFor={id} className="text-[14px] font-semibold">{label}</label>
      {children}
      {help && <p className="text-[13px] text-muted">{help}</p>}
      {error && <p className="text-[13px] font-bold">{error}</p>}
    </div>
  );
}
