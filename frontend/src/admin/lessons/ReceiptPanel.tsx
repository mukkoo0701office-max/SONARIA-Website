"use client";

// 生徒の画面の「領収書」: 発行した領収書の一覧と、新しく作るフォーム（2026-12-01 運営者の要望）。
// 金額は対象のレッスン（実施・キャンセル料あり）を選ぶと合計し、月謝の契約なら月謝を 1 タップで入れられる。手で直してもよい。
// 発行すると印刷画面（ReceiptView）を開く。PDF にしてメールに添付して送る（生徒側には公開しない）
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { adminRoutes, Badge, buttonPrimary, buttonSecondary, Field, inputClass } from "../ui";
import { lessonAdminCopy } from "./copy";
import type { Booking, Contract, PaidMethod, Receipt, Student } from "./types";

const todayTokyo = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

export default function ReceiptPanel({ student, contract, bookings, receipts, onChanged }: { student: Student; contract: Contract | null; bookings: Booking[]; receipts: Receipt[]; onChanged: () => void }) {
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.receipt;
  const router = useRouter();
  const ja = locale !== "en";
  // まだ領収書に入っていない、料金が発生したレッスン（実施・キャンセル料あり）
  const used = new Set(receipts.filter((r) => !r.voidedAt).flatMap((r) => r.bookingIds));
  const billable = bookings
    .filter((b) => (b.status === "held" || (b.status === "cancelled" && b.cancelCharged)) && !used.has(b.id))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const [payer, setPayer] = useState(`${student.fullName}${t.payerSuffix}`);
  const [picked, setPicked] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState(t.descriptionDefault(""));
  const [issuedOn, setIssuedOn] = useState(todayTokyo());
  const [paidOn, setPaidOn] = useState("");
  const [method, setMethod] = useState<PaidMethod | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());

  const dayLabel = (iso: string) => new Intl.DateTimeFormat(ja ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short" }).format(new Date(iso));
  const monthly = contract?.plan === "monthly" && contract.monthlyFee ? Math.max(contract.monthlyFee - contract.discount, 0) : null;
  const value = Number(amount.replace(/[,¥\s]/g, ""));
  const valid = Number.isInteger(value) && value > 0 && payer.trim() !== "" && description.trim() !== "" && /^\d{4}-\d{2}-\d{2}$/.test(issuedOn);

  function toggle(id: string) {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    // 単発・自由設定の契約はレッスンごとの金額があるので合計する（月謝・回数券は 0 のため金額は変えない）
    const sum = bookings.filter((b) => next.includes(b.id)).reduce((n, b) => n + b.bookedAmount, 0);
    if (sum > 0) setAmount(String(sum));
  }

  async function issue() {
    if (!repo || !valid) return;
    setBusy(true);
    setError("");
    try {
      const r = await repo.lessons.createReceipt(student.id, { payerName: payer.trim(), amount: value, description: description.trim(), issuedOn, paidOn: paidOn || null, paidMethod: method || null, bookingIds: picked }, key);
      setKey(crypto.randomUUID());
      onChanged();
      router.push(adminRoutes.receipt(r.id));
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(m.includes("issuer_missing") ? t.issuerMissing : t.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      {receipts.length > 0 && (
        <ul className="grid gap-1.5" aria-label={t.list}>
          {receipts.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-3 py-2 text-[14px]">
              <span className="min-w-0">
                <span className="font-mono text-[12px] text-muted">{r.receiptNo}</span> {r.issuedOn} <span className="font-semibold tabular-nums">{yen(r.amount)}</span>
                {r.voidedAt && (
                  <span className="ml-1">
                    <Badge tone="danger">{t.voided}</Badge>
                  </span>
                )}
              </span>
              <Link href={adminRoutes.receipt(r.id)} className="text-[14px] font-semibold text-navy underline">
                {t.open}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-control border border-line p-3">
        <summary className="cursor-pointer text-[14px] font-bold">{t.create}</summary>
        <div className="mt-3 grid gap-3">
          {billable.length > 0 && (
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-[12px] font-semibold text-muted">{t.pickLessons}</legend>
              {billable.map((b) => (
                <label key={b.id} className="flex min-h-[40px] items-center gap-2 text-[14px]">
                  <input type="checkbox" checked={picked.includes(b.id)} onChange={() => toggle(b.id)} className="h-5 w-5 accent-navy" />
                  {t.lessonLine(dayLabel(b.startsAt), b.status === "cancelled" ? c.student.cancelledCharged : b.bookedAmount > 0 ? yen(b.bookedAmount) : c.student.held)}
                </label>
              ))}
            </fieldset>
          )}
          {monthly != null && (
            <button type="button" className={`${buttonSecondary} justify-self-start`} onClick={() => setAmount(String(monthly))}>
              {t.monthly(yen(monthly))}
            </button>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.payer} htmlFor="rc-payer">
              <input id="rc-payer" value={payer} maxLength={200} onChange={(e) => setPayer(e.target.value)} className={inputClass} />
            </Field>
            <Field label={t.amount} htmlFor="rc-amount">
              <input id="rc-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} tabular-nums`} />
            </Field>
            <Field label={t.description} htmlFor="rc-desc">
              <input id="rc-desc" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
            </Field>
            <Field label={t.issuedOn} htmlFor="rc-issued">
              <input id="rc-issued" type="date" value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} className={inputClass} />
            </Field>
            <Field label={t.paidOn} htmlFor="rc-paid">
              <input id="rc-paid" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} />
            </Field>
            <Field label={t.paidMethod} htmlFor="rc-method">
              <select id="rc-method" value={method} onChange={(e) => setMethod(e.target.value as PaidMethod | "")} className={inputClass}>
                <option value="">—</option>
                {(["cash", "transfer", "card", "other"] as const).map((m) => (
                  <option key={m} value={m}>
                    {t.methods[m]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {value >= 50000 && <p className="text-[12px] text-muted">{t.stampNote}</p>}
          {error && (
            <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">
              {error}
            </p>
          )}
          <button type="button" disabled={!valid || busy} onClick={issue} className={`${buttonPrimary} justify-self-start disabled:opacity-50`}>
            {busy ? t.issuing : t.issue}
          </button>
        </div>
      </details>
    </div>
  );
}
