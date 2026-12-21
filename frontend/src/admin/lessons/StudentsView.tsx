"use client";

// 生徒管理: 在籍 → 休止 → 承認待ち（未承認があればバッジ）→ 却下 の一覧と、メールの署名の設定
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { useScrollRestore, BackButton, Badge, buttonPrimary, buttonSecondary, Card, Field, inputClass, LoadState, PageTitle, Segmented, Table, adminRoutes } from "../ui";
import { lessonAdminCopy } from "./copy";
import { welcomeDefault, type WelcomeMail } from "./welcomeMail";

type Tab = "active" | "archived" | "pending" | "rejected";

export default function StudentsView() {
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.students;
  const data = useAdminData((r) => r.lessons.listStudents());
  useScrollRestore(data.status === "ready");
  const [tab, setTab] = useState<Tab>("active");
  // 次のレッスン（今から 120 日分の確定予約）。在籍の一覧は次のレッスンが近い順に並べる
  const next = useAdminData((r) => r.lessons.listBookings(new Date().toISOString(), new Date(Date.now() + 120 * 86400e3).toISOString()));
  const nextOf = new Map<string, string>();
  for (const b of next.data ?? []) if (b.status === "booked" && !nextOf.has(b.studentId)) nextOf.set(b.studentId, b.startsAt);
  const when = (iso: string) =>
    `${new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short" }).format(new Date(iso))} ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso))}`;
  const list = (data.data ?? [])
    .filter((s) => s.status === tab)
    .sort((a, b) => (nextOf.get(a.id) ?? "9").localeCompare(nextOf.get(b.id) ?? "9"));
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
        {/* スマホ: カード（氏名・次のレッスン）。押すと生徒の画面（変更・キャンセル・領収書） */}
        <ul className="grid gap-2 md:hidden">
          {list.map((s) => (
            <li key={s.id}>
              <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(s.id)}`} className="block rounded-card border border-line bg-card px-4 py-3 active:bg-subtle">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[17px] font-semibold">{s.fullName}</span>
                  <span className="flex-none text-[12px] text-muted">{c.instruments[s.instrument] ?? s.instrument}</span>
                </span>
                <span className="mt-0.5 block text-[14px] tabular-nums">
                  {tab === "active" ? (nextOf.get(s.id) ? `${t.cols.next}: ${when(nextOf.get(s.id)!)}` : <span className="text-muted">{t.noNext}</span>) : <Badge tone={s.status === "pending" ? "warn" : "neutral"}>{c.studentStatus[s.status]}</Badge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
          <Table head={<tr>{[t.cols.no, t.cols.name, t.cols.instrument, t.cols.next, t.cols.status].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>}>
            {list.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="px-3 py-2 tabular-nums">{s.studentNo ?? "—"}</td>
                <td className="px-3 py-2">
                  <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(s.id)}`} className="font-semibold text-navy underline">{s.fullName}</Link>
                </td>
                <td className="px-3 py-2">{c.instruments[s.instrument] ?? s.instrument}</td>
                <td className="px-3 py-2 tabular-nums">{nextOf.get(s.id) ? when(nextOf.get(s.id)!) : "—"}</td>
                <td className="px-3 py-2"><Badge tone={s.status === "pending" ? "warn" : s.status === "active" ? "good" : "neutral"}>{c.studentStatus[s.status]}</Badge></td>
              </tr>
            ))}
          </Table>
        </div>
        {list.length === 0 && <p className="text-[13px] text-muted">{t.empty}</p>}
      </LoadState>
      {/* 署名・自宅の場所・登録のお礼・領収書の発行者はめったに変えないので、別の画面に置く（2026-12-21 運営者の指示） */}
      <p className="text-[13px]">
        <Link href={adminRoutes.studentSettings} className="text-navy underline">{t.settingsLink}</Link>
      </p>
    </div>
  );
}

/** 生徒管理の設定（メールの署名・自宅のレッスン場所・登録のお礼・領収書の発行者） */
export function StudentSettingsView() {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).students;
  return (
    <div className="grid gap-4">
      <BackButton fallback={adminRoutes.students} label={t.settingsBack} />
      <PageTitle title={t.settingsTitle} lead={t.settingsLead} />
      {repo && <HomePlaceCard />}
      {repo && <SignatureCard />}
      {repo && <WelcomeCard />}
      {repo && <IssuerCard />}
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

// 自宅のレッスン場所（2026-12-19）。確定のメールの【レッスン場所】に入る。住所はサーバーの設定に保存し、プログラムには置かない
function HomePlaceCard() {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).place;
  const saved = lessonAdminCopy(locale).students;
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    repo?.lessons.getLessonHome().then((v) => setText(v ?? ""), () => {});
  }, [repo]);
  return (
    <Card title={t.homeTitle} id="lesson-home">
      <div className="grid gap-2">
        <p className="text-[12px] text-muted">{t.homeHelp}</p>
        <Field label={t.homeTitle} htmlFor="lesson-home-text">
          <textarea id="lesson-home-text" rows={4} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        </Field>
        <button
          type="button"
          className={`${buttonPrimary} justify-self-start`}
          onClick={async () => {
            setMsg("");
            try {
              setText(await repo!.lessons.setLessonHome(text));
              setMsg(saved.saved);
            } catch {
              setMsg(saved.inviteSaveFailed);
            }
          }}
        >
          {t.homeSave}
        </button>
        {msg && <p role="status" className="text-[13px]">{msg}</p>}
      </div>
    </Card>
  );
}

