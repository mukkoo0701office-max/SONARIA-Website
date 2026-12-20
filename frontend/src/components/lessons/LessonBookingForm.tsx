"use client";
import Stepper from "@/components/forms/Stepper";

// 登録済みの生徒のレッスン予約: 氏名（フルネーム。ふりがなでも可）＋確認コード（電話番号の中 4 桁）、カレンダーで希望日（最大 5 日）、
// 日ごとの希望時間帯（初期値 10:00〜22:00）
// - 「入力内容を確認する」で氏名・確認コードをサーバーで照合する（2026-12-01 運営者の決定）。未入力・4 桁でない・一致しない・特定できない
//   のどれでも、同じメッセージを入力欄の近くに出す（どちらが違うかは言わない）。入力済みの内容は消さない・ページは移らない
// - 生徒の情報はどこからも取得しない
// - 日付はタップで選ぶ・外す。過去の日と、選べる期間（60 日）の外は押せない。時間帯はサイト共通の縦ホイール（シートの中）
import Link from "next/link";
import { useRef, useState } from "react";
import CandidatePicker, { candidateErrors } from "./CandidatePicker";
import { lessonCopy } from "@/data/lessonBooking";
import { pagePaths } from "@/data/site";
import { sendLesson, type LessonSendResult } from "@/lib/lessons/api";
import type { Candidate } from "@/lib/lessons/rules";
import { localizedPath, type Locale } from "@/lib/i18n";

const field = "w-full rounded-control border border-muted bg-card p-[13px] text-ink";

export default function LessonBookingForm({ locale }: { locale: Locale }) {
  const c = lessonCopy(locale);
  const t = c.book;
  const [name, setName] = useState("");
  const [digits, setDigits] = useState("");
  const [picked, setPicked] = useState<Candidate[]>([]);
  const [website, setWebsite] = useState("");
  const [step, setStep] = useState<"edit" | "confirm" | "done">("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<LessonSendResult | null>(null);
  // 氏名・確認コードがサーバーの照合で一致しなかった（入力を変えるまで出しておく）
  const [noMatch, setNoMatch] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const fmtDay = (day: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${day}T00:00:00Z`));
  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors = {
    name: !name.trim() ? c.errors.identity : "",
    digits: !/^[0-9]{4}$/.test(digits.normalize("NFKC")) ? c.errors.identity : "",
    ...candidateErrors(picked, c),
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

      <CandidatePicker locale={locale} picked={picked} onChange={setPicked} errorDays={err("days")} errorRange={err("range")} />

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
    </>
  );
}

