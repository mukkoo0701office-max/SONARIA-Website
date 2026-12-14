// 販売ページの計測（2026-12-13 claude-hub #147「販売ページの計測」・稼ぐ目標2）
// 「ページを見た」「申込フォームを開いた」「送った（決済へ進んだ）」を、商品ごとに GA4 のイベントで数える。
// - イベント名に段と商品を入れる（sales_<段>_<商品>）。GA4 側でカスタム ディメンションを登録しなくても、
//   管理画面（supabase/functions/analytics の action "funnel"）が組み込みの eventName だけで数えられるようにするため
// - 送るのはイベント名だけ。氏名・連絡先・入力内容は送らない（lib/analytics.ts の決まりのとおり）
// - 「見た」「開いた」は、同じタブで同じページを何度開いても1回だけ送る（sessionStorage。使えないときは毎回送る）
// - GA4 のタグ（components/analytics/GoogleAnalytics.tsx）は画面が動き出したあとに読み込まれる。ページを開いた直後は
//   gtag がまだ無いことがあるので、gtag ができるまで少し待ってから送り、送れたときだけ印を付ける（入口の数え漏れを防ぐ）
import { trackEvent } from "./analytics";

const RETRY_MS = 500;
const RETRY_LIMIT = 20; // 最大 10 秒待つ。それでも無ければ（プレビュー・広告ブロックなど）送らない

function hasGtag(): boolean {
  return typeof (window as unknown as { gtag?: unknown }).gtag === "function";
}

export const salesProducts = ["web", "advisory", "support", "ads"] as const;
export type SalesProduct = (typeof salesProducts)[number];
export const salesSteps = ["view", "form", "submit"] as const;
export type SalesStep = (typeof salesSteps)[number];

/** GA4 のイベント名（40文字以内・英小文字と _ だけ） */
export function salesEventName(step: SalesStep, product: SalesProduct): string {
  return `sales_${step}_${product}`;
}

/** イベント名から段と商品を読み戻す（管理画面の集計用）。知らない名前は null */
export function parseSalesEvent(name: string): { step: SalesStep; product: SalesProduct } | null {
  const m = /^sales_(view|form|submit)_([a-z]+)$/.exec(name);
  if (!m || !(salesProducts as readonly string[]).includes(m[2])) return null;
  return { step: m[1] as SalesStep, product: m[2] as SalesProduct };
}

export function trackSales(step: SalesStep, product: SalesProduct, tries = 0) {
  if (typeof window === "undefined") return;
  const name = salesEventName(step, product);
  const key = `straura_sales_${name}_${window.location.pathname}`;
  if (step !== "submit") {
    try {
      if (window.sessionStorage.getItem(key)) return;
    } catch {
      // 読めないブラウザでは、重ねて数えることがあっても送る
    }
  }
  if (!hasGtag()) {
    if (tries < RETRY_LIMIT) window.setTimeout(() => trackSales(step, product, tries + 1), RETRY_MS);
    return;
  }
  trackEvent(name);
  if (step !== "submit") {
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // 保存できなくても計測は済んでいる
    }
  }
}

/** 決済の画面へ移る前に「送った」を送り、送り出す時間を少しとってから移る（最大 300ms） */
export function trackSalesThenGo(product: SalesProduct, url: string) {
  trackSales("submit", product);
  window.setTimeout(() => window.location.assign(url), 300);
}

/**
 * 管理画面の集計: GA4 の行（イベント名・利用者数）を商品ごとの「見た・開いた・送った」にまとめる。
 * 商品の並びは salesProducts の順。どの段も 0 の商品は出さない
 */
export function summarizeSalesFunnel(rows: { event: string; users: number }[]): { product: SalesProduct; view: number; form: number; submit: number }[] {
  const out = new Map<SalesProduct, { product: SalesProduct; view: number; form: number; submit: number }>();
  for (const r of rows) {
    const p = parseSalesEvent(r.event);
    if (!p || !Number.isFinite(r.users)) continue;
    const row = out.get(p.product) ?? { product: p.product, view: 0, form: 0, submit: 0 };
    row[p.step] += r.users;
    out.set(p.product, row);
  }
  return salesProducts.flatMap((p) => {
    const r = out.get(p);
    return r && r.view + r.form + r.submit > 0 ? [r] : [];
  });
}

/** その商品に無い段（更新サポートの販売ページ）。管理画面では「—」と出す。広告枠は 2026-12-14（決定 0019）から申込ページ（/business/web/ads/apply/）があるので、3つの段を数える */
export const salesStepMissing: Record<SalesProduct, readonly SalesStep[]> = { web: [], advisory: [], support: ["view"], ads: [] };
