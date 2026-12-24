"use client";

// 生徒の詳細（2026-12-01 改訂: 先生がよく使う「リスケ・キャンセル」をすぐ押せる構成に）
// 上から: 連絡（メール・電話）と契約の要点 → これからのレッスン（変更・キャンセル）→ 回答待ちの申請 → 領収書 → これまでのレッスン → 契約・履歴（折りたたみ）
// 承認待ちの生徒は、承認（生徒番号の発行＋最初の契約）を先頭に出す
// 2026-12-01: ふりがな（予約の照合用）を見て直せる。削除は「削除 → 本当に削除しますか？ → 削除する」（これからの確定レッスンを表示）
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import DeleteDialog from "../DeleteDialog";
import { useAdmin, useAdminData } from "../AdminContext";
import { BackButton, adminRoutes, Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, inputClass, LoadState, PageTitle } from "../ui";
import ContractForm from "./ContractForm";
import LessonActionSheet from "./LessonActionSheet";
import ReceiptPanel from "./ReceiptPanel";
import PlacePicker, { placeReady } from "./PlacePicker";
import { lessonAdminCopy } from "./copy";
import { mailtoLink } from "../replies/engine";
import { fillWelcome, welcomeOffered, welcomeToUse } from "./welcomeMail";
import type { Booking, Contract, LessonPlaceChoice } from "./types";

