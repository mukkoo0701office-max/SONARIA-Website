"use client";

// 管理画面「顧問・広告枠」。Web・AI 顧問・更新サポート・楽譜ページの広告枠（広告枠だけの契約）の一覧と詳細、料金と受付、広告枠の中身と表示回数
// - 契約の状態（申込・有効・支払いの失敗・解約）は Stripe の通知で自動で変わる。ここで手で変えるのは
//   料金・受付・払い方の変更の予約・広告の確認（合格・不合格）・月の終わりで止める予約・広告の中身と停止だけ（手で変える操作は最小限: claude-hub #175）
// - 広告枠だけの契約（2026-12-14 決定 0019）: 申込と同時に支払い済み → ここで合格（advisory-admin の ad_approve）なら掲載、不合格（ad_reject）なら
//   Stripe の定期の支払いをすぐ止める。返金はこの画面ではしない（向山さんが Stripe の画面で行う）。顧問に付ける広告枠はもう作らない
// - 事業者名・メールは管理画面だけで使う
// 設計: docs/payments/ADVISORY_DESIGN.md、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import { useMemo, useState } from "react";
import { categoryDefs } from "@/data/scores/categories";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate, fmtMoney, fmtNumber } from "../i18n";
import { advisoryErrorCode } from "../supabase/advisoryRepo";
import type { AdPlacement, AdvisoryContract, AdvisoryDetail, AdvisoryPlan, AdvisoryService, AdvisoryStatus } from "../types";
import { Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, Field, inputClass, LoadState, Modal, PageTitle, Segmented } from "../ui";
import type { Tone } from "../theme";

type Tab = "contracts" | "settings" | "ads";

/** ログイン中だけ使える保存先。操作はすべて try の中で呼ぶので、未接続なら失敗として出す */
function useRepo() {
  const { repo } = useAdmin();
  return () => {
    if (!repo) throw new Error("not_connected");
    return repo;
  };
}
const PLANS: AdvisoryPlan[] = ["monthly", "semiannual", "annual"];
type Where = "accept" | "price" | "config" | "supportAccept" | "supportPrice" | "supportConfig" | "adAccept" | "adPrice";
const statusTone: Record<AdvisoryStatus, Tone> = { applied: "info", active: "good", payment_failed: "warn", cancelled: "neutral", abandoned: "neutral" };
const adTone: Record<AdPlacement["status"], Tone> = { pending: "info", active: "good", paused: "warn", stopped: "neutral" };
const serviceTone: Record<AdvisoryService, Tone> = { advisory: "neutral", support: "info", ad: "navy" };
const reviewTone: Record<NonNullable<AdPlacement["reviewStatus"]>, Tone> = { waiting: "warn", approved: "good", rejected: "danger" };
/** 広告枠だけの契約の枠（審査あり）か。顧問のオプションの枠は reviewStatus が無い */
const isAdOnly = (a: AdPlacement) => a.reviewStatus !== undefined;

export default function AdvisoryView() {
  const { t: all } = useAdmin();
  const t = all.advisory;
  const [tab, setTab] = useState<Tab>("contracts");
  return (
    <>
      <PageTitle title={t.title} lead={t.lead} />
      <div className="mb-5">
        <Segmented<Tab> label={t.title} value={tab} onChange={setTab} options={(["contracts", "settings", "ads"] as const).map((v) => ({ value: v, label: t.tabs[v] }))} />
      </div>
      {tab === "contracts" && <Contracts />}
      {tab === "settings" && <Settings />}
      {tab === "ads" && <Stats />}
    </>
  );
}

/** 分野の名前（楽譜ライブラリの分類） */
function useCategoryName() {
  const { locale } = useAdmin();
  return (id: string) => categoryDefs.find((c) => c.id === id)?.name[locale] ?? id;
}

function Contracts() {
  const { t: all, locale } = useAdmin();
  const t = all.advisory;
  const data = useAdminData((r) => r.listAdvisory());
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(() => (data.data ?? []).filter((c) => filter === "all" || ["applied", "active", "payment_failed"].includes(c.status)), [data.data, filter]);
  return (
    <Card>
      <div className="mb-4">
        <Segmented<"open" | "all"> label={t.tabs.contracts} value={filter} onChange={setFilter} options={[{ value: "open", label: t.filters.open }, { value: "all", label: t.filters.all }]} />
      </div>
      <LoadState status={data.status} empty={list.length === 0} onRetry={data.reload}>
        {list.length === 0 ? (
          <p className="text-[13px] text-muted">{t.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                    <span className="break-all">{c.businessName}</span>
                    <Badge tone={serviceTone[c.service]}>{t.service[c.service]}</Badge>
                    <Badge tone={statusTone[c.status]}>{t.status[c.status]}</Badge>
                    {c.isTest && <Badge>{t.test}</Badge>}
                    {c.adReview > 0 && <Badge tone="warn">{t.adReviewBadge(c.adReview)}</Badge>}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {c.contractNo}{t.sep}{t.plans[c.plan]} {fmtMoney(c.amount, locale)}
                    {c.periodEnd && c.status !== "cancelled" && `${t.sep}${t.nextRenewal} ${fmtDate(c.periodEnd, locale)}`}
                    {c.cancelReason && `${t.sep}${t.cancelReason[c.cancelReason]}`}
                  </p>
                  {c.pendingPlan && c.pendingAmount != null && <p className="mt-1 text-[12px]">{t.pending(t.plans[c.pendingPlan], fmtMoney(c.pendingAmount, locale))}</p>}
                  {c.opsFailed > 0 && (
                    <p className="mt-1">
                      <Badge tone="danger">{t.opsFailed(c.opsFailed)}</Badge>
                    </p>
                  )}
                </div>
                <button type="button" className={buttonSecondary} onClick={() => setOpenId(c.id)}>
                  {t.open}
                </button>
              </li>
            ))}
          </ul>
        )}
      </LoadState>
      {openId && <Detail id={openId} onClose={() => setOpenId(null)} onChanged={data.reload} />}
    </Card>
  );
}

