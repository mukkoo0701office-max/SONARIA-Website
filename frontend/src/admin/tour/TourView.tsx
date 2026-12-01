"use client";

// 管理画面「ツアー（体験）」: 生徒の画面（本物の公開フォームを iframe で）と管理人の画面を並べて、レッスン予約の流れを 1 ステップずつ見せる。
// - フォームの送信は iframe から postMessage で受け取り、ログイン中の管理人の権限で【テスト】として送る（サーバーが管理人かを確かめる）
// - デモ（ログインなし）では送らない
// - 終わったらテストデータを 1 回で削除できる（TestDataCard）
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TOUR_RESULT, TOUR_SEND, type LessonSendResult } from "@/lib/lessons/api";
import { startOptions, toMinutes } from "@/lib/lessons/rules";
import { withBasePath } from "@/lib/paths";
import { useAdmin } from "../AdminContext";
import { sendPublicAsAdminTest } from "../supabase/client";
import { buttonPrimary, buttonSecondary, PageTitle } from "../ui";
import TimeWheel from "../TimeWheel";
import TestDataCard from "../views/TestDataCard";
import { TOUR_STEPS, tourCopy, type TourStepId } from "./copy";

type Candidate = { day: string; from: string; to: string };
type Outcome =
  | { kind: "sending" }
  | { kind: "demo" }
  | { kind: "error" }
  | { kind: "student"; studentId: string }
  | { kind: "request"; requestId: string; requestNo: string; matched: boolean; candidates: Candidate[] };

// 届いた画面は別のタブで開く（ツアーの続きに戻れるように）
const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;

const studentDetail = (id: string) => withBasePath(`/admin/students/detail/?id=${encodeURIComponent(id)}`);
const requestDetail = (id: string) => withBasePath(`/admin/lessons/detail/?id=${encodeURIComponent(id)}`);

// 日本時間の n 日後（見本の希望日）
const jstDay = (n: number) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);

