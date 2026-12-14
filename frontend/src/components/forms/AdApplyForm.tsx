"use client";

// 楽譜ページの広告枠（広告枠だけの申込）の申込フォーム（日本語だけ）。料金・流れ・申込を1画面にまとめる
// - 料金はページを開いてからデータベースの ad_offer() を読む。読めない・未設定のときは数字を出さない（作った数字を出さない）
// - 受付が止まっている間・料金が決まっていない間は、申込の欄を出さない（決定 0019。料金は claude-hub #50 で決める）
// - 満枠（3社）の分野は選べない（ad_offer の full）。送ったあとに満枠になったときはサーバーが category_full で断る
// - 申込を送ると、サーバーが今の料金で契約を作り、Stripe の決済画面（月払いのサブスク）に移る。支払っても、STRAURA の確認が済むまで掲載しない
// - 画像はフォームで受けない（確認のご連絡のあとにメールで受け取り、管理画面から登録する）
// - 決済画面からの戻り（?status=success|cancel&r=番号）は表示だけで、支払いの判定はしない
// 設計: docs/payments/ADVISORY_DESIGN.md「10」、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trackSales, trackSalesThenGo } from "@/lib/salesFunnel";
import { emailPattern, FieldError, HoneypotField, inputClass, Opt, Req, TextField } from "@/components/forms/FormParts";
import { yen } from "@/data/advisory";
import { adApplyCopy as t, adBodyMax, adTitleMax } from "@/data/adApply";
import { adTermsPath } from "@/data/adTerms";
import { pagePaths } from "@/data/site";
import { localizedPath } from "@/lib/i18n";
import { isCheckoutUrl } from "@/lib/advisory";
import { adChars, applyAd, fetchAdOffer, isAdLinkUrl, type AdOffer } from "@/lib/adSlot";

type Back = { status: "success" | "cancel"; ref: string | null } | null;
export type AdCategoryOption = { id: string; name: string };

const num = (n: number) => n.toLocaleString("ja-JP");

