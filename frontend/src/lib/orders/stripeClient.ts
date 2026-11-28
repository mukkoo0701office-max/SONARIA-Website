// Stripe.js の読み込み（カード入力欄 = Payment Element 用）。
// - Stripe.js は PCI DSS の要件で js.stripe.com から読み込む（自前で配信しない）。カード番号は Stripe の入力欄（iframe）の中だけで扱われ、SONARIA には届かない
// - 公開可能キー（pk_test_… / pk_live_…）は公開してよい値。GitHub Variables の NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY から渡す
// - 本番のキー（pk_live_）は NEXT_PUBLIC_STRIPE_ALLOW_LIVE=true のときだけ使う（運営者の承認なしに本番決済をしない。サーバー側でも拒否する）
// 注: NEXT_PUBLIC_* はビルド時に置き換わるため、process.env.XXX と直接書く

const KEY = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").trim();
const ALLOW_LIVE = process.env.NEXT_PUBLIC_STRIPE_ALLOW_LIVE === "true";

/** 使える公開可能キー。未設定・本番キーで未承認なら undefined（そのときは Stripe の決済画面へ移動する従来の流れ） */
export function stripePublishableKey(): string | undefined {
  if (!/^pk_(test|live)_[A-Za-z0-9]+$/.test(KEY)) return undefined;
  if (KEY.startsWith("pk_live_") && !ALLOW_LIVE) return undefined;
  return KEY;
}

// Stripe.js の型（使う範囲だけ）
export type StripeError = { type?: string; code?: string; message?: string };
export type StripeElement = { mount(el: HTMLElement): void; destroy(): void; on(event: string, handler: (e: { complete?: boolean; empty?: boolean }) => void): void };
export type StripeElements = {
  create(type: "payment", options?: Record<string, unknown>): StripeElement;
  submit(): Promise<{ error?: StripeError }>;
  update(options: Record<string, unknown>): void;
};
export type StripeInstance = {
  elements(options: Record<string, unknown>): StripeElements;
  confirmPayment(options: {
    elements: StripeElements;
    clientSecret: string;
    confirmParams: { return_url: string; payment_method_data?: Record<string, unknown> };
    redirect: "if_required";
  }): Promise<{ error?: StripeError; paymentIntent?: { id: string; status: string } }>;
};
type StripeFactory = (key: string, options?: Record<string, unknown>) => StripeInstance;

let loading: Promise<StripeInstance> | null = null;

/** Stripe.js を 1 回だけ読み込む。失敗したら次の呼び出しで読み直す */
export function loadStripe(key: string, locale: string): Promise<StripeInstance> {
  if (loading) return loading;
  loading = new Promise<StripeInstance>((resolve, reject) => {
    const w = window as unknown as { Stripe?: StripeFactory };
    const done = () => (w.Stripe ? resolve(w.Stripe(key, { locale })) : reject(new Error("stripe_unavailable")));
    if (w.Stripe) return done();
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.async = true;
    s.onload = done;
    s.onerror = () => reject(new Error("stripe_load_failed"));
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}