export default function TourView() {
  const { locale, session } = useAdmin();
  const c = tourCopy(locale === "en" ? "en" : "ja");
  const demo = session?.kind !== "server";
  const [index, setIndex] = useState(0);
  const step: TourStepId = TOUR_STEPS[index];
  const s = c.steps[step];
  const [register, setRegister] = useState<Outcome | null>(null);
  const [request, setRequest] = useState<Outcome | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [frameNonce, setFrameNonce] = useState(0);
  const [name, setName] = useState("");
  const [sentCands, setSentCands] = useState<Candidate[]>([]);
  // ⑤⑥の操作（ツアーの中だけで再現。何も送らない）
  const [pickDay, setPickDay] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const keys = useRef(new Map<string, string>());
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 公開フォーム（iframe）からの送信を受け取って、管理人の権限で【テスト】として送る
  const handle = useCallback(
    async (payload: Record<string, unknown>, reply: (r: LessonSendResult) => void) => {
      // 予約フォームの「入力内容を確認する」（氏名・確認コードの照合）。ツアーの表示は変えずに結果だけ返す
      if (payload.action === "verify") {
        if (demo) return reply("sent");
        try {
          const { status, data } = await sendPublicAsAdminTest("lesson", payload, crypto.randomUUID());
          reply(status === 200 ? "sent" : status === 400 && (data as { error?: string }).error === "no_match" ? "no_match" : status === 400 ? "invalid" : "error");
        } catch {
          reply("error");
        }
        return;
      }
      const action = payload.action === "request" ? "request" : "register";
      if (typeof payload.name === "string" && payload.name.trim()) setName(payload.name.trim());
      if (action === "request" && Array.isArray(payload.candidates) && payload.candidates.length) {
        setSentCands(payload.candidates as Candidate[]);
        setPickDay(null);
      }
      const set = action === "request" ? setRequest : setRegister;
      set({ kind: "sending" });
      if (demo) {
        await new Promise((r) => setTimeout(r, 600));
        set({ kind: "demo" });
        reply("sent");
        return;
      }
      // 同じ内容の再送（連打・通信エラー後の再試行）は同じ送信 ID にして、サーバー側で 1 件にまとめる
      const body = JSON.stringify(payload);
      let key = keys.current.get(body);
      if (!key) {
        key = crypto.randomUUID();
        keys.current.set(body, key);
      }
      try {
        const { status, data } = await sendPublicAsAdminTest("lesson", payload, key);
        const test = (data.test ?? null) as { studentId?: string; requestId?: string; requestNo?: string; matched?: boolean } | null;
        if (status === 200 && test?.studentId) set({ kind: "student", studentId: test.studentId });
        else if (status === 200 && test?.requestId) set({ kind: "request", requestId: test.requestId, requestNo: test.requestNo ?? "", matched: !!test.matched, candidates: (payload.candidates as Candidate[]) ?? [] });
        else set({ kind: "error" });
        setRefreshKey((n) => n + 1);
        reply(status === 200 ? "sent" : status === 429 ? "rate_limited" : status === 400 && (data as { error?: string }).error === "no_match" ? "no_match" : status === 400 ? "invalid" : "error");
      } catch {
        set({ kind: "error" });
        reply("error");
      }
    },
    [demo],
  );

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      // 同じサイトの、このページの iframe からの送信だけを受け付ける
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return;
      const d = e.data as { type?: string; id?: string; payload?: Record<string, unknown> };
      if (d?.type !== TOUR_SEND || typeof d.id !== "string" || !d.payload) return;
      const source = e.source as Window;
      void handle(d.payload, (result) => source.postMessage({ type: TOUR_RESULT, id: d.id, result }, window.location.origin));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [handle]);

  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(TOUR_STEPS.length - 1, i)));
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const lang = locale === "en" ? "en" : "ja";
  const formPath = step === "request" ? `/${lang}/lessons/book/?tour=1` : `/${lang}/lessons/register/?tour=1`;
  const studentName = name || c.ledger.sampleName;
  // 送った希望日があればそれを、無ければ見本（例: 明日 10〜20 時、4 日後 15〜17 時、6 日後 12〜18 時）
  const candidates: Candidate[] = sentCands.length
    ? sentCands
    : [
        { day: jstDay(1), from: "10:00", to: "20:00" },
        { day: jstDay(4), from: "15:00", to: "17:00" },
        { day: jstDay(6), from: "12:00", to: "18:00" },
      ];

  return (
    <div className="grid gap-5">
      <PageTitle title={c.title} lead={c.lead} />

      {/* この体験で伝えたいこと（3 点） */}
      <ul className="grid gap-3 sm:grid-cols-3">
        {c.values.map((v) => (
          <li key={v.who} className="rounded-card border border-line bg-card p-4">
            <p className="text-[12px] font-semibold tracking-wide text-muted">{v.who}</p>
            <p className="mt-1 text-[16px] font-bold text-navy">{v.head}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{v.body}</p>
          </li>
        ))}
      </ul>

      <p role="note" className="rounded-control border border-line bg-subtle px-4 py-3 text-[13px] leading-relaxed">
        {demo ? c.modeDemo : c.modeServer}
      </p>

      {/* ステップの切り替え */}
      <nav aria-label={c.stepsLabel}>
        <ol className="flex flex-wrap gap-2">
          {TOUR_STEPS.map((id, i) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === index ? "step" : undefined}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                  i === index ? "border-navy bg-navy font-semibold text-white" : i < index ? "border-navy bg-card text-navy" : "border-line bg-card text-ink hover:bg-subtle"
                }`}
              >
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-[11px] tabular-nums ${i === index ? "bg-card text-navy" : "bg-subtle"}`}>
                  {i + 1}
                </span>
                {c.steps[id].short}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="grid items-start gap-5 rounded-card border border-line bg-card p-4 sm:p-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* 左: 生徒の画面・メール・台帳・カレンダー */}
        <div className="grid justify-items-center gap-2">
          {s.left === "form" && (
            <>
              <p className="text-[12px] font-semibold text-muted">{c.studentScreen}</p>
              <Phone>
                <iframe
                  key={`${formPath}-${frameNonce}`}
                  ref={frameRef}
                  title={c.studentScreen}
                  src={withBasePath(formPath)}
                  className="h-full w-full border-0 bg-paper"
                />
              </Phone>
              <div className="flex flex-wrap justify-center gap-3 text-[13px]">
                <button type="button" className="text-navy underline" onClick={() => setFrameNonce((n) => n + 1)}>
                  {c.reload}
                </button>
                <a className="text-navy underline" href={withBasePath(formPath.replace("?tour=1", ""))} target="_blank" rel="noopener noreferrer">
                  {c.openNewTab}
                </a>
              </div>
            </>
          )}
          {s.left === "mail" && <MailMock c={c} />}
          {s.left === "ledger" && <LedgerMock c={c} name={studentName} />}
          {s.left === "calendar" && (
            <CalendarMock
              c={c}
              lang={lang}
              name={studentName}
              candidates={candidates}
              onOpen={(day) => {
                setPickDay(day);
                go(TOUR_STEPS.indexOf("confirm"));
              }}
            />
          )}
          {s.left === "calendarAfter" && <ConfirmPlayground c={c} lang={lang} name={studentName} candidates={candidates} day={pickDay} setDay={setPickDay} />}
        </div>

        {/* 右: 説明と、届いたものへのリンク */}
        <div className="grid min-w-0 content-start gap-4">
          <div>
            <p className="text-[12px] font-semibold text-muted">{c.stepOf(index + 1, TOUR_STEPS.length)}</p>
            <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-xl font-bold text-navy focus:outline-none">
              {s.title}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed">{s.lead}</p>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-muted">{c.hereHappens}</h3>
            <ol className="mt-2 grid gap-2">
              {s.points.map((p, i) => (
                <li key={p} className="flex gap-3 text-[14px] leading-relaxed">
                  <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-gold text-[12px] font-semibold tabular-nums text-navy">
                    {i + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </div>

          {s.tip && <p className="rounded-control border-l-4 border-gold bg-subtle px-4 py-3 text-[13px] leading-relaxed">{s.tip}</p>}

          <ResultBox step={step} c={c} register={register} request={request} />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <button type="button" className={buttonSecondary} onClick={() => go(index - 1)} disabled={index === 0}>
              {c.prev}
            </button>
            {index < TOUR_STEPS.length - 1 ? (
              <button type="button" className={buttonPrimary} onClick={() => go(index + 1)}>
                {c.next}
              </button>
            ) : (
              <button type="button" className={buttonSecondary} onClick={() => go(0)}>
                {c.restart}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-2">
        <p className="text-[13px] text-muted">{c.testDataLead}</p>
        <TestDataCard refreshKey={refreshKey} />
      </div>
    </div>
  );
}

type C = ReturnType<typeof tourCopy>;

// スマホの枠（中身は 375px 幅。生徒が実際に見る幅）
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[395px] rounded-[40px] border-[10px] border-navy bg-navy shadow-sm">
      <div className="h-[640px] overflow-hidden rounded-[30px] bg-paper">{children}</div>
    </div>
  );
}

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[395px] overflow-hidden rounded-card border border-line bg-card">
      <p className="border-b border-line bg-subtle px-4 py-2 text-[12px] font-semibold text-muted">{title}</p>
      <div className="p-4">{children}</div>
    </div>
  );
}

