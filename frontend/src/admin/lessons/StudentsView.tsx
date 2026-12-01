"use client";

// 生徒管理: 在籍 → 休止 → 承認待ち（未承認があればバッジ）→ 却下 の一覧と、メールの署名の設定
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { useScrollRestore, Badge, buttonPrimary, Card, Field, inputClass, LoadState, PageTitle, Segmented, Table, adminRoutes } from "../ui";
import { lessonAdminCopy } from "./copy";

type Tab = "active" | "archived" | "pending" | "rejected";

export default function StudentsView() {
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.students;
  const data = useAdminData((r) => r.lessons.listStudents());
  useScrollRestore(data.status === "ready");
  const [tab, setTab] = useState<Tab>("active");
  const list = (data.data ?? []).filter((s) => s.status === tab);
  const count = (st: Tab) => (data.data ?? []).filter((s) => s.status === st).length;

  return (
    <div className="grid gap-4">
      <PageTitle title={t.title} lead={t.lead} />
      <Segmented
        label={t.title}
        value={tab}
        onChange={setTab}
        options={[
          { value: "active", label: `${c.studentStatus.active} ${count("active")}` },
          { value: "archived", label: `${c.studentStatus.archived} ${count("archived")}` },
          { value: "pending", label: c.studentStatus.pending, badge: count("pending") },
          { value: "rejected", label: c.studentStatus.rejected },
        ]}
      />
      <LoadState status={data.status} empty={list.length === 0} onRetry={data.reload}>
        <Table head={<tr>{[t.cols.no, t.cols.name, t.cols.instrument, t.cols.status, t.cols.created].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>}>
          {list.map((s) => (
            <tr key={s.id} className="border-t border-line">
              <td className="px-3 py-2 tabular-nums">{s.studentNo ?? "—"}</td>
              <td className="px-3 py-2">
                <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(s.id)}`} className="font-semibold text-navy underline">{s.fullName}</Link>
              </td>
              <td className="px-3 py-2">{c.instruments[s.instrument] ?? s.instrument}</td>
              <td className="px-3 py-2"><Badge tone={s.status === "pending" ? "warn" : s.status === "active" ? "good" : "neutral"}>{c.studentStatus[s.status]}</Badge></td>
              <td className="px-3 py-2 tabular-nums">{s.createdAt.slice(0, 10)}</td>
            </tr>
          ))}
        </Table>
        {list.length === 0 && <p className="text-[13px] text-muted">{t.empty}</p>}
      </LoadState>
      {repo && <SignatureCard />}
    </div>
  );
}

function SignatureCard() {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).students;
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    repo?.lessons.getSignature().then((v) => setText(v ?? ""), () => {});
  }, [repo]);
  return (
    <Card title={t.signatureTitle}>
      <div className="grid gap-2">
        <p className="text-[12px] text-muted">{t.signatureHelp}</p>
        <Field label={t.signatureTitle} htmlFor="mail-signature">
          <textarea id="mail-signature" rows={5} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        </Field>
        <button
          type="button"
          className={`${buttonPrimary} justify-self-start`}
          onClick={async () => {
            await repo?.lessons.setSignature(text);
            setMsg(t.saved);
          }}
        >
          {t.signatureSave}
        </button>
        {msg && <p role="status" className="text-[13px]">{msg}</p>}
      </div>
    </Card>
  );
}
