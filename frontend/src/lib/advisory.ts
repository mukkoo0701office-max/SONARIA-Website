// Web・AI 顧問の申込ページが使う通信（静的書き出しのため、ページを開いてからブラウザで読む）
// - 料金の表: データベースの public.advisory_offer()（誰でも読める・個人情報なし）
// - 申込: Edge Function advisory（決済画面の URL を返す。有効にするのは Webhook だけ）
// 設計: docs/payments/ADVISORY_DESIGN.md
import { supabaseRest } from "@/lib/orders/submit";

export type Plan = "monthly" | "semiannual" | "annual";
export const PLANS: Plan[] = ["monthly", "semiannual", "annual"];
export type OfferPlan = { plan: Plan; months: number; amount: number; perMonth: number; saving: number };
export type Offer = { accepting: boolean; plans: OfferPlan[]; minMonths: number; portalUrl: string | null };

const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** データベースの応答を検査する。形が違えば null（数字を出さない） */
export function parseOffer(v: unknown): Offer | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.accepting !== "boolean" || !Array.isArray(o.plans)) return null;
  const plans: OfferPlan[] = [];
  for (const p of o.plans) {
    if (typeof p !== "object" || p === null) return null;
    const r = p as Record<string, unknown>;
    const plan = PLANS.includes(r.plan as Plan) ? (r.plan as Plan) : null;
    const months = int(r.months, 1, 12);
    const amount = int(r.amount, 50, 10_000_000);
    const perMonth = int(r.perMonth, 1, 10_000_000);
    const saving = int(r.saving, -10_000_000, 120_000_000);
    if (!plan || months == null || amount == null || perMonth == null || saving == null) return null;
    plans.push({ plan, months, amount, perMonth, saving });
  }
  // 3つそろわないときは受け付けない（数字も出さない）
  const accepting = o.accepting && plans.length === 3;
  const portalUrl = typeof o.portalUrl === "string" && /^https:\/\/billing\.stripe\.com\//.test(o.portalUrl) ? o.portalUrl : null;
  return { accepting, plans: plans.length === 3 ? plans : [], minMonths: int(o.minMonths, 0, 12) ?? 0, portalUrl };
}

// プレビュー用のビルド（NEXT_PUBLIC_PREVIEW=1。公開しない）だけで使う仮の料金。画面の写真を撮るためのもので、本番のビルドでは使わない
const previewOffer: Offer = {
  accepting: true,
  minMonths: 3,
  portalUrl: null,
  plans: [
    { plan: "monthly", months: 1, amount: 22000, perMonth: 22000, saving: 0 },
    { plan: "semiannual", months: 6, amount: 118800, perMonth: 19800, saving: 13200 },
    { plan: "annual", months: 12, amount: 211200, perMonth: 17600, saving: 52800 },
  ],
};

export async function fetchOffer(signal?: AbortSignal): Promise<Offer | null> {
  const api = supabaseRest();
  if (!api) return process.env.NEXT_PUBLIC_PREVIEW === "1" ? previewOffer : null;
  try {
    const res = await fetch(`${api.url}/rpc/advisory_offer`, { method: "POST", headers: { apikey: api.key, "Content-Type": "application/json" }, body: "{}", cache: "no-store", signal });
    if (!res.ok) return null;
    return parseOffer(await res.json());
  } catch {
    return null;
  }
}

export type ApplyResult =
  | { ok: true; url: string | null; contractNo: string }
  | { ok: false; error: "price_changed" | "already_active" | "closed" | "card_unavailable" | "rate_limited" | "error" };

/** Stripe の決済画面の URL だけを通す（別のサイトへ誘導しない） */
export const isCheckoutUrl = (u: unknown): u is string => typeof u === "string" && /^https:\/\/checkout\.stripe\.com\//.test(u);

export async function applyAdvisory(
  body: { plan: Plan; amountShown: number; business: string; contact: string; email: string; consent: true },
  key: string,
): Promise<ApplyResult> {
  const api = supabaseRest();
  if (!api) return { ok: false, error: "card_unavailable" };
  const endpoint = api.url.replace(/\/rest\/v1$/, "/functions/v1/advisory");
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ ...body, locale: "ja" }),
    });
    const j = (await res.json().catch(() => ({}))) as { url?: unknown; contractNo?: unknown; error?: unknown };
    if (res.ok && typeof j.contractNo === "string") return { ok: true, url: isCheckoutUrl(j.url) ? j.url : null, contractNo: j.contractNo };
    const known = ["price_changed", "already_active", "closed", "card_unavailable", "rate_limited"] as const;
    const e = known.find((k) => k === j.error);
    return { ok: false, error: e ?? "error" };
  } catch {
    return { ok: false, error: "error" };
  }
}
