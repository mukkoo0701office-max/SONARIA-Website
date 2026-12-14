"use client";
import Link from "next/link";
import Stepper from "@/components/forms/Stepper";

import { useRef, useState } from "react";
import { ConsentField, FormReview, HoneypotField, TextField, copyRows, emailPattern, showHeading } from "@/components/forms/FormParts";
import TeacherPublicFields, { publicRows } from "@/components/teachers/TeacherPublicFields";
import { photoRightsMissing, type PhotoValue } from "@/components/teachers/TeacherPhotoField";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { jaOrEn, localizedPath, type Locale } from "@/lib/i18n";
import { submitTeacherApplication, withReceipt, type SubmitResult } from "@/lib/orders/submit";
import { useTeacherPublicFields } from "@/lib/teachers/form";
import { usePlaces } from "@/lib/places/usePlaces";
import { uploadTeacherPhoto } from "@/lib/teachers/photo";
import { normalizeJpPhone } from "@/lib/teachers/rules";

type Step = "edit" | "confirm" | "done";
type PrivateErrorKey = "legalName" | "email" | "phone" | "eligibility" | "publish" | "consent";

// 講師登録の申請フォーム（PR #24 §2・決定 0014）。
// - 送信後、公開予定の情報（表示名・学歴・入力された公式サイト・SNS のページ）を AI（Gemini）で調べ、在籍・卒業の記載を確かめられたら掲載の対象にする。確かめられなければ管理人が確認書類で確かめる。サイトに出るのは「掲載の開始」の後（決定 0014・2026-12-13）
// - 公開用の情報と、審査用の情報（本名・メール・電話番号）を分けて表示・送信する。電話番号は公開しない
// - レッスン料金の項目は作らない（CLAUDE.md）。確認書類はこのフォームで受け付けない（必要なときは審査時にメールで案内）
export default function TeacherRegistrationForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.teacherRegister;
  const f = dict.forms;

  const [step, setStep] = useState<Step>("edit");
  const [showErrors, setShowErrors] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const fields = useTeacherPublicFields();
  const places = usePlaces();
  const [photo, setPhoto] = useState<PhotoValue>({ kind: "keep" });

  // 審査用（公開しない）
  const [legalName, setLegalName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [eligibility, setEligibility] = useState(false);
  const [publish, setPublish] = useState(false);
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState(""); // ハニーポット

  const headingRef = useRef<HTMLHeadingElement>(null);

  const errors: Partial<Record<PrivateErrorKey, string>> = {};
  if (!legalName.trim()) errors.legalName = t.errors.legalName;
  if (!emailPattern.test(email.trim())) errors.email = f.errors.email;
  if (!normalizeJpPhone(phone)) errors.phone = t.errors.phone;
  if (!eligibility) errors.eligibility = t.errors.eligibility;
  if (!publish) errors.publish = t.errors.publish;
  if (!consent) errors.consent = f.errors.consent;
  const hasErrors = fields.hasErrors || Object.keys(errors).length > 0 || photoRightsMissing(photo);
  const err = (k: PrivateErrorKey) => showErrors && errors[k];
  const labels = { required: f.required, optional: f.optional };
  const paren = (a: string, b: string) => (locale === "ja" ? `${a}（${b}）` : `${a} (${b})`);

  function rows(): [string, string][] {
    return [
      ...publicRows(fields, dict, locale, photo.kind === "new" ? t.photoSelected : t.photoNone, places),
      [paren(t.legalName, t.privateHeading), legalName.trim()],
      [paren(f.email, t.privateHeading), email.trim()],
      [paren(t.phone, t.privateHeading), phone.trim()],
    ];
  }

  function payload(photoPath: string | null) {
    return {
      kind: "teacher_application",
      // 受付関数・DB は返信言語として ja / en だけを受け付ける。欧州 4 言語のページからは en で送り、表示していた言語は pageLocale に残す
      locale: jaOrEn(locale),
      pageLocale: locale,
      public: fields.value(),
      ...(photoPath ? { photo: photoPath } : {}),
      // 審査用（公開しない）
      private: { legalName: legalName.trim(), email: email.trim(), phone: phone.trim() },
      agreements: { eligibility, publish, privacy: consent, ...(photoPath ? { photoRights: photo.kind === "new" && photo.rights } : {}) },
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
    setPhotoFailed(false);
    // ハニーポットに入力があれば自動投稿とみなし、送らない
    if (trap) {
      setSubmitting(false);
      setResult({ status: "error", message: "rejected" });
      setStep("done");
      return;
    }
    let photoPath: string | null = null;
    if (photo.kind === "new") {
      const up = await uploadTeacherPhoto(photo.blob);
      if (!up.ok) {
        // 写真を送れなかったときは申請も送らない（写真を外すか、もう一度試してもらう）
        setSubmitting(false);
        setPhotoFailed(true);
        return;
      }
      photoPath = up.path;
    }
    const r: SubmitResult = await submitTeacherApplication(payload(photoPath));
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
        {photoFailed && (
          <p role="alert" className="mb-4 rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
            {t.photoUploadFailed}
          </p>
        )}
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
            setPhotoFailed(false);
          }}
          onCopy={async () => setCopied(await copyRows(rows()))}
        />
      </>
    );
  }

  return (
    <>
      <Stepper locale={locale} step={step} />
      <p className="mb-4 text-[13px] leading-relaxed">
        {t.editLink.text}{" "}
        <Link href={localizedPath(locale, `${pagePaths.teachers}edit/`)} className="font-semibold text-navy underline">
          {t.editLink.link}
        </Link>
      </p>
      <form onSubmit={goReview} noValidate className="relative grid gap-6">
        <HoneypotField value={trap} onChange={setTrap} label={f.honeypot} />

        {/* 公開されるプロフィール */}
        <TeacherPublicFields locale={locale} dict={dict} fields={fields} showErrors={showErrors} photo={photo} onPhoto={setPhoto} />

        {/* 審査用（公開しない） */}
        <section className="grid min-w-0 gap-4 rounded-card border border-line bg-card p-5 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2">
            <h2 className="text-lg font-bold">{t.privateHeading}</h2>
            <p className="mt-1 text-[13px] text-muted">{t.privateHelp}</p>
          </div>
          <TextField id="tr-legal" label={t.legalName} value={legalName} onChange={setLegalName} required labels={labels} error={err("legalName")} help={t.legalNameHelp} autoComplete="name" maxLength={60} />
          <TextField id="tr-email" type="email" label={f.email} value={email} onChange={setEmail} required labels={labels} error={err("email")} help={t.emailHelp} autoComplete="email" />
          <TextField id="tr-phone" type="tel" inputMode="tel" label={t.phone} value={phone} onChange={setPhone} required labels={labels} error={err("phone")} help={t.phoneHelp} placeholder={t.phonePlaceholder} autoComplete="tel" maxLength={30} />
          <p className="rounded-button bg-paper p-3 text-[12px] leading-relaxed text-muted sm:col-span-2">{t.documentsNote}</p>
          <div className="grid gap-3 sm:col-span-2">
            <ConsentField id="tr-eligibility" checked={eligibility} onChange={setEligibility} text={t.eligibility} error={err("eligibility")} locale={jaOrEn(locale)} />
            <ConsentField id="tr-publish" checked={publish} onChange={setPublish} text={t.publish} error={err("publish")} locale={jaOrEn(locale)} />
            <ConsentField id="tr-consent" checked={consent} onChange={setConsent} text={f.consent} privacyLabel={f.privacyLink} privacyHref={localizedPath(locale, pagePaths.privacy)} error={err("consent")} locale={jaOrEn(locale)} />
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
