"use client";
import { useEffect, useRef, useState } from "react";
import Stepper from "@/components/forms/Stepper";
import { ConsentField, FieldError, FormReview, HoneypotField, RadioCards, Req, TextField, copyRows, emailPattern, inputClass, showHeading } from "@/components/forms/FormParts";
import { contactMessageMax, contactTopics, topicFromQuery, type ContactTopic } from "@/data/contact";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { jaOrEn, localizedPath, type Locale } from "@/lib/i18n";
import { submitContact, withReceipt, type SubmitResult } from "@/lib/orders/submit";

type Step = "edit" | "confirm" | "done";
type ErrorKey = "topic" | "message" | "name" | "email" | "consent";

// 一般のお問い合わせ（入力 → 確認 → 完了）。演奏依頼のフォームと同じ部品・同じ流れにそろえる。
// 申し込み・購入・決済はここで受けない（料金・支払いの欄は置かない）。送信先が未設定の間は「まだ届いていない」と明示する
export default function ContactForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.contactForm;
  const f = dict.forms;

  const [step, setStep] = useState<Step>("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [topic, setTopic] = useState<ContactTopic | null>(null);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState(""); // ハニーポット

  // 事業紹介ページの「ご相談」から来たときは ?topic=business で種類を選んだ状態にする
  // （静的書き出しのため、URL のクエリは表示後に読む）
  useEffect(() => {
    const q = topicFromQuery(window.location.search);
    if (q) setTopic((cur) => cur ?? q);
  }, []);

  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors: Partial<Record<ErrorKey, string>> = {};
  if (!topic) errors.topic = t.errors.topic;
  if (!message.trim()) errors.message = t.errors.message;
  if (!name.trim()) errors.name = f.errors.name;
  if (!emailPattern.test(email.trim())) errors.email = f.errors.email;
  if (!consent) errors.consent = f.errors.consent;
  const hasErrors = Object.keys(errors).length > 0;
  const err = (k: ErrorKey) => (showErrors ? errors[k] : undefined);

  function rows(): [string, string][] {
    return [
      [t.topic.heading, topic ? t.topic.options[topic] : ""],
      [t.message.heading, message.trim()],
      [f.name, name.trim()],
      [f.email, email.trim()],
    ];
  }

  function payload() {
    return {
      kind: "contact",
      // 受付関数・DB は返信言語として ja / en だけを受け付ける。欧州 4 言語のページからは en で送り、表示していた言語は pageLocale に残す
      locale: jaOrEn(locale),
      pageLocale: locale,
      topic,
      message: message.trim(),
      contact: { name: name.trim(), email: email.trim() },
      consent,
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
    setSubmitting(true);
    // ハニーポットに入力があれば自動投稿とみなし、送らない
    const r: SubmitResult = trap ? { status: "error", message: "rejected" } : await submitContact(payload());
    setSubmitting(false);
    setResult(r);
    setStep("done");
    requestAnimationFrame(() => showHeading(headingRef.current));
  }

  if (step !== "edit") {
    const title = step === "confirm" ? t.confirm.heading : result?.status === "sent" ? t.result.sentTitle : result?.status === "error" ? f.result.errorTitle : f.result.notConnectedTitle;
    const body = step === "confirm" ? t.confirm.lead : result?.status === "sent" ? withReceipt(t.result.sentBody, result, f.result.receiptNote) : result?.status === "error" ? f.result.errorBody : f.result.notConnectedBody;
    return (
      <>
        {/* 送れなかったときは「完了」にしない */}
        <Stepper locale={locale} step={step === "done" && result?.status !== "sent" ? "confirm" : step} />
        <FormReview
          step={step}
          title={title}
          body={body}
          warn={step === "done" && result?.status !== "sent"}
          rows={rows()}
          note={t.note}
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

  return (
    <>
      <Stepper locale={locale} step={step} />
      <form onSubmit={goReview} noValidate className="relative grid gap-6">
        <HoneypotField value={trap} onChange={setTrap} label={f.honeypot} />

        {/* お問い合わせの種類 */}
        <section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6" data-error={!!err("topic") || undefined}>
          <RadioCards
            name="topic"
            legend={t.topic.heading}
            options={contactTopics.map((v) => ({ value: v, label: t.topic.options[v] }))}
            value={topic}
            onChange={setTopic}
            labels={labels}
            required
            error={err("topic")}
            columns="grid-cols-1 sm:grid-cols-2"
          />
          <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.ordersNote}</p>
        </section>

        {/* お問い合わせ内容 */}
        <section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6" data-error={!!err("message") || undefined}>
          <label htmlFor="ct-message" className="text-[15px] font-bold">
            {t.message.heading} <Req t={f.required} />
          </label>
          <p id="ct-message-help" className="mt-1 text-[12px] text-muted">
            {t.message.help}
          </p>
          <textarea
            id="ct-message"
            rows={7}
            maxLength={contactMessageMax}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={!!err("message")}
            aria-describedby={err("message") ? "ct-message-help err-message" : "ct-message-help"}
            required
            className={`${inputClass} mt-2`}
          />
          <p className="mt-1 text-right text-[12px] tabular-nums text-muted" aria-hidden="true">
            {message.length} / {contactMessageMax}
          </p>
          <FieldError id="err-message" text={err("message")} />
        </section>

        {/* 連絡先 */}
        <section className="grid min-w-0 gap-4 rounded-card border border-line bg-card p-5 sm:grid-cols-2 sm:p-6">
          <h2 className="text-[15px] font-bold sm:col-span-2">{f.contactHeading}</h2>
          <TextField id="ct-name" label={f.name} value={name} onChange={setName} required labels={labels} error={err("name")} autoComplete="name" />
          <TextField id="ct-email" type="email" label={f.email} value={email} onChange={setEmail} required labels={labels} error={err("email")} autoComplete="email" />
          <div className="sm:col-span-2">
            <ConsentField id="ct-consent" checked={consent} onChange={setConsent} text={f.consent} privacyLabel={f.privacyLink} privacyHref={localizedPath(locale, pagePaths.privacy)} error={err("consent")} locale={jaOrEn(locale)} />
          </div>
        </section>

        <div className="grid gap-3 sm:flex sm:items-center">
          <button type="submit" className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110">
            {t.review}
          </button>
          <p className="text-[12px] leading-relaxed text-muted">{t.note}</p>
        </div>
        {showErrors && hasErrors && (
          <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
            {f.fixErrors}
          </p>
        )}
      </form>
    </>
  );
}
