// 支払い方法の設定（payment-config の答え）の検査。テストから読めるように、相対 import を持たない
export type PaymentConfig = { card: { available: boolean; publishableKey?: string }; bankTransfer: { available: boolean } };

export const UNAVAILABLE: PaymentConfig = { card: { available: false }, bankTransfer: { available: false } };

/** 返ってきた値を検査する（公開可能キーの形が違えばカードは使えない扱い） */
export function parseConfig(v: unknown): PaymentConfig {
  if (typeof v !== "object" || v === null) return UNAVAILABLE;
  const o = v as { card?: { available?: unknown; publishableKey?: unknown }; bankTransfer?: { available?: unknown } };
  const key = typeof o.card?.publishableKey === "string" && /^pk_(test|live)_[A-Za-z0-9]+$/.test(o.card.publishableKey) ? o.card.publishableKey : undefined;
  return {
    card: o.card?.available === true && key ? { available: true, publishableKey: key } : { available: false },
    bankTransfer: { available: o.bankTransfer?.available === true },
  };
}

