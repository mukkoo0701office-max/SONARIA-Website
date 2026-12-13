"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { TextField, emailPattern, showHeading } from "@/components/forms/FormParts";
import TeacherPublicFields from "@/components/teachers/TeacherPublicFields";
import { photoRightsMissing, type PhotoValue } from "@/components/teachers/TeacherPhotoField";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";
import { loadEditProfile, requestEditCode, saveEditProfile, verifyEditCode, type EditError, type EditProfile } from "@/lib/teachers/edit";
import { useTeacherPublicFields } from "@/lib/teachers/form";
import { uploadTeacherPhoto } from "@/lib/teachers/photo";
import { normalizeJpPhone } from "@/lib/teachers/rules";
import { teacherPhotoUrl } from "@/lib/teachers/runtime";

type Step = "email" | "code" | "edit" | "done";

// 登録内容の変更（決定 0014）。メールアドレス → 6 桁のコード → 編集 → 保存。
// - コードの依頼の応答は、登録の有無にかかわらず同じ文言にする（登録しているかを調べられないようにする）
// - 編集トークンはこの画面の中（メモリ）だけに持ち、保存・URL には残さない
// - 公開プロフィールの変更は、AI の確認を通ってから掲載中の内容に反映する
export default function TeacherEditForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.teacherEdit;
  const tr = dict.teacherRegister;
  const f = dict.forms;
  const labels = { required: f.required, optional: f.optional };

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<EditProfile | null>(null);
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState<PhotoValue>({ kind: "keep" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  // 保存のときに編集トークンが切れた: 入力を残したまま、その場でコードを受け取り直す
  const [expired, setExpired] = useState<"none" | "ask" | "code" | "ready">("none");
  const [resumeCode, setResumeCode] = useState("");
  const fields = useTeacherPublicFields();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const message = (e: EditError | "photo") =>
    e === "photo" ? tr.photoUploadFailed : e === "rate_limited" ? t.errors.rateLimited : e === "not_connected" ? t.errors.notConnected : e === "mail_not_configured" ? t.errors.mailNotConfigured : e === "invalid_code" ? t.errors.code : e === "invalid_token" ? t.errors.session : e === "invalid_email" ? f.errors.email : t.errors.failed;

  function go(next: Step) {
    setStep(next);
    setError(null);
    requestAnimationFrame(() => showHeading(headingRef.current));
  }

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    if (!emailPattern.test(email.trim())) {
      setError(f.errors.email);
      return;
    }
    setBusy(true);
    const r = await requestEditCode(email.trim());
    setBusy(false);
    if (!r.ok) return setError(message(r.error));
    setCode("");
    go("code");
  }

  async function checkCode(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[0-9]{6}$/.test(code.normalize("NFKC").trim())) return setError(t.errors.code);
    setBusy(true);
    const r = await verifyEditCode(email.trim(), code.normalize("NFKC").trim());
    if (!r.ok) {
      setBusy(false);
      return setError(message(r.error));
    }
    const p = await loadEditProfile(r.data.token);
    setBusy(false);
    if (!p.ok) return setError(message(p.error));
    setToken(r.data.token);
    setProfile(p.data);
    setPhone(p.data.phone);
    fields.load(p.data.public);
    setPhoto({ kind: "keep" });
    go("edit");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!token) {
      setExpired((v) => (v === "none" ? "ask" : v));
      return;
    }
    if (fields.hasErrors || !normalizeJpPhone(phone) || photoRightsMissing(photo)) {
      setShowErrors(true);
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='true']")?.scrollIntoView({ block: "center" }));
      return;
    }
    setBusy(true);
    setError(null);
    let photoPath: string | null = null;
    if (photo.kind === "new") {
      const up = await uploadTeacherPhoto(photo.blob);
      if (!up.ok) {
        setBusy(false);
        return setError(message("photo"));
      }
      photoPath = up.path;
    }
    const r = await saveEditProfile(token, fields.value(), phone.trim(), photoPath, photo.kind === "remove", photo.kind === "new" && photo.rights);
    setBusy(false);
    if (!r.ok && r.error === "invalid_token") {
      setToken(null);
      setExpired("ask");
      return;
    }
    if (!r.ok) return setError(message(r.error));
    // トークンは 1 回の保存で使い終わる
    setToken(null);
    setExpired("none");
    setReviewing(r.data.reviewing);
    go("done");
  }

  async function resumeSend() {
    setBusy(true);
    const r = await requestEditCode(email.trim());
    setBusy(false);
    if (!r.ok) return setError(message(r.error));
    setError(null);
    setResumeCode("");
    setExpired("code");
  }

  async function resumeVerify() {
    const c = resumeCode.normalize("NFKC").trim();
    if (!/^[0-9]{6}$/.test(c)) return setError(t.errors.code);
    setBusy(true);
    const r = await verifyEditCode(email.trim(), c);
    setBusy(false);
    if (!r.ok) return setError(message(r.error));
    // プロフィールは読み直さない（入力した内容を残す）
    setError(null);
    setToken(r.data.token);
    setExpired("ready");
  }

  const photoStatus = profile
    ? profile.photoReview === "pending" || profile.photoReview === "approved" || profile.photoReview === "needs_admin"
      ? t.photoReviewing
      : profile.photoReview === "rejected"
        ? t.photoRejected
        : null
    : null;

  return (
    <div className="grid gap-6">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        {step === "email" ? t.emailStep.heading : step === "code" ? t.codeStep.heading : step === "edit" ? t.editStep.heading : t.done.title}
      </h2>

      {error && (
        <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
          {error}
        </p>
      )}

      {step === "email" && (
        <form onSubmit={sendCode} noValidate className="grid max-w-md gap-4 rounded-card border border-line bg-card p-5 sm:p-6">
          <p className="text-[13px] leading-relaxed text-muted">{t.emailStep.lead}</p>
          <TextField id="te-email" type="email" label={f.email} value={email} onChange={setEmail} required labels={labels} help={t.emailStep.help} autoComplete="email" />
          <button type="submit" disabled={busy} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60">
            {busy ? t.sending : t.emailStep.submit}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={checkCode} noValidate className="grid max-w-md gap-4 rounded-card border border-line bg-card p-5 sm:p-6">
          <p className="text-[13px] leading-relaxed">{t.codeStep.lead}</p>
          <TextField id="te-code" label={t.codeStep.label} value={code} onChange={setCode} required labels={labels} help={t.codeStep.help} autoComplete="one-time-code" inputMode="numeric" maxLength={6} />
          <button type="submit" disabled={busy} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60">
            {busy ? t.sending : t.codeStep.submit}
          </button>
          <div className="flex flex-wrap gap-4 text-[13px]">
            <button type="button" onClick={() => sendCode()} disabled={busy} className="min-h-[44px] text-navy underline">
              {t.codeStep.resend}
            </button>
            <button type="button" onClick={() => go("email")} className="min-h-[44px] text-navy underline">
              {t.codeStep.back}
            </button>
          </div>
        </form>
      )}

      {step === "edit" && profile && (
        <form onSubmit={save} noValidate className="grid gap-6">
          <p className="rounded-button bg-paper p-3 text-[13px] leading-relaxed">
            {profile.status === "published" ? t.editStep.leadPublished : t.editStep.leadPending}
            {profile.pending ? ` ${t.editStep.pendingNote}` : ""}
          </p>
          <TeacherPublicFields
            locale={locale}
            dict={dict}
            fields={fields}
            showErrors={showErrors}
            photo={photo}
            onPhoto={setPhoto}
            photoStatus={photoStatus}
            currentPhotoUrl={teacherPhotoUrl(profile.photo)}
          />
          <section className="grid min-w-0 gap-4 rounded-card border border-line bg-card p-5 sm:p-6">
            <div>
              <h2 className="text-lg font-bold">{tr.privateHeading}</h2>
              <p className="mt-1 text-[13px] text-muted">{t.editStep.privateHelp}</p>
            </div>
            <TextField
              id="te-phone"
              type="tel"
              inputMode="tel"
              label={tr.phone}
              value={phone}
              onChange={setPhone}
              required
              labels={labels}
              error={showErrors && !normalizeJpPhone(phone) && tr.errors.phone}
              help={tr.phoneHelp}
              autoComplete="tel"
              maxLength={30}
            />
          </section>
          {expired !== "none" && (
            <div role="status" className="grid gap-3 rounded-control border border-navy bg-subtle p-4 text-[14px] leading-relaxed">
              {expired === "ready" ? (
                <p>{t.resumeReady}</p>
              ) : (
                <>
                  <p className="font-bold">{t.errors.session}</p>
                  {expired === "ask" ? (
                    <button type="button" onClick={resumeSend} disabled={busy} className="tactile justify-self-start rounded-button border border-navy bg-card px-4 py-2 font-semibold text-navy hover:bg-subtle disabled:opacity-60">
                      {busy ? t.sending : t.codeStep.resend}
                    </button>
                  ) : (
                    <>
                      <p>{t.codeStep.lead}</p>
                      <div className="grid max-w-xs gap-2">
                        <TextField id="te-resume-code" label={t.codeStep.label} value={resumeCode} onChange={setResumeCode} required labels={labels} autoComplete="one-time-code" inputMode="numeric" maxLength={6} />
                        <button type="button" onClick={resumeVerify} disabled={busy} className="rounded-button bg-navy px-4 py-2.5 font-bold text-white hover:brightness-110 disabled:opacity-60">
                          {busy ? t.sending : t.codeStep.submit}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
          <div className="grid gap-3 sm:flex sm:items-center">
            <button type="submit" disabled={busy || (expired !== "none" && expired !== "ready")} className="rounded-button bg-navy px-6 py-3.5 text-[15px] font-bold text-white hover:brightness-110 disabled:opacity-60">
              {busy ? t.saving : t.editStep.save}
            </button>
            <p className="text-[12px] leading-relaxed text-muted">{t.editStep.saveNote}</p>
          </div>
          {showErrors && (fields.hasErrors || photoRightsMissing(photo)) && (
            <p role="alert" className="rounded-control border border-navy bg-subtle p-3 text-[14px] font-bold">
              {f.fixErrors}
            </p>
          )}
        </form>
      )}

      {step === "done" && (
        <div role="status" className="grid gap-3 rounded-card border border-line bg-card p-5 text-[14px] leading-relaxed sm:p-6">
          <p>{reviewing ? t.done.bodyReviewing : t.done.body}</p>
          <Link href={localizedPath(locale, pagePaths.teachers)} className="font-semibold text-navy underline">
            {t.done.back}
          </Link>
        </div>
      )}
    </div>
  );
}
