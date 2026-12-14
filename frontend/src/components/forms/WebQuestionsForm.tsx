"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCards, FieldError, Opt, RadioCards, Req, TextField, inputClass, showHeading } from "@/components/forms/FormParts";
import { pagePaths } from "@/data/site";
import {
  readDemoKey,
  readQuestionsKey,
  summarizeWqAnswers,
  webQuestionsCopy,
  wqAccount,
  wqAddDays,
  wqAddress,
  wqAdvice,
  wqAnswersFromDraft,
  wqBooking,
  wqDemoAnswers,
  wqDomainStatus,
  wqDraftFromAnswers,
  wqEmptyDraft,
  wqFormTo,
  wqHighlights,
  wqLimits,
  wqLogo,
  wqMainActions,
  wqMethods,
  wqPageText,
  wqPeriods,
  wqPhotos,
  wqShowHide,
  wqSns,
  wqStaleSlots,
  wqToday,
  wqYesNoUndecided,
  type WqDemoKey,
  type WqDraft,
} from "@/data/webQuestions";
import { localizedPath } from "@/lib/i18n";
import { isPreview } from "@/lib/paths";
import { loadWebQuestions, saveWebQuestions, type WebQuestionsLoaded } from "@/lib/orders/submit";

// 事前の質問フォーム（docs/web-business/12-questionnaire.md・決定 0018）。
// - 合言葉は URL のハッシュ（#t=…）から読み、すぐに history.replaceState でアドレスバーから消す。
//   再読み込みに備えて、このタブの中だけ（sessionStorage）に持つ。解析・ログには送らない
// - 状態: 読み込み中・リンクが無い／違う・期限切れ・回数制限・未接続・通信の失敗・回答前・回答済み（直せる／読むだけ）・送信の成功と失敗
// - 確認用ビルド（プレビュー）では #t=demo・demo-answered・demo-readonly・demo-closed で見本を出す（送信しても保存しない）
// - 有料の更新サポートには触れない [提案]

const KEY_STORE = "straura-web-questions";

type Phase =
  | { kind: "loading" }
  | { kind: "noLink" | "badLink" | "closed" | "rateLimited" | "error" | "notConnected" }
  | { kind: "ready"; data: WebQuestionsLoaded };

function demoLoaded(k: WqDemoKey, today: string): Phase {
  if (k === "demo-closed") return { kind: "closed" };
  const answered = k !== "demo";
  return {
    kind: "ready",
    data: {
      receipt: "SN-000000-DEMO0",
      answered,
      answers: answered ? (wqDemoAnswers(today) as unknown as Record<string, unknown>) : null,
      editable: k !== "demo-readonly",
      answeredAt: answered ? new Date().toISOString() : null,
      updatedAt: answered ? new Date().toISOString() : null,
      version: answered ? 1 : 0,
    },
  };
}

