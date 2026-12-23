"use client";

// 申込の確認画面でのカード入力（Stripe の Payment Element）。
// カード番号は Stripe の入力欄（iframe）の中だけで扱われ、STRAURA のサーバーには届かない・保存しない。
// 支払いの確定は「支払って申し込む」を押したときに親（ServiceOrderForm）が行う（申込を保存 → 決済を作る → confirm）
import Link from "next/link";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { getDictionary } from "@/data/dictionaries";
import { loadStripe, type StripeElements, type StripeError, type StripeInstance } from "@/lib/orders/stripeClient";

type T = ReturnType<typeof getDictionary>["orderForm"]["cardPay"];

export type CardPaymentHandle = {
  /** 入力内容の検査（未入力・番号の誤り）。問題があればメッセージを返す */
  submit(): Promise<string | null>;
  /** 支払いの確定。成功なら null、失敗ならメッセージ（Stripe が利用者の言語で返す） */
  confirm(clientSecret: string, returnUrl: string, name: string, email: string): Promise<string | null>;
  /** 金額の更新（サーバーの金額が表示と違ったとき） */
  update(amount: number, currency: "JPY" | "USD"): void;
};

// デザイントークン（CSS 変数）を Stripe の入力欄の見た目に渡す（色を直書きしない）
function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { navy: v("--color-navy", "#1f4e79"), field: v("--color-field", "#6f839a"), card: v("--color-card", "#ffffff"), ink: v("--color-ink", "#1d2b3a") };
}

const CardPayment = forwardRef<CardPaymentHandle, {
  t: T;
  stripeKey: string;
  locale: string;
  amount: number;
  currency: "JPY" | "USD";
  commerceHref: string;
  onReadyChange?: (ready: boolean) => void;
}>(function CardPayment({ t, stripeKey, locale, amount, currency, commerceHref, onReadyChange }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const stripeRef = useRef<StripeInstance | null>(null);
  const elementsRef = useRef<StripeElements | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let alive = true;
    let destroy: (() => void) | undefined;
    setState("loading");
    loadStripe(stripeKey, locale).then(
      (stripe) => {
        if (!alive || !box.current) return;
        const c = tokens();
        const elements = stripe.elements({
          mode: "payment",
          amount,
          currency: currency.toLowerCase(),
          allowedPaymentMethodTypes: ["card"],
          locale,
          appearance: {
            theme: "stripe",
            variables: { colorPrimary: c.navy, colorText: c.ink, colorBackground: c.card, borderRadius: "8px", fontFamily: 'system-ui, -apple-system, "Noto Sans JP", sans-serif' },
            // 入力欄の枠は 3:1 以上（WCAG 1.4.11）。専用の色（--color-field）を使う
            rules: { ".Input": { border: `1px solid ${c.field}` }, ".Input:focus": { border: `1px solid ${c.navy}`, boxShadow: `0 0 0 2px ${c.navy}` } },
          },
        });
        const el = elements.create("payment", { layout: "tabs", fields: { billingDetails: { name: "never", email: "never" } }, terms: { card: "never" } });
        el.mount(box.current);
        el.on("ready", () => {
          if (!alive) return;
          setState("ready");
          onReadyChange?.(true);
        });
        stripeRef.current = stripe;
        elementsRef.current = elements;
        destroy = () => el.destroy();
      },
      () => {
        if (alive) setState("error");
      },
    );
    return () => {
      alive = false;
      onReadyChange?.(false);
      destroy?.();
      elementsRef.current = null;
    };
    // 金額の変更は update で反映する（入力欄を作り直すと入力が消える）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripeKey, locale]);

  const message = (e: StripeError | undefined) => e?.message || t.genericError;

  useImperativeHandle(ref, () => ({
    async submit() {
      const elements = elementsRef.current;
      if (!elements) return t.loadError;
      const r = await elements.submit();
      return r.error ? message(r.error) : null;
    },
    async confirm(clientSecret, returnUrl, name, email) {
      const stripe = stripeRef.current;
      const elements = elementsRef.current;
      if (!stripe || !elements) return t.loadError;
      const r = await stripe.confirmPayment({
        elements,
        clientSecret,
        // 名前・メールは申込フォームの値を使う（入力欄を重ねない）
        confirmParams: { return_url: returnUrl, payment_method_data: { billing_details: { name, email } } },
        redirect: "if_required",
      });
      if (r.error) return message(r.error);
      const status = r.paymentIntent?.status;
      return status === "succeeded" || status === "processing" ? null : t.genericError;
    },
    update(a, c) {
      elementsRef.current?.update({ amount: a, currency: c.toLowerCase() });
    },
  }));

  return (
    <section aria-labelledby="card-pay-heading" className="rounded-card border border-line bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-navy" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="10.5" width="16" height="10" rx="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </svg>
        <h2 id="card-pay-heading" className="text-base font-bold">{t.heading}</h2>
      </div>
      <p className="mt-1 text-[13px] text-muted">{t.brands}</p>
      <div className="mt-4 min-h-[180px]" aria-busy={state === "loading"}>
        {state === "loading" && <p className="text-[14px] text-muted" role="status">{t.loading}</p>}
        {state === "error" && <p className="rounded-control border border-navy bg-subtle px-3 py-2 text-[14px]" role="alert">{t.loadError}</p>}
        <div ref={box} />
      </div>
      <div className="mt-4 rounded-control border border-line bg-paper px-4 py-3 text-[13px] leading-relaxed">
        <p className="font-bold">{t.secureTitle}</p>
        <ul className="mt-1 grid list-disc gap-1 pl-5 text-muted">
          {t.securePoints.map((s) => <li key={s}>{s}</li>)}
        </ul>
        <p className="mt-2">
          <Link href={commerceHref} className="text-navy underline underline-offset-2">{t.commerceLink}</Link>
        </p>
      </div>
    </section>
  );
});

export default CardPayment;
