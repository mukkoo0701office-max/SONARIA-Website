// Stripe.js の読み込み（カード入力欄 = Payment Element 用）。
// - Stripe.js は PCI DSS の要件で js.stripe.com から読み込む（自前で配信しない）。カード番号は Stripe の入力欄（iframe）の中だけで扱われ、STRAURA には届かない
// - 公開可能キー（pk_…、公開してよい値）はサーバーの payment-config から受け取る（paymentConfig.ts）。本番キーの可否もサーバーが判定する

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
    // 版を固定した Stripe.js（サーバーの STRIPE_API_VERSION と同じ endive。supabase/functions/_shared/stripe.ts の STRIPE_JS_URL）
    s.src = "https://js.stripe.com/endive/stripe.js";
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