function MailMock({ c }: { c: C }) {
  return (
    <Frame title="Mail">
      <dl className="grid grid-cols-[48px_1fr] gap-x-2 gap-y-1 text-[12px]">
        <dt className="text-muted">From</dt>
        <dd>{c.mail.from}</dd>
        <dt className="text-muted">To</dt>
        <dd>{c.mail.to}</dd>
      </dl>
      <p className="mt-3 text-[14px] font-bold">{c.mail.subjectRegister}</p>
      <div className="mt-3 grid gap-3 text-[13px] leading-relaxed">
        <div>
          <p>{c.mail.linkLabel}</p>
          <span className="mt-1 inline-block rounded-button bg-navy px-3 py-1.5 text-[13px] font-semibold text-white">{c.mail.linkButton}</span>
        </div>
        <div>
          <p className="font-semibold">{c.mail.todo}</p>
          <ol className="mt-1 list-decimal pl-5">
            {c.mail.todos.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
        <p className="text-[12px] text-muted">{c.mail.privacy}</p>
      </div>
    </Frame>
  );
}

function LedgerMock({ c, name }: { c: C; name: string }) {
  return (
    <Frame title={c.ledger.title}>
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2 rounded-control border border-line p-3">
          <span className="text-[14px] font-semibold">{name}</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-muted">{c.ledger.pending}</span>
        </div>
        <p aria-hidden="true" className="text-center text-navy">↓</p>
        <div className="grid gap-1 rounded-control border border-navy p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold">{name}</span>
            <span className="rounded-full bg-navy px-2 py-0.5 text-[12px] font-semibold text-white">{c.ledger.active}</span>
          </div>
          <p className="text-[12px] text-muted">
            {c.ledger.number} <span className="font-semibold tabular-nums text-ink">ST-0001</span>
          </p>
          <p className="text-[12px] text-muted">{c.ledger.contract}</p>
        </div>
      </div>
    </Frame>
  );
}

const fmtDay = (d: string, lang: "ja" | "en") => {
  const date = new Date(`${d}T00:00:00+09:00`);
  const wd = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "ja-JP", { weekday: "short", timeZone: "Asia/Tokyo" }).format(date);
  const [, m, day] = d.split("-").map(Number);
  return lang === "en" ? `${wd} ${m}/${day}` : `${m}/${day}（${wd}）`;
};
const plus60 = (hm: string) => {
  const m = toMinutes(hm) + 60;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// ⑤ 【希望】の予定を押すと中身（時間・メモ・URL）が開く。URL は ⑥ をその日を選んだ状態で開く
function CalendarMock({ c, lang, name, candidates, onOpen }: { c: C; lang: "ja" | "en"; name: string; candidates: Candidate[]; onOpen: (day: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const ev = candidates.find((x) => x.day === open);
  return (
    <Frame title={c.cal.title}>
      <p className="mb-2 text-[12px] text-muted">{c.cal.tapHint}</p>
      <ul className="grid gap-2">
        {candidates.map((x) => (
          <li key={x.day} className="grid grid-cols-[72px_1fr] items-center gap-2">
            <span className="text-[13px] font-semibold tabular-nums">{fmtDay(x.day, lang)}</span>
            <button
              type="button"
              aria-expanded={open === x.day}
              onClick={() => setOpen(open === x.day ? null : x.day)}
              className={`rounded-control border-l-4 border-gold px-3 py-2 text-left text-[13px] hover:bg-line/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy ${open === x.day ? "bg-line/40" : "bg-subtle"}`}
            >
              {c.cal.desired}
              {name}｜{c.cal.lesson} <span className="tabular-nums">{x.from}–{x.to}</span>
            </button>
          </li>
        ))}
      </ul>
      {ev && (
        <div className="mt-3 grid gap-2 rounded-control border border-line p-3 text-[13px]">
          <p className="font-bold">
            {c.cal.desired}
            {name}｜{c.cal.lesson}
          </p>
          <p className="tabular-nums">
            {fmtDay(ev.day, lang)} {ev.from}–{ev.to}
          </p>
          <div>
            <p className="text-[12px] text-muted">{c.cal.notes}</p>
            <p>{c.cal.todo}</p>
          </div>
          <div>
            <p className="text-[12px] text-muted">{c.cal.url}</p>
            <button type="button" className="text-left text-navy underline" onClick={() => onOpen(ev.day)}>
              {c.cal.open}
            </button>
          </div>
          <button type="button" className="justify-self-end text-[12px] text-muted underline" onClick={() => setOpen(null)}>
            {c.cal.close}
          </button>
        </div>
      )}
      <p className="mt-3 text-[12px] text-muted">{c.cal.note}</p>
    </Frame>
  );
}

// ⑥ 日付を押す → 開始時刻をホイールで選ぶ → 確定 → 予定が【確定】1 件に整理される（ツアーの中だけ）
function ConfirmPlayground({ c, lang, name, candidates, day, setDay }: { c: C; lang: "ja" | "en"; name: string; candidates: Candidate[]; day: string | null; setDay: (d: string | null) => void }) {
  const [start, setStart] = useState("");
  const [done, setDone] = useState(false);
  const cand = candidates.find((x) => x.day === day) ?? null;
  const starts = useMemo(() => (cand ? startOptions(cand.from, cand.to, 60) : []), [cand]);
  useEffect(() => setDone(false), [day]);

  if (done && cand && start) {
    return (
      <Frame title={c.cal.title}>
        <p role="status" className="mb-3 text-[14px] font-semibold text-navy">
          {c.pick.confirmed(fmtDay(cand.day, lang), start, plus60(start))}
        </p>
        <ul className="grid gap-2">
          {candidates.map((x) => {
            const kept = x.day === cand.day;
            return (
              <li key={x.day} className={`grid grid-cols-[72px_1fr] items-center gap-2 ${kept ? "" : "opacity-50"}`}>
                <span className="text-[13px] font-semibold tabular-nums">{fmtDay(x.day, lang)}</span>
                <span className={`rounded-control border-l-4 px-3 py-2 text-[13px] ${kept ? "border-navy bg-navy text-white" : "border-gold bg-subtle line-through"}`}>
                  {kept ? c.cal.confirmed : c.cal.desired}
                  {name}｜{c.cal.lesson} <span className="tabular-nums">{kept ? `${start}–${plus60(start)}` : `${x.from}–${x.to}`}</span>
                  {!kept && <span className="sr-only">（{c.cal.removed}）</span>}
                </span>
              </li>
            );
          })}
        </ul>
        <button type="button" className={`${buttonSecondary} mt-4`} onClick={() => setDone(false)}>
          {c.pick.again}
        </button>
        <p className="mt-3 text-[12px] text-muted">{c.pick.simulated}</p>
      </Frame>
    );
  }

  return (
    <Frame title={c.pick.title}>
      <p id="tour-day-label" className="text-[12px] font-semibold text-muted">
        {c.pick.chooseDay}
      </p>
      <ul aria-labelledby="tour-day-label" className="mt-2 grid gap-2">
        {candidates.map((x) => (
          <li key={x.day}>
            <button
              type="button"
              aria-pressed={x.day === day}
              onClick={() => setDay(x.day)}
              className={`flex w-full items-center justify-between gap-2 rounded-control border px-3 py-2.5 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                x.day === day ? "border-navy bg-navy font-semibold text-white" : "border-navy/40 bg-card text-ink hover:bg-subtle"
              }`}
            >
              <span>{fmtDay(x.day, lang)}</span>
              <span className="tabular-nums">
                {x.from}〜{x.to}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid justify-items-center gap-2 border-t border-line pt-4">
        {cand ? (
          <>
            <p id="tour-start-label" className="text-[12px] font-semibold text-muted">
              {c.pick.chooseStart}
            </p>
            <TimeWheel id="tour-start" labelledBy="tour-start-label" options={starts} value={start} onChange={setStart} />
            {start && <p className="text-[15px] font-semibold tabular-nums">{c.pick.end(plus60(start))}</p>}
            <button type="button" className={`${buttonPrimary} w-full justify-center`} disabled={!start} onClick={() => setDone(true)}>
              {c.pick.confirm}
            </button>
          </>
        ) : (
          <p className="py-6 text-[13px] text-muted">{c.pick.hint}</p>
        )}
      </div>
      <p className="mt-3 text-[12px] text-muted">{c.pick.simulated}</p>
    </Frame>
  );
}

function ResultBox({ step, c, register, request }: { step: TourStepId; c: C; register: Outcome | null; request: Outcome | null }) {
  // 生徒の操作の結果を、その後のステップでも見えるようにする
  const o = step === "register" || step === "notify" || step === "approve" ? register : request;
  const fallback =
    step === "register" || step === "notify" || step === "approve" ? (
      <a className={buttonSecondary} href={withBasePath("/admin/students/")} {...newTab}>
        {c.action.students}
      </a>
    ) : (
      <a className={buttonSecondary} href={withBasePath("/admin/inquiries/?kind=lesson_request")} {...newTab}>
        {c.action.lessons}
      </a>
    );
  return (
    <div role="status" aria-live="polite" className="grid gap-2 rounded-control border border-line p-4">
      <p className="text-[12px] font-semibold text-muted">{c.result.title}</p>
      {!o && <div>{fallback}</div>}
      {o?.kind === "sending" && <p className="text-[14px]">{c.sending}</p>}
      {o?.kind === "demo" && (
        <>
          <p className="text-[14px]">{c.result.demo}</p>
          <div>{fallback}</div>
        </>
      )}
      {o?.kind === "error" && <p className="text-[14px]">{c.result.error}</p>}
      {o?.kind === "student" && (
        <>
          <p className="text-[14px] font-semibold">{c.result.sentStudent}</p>
          <div>
            <a className={buttonPrimary} href={studentDetail(o.studentId)} {...newTab}>
              {c.result.openStudent}
            </a>
          </div>
        </>
      )}
      {o?.kind === "request" && (
        <>
          <p className="text-[14px] font-semibold">{c.result.sentRequest(o.requestNo, o.matched)}</p>
          <div>
            <a className={buttonPrimary} href={requestDetail(o.requestId)} {...newTab}>
              {c.result.openRequest}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
