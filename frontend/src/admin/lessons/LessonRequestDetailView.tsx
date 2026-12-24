"use client";

// 予約申請への回答: 希望日を強調したカレンダー → 日付を押して希望時間帯を確認 → 開始時刻を選ぶ → 確定／再調整／その他の連絡。
// どの回答も、送る前にメールの文面を確認・修正できる。同じ操作の送り直しで予約・メールが重複しないよう操作 ID を付ける
// 2026-12-01 運営者の指示: 見出しは管理番号ではなく生徒名。確定後は確定の内容（日時・レッスン・操作）だけを出し、選ばなかった希望日は出さない。
// メール・カレンダー連携の記録は「詳細」に畳む。削除は「削除 → 本当に削除しますか？ → 削除する」
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { startOptions, toMinutes } from "@/lib/lessons/rules";
import TimeWheel from "../TimeWheel";
import { useAdmin, useAdminData } from "../AdminContext";
import ManualMail from "./ManualMail";
import DeleteDialog from "../DeleteDialog";
import LessonActionSheet from "./LessonActionSheet";
import OfferStatus from "./OfferStatus";
import ContractForm from "./ContractForm";
import { BackButton, adminRoutes, Badge, buttonPrimary, buttonSecondary, Card, Field, inputClass, LoadState, Modal, PageTitle } from "../ui";
import { lessonAdminCopy } from "./copy";
import PlacePicker, { placeReady } from "./PlacePicker";
import type { Booking, LessonPlaceChoice, MailPreview } from "./types";

type Action = "confirm" | "reschedule" | "message" | "cancel";
const yen = (n: number | null | undefined) => (n == null ? "—" : `¥${n.toLocaleString("ja-JP")}`);
const tokyoHm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const tokyoDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
// 例「12月24日(水) 15:00」（日本時間）
const whenLabel = (iso: string, locale: "ja" | "en") =>
  `${new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(iso))} ${tokyoHm(iso)}`;
