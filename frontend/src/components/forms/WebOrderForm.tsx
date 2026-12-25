"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trackSales } from "@/lib/salesFunnel";
import Stepper from "@/components/forms/Stepper";
import { ConsentField, HoneypotField, Opt, RadioCards, TextField, copyRows, emailPattern, inputClass, showHeading } from "@/components/forms/FormParts";
import { useCampaignStatus } from "@/components/business/WebCampaign";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { webCompanyPath, webEstimateAnchor } from "@/data/webCompany";
import {
  readApplyQuery,
  webApplyCopy,
  webHoldDays,
  webOrderLaunch,
  webOrderLimits,
  webOrderMaterials,
  webOrderPayments,
  webOrderTemplates,
  webSalesPath,
  yenJa,
  type WebOrderFrom,
  type WebOrderLaunch,
  type WebOrderMaterials,
  type WebOrderPayment,
  type WebOrderTemplate,
} from "@/data/webSales";
import { demoPath, previewImage } from "@/data/webTemplates";
import { webQuestionsCopy, webQuestionsLink, webQuestionsPath } from "@/data/webQuestions";
import { localizedPath } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { submitWebOrder, type WebOrderResult } from "@/lib/orders/submit";

type Step = "edit" | "confirm" | "done";
type ErrorKey = "name" | "email" | "business" | "industry" | "phone" | "consent";

