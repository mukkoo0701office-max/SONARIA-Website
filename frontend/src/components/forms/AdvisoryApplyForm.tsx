"use client";

// Web・AI 顧問の申込フォーム（日本語だけ）。料金の表と申込を1画面にまとめる
// - 料金はページを開いてからデータベースの advisory_offer() を読む。読めない・未設定のときは数字を出さない（作った数字を出さない）
// - 申込を送ると、サーバーが今の料金で契約を作り、Stripe の決済画面（サブスク）に移る。有効にするのは Webhook だけ
// - 決済画面からの戻り（?status=success|cancel&r=番号）は表示だけで、支払いの判定はしない
// 設計: docs/payments/ADVISORY_DESIGN.md、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trackSales, trackSalesThenGo } from "@/lib/salesFunnel";
import { emailPattern, FieldError, HoneypotField, RadioCards, TextField } from "@/components/forms/FormParts";
import { advisoryApplyCopy as t, advisoryTermsPath, yen } from "@/data/advisory";
import { pagePaths } from "@/data/site";
import { localizedPath } from "@/lib/i18n";
import { applyAdvisory, fetchOffer, isCheckoutUrl, type Offer, type Plan } from "@/lib/advisory";

type Back = { status: "success" | "cancel"; ref: string | null } | null;