const plusMin = (hm: string, m: number) => {
  const x = toMinutes(hm) + m;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

export default function LessonRequestDetailView() {
  const params = useSearchParams();
  const id = params?.get("id") ?? "";
  // カレンダーの【希望】から開いたときは、その日を選んだ状態にする（&day=YYYY-MM-DD）
  const dayParam = /^\d{4}-\d{2}-\d{2}$/.test(params?.get("day") ?? "") ? (params?.get("day") as string) : null;
  const { locale, repo } = useAdmin();
  const router = useRouter();
  const [manage, setManage] = useState<{ requestId: string; mode: "move" | "cancel" | "offer" } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const c = lessonAdminCopy(locale);
  const t = c.request;
  const data = useAdminData((r) => r.lessons.getRequest(id), [id]);
  const students = useAdminData((r) => r.lessons.listStudents());
  const d = data.data;
  const [day, setDay] = useState<string | null>(dayParam);
  const [start, setStart] = useState("");
  const [message, setMessage] = useState("");
  const [others, setOthers] = useState<(Booking & { studentName: string })[]>([]);
  const [preview, setPreview] = useState<{ action: Action; mail: MailPreview } | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [opKey, setOpKey] = useState(() => crypto.randomUUID());
  const [linkTo, setLinkTo] = useState("");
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

  // 開いたとき・データが変わったときに、Apple カレンダーへの同期と通知の送り直しを促す（未設定なら何もしない）
  useEffect(() => {
    void repo?.dispatchNotifications().catch(() => undefined);
  }, [repo, data.data]);

  // 希望日の範囲の確定予約（時間の重なりの確認用）
  useEffect(() => {
    if (!repo || !d || d.request.candidates.length === 0) return;
    const days = d.request.candidates.map((x) => x.day).sort();
    repo.lessons.listBookings(`${days[0]}T00:00:00+09:00`, `${days[days.length - 1]}T23:59:59+09:00`).then(setOthers, () => setOthers([]));
  }, [repo, d]);

  const cand = d?.request.candidates.find((x) => x.day === day) ?? null;
  const starts = cand && minutes ? startOptions(cand.from, cand.to, minutes) : [];
  // 変更の依頼の元の予約は、確定のときに取り消すので重なりに数えない（サーバーの確認も同じ）
  const replacedId = d?.request.replaces?.bookingId ?? null;
  const overlaps = useMemo(() => {
    if (!day || !start || !minutes) return [];
    const s = new Date(`${day}T${start}:00+09:00`).getTime();
    const e = s + minutes * 60000;
    return others.filter((b) => b.requestId !== id && b.id !== replacedId && new Date(b.startsAt).getTime() < e && new Date(b.endsAt).getTime() > s);
  }, [day, start, minutes, others, id, replacedId]);

  async function openPreview(action: Action) {
    if (!repo || !d) return;
    setFlash(null);
    try {
      const mail = await repo.lessons.preview(d.request.id, action, { day: day ?? undefined, start: start || undefined, message, place: action === "confirm" ? place : undefined });
      setSubject(mail.subject);
      setBody(mail.body);
      setPreview({ action, mail });
    } catch {
      setFlash({ ok: false, text: t.errors.generic });
    }
  }

  // 送り直し。終わった提案のメールなど、サーバーが断ったときも知らせて読み直す
  async function resend(mailId: string) {
    try {
      const r = await repo!.lessons.resendMail(mailId);
      setFlash({ ok: r.mail?.status === "sent", text: r.mail?.status === "sent" ? t.mailSent : t.mailFailed(r.mail?.error ?? "") });
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setFlash({ ok: false, text: t.errors[Object.keys(t.errors).find((x) => m.includes(x)) ?? "generic"] });
    }
    data.reload();
  }

  async function send() {
    if (!repo || !d || !preview) return;
    setBusy(true);
    try {
      const r = await repo.lessons.respond(preview.action, d.request.id, opKey, { day: day ?? undefined, start: start || undefined, message, subject, body, place: preview.action === "confirm" ? place : undefined });
      const mailText = !r.mail ? "" : r.mail.status === "sent" ? t.mailSent : r.mail.status === "manual" ? t.mailManual : t.mailFailed(r.mail.error ?? "");
      // 変更の依頼を確定したときは「日時を変更しました」
      const doneText = preview.action === "confirm" && d.request.replaces ? t.done.move ?? t.done.confirm : t.done[preview.action];
      setFlash({ ok: true, text: `${doneText}${mailText ? ` ／ ${mailText}` : ""}` });
      setPreview(null);
      setOpKey(crypto.randomUUID());
      data.reload();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      const k = Object.keys(t.errors).find((x) => m.includes(x));
      setFlash({ ok: false, text: t.errors[k ?? "generic"] });
    } finally {
      setBusy(false);
    }
  }

  // カレンダー（希望日のある月。希望日は紺、確定済みの予約がある日は印）
  const months = useMemo(() => {
    const set = new Set((d?.request.candidates ?? []).map((x) => x.day.slice(0, 7)));
    return [...set].sort();
  }, [d]);
  const bookedDays = new Set(others.map((b) => tokyoDay(b.startsAt)));

  return (
    <div className="grid gap-4">
      <BackButton fallback={`${adminRoutes.inquiries}?kind=lesson_request`} label={t.back} />
      <LoadState status={data.status} onRetry={data.reload}>
        {d && (
          <>
            <PageTitle title={d.student?.fullName ?? d.request.enteredName} lead={t.requestNo(d.request.requestNo)} actions={<Badge tone={d.request.status === "pending" ? "warn" : d.request.status === "confirmed" ? "good" : d.request.status === "unmatched" ? "danger" : "neutral"}>{c.requestStatus[d.request.status]}</Badge>} />
            {flash && <p role={flash.ok ? "status" : "alert"} className={`rounded-control border px-3 py-2 text-[13px] ${flash.ok ? "border-[#9fd9a9] bg-[#eefaf0]" : "border-[#e0a0a0] bg-[#fdeeee]"}`}>{flash.text}</p>}

            {/* メールアプリで送る分（送信元の設定ができるまで）。いちばん上に出して、送ったら記録する */}
            {d.mails
              .filter((m) => m.status === "manual")
              .map((m) => (
                <ManualMail
                  key={m.id}
                  mail={m}
                  labels={{ open: t.openMailApp, mark: t.markSent, note: t.mailManual }}
                  onMarked={async () => {
                    await repo!.lessons.markMailSent(m.id);
                    setFlash({ ok: true, text: t.markedSent });
                    data.reload();
                  }}
                />
              ))}

            {d.request.status === "unmatched" && (
              <Card title={t.unmatchedTitle}>
                <p className="text-[13px]">{t.unmatchedHelp}</p>
                <p className="mt-2 text-[14px] font-semibold">{t.entered(d.request.enteredName, d.request.enteredDigits)}</p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <Field label={t.pickStudent} htmlFor="link-student">
                    <select id="link-student" value={linkTo} onChange={(e) => setLinkTo(e.target.value)} className={inputClass}>
                      <option value="">—</option>
                      {(students.data ?? []).filter((s) => s.status === "active").map((s) => <option key={s.id} value={s.id}>{s.studentNo} {s.fullName}（{s.phone}）</option>)}
                    </select>
                  </Field>
                  <button type="button" disabled={!linkTo} className={buttonSecondary} onClick={async () => { await repo!.lessons.linkRequest(d.request.id, linkTo); data.reload(); }}>{t.link}</button>
                </div>
              </Card>
            )}

            {/* 生徒が確定メールのリンクから出した日程の変更の依頼（2026-12-21）。元の予約の日時を出す */}
            {d.request.replaces && (
              <Card title={t.changeTitle}>
                <p className="text-[15px] font-bold tabular-nums">{t.changeFrom(whenLabel(d.request.replaces.startsAt, locale))}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{d.request.replaces.status === "booked" ? t.changeHelp : t.changeOldGone}</p>
                <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(d.request.replaces.requestId)}`} className="mt-2 inline-flex min-h-[44px] items-center text-[14px] text-navy underline">
                  {t.changeOpenOld}
                </Link>
                {/* 希望日が合わないときは、こちらから候補を出す（送ると、この依頼は閉じる。2026-12-24） */}
                {d.request.status === "pending" && d.request.replaces.status === "booked" && new Date(d.request.replaces.startsAt).getTime() > Date.now() && (
                  <div className="mt-2 grid gap-1.5 border-t border-line pt-3">
                    <p className="text-[13px] leading-relaxed text-muted">{t.changeOfferHelp}</p>
                    <button type="button" onClick={() => setManage({ requestId: d.request.replaces!.requestId, mode: "offer" })} className={`${buttonSecondary} min-h-[44px] justify-self-start`}>{t.changeOffer}</button>
                  </div>
                )}
              </Card>
            )}

            {d.student && (
              <Card title={t.student}>
                <dl className="grid gap-1 text-[14px] sm:grid-cols-[140px_1fr]">
                  <dt className="text-muted">{c.students.cols.name}</dt>
                  <dd><Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(d.student.id)}`} className="text-navy underline">{d.student.fullName}</Link>{d.student.studentNo ? `（${d.student.studentNo}）` : `（${c.studentStatus[d.student.status]}）`}</dd>
                  <dt className="text-muted">{c.student.email}</dt><dd className="break-all">{d.student.email}</dd>
                  <dt className="text-muted">{t.plan}</dt>
                  <dd>{d.contract ? `${c.contract.plans[d.contract.plan]} ／ ${t.minutes(d.contract.minutes)}` : <span className="font-bold">{d.student.status === "pending" ? t.noContractPending : t.noContract}</span>}</dd>
                  <dt className="text-muted">{t.price}</dt>
                  <dd>{d.contract ? (d.contract.plan === "monthly" ? `${c.contract.monthlyFee}: ${yen(d.contract.monthlyFee)}` : `${c.contract.unitPrice}: ${yen(d.contract.unitPrice)}${d.contract.discount ? ` −${yen(d.contract.discount)}` : ""}`) : "—"}</dd>
                </dl>
                {d.history.length > 0 && (
                  <details className="mt-2 text-[13px]">
                    <summary className="cursor-pointer">{t.history}（{d.history.length}）</summary>
                    <ul className="mt-1 grid gap-0.5 tabular-nums">{d.history.map((b) => <li key={b.id}>{tokyoDay(b.startsAt)} {tokyoHm(b.startsAt)}〜{tokyoHm(b.endsAt)} — {b.status}</li>)}</ul>
                  </details>
                )}
              </Card>
            )}

            {/* 生徒登録と一緒に届いた希望日（生徒は承認待ち）: ここで承認してから、下で確定する（2026-12-19 運営者の指示「承認とレッスン予約兼用の画面」） */}
            {d.student && d.student.status === "pending" && d.request.status === "pending" && (
              <Card title={c.place.approveHere}>
                <p className="mb-3 text-[12px] text-muted">{c.place.approveHereHelp}</p>
                <ContractForm
                  idPrefix="req-approve"
                  submitLabel={c.student.approve}
                  onSubmit={async (v) => {
                    const s = await repo!.lessons.approveStudent(d.student!.id, v);
                    setFlash({ ok: true, text: `${c.student.approve}: ${s.studentNo}` });
                    data.reload();
                  }}
                />
              </Card>
            )}

            {/* 確定後: 確定の内容だけ（日時・レッスン・操作）。選ばなかった希望日は出さない */}
            {d.booking && d.booking.status !== "cancelled" && (
              <Card title={t.confirmedTitle}>
                <dl className="grid gap-1 text-[15px] sm:grid-cols-[120px_1fr]">
                  <dt className="text-muted">{t.confirmedWhen}</dt>
                  <dd className="text-[17px] font-bold tabular-nums">
                    {new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(d.booking.startsAt))} {tokyoHm(d.booking.startsAt)}〜{tokyoHm(d.booking.endsAt)}
                    {d.booking.status === "held" && <span className="ml-2 align-middle"><Badge tone="good">{t.heldLabel}</Badge></span>}
                  </dd>
                  <dt className="text-muted">{t.lessonKind}</dt>
                  <dd>{t.lessonKindValue(c.instruments[d.student?.instrument ?? ""] ?? "", Math.round((new Date(d.booking.endsAt).getTime() - new Date(d.booking.startsAt).getTime()) / 60000))}{d.booking.firstLesson ? `（${c.place.first}）` : ""}</dd>
                  {d.booking.placeKind && (
                    <>
                      <dt className="text-muted">{c.place.bookingPlace}</dt>
                      <dd className="whitespace-pre-wrap">{d.booking.placeKind === "home" ? c.place.home : d.booking.placeText}</dd>
                    </>
                  )}
                </dl>
                {/* 日程変更の提案（2026-12-24）。返事待ちなら候補と、出し直し・取り下げ */}
                {d.booking.status === "booked" && d.offer?.status === "open" && (
                  <div className="mt-3">
                    <OfferStatus requestId={d.request.id} offer={d.offer} onAgain={new Date(d.booking.startsAt).getTime() > Date.now() ? () => setManage({ requestId: d.request.id, mode: "offer" }) : undefined} onWithdrawn={() => { setFlash({ ok: true, text: c.offer.withdrawn }); data.reload(); }} />
                  </div>
                )}
                {d.booking.status === "booked" && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {d.offer?.status !== "open" && new Date(d.booking.startsAt).getTime() > Date.now() && (
                      <button type="button" onClick={() => setManage({ requestId: d.request.id, mode: "offer" })} className={`${buttonPrimary} col-span-2 min-h-[44px] sm:col-span-1`}>{c.offer.short}</button>
                    )}
                    <button type="button" onClick={() => setManage({ requestId: d.request.id, mode: "move" })} className={buttonSecondary}>{t.moveLesson}</button>
                    <button type="button" onClick={() => setManage({ requestId: d.request.id, mode: "cancel" })} className={buttonSecondary}>{t.cancelLesson}</button>
                    <button type="button" onClick={async () => { await repo!.lessons.markHeld(d.request.id); setFlash({ ok: true, text: t.heldDone }); data.reload(); }} className={`${buttonSecondary} col-span-2 sm:col-span-1`}>{t.held}</button>
                  </div>
                )}
              </Card>
            )}
            {d.request.status === "cancelled" && <Card title={t.cancelledTitle}><p className="text-[14px] text-muted">{c.requestStatus.cancelled}</p></Card>}

            {(d.request.status === "pending" || d.request.status === "unmatched") && (
            <Card title={t.calendar}>
              <p className="mb-3 text-[12px] text-muted">{t.pickDay}</p>
              <div className="grid gap-4 md:grid-cols-2">
                {months.map((ym) => <MonthGrid key={ym} ym={ym} locale={locale} candidates={d.request.candidates.map((x) => x.day)} booked={bookedDays} selected={day} onPick={(x) => { setDay(x); setStart(""); }} />)}
              </div>
              {cand && (
                <div className="mt-4 grid gap-2 rounded-control border border-navy p-3">
                  <p className="font-semibold">{t.range(cand.day, cand.from, cand.to)}</p>
                  {minutes && starts.length > 0 ? (
                    <div className="flex flex-wrap items-end gap-3">
                      {/* 開始時刻はホイールで選ぶ（ツアーと同じ操作） */}
                      <div className="grid gap-1">
                        <p id="start-time-label" className="text-[12px] font-semibold text-muted">{t.start}</p>
                        <TimeWheel id="start-time" labelledBy="start-time-label" options={starts} value={start} onChange={setStart} />
                      </div>
                      {start && <p className="pb-2 text-[16px] font-semibold tabular-nums">{t.end(plusMin(start, minutes))}</p>}
                    </div>
                  ) : (
                    <p className="text-[13px] font-bold">{minutes ? t.noStart : d.student?.status === "pending" ? t.noContractPending : t.noContract}</p>
                  )}
                  {overlaps.map((b) => <p key={b.id} role="alert" className="text-[13px] font-bold">{t.overlap(`${b.studentName} ${tokyoHm(b.startsAt)}〜${tokyoHm(b.endsAt)}`)}</p>)}
                  {/* 「新規／既存」が未選択の生徒（作り直しの前に登録）は初回の 1,000 円が付かないので、確定の前に知らせる（2026-12-21） */}
                  {d.request.status === "pending" && d.student && !d.student.studentType && (
                    <p role="alert" className="text-[13px] font-bold">
                      {t.typeUnset}{" "}
                      <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(d.student.id)}`} className="text-navy underline">{t.typeUnsetLink}</Link>
                    </p>
                  )}
                  {minutes && starts.length > 0 && d.request.status === "pending" && (
                    <div className="mt-2 border-t border-line pt-3">
                      <PlacePicker idPrefix="detail" value={place} onChange={setPlace} onHome={setHome} />
                    </div>
                  )}
                </div>
              )}
              <ul className="mt-3 grid gap-1 text-[13px] tabular-nums">
                {d.request.candidates.map((x) => <li key={x.day}><button type="button" className={`underline ${x.day === day ? "font-bold text-navy" : "text-navy"}`} onClick={() => { setDay(x.day); setStart(""); }}>{x.day}</button> {x.from}〜{x.to}</li>)}
              </ul>
            </Card>
            )}

            {(d.request.status === "pending" || d.request.status === "confirmed" || d.request.status === "reschedule") && d.student && (
              <Card>
                <div className="flex flex-wrap gap-2">
                  {d.request.status === "pending" && (
                    <>
                      <button type="button" disabled={!day || !start || !d.contract || overlaps.length > 0 || !placeReady(place, home)} onClick={() => openPreview("confirm")} className={buttonPrimary}>{t.confirm}</button>
                      <button type="button" onClick={() => openPreview("reschedule")} className={buttonSecondary}>{t.reschedule}</button>
                    </>
                  )}
                </div>
                <div className="mt-4 grid gap-2">
                  <Field label={t.message} htmlFor="free-message">
                    <textarea id="free-message" rows={3} maxLength={5000} placeholder={t.messagePlaceholder} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} />
                  </Field>
                  <button type="button" disabled={!message.trim()} onClick={() => openPreview("message")} className={`${buttonSecondary} justify-self-start`}>{t.messagePreview}</button>
                </div>
              </Card>
            )}

            <details className="rounded-card border border-line bg-card px-4 py-3">
              <summary className="cursor-pointer text-[14px] font-semibold">{t.internal}</summary>
              <div className="mt-3 grid gap-4">
            <Card title={t.mails}>
              {d.mails.length === 0 ? <p className="text-[13px] text-muted">{c.student.none}</p> : (
                <ul className="grid gap-2 text-[13px]">
                  {d.mails.map((m) => (
                    <li key={m.id} className="rounded-control border border-line p-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{m.subject}</span>
                        <Badge tone={m.status === "sent" ? "good" : m.status === "failed" ? "danger" : m.status === "manual" ? "warn" : "neutral"}>{t.mailStatus[m.status]}</Badge>
                      </div>
                      <p className="text-muted">{m.toEmail} ／ {m.createdAt.slice(0, 16).replace("T", " ")}{m.error ? ` ／ ${m.error}` : ""}</p>
                      {m.status === "failed" && (
                        <button type="button" className={`${buttonSecondary} mt-1 py-1`} onClick={() => resend(m.id)}>{t.resend}</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={t.calendarSync}>
              <p className="mb-2 text-[12px] text-muted">{t.calendarPending}</p>
              <ul className="grid gap-1 text-[13px] tabular-nums">
                {d.calendar.map((e) => <li key={e.id}>{e.summary} — {tokyoDay(e.startsAt)} {tokyoHm(e.startsAt)}〜{tokyoHm(e.endsAt)} — {t.desired[e.desired]} ／ {t.sync[e.syncStatus]}{e.lastError ? ` ／ ${e.lastError}` : ""}</li>)}
              </ul>
            </Card>
              </div>
            </details>

            {/* 削除（ソフトデリート）。これからの確定レッスンがあれば確認画面に出す */}
            <div className="flex justify-end">
              <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-[44px] rounded-button px-3 text-[14px] font-semibold text-[#b42318] underline">
                {t.deleteRequest}
              </button>
            </div>
            <DeleteDialog
              open={confirmDelete}
              names={[`${d.student?.fullName ?? d.request.enteredName}（${d.request.requestNo}）`]}
              loadImpact={() => repo!.lessons.deleteImpact("request", d.request.id)}
              showKept
              onClose={() => setConfirmDelete(false)}
              onConfirm={async () => {
                await repo!.lessons.deleteRequest(d.request.id);
                setConfirmDelete(false);
                router.push(`${adminRoutes.inquiries}?kind=lesson_request`);
              }}
            />
            {manage && <LessonActionSheet requestId={manage.requestId} initialMode={manage.mode} onClose={() => setManage(null)} onDone={() => data.reload()} />}

            <Modal open={!!preview} title={t.preview} onClose={() => setPreview(null)}>
              {preview && (
                <div className="grid gap-3">
                  {!preview.mail.mailReady && <p role="note" className="rounded-control border border-navy bg-subtle px-3 py-2 text-[13px]">{t.mailNotReady}</p>}
                  <p className="text-[13px]"><span className="text-muted">{t.to}:</span> {preview.mail.to}</p>
                  <Field label={t.subject} htmlFor="mail-subject"><input id="mail-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} /></Field>
                  <Field label={t.body} htmlFor="mail-body"><textarea id="mail-body" rows={12} value={body} onChange={(e) => setBody(e.target.value)} className={`${inputClass} font-mono text-[13px]`} /></Field>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={send} className={buttonPrimary}>{busy ? t.sending : t.send}</button>
                    <button type="button" onClick={() => setPreview(null)} className={buttonSecondary}>{t.close}</button>
                  </div>
                </div>
              )}
            </Modal>
          </>
        )}
      </LoadState>
    </div>
  );
}

function MonthGrid({ ym, locale, candidates, booked, selected, onPick }: { ym: string; locale: "ja" | "en"; candidates: string[]; booked: Set<string>; selected: string | null; onPick: (d: string) => void }) {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)];
  const wd = locale === "ja" ? ["日", "月", "火", "水", "木", "金", "土"] : ["S", "M", "T", "W", "T", "F", "S"];
  return (
    <div>
      <p className="mb-1 text-[13px] font-bold">{new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(Date.UTC(y, m - 1, 1)))}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted" aria-hidden="true">{wd.map((w, i) => <span key={i}>{w}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const isCand = candidates.includes(day);
          const on = selected === day;
          return (
            <button
              key={day}
              type="button"
              disabled={!isCand}
              aria-pressed={isCand ? on : undefined}
              onClick={() => onPick(day)}
              className={`relative h-9 rounded-control text-[13px] tabular-nums ${on ? "bg-navy font-bold text-white ring-2 ring-navy ring-offset-2" : isCand ? "bg-[#dbe7f7] font-bold text-navy hover:brightness-95" : "text-muted"}`}
            >
              {Number(day.slice(8))}
              {booked.has(day) && <span aria-hidden="true" className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#8a1c1c]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