function Detail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { t: all, locale } = useAdmin();
  const need = useRepo();
  const t = all.advisory;
  const catName = useCategoryName();
  const d = useAdminData((r) => r.getAdvisory(id), [id]);
  const detail: AdvisoryDetail | undefined = d.data;
  const [plan, setPlan] = useState<AdvisoryPlan>("annual");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: Tone; text: string } | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      d.reload();
      onChanged();
    } catch (e) {
      setMsg({ tone: "danger", text: t.errors[advisoryErrorCode(e) as keyof typeof t.errors] ?? t.errors.generic });
    } finally {
      setBusy(false);
    }
  };
  const c: AdvisoryContract | undefined = d.data?.contract;
  // 今の払い方は選べない。選んだ値が今の払い方と同じなら（読み込み前の初期値など）、候補の先頭を使う
  const choices = PLANS.filter((p) => p !== c?.plan);
  const target = choices.includes(plan) ? plan : choices[0];

  return (
    <Modal open title={t.detail.title} onClose={onClose}>
      <LoadState status={d.status} onRetry={d.reload}>
        {c && d.data && (
          <div className="grid gap-5 text-[13px]">
            <section>
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                <span className="break-all">{c.businessName}</span>
                <Badge tone={serviceTone[c.service]}>{t.service[c.service]}</Badge>
                <Badge tone={statusTone[c.status]}>{t.status[c.status]}</Badge>
              </p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt className="text-muted">{t.detail.contact}</dt>
                <dd className="break-all">{c.contactName}{t.sep}{c.email}</dd>
                <dt className="text-muted">{t.perPeriod(t.plans[c.plan])}</dt>
                <dd>{fmtMoney(c.amount, locale)}</dd>
                {c.periodEnd && (
                  <>
                    <dt className="text-muted">{t.nextRenewal}</dt>
                    <dd>{fmtDate(c.periodEnd, locale)}</dd>
                  </>
                )}
                {c.minUntil && (
                  <>
                    <dt className="text-muted">{t.minUntil}</dt>
                    <dd>{fmtDate(c.minUntil, locale)}</dd>
                  </>
                )}
                {c.cancelAt && (
                  <>
                    <dt className="text-muted">{t.cancelAt}</dt>
                    <dd>{fmtDate(c.cancelAt, locale)}</dd>
                  </>
                )}
              </dl>
              {c.pendingPlan && c.pendingAmount != null && <p className="mt-2">{t.pending(t.plans[c.pendingPlan], fmtMoney(c.pendingAmount, locale))}</p>}
            </section>

            {msg && (
              <p role="alert">
                <Badge tone={msg.tone}>{msg.text}</Badge>
              </p>
            )}

            {/* 払い方の変更と広告枠は顧問だけ。更新サポートは月払いだけで、広告枠も付かない */}
            {c.status === "active" && c.service === "advisory" && (
              <section className="rounded-control border border-line p-3">
                <h3 className="font-bold">{t.switchPlan.title}</h3>
                <p className="mt-1 text-[12px] text-muted">{t.switchPlan.help}</p>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <Field label={t.switchPlan.to} htmlFor="adv-switch">
                    <select id="adv-switch" className={inputClass} value={target} onChange={(e) => setPlan(e.target.value as AdvisoryPlan)}>
                      {choices.map((p) => (
                        <option key={p} value={p}>
                          {t.plans[p]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <button type="button" disabled={busy || !target} className={buttonPrimary} onClick={() => run(async () => {
                    await need().switchAdvisoryPlan(c.id, target);
                    setMsg({ tone: "good", text: t.switchPlan.done });
                  })}>
                    {t.switchPlan.submit}
                  </button>
                </div>
              </section>
            )}

            {/* 顧問・広告枠だけの契約の広告枠。更新サポートには付かない */}
            {(c.service === "advisory" || c.service === "ad") && (
              <section>
                <h3 className="font-bold">{t.detail.ads}</h3>
                {d.data.ads.length === 0 && <p className="mt-1 text-muted">{t.detail.noAds}</p>}
                <div className="mt-2 grid gap-3">
                  {d.data.ads.map((a) =>
                    isAdOnly(a) && a.reviewStatus !== "approved" && detail ? (
                      <AdReview key={a.id} ad={a} detail={detail} categoryName={catName(a.category)} onDone={() => { d.reload(); onChanged(); }} />
                    ) : (
                      <AdEditor key={a.id} ad={a} categoryName={catName(a.category)} onSaved={d.reload} />
                    ),
                  )}
                </div>
                {/* 顧問に付ける広告枠は 2026-12-14（決定 0019）から作れない */}
                {c.service === "advisory" && <p className="mt-3 rounded-control border border-dashed border-muted p-3 text-[12px] text-muted">{t.adCreate.closed}</p>}
              </section>
            )}

            {/* 広告枠だけの契約を「月の終わりで止める」（お客さまの問い合わせを受けて。Stripe の cancel_at_period_end） */}
            {c.service === "ad" && (c.status === "active" || c.status === "payment_failed") && (
              <section className="rounded-control border border-line p-3">
                <h3 className="font-bold">{t.adCancel.title}</h3>
                <p className="mt-1 text-[12px] text-muted">{t.adCancel.help}</p>
                {c.cancelAt ? (
                  <p className="mt-2">
                    <Badge tone="info">{t.adCancel.already(fmtDate(c.cancelAt, locale))}</Badge>
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    className={`${buttonSecondary} mt-2`}
                    onClick={() => {
                      if (!window.confirm(t.adCancel.confirm(fmtDate(c.periodEnd, locale)))) return;
                      void run(async () => {
                        const r = await need().cancelAdAtPeriodEnd(c.id);
                        setMsg({ tone: "good", text: t.adCancel.done(fmtDate(r.cancelAt ?? c.periodEnd, locale)) });
                      });
                    }}
                  >
                    {t.adCancel.submit}
                  </button>
                )}
              </section>
            )}

            <section>
              <h3 className="font-bold">{t.detail.invoices}</h3>
              {d.data.invoices.length === 0 ? (
                <p className="mt-1 text-muted">{t.detail.noInvoices}</p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {d.data.invoices.map((i) => (
                    <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>
                        {fmtDate(i.createdAt, locale)}{t.sep}{fmtMoney(i.amount, locale)}
                        {i.placementId && t.paren(t.detail.ads)}
                      </span>
                      <span className="flex items-center gap-2">
                        <Badge tone={i.status === "paid" ? "good" : "warn"}>{t.detail.invoiceStatus[i.status]}</Badge>
                        {i.status === "failed" && <span className="text-muted">{t.detail.attempts(i.attemptCount)}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {d.data.stripeOps.length > 0 && (
              <section>
                <h3 className="font-bold">{t.detail.ops}</h3>
                <p className="mt-1 text-[12px] text-muted">{t.detail.opsHelp}</p>
                <ul className="mt-1 divide-y divide-line">
                  {d.data.stripeOps.map((o, n) => (
                    <li key={`${o.subscription}-${n}`} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>
                        {t.detail.opName[o.op]}
                        <span className="block break-all text-[11px] text-muted">{o.subscription}{o.lastError ? `${t.sep}${o.lastError}` : ""}</span>
                      </span>
                      <Badge tone={o.status === "done" ? "good" : o.status === "failed" ? "danger" : "info"}>{t.detail.opStatus[o.status]}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h3 className="font-bold">{t.detail.events}</h3>
              <ul className="mt-1 grid gap-1 text-[12px] text-muted">
                {d.data.events.map((e, n) => (
                  <li key={n}>
                    {fmtDate(e.createdAt, locale, true)}{t.sep}{e.action}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </LoadState>
    </Modal>
  );
}

/** リンクをコピーするボタン（コピーできたときだけ「コピーしました」） */
function CopyButton({ text }: { text: string }) {
  const { t } = useAdmin();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonSecondary}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? t.advisory.adCreate.copied : t.advisory.adCreate.copy}
    </button>
  );
}

/** 広告枠だけの契約の確認（審査）。支払い済みなら合格・不合格を選べる。不合格の前に、返金する支払いを特定できる情報を出す */
function AdReview({ ad, detail, categoryName, onDone }: { ad: AdPlacement; detail: AdvisoryDetail; categoryName: string; onDone: () => void }) {
  const { t: all, locale } = useAdmin();
  const need = useRepo();
  const t = all.advisory;
  const r = t.adReview;
  const c = detail.contract;
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: Tone; text: string } | null>(null);
  // 支払い済み（有効・支払いの失敗中）のときだけ確認できる（データベースの private.ad_approve・private.ad_reject と同じ条件。合格は有効のときだけ）
  const paid = c.status === "active" || c.status === "payment_failed";
  const waiting = ad.reviewStatus === "waiting" && ad.status === "pending";
  const paidInvoices = detail.invoices.filter((i) => i.status === "paid");

  const act = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      setMsg({ tone: "good", text: await fn() });
      setConfirming(false);
      onDone();
    } catch (e) {
      const code = e instanceof Error && e.message === "reason" ? "reason" : advisoryErrorCode(e);
      setMsg({ tone: "danger", text: t.errors[code as keyof typeof t.errors] ?? t.errors.generic });
    } finally {
      setBusy(false);
    }
  };
  const draft: { key: string; label: string; value?: string; link?: boolean }[] = [
    { key: "category", label: r.category, value: categoryName },
    { key: "title", label: r.headline, value: ad.draftTitle },
    { key: "body", label: r.body, value: ad.draftBody },
    { key: "link", label: r.link, value: ad.draftLinkUrl, link: true },
  ];

  return (
    <div className="rounded-control border border-line p-3">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        {r.title}
        {ad.reviewStatus && <Badge tone={reviewTone[ad.reviewStatus]}>{t.review[ad.reviewStatus]}</Badge>}
        <span className="text-[12px] font-normal text-muted">{t.adEdit.priceCap(fmtMoney(ad.amount, locale), fmtNumber(ad.monthlyCap, locale))}</span>
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {draft.map((x) => (
          <div key={x.key} className="contents">
            <dt className="text-muted">{x.label}</dt>
            <dd className="whitespace-pre-line break-all">
              {x.link && x.value ? (
                // 確かめるために開くリンク（広告主のページ）。管理画面の情報を渡さない
                <a href={x.value} target="_blank" rel="noopener noreferrer nofollow" className="text-navy underline">
                  {x.value}
                </a>
              ) : (
                x.value || r.none
              )}
            </dd>
          </div>
        ))}
      </dl>
      {ad.reviewStatus === "rejected" && <p className="mt-2 text-[12px]">{r.rejectedNote(ad.rejectReason ?? "")}</p>}
      {waiting && !paid && <p className="mt-2 text-[12px] text-muted">{r.waitingPayment}</p>}
      {waiting && paid && (
        <div className="mt-3 grid gap-3">
          <p className="text-[12px] text-muted">{r.help}</p>
          <p className="text-[12px] text-muted">{r.imageNote}</p>
          <div>
            <button
              type="button"
              disabled={busy || c.status !== "active"}
              className={buttonPrimary}
              onClick={() => {
                if (!window.confirm(r.approveConfirm)) return;
                void act(async () => {
                  const res = await need().approveAd(ad.id);
                  return res.stripe === "billing_moved" ? r.approved : r.approvedRetry;
                });
              }}
            >
              {r.approve}
            </button>
          </div>
          <div className="rounded-control border border-line p-3">
            <h4 className="font-bold">{r.rejectTitle}</h4>
            <div className="mt-2">
              <Field label={r.reasonLabel} htmlFor={`ad-reason-${ad.id}`}>
                <textarea id={`ad-reason-${ad.id}`} className={inputClass} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
            </div>
            {!confirming ? (
              <button
                type="button"
                disabled={busy || reason.trim() === ""}
                className={`${buttonDanger} mt-2 disabled:cursor-not-allowed disabled:opacity-50`}
                onClick={() => setConfirming(true)}
              >
                {r.reject}
              </button>
            ) : (
              // 押す前の確認: すぐ止まること・返金は Stripe の画面で向山さんが行うこと・どの支払いか
              <div role="group" aria-labelledby={`ad-rej-${ad.id}`} className="mt-3 rounded-control border border-error bg-error-bg p-3">
                <h5 id={`ad-rej-${ad.id}`} className="font-bold">{r.confirmTitle}</h5>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {r.confirmPoints.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <h6 className="mt-3 text-[12px] font-bold">{r.paymentHeading}</h6>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                  <dt className="text-muted">{r.contractNo}</dt>
                  <dd className="break-all">{c.contractNo}</dd>
                  <dt className="text-muted">{r.email}</dt>
                  <dd className="break-all">{c.email}</dd>
                  {c.stripeSubscription && (
                    <>
                      <dt className="text-muted">{r.subscription}</dt>
                      <dd className="break-all font-mono">{c.stripeSubscription}</dd>
                    </>
                  )}
                  {c.stripeCustomer && (
                    <>
                      <dt className="text-muted">{r.customer}</dt>
                      <dd className="break-all font-mono">{c.stripeCustomer}</dd>
                    </>
                  )}
                </dl>
                {paidInvoices.length === 0 ? (
                  <p className="mt-1 text-[12px]">{r.noPaid}</p>
                ) : (
                  <ul className="mt-1 grid gap-1 text-[12px]">
                    {paidInvoices.map((i) => (
                      <li key={i.id} className="break-all">
                        {r.invoice(i.stripeInvoice ?? i.id, fmtMoney(i.amount, locale), fmtDate(i.paidAt ?? i.createdAt, locale))}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className={`${buttonDanger} disabled:cursor-not-allowed disabled:opacity-50`}
                    onClick={() =>
                      act(async () => {
                        if (reason.trim() === "") throw new Error("reason");
                        const res = await need().rejectAd(ad.id, reason.trim());
                        return res.stripe === "cancelled" ? r.done : r.doneRetry;
                      })
                    }
                  >
                    {r.confirm}
                  </button>
                  <button type="button" disabled={busy} className={buttonSecondary} onClick={() => setConfirming(false)}>
                    {r.cancel}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {msg && (
        <p role="status" className="mt-2">
          <Badge tone={msg.tone}>{msg.text}</Badge>
        </p>
      )}
    </div>
  );
}

function AdEditor({ ad, categoryName, onSaved }: { ad: AdPlacement; categoryName: string; onSaved: () => void }) {
  const { t: all, locale } = useAdmin();
  const need = useRepo();
  const t = all.advisory;
  const [title, setTitle] = useState(ad.title ?? "");
  const [body, setBody] = useState(ad.body ?? "");
  const [link, setLink] = useState(ad.linkUrl ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: Tone; text: string } | null>(null);
  const [again, setAgain] = useState<string | null>(null);
  const editable = ad.status !== "stopped";

  const act = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: "good", text: ok });
      onSaved();
    } catch (e) {
      const code = e instanceof Error && e.message === "image" ? "image" : advisoryErrorCode(e);
      setMsg({ tone: "danger", text: t.errors[code as keyof typeof t.errors] ?? t.errors.generic });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-control border border-line p-3">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        {categoryName}
        <Badge tone={adTone[ad.status]}>{t.adStatus[ad.status]}</Badge>
        <span className="text-[12px] font-normal text-muted">
          {t.adEdit.priceCap(fmtMoney(ad.amount, locale), fmtNumber(ad.monthlyCap, locale))}
        </span>
      </p>
      {ad.status === "pending" && (
        <div className="mt-2 grid gap-2">
          <button type="button" disabled={busy} className={buttonSecondary} onClick={() => act(async () => setAgain((await need().adCheckoutAgain(ad.id)).url), t.adCreate.remade)}>
            {t.adCreate.again}
          </button>
          {again && (
            <>
              <input readOnly aria-label={t.adCreate.link} className={inputClass} value={again} onFocus={(e) => e.currentTarget.select()} />
              <CopyButton text={again} />
            </>
          )}
        </div>
      )}
      {editable && (
        <div className="mt-3 grid gap-3">
          <h4 className="text-[13px] font-bold">{t.adEdit.title}</h4>
          {(!ad.title || !ad.linkUrl) && <p className="text-[12px] text-muted">{t.adEdit.notShownYet}</p>}
          <Field label={t.adEdit.titleLabel} htmlFor={`ad-title-${ad.id}`}>
            <input id={`ad-title-${ad.id}`} className={inputClass} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t.adEdit.bodyLabel} htmlFor={`ad-body-${ad.id}`}>
            <textarea id={`ad-body-${ad.id}`} className={inputClass} rows={2} maxLength={140} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <Field label={t.adEdit.linkLabel} htmlFor={`ad-link-${ad.id}`}>
            <input id={`ad-link-${ad.id}`} type="url" inputMode="url" className={inputClass} maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} />
          </Field>
          <Field label={t.adEdit.imageLabel} htmlFor={`ad-img-${ad.id}`} hint={t.adEdit.imageHelp}>
            <input id={`ad-img-${ad.id}`} type="file" accept="image/png,image/jpeg,image/webp" className="text-[13px]" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || (link.trim() !== "" && !/^https:\/\/\S+$/.test(link.trim()))}
              className={buttonPrimary}
              onClick={() =>
                act(async () => {
                  const image = file ? await need().uploadAdImage(ad.id, file) : undefined;
                  await need().updateAdPlacement(ad.id, {
                    title: title.trim() || null,
                    body: body.trim() || null,
                    link_url: link.trim() || null,
                    ...(image ? { image_path: image } : {}),
                  });
                  setFile(null);
                }, t.adEdit.saved)
              }
            >
              {t.adEdit.save}
            </button>
            {ad.status === "active" && (
              <button type="button" disabled={busy} className={buttonSecondary} onClick={() => act(() => need().updateAdPlacement(ad.id, { status: "paused" }), t.adEdit.saved)}>
                {t.adEdit.pause}
              </button>
            )}
            {ad.status === "paused" && (
              <button type="button" disabled={busy} className={buttonSecondary} onClick={() => act(() => need().updateAdPlacement(ad.id, { status: "active" }), t.adEdit.saved)}>
                {t.adEdit.resume}
              </button>
            )}
          </div>
        </div>
      )}
      {msg && (
        <p role="status" className="mt-2">
          <Badge tone={msg.tone}>{msg.text}</Badge>
        </p>
      )}
    </div>
  );
}

function Settings() {
  const { t: all, locale } = useAdmin();
  const need = useRepo();
  const t = all.advisory;
  const s = t.settings;
  const data = useAdminData((r) => r.getAdvisorySettings());
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 日本時間の今日
  const [plan, setPlan] = useState<AdvisoryPlan>("monthly");
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState(today);
  const [note, setNote] = useState("");
  const [cfg, setCfg] = useState<{ minMonths: string; portalUrl: string } | null>(null);
  const [supAmount, setSupAmount] = useState("");
  const [supFrom, setSupFrom] = useState(today);
  const [supNote, setSupNote] = useState("");
  const [supMin, setSupMin] = useState<string | null>(null);
  const [adAmount, setAdAmount] = useState("");
  const [adCap, setAdCap] = useState("");
  const [adFrom, setAdFrom] = useState(today);
  const [adNote, setAdNote] = useState("");
  const [busy, setBusy] = useState(false);
  // 結果は押したボタンのあるカードに出す（スマホで画面の外に出ないように）
  const [msg, setMsg] = useState<{ where: Where; tone: Tone; text: string } | null>(null);
  const resultFor = (where: Where) =>
    msg?.where === where ? (
      <p role="status" className="mt-3">
        <Badge tone={msg.tone}>{msg.text}</Badge>
      </p>
    ) : null;

  const d = data.data;
  // 顧問に付ける広告枠の単価と上限（ad_unit_per_mille・ad_monthly_cap）は 2026-12-14（決定 0019）から使わないので、欄を出さない
  const form = cfg ?? (d ? { minMonths: String(d.config.minMonths), portalUrl: d.config.portalUrl ?? "" } : null);
  // いまの料金（払い方ごとに、今日までに有効になった最新の行）
  const current = useMemo(() => {
    const out: Partial<Record<AdvisoryPlan, number>> = {};
    for (const p of [...(d?.prices ?? [])].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))) {
      if (p.effectiveFrom <= today && out[p.plan] === undefined) out[p.plan] = p.amount;
    }
    return out;
  }, [d, today]);

  // 更新サポートのいまの月額（今日までに有効になった最新の行）
  const supCurrent = useMemo(
    () => [...(d?.supportPrices ?? [])].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).find((p) => p.effectiveFrom <= today)?.amount,
    [d, today],
  );
  const supMinValue = supMin ?? (d ? String(d.config.supportMinMonths) : "");
  // 広告枠だけの申込のいまの料金（今日までに有効になった最新の行）
  const adCurrent = useMemo(
    () => [...(d?.adPrices ?? [])].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).find((p) => p.effectiveFrom <= today),
    [d, today],
  );

  const act = async (where: Where, fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ where, tone: "good", text: s.saved });
      setCfg(null);
      setSupMin(null);
      data.reload();
    } catch (e) {
      setMsg({ where, tone: "danger", text: t.errors[advisoryErrorCode(e) as keyof typeof t.errors] ?? t.errors.generic });
    } finally {
      setBusy(false);
    }
  };
  return (
    <LoadState status={data.status} onRetry={data.reload}>
      {d && form && (
        <div className="grid gap-5">
          <Card title={s.accepting}>
            <p className="flex flex-wrap items-center gap-3 text-[14px]">
              <Badge tone={d.config.accepting ? "good" : "neutral"}>{d.config.accepting ? s.open : s.closed}</Badge>
              <button type="button" disabled={busy} className={d.config.accepting ? buttonSecondary : buttonPrimary} onClick={() => act("accept", () => need().setAdvisoryConfig({ accepting: !d.config.accepting }))}>
                {d.config.accepting ? s.stop : s.start}
              </button>
            </p>
            {!d.config.accepting && <p className="mt-2 text-[12px] text-muted">{s.startHelp}</p>}
            {resultFor("accept")}
          </Card>

          <Card title={s.prices}>
            <ul className="grid gap-2 text-[14px] sm:grid-cols-3">
              {PLANS.map((p) => (
                <li key={p} className="rounded-control border border-line p-3">
                  <p className="text-[12px] text-muted">{t.plans[p]}</p>
                  <p className="mt-1 font-bold">{current[p] != null ? fmtMoney(current[p]!, locale) : s.notSet}</p>
                  {current[p] != null && p !== "monthly" && <p className="text-[12px] text-muted">{s.perMonth(fmtMoney(Math.round(current[p]! / (p === "semiannual" ? 6 : 12)), locale))}</p>}
                </li>
              ))}
            </ul>
            <h3 className="mt-5 text-[14px] font-bold">{s.addPrice}</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label={s.plan} htmlFor="adv-price-plan">
                <select id="adv-price-plan" className={inputClass} value={plan} onChange={(e) => setPlan(e.target.value as AdvisoryPlan)}>
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {t.plans[p]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={s.amount} htmlFor="adv-price-amount">
                <input id="adv-price-amount" inputMode="numeric" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} />
              </Field>
              <Field label={s.effectiveFrom} htmlFor="adv-price-from">
                <input id="adv-price-from" type="date" min={today} className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
              </Field>
              <Field label={s.note} htmlFor="adv-price-note">
                <input id="adv-price-note" className={inputClass} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            <button type="button" disabled={busy || !amount || Number(amount) < 50} className={`${buttonPrimary} mt-3`} onClick={() => act("price", async () => {
              await need().addAdvisoryPrice(plan, Number(amount), from, note.trim() || undefined);
              setAmount("");
              setNote("");
            })}>
              {s.add}
            </button>
            {resultFor("price")}
            <details className="mt-4 text-[13px]">
              <summary className="cursor-pointer font-semibold">{s.history}</summary>
              <ul className="mt-2 divide-y divide-line">
                {d.prices.map((p) => (
                  <li key={p.id} className="py-2">
                    {t.from(fmtDate(p.effectiveFrom, locale))}{t.sep}{t.plans[p.plan]}{t.sep}{fmtMoney(p.amount, locale)}
                    {p.note && <span className="block text-[12px] text-muted">{p.note}</span>}
                  </li>
                ))}
              </ul>
            </details>
          </Card>

          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={s.minMonths} htmlFor="adv-min">
                <input id="adv-min" inputMode="numeric" className={inputClass} value={form.minMonths} onChange={(e) => setCfg({ ...form, minMonths: e.target.value.replace(/[^\d]/g, "") })} />
              </Field>
              <Field label={s.portalUrl} htmlFor="adv-portal">
                <input id="adv-portal" type="url" className={inputClass} value={form.portalUrl} onChange={(e) => setCfg({ ...form, portalUrl: e.target.value })} />
              </Field>
            </div>
            <button type="button" disabled={busy || !cfg || form.minMonths === ""} className={`${buttonPrimary} mt-3`} onClick={() => act("config", () => need().setAdvisoryConfig({
              minMonths: Number(form.minMonths),
              portalUrl: form.portalUrl.trim(),
            }))}>
              {s.save}
            </button>
            {resultFor("config")}
          </Card>

          {/* ホームページの更新サポート（月払いだけ・広告枠なし。設計: docs/payments/ADVISORY_DESIGN.md §9） */}
          <Card title={s.support.title}>
            <p className="text-[12px] text-muted">{s.support.help}</p>
            <p className="mt-3 flex flex-wrap items-center gap-3 text-[14px]">
              <Badge tone={d.config.supportAccepting ? "good" : "neutral"}>{d.config.supportAccepting ? s.open : s.closed}</Badge>
              <button type="button" disabled={busy} className={d.config.supportAccepting ? buttonSecondary : buttonPrimary} onClick={() => act("supportAccept", () => need().setAdvisoryConfig({ supportAccepting: !d.config.supportAccepting }))}>
                {d.config.supportAccepting ? s.stop : s.start}
              </button>
            </p>
            {!d.config.supportAccepting && <p className="mt-2 text-[12px] text-muted">{s.support.startHelp}</p>}
            {resultFor("supportAccept")}
            <p className="mt-4 text-[12px] text-muted">{t.plans.monthly}</p>
            <p className="mt-1 text-[14px] font-bold">{supCurrent != null ? fmtMoney(supCurrent, locale) : s.notSet}</p>
            <h3 className="mt-5 text-[14px] font-bold">{s.support.addPrice}</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label={s.amount} htmlFor="sup-price-amount">
                <input id="sup-price-amount" inputMode="numeric" className={inputClass} value={supAmount} onChange={(e) => setSupAmount(e.target.value.replace(/[^\d]/g, ""))} />
              </Field>
              <Field label={s.effectiveFrom} htmlFor="sup-price-from">
                <input id="sup-price-from" type="date" min={today} className={inputClass} value={supFrom} onChange={(e) => setSupFrom(e.target.value)} />
              </Field>
              <Field label={s.note} htmlFor="sup-price-note">
                <input id="sup-price-note" className={inputClass} maxLength={500} value={supNote} onChange={(e) => setSupNote(e.target.value)} />
              </Field>
            </div>
            <button type="button" disabled={busy || !supAmount || Number(supAmount) < 50} className={`${buttonPrimary} mt-3`} onClick={() => act("supportPrice", async () => {
              await need().addSupportPrice(Number(supAmount), supFrom, supNote.trim() || undefined);
              setSupAmount("");
              setSupNote("");
            })}>
              {s.add}
            </button>
            {resultFor("supportPrice")}
            <details className="mt-4 text-[13px]">
              <summary className="cursor-pointer font-semibold">{s.history}</summary>
              <ul className="mt-2 divide-y divide-line">
                {d.supportPrices.map((p) => (
                  <li key={p.id} className="py-2">
                    {t.from(fmtDate(p.effectiveFrom, locale))}{t.sep}{fmtMoney(p.amount, locale)}
                    {p.note && <span className="block text-[12px] text-muted">{p.note}</span>}
                  </li>
                ))}
              </ul>
            </details>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label={s.support.minMonths} htmlFor="sup-min">
                <input id="sup-min" inputMode="numeric" className={inputClass} value={supMinValue} onChange={(e) => setSupMin(e.target.value.replace(/[^\d]/g, ""))} />
              </Field>
            </div>
            <button type="button" disabled={busy || supMin === null || supMinValue === ""} className={`${buttonPrimary} mt-3`} onClick={() => act("supportConfig", () => need().setAdvisoryConfig({ supportMinMonths: Number(supMinValue) }))}>
              {s.save}
            </button>
            {resultFor("supportConfig")}
          </Card>

          {/* 楽譜ページの広告枠（広告枠だけの申込。月払いだけ・最低期間なし。決定 0019、設計: docs/payments/ADVISORY_DESIGN.md §10） */}
          <Card title={s.adSlot.title}>
            <p className="text-[12px] text-muted">{s.adSlot.help}</p>
            <p className="mt-3 flex flex-wrap items-center gap-3 text-[14px]">
              <Badge tone={d.config.adAccepting ? "good" : "neutral"}>{d.config.adAccepting ? s.open : s.closed}</Badge>
              {/* 料金が無い間は受付を始められない（サーバーも ad_price_not_set で断る） */}
              <button
                type="button"
                disabled={busy || (!d.config.adAccepting && !adCurrent)}
                className={d.config.adAccepting ? buttonSecondary : buttonPrimary}
                onClick={() => act("adAccept", () => need().setAdvisoryConfig({ adAccepting: !d.config.adAccepting }))}
              >
                {d.config.adAccepting ? s.stop : s.start}
              </button>
            </p>
            {!d.config.adAccepting && <p className="mt-2 text-[12px] text-muted">{s.adSlot.startHelp}</p>}
            {resultFor("adAccept")}
            <p className="mt-4 text-[12px] text-muted">{s.adSlot.current}</p>
            <p className="mt-1 text-[14px] font-bold">{adCurrent ? s.adSlot.priceCap(fmtMoney(adCurrent.amount, locale), fmtNumber(adCurrent.monthlyCap, locale)) : s.notSet}</p>
            <h3 className="mt-5 text-[14px] font-bold">{s.adSlot.addPrice}</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label={s.adSlot.amount} htmlFor="ad-price-amount">
                <input id="ad-price-amount" inputMode="numeric" className={inputClass} value={adAmount} onChange={(e) => setAdAmount(e.target.value.replace(/[^\d]/g, ""))} />
              </Field>
              <Field label={s.adSlot.cap} htmlFor="ad-price-cap">
                <input id="ad-price-cap" inputMode="numeric" className={inputClass} value={adCap} onChange={(e) => setAdCap(e.target.value.replace(/[^\d]/g, ""))} />
              </Field>
              <Field label={s.effectiveFrom} htmlFor="ad-price-from">
                <input id="ad-price-from" type="date" min={today} className={inputClass} value={adFrom} onChange={(e) => setAdFrom(e.target.value)} />
              </Field>
              <Field label={s.note} htmlFor="ad-price-note">
                <input id="ad-price-note" className={inputClass} maxLength={500} value={adNote} onChange={(e) => setAdNote(e.target.value)} />
              </Field>
            </div>
            <button
              type="button"
              disabled={busy || !adAmount || Number(adAmount) < 50 || !adCap || Number(adCap) < 1000}
              className={`${buttonPrimary} mt-3`}
              onClick={() => act("adPrice", async () => {
                await need().addAdPrice(Number(adAmount), Number(adCap), adFrom, adNote.trim() || undefined);
                setAdAmount("");
                setAdCap("");
                setAdNote("");
              })}
            >
              {s.add}
            </button>
            {resultFor("adPrice")}
            <details className="mt-4 text-[13px]">
              <summary className="cursor-pointer font-semibold">{s.history}</summary>
              {d.adPrices.length === 0 ? (
                <p className="mt-2 text-[12px] text-muted">{s.notSet}</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {d.adPrices.map((p) => (
                    <li key={p.id} className="py-2">
                      {t.from(fmtDate(p.effectiveFrom, locale))}{t.sep}{s.adSlot.priceCap(fmtMoney(p.amount, locale), fmtNumber(p.monthlyCap, locale))}
                      {p.note && <span className="block text-[12px] text-muted">{p.note}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </Card>
        </div>
      )}
    </LoadState>
  );
}

function Stats() {
  const { t: all, locale } = useAdmin();
  const t = all.advisory.stats;
  const catName = useCategoryName();
  const data = useAdminData((r) => r.adStats());
  const d = data.data;
  return (
    <LoadState status={data.status} onRetry={data.reload}>
      {d && (
        <div className="grid gap-5">
          <Card title={t.title}>
            <p className="mb-3 text-[12px] text-muted">{t.help}</p>
            {d.categories.length === 0 ? (
              <p className="text-[13px] text-muted">{t.none}</p>
            ) : (
              <ul className="divide-y divide-line text-[13px]">
                {d.categories.map((c) => (
                  <li key={`${c.month}-${c.category}`} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {c.month.slice(0, 7)}{all.advisory.sep}{catName(c.category)}
                    </span>
                    <span>
                      {t.served} {fmtNumber(c.served, locale)}{all.advisory.sep}{t.direct} {fmtNumber(c.direct, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 rounded-control border border-dashed border-muted p-3 text-[12px] text-muted">{t.adsense}</p>
          </Card>
          <Card title={t.placements}>
            {d.placements.length === 0 ? (
              <p className="text-[13px] text-muted">{t.none}</p>
            ) : (
              <ul className="divide-y divide-line text-[13px]">
                {d.placements.map((p) => (
                  <li key={`${p.month}-${p.placementId}`} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="break-all">
                      {p.month.slice(0, 7)}{all.advisory.sep}{p.businessName ?? p.placementId.slice(0, 8)}
                      {p.category && all.advisory.paren(catName(p.category))}
                    </span>
                    <span>
                      {t.impressions} {fmtNumber(p.impressions, locale)}{all.advisory.sep}{t.clicks} {fmtNumber(p.clicks, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </LoadState>
  );
}
