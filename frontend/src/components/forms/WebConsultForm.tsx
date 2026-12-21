"use client";
import { useEffect, useRef, useState } from "react";
import Stepper from "@/components/forms/Stepper";
import { CheckCards, ConsentField, FormReview, HoneypotField, Opt, RadioCards, TextField, copyRows, emailPattern, inputClass, showHeading } from "@/components/forms/FormParts";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import {
  readConsultQuery,
  webBudgets,
  webConsultCopy,
  webCustomItems,
  webConsultTemplates,
  webDeadlines,
  webFeatures,
  webLimits,
  type WebBudget,
  type WebConsultTemplate,
  type WebCustomItem,
  type WebDeadline,
  type WebFeature,
  type WebFrom,
} from "@/data/webConsult";
import { companyCopy, companyFeatureIds, companyMessage, companyMessageInputMax, companyWebFeatures, type CompanyFeatureId } from "@/data/webCompany";
import { webSalesPath } from "@/data/webSales";
import { demoPath, previewImage } from "@/data/webTemplates";
import Chip from "@/components/ui/Chip";
import { localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { submitContact, withReceipt, type SubmitResult } from "@/lib/orders/submit";

type Step = "edit" | "confirm" | "done";
type ErrorKey = "name" | "email" | "phone" | "consent";

// ホームページ制作の相談・見積もり依頼（入力 → 確認 → 完了）。お問い合わせと同じ部品・同じ受付関数・同じ管理画面の案件に入る。
// 必須はお名前・メール・同意だけにし、納期・予算・要望は折りたたむ（スマホで縦に長くしすぎない）。
// 見積もりの相談であって、購入・決済はここで確定しない（料金・支払いの欄は置かない）
//
// variant="company"（企業・事業者向けのページの #estimate に埋め込む。2026-12-10 の整理）:
//   - デザイン欄・変えたいところ・カスタマイズ欄は出さない（template は "undecided" 固定、customItems は []、customization は ""）
//   - 必要な機能は 12 のチップ（data/webCompany.ts）。既存の値に当たる 5 つは features[] に入れ、12 すべての表示名は
//     message の先頭の 1 行（【希望機能】…）にまとめる。受付関数（validate.ts）は変えないので、送信データの形は通常と同じ
//   - 「ご要望」の入力上限は、先頭の 1 行の分だけ下げる（整形後も 3000 字以内）
export default function WebConsultForm({ locale, variant = "default" }: { locale: "ja" | "en"; variant?: "default" | "company" }) {
  const t = webConsultCopy(locale);
  const f = getDictionary(locale as Locale).forms;
  const company = variant === "company";
  const cc = companyCopy(locale).form;

  const [step, setStep] = useState<Step>("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [template, setTemplate] = useState<WebConsultTemplate>("undecided");
  const [customItems, setCustomItems] = useState<WebCustomItem[]>([]);
  const [from, setFrom] = useState<WebFrom | null>(null);
  const [purpose, setPurpose] = useState("");
  const [features, setFeatures] = useState<WebFeature[]>([]);
  const [customization, setCustomization] = useState("");
  const [deadline, setDeadline] = useState<WebDeadline>("");
  const [budget, setBudget] = useState<WebBudget>("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState(""); // ハニーポット
  const [companyFeatures, setCompanyFeatures] = useState<CompanyFeatureId[]>([]);
  const toggleCompanyFeature = (id: CompanyFeatureId) => setCompanyFeatures((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const messageMax = company ? companyMessageInputMax() : webLimits.message;

  // 体験版・比較ページから来たときは ?template= で選んだ状態にする（許可した値だけ読む。静的書き出しのため表示後に読む）
  // 企業・事業者向けではデザインを選ばない（template は "undecided" のまま）
  useEffect(() => {
    const q = readConsultQuery(window.location.search);
    if (q.template && !company) setTemplate(q.template);
    if (q.from) setFrom(q.from);
  }, [company]);

  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors: Partial<Record<ErrorKey, string>> = {};
  if (!name.trim()) errors.name = f.errors.name;
  if (!emailPattern.test(email.trim())) errors.email = f.errors.email;
  if (phone.trim() && !/^[0-9０-９+\-‐ー()（） ]{8,30}$/.test(phone.trim())) errors.phone = t.errors.phone;
  if (!consent) errors.consent = f.errors.consent;
  const hasErrors = Object.keys(errors).length > 0;
  const err = (k: ErrorKey) => (showErrors ? errors[k] : undefined);

  const none = "—";
  function rows(): [string, string][] {
    if (company) {
      // 企業・事業者向け: 希望機能の行を出す（デザイン・変えたいところ・カスタマイズは聞いていないので出さない）
      const names = companyFeatureIds.filter((id) => companyFeatures.includes(id)).map((id) => cc.features[id]);
      return [
        [cc.featuresRow, names.join(cc.featureSep) || none],
        [cc.purpose, purpose.trim() || none],
        [t.details.deadline, deadline ? t.details.deadlineOptions[deadline] : none],
        [t.details.budget, budget ? t.details.budgetOptions[budget] : none],
        [cc.message, message.trim() || none],
        [f.name, name.trim()],
        [t.contact.business, business.trim() || none],
        [f.email, email.trim()],
        [t.contact.phone, phone.trim() || none],
      ];
    }
    return [
      [t.template.heading, t.template.options[template]],
      [t.project.purpose, purpose.trim() || none],
      [t.project.features, features.map((x) => t.project.featureOptions[x]).join("、") || none],
      [t.project.customItems, customItems.map((x) => t.project.customItemOptions[x]).join("、") || none],
      [t.project.customization, customization.trim() || none],
      [t.details.deadline, deadline ? t.details.deadlineOptions[deadline] : none],
      [t.details.budget, budget ? t.details.budgetOptions[budget] : none],
      [t.details.message, message.trim() || none],
      [f.name, name.trim()],
      [t.contact.business, business.trim() || none],
      [f.email, email.trim()],
      [t.contact.phone, phone.trim() || none],
    ];
  }

  function payload() {
    if (company) {
      return {
        kind: "contact",
        locale,
        pageLocale: locale,
        topic: "web",
        message: companyMessage(companyFeatures, message, locale),
        contact: { name: name.trim(), email: email.trim() },
        consent,
        webConsult: {
          template: "undecided" as WebConsultTemplate,
          customItems: [] as WebCustomItem[],
          business: business.trim(),
          phone: phone.trim(),
          purpose: purpose.trim(),
          customization: "",
          features: companyWebFeatures(companyFeatures),
          deadline,
          budget,
          from: "web" as WebFrom,
        },
      };
    }
    return {
      kind: "contact",
      locale,
      pageLocale: locale,
      topic: "web",
      message: message.trim(),
      contact: { name: name.trim(), email: email.trim() },
      consent,
      webConsult: {
        template,
        customItems,
        business: business.trim(),
        phone: phone.trim(),
        purpose: purpose.trim(),
        customization: customization.trim(),
        features,
        deadline,
        budget,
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
    setStep("confirm");
    requestAnimationFrame(() => showHeading(headingRef.current));
  }

  async function handleSubmit() {
    // 二重送信の防止: 送信中は押せない（FormReview が submitting でボタンを止める）。受付関数側も同じ送信を重複として扱う
    if (submitting) return;
    setSubmitting(true);
    const r: SubmitResult = trap ? { status: "error", message: "rejected" } : await submitContact(payload());
    setSubmitting(false);
    setResult(r);
    setStep("done");
    requestAnimationFrame(() => showHeading(headingRef.current));
  }

  if (step !== "edit") {
    const title = step === "confirm" ? t.confirmHeading : result?.status === "sent" ? t.sentTitle : result?.status === "error" ? f.result.errorTitle : f.result.notConnectedTitle;
    const body = step === "confirm" ? t.confirmLead : result?.status === "sent" ? withReceipt(t.sentBody, result, f.result.receiptNote) : result?.status === "error" ? f.result.errorBody : f.result.notConnectedBody;
    return (
      <>
        <Stepper locale={locale} step={step === "done" && result?.status !== "sent" ? "confirm" : step} />
        <FormReview
          step={step}
          title={title}
          body={body}
          warn={step === "done" && result?.status !== "sent"}
          rows={rows()}
          note={t.notice}
          labels={{ submit: t.submit, submitting: f.submitting, back: f.back, copy: f.copy, copied: f.copied }}
          submitting={submitting}
          copied={copied}
          showCopy={result?.status !== "sent"}
          headingRef={headingRef}
          onSubmit={handleSubmit}
          onBack={() => {
            setStep("edit");
            setResult(null);
            setCopied(false);
          }}
          onCopy={async () => setCopied(await copyRows(rows()))}
        />
      </>
    );
  }

  const labels = { required: f.required, optional: f.optional };
  const img = template !== "undecided" ? previewImage(template) : null;

  return (
    <>
      <Stepper locale={locale} step={step} />
      <form onSubmit={goReview} noValidate className="relative grid gap-6">
        <HoneypotField value={trap} onChange={setTrap} label={f.honeypot} />

        {/* 選んだデザイン（サムネイルと名前を上に出す）。企業・事業者向けでは出さない */}
        {!company && (
        <section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6" aria-labelledby="wc-template">
          <h2 id="wc-template" className="text-[15px] font-bold">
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
              options={webConsultTemplates.map((v) => ({ value: v, label: t.template.options[v] }))}
              value={template}
              onChange={setTemplate}
              labels={labels}
              columns="grid-cols-2 sm:grid-cols-4"
            />
          </div>
        </section>
        )}

        {/* 料金の案内（旧プランの選択は 0013 で廃止。標準の制作は個人向けのページの申込フォームから） */}
        {!company && <p className="rounded-control border border-line bg-paper p-3 text-[13px] leading-relaxed">{t.priceNote}</p>}

        {/* 制作の内容 */}
        <section className="grid min-w-0 gap-5 rounded-card border border-line bg-card p-5 sm:p-6">
          <h2 className="text-[15px] font-bold">{t.project.heading}</h2>
          {company && (
            // 必要な機能のチップ（複数選択・もう一度押すと外れる。選択中は aria-pressed とネイビー・印で示す。金額は出さない）
            <fieldset className="min-w-0" aria-describedby="wc-company-features-help">
              <legend className="text-[14px] font-bold">
                {cc.featuresLegend} <Opt t={f.optional} />
              </legend>
              <p id="wc-company-features-help" className="mt-1 text-[12px] leading-relaxed text-muted">
                {cc.featuresHelp}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {companyFeatureIds.map((id) => (
                  <Chip key={id} size="lg" pressed={companyFeatures.includes(id)} onClick={() => toggleCompanyFeature(id)}>
                    {cc.features[id]}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <TextField
            id="wc-purpose"
            label={company ? cc.purpose : t.project.purpose}
            value={purpose}
            onChange={setPurpose}
            labels={labels}
            placeholder={company ? cc.purposePlaceholder : t.project.purposePlaceholder}
            maxLength={webLimits.purpose}
          />
          {!company && (
          <CheckCards
            name="features"
            legend={t.project.features}
            help={t.project.featuresHelp}
            options={webFeatures.map((v) => ({ value: v, label: t.project.featureOptions[v] }))}
            values={features}
            onChange={setFeatures}
            labels={labels}
            columns="grid-cols-2 sm:grid-cols-3"
          />
          )}
          {!company && (
          <CheckCards
            name="customItems"
            legend={t.project.customItems}
            help={t.project.customItemsHelp}
            options={webCustomItems.map((v) => ({ value: v, label: t.project.customItemOptions[v] }))}
            values={customItems}
            onChange={setCustomItems}
            labels={labels}
            columns="grid-cols-2 sm:grid-cols-3"
          />
          )}
          {/* 備考は書きやすさを優先: 書き方のヒント・例・残りの文字数を出す */}
          {!company && (
          <div className="min-w-0">
            <label htmlFor="wc-custom" className="text-[14px] font-bold">
              {t.project.customization} <Opt t={f.optional} />
            </label>
            <ul id="wc-custom-help" className="mt-1 grid gap-0.5 text-[12px] leading-relaxed text-muted">
              {t.project.customizationHelp.map((h) => (
                <li key={h}>・{h}</li>
              ))}
            </ul>
            <textarea id="wc-custom" rows={6} aria-describedby="wc-custom-help wc-custom-count" maxLength={webLimits.customization} value={customization} onChange={(e) => setCustomization(e.target.value)} placeholder={t.project.customizationPlaceholder} className={`${inputClass} mt-2`} />
            <p id="wc-custom-count" className="mt-1 text-right text-[12px] tabular-nums text-muted">
              {customization.length} / {webLimits.customization}
            </p>
          </div>
          )}
          {/* 納期・予算・そのほか（任意）。2026-12-05 運営者の指示で折りたたまずに出す */}
          <section aria-labelledby="wc-details-heading" className="rounded-control border border-line bg-paper p-4">
            <h3 id="wc-details-heading" className="mb-4 text-[14px] font-bold text-navy">{t.details.summary}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="wc-deadline" className="text-[14px] font-bold">
                  {t.details.deadline} <Opt t={f.optional} />
                </label>
                <select id="wc-deadline" value={deadline} onChange={(e) => setDeadline(e.target.value as WebDeadline)} className={`${inputClass} mt-2`}>
                  <option value="">{t.details.choose}</option>
                  {webDeadlines.filter((v): v is Exclude<WebDeadline, ""> => v !== "").map((v) => (
                    <option key={v} value={v}>
                      {t.details.deadlineOptions[v]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="wc-budget" className="text-[14px] font-bold">
                  {t.details.budget} <Opt t={f.optional} />
                </label>
                <select id="wc-budget" value={budget} onChange={(e) => setBudget(e.target.value as WebBudget)} className={`${inputClass} mt-2`}>
                  <option value="">{t.details.choose}</option>
                  {webBudgets.filter((v): v is Exclude<WebBudget, ""> => v !== "").map((v) => (
                    <option key={v} value={v}>
                      {t.details.budgetOptions[v]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="wc-message" className="text-[14px] font-bold">
                  {company ? cc.message : t.details.message} <Opt t={f.optional} />
                </label>
                <textarea
                  id="wc-message"
                  rows={company ? 6 : 4}
                  maxLength={messageMax}
                  aria-describedby={company ? "wc-message-count" : undefined}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={company ? cc.messagePlaceholder : t.details.messagePlaceholder}
                  className={`${inputClass} mt-2`}
                />
                {company && (
                  <p id="wc-message-count" className="mt-1 text-right text-[12px] tabular-nums text-muted">
                    {message.length} / {messageMax}
                  </p>
                )}
              </div>
            </div>
          </section>
        </section>

        {/* 連絡先 */}
        <section className="grid min-w-0 gap-4 rounded-card border border-line bg-card p-5 sm:grid-cols-2 sm:p-6">
          <h2 className="text-[15px] font-bold sm:col-span-2">{t.contact.heading}</h2>
          <TextField id="wc-name" label={f.name} value={name} onChange={setName} required labels={labels} error={err("name")} autoComplete="name" />
          <TextField id="wc-business" label={t.contact.business} value={business} onChange={setBusiness} labels={labels} autoComplete="organization" maxLength={webLimits.business} />
          <TextField id="wc-email" type="email" label={f.email} value={email} onChange={setEmail} required labels={labels} error={err("email")} autoComplete="email" />
          <TextField id="wc-phone" type="tel" label={t.contact.phone} value={phone} onChange={setPhone} labels={labels} error={err("phone")} autoComplete="tel" help={t.contact.phoneHelp} maxLength={webLimits.phone} />
          <div className="sm:col-span-2">
            <ConsentField id="wc-consent" checked={consent} onChange={setConsent} text={f.consent} privacyLabel={f.privacyLink} privacyHref={localizedPath(locale, pagePaths.privacy)} error={err("consent")} locale={locale} />
          </div>
        </section>

        <p className="rounded-control border border-navy bg-subtle p-3 text-[13px] font-bold" role="note">
          {t.notice}
        </p>
        <div className="grid gap-3 sm:flex sm:items-center">
          <button type="submit" className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110">
            {t.review}
          </button>
          <p className="text-[12px] leading-relaxed text-muted">{company ? cc.note : t.note}</p>
        </div>
        {showErrors && hasErrors && (
          <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
            {f.fixErrors}
          </p>
        )}
        {/* 戻り先: 通常の相談フォームは個人向けのページの 3つのデザインへ。企業・事業者向けはページに埋め込むので出さない */}
        {!company && (
          <a href={withBasePath(`${localizedPath(locale, webSalesPath)}#designs`)} className="text-[13px] text-navy underline">
            {t.back}
          </a>
        )}
      </form>
    </>
  );
}
