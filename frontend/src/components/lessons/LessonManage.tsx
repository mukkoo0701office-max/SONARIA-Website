"use client";

// 予約の管理ページ（確定のメールのリンク /lessons/manage/?t=<合言葉> から開く。2026-12-21 運営者の指示）
// 生徒が自分で「キャンセル」と「希望日の出し直し（日程の変更の依頼）」をする。管理人が手で日時を変えなくてよいように。
// - 合言葉はクエリ（?t=…）から読み、すぐに history.replaceState でアドレスバーから消す。再読み込みに備えて、このタブの中だけ
//   （sessionStorage）に持つ。画面・解析・ログには出さない（このページは解析を読み込まない。lib/noTracking.ts）
// - レッスンの日（日本時間でその日の 0:00 以降）は変更のボタンを出さず、キャンセルだけ。キャンセルは確かめの一段を挟み、
//   当日なら「当日のキャンセルは1回分として扱います」と出す
// - 管理人からの日程変更の提案（2026-12-24 運営者の指示）があれば、いちばん上に候補を第1候補から出す。1 つ選んで「この日時に決める」で決まる。
//   どれも合わなければ希望日の出し直しへ。提案が出ている間は、当日でも出し直しができ、キャンセルも 1 回分として扱わない
// - 希望日の選び方は予約フォームと同じ部品（CandidatePicker）。今の予約は新しい日時が決まるまで残る
// - 確認用ビルド（NEXT_PUBLIC_PREVIEW=1）だけ、?t=demo などの見本で表示する（送信しない）
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import CandidatePicker, { candidateErrors } from "./CandidatePicker";
import { lessonCopy } from "@/data/lessonBooking";
import { pagePaths } from "@/data/site";
import { manageLesson } from "@/lib/lessons/api";
import { manageDemoLesson, readManageDemoKey, readManageToken, type ManagedLesson } from "@/lib/lessons/manage";
import type { Candidate } from "@/lib/lessons/rules";
import { localizedPath, type Locale } from "@/lib/i18n";
import { isPreview } from "@/lib/paths";

const KEY_STORE = "straura-lesson-manage";

type Phase =
  | { kind: "loading" }
  | { kind: "noLink" }
  | { kind: "notFound" }
  | { kind: "failed"; reason: "rate_limited" | "not_connected" | "error" }
  | { kind: "view"; lesson: ManagedLesson }
  | { kind: "cancelled"; charged: boolean; mailed: boolean }
  | { kind: "sent" }
  | { kind: "moved"; startsAt: string; endsAt: string; mailed: boolean };

const primary = "rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60";
const secondary = "rounded-button border border-navy bg-card px-5 py-3.5 text-[15px] text-navy hover:bg-subtle disabled:opacity-60";

