// ホームページの更新サポートの申込ページが使う通信（静的書き出しのため、ページを開いてからブラウザで読む）
// - 料金: データベースの public.support_offer()（誰でも読める・個人情報なし）
// - 申込: Edge Function advisory に service: "support" で送る（顧問と同じ入口。決済画面の URL を返す。有効にするのは Webhook だけ）
// 設計: docs/payments/ADVISORY_DESIGN.md「9. ホームページの更新サポート」
import { supabaseRest } from "@/lib/orders/submit";
import { isCheckoutUrl, type ApplyResult } from "@/lib/advisory";

export type SupportOffer = { accepting: boolean; amount: number | null; minMonths: number; portalUrl: string | null };

const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** データベースの応答を検査する。形が違えば null（数字を出さない） */
export function parseSupportOffer(v: unknown): SupportOffer | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.accepting !== "boolean") return null;
  const amount = o.amount === null ? null : int(o.amount, 50, 10_000_000);
  if (o.amount !== null && amount === null) return null;
  const portalUrl = typeof o.portalUrl === "string" && /^https:\/\/billing\.stripe\.com\//.test(o.portalUrl) ? o.portalUrl : null;
  // 料金が無いときは受け付けない
  return { accepting: o.accepting && amount !== null, amount, minMonths: int(o.minMonths, 0, 12) ?? 0, portalUrl };
}

// プレビュー用のビルド（NEXT_PUBLIC_PREVIEW=1。公開しない）だけで使う仮の料金。画面の写真を撮るためのもので、本番のビルドでは使わない
const previewOffer: SupportOffer = { accepting: true, amount: 3300, minMonths: 0, portalUrl: null };

export async function fetchSupportOffer(signal?: AbortSignal): Promise<SupportOffer | null> {
  const api = supabaseRest();
  if (!api) return process.env.NEXT_PUBLIC_PREVIEW === "1" ? previewOffer : null;
  try {
    const res = await fetch(`${api.url}/rpc/support_offer`, { method: "POST", headers: { apikey: api.key, "Content-Type": "application/json" }, body: "{}", cache: "no-store", signal });
    if (!res.ok) return null;
    return parseSupportOffer(await res.json());
  } catch {
    return null;
  }
}

export async function applySupport(
  body: { amountShown: number; business: string; contact: string; email: string; consent: true },
  key: string,
): Promise<ApplyResult> {
  const api = supabaseRest();
  if (!api) return { ok: false, error: "card_unavailable" };
  const endpoint = api.url.replace(/\/rest\/v1$/, "/functions/v1/advisory");
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ ...body, service: "support", plan: "monthly", locale: "ja" }),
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