const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default function WebQuestionsForm() {
  const t = webQuestionsCopy();
  const labels = { required: t.required, optional: t.optional };
  const [today] = useState(wqToday);
  const lastDay = wqAddDays(today, wqLimits.slotDaysAhead);

  const keyRef = useRef<string | null>(null);
  const [demo, setDemo] = useState<WqDemoKey | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [draft, setDraft] = useState<WqDraft>(wqEmptyDraft);
  const [editing, setEditing] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const key = keyRef.current;
    if (!key) return;
    setPhase({ kind: "loading" });
    const r = await loadWebQuestions(key);
    if (r.status === "ok") {
      const data: WebQuestionsLoaded = { receipt: r.receipt, answered: r.answered, answers: r.answers, editable: r.editable, answeredAt: r.answeredAt, updatedAt: r.updatedAt, version: r.version };
      setPhase({ kind: "ready", data });
      setDraft(data.answers ? wqDraftFromAnswers(data.answers) : wqEmptyDraft());
      setEditing(!data.answered && data.editable);
      return;
    }
    if (r.status === "invalid_token") {
      try {
        sessionStorage.removeItem(KEY_STORE);
      } catch {
        // 何もしない
      }
      setPhase({ kind: "badLink" });
    } else if (r.status === "closed") setPhase({ kind: "closed" });
    else if (r.status === "rate_limited") setPhase({ kind: "rateLimited" });
    else if (r.status === "not_connected") setPhase({ kind: "notConnected" });
    else setPhase({ kind: "error" });
  }, []);

  // 合言葉を読み、アドレスバーから消す（共有・スクリーンショット・ブラウザの履歴に残さない）
  useEffect(() => {
    const hash = window.location.hash;
    let key: string | null = null;
    let demoKey: WqDemoKey | null = null;
    if (hash) {
      demoKey = isPreview ? readDemoKey(hash) : null;
      key = readQuestionsKey(hash);
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
    if (demoKey) {
      setDemo(demoKey);
      const p = demoLoaded(demoKey, today);
      setPhase(p);
      if (p.kind === "ready") {
        setDraft(p.data.answers ? wqDraftFromAnswers(p.data.answers) : wqEmptyDraft());
        setEditing(!p.data.answered && p.data.editable);
      }
      return;
    }
    try {
      if (key) sessionStorage.setItem(KEY_STORE, key);
      else if (!hash) key = sessionStorage.getItem(KEY_STORE);
    } catch {
      // 保存できない端末では、再読み込みのときにもう一度リンクから開いてもらう
    }
    if (!key) {
      setPhase({ kind: hash ? "badLink" : "noLink" });
      return;
    }
    keyRef.current = key;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof WqDraft>(k: K, v: WqDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const built = wqAnswersFromDraft(draft, today, t);
  const err = (id: string) => (showErrors ? built.errors[id] : undefined);
  const stale = wqStaleSlots(draft, today);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || phase.kind !== "ready") return;
    setSendError(null);
    if (!built.answers) {
      setShowErrors(true);
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='true']")?.scrollIntoView({ block: "center" }));
      return;
    }
    const answers = built.answers;
    const wasAnswered = phase.data.answered;
    setSending(true);
    const r = demo
      ? { status: "saved" as const, answeredAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: phase.data.version + 1 }
      : await saveWebQuestions(keyRef.current ?? "", answers);
    setSending(false);
    if (r.status === "saved") {
      setPhase({ kind: "ready", data: { ...phase.data, answered: true, answers: answers as unknown as Record<string, unknown>, answeredAt: r.answeredAt, updatedAt: r.updatedAt, version: r.version } });
      setEditing(false);
      setShowErrors(false);
      setSaved(wasAnswered ? t.savedAgain : t.saved);
      requestAnimationFrame(() => showHeading(headingRef.current));
      return;
    }
    if (r.status === "locked") {
      setPhase({ kind: "ready", data: { ...phase.data, editable: false } });
      setEditing(false);
      setSendError(t.errors.locked);
    } else if (r.status === "invalid") setSendError(t.errors.invalid);
    else if (r.status === "invalid_token") setPhase({ kind: "badLink" });
    else if (r.status === "closed") setPhase({ kind: "closed" });
    else if (r.status === "rate_limited") setSendError(t.state.rateLimited);
    else setSendError(t.errors.send);
  }

  const contactLink = (
    <Link href={localizedPath("ja", pagePaths.contact)} className="text-navy underline">
      {t.state.contact}
    </Link>
  );
  const notice = (text: string, extra?: React.ReactNode) => (
    <div className="mx-auto grid max-w-content gap-3 rounded-card border border-navy bg-subtle p-6 text-[15px]" role="status">
      <p className="font-bold">{text}</p>
      {extra}
    </div>
  );

  if (phase.kind === "loading") return notice(t.state.loading);
  if (phase.kind === "noLink") return notice(t.state.noLink, <p className="text-[14px]">{contactLink}</p>);
  if (phase.kind === "badLink") return notice(t.state.badLink, <p className="text-[14px]">{contactLink}</p>);
  if (phase.kind === "closed") return notice(t.state.closed, <p className="text-[14px]">{contactLink}</p>);
  if (phase.kind === "rateLimited") return notice(t.state.rateLimited);
  if (phase.kind === "notConnected") return notice(t.state.notConnected, <p className="text-[14px]">{contactLink}</p>);
  if (phase.kind === "error")
    return notice(
      t.state.error,
      <p>
        <button type="button" onClick={() => void load()} className="rounded-button border border-navy bg-card px-4 py-2 text-[14px] text-navy hover:bg-subtle">
          {t.state.retry}
        </button>
      </p>,
    );

  if (phase.kind !== "ready") return null;
  const data = phase.data;
  const header = (
    <div className="grid gap-2 rounded-card border border-line bg-card p-5 text-[14px]">
      <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-[15px] font-bold md:scroll-mt-40">
        {data.receipt ? t.receipt(data.receipt) : t.title}
      </h2>
      {data.answeredAt && <p className="text-muted">{t.answeredAt(fmtDateTime(data.updatedAt ?? data.answeredAt))}</p>}
      {demo && <p className="text-[13px] font-bold">{t.demoNote}</p>}
      {/* 固定の注意（入力欄の近くに常に出す） */}
      <p role="note" className="rounded-control border border-navy bg-subtle p-3 text-[13px] font-bold">
        {t.noSecrets}
      </p>
    </div>
  );
  const messages = (
    <>
      {saved && (
        <p role="status" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
          {saved}
        </p>
      )}
      {sendError && (
        <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
          {sendError}
        </p>
      )}
    </>
  );

  // ── 回答済み（読む・直す） ──
  if (!editing) {
    return (
      <div className="mx-auto grid max-w-content gap-5">
        {header}
        {messages}
        {data.answered ? (
          <>
            <p className="text-[14px] leading-relaxed">{data.editable ? t.answeredEditable : t.readOnly}</p>
            {summarizeWqAnswers(data.answers, t).map((s) => (
              <section key={s.section} className="rounded-card border border-line bg-card p-5" aria-label={s.section}>
                <h3 className="text-[14px] font-bold">{s.section}</h3>
                <dl className="mt-2 grid text-[14px]">
                  {s.rows.map(([k, v], i) => (
                    <div key={`${k}-${i}`} className="grid gap-1 border-b border-line py-2 last:border-b-0 sm:grid-cols-[200px_1fr]">
                      <dt className="text-muted">{k}</dt>
                      <dd className="whitespace-pre-wrap break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            {data.editable && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSaved(null);
                    setSendError(null);
                    setDraft(wqDraftFromAnswers(data.answers));
                    setEditing(true);
                  }}
                  className="rounded-button border border-navy bg-card px-5 py-3 text-[15px] text-navy hover:bg-subtle"
                >
                  {t.edit}
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="text-[14px] leading-relaxed">{t.readOnly}</p>
        )}
      </div>
    );
  }

  // ── 入力 ──
  const section = "grid min-w-0 gap-5 rounded-card border border-line bg-card p-5 sm:p-6";
  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-content gap-6">
      {header}

      {/* ヒアリングの日時 */}
      <section className={section} aria-labelledby="wq-s-hearing">
        <h2 id="wq-s-hearing" className="text-[15px] font-bold">
          {t.sections.hearing}
        </h2>
        {stale.length > 0 && (
          <p role="alert" data-error="true" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
            ⚠ {t.hearing.past}
          </p>
        )}
        <fieldset className="grid min-w-0 gap-3">
          <legend className="text-[15px] font-bold">
            {t.hearing.slots} <Req t={t.required} />
          </legend>
          <p className="text-[12px] text-muted">{t.hearing.slotsHelp(wqLimits.slotDaysAhead)}</p>
          {draft.slots.map((s, i) => {
            const id = `wq-slot-${i}`;
            const e = err(id) || (stale.includes(i) ? t.hearing.past : undefined);
            return (
              <div key={i} className="grid min-w-0 gap-2 rounded-control border border-line p-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor={`${id}-date`} className="text-[13px] font-bold">
                    {t.hearing.date(i + 1)}
                  </label>
                  <input
                    id={`${id}-date`}
                    type="date"
                    min={today}
                    max={lastDay}
                    value={s.date}
                    aria-invalid={!!e}
                    aria-describedby={e ? `err-${id}` : undefined}
                    onChange={(ev) => set("slots", draft.slots.map((x, j) => (j === i ? { ...x, date: ev.target.value } : x)))}
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`${id}-period`} className="text-[13px] font-bold">
                    {t.hearing.period(i + 1)}
                  </label>
                  <select
                    id={`${id}-period`}
                    value={s.period}
                    aria-invalid={!!e}
                    onChange={(ev) => set("slots", draft.slots.map((x, j) => (j === i ? { ...x, period: ev.target.value as WqDraft["slots"][number]["period"] } : x)))}
                    className={`${inputClass} mt-1`}
                  >
                    <option value="">—</option>
                    {wqPeriods.map((p) => (
                      <option key={p} value={p}>
                        {t.hearing.periods[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <FieldError id={`err-${id}`} text={e} />
                  {draft.slots.length > 1 && (
                    <button type="button" onClick={() => set("slots", draft.slots.filter((_, j) => j !== i))} className="mt-1 text-[13px] text-navy underline">
                      {t.hearing.remove}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {draft.slots.length < wqLimits.slotsMax && (
            <div>
              <button type="button" onClick={() => set("slots", [...draft.slots, { date: "", period: "" }])} className="rounded-button border border-navy bg-card px-4 py-2 text-[14px] text-navy hover:bg-subtle">
                {t.hearing.add}
              </button>
            </div>
          )}
        </fieldset>
        <RadioCards name="wq-method" legend={t.hearing.method} options={wqMethods.map((v) => ({ value: v, label: t.hearing.methods[v] }))} value={draft.method || null} onChange={(v) => set("method", v)} labels={labels} required error={err("wq-method")} columns="grid-cols-2" />
      </section>

      {/* サイトについて */}
      <section className={section} aria-labelledby="wq-s-site">
        <h2 id="wq-s-site" className="text-[15px] font-bold">
          {t.sections.site}
        </h2>
        <div className="min-w-0">
          {!draft.sameAsBusiness && <TextField id="wq-site-name" label={t.site.name} value={draft.siteName} onChange={(v) => set("siteName", v)} labels={labels} help={t.site.nameHelp} maxLength={wqLimits.siteName} error={err("wq-site-name")} />}
          {draft.sameAsBusiness && (
            <p className="text-[14px] font-bold">
              {t.site.name} <Opt t={t.optional} />
            </p>
          )}
          <label className="mt-2 flex items-start gap-2 text-[14px]">
            <input type="checkbox" checked={draft.sameAsBusiness} onChange={(e) => set("sameAsBusiness", e.target.checked)} className="mt-1 h-4 w-4 accent-navy" />
            <span>{t.site.sameAsBusiness}</span>
          </label>
        </div>
        <TextField id="wq-audience" label={t.site.audience} value={draft.audience} onChange={(v) => set("audience", v)} required labels={labels} placeholder={t.site.audiencePlaceholder} maxLength={wqLimits.audience} error={err("wq-audience")} />
        <RadioCards name="wq-main-action" legend={t.site.mainAction} options={wqMainActions.map((v) => ({ value: v, label: t.site.mainActions[v] }))} value={draft.mainAction || null} onChange={(v) => set("mainAction", v)} labels={labels} required error={err("wq-main-action")} columns="grid-cols-1 sm:grid-cols-3" />
      </section>

      {/* ページごとの文章 */}
      <section className={section} aria-labelledby="wq-s-pages">
        <h2 id="wq-s-pages" className="text-[15px] font-bold">
          {t.sections.pages}
        </h2>
        <fieldset className="grid min-w-0 gap-3">
          <legend className="text-[15px] font-bold">
            {t.pages.legend} <Req t={t.required} />
          </legend>
          <p className="text-[12px] text-muted">{t.pages.help}</p>
          {draft.pages.map((p, i) => {
            const id = `wq-page-${i}`;
            const e = err(id);
            return (
              <div key={i} className="grid min-w-0 gap-2 rounded-control border border-line p-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor={`${id}-title`} className="text-[13px] font-bold">
                    {t.pages.title(i + 1)}
                  </label>
                  <input
                    id={`${id}-title`}
                    value={p.title}
                    maxLength={wqLimits.pageTitle}
                    aria-invalid={!!e}
                    aria-describedby={e ? `err-${id}` : undefined}
                    onChange={(ev) => set("pages", draft.pages.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))}
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`${id}-text`} className="text-[13px] font-bold">
                    {t.pages.text(i + 1)}
                  </label>
                  <select
                    id={`${id}-text`}
                    value={p.text}
                    aria-invalid={!!e}
                    onChange={(ev) => set("pages", draft.pages.map((x, j) => (j === i ? { ...x, text: ev.target.value as WqDraft["pages"][number]["text"] } : x)))}
                    className={`${inputClass} mt-1`}
                  >
                    <option value="">—</option>
                    {wqPageText.map((v) => (
                      <option key={v} value={v}>
                        {t.pages.texts[v]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <FieldError id={`err-${id}`} text={e} />
                  {draft.pages.length > 1 && (
                    <button type="button" onClick={() => set("pages", draft.pages.filter((_, j) => j !== i))} className="mt-1 text-[13px] text-navy underline">
                      {t.pages.remove}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {draft.pages.length < wqLimits.pagesMax && (
            <div>
              <button type="button" onClick={() => set("pages", [...draft.pages, { title: "", text: "" }])} className="rounded-button border border-navy bg-card px-4 py-2 text-[14px] text-navy hover:bg-subtle">
                {t.pages.add}
              </button>
            </div>
          )}
        </fieldset>
      </section>

      {/* サイトに載せる連絡先（載せるかどうかだけ） */}
      <section className={section} aria-labelledby="wq-s-contact" data-error={err("wq-contact") ? "true" : undefined}>
        <h2 id="wq-s-contact" className="text-[15px] font-bold">
          {t.sections.contact} <Req t={t.required} />
        </h2>
        <p className="text-[13px] text-muted">{t.publicContact.help}</p>
        <RadioCards name="wq-pc-email" legend={t.publicContact.email} options={wqShowHide.map((v) => ({ value: v, label: t.publicContact.showHide[v] }))} value={draft.pcEmail || null} onChange={(v) => set("pcEmail", v)} labels={labels} required columns="grid-cols-2" />
        <RadioCards name="wq-pc-phone" legend={t.publicContact.phone} options={wqShowHide.map((v) => ({ value: v, label: t.publicContact.showHide[v] }))} value={draft.pcPhone || null} onChange={(v) => set("pcPhone", v)} labels={labels} required columns="grid-cols-2" />
        <RadioCards name="wq-pc-address" legend={t.publicContact.address} options={wqAddress.map((v) => ({ value: v, label: t.publicContact.addresses[v] }))} value={draft.pcAddress || null} onChange={(v) => set("pcAddress", v)} labels={labels} required columns="grid-cols-1 sm:grid-cols-3" />
        <FieldError id="err-wq-contact" text={err("wq-contact")} />
      </section>

      {/* 載せる内容 */}
      <section className={section} aria-labelledby="wq-s-content">
        <h2 id="wq-s-content" className="text-[15px] font-bold">
          {t.sections.content}
        </h2>
        <RadioCards name="wq-hours" legend={t.content.showHours} options={wqYesNoUndecided.map((v) => ({ value: v, label: t.content.yesNo[v] }))} value={draft.showHours || null} onChange={(v) => set("showHours", v)} labels={labels} columns="grid-cols-1 sm:grid-cols-3" />
        <RadioCards name="wq-prices" legend={t.content.showPrices} options={wqYesNoUndecided.map((v) => ({ value: v, label: t.content.yesNo[v] }))} value={draft.showPrices || null} onChange={(v) => set("showPrices", v)} labels={labels} columns="grid-cols-1 sm:grid-cols-3" />
        <CheckCards name="wq-highlights" legend={t.content.highlights} options={wqHighlights.map((v) => ({ value: v, label: t.content.highlightOptions[v] }))} values={draft.highlights} onChange={(v) => set("highlights", v)} labels={labels} columns="grid-cols-2" />
      </section>

      {/* ロゴ・写真・色 */}
      <section className={section} aria-labelledby="wq-s-look">
        <h2 id="wq-s-look" className="text-[15px] font-bold">
          {t.sections.look}
        </h2>
        <div>
          <RadioCards name="wq-logo" legend={t.look.logo} options={wqLogo.map((v) => ({ value: v, label: t.look.logos[v] }))} value={draft.logo || null} onChange={(v) => set("logo", v)} labels={labels} required error={err("wq-logo")} columns="grid-cols-1 sm:grid-cols-3" />
          {draft.logo === "want" && <p className="mt-2 text-[13px] text-muted">{t.look.logoNote}</p>}
        </div>
        <div>
          <RadioCards name="wq-photos" legend={t.look.photos} options={wqPhotos.map((v) => ({ value: v, label: t.look.photoOptions[v] }))} value={draft.photosOwn || null} onChange={(v) => set("photosOwn", v)} labels={labels} required error={err("wq-photos")} columns="grid-cols-1 sm:grid-cols-3" />
          <label className="mt-3 flex items-start gap-2 text-[14px]">
            <input type="checkbox" checked={draft.faces} onChange={(e) => set("faces", e.target.checked)} className="mt-1 h-4 w-4 accent-navy" />
            <span>{t.look.faces}</span>
          </label>
        </div>
        <div>
          <RadioCards
            name="wq-accent-mode"
            legend={t.look.accent}
            options={[
              { value: "default" as const, label: t.look.accentDefault },
              { value: "custom" as const, label: t.look.accentCustom },
            ]}
            value={draft.accentMode || null}
            onChange={(v) => set("accentMode", v)}
            labels={labels}
            columns="grid-cols-1 sm:grid-cols-2"
          />
          {draft.accentMode === "custom" && (
            <div className="mt-3">
              <TextField id="wq-accent" label={t.look.accentCustom} value={draft.accentText} onChange={(v) => set("accentText", v)} required labels={labels} placeholder={t.look.accentPlaceholder} maxLength={wqLimits.accent} error={err("wq-accent")} />
            </div>
          )}
        </div>
      </section>

      {/* 予約・SNS・フォーム */}
      <section className={section} aria-labelledby="wq-s-features">
        <h2 id="wq-s-features" className="text-[15px] font-bold">
          {t.sections.features}
        </h2>
        <div>
          <RadioCards name="wq-booking" legend={t.features.booking} options={wqBooking.map((v) => ({ value: v, label: t.features.bookings[v] }))} value={draft.booking || null} onChange={(v) => set("booking", v)} labels={labels} required error={err("wq-booking")} columns="grid-cols-1" />
          {draft.booking === "custom" && <p className="mt-2 text-[13px] text-muted">{t.features.customNote}</p>}
        </div>
        <CheckCards name="wq-sns" legend={t.features.sns} options={wqSns.map((v) => ({ value: v, label: t.features.snsOptions[v] }))} values={draft.sns} onChange={(v) => set("sns", v)} labels={labels} columns="grid-cols-2 sm:grid-cols-4" />
        <RadioCards name="wq-form-to" legend={t.features.formTo} options={wqFormTo.map((v) => ({ value: v, label: t.features.formTos[v] }))} value={draft.formTo || null} onChange={(v) => set("formTo", v)} labels={labels} columns="grid-cols-1" />
      </section>

      {/* ドメインとアカウント */}
      <section className={section} aria-labelledby="wq-s-domain">
        <h2 id="wq-s-domain" className="text-[15px] font-bold">
          {t.sections.domain}
        </h2>
        <RadioCards name="wq-domain" legend={t.domain.status} options={wqDomainStatus.map((v) => ({ value: v, label: t.domain.statuses[v] }))} value={draft.domainStatus || null} onChange={(v) => set("domainStatus", v)} labels={labels} required error={err("wq-domain")} columns="grid-cols-1 sm:grid-cols-3" />
        {(draft.domainStatus === "have" || draft.domainStatus === "new") && (
          <TextField id="wq-domain-name" label={t.domain.name} value={draft.domainName} onChange={(v) => set("domainName", v)} labels={labels} help={t.domain.nameHelp} placeholder="example.jp" maxLength={wqLimits.domain} inputMode="url" autoComplete="off" error={err("wq-domain-name")} />
        )}
        <div data-error={err("wq-accounts") ? "true" : undefined} className="grid gap-4">
          <p className="text-[13px] text-muted">{t.domain.accountsHelp}</p>
          <RadioCards name="wq-github" legend={t.domain.github} options={wqAccount.map((v) => ({ value: v, label: t.domain.accounts[v] }))} value={draft.github || null} onChange={(v) => set("github", v)} labels={labels} required columns="grid-cols-1 sm:grid-cols-3" />
          <RadioCards name="wq-cloudflare" legend={t.domain.cloudflare} options={wqAccount.map((v) => ({ value: v, label: t.domain.accounts[v] }))} value={draft.cloudflare || null} onChange={(v) => set("cloudflare", v)} labels={labels} required columns="grid-cols-1 sm:grid-cols-3" />
          <FieldError id="err-wq-accounts" text={err("wq-accounts")} />
        </div>
      </section>

      {/* 公開後のアドバイス */}
      <section className={section} aria-labelledby="wq-s-advice">
        <h2 id="wq-s-advice" className="text-[15px] font-bold">
          {t.sections.advice}
        </h2>
        <RadioCards name="wq-advice" legend={t.advice.method} options={wqAdvice.map((v) => ({ value: v, label: t.advice.methods[v] }))} value={draft.adviceMethod || null} onChange={(v) => set("adviceMethod", v)} labels={labels} columns="grid-cols-1 sm:grid-cols-3" />
        {draft.adviceMethod === "inperson" && (
          <TextField id="wq-advice-area" label={t.advice.area} value={draft.adviceArea} onChange={(v) => set("adviceArea", v)} labels={labels} placeholder={t.advice.areaPlaceholder} maxLength={wqLimits.adviceArea} error={err("wq-advice-area")} />
        )}
      </section>

      {/* そのほか */}
      <section className={section} aria-labelledby="wq-s-notes">
        <h2 id="wq-s-notes" className="text-[15px] font-bold">
          {t.sections.notes}
        </h2>
        <div className="min-w-0">
          <label htmlFor="wq-notes" className="text-[14px] font-bold">
            {t.notes.label} <Opt t={t.optional} />
          </label>
          <p id="help-wq-notes" className="mt-1 text-[12px] text-muted">
            {t.notes.help}
          </p>
          <textarea id="wq-notes" rows={4} maxLength={wqLimits.notes} value={draft.notes} aria-describedby="help-wq-notes" onChange={(e) => set("notes", e.target.value)} className={`${inputClass} mt-2`} />
        </div>
      </section>

      {showErrors && !built.answers && (
        <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
          {t.errors.fix}
        </p>
      )}
      {messages}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={sending} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
          {sending ? t.sending : data.answered ? t.update : t.submit}
        </button>
      </div>
    </form>
  );
}