export default function LessonManage({ locale }: { locale: Locale }) {
  const c = lessonCopy(locale);
  const t = c.manage;
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  // 画面の中の段: 予約の表示／キャンセルの確かめ／希望日の出し直し
  const [mode, setMode] = useState<"view" | "confirmCancel" | "change">("view");
  const [picked, setPicked] = useState<Candidate[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [demo, setDemo] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // 結果の見出しへ移す。画面が短くなって見出しが上に隠れたり、上のメニューに重なったりしないように、画面の中ほどに出す
  const focusHeading = () =>
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: "center" });
    });

  const load = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    setPhase({ kind: "loading" });
    const r = await manageLesson("manage_get", token);
    if (r.kind === "ok") setPhase({ kind: "view", lesson: r.lesson });
    else if (r.kind === "not_found") {
      try {
        sessionStorage.removeItem(KEY_STORE);
      } catch {
        // 何もしない
      }
      setPhase({ kind: "notFound" });
    } else setPhase({ kind: "failed", reason: r.kind === "rate_limited" || r.kind === "not_connected" ? r.kind : "error" });
  }, []);

  // 合言葉を読み、アドレスバーから消す（共有・スクリーンショット・ブラウザの履歴に残さない）
  useEffect(() => {
    const search = window.location.search;
    const demoKey = isPreview ? readManageDemoKey(search) : null;
    let token = readManageToken(search);
    if (search) window.history.replaceState(null, "", window.location.pathname);
    if (demoKey) {
      setDemo(true);
      setPhase({ kind: "view", lesson: manageDemoLesson(demoKey) });
      return;
    }
    try {
      if (token && token !== "bad") sessionStorage.setItem(KEY_STORE, token);
      else if (token === null) token = sessionStorage.getItem(KEY_STORE);
    } catch {
      // 保存できない端末では、再読み込みのときにもう一度リンクから開いてもらう
    }
    if (token === "bad") return setPhase({ kind: "notFound" });
    if (!token) return setPhase({ kind: "noLink" });
    tokenRef.current = token;
    void load();
  }, [load]);

  const errors = candidateErrors(picked, c);
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] : "");
  const failText = (reason: "rate_limited" | "not_connected" | "error" | "invalid") =>
    reason === "rate_limited" ? c.result.rateLimited : reason === "not_connected" ? c.result.notConnected : reason === "invalid" ? c.result.invalid : c.result.error;

  async function cancel() {
    if (phase.kind !== "view") return;
    setNotice("");
    if (demo) {
      setPhase({ kind: "cancelled", charged: phase.lesson.lessonDay && !phase.lesson.cancelFree, mailed: false });
      return focusHeading();
    }
    setSending(true);
    const r = await manageLesson("manage_cancel", tokenRef.current ?? "");
    setSending(false);
    if (r.kind === "cancelled" || r.kind === "already_cancelled") {
      setPhase({ kind: "cancelled", charged: r.charged, mailed: r.kind === "cancelled" && r.mailed });
      return focusHeading();
    }
    if (r.kind === "not_found") return setPhase({ kind: "notFound" });
    if (r.kind === "past") {
      setMode("view");
      setNotice(t.errors.past);
      return void load();
    }
    setNotice(failText(r.kind === "rate_limited" || r.kind === "not_connected" ? r.kind : "error"));
  }

  // 提案の候補に決める（選んだ時点で日時が決まる）
  async function accept() {
    if (phase.kind !== "view") return;
    setNotice("");
    const option = phase.lesson.offer?.options.find((o) => o.id === choice && o.state === "open");
    if (!option) return setNotice(t.errors.offerPick);
    if (demo) {
      setPhase({ kind: "moved", startsAt: option.startsAt, endsAt: option.endsAt, mailed: false });
      return focusHeading();
    }
    setSending(true);
    const r = await manageLesson("manage_accept", tokenRef.current ?? "", { option: option.id });
    setSending(false);
    if (r.kind === "moved") {
      setPhase({ kind: "moved", startsAt: r.startsAt, endsAt: r.endsAt, mailed: r.mailed });
      return focusHeading();
    }
    if (r.kind === "not_found") return setPhase({ kind: "notFound" });
    if (r.kind === "slot_taken" || r.kind === "slot_past" || r.kind === "offer_closed" || r.kind === "past" || r.kind === "already_cancelled") {
      // 状態が変わった（枠が埋まった・候補が差し替わったなど）。読み直して、今選べるものだけを出す
      setChoice(null);
      setNotice(r.kind === "slot_taken" ? t.errors.slotTaken : r.kind === "slot_past" ? t.errors.slotPast : r.kind === "offer_closed" ? t.errors.offerClosed : r.kind === "past" ? t.errors.past : t.errors.alreadyCancelled);
      return void load();
    }
    setNotice(failText(r.kind === "rate_limited" || r.kind === "not_connected" ? r.kind : "error"));
  }

  async function sendChange() {
    if (phase.kind !== "view") return;
    setNotice("");
    if (errors.days || errors.range) {
      setShowErrors(true);
      return;
    }
    if (demo) {
      setPhase({ kind: "sent" });
      return focusHeading();
    }
    setSending(true);
    const r = await manageLesson("manage_change", tokenRef.current ?? "", { locale: locale === "en" ? "en" : "ja", candidates: picked });
    setSending(false);
    if (r.kind === "accepted") {
      setPhase({ kind: "sent" });
      return focusHeading();
    }
    if (r.kind === "not_found") return setPhase({ kind: "notFound" });
    if (r.kind === "too_late" || r.kind === "past" || r.kind === "already_cancelled") {
      // 状態が変わった（当日になった・取り消し済みなど）。読み直して、今できることだけを出す
      setMode("view");
      setNotice(r.kind === "too_late" ? t.errors.tooLate : r.kind === "past" ? t.errors.past : t.errors.alreadyCancelled);
      return void load();
    }
    setNotice(failText(r.kind === "rate_limited" || r.kind === "not_connected" || r.kind === "invalid" ? r.kind : "error"));
  }

  const bookHref = localizedPath(locale, `${pagePaths.lessons}book/`);
  const card = "rounded-card border border-line bg-card p-5 sm:p-8";

  if (phase.kind === "loading") {
    return (
      <div className={card} role="status">
        <p className="text-[15px] text-muted">{t.loading}</p>
      </div>
    );
  }
  if (phase.kind === "noLink" || phase.kind === "notFound" || phase.kind === "failed") {
    const text = phase.kind === "noLink" ? t.states.noLink : phase.kind === "notFound" ? t.states.notFound : failText(phase.reason);
    return (
      <div className={card} role={phase.kind === "failed" ? "alert" : "status"}>
        <p className="text-[15px] leading-relaxed">{text}</p>
      </div>
    );
  }
  const fmtDate = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date(iso));
  const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
  if (phase.kind === "moved") {
    return (
      <div className={card} role="status">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{t.movedTitle}</h2>
        <p className="mt-3 text-[18px] font-bold tabular-nums">{fmtDate(phase.startsAt)} {hm(phase.startsAt)}〜{hm(phase.endsAt)}</p>
        <p className="mt-3 text-[15px] leading-relaxed">{phase.mailed ? t.movedBody : t.movedBodyNoMail}</p>
      </div>
    );
  }
  if (phase.kind === "cancelled" || phase.kind === "sent") {
    return (
      <div className={card} role="status">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">{phase.kind === "cancelled" ? t.cancelledTitle : t.sentTitle}</h2>
        <p className="mt-2 text-[15px] leading-relaxed">{phase.kind === "cancelled" ? (phase.mailed ? t.cancelledBody : t.cancelledBodyNoMail) : t.sentBody}</p>
        {phase.kind === "cancelled" && phase.charged && <p className="mt-2 text-[15px] font-bold leading-relaxed">{t.cancelledCharged}</p>}
        {phase.kind === "cancelled" && (
          <Link href={bookHref} className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-button border border-navy px-5 text-[15px] font-bold text-navy hover:bg-subtle">
            {t.bookLink}
          </Link>
        )}
      </div>
    );
  }

  const lesson = phase.lesson;
  const instrument = (c.register.instruments as Record<string, string>)[lesson.instrument] ?? "";
  const lessonLabel = t.lessonLabel(lesson.instrument === "other" ? "" : instrument, lesson.minutes);
  const open = lesson.state === "booked";
  const offer = open ? (lesson.offer ?? null) : null;
  // 当日は取り消しだけ。ただし管理人からの提案が効いている間は、希望日の出し直しもできる
  const canChange = !lesson.lessonDay || lesson.cancelFree === true;
  const alert = notice && (
    <p role="alert" className="mt-4 rounded-control border border-error bg-error-bg px-3 py-2.5 text-[14px] font-bold leading-relaxed text-error">{notice}</p>
  );

  return (
    <div className="grid gap-5">
      {offer && mode !== "change" && (
        <section className={card} aria-labelledby="manage-offer-title">
          <h2 id="manage-offer-title" className="text-xl font-bold">{t.offerTitle}</h2>
          <p className="mt-2 text-[15px] leading-relaxed">{t.offerLead}</p>
          <p className="mt-4 text-[14px] text-muted">
            {t.offerNow}<span className="ml-2 tabular-nums text-ink">{fmtDate(lesson.startsAt)} {hm(lesson.startsAt)}〜{hm(lesson.endsAt)}</span>
          </p>
          {offer.message && (
            <div className="mt-4 rounded-control bg-subtle px-3 py-2.5">
              <p className="text-[13px] text-muted">{t.offerNote}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{offer.message}</p>
            </div>
          )}
          <fieldset className="mt-5 min-w-0">
            <legend className="text-[14px] font-semibold">{t.offerChoices}</legend>
            <div className="mt-2 grid gap-2">
              {offer.options.map((o) => {
                const on = choice === o.id;
                const usable = o.state === "open";
                return (
                  <label
                    key={o.id}
                    className={`flex min-h-[56px] items-center gap-3 rounded-control border px-3 py-2.5 ${!usable ? "border-line bg-subtle text-muted" : on ? "cursor-pointer border-navy bg-subtle ring-1 ring-navy" : "cursor-pointer border-line bg-card hover:border-navy"}`}
                  >
                    <input type="radio" name="offer-option" value={o.id} checked={on} disabled={!usable || sending} onChange={() => { setChoice(o.id); setNotice(""); }} className="h-5 w-5 flex-none accent-navy" />
                    <span className="grid gap-0.5">
                      <span className={`text-[13px] ${usable ? "font-bold text-navy" : ""}`}>{t.offerRank(o.rank)}{o.state !== "open" && <span className="ml-2 font-normal">{t.offerUnavailable[o.state]}</span>}</span>
                      <span className={`text-[16px] tabular-nums ${usable ? "font-semibold" : "line-through"}`}>{fmtDate(o.startsAt)} {hm(o.startsAt)}〜{hm(o.endsAt)}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">{offer.options.some((o) => o.state === "open") ? t.offerKeep : t.offerNoneLeft}</p>
          {alert}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {offer.options.some((o) => o.state === "open") && (
              <button type="button" className={primary} disabled={sending} onClick={accept}>
                {sending ? t.sending : t.offerSubmit}
              </button>
            )}
            <button
              type="button"
              className={secondary}
              disabled={sending}
              onClick={() => {
                setNotice("");
                setMode("change");
              }}
            >
              {t.offerNone}
            </button>
          </div>
        </section>
      )}
      <section className={card} aria-labelledby="manage-lesson-title">
        <h2 id="manage-lesson-title" className="text-xl font-bold">{t.lessonTitle}</h2>
        <dl className="mt-4 grid gap-0 text-[15px]">
          <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[160px_1fr]">
            <dt className="text-muted">{t.name}</dt>
            <dd>{lesson.name}</dd>
          </div>
          <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[160px_1fr]">
            <dt className="text-muted">{t.when}</dt>
            <dd className="font-bold tabular-nums">{fmtDate(lesson.startsAt)} {hm(lesson.startsAt)}〜{hm(lesson.endsAt)}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[160px_1fr]">
            <dt className="text-muted">{t.lesson}</dt>
            <dd>{lessonLabel}</dd>
          </div>
        </dl>
        {!open && (
          <p role="status" className="mt-4 rounded-control border border-navy bg-subtle px-3 py-2.5 text-[15px] leading-relaxed">
            {lesson.state === "cancelled" ? t.states.cancelled : lesson.state === "replaced" ? t.states.replaced : t.states.past}
          </p>
        )}
        {open && lesson.changePending && mode === "view" && (
          <p role="status" className="mt-4 rounded-control border border-navy bg-subtle px-3 py-2.5 text-[14px] leading-relaxed">{t.changePending}</p>
        )}
        {open && lesson.offerWithdrawn && mode === "view" && (
          <p role="status" className="mt-4 rounded-control border border-navy bg-subtle px-3 py-2.5 text-[14px] leading-relaxed">{t.offerWithdrawn}</p>
        )}
        {open && !canChange && mode === "view" && <p className="mt-4 text-[14px] leading-relaxed text-muted">{t.lessonDayNote}</p>}
        {(!offer || mode === "change") && alert}
        {open && mode === "view" && (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {canChange && !offer && (
              <button
                type="button"
                className={primary}
                onClick={() => {
                  setNotice("");
                  setMode("change");
                }}
              >
                {t.changeButton}
              </button>
            )}
            <button
              type="button"
              className={secondary}
              onClick={() => {
                setNotice("");
                setMode("confirmCancel");
              }}
            >
              {t.cancelButton}
            </button>
          </div>
        )}
        {/* キャンセルの確かめ（もう一段）。当日なら 1 回分として扱うことを先に出す */}
        {open && mode === "confirmCancel" && (
          <div className="mt-6 rounded-control border border-navy p-4" role="group" aria-labelledby="manage-cancel-title">
            <p id="manage-cancel-title" className="text-[16px] font-bold">{t.cancelConfirmTitle}</p>
            <p className={`mt-2 text-[15px] leading-relaxed ${lesson.lessonDay && !lesson.cancelFree ? "font-bold" : ""}`}>{!lesson.lessonDay ? t.cancelBefore : lesson.cancelFree ? t.cancelOffer : t.cancelSameDay}</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button type="button" className={primary} disabled={sending} onClick={cancel}>
                {sending ? t.sending : t.cancelDo}
              </button>
              <button type="button" className={secondary} disabled={sending} onClick={() => setMode("view")}>
                {t.cancelBack}
              </button>
            </div>
          </div>
        )}
      </section>

      {open && mode === "change" && canChange && (
        <section className={`${card} grid gap-5`} aria-labelledby="manage-change-title">
          <div>
            <h2 id="manage-change-title" className="text-xl font-bold">{t.changeTitle}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{t.changeHelp}</p>
          </div>
          {showErrors && (errors.days || errors.range) && <p role="alert" className="rounded-control border border-navy bg-subtle px-3 py-2 text-[14px] font-bold">{c.errors.fix}</p>}
          <CandidatePicker locale={locale} picked={picked} onChange={setPicked} errorDays={err("days")} errorRange={err("range")} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className={primary} disabled={sending} onClick={sendChange}>
              {sending ? t.sending : t.changeSubmit}
            </button>
            <button type="button" className={secondary} disabled={sending} onClick={() => setMode("view")}>
              {t.changeBack}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
