"use client";

// ホームページの更新サポートの申込フォーム（日本語だけ）。料金と申込を1画面にまとめる
// - 料金はページを開いてからデータベースの support_offer() を読む。読めない・未設定のときは数字を出さない（作った数字を出さない）
// - 受付が止まっている間は、料金だけを出し、フォームは出さない（2026-12-13 claude-hub Issue #206。開けるのは向山さんの YES のあと）
// - 申込を送ると、サーバーが今の料金で契約を作り、Stripe の決済画面（月払いのサブスク）に移る。有効にするのは Webhook だけ
// - 決済画面からの戻り（?status=success|cancel&r=番号）は表示だけで、支払いの判定はしない
// 設計: docs/payments/ADVISORY_DESIGN.md「9」、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trackSales, trackSalesThenGo } from "@/lib/salesFunnel";
import { emailPattern, FieldError, HoneypotField, TextField } from "@/components/forms/FormParts";
import { yen } from "@/data/advisory";
import { supportApplyCopy as t } from "@/data/support";
import { supportTermsPath } from "@/data/supportTerms";
import { pagePaths } from "@/data/site";
import { localizedPath } from "@/lib/i18n";
import { isCheckoutUrl } from "@/lib/advisory";
import { applySupport, fetchSupportOffer, type SupportOffer } from "@/lib/support";

type Back = { status: "success" | "cancel"; ref: string | null } | null;

