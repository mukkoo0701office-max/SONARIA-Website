"use client";

// 生徒の詳細: 承認（生徒番号の発行＋最初の契約）・契約の変更（新しい版）・履歴
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { adminRoutes, Badge, buttonDanger, buttonSecondary, Card, LoadState, PageTitle } from "../ui";
import ContractForm from "./ContractForm";
import { lessonAdminCopy } from "./copy";
import type { Contract } from "./types";

export default function StudentDetailView() {
  const id = useSearchParams()?.get("id") ?? "";
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.student;
  const data = useAdminData((r) => r.lessons.getStudent(id), [id]);
  const [msg, setMsg] = useState("");
  const d = data.data;
  const current = d?.contracts.find((x) => !x.supersededAt) ?? null;
  const yen = (n: number | null) => (n == null ? "—" : `¥${n.toLocaleString("ja-JP")}`);
  const contractLine = (k: Contract) =>
    [c.contract.plans[k.plan], k.unitPrice != null && `${c.contract.unitPrice}: ${yen(k.unitPrice)}`, k.monthlyFee != null && `${c.contract.monthlyFee}: ${yen(k.monthlyFee)}`, k.discount ? `${c.contract.discount}: ${yen(k.discount)}${k.discountReason ? `（${k.discountReason}）` : ""}` : null, `${k.minutes}${locale === "ja" ? "分" : " min"}`, k.monthlyCount != null && `${c.contract.monthlyCount}: ${k.monthlyCount}`, k.ticketCount != null && `${c.contract.ticketCount}: ${k.ticketCount}`, `${c.contract.startDate}: ${k.startDate}`]
      .filter(Boolean)
      .join(" ／ ");

  return (
    <div className="grid gap-4">
      <Link href={adminRoutes.students} className="text-[13px] text-navy underline">← {t.back}</Link>
      <LoadState status={data.status} onRetry={data.reload}>
        {d && (
          <>
            <PageTitle title={`${d.student.fullName}${d.student.studentNo ? `（${d.student.studentNo}）` : ""}`} actions={<Badge tone={d.student.status === "active" ? "good" : d.student.status === "pending" ? "warn" : "neutral"}>{c.studentStatus[d.student.status]}</Badge>} />
            {msg && <p role="status" className="rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[13px]">{msg}</p>}
            <Card title={t.info}>
              <dl className="grid gap-1 text-[14px] sm:grid-cols-[140px_1fr]">
                <dt className="text-muted">{t.email}</dt><dd className="break-all">{d.student.email}</dd>
                <dt className="text-muted">{t.phone}</dt><dd>{d.student.phone}</dd>
                <dt className="text-muted">{t.instrument}</dt><dd>{c.instruments[d.student.instrument] ?? d.student.instrument}</dd>
                <dt className="text-muted">{t.applicantNote}</dt><dd className="whitespace-pre-wrap">{d.student.applicantNote ?? "—"}</dd>
              </dl>
            </Card>

            {d.student.status === "pending" && (
              <Card title={t.approveTitle}>
                <p className="mb-3 text-[12px] text-muted">{t.approveHelp}</p>
                <ContractForm
                  idPrefix="approve"
                  submitLabel={t.approve}
                  onSubmit={async (v) => {
                    const s = await repo!.lessons.approveStudent(d.student.id, v);
                    setMsg(`${t.approve}: ${s.studentNo}`);
                    data.reload();
                  }}
                />
                <button
                  type="button"
                  className={`${buttonDanger} mt-4`}
                  onClick={async () => {
                    if (!window.confirm(t.rejectConfirm)) return;
                    await repo!.lessons.setStudentStatus(d.student.id, "rejected");
                    data.reload();
                  }}
                >
                  {t.reject}
                </button>
              </Card>
            )}

            {d.student.status !== "pending" && (
              <Card title={t.contractTitle} actions={
                d.student.status === "active" ? (
                  <button type="button" className={buttonSecondary} onClick={async () => { await repo!.lessons.setStudentStatus(d.student.id, "archived"); data.reload(); }}>{t.archive}</button>
                ) : d.student.status === "archived" ? (
                  <button type="button" className={buttonSecondary} onClick={async () => { await repo!.lessons.setStudentStatus(d.student.id, "active"); data.reload(); }}>{t.reactivate}</button>
                ) : null
              }>
                <p className="text-[14px]">{current ? contractLine(current) : t.none}</p>
                {d.student.status === "active" && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[13px] font-bold">{t.contractChange}</summary>
                    <div className="mt-3">
                      <ContractForm idPrefix="change" initial={current} submitLabel={t.save} onSubmit={async (v) => { await repo!.lessons.saveContract(d.student.id, v); setMsg(t.save); data.reload(); }} />
                    </div>
                  </details>
                )}
              </Card>
            )}

            {d.contracts.length > 0 && (
              <Card title={t.contractHistory}>
                <ul className="grid gap-1 text-[13px]">
                  {d.contracts.map((k) => (
                    <li key={k.id}><span className="font-semibold">{t.version(k.version)}</span>{!k.supersededAt && <span className="ml-1"><Badge tone="good">{t.current}</Badge></span>} {k.createdAt.slice(0, 10)}: {contractLine(k)}</li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title={t.requests}>
              {d.requests.length === 0 ? <p className="text-[13px] text-muted">{t.none}</p> : (
                <ul className="grid gap-1 text-[13px]">
                  {d.requests.map((r) => (
                    <li key={r.id}>
                      <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(r.id)}`} className="text-navy underline">{r.requestNo}</Link> {c.requestStatus[r.status]} — {r.candidates.map((x) => x.day.slice(5)).join(", ")}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title={t.bookings}>
              {d.bookings.length === 0 ? <p className="text-[13px] text-muted">{t.none}</p> : (
                <ul className="grid gap-1 text-[13px] tabular-nums">
                  {d.bookings.map((b) => <li key={b.id}>{new Date(b.startsAt).toLocaleString(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short" })} — {b.status} — {yen(b.bookedAmount)}</li>)}
                </ul>
              )}
            </Card>
            <Card title={t.activities}>
              {d.activities.length === 0 ? <p className="text-[13px] text-muted">{t.none}</p> : (
                <ul className="grid gap-1 text-[12px]">
                  {d.activities.map((a) => <li key={a.id}><span className="tabular-nums text-muted">{a.createdAt.slice(0, 16).replace("T", " ")}</span> {a.note ?? a.kind}</li>)}
                </ul>
              )}
            </Card>
          </>
        )}
      </LoadState>
    </div>
  );
}
