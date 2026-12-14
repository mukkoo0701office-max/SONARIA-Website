// 楽譜ページの広告枠（広告枠だけの申込）の申込ページが使う通信（静的書き出しのため、ページを開いてからブラウザで読む）
// - 料金: データベースの public.ad_offer()（誰でも読める・個人情報なし。受付中か・月額・月の表示回数の上限・満枠の分野・ポータルの入口）
// - 申込: Edge Function advisory に service: "ad" で送る（顧問・更新サポートと同じ入口。決済画面の URL を返す。有効にするのは Webhook だけ）
// 決定: docs/decisions/0019（申込と同時に支払い → STRAURA が中身を確かめる → 合格で掲載）
// 設計: docs/payments/ADVISORY_DESIGN.md「10. 広告枠だけの申込」
import { supabaseRest } from "@/lib/orders/submit";
import { isCheckoutUrl } from "@/lib/advisory";

/** lastMonth は「YYYY-MM」、lastMonthServed は分野ごとの前の月の表示回数（広告の位置が出た回数。記録が無い分野は入らない） */
export type AdOffer = {
  accepting: boolean;
  amount: number | null;
  monthlyCap: number | null;
  full: string[];
  portalUrl: string | null;
  lastMonth: string | null;
  lastMonthServed: Record<string, number>;
};

export type AdApplyError = "price_changed" | "already_active" | "category_full" | "closed" | "card_unavailable" | "rate_limited" | "invalid" | "error";
export type AdApplyResult = { ok: true; url: string | null; contractNo: string } | { ok: false; error: AdApplyError };

const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
const CATEGORY = /^[a-z0-9-]{1,40}$/;

/** データベースの応答を検査する。形が違えば null（数字を出さない） */
export function parseAdOffer(v: unknown): AdOffer | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.accepting !== "boolean") return null;
  const amount = o.amount == null ? null : int(o.amount, 50, 10_000_000);
  if (o.amount != null && amount === null) return null;
  const monthlyCap = o.monthlyCap == null ? null : int(o.monthlyCap, 1000, 10_000_000);
  if (o.monthlyCap != null && monthlyCap === null) return null;
  if (o.full !== undefined && !Array.isArray(o.full)) return null;
  const full = ((o.full as unknown[] | undefined) ?? []).filter((c): c is string => typeof c === "string" && CATEGORY.test(c));
  const portalUrl = typeof o.portalUrl === "string" && /^https:\/\/billing\.stripe\.com\//.test(o.portalUrl) ? o.portalUrl : null;
  // 前の月の表示回数: 形が違うものは入れない（数字を作らない。入らない分野は画面で「記録なし」と出す）
  const lastMonth = typeof o.lastMonth === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(o.lastMonth) ? o.lastMonth : null;
  const lastMonthServed: Record<string, number> = {};
  if (lastMonth && typeof o.lastMonthServed === "object" && o.lastMonthServed !== null && !Array.isArray(o.lastMonthServed)) {
    for (const [k, n] of Object.entries(o.lastMonthServed as Record<string, unknown>)) {
      const c = CATEGORY.test(k) ? int(n, 0, 1_000_000_000) : null;
      if (c !== null) lastMonthServed[k] = c;
    }
  }
  // 月額と上限の両方がそろわないときは受け付けない（数字も出さない）
  const priced = amount !== null && monthlyCap !== null;
  return { accepting: o.accepting && priced, amount: priced ? amount : null, monthlyCap: priced ? monthlyCap : null, full, portalUrl, lastMonth, lastMonthServed };
}

/** 文字数（データベースの char_length と同じく、コードポイントで数える） */
export const adChars = (s: string) => [...s].length;

/** リンク先: https だけ・500 文字まで・空白や引用符や山かっこを含まない（サーバーの isAdLink・データベースの check と同じ） */
export function isAdLinkUrl(v: string): boolean {
  if (v.length > 500 || !/^https:\/\/[^\s"<>]+$/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password;
  } catch {
    return false;
  }
}

// プレビュー用のビルド（NEXT_PUBLIC_PREVIEW=1。公開しない）だけで使う仮の値。画面の写真を撮るためのもので、本番のビルドでは使わない。
// 料金は決まっていない（claude-hub #50）ので、本番の値を思わせないよう切りのよい仮の数字にする
const previewOffer: AdOffer = { accepting: true, amount: 1000, monthlyCap: 1000, full: [], portalUrl: null, lastMonth: "2026-11", lastMonthServed: { "violin-solo": 10000, cello: 5000 } };

export async function fetchAdOffer(signal?: AbortSignal): Promise<AdOffer | null> {
  const api = supabaseRest();
  if (!api) return process.env.NEXT_PUBLIC_PREVIEW === "1" ? previewOffer : null;
  try {
    const res = await fetch(`${api.url}/rpc/ad_offer`, { method: "POST", headers: { apikey: api.key, "Content-Type": "application/json" }, body: "{}", cache: "no-store", signal });
    if (!res.ok) return null;
    return parseAdOffer(await res.json());
  } catch {
    return null;
  }
}

export async function applyAd(
  body: { amountShown: number; category: string; title: string; body: string; link: string; business: string; contact: string; email: string; consent: true },
  key: string,
): Promise<AdApplyResult> {
  const api = supabaseRest();
  if (!api) return { ok: false, error: "card_unavailable" };
  const endpoint = api.url.replace(/\/rest\/v1$/, "/functions/v1/advisory");
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ ...body, service: "ad", plan: "monthly", locale: "ja" }),
    });
    const j = (await res.json().catch(() => ({}))) as { url?: unknown; contractNo?: unknown; error?: unknown };
    if (res.ok && typeof j.contractNo === "string") return { ok: true, url: isCheckoutUrl(j.url) ? j.url : null, contractNo: j.contractNo };
    const known = ["price_changed", "already_active", "category_full", "closed", "card_unavailable", "rate_limited", "invalid"] as const;
    const e = known.find((k) => k === j.error);
    return { ok: false, error: e ?? "error" };
  } catch {
    return { ok: false, error: "error" };
  }
}