export default function SupportApplyForm() {
  const [offer, setOffer] = useState<SupportOffer | null | "loading">("loading");
  const [back, setBack] = useState<Back>(null);
  const [business, setBusiness] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [honey, setHoney] = useState("");
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 同じ申込の再送（通信の再試行・連打）を1件にまとめる送信 ID
  const key = useRef<string>("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("status");
    const r = q.get("r");
    if (s === "success" || s === "cancel") setBack({ status: s, ref: r && /^US-\d{6}-[0-9A-F]{4}$/.test(r) ? r : null });
    // 決済から戻ってきたときは「開いた」に数えない
    else trackSales("form", "support");
    const ac = new AbortController();
    fetchSupportOffer(ac.signal).then(setOffer);
    return () => ac.abort();
  }, []);

  const errors = {
    business: (business.trim().length < 1 || business.trim().length > 120) && t.form.errors.business,
    contact: (contact.trim().length < 1 || contact.trim().length > 80) && t.form.errors.contact,
    email: !emailPattern.test(email.trim()) && t.form.errors.email,
    consent: !consent && t.form.errors.consent,
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : false);
  const amount = offer && offer !== "loading" ? offer.amount : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (Object.values(errors).some(Boolean) || amount === null || sending) return;
    if (honey) return; // 自動投稿は送らない
    if (!key.current) key.current = crypto.randomUUID();
    setSending(true);
    const r = await applySupport({ amountShown: amount, business: business.trim(), contact: contact.trim(), email: email.trim(), consent: true }, key.current);
    if (r.ok && r.url && isCheckoutUrl(r.url)) {
      trackSalesThenGo("support", r.url);
      return;
    }
    setSending(false);
    if (r.ok) {
      setError(t.result.error);
      return;
    }
    setError(t.result[r.error]);
    // 料金が変わったときは読み直し、新しい送信として扱う
    if (r.error === "price_changed") {
      key.current = "";
      fetchSupportOffer().then(setOffer);
    }
  }

  return (
    <div className="space-y-8">
      {back && (
        <div role="status" className="rounded-card border border-line bg-card p-5 text-[15px]">
          <p className="font-bold">{back.status === "success" ? t.back.success : t.back.cancel}</p>
          {back.ref && (
            <p className="mt-2 text-[14px] text-muted">
              {t.back.ref}: <span className="font-mono text-ink">{back.ref}</span>
            </p>
          )}
        </div>
      )}

      <section aria-labelledby="support-includes" className="rounded-card border border-line bg-card p-5">
        <h2 id="support-includes" className="text-[16px] font-bold">{t.includes.heading}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
          {t.includes.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <h3 className="mt-5 text-[15px] font-bold">{t.includes.excludesHeading}</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
          {t.includes.excludes.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <p className="mt-4 text-[14px]">{t.includes.who}</p>
      </section>

      <section aria-labelledby="support-price">
        <h2 id="support-price" className="text-[16px] font-bold">{t.price.heading}</h2>
        {offer === "loading" && <p className="mt-2 text-[14px] text-muted">{t.loading}</p>}
        {offer === null && <p className="mt-2 text-[14px] font-bold">{t.loadFailed}</p>}
        {offer && offer !== "loading" && amount === null && <p className="mt-2 rounded-control border border-line bg-paper p-4 text-[15px] font-bold">{t.preparing}</p>}
        {offer && offer !== "loading" && amount !== null && (
          <>
            <p className="mt-2 text-[22px] font-bold text-navy">{t.price.monthly(yen(amount))}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-muted">
              {t.price.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
              {offer.minMonths > 0 && <li>{t.price.minTerm(offer.minMonths)}</li>}
            </ul>
            {offer.portalUrl && (
              <p className="mt-3 text-[14px]">
                <a href={offer.portalUrl} className="underline" rel="noopener noreferrer">
                  {t.back.portal}
                </a>
              </p>
            )}
          </>
        )}
      </section>

      {offer && offer !== "loading" && amount !== null && !offer.accepting && <p className="text-[15px] font-bold">{t.closed}</p>}

      {offer && offer !== "loading" && offer.accepting && amount !== null && (
        <form onSubmit={submit} noValidate className="space-y-6 rounded-card border border-line bg-card p-5">
          <TextField id="us-business" label={t.form.business} value={business} onChange={setBusiness} required labels={t.form.labels} error={err("business")} maxLength={120} autoComplete="organization" />
          <TextField id="us-contact" label={t.form.contact} value={contact} onChange={setContact} required labels={t.form.labels} error={err("contact")} maxLength={80} autoComplete="name" />
          <TextField id="us-email" type="email" label={t.form.email} help={t.form.emailHelp} value={email} onChange={setEmail} required labels={t.form.labels} error={err("email")} maxLength={254} autoComplete="email" />
          <HoneypotField value={honey} onChange={setHoney} label="URL" />
          <div>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                id="us-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                aria-invalid={!!err("consent")}
                aria-describedby={err("consent") ? "err-us-consent" : undefined}
                className="mt-1 h-4 w-4 accent-navy"
              />
              <span>
                {t.form.consentBefore}
                <Link href={supportTermsPath} className="underline" target="_blank">
                  {t.form.termsLabel}
                </Link>
                {t.form.consentMiddle}
                <Link href={localizedPath("ja", pagePaths.privacy)} className="underline" target="_blank">
                  {t.form.privacyLabel}
                </Link>
                {t.form.consentAfter}
              </span>
            </label>
            <FieldError id="err-us-consent" text={err("consent")} />
          </div>
          {/* 送る前の確認: 金額・期間・更新・解約・返金を、ボタンのすぐ上に出す（特定商取引法 12条の6） */}
          <section aria-labelledby="us-confirm" className="rounded-card border border-line p-4">
            <h2 id="us-confirm" className="text-[15px] font-bold">{t.confirm.heading}</h2>
            <dl className="mt-3 space-y-2 text-[14px]">
              {[
                [t.confirm.now, yen(amount)],
                [t.confirm.next, t.confirm.nextValue(yen(amount))],
                [t.confirm.term, offer.minMonths > 0 ? t.confirm.termMin(offer.minMonths, yen(amount * offer.minMonths)) : t.confirm.termNone],
                [t.confirm.start, t.confirm.startValue],
                [t.confirm.cancel, t.confirm.cancelValue],
                [t.confirm.refund, t.confirm.refundValue],
              ].map(([k, v]) => (
                <div key={k} className="sm:grid sm:grid-cols-[10em_1fr] sm:gap-3">
                  <dt className="text-[13px] text-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          {error && (
            <p role="alert" className="text-[14px] font-bold">
              ⚠ {error}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            aria-busy={sending}
            className="w-full rounded-control bg-navy px-5 py-3 text-[15px] font-bold text-white hover:bg-navy/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-60"
          >
            {sending ? t.form.sending : t.form.submit(yen(amount))}
          </button>
        </form>
      )}
    </div>
  );
}