export default function AdApplyForm({ categories }: { categories: readonly AdCategoryOption[] }) {
  const [offer, setOffer] = useState<AdOffer | null | "loading">("loading");
  const [back, setBack] = useState<Back>(null);
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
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
    if (s === "success" || s === "cancel") setBack({ status: s, ref: r && /^SA-\d{6}-[0-9A-F]{4}$/.test(r) ? r : null });
    // 決済から戻ってきたときは「開いた」に数えない
    else trackSales("form", "ads");
    const ac = new AbortController();
    fetchAdOffer(ac.signal).then(setOffer);
    return () => ac.abort();
  }, []);

  const loaded = offer && offer !== "loading" ? offer : null;
  const full = new Set(loaded?.full ?? []);
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? id;
  const titleLen = adChars(title.trim());
  const bodyLen = adChars(body.trim());
  const errors = {
    category: (!category || full.has(category) || !categories.some((c) => c.id === category)) && t.form.errors.category,
    title: (titleLen < 1 || titleLen > adTitleMax) && t.form.errors.title,
    body: bodyLen > adBodyMax && t.form.errors.body,
    link: !isAdLinkUrl(link.trim()) && t.form.errors.link,
    business: (business.trim().length < 1 || business.trim().length > 120) && t.form.errors.business,
    contact: (contact.trim().length < 1 || contact.trim().length > 80) && t.form.errors.contact,
    email: !emailPattern.test(email.trim()) && t.form.errors.email,
    consent: !consent && t.form.errors.consent,
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : false);
  const amount = loaded?.amount ?? null;
  const cap = loaded?.monthlyCap ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (Object.values(errors).some(Boolean) || amount === null || sending) return;
    if (honey) return; // 自動投稿は送らない
    if (!key.current) key.current = crypto.randomUUID();
    setSending(true);
    const r = await applyAd(
      { amountShown: amount, category, title: title.trim(), body: body.trim(), link: link.trim(), business: business.trim(), contact: contact.trim(), email: email.trim(), consent: true },
      key.current,
    );
    if (r.ok && r.url && isCheckoutUrl(r.url)) {
      trackSalesThenGo("ads", r.url);
      return;
    }
    setSending(false);
    if (r.ok) {
      setError(t.result.error);
      return;
    }
    setError(t.result[r.error]);
    // 料金が変わった・満枠になったときは読み直し、新しい送信として扱う
    if (r.error === "price_changed" || r.error === "category_full") {
      key.current = "";
      fetchAdOffer().then(setOffer);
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

      <section aria-labelledby="ad-flow" className="rounded-card border border-line bg-card p-5">
        <h2 id="ad-flow" className="text-[16px] font-bold">{t.flow.heading}</h2>
        <ol className="mt-3 grid gap-3">
          {t.flow.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 text-[14px] leading-relaxed">
              <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-bold">{s.title}</span>
                {s.body}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="ad-price">
        <h2 id="ad-price" className="text-[16px] font-bold">{t.price.heading}</h2>
        {offer === "loading" && <p className="mt-2 text-[14px] text-muted">{t.loading}</p>}
        {offer === null && <p className="mt-2 text-[14px] font-bold">{t.loadFailed}</p>}
        {loaded && (amount === null || cap === null) && <p className="mt-2 rounded-control border border-line bg-paper p-4 text-[15px] font-bold">{t.preparing}</p>}
        {loaded && amount !== null && cap !== null && (
          <>
            <p className="mt-2 text-[22px] font-bold text-navy">{t.price.monthly(yen(amount))}</p>
            <p className="mt-1 text-[14px] font-bold">{t.price.cap(num(cap))}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-muted">
              {t.price.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            {loaded.lastMonth && (
              <div className="mt-4 rounded-control border border-line bg-paper p-4">
                <h3 className="text-[14px] font-bold">{t.lastMonth.heading(t.lastMonth.monthLabel(loaded.lastMonth))}</h3>
                <dl className="mt-2 grid gap-x-6 text-[14px] sm:grid-cols-2">
                  {categories.map((c) => {
                    const n = loaded.lastMonthServed[c.id];
                    return (
                      <div key={c.id} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line py-1.5">
                        <dt className="min-w-0">{c.name}</dt>
                        <dd className="shrink-0 font-bold">{n === undefined ? t.lastMonth.none : t.lastMonth.count(num(n))}</dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">{t.lastMonth.note}</p>
              </div>
            )}
            {loaded.portalUrl && (
              <p className="mt-3 text-[14px]">
                <a href={loaded.portalUrl} className="underline" rel="noopener noreferrer">
                  {t.back.portal}
                </a>
              </p>
            )}
          </>
        )}
      </section>

      {/* 受付停止中は、料金があっても申込の欄を出さない */}
      {loaded && amount !== null && !loaded.accepting && <p className="text-[15px] font-bold">{t.closed}</p>}

      {loaded && loaded.accepting && amount !== null && cap !== null && (
        <form onSubmit={submit} noValidate className="space-y-6 rounded-card border border-line bg-card p-5">
          <fieldset className="min-w-0 space-y-6">
            <legend className="text-[16px] font-bold">{t.form.adHeading}</legend>
            <div className="min-w-0">
              <label htmlFor="sa-category" className="text-[14px] font-bold">
                {t.form.category} <Req t={t.form.labels.required} />
              </label>
              <p id="help-sa-category" className="mt-1 text-[12px] text-muted">{t.form.categoryHelp}</p>
              <select
                id="sa-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                aria-invalid={!!err("category")}
                aria-describedby={["help-sa-category", err("category") ? "err-sa-category" : null].filter(Boolean).join(" ")}
                className={`${inputClass} mt-2`}
              >
                <option value="">{t.form.categoryPick}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id} disabled={full.has(c.id)}>
                    {full.has(c.id) ? t.form.categoryFull(c.name) : c.name}
                  </option>
                ))}
              </select>
              <FieldError id="err-sa-category" text={err("category")} />
            </div>
            <div>
              <TextField id="sa-title" label={t.form.title} help={t.form.titleHelp} value={title} onChange={setTitle} required labels={t.form.labels} error={err("title")} maxLength={adTitleMax + 20} />
              <p className="mt-1 text-right text-[12px] text-muted" aria-live="polite">{t.form.count(titleLen, adTitleMax)}</p>
            </div>
            <div className="min-w-0">
              <label htmlFor="sa-body" className="text-[14px] font-bold">
                {t.form.body} <Opt t={t.form.labels.optional} />
              </label>
              <p id="help-sa-body" className="mt-1 text-[12px] text-muted">{t.form.bodyHelp}</p>
              <textarea
                id="sa-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={adBodyMax + 40}
                aria-invalid={!!err("body")}
                aria-describedby={["help-sa-body", err("body") ? "err-sa-body" : null].filter(Boolean).join(" ")}
                className={`${inputClass} mt-2`}
              />
              <p className="mt-1 text-right text-[12px] text-muted" aria-live="polite">{t.form.count(bodyLen, adBodyMax)}</p>
              <FieldError id="err-sa-body" text={err("body")} />
            </div>
            <TextField id="sa-link" type="url" inputMode="url" label={t.form.link} help={t.form.linkHelp} value={link} onChange={setLink} required labels={t.form.labels} error={err("link")} maxLength={500} placeholder="https://" />
            <p className="rounded-control border border-line bg-paper p-3 text-[13px] leading-relaxed">{t.form.image}</p>
          </fieldset>

          <fieldset className="min-w-0 space-y-6">
            <legend className="text-[16px] font-bold">{t.form.contactHeading}</legend>
            <TextField id="sa-business" label={t.form.business} value={business} onChange={setBusiness} required labels={t.form.labels} error={err("business")} maxLength={120} autoComplete="organization" />
            <TextField id="sa-contact" label={t.form.contact} value={contact} onChange={setContact} required labels={t.form.labels} error={err("contact")} maxLength={80} autoComplete="name" />
            <TextField id="sa-email" type="email" label={t.form.email} help={t.form.emailHelp} value={email} onChange={setEmail} required labels={t.form.labels} error={err("email")} maxLength={254} autoComplete="email" />
          </fieldset>
          <HoneypotField value={honey} onChange={setHoney} label="URL" />
          <div>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                id="sa-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                aria-invalid={!!err("consent")}
                aria-describedby={err("consent") ? "err-sa-consent" : undefined}
                className="mt-1 h-4 w-4 accent-navy"
              />
              <span>
                {t.form.consentBefore}
                <Link href={adTermsPath} className="underline" target="_blank">
                  {t.form.termsLabel}
                </Link>
                {t.form.consentMiddle}
                <Link href={localizedPath("ja", pagePaths.privacy)} className="underline" target="_blank">
                  {t.form.privacyLabel}
                </Link>
                {t.form.consentAfter}
              </span>
            </label>
            <FieldError id="err-sa-consent" text={err("consent")} />
          </div>
          {/* 送る前の確認: 分野・金額・上限・掲載の始まり・やめ方・返金を、ボタンのすぐ上に出す（特定商取引法 12条の6） */}
          <section aria-labelledby="sa-confirm" className="rounded-card border border-line p-4">
            <h2 id="sa-confirm" className="text-[15px] font-bold">{t.confirm.heading}</h2>
            <dl className="mt-3 space-y-2 text-[14px]">
              {[
                [t.confirm.category, category && !full.has(category) ? nameOf(category) : "—"],
                [t.confirm.now, yen(amount)],
                [t.confirm.next, t.confirm.nextValue(yen(amount))],
                [t.confirm.cap, t.confirm.capValue(num(cap))],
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
