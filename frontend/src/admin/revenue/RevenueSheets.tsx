"use client";

// 収益を足す・直す・過ぎた申請をレッスンとして記録する画面（下から出るシート）
import Link from "next/link";
import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { fmtDate, fmtMoney } from "../i18n";
import { adminRoutes, buttonDanger, buttonPrimary, buttonSecondary, Field, inputClass, Modal } from "../ui";
import type { RevenueCategory, RevenueRow, RevenueWaiting } from "../types";
import { revenueCopy } from "./copy";
import { parseYen, validDay } from "./months";

const categories: RevenueCategory[] = ["lesson", "performance", "recording", "bowing", "web", "advisory", "other"];
const input = `${inputClass} min-h-[44px] text-[16px]`;

/** 保存の共通の動き（押している間は止める・失敗したら理由を出す） */
function useSave(onDone: () => void) {
  const { locale } = useAdmin();
  const c = revenueCopy(locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onDone();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(c.errors[Object.keys(c.errors).find((k) => m.includes(k)) ?? ""] ?? c.failed);
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function PaidFields({ paid, paidOn, today, onPaid, onPaidOn }: { paid: boolean; paidOn: string; today: string; onPaid: (v: boolean) => void; onPaidOn: (v: string) => void }) {
  const { locale } = useAdmin();
  const c = revenueCopy(locale);
  return (
    <>
      <label className="flex min-h-[44px] items-center gap-2 text-[15px]">
        <input type="checkbox" checked={paid} onChange={(e) => onPaid(e.target.checked)} className="h-5 w-5 accent-navy" />
        {c.paidCheck}
      </label>
      {paid && (
        <Field label={c.paidOn} htmlFor="rv-paid">
          <input id="rv-paid" type="date" value={paidOn} max={today} onChange={(e) => onPaidOn(e.target.value)} className={input} />
        </Field>
      )}
    </>
  );
}

function SaveRow({ busy, disabled, error, onSave }: { busy: boolean; disabled: boolean; error: string; onSave: () => void }) {
  const { locale } = useAdmin();
  const c = revenueCopy(locale);
  return (
    <>
      {error && <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">{error}</p>}
      <button type="button" disabled={busy || disabled} onClick={onSave} className={`${buttonPrimary} min-h-[44px]`}>
        {busy ? c.saving : c.save}
      </button>
    </>
  );
}

/** 手で足す（row が null）・手で足した分を直す */
export function EntrySheet({ row, today, defaultDay, onClose, onDone }: { row: RevenueRow | null; today: string; defaultDay: string; onClose: () => void; onDone: () => void }) {
  const { locale, repo } = useAdmin();
  const c = revenueCopy(locale);
  const [day, setDay] = useState(row?.day ?? defaultDay);
  const [category, setCategory] = useState<RevenueCategory>(row?.category ?? "lesson");
  const [title, setTitle] = useState(row?.title ?? "");
  const [amount, setAmount] = useState(row ? String(row.amount) : "");
  const [paid, setPaid] = useState(row ? row.paid : true);
  const [paidOn, setPaidOn] = useState(row?.paidOn ?? "");
  const [key] = useState(() => crypto.randomUUID());
  const { busy, error, run } = useSave(onDone);
  const value = parseYen(amount);
  // 入金日を触っていなければ、その日に受け取ったものとする
  const paidDay = paidOn || day;
  const valid = validDay(day, today) && !!title.trim() && value !== null && value > 0 && (!paid || validDay(paidDay, today));
  return (
    <Modal open title={row ? c.editTitle : c.addTitle} onClose={onClose}>
      <div className="grid gap-3">
        {!row && <p className="text-[13px] text-muted">{c.addHelp}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={c.day} htmlFor="rv-day">
            <input id="rv-day" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className={input} />
          </Field>
          <Field label={c.kind} htmlFor="rv-kind">
            <select id="rv-kind" value={category} onChange={(e) => setCategory(e.target.value as RevenueCategory)} className={input}>
              {categories.map((k) => <option key={k} value={k}>{c.category[k]}</option>)}
            </select>
          </Field>
        </div>
        <Field label={c.name} htmlFor="rv-name">
          <input id="rv-name" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} className={input} />
        </Field>
        <Field label={c.amount} htmlFor="rv-amount">
          <input id="rv-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} tabular-nums`} />
        </Field>
        <PaidFields paid={paid} paidOn={paidDay} today={today} onPaid={setPaid} onPaidOn={setPaidOn} />
        <SaveRow busy={busy} disabled={!valid} error={error} onSave={() => run(() => repo!.revenue.saveEntry(row?.ref ?? null, key, { day, category, title: title.trim(), amount: value!, paidOn: paid ? paidDay : null }))} />
        {row && (
          <button type="button" disabled={busy} className={`${buttonDanger} min-h-[44px]`} onClick={() => window.confirm(c.removeAsk) && void run(() => repo!.revenue.deleteEntry(row.ref))}>
            {c.remove}
          </button>
        )}
      </div>
    </Modal>
  );
}

/** レッスン・月謝の金額と入金を直す。予約の金額（領収書などで使う）は変えず、収益の額だけを直す */
export function LessonSheet({ row, today, onClose, onDone }: { row: RevenueRow; today: string; onClose: () => void; onDone: () => void }) {
  const { locale, repo } = useAdmin();
  const c = revenueCopy(locale);
  // null は、契約からの額が無い月謝（入金済みにしたあと、その月のレッスンが全部取り消しになった）。入れた額をそのまま残す
  const auto = row.autoAmount;
  const [amount, setAmount] = useState(String(row.amount));
  const marked = row.paidBy === "mark";
  const [paid, setPaid] = useState(marked);
  const [paidOn, setPaidOn] = useState(marked && row.paidOn ? row.paidOn : row.day);
  const { busy, error, run } = useSave(onDone);
  const value = parseYen(amount);
  // 月謝に含む（0 円の）レッスンには入金の印を付けない。月謝の行で付ける
  const inFee = row.note === "monthly_included" && value === 0;
  return (
    <Modal open title={c.editTitle} onClose={onClose}>
      <div className="grid gap-3">
        <p className="text-[15px] font-semibold">
          {fmtDate(row.day, locale)} {row.title}
          {row.note && <span className="ml-2 text-[13px] font-normal text-muted">{c.note[row.note]}</span>}
        </p>
        <Field label={c.amount} htmlFor="rv-amount">
          <input id="rv-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} tabular-nums`} />
        </Field>
        {auto !== null && value !== auto && (
          <p className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
            {c.auto(fmtMoney(auto, locale))}
            <button type="button" className="min-h-[44px] text-navy underline" onClick={() => setAmount(String(auto))}>{c.backToAuto}</button>
          </p>
        )}
        {inFee ? <p className="text-[13px] text-muted">{c.feePaid}</p> : row.paidBy === "receipt" ? <p className="text-[13px] text-muted">{c.byReceipt}</p> : <PaidFields paid={paid} paidOn={paidOn} today={today} onPaid={setPaid} onPaidOn={setPaidOn} />}
        <SaveRow busy={busy} disabled={value === null || value > 10_000_000 || (!inFee && paid && !validDay(paidOn, today))} error={error} onSave={() => {
          const next = value === auto ? null : value;
          const on = !inFee && row.paidBy !== "receipt" && paid ? paidOn : null;
          void run(() => (row.source === "monthly" ? repo!.revenue.setMonthly(row.ref, row.day.slice(0, 7), next, on) : repo!.revenue.setLesson(row.ref, next, on)));
        }} />
        {row.linkId && <Link href={`${row.source === "monthly" ? adminRoutes.students : adminRoutes.lessons}detail/?id=${encodeURIComponent(row.linkId)}`} className={`${buttonSecondary} flex min-h-[44px] items-center justify-center`}>{row.source === "monthly" ? c.openStudent : c.openBooking}</Link>}
      </div>
    </Modal>
  );
}

/** 日を決めないまま過ぎた申請を、実施済みのレッスンとして記録する */
export function RecordSheet({ item, today, onClose, onDone }: { item: RevenueWaiting; today: string; onClose: () => void; onDone: () => void }) {
  const { locale, repo } = useAdmin();
  const c = revenueCopy(locale);
  const [day, setDay] = useState(item.days[0] ?? today);
  const [amount, setAmount] = useState(item.suggested === null ? "" : String(item.suggested));
  const [paid, setPaid] = useState(false);
  const [paidOn, setPaidOn] = useState("");
  const { busy, error, run } = useSave(onDone);
  const value = parseYen(amount);
  const paidDay = paidOn || day;
  const inFee = item.monthly && value === 0;
  return (
    <Modal open title={c.recordTitle(item.name)} onClose={onClose}>
      <div className="grid gap-3">
        {item.days.length > 1 && (
          <div role="group" aria-label={c.recordDay} className="flex flex-wrap gap-2">
            {item.days.map((x) => (
              <button key={x} type="button" aria-pressed={x === day} onClick={() => setDay(x)} className={`min-h-[44px] rounded-full border px-4 text-[14px] tabular-nums ${x === day ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card"}`}>
                {fmtDate(x, locale)}
              </button>
            ))}
          </div>
        )}
        <Field label={c.recordDay} htmlFor="rv-day">
          <input id="rv-day" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className={input} />
        </Field>
        <Field label={c.amount} htmlFor="rv-amount" hint={item.monthly ? c.recordMonthly : undefined}>
          <input id="rv-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} tabular-nums`} />
        </Field>
        {inFee ? <p className="text-[13px] text-muted">{c.feePaid}</p> : <PaidFields paid={paid} paidOn={paidDay} today={today} onPaid={setPaid} onPaidOn={setPaidOn} />}
        <SaveRow busy={busy} disabled={!validDay(day, today) || value === null || value > 10_000_000 || (!inFee && paid && !validDay(paidDay, today))} error={error} onSave={() => run(() => repo!.revenue.recordLesson(item.requestId, day, value!, !inFee && paid ? paidDay : null))} />
      </div>
    </Modal>
  );
}
