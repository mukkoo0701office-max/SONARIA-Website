"use client";

// カレンダーの【希望】から、その場で予約を確定するシート（2026-12-01）。
// 希望日を選ぶ → 開始時刻をホイールで選ぶ → 確定の内容（生徒へのメール）を確認・修正 → 確定。
// 送信元が未設定の間は、確定のあとメールアプリで送る（ManualMail）。メールの送信は必ず管理人が確認してから
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { startOptions, toMinutes } from "@/lib/lessons/rules";
import { useAdmin, useAdminData } from "../AdminContext";
import TimeWheel from "../TimeWheel";
import { adminRoutes, buttonPrimary, buttonSecondary, inputClass, Modal } from "../ui";
import { lessonAdminCopy } from "./copy";
import ManualMail from "./ManualMail";
import PlacePicker, { placeReady } from "./PlacePicker";
import type { Booking, LessonPlaceChoice, MailPreview } from "./types";

const plus = (hm: string, m: number) => {
  const x = toMinutes(hm) + m;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
const md = (d: string, ja: boolean) => {
  const date = new Date(`${d}T00:00:00+09:00`);
  const wd = new Intl.DateTimeFormat(ja ? "ja-JP" : "en-US", { weekday: "short", timeZone: "Asia/Tokyo" }).format(date);
  return ja ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}（${wd}）` : `${wd} ${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
};

export default function ConfirmSheet({ requestId, initialDay, onClose, onDone }: { requestId: string; initialDay?: string; onClose: () => void; onDone: () => void }) {
  const { locale, repo } = useAdmin();
  const ja = locale !== "en";
  const c = lessonAdminCopy(locale);
  const t = c.request;
  const data = useAdminData((r) => r.lessons.getRequest(requestId), [requestId]);
  const d = data.data;
  const [day, setDay] = useState<string | null>(initialDay ?? null);
  const [start, setStart] = useState("");
  const [others, setOthers] = useState<(Booking & { studentName: string })[]>([]);
  const [preview, setPreview] = useState<MailPreview | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ text: string; manual?: { id: string; toEmail: string; subject: string; body: string } } | null>(null);
  const [opKey] = useState(() => crypto.randomUUID());
  // レッスン場所（基本は自宅。2026-12-19）
  const [place, setPlace] = useState<LessonPlaceChoice>({ kind: "home" });
  const [home, setHome] = useState<string | null>(null);
  const minutes = d?.contract?.minutes ?? null;
  // 場所の初期値は、生徒の情報に入れた場所（無ければ自宅）
  useEffect(() => {
    const st = d?.student;
    if (!st) return;
    setPlace(st.placeKind === "other" && st.placeText ? { kind: "other", text: st.placeText } : { kind: "home" });
  }, [d?.student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!repo || !d || d.request.candidates.length === 0) return;
    const days = d.request.candidates.map((x) => x.day).sort();
    repo.lessons.listBookings(`${days[0]}T00:00:00+09:00`, `${days[days.length - 1]}T23:59:59+09:00`).then(setOthers, () => setOthers([]));
  }, [repo, d]);

  const cand = d?.request.candidates.find((x) => x.day === day) ?? null;
  const starts = useMemo(() => (cand && minutes ? startOptions(cand.from, cand.to, minutes) : []), [cand, minutes]);
  // 時間が重なる確定済みの予約（二重予約を防ぐ）
  const overlaps = useMemo(() => {
    if (!day || !start || !minutes) return [];
    const s = new Date(`${day}T${start}:00+09:00`).getTime();
    const e = s + minutes * 60000;
    // 変更の依頼の元の予約は、確定のときに取り消すので重なりに数えない（2026-12-21）
    const replaced = d?.request.replaces?.bookingId ?? null;
    return others.filter((b) => b.requestId !== requestId && b.id !== replaced && new Date(b.startsAt).getTime() < e && new Date(b.endsAt).getTime() > s);
  }, [day, start, minutes, others, requestId, d]);

  async function openPreview() {
    if (!repo || !d || !day || !start) return;
    setError("");
    try {
      const mail = await repo.lessons.preview(d.request.id, "confirm", { day, start, place });
      setPreview(mail);
      setSubject(mail.subject);
      setBody(mail.body);
    } catch {
      setError(t.errors.generic);
    }
  }

  async function send() {
    if (!repo || !d || !preview || !day || !start) return;
    setBusy(true);
    setError("");
    try {
      const r = await repo.lessons.respond("confirm", d.request.id, opKey, { day, start, place, subject, body });
      // メールアプリで送る文面は、サーバーが記録したもの（確認の仮の文を変更・キャンセルのリンクに置き換えたもの。2026-12-21）
      if (r.mail?.status === "manual") setDone({ text: `${t.done.confirm}`, manual: { id: r.mail.id, toEmail: preview.to, subject: r.sent?.subject ?? subject, body: r.sent?.body ?? body } });
      else setDone({ text: `${t.done.confirm}${r.mail ? ` ／ ${r.mail.status === "sent" ? t.mailSent : t.mailFailed(r.mail.error ?? "")}` : ""}` });
      onDone();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      const k = Object.keys(t.errors).find((x) => m.includes(x));
      setError(t.errors[k ?? "generic"]);
    } finally {
      setBusy(false);
    }
  }

  const requestHref = `/admin/lessons/detail/?id=${encodeURIComponent(requestId)}${day ? `&day=${day}` : ""}`;

  return (
    <Modal open title={t.sheetTitle} onClose={onClose}>
      <div className="grid gap-3">
        {!d ? (
          <p className="text-[14px] text-muted">{data.status === "error" ? t.errors.generic : t.sending}</p>
        ) : done ? (
          <>
            <p role="status" className="rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[14px]">
              {done.text}
            </p>
            {done.manual && (
              <ManualMail
                mail={done.manual}
                labels={{ open: t.openMailApp, mark: t.markSent, note: t.mailManual }}
                onMarked={async () => {
                  await repo!.lessons.markMailSent(done.manual!.id);
                  setDone({ text: `${t.done.confirm} ／ ${t.markedSent}` });
                }}
              />
            )}
            <button type="button" className={buttonSecondary} onClick={onClose}>
              {t.close}
            </button>
          </>
        ) : d.request.status !== "pending" ? (
          <>
            <p className="text-[14px]">{t.sheetNotPending}</p>
            <Link href={requestHref} className={buttonSecondary}>
              {t.sheetOpen}
            </Link>
          </>
        ) : !minutes ? (
          <>
            <p className="text-[14px]">{t.noContract}</p>
            <Link href={requestHref} className={buttonSecondary}>
              {t.sheetOpen}
            </Link>
          </>
        ) : preview ? (
          <>
            {!preview.mailReady && <p className="text-[12px] text-muted">{t.mailNotReady}</p>}
            <p className="text-[13px]">
              {t.to}: <span className="break-all">{preview.to}</span>
            </p>
            <label className="grid gap-1 text-[12px] text-muted">
              {t.subject}
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputClass} text-[16px] text-ink`} />
            </label>
            <label className="grid gap-1 text-[12px] text-muted">
              {t.body}
              <textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} className={`${inputClass} text-[15px] text-ink`} />
            </label>
            {error && <p role="alert" className="text-[13px] text-[#8a1c1c]">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonSecondary} onClick={() => setPreview(null)}>
                {t.back}
              </button>
              <button type="button" disabled={busy || !subject.trim() || !body.trim()} className={`${buttonPrimary} flex-1 justify-center`} onClick={send}>
                {busy ? t.sending : t.sheetSend}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-[15px] font-semibold">{d.student?.fullName ?? d.request.enteredName}</p>
            <ul aria-label={t.pickDay} className="grid gap-2">
              {d.request.candidates.map((x) => (
                <li key={x.day}>
                  <button
                    type="button"
                    aria-pressed={x.day === day}
                    onClick={() => setDay(x.day)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-control border px-3 text-[15px] ${x.day === day ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card"}`}
                  >
                    <span>{md(x.day, ja)}</span>
                    <span className="tabular-nums">
                      {x.from}〜{x.to}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {cand &&
              (starts.length ? (
                <div className="grid justify-items-center gap-2 border-t border-line pt-3">
                  <p id="sheet-start-label" className="text-[12px] font-semibold text-muted">
                    {t.start}
                  </p>
                  <TimeWheel id="sheet-start" labelledBy="sheet-start-label" options={starts} value={start} onChange={setStart} />
                  {start && <p className="text-[15px] font-semibold tabular-nums">{t.end(plus(start, minutes))}</p>}
                  {overlaps.length > 0 && (
                    <p role="alert" className="text-[13px] font-semibold text-[#8a1c1c]">
                      {t.overlap(overlaps.map((o) => `${o.studentName} ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(o.startsAt))}`).join("、"))}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[13px]">{t.noStart}</p>
              ))}
            {/* 「新規／既存」が未選択の生徒は初回の 1,000 円が付かないので、確定の前に知らせる（2026-12-21） */}
            {d.student && !d.student.studentType && (
              <p role="alert" className="text-[13px] font-bold">
                {t.typeUnset}{" "}
                <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(d.student.id)}`} className="text-navy underline">{t.typeUnsetLink}</Link>
              </p>
            )}
            {cand && starts.length > 0 && (
              <div className="border-t border-line pt-3">
                <PlacePicker idPrefix="sheet" value={place} onChange={setPlace} onHome={setHome} />
              </div>
            )}
            {error && <p role="alert" className="text-[13px] text-[#8a1c1c]">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Link href={requestHref} className={buttonSecondary}>
                {t.sheetOpen}
              </Link>
              <button type="button" disabled={!day || !start || overlaps.length > 0 || !placeReady(place, home)} className={`${buttonPrimary} flex-1 justify-center`} onClick={openPreview}>
                {t.sheetNext}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