// 生徒登録への返事の文例「登録のお礼」（2026-12-19）。保存した文面はサーバーの設定に置く。未保存なら標準の文面を見せる（住所・署名は差し込み）
function WelcomeCard() {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).students;
  const [v, setV] = useState<WelcomeMail>({ subject: "", body: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    repo?.lessons.getWelcome().then((x) => setV(x && x.body.trim() ? x : welcomeDefault), () => setV(welcomeDefault));
  }, [repo]);
  return (
    <Card title={t.inviteTitle}>
      <div className="grid gap-2">
        <p className="text-[12px] text-muted">{t.inviteHelp}</p>
        <Field label={t.inviteSubject} htmlFor="welcome-subject">
          <input id="welcome-subject" maxLength={200} value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} className={inputClass} />
        </Field>
        <Field label={t.inviteBody} htmlFor="welcome-body">
          <textarea id="welcome-body" rows={14} maxLength={4000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} className={inputClass} />
        </Field>
        <button
          type="button"
          className={`${buttonPrimary} justify-self-start`}
          onClick={async () => {
            setMsg("");
            try {
              const saved = await repo?.lessons.setWelcome(v);
              if (saved) setV(saved);
              setMsg(t.saved);
            } catch {
              setMsg(t.inviteSaveFailed);
            }
          }}
        >
          {t.inviteSave}
        </button>
        {/* 前に保存した文例が標準の文面を隠すので、いつでも標準の文面に戻せるようにする（2026-12-20） */}
        <button
          type="button"
          className={`${buttonSecondary} justify-self-start`}
          onClick={async () => {
            setMsg("");
            try {
              const saved = await repo?.lessons.setWelcome(welcomeDefault);
              setV(saved && saved.body.trim() ? saved : welcomeDefault);
              setMsg(t.inviteResetDone);
            } catch {
              setMsg(t.inviteSaveFailed);
            }
          }}
        >
          {t.inviteReset}
        </button>
        {msg && <p role="status" className="text-[13px]">{msg}</p>}
      </div>
    </Card>
  );
}

// 領収書の発行者（屋号・氏名・住所）。サーバーの設定に保存し、プログラムには置かない
function IssuerCard() {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).receipt;
  const [v, setV] = useState({ name: "STRAURA", owner: "", address: "", contact: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    repo?.lessons.getReceiptIssuer().then((x) => x && setV({ name: x.name, owner: x.owner, address: x.address, contact: x.contact ?? "" }), () => {});
  }, [repo]);
  const ok = v.name.trim() && v.owner.trim() && v.address.trim();
  return (
    <Card title={t.issuerTitle}>
      <div className="grid gap-3">
        <p className="text-[12px] text-muted">{t.issuerHelp}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.issuerName} htmlFor="issuer-name">
            <input id="issuer-name" value={v.name} maxLength={100} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t.issuerOwner} htmlFor="issuer-owner">
            <input id="issuer-owner" value={v.owner} maxLength={100} autoComplete="name" onChange={(e) => setV({ ...v, owner: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t.issuerAddress} htmlFor="issuer-address">
            <textarea id="issuer-address" rows={2} value={v.address} maxLength={300} autoComplete="street-address" onChange={(e) => setV({ ...v, address: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t.issuerContact} htmlFor="issuer-contact">
            <input id="issuer-contact" value={v.contact} maxLength={200} onChange={(e) => setV({ ...v, contact: e.target.value })} className={inputClass} />
          </Field>
        </div>
        <button
          type="button"
          disabled={!ok}
          className={`${buttonPrimary} justify-self-start disabled:opacity-50`}
          onClick={async () => {
            try {
              await repo?.lessons.setReceiptIssuer({ name: v.name.trim(), owner: v.owner.trim(), address: v.address.trim(), contact: v.contact.trim() });
              setMsg(t.issuerSaved);
            } catch {
              setMsg(t.issuerIncomplete);
            }
          }}
        >
          {t.issuerSave}
        </button>
        {msg && <p role="status" className="text-[13px]">{msg}</p>}
      </div>
    </Card>
  );
}
