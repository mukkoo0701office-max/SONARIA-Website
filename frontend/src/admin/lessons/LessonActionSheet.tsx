"use client";

// 確定したレッスンの変更シート（2026-12-01 運営者の要望: 先生がやりたいのはリスケとキャンセル）。
// カレンダーの【確定】と、生徒の画面の「これからのレッスン」から開く。
// 日時を変更: 新しい日（今の日が初期値）→ 開始時刻をホイールで → 生徒へのお知らせを確認・修正 → 変更（予約・Apple カレンダーの予定が動く）
// 候補を出して日程変更を提案（2026-12-24 運営者の指示）: カレンダーで候補を順に押す（押した順に第1候補から）→ お知らせを確認 → 提案。
//   生徒が返事のページで 1 つ選ぶと、その日時に決まる。返事待ちの提案があれば上に出し、出し直し・取り下げができる
// キャンセル: 理由（生徒の都合・先生の都合）とキャンセル料（なし・あり＝1 回分）をその都度選ぶ → お知らせを確認 → 取り消し
// 生徒へのメールは送信元が用意できるまでメールアプリで（ManualMail）。送る前に必ず管理人が文面を確認する
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { slotProblem, type OfferContext, type OfferSlot } from "@/lib/lessons/offers";
import { addDays, LESSON_RULES, startOptions, todayInTokyo } from "@/lib/lessons/rules";
import { useAdmin, useAdminData } from "../AdminContext";
import TimeWheel from "../TimeWheel";
import { buttonDanger, buttonPrimary, buttonSecondary, inputClass, Modal } from "../ui";
import { lessonAdminCopy } from "./copy";
import ManualMail from "./ManualMail";
import OfferPicker from "./OfferPicker";
import OfferStatus from "./OfferStatus";
import type { Booking, MailPreview, OfferedTime } from "./types";

