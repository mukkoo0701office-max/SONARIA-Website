// ホームページ制作のキャンペーンの受付状況（public.web_campaign_status()）を読む。
// 静的書き出しのため、ページを開いたときにブラウザから公開キーで呼ぶ（個人情報は返らない）。
// 読み込めないときは null を返し、画面は数字を出さない（仮の数字・作った数字を出さない。docs/web-business/02 §2.3）
import { supabaseRest } from "@/lib/orders/submit";

export type CampaignTier = { id: string; sort: number; label: string; priceJpy: number; capacity: number | null; confirmed: number; pending: number };
export type CampaignStatus = {
  status: "open" | "paused" | "closed";
  holdDays: number;
  tiers: CampaignTier[];
  current: { tier: string; label: string; priceJpy: number } | null;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** データベースの応答を検査する。形が違えば null（表示しない） */
export function parseCampaignStatus(v: unknown): CampaignStatus | null {
  if (!isObj(v)) return null;
  if (v.status !== "open" && v.status !== "paused" && v.status !== "closed") return null;
  const holdDays = int(v.hold_days);
  if (holdDays == null || !Array.isArray(v.tiers)) return null;
  const tiers: CampaignTier[] = [];
  for (const t of v.tiers) {
    if (!isObj(t) || typeof t.id !== "string" || typeof t.label_ja !== "string") return null;
    const price = int(t.price_jpy);
    const confirmed = int(t.confirmed);
    const pending = int(t.pending);
    const capacity = t.capacity === null ? null : int(t.capacity);
    if (price == null || confirmed == null || pending == null || (t.capacity !== null && capacity == null)) return null;
    tiers.push({ id: t.id, sort: int(t.sort) ?? 0, label: t.label_ja, priceJpy: price, capacity, confirmed, pending });
  }
  let current: CampaignStatus["current"] = null;
  if (isObj(v.current)) {
    const price = int(v.current.price_jpy);
    if (typeof v.current.tier !== "string" || typeof v.current.label_ja !== "string" || price == null) return null;
    current = { tier: v.current.tier, label: v.current.label_ja, priceJpy: price };
  }
  return { status: v.status, holdDays, tiers: tiers.sort((a, b) => a.sort - b.sort), current };
}

/** キャンペーンの段階（定員のある段階）の合計。全体 3 / 10名 の表示に使う */
export function campaignTotals(s: CampaignStatus): { confirmed: number; pending: number; capacity: number } {
  const limited = s.tiers.filter((t) => t.capacity != null);
  return {
    confirmed: limited.reduce((n, t) => n + t.confirmed, 0),
    pending: limited.reduce((n, t) => n + t.pending, 0),
    capacity: limited.reduce((n, t) => n + (t.capacity ?? 0), 0),
  };
}

/** キャンペーンの段階がすべて埋まり、通常価格になっているか */
export function campaignEnded(s: CampaignStatus): boolean {
  if (!s.current) return false;
  const cur = s.tiers.find((t) => t.id === s.current?.tier);
  return !!cur && cur.capacity == null && s.tiers.some((t) => t.capacity != null);
}

/**
 * 値段の見せ方（2026-12-26 向山さんの決定：先着 2 段は残し、通常価格は買い切り）。
 * 主役は「いま申し込んだら払う値段」＝ current（先着の段階か通常価格）。current が無ければ通常価格。
 * regularAfter は、主役が先着の段階のときだけ、枠が埋まったあとの通常価格を添えるために返す。
 * どれも買い切り（1 回の支払い）
 */
export function priceView(s: CampaignStatus): { label: string; priceJpy: number; isRegular: boolean; regularAfter: number | null } | null {
  const regular = s.tiers.find((t) => t.capacity == null) ?? null;
  if (s.current) {
    const cur = s.tiers.find((t) => t.id === s.current?.tier);
    const isRegular = !cur || cur.capacity == null;
    return { label: s.current.label, priceJpy: s.current.priceJpy, isRegular, regularAfter: !isRegular && regular ? regular.priceJpy : null };
  }
  return regular ? { label: regular.label, priceJpy: regular.priceJpy, isRegular: true, regularAfter: null } : null;
}

/** 受付状況を読む。未接続・失敗は null */
export async function fetchCampaignStatus(signal?: AbortSignal): Promise<CampaignStatus | null> {
  const api = supabaseRest();
  if (!api) return null;
  try {
    const res = await fetch(`${api.url}/rpc/web_campaign_status`, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return parseCampaignStatus(await res.json());
  } catch {
    return null;
  }
}
