"use client";

// 管理画面「ツアー（体験）」: 生徒の画面（本物の公開フォームを iframe で）と管理人の画面を並べて、レッスン予約の流れを 1 ステップずつ見せる。
// - フォームの送信は iframe から postMessage で受け取り、ログイン中の管理人の権限で【テスト】として送る（サーバーが管理人かを確かめる）
// - デモ（ログインなし）では送らない
// - 終わったらテストデータを 1 回で削除できる（TestDataCard）
import { useCallback, useEffect, useRef, useState } from "react";
import { TOUR_RESULT, TOUR_SEND, type LessonSendResult } from "@/lib/lessons/api";
import { withBasePath } from "@/lib/paths";
import { useAdmin } from "../AdminContext";
import { sendPublicAsAdminTest } from "../supabase/client";
import { buttonPrimary, buttonSecondary, PageTitle } from "../ui";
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
  const frameRef = useRef<HTMLIFrameElement>(null);
  const keys = useRef(new Map<string, string>());
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 公開フォーム（iframe）からの送信を受け取って、管理人の権限で【テスト】として送る
  const handle = useCallback(
    async (payload: Record<string, unknown>, reply: (r: LessonSendResult) => void) => {
      const action = payload.action === "request" ? "request" : "register";
      if (typeof payload.name === "string" && payload.name.trim()) setName(payload.name.trim());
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
        reply(status === 200 ? "sent" : status === 429 ? "rate_limited" : status === 400 ? "invalid" : "error");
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
  const candidates: Candidate[] =
    request?.kind === "request" && request.candidates.length ? request.candidates : [3, 5, 7].map((n) => ({ day: jstDay(n), from: "10:00", to: "20:00" }));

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
          {(s.left === "calendar" || s.left === "calendarAfter") && <CalendarMock c={c} name={studentName} candidates={candidates} after={s.left === "calendarAfter"} />}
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

function CalendarMock({ c, name, candidates, after }: { c: C; name: string; candidates: Candidate[]; after: boolean }) {
  const fmt = (d: string) => {
    const [, m, day] = d.split("-").map(Number);
    return `${m}/${day}`;
  };
  return (
    <Frame title={c.cal.title}>
      <ul className="grid gap-2">
        {candidates.map((x, i) => {
          const kept = after && i === 0;
          const gone = after && i !== 0;
          return (
            <li key={x.day} className={`grid grid-cols-[48px_1fr] items-center gap-3 ${gone ? "opacity-50" : ""}`}>
              <span className="text-[13px] font-semibold tabular-nums">{fmt(x.day)}</span>
              <span className={`rounded-control border-l-4 px-3 py-2 text-[13px] ${kept ? "border-navy bg-navy text-white" : "border-gold bg-subtle"} ${gone ? "line-through" : ""}`}>
                {kept ? `${c.cal.confirmed}${name}｜${c.cal.lesson} 18:00–19:00` : `${c.cal.desired}${name}｜${c.cal.lesson} ${x.from}–${x.to}`}
                {gone && <span className="sr-only">（{c.cal.removed}）</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[12px] text-muted">{c.cal.note}</p>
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
      <a className={buttonSecondary} href={withBasePath("/admin/lessons/")} {...newTab}>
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