type Mode = "menu" | "move" | "cancel" | "offer";
const tokyoDay = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date(iso));
const tokyoHm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const addMin = (hm: string, m: number) => {
  const x = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)) + m;
  return `${String(Math.floor(x / 60) % 24).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
// 先生が選べる開始時刻（15 分刻み）。申請の希望時間帯とは関係なく、レッスン提供時間（10:00〜22:00）の中で動かせる
const DAY_FROM = LESSON_RULES.earliest;
const DAY_TO = LESSON_RULES.latest;

export default function LessonActionSheet({ requestId, onClose, onDone, initialMode = "menu" }: { requestId: string; onClose: () => void; onDone: () => void; initialMode?: Mode }) {
  const { locale, repo } = useAdmin();
  const ja = locale !== "en";
  const c = lessonAdminCopy(locale);
  const t = c.manage;
  const data = useAdminData((r) => r.lessons.getRequest(requestId), [requestId]);
  const d = data.data;
  const b = d?.booking && d.booking.status === "booked" ? d.booking : null;
  const minutes = b ? Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000) : 60;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [day, setDay] = useState("");
  const [start, setStart] = useState("");
  const [reason, setReason] = useState<"student" | "teacher">("student");
  const [charge, setCharge] = useState(false);
  const [message, setMessage] = useState("");
  const [others, setOthers] = useState<(Booking & { studentName: string })[]>([]);
  const [preview, setPreview] = useState<MailPreview | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ text: string; manual?: { id: string; toEmail: string; subject: string; body: string } } | null>(null);
  const [opKey, setOpKey] = useState(() => crypto.randomUUID());
  // 提案の候補（並びが第1候補から）と、重なりを確かめるための予定（今日から 60 日）
  const [slots, setSlots] = useState<OfferSlot[]>([]);
  const [range, setRange] = useState<{ booked: (Booking & { studentName: string })[]; offered: OfferedTime[] } | null>(null);

  // 今の日時を初期値にする
  useEffect(() => {
    if (!b) return;
    setDay((x) => x || tokyoDay(b.startsAt));
    setStart((x) => x || tokyoHm(b.startsAt));
  }, [b]);
  // 新しい日のほかの確定レッスン（重なりの確認）
  useEffect(() => {
    if (!repo || !day) return;
    repo.lessons.listBookings(`${day}T00:00:00+09:00`, `${day}T23:59:59+09:00`).then(setOthers, () => setOthers([]));
  }, [repo, day]);

  const offering = mode === "offer";
  useEffect(() => {
    if (!repo || !offering) return;
    const from = todayInTokyo(new Date());
    Promise.all([repo.lessons.listBookings(`${from}T00:00:00+09:00`, `${addDays(from, LESSON_RULES.maxDaysAhead)}T23:59:59+09:00`), repo.lessons.listOfferedTimes()]).then(
      ([booked, offered]) => setRange({ booked: booked.filter((o) => o.requestId !== requestId), offered: offered.filter((o) => o.requestId !== requestId) }),
      () => setError(c.request.errors.generic),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, offering, requestId]);
  // 出し直すときは、今の提案の候補（まだ過ぎていないもの）を入れた状態から始める
  const filled = useRef(false);
  useEffect(() => {
    if (!offering || !d || filled.current) return;
    filled.current = true;
    if (d.offer?.status === "open") setSlots(d.offer.options.filter((o) => new Date(o.startsAt).getTime() > Date.now()).map((o) => ({ day: tokyoDay(o.startsAt), start: tokyoHm(o.startsAt) })));
  }, [offering, d]);
  const offerCtx = useMemo<OfferContext | null>(() => (b && range ? { minutes, current: { day: tokyoDay(b.startsAt), start: tokyoHm(b.startsAt) }, busy: range.booked, now: Date.now() } : null), [b, range, minutes]);
  const offerReady = !!offerCtx && slots.length > 0 && slots.every((_, i) => !slotProblem(slots, i, offerCtx));

  const starts = useMemo(() => startOptions(DAY_FROM, DAY_TO, minutes), [minutes]);
  const unchanged = !!b && day === tokyoDay(b.startsAt) && start === tokyoHm(b.startsAt);
  const overlaps = useMemo(() => {
    if (!day || !start) return [];
    const s = new Date(`${day}T${start}:00+09:00`).getTime();
    const e = s + minutes * 60000;
    return others.filter((o) => o.requestId !== requestId && new Date(o.startsAt).getTime() < e && new Date(o.endsAt).getTime() > s);
  }, [day, start, minutes, others, requestId]);
  const isPast = !!b && new Date(b.endsAt).getTime() < Date.now();
  // 始まったレッスンには提案できない（サーバーも断る）
  const started = !!b && new Date(b.startsAt).getTime() <= Date.now();
  const when = b ? `${new Intl.DateTimeFormat(ja ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(b.startsAt))} ${tokyoHm(b.startsAt)}〜${tokyoHm(b.endsAt)}` : "";
  const errText = (e: unknown) => {
    const m = e instanceof Error ? e.message : "";
    const k = Object.keys(c.request.errors).find((x) => m.includes(x));
    return c.request.errors[k ?? "generic"];
  };

  async function openPreview() {
    if (!repo || !b) return;
    setError("");
    // 確認の画面を開くたびに新しい操作にする（送信の応答だけ届かなかったあとに、候補を変えたり別の操作に切り替えたりしても、
    // 前の操作のメールと取り違えないように）。同じ確認の画面での押し直しは同じ操作のまま＝二重に送らない
    setOpKey(crypto.randomUUID());
    try {
      const mail = mode === "offer" ? await repo.lessons.preview(requestId, "offer", { options: slots, message }) : mode === "move" ? await repo.lessons.preview(requestId, "move", { day, start, message }) : await repo.lessons.preview(requestId, "cancel", { charge, reason, message });
      setPreview(mail);
      setSubject(mail.subject);
      setBody(mail.body);
    } catch (e) {
      setError(errText(e));
    }
  }

  async function run() {
    if (!repo || !preview) return;
    setBusy(true);
    setError("");
    try {
      const r =
        mode === "offer"
          ? await repo.lessons.respond("offer", requestId, opKey, { options: slots, message, subject, body, base: b?.startsAt })
          : mode === "move"
          ? await repo.lessons.respond("move", requestId, opKey, { day, start, subject, body, base: b?.startsAt })
          : await repo.lessons.respond("cancel", requestId, opKey, { charge, reason, subject, body, base: b?.startsAt });
      const text = mode === "offer" ? c.offer.done : mode === "move" ? t.moved : t.cancelled;
      // メールアプリで送る文面は、サーバーが記録したもの（2026-12-21）
      if (r.mail?.status === "manual") setDone({ text, manual: { id: r.mail.id, toEmail: preview.to, subject: r.sent?.subject ?? subject, body: r.sent?.body ?? body } });
      else setDone({ text: `${text}${r.mail ? ` ／ ${r.mail.status === "sent" ? c.request.mailSent : c.request.mailFailed(r.mail.error ?? "")}` : ""}` });
      onDone();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const radio = (on: boolean) => `flex min-h-[44px] items-center gap-2 rounded-control border px-3 text-[15px] ${on ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card"}`;
  // 提案のメールは、返事のページのリンクが無いと答えられないので、消えていたら送れないようにする
  //（仮の文は生徒の言語で入るので、日本語・英語のどちらかがあればよい）
  const linkMissing = offering && !!preview && !(["ja", "en"] as const).some((l) => body.includes(lessonAdminCopy(l).offer.placeholder));
  const requestHref = `/admin/lessons/detail/?id=${encodeURIComponent(requestId)}`;

  return (
    <Modal open title={t.title} onClose={onClose}>
      <div className="grid gap-3">
        {!d ? (
          <p className="text-[14px] text-muted">{data.status === "error" ? c.request.errors.generic : c.request.sending}</p>
        ) : done ? (
          <>
            <p role="status" className="rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[14px]">
              {done.text}
            </p>
            {done.manual && (
              <ManualMail
                mail={done.manual}
                labels={{ open: c.request.openMailApp, mark: c.request.markSent, note: c.request.mailManual }}
                onMarked={async () => {
                  await repo!.lessons.markMailSent(done.manual!.id);
                  setDone({ text: `${done.text} ／ ${c.request.markedSent}` });
                }}
              />
            )}
            <button type="button" className={buttonSecondary} onClick={onClose}>
              {t.close}
            </button>
          </>
        ) : !b ? (
          <>
            <p className="text-[14px]">{t.notBooked}</p>
            <Link href={requestHref} className={buttonSecondary}>
              {t.openRequest}
            </Link>
          </>
        ) : preview ? (
          <>
            {!preview.mailReady && <p className="text-[12px] text-muted">{c.request.mailNotReady}</p>}
            <p className="text-[13px]">
              {c.request.to}: <span className="break-all">{preview.to}</span>
            </p>
            <label className="grid gap-1 text-[12px] text-muted">
              {c.request.subject}
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputClass} text-[16px] text-ink`} />
            </label>
            <label className="grid gap-1 text-[12px] text-muted">
              {c.request.body}
              <textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} className={`${inputClass} text-[15px] text-ink`} />
            </label>
            {linkMissing && <p role="alert" className="text-[13px] font-semibold text-[#8a1c1c]">{c.offer.linkMissing}</p>}
            {error && <p role="alert" className="text-[13px] text-[#8a1c1c]">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonSecondary} onClick={() => setPreview(null)}>
                {t.back}
              </button>
              <button type="button" disabled={busy || linkMissing || !subject.trim() || !body.trim()} className={`${mode === "cancel" ? buttonDanger : buttonPrimary} flex-1 justify-center`} onClick={run}>
                {busy ? c.request.sending : mode === "offer" ? c.offer.send : mode === "move" ? t.doMove : t.doCancel}
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-[15px] font-semibold">{d.student?.fullName ?? d.request.enteredName}</p>
              <p className="text-[14px] tabular-nums text-muted">{when}</p>
            </div>
            {mode === "menu" && (
              <div className="grid gap-2">
                {d.offer?.status === "open" ? (
                  <OfferStatus
                    requestId={requestId}
                    offer={d.offer}
                    onAgain={started ? undefined : () => setMode("offer")}
                    onWithdrawn={() => {
                      setDone({ text: c.offer.withdrawn });
                      onDone();
                    }}
                  />
                ) : (
                  !started && (
                    <button type="button" className={`${buttonPrimary} min-h-[48px] justify-center text-[15px]`} onClick={() => setMode("offer")}>
                      {c.offer.action}
                    </button>
                  )
                )}
                <button type="button" className={`${buttonSecondary} min-h-[48px] justify-center text-[15px]`} onClick={() => setMode("move")}>
                  {t.move}
                </button>
                <button type="button" className={`${buttonSecondary} min-h-[48px] justify-center text-[15px]`} onClick={() => setMode("cancel")}>
                  {t.cancel}
                </button>
                {isPast && (
                  <button
                    type="button"
                    className={`${buttonSecondary} min-h-[48px] justify-center text-[15px]`}
                    onClick={async () => {
                      await repo!.lessons.markHeld(requestId);
                      setDone({ text: t.heldDone });
                      onDone();
                    }}
                  >
                    {t.held}
                  </button>
                )}
                <Link href={requestHref} className="justify-self-start text-[13px] text-navy underline">
                  {t.openRequest}
                </Link>
              </div>
            )}
            {mode === "offer" && (
              <>
                {d.offer?.status === "open" && <p className="text-[13px] text-muted">{c.offer.replaces}</p>}
                {offerCtx && range ? <OfferPicker locale={locale} t={c.offer} list={slots} onChange={setSlots} ctx={offerCtx} others={range.booked} offered={range.offered} /> : !error && <p className="text-[14px] text-muted">{c.request.sending}</p>}
                <label className="grid gap-1 text-[12px] text-muted">
                  {c.offer.note}
                  <textarea rows={2} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputClass} text-[16px] text-ink`} />
                </label>
              </>
            )}
            {mode === "move" && (
              <>
                <label className="grid gap-1 text-[12px] font-semibold text-muted">
                  {t.newDay}
                  <input id="move-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} className={`${inputClass} text-[16px] text-ink`} />
                </label>
                <div className="grid justify-items-center gap-2 border-t border-line pt-3">
                  <p id="move-start-label" className="text-[12px] font-semibold text-muted">
                    {t.newStart}
                  </p>
                  {/* 今の開始時刻が入ってから出す（空のまま出すと、ホイールが先頭の 8:00 を選んでしまう） */}
                  {start && <TimeWheel id="move-start" labelledBy="move-start-label" options={starts} value={start} onChange={setStart} />}
                  {start && <p className="text-[15px] font-semibold tabular-nums">{t.end(addMin(start, minutes))}</p>}
                  {overlaps.length > 0 && (
                    <p role="alert" className="text-[13px] font-semibold text-[#8a1c1c]">
                      {t.overlap(overlaps.map((o) => `${o.studentName} ${tokyoHm(o.startsAt)}`).join("、"))}
                    </p>
                  )}
                  {unchanged && <p className="text-[13px] text-muted">{t.sameTime}</p>}
                </div>
                <label className="grid gap-1 text-[12px] text-muted">
                  {t.message}
                  <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputClass} text-[15px] text-ink`} />
                </label>
              </>
            )}
            {mode === "cancel" && (
              <>
                <fieldset className="grid gap-2">
                  <legend className="mb-1 text-[12px] font-semibold text-muted">{t.reason}</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(["student", "teacher"] as const).map((r) => (
                      <label key={r} className={radio(reason === r)}>
                        <input type="radio" name="cancel-reason" checked={reason === r} onChange={() => setReason(r)} className="accent-navy" />
                        {t.reasons[r]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="grid gap-2">
                  <legend className="mb-1 text-[12px] font-semibold text-muted">{t.fee}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {([false, true] as const).map((v) => (
                      <label key={String(v)} className={radio(charge === v)}>
                        <input type="radio" name="cancel-fee" checked={charge === v} onChange={() => setCharge(v)} className="accent-navy" />
                        {v ? t.fees.charge : t.fees.none}
                      </label>
                    ))}
                  </div>
                  <p className="text-[12px] text-muted">{t.feeHelp}</p>
                </fieldset>
                <label className="grid gap-1 text-[12px] text-muted">
                  {t.message}
                  <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputClass} text-[15px] text-ink`} />
                </label>
              </>
            )}
            {error && <p role="alert" className="text-[13px] text-[#8a1c1c]">{error}</p>}
            {mode !== "menu" && (
              <div className={`flex flex-wrap gap-2 ${offering ? "sticky -bottom-5 -mx-5 border-t border-line bg-card px-5 py-3 max-sm:bottom-[calc(-20px-env(safe-area-inset-bottom))]" : ""}`}>
                <button type="button" className={buttonSecondary} onClick={() => setMode("menu")}>
                  {t.back}
                </button>
                <button type="button" disabled={(mode === "move" && (!day || !start || unchanged || overlaps.length > 0)) || (offering && !offerReady)} className={`${buttonPrimary} flex-1 justify-center`} onClick={openPreview}>
                  {offering ? c.offer.next(slots.length) : t.next}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
