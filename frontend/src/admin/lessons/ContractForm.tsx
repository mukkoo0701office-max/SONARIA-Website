"use client";

// 契約の入力（承認のときと、継続の生徒の契約変更で共通）。料金の変更は新しい版として保存し、古い版は履歴に残る
import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { buttonPrimary, Field, inputClass } from "../ui";
import { lessonAdminCopy } from "./copy";
import type { Contract, ContractInput, PlanType } from "./types";

const PLANS: PlanType[] = ["single", "monthly", "ticket", "custom"];
const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function validContract(c: ContractInput): boolean {
  if (!PLANS.includes(c.plan) || !Number.isInteger(c.minutes) || c.minutes < 15 || !/^\d{4}-\d{2}-\d{2}$/.test(c.startDate)) return false;
  if ((c.plan === "single" || c.plan === "custom") && (c.unitPrice == null || c.unitPrice < 0)) return false;
  if (c.plan === "monthly" && (c.monthlyFee == null || c.monthlyFee < 0)) return false;
  return [c.unitPrice, c.monthlyFee, c.monthlyCount, c.ticketCount].every((v) => v == null || (Number.isInteger(v) && v >= 0)) && Number.isInteger(c.discount) && c.discount >= 0;
}

export default function ContractForm({ idPrefix, initial, submitLabel, onSubmit }: { idPrefix: string; initial?: Contract | null; submitLabel: string; onSubmit: (c: ContractInput) => Promise<void> }) {
  const { locale } = useAdmin();
  const t = lessonAdminCopy(locale).contract;
  const today = new Date().toISOString().slice(0, 10);
  const [plan, setPlan] = useState<PlanType>(initial?.plan ?? "single");
  const [unitPrice, setUnitPrice] = useState(initial?.unitPrice?.toString() ?? "");
  const [monthlyFee, setMonthlyFee] = useState(initial?.monthlyFee?.toString() ?? "");
  const [discount, setDiscount] = useState(initial?.discount?.toString() ?? "0");
  const [discountReason, setDiscountReason] = useState(initial?.discountReason ?? "");
  const [minutes, setMinutes] = useState(initial?.minutes?.toString() ?? "60");
  const [monthlyCount, setMonthlyCount] = useState(initial?.monthlyCount?.toString() ?? "");
  const [ticketCount, setTicketCount] = useState(initial?.ticketCount?.toString() ?? "");
  const [startDate, setStartDate] = useState(initial ? today : today);
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const value: ContractInput = {
    plan,
    unitPrice: num(unitPrice),
    monthlyFee: num(monthlyFee),
    discount: Number(discount || 0),
    discountReason: discountReason.trim(),
    minutes: Number(minutes),
    monthlyCount: num(monthlyCount),
    ticketCount: num(ticketCount),
    startDate,
    note: note.trim(),
  };
  const id = (k: string) => `${idPrefix}-${k}`;

  async function submit() {
    if (!validContract(value)) {
      setError(t.invalid);
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onSubmit(value);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <Field label={t.plan} htmlFor={id("plan")}>
        <select id={id("plan")} value={plan} onChange={(e) => setPlan(e.target.value as PlanType)} className={inputClass}>
          {PLANS.map((p) => <option key={p} value={p}>{t.plans[p]}</option>)}
        </select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {(plan === "single" || plan === "custom" || plan === "ticket") && (
          <Field label={t.unitPrice} htmlFor={id("unit")}><input id={id("unit")} inputMode="numeric" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>
        )}
        {(plan === "monthly" || plan === "custom") && (
          <Field label={t.monthlyFee} htmlFor={id("monthly")}><input id={id("monthly")} inputMode="numeric" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>
        )}
        <Field label={t.minutes} htmlFor={id("min")}><input id={id("min")} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>
        {plan === "monthly" && <Field label={t.monthlyCount} htmlFor={id("mc")}><input id={id("mc")} inputMode="numeric" value={monthlyCount} onChange={(e) => setMonthlyCount(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>}
        {plan === "ticket" && <Field label={t.ticketCount} htmlFor={id("tc")}><input id={id("tc")} inputMode="numeric" value={ticketCount} onChange={(e) => setTicketCount(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>}
        <Field label={t.discount} htmlFor={id("disc")}><input id={id("disc")} inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>
        <Field label={t.discountReason} htmlFor={id("dr")}><input id={id("dr")} value={discountReason} maxLength={500} onChange={(e) => setDiscountReason(e.target.value)} className={inputClass} /></Field>
        <Field label={t.startDate} htmlFor={id("start")}><input id={id("start")} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} /></Field>
      </div>
      <Field label={t.note} htmlFor={id("note")}><textarea id={id("note")} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} /></Field>
      {(plan === "monthly" || plan === "ticket") && <p className="text-[12px] text-muted">{t.bookedNote}</p>}
      {error && <p role="alert" className="text-[13px] font-bold">{error}</p>}
      <button type="button" disabled={busy} onClick={submit} className={`${buttonPrimary} justify-self-start`}>{submitLabel}</button>
    </div>
  );
}