export default function AdvisoryApplyForm() {
  const [offer, setOffer] = useState<Offer | null | "loading">("loading");
  const [back, setBack] = useState<Back>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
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
    if (s === "success" || s === "cancel") setBack({ status: s, ref: r && /^AD-\d{6}-[0-9A-F]{4}$/.test(r) ? r : null });
    // 決済から戻ってきたときは「開いた」に数えない
    else trackSales("form", "advisory");
    const ac = new AbortController();
    fetchOffer(ac.signal).then(setOffer);
    return () => ac.abort();
  }, []);

  const errors = {
    plan: !plan && t.form.errors.plan,
    business: (business.trim().length < 1 || business.trim().length > 120) && t.form.errors.business,
    contact: (contact.trim().length < 1 || contact.trim().length > 80) && t.form.errors.contact,
    email: !emailPattern.test(email.trim()) && t.form.errors.email,
    consent: !consent && t.form.errors.consent,
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : false);
  const selected = offer && offer !== "loading" ? offer.plans.find((p) => p.plan === plan) ?? null : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (Object.values(errors).some(Boolean) || !selected || sending) return;
    if (honey) return; // 自動投稿は送らない
    if (!key.current) key.current = crypto.randomUUID();
    setSending(true);
    const r = await applyAdvisory({ plan: selected.plan, amountShown: selected.amount, business: business.trim(), contact: contact.trim(), email: email.trim(), consent: true }, key.current);
    if (r.ok && r.url && isCheckoutUrl(r.url)) {
      trackSalesThenGo("advisory", r.url);
      return;
    }
    setSending(false);
    if (r.ok) {
      setError(t.result.error);
      return;
    }
    setError(t.result[r.error]);
    // 料金が変わったときは表を読み直し、新しい送信として扱う
    if (r.error === "price_changed") {
      key.current = "";
      fetchOffer().then(setOffer);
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

      {offer === "loading" && <p className="text-[14px] text-muted">{t.loading}</p>}
      {offer === null && <p className="text-[14px] font-bold">{t.loadFailed}</p>}

      {offer && offer !== "loading" && offer.plans.length === 3 && (
        <section aria-labelledby="advisory-prices">
          {/* スマホ: 払い方ごとの枠に4つの値を縦に並べる（表を横に動かさなくても全部見える） */}
          <h2 className="text-[15px] font-bold sm:hidden">{t.table.caption}</h2>
          <ul className="mt-3 space-y-3 sm:hidden">
            {offer.plans.map((p) => (
              <li key={p.plan} className="rounded-card border border-line bg-card p-4">
                <p className="text-[15px] font-bold">{t.table.names[p.plan]}</p>
                {/* 見出しを上・値を下に重ねる（値を言葉の途中で折り返さない） */}
                <dl className="mt-2 grid grid-cols-2 gap-3 text-[14px]">
                  <div className="min-w-0">
                    <dt className="text-[12px] text-muted">{t.table.perMonth}</dt>
                    <dd className="mt-0.5 whitespace-nowrap font-bold">{yen(p.perMonth)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[12px] text-muted">
                      {/* 「お支払いの総額」／「（1回分）」の区切りでだけ折り返す */}
                      {t.table.total.split("（").map((part, i) => (
                        <span key={part} className="inline-block whitespace-nowrap">
                          {i > 0 ? `（${part}` : part}
                        </span>
                      ))}
                    </dt>
                    <dd className="mt-0.5">
                      <span className="block whitespace-nowrap">{yen(p.amount)}</span>
                      <span className="block whitespace-nowrap text-[12px] text-muted">{t.table.every[p.plan]}</span>
                    </dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-[12px] text-muted">{t.table.saving}</dt>
                    <dd className="mt-0.5 whitespace-nowrap">{p.saving > 0 ? t.table.lessThanMonthly(yen(p.saving)) : t.table.none}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-card border border-line bg-card sm:block">
            <table className="w-full text-left text-[14px]">
              <caption id="advisory-prices" className="px-4 pt-4 text-left text-[15px] font-bold">
                {t.table.caption}
              </caption>
              <thead>
                <tr className="border-b border-line text-[13px] text-muted">
                  <th scope="col" className="px-4 py-3 font-normal">{t.table.plan}</th>
                  <th scope="col" className="px-4 py-3 font-normal">{t.table.perMonth}</th>
                  <th scope="col" className="px-4 py-3 font-normal">{t.table.total}</th>
                  <th scope="col" className="px-4 py-3 font-normal">{t.table.saving}</th>
                </tr>
              </thead>
              <tbody>
                {offer.plans.map((p) => (
                  <tr key={p.plan} className="border-b border-line last:border-b-0">
                    <th scope="row" className="px-4 py-3 font-bold">{t.table.names[p.plan]}</th>
                    <td className="px-4 py-3">{yen(p.perMonth)}</td>
                    <td className="px-4 py-3">
                      {yen(p.amount)}
                      <span className="block text-[12px] text-muted">{t.table.every[p.plan]}</span>
                    </td>
                    <td className="px-4 py-3">{p.saving > 0 ? t.table.lessThanMonthly(yen(p.saving)) : t.table.none}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-[14px] text-muted">
            {t.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
            {offer.minMonths > 0 && <li>{t.minTerm(offer.minMonths)}</li>}
          </ul>
          {offer.portalUrl && (
            <p className="mt-3 text-[14px]">
              <a href={offer.portalUrl} className="underline" rel="noopener noreferrer">
                {t.back.portal}
              </a>
            </p>
          )}
        </section>
      )}

      {offer && offer !== "loading" && !offer.accepting && <p className="text-[15px] font-bold">{t.closed}</p>}

      {offer && offer !== "loading" && offer.accepting && (
        <form onSubmit={submit} noValidate className="space-y-6 rounded-card border border-line bg-card p-5">
          <RadioCards<Plan>
            name="advisory-plan"
            legend={t.form.plan}
            options={offer.plans.map((p) => ({ value: p.plan, label: t.table.names[p.plan], note: `${yen(p.amount)}（${t.table.every[p.plan]}）` }))}
            value={plan}
            onChange={setPlan}
            labels={t.form.labels}
            required
            error={err("plan")}
          />
          <TextField id="adv-business" label={t.form.business} value={business} onChange={setBusiness} required labels={t.form.labels} error={err("business")} maxLength={120} autoComplete="organization" />
          <TextField id="adv-contact" label={t.form.contact} value={contact} onChange={setContact} required labels={t.form.labels} error={err("contact")} maxLength={80} autoComplete="name" />
          <TextField id="adv-email" type="email" label={t.form.email} help={t.form.emailHelp} value={email} onChange={setEmail} required labels={t.form.labels} error={err("email")} maxLength={254} autoComplete="email" />
          <HoneypotField value={honey} onChange={setHoney} label="URL" />
          {/* 同意: 利用規約とプライバシーポリシーの両方へのリンクを文の中に置く */}
          <div>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                id="adv-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                aria-invalid={!!err("consent")}
                aria-describedby={err("consent") ? "err-adv-consent" : undefined}
                className="mt-1 h-4 w-4 accent-navy"
              />
              <span>
                {t.form.consentBefore}
                <Link href={advisoryTermsPath} className="underline" target="_blank">
                  {t.form.termsLabel}
                </Link>
                {t.form.consentMiddle}
                <Link href={localizedPath("ja", pagePaths.privacy)} className="underline" target="_blank">
                  {t.form.privacyLabel}
                </Link>
                {t.form.consentAfter}
              </span>
            </label>
            <FieldError id="err-adv-consent" text={err("consent")} />
          </div>
          {/* 送る前の確認: 選んだ払い方の金額・期間・更新・解約・返金を、ボタンのすぐ上に出す（特定商取引法 12条の6） */}
          {selected && (
            <section aria-labelledby="adv-confirm" className="rounded-card border border-line p-4">
              <h2 id="adv-confirm" className="text-[15px] font-bold">{t.confirm.heading}</h2>
              <dl className="mt-3 space-y-2 text-[14px]">
                {[
                  [t.confirm.plan, t.table.names[selected.plan]],
                  [t.confirm.now, yen(selected.amount)],
                  [t.confirm.next, t.confirm.nextValue(t.table.every[selected.plan], yen(selected.amount))],
                  [
                    t.confirm.term,
                    selected.plan === "monthly"
                      ? offer.minMonths > 0
                        ? t.confirm.termMonthly(offer.minMonths, yen(selected.amount * offer.minMonths))
                        : t.confirm.termNone
                      : t.confirm.termPrepaid(selected.months, yen(selected.amount)),
                  ],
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
          )}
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
            {sending ? t.form.sending : selected ? t.form.submit(yen(selected.amount)) : t.form.submitNoPlan}
          </button>
        </form>
      )}
    </div>
  );
}
