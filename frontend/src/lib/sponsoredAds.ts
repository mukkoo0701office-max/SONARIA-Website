// 楽譜ページの直販広告（Web・AI 顧問のオプション）を読む。当たらないとき・読めないときは null（画面は AdSense を出す）
// 順番の回し方（1 社は分野の表示の 3 分の 1 まで）と上限はサーバー（supabase/functions/ads・private.ad_serve）が決める
// 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」
import { supabaseRest } from "@/lib/orders/submit";

export type SponsoredAd = { id: string; title: string; body: string | null; link: string; host: string | null; image: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** サーバーの応答を検査する。形が違えば null（出さない）。リンクは https だけ、画像は Supabase の公開バケットだけ */
export function parseSponsoredAd(v: unknown, storageOrigin: string | null): SponsoredAd | null {
  if (typeof v !== "object" || v === null) return null;
  const ad = (v as { ad?: unknown }).ad;
  if (typeof ad !== "object" || ad === null) return null;
  const o = ad as Record<string, unknown>;
  if (typeof o.id !== "string" || !UUID.test(o.id)) return null;
  if (typeof o.title !== "string" || !o.title.trim() || o.title.length > 60) return null;
  if (typeof o.link !== "string" || !/^https:\/\/[^\s"<>]+$/.test(o.link) || o.link.length > 500) return null;
  // 形の崩れた URL（正規表現は通るが読めないもの）は出さない
  let host: string | null = null;
  try {
    const u = new URL(o.link);
    if (u.protocol !== "https:") return null;
    host = u.hostname || null;
  } catch {
    return null;
  }
  const body = typeof o.body === "string" && o.body.trim() && o.body.length <= 140 ? o.body.trim() : null;
  const image =
    typeof o.image === "string" && storageOrigin && o.image.startsWith(`${storageOrigin}/storage/v1/object/public/ad-creatives/`) ? o.image : null;
  return { id: o.id, title: o.title.trim(), body, link: o.link, host, image };
}

const previewAd: SponsoredAd = {
  id: "00000000-0000-4000-8000-000000000000",
  title: "（プレビュー）弦楽器の工房の広告",
  body: "プレビュー用の仮の広告です。本番では、顧問の契約者が登録した広告だけが出ます。",
  link: "https://example.com/",
  host: "example.com",
  image: null,
};

function functionsBase(): { url: string; key: string; origin: string } | null {
  const api = supabaseRest();
  if (!api) return null;
  const base = api.url.replace(/\/rest\/v1$/, "");
  return { url: `${base}/functions/v1/ads`, key: api.key, origin: base };
}

export async function fetchSponsoredAd(category: string, signal?: AbortSignal): Promise<SponsoredAd | null> {
  const f = functionsBase();
  // プレビュー用のビルド（公開しない）だけで、枠の見た目を撮るための仮の広告を出す。本番のビルドでは使わない
  if (!f) return process.env.NEXT_PUBLIC_PREVIEW === "1" ? previewAd : null;
  if (!/^[a-z0-9-]{1,40}$/.test(category)) return null;
  try {
    const res = await fetch(f.url, {
      method: "POST",
      headers: { apikey: f.key, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "serve", category }),
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return parseSponsoredAd(await res.json(), f.origin);
  } catch {
    return null;
  }
}

/** クリックを数える（ページの移動を待たせない。失敗しても何もしない） */
export function countSponsoredClick(id: string) {
  const f = functionsBase();
  if (!f || !UUID.test(id)) return;
  try {
    void fetch(f.url, { method: "POST", headers: { apikey: f.key, "Content-Type": "application/json" }, body: JSON.stringify({ action: "click", id }), keepalive: true });
  } catch {
    // 数えられなくてもリンクは開く
  }
}