export default function StudentDetailView() {
  const id = useSearchParams()?.get("id") ?? "";
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.student;
  const data = useAdminData((r) => r.lessons.getStudent(id), [id]);
  // 生徒登録への返事の文例「登録のお礼」（2026-12-19）。保存した文面が無ければ標準の文面。住所と署名は管理画面の設定から差し込む
  const invite = useAdminData(
    async (r) => {
      const [w, home, sig] = await Promise.all([r.lessons.getWelcome(), r.lessons.getLessonHome(), r.lessons.getSignature()]);
      return { mail: welcomeToUse(w), home: home ?? "", signature: sig ?? "" };
    },
    [],
  );
  const [msg, setMsg] = useState("");
  const [changedRequest, setChangedRequest] = useState<string | null>(null);
  // ふつうの知らせ。料金を付け替えたときのリンクは、その知らせのときだけ付ける（ほかの操作の文に残さない）
  const say = (m: string) => {
    setMsg(m);
    setChangedRequest(null);
  };
  const [sheet, setSheet] = useState<{ requestId: string; mode: "menu" | "move" | "cancel" | "offer" } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kana, setKana] = useState("");
  const router = useRouter();
  const d = data.data;
  useEffect(() => setKana(d?.student.nameKana ?? ""), [d?.student.nameKana]);
  const current = d?.contracts.find((x) => !x.supersededAt) ?? null;
  const yen = (n: number | null) => (n == null ? "—" : `¥${n.toLocaleString("ja-JP")}`);
  const contractLine = (k: Contract) =>
    [c.contract.plans[k.plan], k.unitPrice != null && `${c.contract.unitPrice}: ${yen(k.unitPrice)}`, k.monthlyFee != null && `${c.contract.monthlyFee}: ${yen(k.monthlyFee)}`, k.discount ? `${c.contract.discount}: ${yen(k.discount)}${k.discountReason ? `（${k.discountReason}）` : ""}` : null, `${k.minutes}${locale === "ja" ? "分" : " min"}`, k.monthlyCount != null && `${c.contract.monthlyCount}: ${k.monthlyCount}`, k.ticketCount != null && `${c.contract.ticketCount}: ${k.ticketCount}`, `${c.contract.startDate}: ${k.startDate}`]
      .filter(Boolean)
      .join(" ／ ");

  const now = Date.now();
  const fmtWhen = (b: Booking) =>
    `${new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(b.startsAt))} ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(b.startsAt))}`;
  // これからのレッスン（確定）と、終わったのに「実施」になっていないもの（実施済みにする）
  const upcoming = (d?.bookings ?? []).filter((b) => b.status === "booked").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = (d?.bookings ?? []).filter((b) => b.status !== "booked").sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const pending = (d?.requests ?? []).filter((r) => r.status === "pending");
  // 今月の回数と回数券の残り（実施・確定・キャンセル料あり を 1 回と数える）
  const counts = (() => {
    if (!d || !current) return null;
    const month = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date()).slice(0, 7);
    // 新規の生徒の初回（1,000 円）は契約の回数に数えない（2026-12-19）
    const counted = d.bookings.filter((b) => !b.firstLesson && (b.status !== "cancelled" || b.cancelCharged));
    const inMonth = counted.filter((b) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date(b.startsAt)).startsWith(month)).length;
    const sinceStart = counted.filter((b) => b.startsAt.slice(0, 10) >= current.startDate).length;
    return [current.plan === "monthly" || current.monthlyCount ? t.thisMonth(inMonth, current.monthlyCount) : null, current.plan === "ticket" && current.ticketCount != null ? t.ticketsLeft(Math.max(current.ticketCount - sinceStart, 0)) : null].filter(Boolean).join(" ／ ");
  })();
  const statusText = (b: Booking) => (b.status === "held" ? t.held : b.status === "cancelled" ? (b.cancelCharged ? t.cancelledCharged : t.cancelledFree) : t.booked);

  return (
    <div className="grid gap-4">
      <BackButton fallback={adminRoutes.students} label={t.back} />
      <LoadState status={data.status} onRetry={data.reload}>
        {d && (
          <>
            <PageTitle title={`${d.student.fullName}${d.student.studentNo ? `（${d.student.studentNo}）` : ""}`} actions={<Badge tone={d.student.status === "active" ? "good" : d.student.status === "pending" ? "warn" : "neutral"}>{c.studentStatus[d.student.status]}</Badge>} />
            {msg && (
              <p role="status" className="whitespace-pre-wrap rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[13px]">
                {msg}
                {changedRequest && (
                  <>
                    {" "}
                    <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(changedRequest)}`} className="text-navy underline">{t.priceChangedLink}</Link>
                  </>
                )}
              </p>
            )}
            {/* 連絡と契約の要点（よく使うものを先頭に） */}
            <section aria-label={t.info} className="grid gap-2 rounded-card border border-line bg-card px-4 py-3">
              <div className="flex flex-wrap gap-2">
                <a href={`mailto:${d.student.email}`} className={`${buttonSecondary} min-h-[44px]`}>
                  ✉ {t.mailTo}
                </a>
                {d.student.phone && (
                  <a href={`tel:${d.student.phone.replace(/[^\d+]/g, "")}`} className={`${buttonSecondary} min-h-[44px]`}>
                    ☎ {t.call}
                  </a>
                )}
                {/* 登録のお礼は「初回1,000円」の文が入るので、新規の生徒にだけ出す（2026-12-20） */}
                {invite.data && welcomeOffered(d.student.studentType) && (
                  <a
                    href={mailtoLink(d.student.email, fillWelcome(invite.data.mail.subject, d.student.fullName), fillWelcome(invite.data.mail.body, d.student.fullName, invite.data))}
                    className={`${buttonSecondary} min-h-[44px]`}
                  >
                    ✉ {t.invite}
                  </a>
                )}
              </div>
              {!d.student.studentType && <p className="text-[12px] text-muted">{t.inviteNeedsType}</p>}
              {invite.data && welcomeOffered(d.student.studentType) && !invite.data.home.trim() && (
                <p className="text-[12px] text-muted">
                  <Link href={`${adminRoutes.mail}#lesson-home`} className="underline">
                    {t.inviteNone}
                  </Link>
                </p>
              )}
              <p className="text-[14px]">
                {c.instruments[d.student.instrument] ?? d.student.instrument}
                {current && <span className="text-muted">・{contractLine(current)}</span>}
              </p>
              {counts && <p className="text-[15px] font-semibold">{counts}</p>}
              {d.student.applicantNote && <p className="whitespace-pre-wrap text-[13px] text-muted">{t.applicantNote}: {d.student.applicantNote}</p>}
              {/* ふりがな（予約の照合用）。既存の生徒はここで入れる */}
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await repo!.lessons.setStudentKana(d.student.id, kana);
                  say(t.kanaSaved);
                  data.reload();
                }}
              >
                <label className="grid min-w-[200px] flex-1 gap-1 text-[12px] font-semibold text-muted">
                  {t.kana}
                  <input value={kana} onChange={(e) => setKana(e.target.value)} lang="ja" maxLength={100} className={`${inputClass} text-[16px] text-ink`} />
                </label>
                <button type="submit" disabled={kana === (d.student.nameKana ?? "")} className={`${buttonSecondary} min-h-[44px] disabled:opacity-50`}>
                  {t.kanaSave}
                </button>
                <p className="w-full text-[12px] text-muted">{t.kanaHelp}</p>
              </form>
            </section>

            {/* 新規／既存（2026-12-19）。生徒が登録で選んだもの。管理人が直せる */}
            <section aria-label={t.typeTitle} className="grid gap-2 rounded-card border border-line bg-card px-4 py-3">
              <p className="text-[13px] font-semibold">{t.typeTitle}</p>
              <div role="group" aria-label={t.typeTitle} className="flex flex-wrap gap-2">
                {(["new", "existing"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={d.student.studentType === k}
                    onClick={async () => {
                      try {
                        // 新規／既存を変えると、まだ受けていない初回の料金が変わることがある（2026-12-21）。変わった予約を管理人に知らせる
                        const before = new Map(d.bookings.filter((b) => b.status === "booked").map((b) => [b.id, b.bookedAmount]));
                        await repo!.lessons.setStudentType(d.student.id, k);
                        const fresh = await repo!.lessons.getStudent(d.student.id).catch(() => null);
                        const changed = (fresh?.bookings ?? []).filter((b) => b.status === "booked" && before.has(b.id) && before.get(b.id) !== b.bookedAmount);
                        setMsg(changed.length ? changed.map((b) => t.priceChanged(fmtWhen(b), b.bookedAmount, b.firstLesson === true)).join("\n") : t.typeSaved);
                        setChangedRequest(changed[0]?.requestId ?? null);
                        data.reload();
                      } catch {
                        say(t.typeFailed);
                      }
                    }}
                    className={`min-h-[44px] rounded-full border px-4 text-[14px] ${d.student.studentType === k ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card"}`}
                  >
                    {t.types[k]}
                  </button>
                ))}
              </div>
              <p className="text-[12px] text-muted">{d.student.studentType ? t.typeHelp : `${t.typeUnset}${t.typeHelp}`}</p>
            </section>

            {/* 生徒ごとのレッスン場所（自宅／出張。2026-12-19）。確定のときの初期値になる */}
            <StudentPlaceCard key={d.student.id} studentId={d.student.id} initial={d.student.placeKind === "other" && d.student.placeText ? { kind: "other", text: d.student.placeText } : { kind: "home" }} onSaved={(m) => { say(m); data.reload(); }} />

            {d.student.status === "pending" && pending.length > 0 && (
              <Card title={c.place.approveHere}>
                <p className="text-[13px]">{c.place.approveHereHelp}</p>
                <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(pending[0].id)}`} className={`${buttonPrimary} mt-3`}>
                  {t.confirmOpen}
                </Link>
              </Card>
            )}

            {d.student.status === "pending" && (
              <Card title={t.approveTitle}>
                <p className="mb-3 text-[12px] text-muted">{t.approveHelp}</p>
                <ContractForm
                  idPrefix="approve"
                  submitLabel={t.approve}
                  onSubmit={async (v) => {
                    const s = await repo!.lessons.approveStudent(d.student.id, v);
                    say(`${t.approve}: ${s.studentNo}`);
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
              <Card title={t.upcoming} id="st-upcoming">
                {upcoming.length === 0 ? (
                  <p className="text-[13px] text-muted">{t.upcomingNone}</p>
                ) : (
                  <ul className="grid gap-2">
                    {upcoming.map((b) => {
                      const ended = new Date(b.endsAt).getTime() < now;
                      // 返事待ちの日程変更の提案（押すと候補と取り下げ。2026-12-24）
                      const offer = d.openOffers.find((o) => o.bookingId === b.id);
                      return (
                        <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-3 py-2.5">
                          <span className="grid gap-0.5">
                            <span className="text-[16px] font-semibold tabular-nums">
                              {/* 日時を押すとその日のカレンダー（2026-12-21） */}
                              <Link href={adminRoutes.calendarDay(new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date(b.startsAt)))} className="text-navy underline">{fmtWhen(b)}</Link>
                              {b.firstLesson && <span className="ml-2 text-[13px] font-normal">（{c.place.first}）</span>}
                            </span>
                            {b.placeKind && <span className="text-[12px] text-muted">{b.placeKind === "home" ? c.place.home : (b.placeText ?? "").split("\n")[0]}</span>}
                            {offer && (
                              <button type="button" className="inline-flex min-h-[44px] items-center justify-self-start text-left text-[13px] font-semibold text-navy underline" onClick={() => setSheet({ requestId: b.requestId, mode: "menu" })}>
                                {c.offer.openBadge(offer.options.length)}
                              </button>
                            )}
                          </span>
                          <span className="flex flex-wrap gap-2">
                            {!offer && new Date(b.startsAt).getTime() > now && (
                              <button type="button" className={buttonPrimary} onClick={() => setSheet({ requestId: b.requestId, mode: "offer" })}>
                                {c.offer.short}
                              </button>
                            )}
                            {ended ? (
                              <button
                                type="button"
                                className={buttonPrimary}
                                onClick={async () => {
                                  await repo!.lessons.markHeld(b.requestId);
                                  say(c.manage.heldDone);
                                  data.reload();
                                }}
                              >
                                {c.manage.held}
                              </button>
                            ) : (
                              <button type="button" className={buttonSecondary} onClick={() => setSheet({ requestId: b.requestId, mode: "move" })}>
                                {c.manage.move}
                              </button>
                            )}
                            <button type="button" className={buttonSecondary} onClick={() => setSheet({ requestId: b.requestId, mode: "cancel" })}>
                              {c.manage.cancel}
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {pending.length > 0 && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="mb-1.5 text-[13px] font-semibold">{t.pendingReq}</p>
                    <ul className="grid gap-1.5">
                      {pending.map((r) => (
                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                          <span className="tabular-nums">{r.candidates.map((x) => x.day.slice(5).replace("-", "/")).join("、")}</span>
                          <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(r.id)}`} className={buttonPrimary}>
                            {t.confirmOpen}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            )}

            {d.student.status !== "pending" && (
              <Card title={c.receipt.title} id="st-receipts">
                <ReceiptPanel student={d.student} contract={current} bookings={d.bookings} receipts={d.receipts} onChanged={data.reload} />
              </Card>
            )}

            {past.length > 0 && (
              <Card title={t.past}>
                <ul className="grid gap-1 text-[14px] tabular-nums">
                  {past.slice(0, 12).map((b) => (
                    <li key={b.id} className="flex justify-between gap-2">
                      <span>
                        {fmtWhen(b)}
                        {b.firstLesson && <span className="ml-1 text-[12px]">（{c.place.first}）</span>}
                      </span>
                      <span className={b.status === "held" ? "" : "text-muted"}>{statusText(b)}</span>
                    </li>
                  ))}
                </ul>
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
                      <ContractForm idPrefix="change" initial={current} submitLabel={t.save} onSubmit={async (v) => { await repo!.lessons.saveContract(d.student.id, v); say(t.save); data.reload(); }} />
                    </div>
                  </details>
                )}
              </Card>
            )}

            <details className="rounded-card border border-line bg-card px-4 py-3">
              <summary className="cursor-pointer text-[14px] font-bold">{t.more}</summary>
              <div className="mt-3 grid gap-4">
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
                      <Link href={`${adminRoutes.lessons}detail/?id=${encodeURIComponent(r.id)}`} className="text-navy underline">{r.requestNo}</Link> {c.requestStatus[r.status]} —{" "}
                      {/* 確定後は確定の日時だけ（選ばなかった希望日は出さない） */}
                      {(() => {
                        const b = d.bookings.find((x) => x.requestId === r.id);
                        return b ? fmtWhen(b) : r.status === "pending" || r.status === "unmatched" ? r.candidates.map((x) => x.day.slice(5)).join(", ") : "";
                      })()}
                    </li>
                  ))}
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
              </div>
            </details>
            {sheet && <LessonActionSheet requestId={sheet.requestId} initialMode={sheet.mode} onClose={() => setSheet(null)} onDone={() => data.reload()} />}
            <div className="flex justify-end">
              <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-[44px] rounded-button px-3 text-[14px] font-semibold text-[#b42318] underline">
                {t.deleteStudent}
              </button>
            </div>
            <DeleteDialog
              open={confirmDelete}
              names={[`${d.student.fullName}${d.student.studentNo ? `（${d.student.studentNo}）` : ""}`]}
              loadImpact={() => repo!.lessons.deleteImpact("student", d.student.id)}
              showKept
              onClose={() => setConfirmDelete(false)}
              onConfirm={async () => {
                await repo!.lessons.deleteStudent(d.student.id);
                setConfirmDelete(false);
                router.push(adminRoutes.students);
              }}
            />
          </>
        )}
      </LoadState>
    </div>
  );
}

// 生徒ごとのレッスン場所（自宅／出張）。保存すると、出張先は覚えて次から一覧で選べる
function StudentPlaceCard({ studentId, initial, onSaved }: { studentId: string; initial: LessonPlaceChoice; onSaved: (msg: string) => void }) {
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const [place, setPlace] = useState<LessonPlaceChoice>(initial);
  const [home, setHome] = useState<string | null>(null);
  const [error, setError] = useState("");
  return (
    <Card title={c.place.studentTitle}>
      <p className="mb-2 text-[12px] text-muted">{c.place.studentHelp}</p>
      <PlacePicker idPrefix="student" value={place} onChange={setPlace} onHome={setHome} />
      {error && <p role="alert" className="mt-2 text-[13px] text-[#8a1c1c]">{error}</p>}
      <button
        type="button"
        disabled={!placeReady(place, home)}
        className={`${buttonSecondary} mt-3 disabled:opacity-50`}
        onClick={async () => {
          setError("");
          try {
            await repo!.lessons.setStudentPlace(studentId, place);
            onSaved(c.place.saved_);
          } catch {
            setError(c.student.typeFailed);
          }
        }}
      >
        {c.place.studentSave}
      </button>
    </Card>
  );
}