// ホームページ制作の申込（入力 → 確認 → 完了。docs/web-business/10 §10.2）。日本語だけ。
// - 確認画面に、サーバーが返した受付状況の「いまの段階と価格」を出し、その段階・価格を添えて送る。
//   送信までに価格が変わっていたら、サーバーは申込を作らずに新しい価格を返す → 確認画面のまま新しい価格を示す（02 §2.5）
// - 受付状況を読めないとき・停止中のときは送信できない（価格を確かめられない申込を作らない）。
//   停止中・枠が無いときは入力欄を出さず、お知らせと相談フォームへの案内だけを出す（02 §2.3）
// - ここでは決済しない。支払いはヒアリングのあと、管理人が範囲を確認してから、選んだ方法（カードか銀行振込）で行う。
//   振込先（口座）はこの画面に出さない。申し込んだ人にだけ、管理画面の返信からメールで案内する
export default function WebOrderForm() {
  const t = webApplyCopy();
  const f = getDictionary("ja").forms;
  const status = useCampaignStatus();

  const [step, setStep] = useState<Step>("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<WebOrderResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  // 価格が変わった応答のあとは、サーバーが返した新しい段階・価格を使う
  const [override, setOverride] = useState<{ tier: string; label: string; priceJpy: number } | null>(null);

  const [template, setTemplate] = useState<WebOrderTemplate>("undecided");
  const [from, setFrom] = useState<WebOrderFrom | null>(null);
  const [business, setBusiness] = useState("");
  const [industry, setIndustry] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const [pages, setPages] = useState("");
  const [materials, setMaterials] = useState<WebOrderMaterials>("");
  const [launch, setLaunch] = useState<WebOrderLaunch>("");
  const [message, setMessage] = useState("");
  const [payment, setPayment] = useState<WebOrderPayment>("card");
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [cancellation, setCancellation] = useState(false);
  const [trap, setTrap] = useState(""); // ハニーポット

  // 体験版・販売ページから来たときは ?template= で選んだ状態にする（許可した値だけ読む）
  useEffect(() => {
    const q = readApplyQuery(window.location.search);
    if (q.template) setTemplate(q.template);
    if (q.from) setFrom(q.from);
    trackSales("form", "web");
  }, []);

  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors: Partial<Record<ErrorKey, string>> = {};
  if (!name.trim()) errors.name = f.errors.name;
  if (!emailPattern.test(email.trim())) errors.email = f.errors.email;
  if (!business.trim()) errors.business = t.errors.business;
  if (!industry.trim()) errors.industry = t.errors.industry;
  if (phone.trim() && !/^[0-9０-９+\-‐ー()（） ]{8,30}$/.test(phone.trim())) errors.phone = t.errors.phone;
  if (!consent) errors.consent = f.errors.consent;
  const hasErrors = Object.keys(errors).length > 0;
  const err = (k: ErrorKey) => (showErrors ? errors[k] : undefined);

  const live = status.state === "ready" ? status.data : null;
  const price = override ?? (live && live.status === "open" ? live.current : null);
  const holdDays = live?.holdDays ?? webHoldDays;
  const blocked: string | null =
    status.state === "loading" ? t.status.loading : status.state === "error" ? t.status.error : live?.status !== "open" ? t.status.paused : !live.current ? t.status.closed : null;

  const sym = t.symbols;
  const none = sym.none;
  // 標準の範囲を超えるご相談は、企業・事業者向けのページの見積もりフォームへ（2026-12-10 の整理で旧 /business/web/consult/ を統合）
  const consultLink = `${localizedPath("ja", webCompanyPath)}?from=web#${webEstimateAnchor}`;
  function rows(): [string, string][] {
    return [
      [t.template.heading, t.template.options[template]],
      [t.business.business, business.trim()],
      [t.business.industry, industry.trim()],
      [f.name, name.trim()],
      [f.email, email.trim()],
      [t.business.phone, phone.trim() || none],
      [t.request.purpose, purpose.trim() || none],
      [t.request.pages, pages.trim() || none],
      [t.request.materials, materials ? t.request.materialsOptions[materials] : none],
      [t.request.launch, launch ? t.request.launchOptions[launch] : none],
      [t.request.message, message.trim() || none],
      [t.payment.heading, t.payment.options[payment]],
    ];
  }

  function payload() {
    return {
      kind: "web_order",
      locale: "ja",
      pageLocale: "ja",
      contact: { name: name.trim(), email: email.trim() },
      consent,
      agreements: { terms, cancellation },
      campaign: { tier: price?.tier ?? "", priceJpy: price?.priceJpy ?? 0 },
      webOrder: {
        template,
        business: business.trim(),
        industry: industry.trim(),
        phone: phone.trim(),
        purpose: purpose.trim(),
        pages: pages.trim(),
        materials,
        launch,
        message: message.trim(),
        payment,
        ...(from ? { from } : {}),
      },
    };
  }

  function goReview(event: React.FormEvent) {
    event.preventDefault();
    if (hasErrors) {
      setShowErrors(true);
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='true']")?.scrollIntoView({ block: "center" }));
      return;
    }
    setResult(null);
    setStep("confirm");
    requestAnimationFrame(() => showHeading(headingRef.current));
  }

  async function handleSubmit() {
    // 二重送信の防止: 送信中は押せない。受付関数も同じ送信 ID を 1 件にまとめる
    if (submitting || !price || blocked || !terms || !cancellation) return;
    setSubmitting(true);
    const r: WebOrderResult = trap ? { status: "error", message: "rejected" } : await submitWebOrder(payload());
    setSubmitting(false);
    setResult(r);
    if (r.status === "rejected" && r.reason === "price_changed" && r.slot) {
      setOverride({ tier: r.slot.tier, label: r.slot.label, priceJpy: r.slot.priceJpy });
    }
    if (r.status === "sent") {
      setStep("done");
      requestAnimationFrame(() => showHeading(headingRef.current));
    }
  }

  // ── 完了 ──
  if (step === "done" && result?.status === "sent") {
    // 事前の質問フォームのリンク（最後に受け取った応答の合言葉。無い応答＝バックエンドが古いときは出さない）
    const wq = webQuestionsCopy().fromApply;
    const qLink = result.questions ? webQuestionsLink(window.location.origin, withBasePath(localizedPath("ja", webQuestionsPath)), result.questions.token) : null;
    const held = result.slot?.heldUntil
      ? new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(result.slot.heldUntil))
      : null;
    return (
      <>
        <Stepper locale="ja" step="done" />
        <div className="mx-auto max-w-content rounded-card border border-line bg-card p-6" role="status">
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-xl font-bold md:scroll-mt-40">
            {t.done.title}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed">{t.done.body}</p>
          <dl className="mt-4 grid gap-1 text-[15px] font-bold">
            {result.receipt && <div>{t.done.receipt(result.receipt)}</div>}
            {result.slot && <div>{t.confirm.price(result.slot.label, yenJa(result.slot.priceJpy))}</div>}
            {held && <div>{t.done.heldUntil(held)}</div>}
          </dl>
          <h3 className="mt-6 text-[14px] font-bold">{t.done.nextHeading}</h3>
          <ol className="mt-2 grid list-decimal gap-1 pl-5 text-[14px] leading-relaxed">
            {t.done.next[payment].map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          <p className="mt-4 text-[12px] text-muted">{t.done.keep}</p>
          {qLink && (
            <section aria-labelledby="wo-questions" className="mt-6 rounded-card border border-navy bg-subtle p-5">
              <h3 id="wo-questions" className="text-[15px] font-bold">
                {wq.heading}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed">{wq.body}</p>
              <p className="mt-3 flex flex-wrap gap-3">
                {/* ページ全体を読み込み直して開く（解析を読み込まないページのため、画面の切り替えでは開かない） */}
                <a href={qLink} rel="noreferrer" className="rounded-button bg-navy px-5 py-3 text-[15px] font-bold text-white hover:brightness-110">
                  {wq.open}
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(qLink);
                      setLinkCopied(true);
                    } catch {
                      window.prompt(wq.copy, qLink);
                    }
                  }}
                  className="rounded-button border border-navy bg-card px-5 py-3 text-[15px] text-navy hover:bg-paper"
                >
                  {linkCopied ? wq.copied : wq.copy}
                </button>
              </p>
              <p className="mt-3 text-[13px] text-muted">{wq.mail}</p>
            </section>
          )}
          <p className="mt-6 text-[13px] leading-relaxed">{t.done.questions}</p>
          <p className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
            <Link href={consultLink} className="text-navy underline">
              {t.done.consult}
            </Link>
            <Link href={localizedPath("ja", pagePaths.contact)} className="text-navy underline">
              {t.done.contact}
            </Link>
          </p>
          <p className="mt-6">
            <Link href={localizedPath("ja", webSalesPath)} className="text-[13px] text-navy underline">
              {t.backToSales}
            </Link>
          </p>
        </div>
      </>
    );
  }

  // ── 確認 ──
  if (step === "confirm") {
    const fail =
      result?.status === "rejected"
        ? result.reason === "price_changed" && override
          ? t.errors.priceChanged(override.label, yenJa(override.priceJpy))
          : result.reason === "duplicate_email"
            ? t.errors.duplicateEmail
            : result.reason === "paused"
              ? t.errors.paused
              : result.reason === "closed"
                ? t.errors.closed
                : t.errors.rateLimited
        : result?.status === "error"
          ? t.errors.generic
          : result?.status === "not_connected"
            ? f.result.notConnectedBody
            : null;
    const canSend = !!price && !blocked && terms && cancellation && !submitting;
    return (
      <>
        <Stepper locale="ja" step="confirm" />
        <div className="mx-auto grid max-w-content gap-6">
          <div className="rounded-card border border-line bg-card p-6">
            <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-xl font-bold md:scroll-mt-40">
              {t.confirm.heading}
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed">{t.confirm.lead}</p>
          </div>

          {/* 適用される価格（サーバーの受付状況から。読めないときは数字を出さない） */}
          <section aria-labelledby="wo-price" className="rounded-card border border-navy bg-subtle p-5">
            <h3 id="wo-price" className="text-[13px] font-bold text-muted">{t.confirm.priceHeading}</h3>
            {price && !blocked ? (
              <p className="mt-1 font-brand text-[26px] text-navy" aria-live="polite">{t.confirm.price(price.label, yenJa(price.priceJpy))}</p>
            ) : (
              <p className="mt-1 text-[14px] font-bold" aria-live="polite">{blocked}</p>
            )}
            <p className="mt-2 text-[13px] leading-relaxed">{t.payment.notices[payment](holdDays)}</p>
          </section>

          <dl className="grid gap-0 rounded-card border border-line bg-card p-5 text-[14px]">
            {rows().map(([k, v], i) => (
              <div key={`${k}-${i}`} className="grid gap-1 border-b border-line py-2 last:border-b-0 sm:grid-cols-[200px_1fr]">
                <dt className="text-muted">{k}</dt>
                <dd className="whitespace-pre-wrap break-words">{v}</dd>
              </div>
            ))}
          </dl>

          <section className="grid gap-4 rounded-card border border-line bg-card p-5 text-[14px] sm:grid-cols-2">
            <div>
              <h3 className="font-bold">{t.confirm.includesHeading}</h3>
              <ul className="mt-2 grid gap-1 leading-relaxed">
                {t.confirm.includes.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-bold">{t.confirm.excludesHeading}</h3>
              <ul className="mt-2 grid gap-1 leading-relaxed">
                {t.confirm.excludes.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
            <div className="sm:col-span-2">
              <h3 className="font-bold">{t.confirm.cancellationHeading}</h3>
              <p className="mt-2 leading-relaxed">{t.confirm.cancellation}</p>
            </div>
            <p className="rounded-control border border-line bg-paper p-3 text-[13px] leading-relaxed sm:col-span-2">{t.confirm.optional}</p>
          </section>

          <section className="grid gap-3 rounded-card border border-line bg-card p-5 text-[14px]">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 h-4 w-4 accent-navy" />
              <span>
                {t.confirm.termsAgree}
                {sym.open}
                <Link href={localizedPath("ja", pagePaths.webTerms)} target="_blank" className="underline">
                  {t.confirm.termsLink}
                </Link>
                {sym.sep}
                <Link href={localizedPath("ja", pagePaths.commerce)} target="_blank" className="underline">
                  {t.confirm.commerceLink}
                </Link>
                {sym.close}
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={cancellation} onChange={(e) => setCancellation(e.target.checked)} className="mt-1 h-4 w-4 accent-navy" />
              <span>{t.confirm.cancellationAgree}</span>
            </label>
          </section>

          {/* 押せない理由を出す（同意が足りないときにボタンだけ灰色にしない） */}
          {!blocked && (!terms || !cancellation) && (
            <div id="wo-missing" className="rounded-control border border-navy bg-subtle p-3 text-[14px]">
              <p className="font-bold">{t.confirm.missingHeading}</p>
              <ul className="mt-1 grid gap-0.5">
                {!terms && <li>{sym.warn} {t.errors.terms}</li>}
                {!cancellation && <li>{sym.warn} {t.errors.cancellation}</li>}
              </ul>
            </div>
          )}
          {fail && (
            <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
              {fail}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSend}
              aria-disabled={!canSend}
              aria-describedby={!blocked && (!terms || !cancellation) ? "wo-missing" : undefined}
              className="rounded-button bg-navy px-5 py-3 text-[15px] font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? f.submitting : price && !blocked ? t.confirm.submit(price.label, yenJa(price.priceJpy)) : t.review}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("edit");
                setResult(null);
              }}
              className="rounded-button border border-navy bg-card px-5 py-3 text-[15px] text-navy hover:bg-subtle"
            >
              {f.back}
            </button>
            {(result?.status === "error" || result?.status === "not_connected") && (
              <button type="button" onClick={async () => setCopied(await copyRows(rows()))} className="rounded-button border border-navy bg-card px-5 py-3 text-[15px] text-navy hover:bg-subtle">
                {copied ? f.copied : f.copy}
              </button>
            )}
          </div>
        </div>
      </>
    );
  }

  // ── 停止中・枠が無い: 入力欄を出さず、お知らせと相談フォームへの案内だけ（02 §2.3） ──
  if (blocked && status.state !== "loading") {
    return (
      <div className="mx-auto grid max-w-content gap-4 rounded-card border border-navy bg-subtle p-6">
        <p role="status" className="text-[15px] font-bold">
          {blocked}
        </p>
        <p className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          <Link href={consultLink} className="font-semibold text-navy underline">
            {t.blocked.consult}
          </Link>
          <Link href={localizedPath("ja", webSalesPath)} className="text-navy underline">
            {t.backToSales}
          </Link>
        </p>
      </div>
    );
  }

  // ── 入力 ──
  const labels = { required: f.required, optional: f.optional };
  const img = template !== "undecided" ? previewImage(template) : null;

  return (
    <>
      <Stepper locale="ja" step="edit" />
      <form onSubmit={goReview} noValidate className="relative grid gap-6">
        <HoneypotField value={trap} onChange={setTrap} label={f.honeypot} />

        {/* 1 デザイン */}
        <section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6" aria-labelledby="wo-template">
          <h2 id="wo-template" className="text-[15px] font-bold">
            {t.template.heading} <Opt t={f.optional} />
          </h2>
          <div className="mt-3 flex items-center gap-4">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={withBasePath(img.src)} alt="" width={img.width} height={img.height} className="aspect-[16/10] w-28 shrink-0 rounded-control border border-line object-cover object-top sm:w-36" />
            ) : (
              <div aria-hidden="true" className="flex aspect-[16/10] w-28 shrink-0 items-center justify-center rounded-control border border-dashed border-line bg-paper text-[22px] text-muted sm:w-36">
                ?
              </div>
            )}
            <div className="min-w-0">
              <p className="font-brand text-[20px] text-navy">{t.template.options[template]}</p>
              <p className="text-[13px] text-muted">{t.template.notes[template]}</p>
              {template !== "undecided" && (
                // 入力の途中で見本を開いても入力が消えないよう、新しいタブで開く
                <a href={withBasePath(demoPath(template))} target="_blank" rel="noopener" className="mt-1 inline-block text-[13px] text-navy underline">
                  {t.template.demo}
                </a>
              )}
            </div>
          </div>
          <div className="mt-4">
            <RadioCards
              name="template"
              legend={t.template.change}
              options={webOrderTemplates.map((v) => ({ value: v, label: t.template.options[v] }))}
              value={template}
              onChange={setTemplate}
              labels={labels}
              columns="grid-cols-2 sm:grid-cols-4"
            />
          </div>
        </section>

        {/* 2 事業とご連絡先 */}
        <section className="grid min-w-0 gap-4 rounded-card border border-line bg-card p-5 sm:grid-cols-2 sm:p-6">
          <h2 className="text-[15px] font-bold sm:col-span-2">{t.business.heading}</h2>
          <TextField id="wo-business" label={t.business.business} value={business} onChange={setBusiness} required labels={labels} error={err("business")} autoComplete="organization" maxLength={webOrderLimits.business} />
          <TextField id="wo-industry" label={t.business.industry} value={industry} onChange={setIndustry} required labels={labels} error={err("industry")} placeholder={t.business.industryPlaceholder} maxLength={webOrderLimits.industry} />
          <TextField id="wo-name" label={f.name} value={name} onChange={setName} required labels={labels} error={err("name")} autoComplete="name" maxLength={100} />
          <TextField id="wo-email" type="email" label={f.email} value={email} onChange={setEmail} required labels={labels} error={err("email")} autoComplete="email" />
          <TextField id="wo-phone" type="tel" label={t.business.phone} value={phone} onChange={setPhone} labels={labels} error={err("phone")} autoComplete="tel" help={t.business.phoneHelp} maxLength={webOrderLimits.phone} />
        </section>

        {/* 3 ご要望 */}
        <section className="grid min-w-0 gap-5 rounded-card border border-line bg-card p-5 sm:p-6">
          <h2 className="text-[15px] font-bold">{t.request.heading}</h2>
          <TextField id="wo-purpose" label={t.request.purpose} value={purpose} onChange={setPurpose} labels={labels} placeholder={t.request.purposePlaceholder} maxLength={webOrderLimits.purpose} />
          <TextField id="wo-pages" label={t.request.pages} value={pages} onChange={setPages} labels={labels} help={t.request.pagesHelp} placeholder={t.request.pagesPlaceholder} maxLength={webOrderLimits.pages} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="wo-materials" className="text-[14px] font-bold">
                {t.request.materials} <Opt t={f.optional} />
              </label>
              <select id="wo-materials" value={materials} onChange={(e) => setMaterials(e.target.value as WebOrderMaterials)} className={`${inputClass} mt-2`}>
                <option value="">{t.request.choose}</option>
                {webOrderMaterials.filter((v): v is Exclude<WebOrderMaterials, ""> => v !== "").map((v) => (
                  <option key={v} value={v}>
                    {t.request.materialsOptions[v]}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="wo-launch" className="text-[14px] font-bold">
                {t.request.launch} <Opt t={f.optional} />
              </label>
              <select id="wo-launch" value={launch} onChange={(e) => setLaunch(e.target.value as WebOrderLaunch)} className={`${inputClass} mt-2`}>
                <option value="">{t.request.choose}</option>
                {webOrderLaunch.filter((v): v is Exclude<WebOrderLaunch, ""> => v !== "").map((v) => (
                  <option key={v} value={v}>
                    {t.request.launchOptions[v]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="min-w-0">
            <label htmlFor="wo-message" className="text-[14px] font-bold">
              {t.request.message} <Opt t={f.optional} />
            </label>
            <textarea id="wo-message" rows={4} maxLength={webOrderLimits.message} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.request.messagePlaceholder} className={`${inputClass} mt-2`} />
          </div>
          <ConsentField id="wo-consent" checked={consent} onChange={setConsent} text={f.consent} privacyLabel={f.privacyLink} privacyHref={localizedPath("ja", pagePaths.privacy)} error={err("consent")} locale="ja" />
        </section>

        {/* 4 お支払い方法（選ぶだけ。ここでは支払わない。振込先も出さない） */}
        <section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6">
          <RadioCards
            name="payment"
            legend={t.payment.heading}
            options={webOrderPayments.map((v) => ({ value: v, label: t.payment.options[v], note: t.payment.notes[v] }))}
            value={payment}
            onChange={setPayment}
            labels={labels}
            required
            columns="sm:grid-cols-2"
          />
        </section>

        <p className="rounded-control border border-navy bg-subtle p-3 text-[13px] font-bold" role="note">
          {t.payment.notices[payment](holdDays)}
        </p>
        <div>
          <button type="submit" className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110">
            {t.review}
          </button>
        </div>
        {showErrors && hasErrors && (
          <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
            {f.fixErrors}
          </p>
        )}
        <Link href={localizedPath("ja", webSalesPath)} className="text-[13px] text-navy underline">
          {t.backToSales}
        </Link>
      </form>
    </>
  );
}
