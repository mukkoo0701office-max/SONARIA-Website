"use client";

// レッスン予約の一覧（対応が必要なもの＝回答待ち・未照合を上に）
import Link from "next/link";
import { useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { useScrollRestore, adminRoutes, Badge, LoadState, PageTitle, Segmented, Table } from "../ui";
import { lessonAdminCopy } from "./copy";

export default function LessonRequestsView() {
  const { locale } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.requests;
  const data = useAdminData((r) => r.lessons.listRequests());
  useScrollRestore(data.status === "ready");
  const [filter, setFilter] = useState<"open" | "all">("open");
  const rows = (data.data ?? []).filter((r) => filter === "all" || r.status === "pending" || r.status === "unmatched");

  return (
    <div className="grid gap-4">
      <PageTitle title={t.title} lead={t.lead} />
      <Segmented label={t.title} value={filter} onChange={setFilter} options={[{ value: "open", label: t.filter.open }, { value: "all", label: t.filter.all }]} />
      <LoadState status={data.status} empty={rows.length === 0} onRetry={data.reload}>
        <Table head={<tr>{[t.cols.no, t.cols.name, t.cols.days, t.cols.status, t.cols.created].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>}>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-line">
              <td className="px-3 py-2"><Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(r.id)}`} className="font-semibold text-navy underline">{r.requestNo}</Link></td>
              <td className="px-3 py-2">{r.studentName ?? r.enteredName}</td>
              <td className="px-3 py-2 tabular-nums">{r.candidates.map((x) => x.day.slice(5).replace("-", "/")).join(", ")}</td>
              <td className="px-3 py-2"><Badge tone={r.status === "pending" ? "warn" : r.status === "unmatched" ? "danger" : r.status === "confirmed" ? "good" : "neutral"}>{c.requestStatus[r.status]}</Badge></td>
              <td className="px-3 py-2 tabular-nums">{r.createdAt.slice(0, 16).replace("T", " ")}</td>
            </tr>
          ))}
        </Table>
        {rows.length === 0 && <p className="text-[13px] text-muted">{t.empty}</p>}
        <p className="text-[12px] text-muted">{c.requestStatus.unmatched}: {t.unmatchedNote}</p>
      </LoadState>
    </div>
  );
}
