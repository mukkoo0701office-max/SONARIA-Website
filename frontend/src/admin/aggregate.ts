// 集計の純粋な関数（画面から切り離してテストする。tests/adminAggregate.test.mjs）。
// 注: node のテストから直接読み込むため、型以外の import は書かない

import type { AnalyticsMetric, Inquiry, RevenueCategory, RevenueEntry } from "./types";

export const ym = (iso: string) => iso.slice(0, 7);

/** 直近 n か月の YYYY-MM（古い順） */
export function lastMonths(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** 直近 n 日の YYYY-MM-DD（古い順） */
export function lastDays(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return out;
}

export type RevenueSummary = { gross: number; paid: number; unpaid: number; expense: number; fee: number; refund: number; profit: number };

/** 収益の集計。粗利益 = 売上 − 返金 − 手数料 − 経費 */
export function summarizeRevenue(entries: readonly RevenueEntry[]): RevenueSummary {
  const s = { gross: 0, paid: 0, unpaid: 0, expense: 0, fee: 0, refund: 0, profit: 0 };
  for (const e of entries) {
    s.gross += e.amount;
    if (e.paymentStatus === "paid") s.paid += e.amount;
    else if (e.paymentStatus === "unpaid") s.unpaid += e.amount;
    s.expense += e.expense;
    s.fee += e.fee;
    s.refund += e.refund;
  }
  s.profit = s.gross - s.refund - s.fee - s.expense;
  return s;
}

/** 変化率（前の値が 0 なら null） */
export function changeRatio(current: number, previous: number): number | null {
  return previous === 0 ? null : (current - previous) / previous;
}

/** 期間ごと × カテゴリーごとの売上 */
export function revenueByPeriod(entries: readonly RevenueEntry[], keys: readonly string[], keyOf: (e: RevenueEntry) => string, categories: readonly RevenueCategory[]) {
  const table: Record<RevenueCategory, number[]> = Object.fromEntries(categories.map((c) => [c, keys.map(() => 0)])) as Record<RevenueCategory, number[]>;
  const index = new Map(keys.map((k, i) => [k, i]));
  for (const e of entries) {
    const i = index.get(keyOf(e));
    if (i === undefined || !table[e.category]) continue;
    table[e.category][i] += e.amount;
  }
  return table;
}

/** 日ごとの PV・訪問者 */
export function trafficByDay(metrics: readonly AnalyticsMetric[], days: readonly string[]) {
  const index = new Map(days.map((d, i) => [d, i]));
  const pv = days.map(() => 0);
  const visitors = days.map(() => 0);
  for (const m of metrics) {
    const i = index.get(m.date);
    if (i === undefined) continue;
    pv[i] += m.pageviews;
    visitors[i] += m.visitors;
  }
  return { pv, visitors };
}

/** 日ごとの値を週（7 日ずつ）・月にまとめる */
export function bucket(days: readonly string[], values: readonly number[], by: "day" | "week" | "month") {
  if (by === "day") return { labels: [...days], values: [...values] };
  const labels: string[] = [];
  const out: number[] = [];
  days.forEach((d, i) => {
    const key = by === "month" ? d.slice(0, 7) : days[Math.floor(i / 7) * 7];
    if (labels[labels.length - 1] !== key) {
      labels.push(key);
      out.push(0);
    }
    out[out.length - 1] += values[i];
  });
  return { labels, values: out };
}

/** 今日やること（案件の件数）。運指・運弓・録音・演奏依頼は金額の確定と入金の確認を区別する。銀行振込の入金待ちは管理人の確認が必要なので別に数える */
/** ホームの「やること」の数字の種類。案件の一覧でも同じ条件で絞り込む（?todo=…。2026-12-21） */
export type TodoKey = "new" | "scheduling" | "priceToConfirm" | "awaitingCard" | "awaitingBank" | "inProgress";
export const todoKeys: readonly TodoKey[] = ["new", "scheduling", "priceToConfirm", "awaitingCard", "awaitingBank", "inProgress"];
type TodoTarget = Pick<Inquiry, "kind" | "caseStatus" | "billing">;
export function matchesTodo(i: TodoTarget, key: TodoKey): boolean {
  if (["completed", "cancelled", "delivered"].includes(i.caseStatus)) return false;
  const billed = i.kind === "bowing" || i.kind === "recording" || i.kind === "performance";
  switch (key) {
    case "new": return i.caseStatus === "new";
    case "scheduling": return i.caseStatus === "scheduling";
    case "priceToConfirm": return billed && !i.billing?.confirmed;
    case "awaitingCard": return i.caseStatus === "awaiting_payment" && i.billing?.paymentMethod !== "bank_transfer";
    case "awaitingBank": return i.caseStatus === "awaiting_payment" && i.billing?.paymentMethod === "bank_transfer";
    case "inProgress": return i.caseStatus === "in_progress" || i.caseStatus === "paid";
  }
}

export function todoCounts(inquiries: readonly TodoTarget[]) {
  const n = (key: TodoKey) => inquiries.filter((i) => matchesTodo(i, key)).length;
  return {
    new: n("new"),
    scheduling: n("scheduling"),
    priceToConfirm: n("priceToConfirm"),
    awaitingCard: n("awaitingCard"),
    awaitingBank: n("awaitingBank"),
    inProgress: n("inProgress"),
  };
}

// GA4 のページのパス（/ja/scores/bach-…/ など）から、言語とページの種類を決める（管理画面の「アクセス」の分類）
const SITE_LOCALES = ["ja", "en", "de", "fr", "es", "it"] as const;
export function classifyPath(path: string): { locale: AnalyticsMetric["locale"]; category: AnalyticsMetric["category"] } {
  const seg = path.split("?")[0].split("/").filter(Boolean);
  const locale = (SITE_LOCALES as readonly string[]).includes(seg[0]) ? (seg[0] as AnalyticsMetric["locale"]) : "ja";
  const rest = (SITE_LOCALES as readonly string[]).includes(seg[0]) ? seg.slice(1) : seg;
  const [a, b] = rest;
  let category: AnalyticsMetric["category"] = "other";
  if (!a) category = "home";
  else if (a === "scores") category = b ? "work" : "scores";
  else if (a === "teachers") category = b === "register" ? "form" : "teachers";
  else if (a === "apply" || a === "contact" || (a === "lessons" && (b === "book" || b === "register"))) category = "form";
  else if (["lessons", "recording", "performance", "bowing", "business"].includes(a)) category = "service";
  return { locale, category };
}

// ── 管理画面の「アクセス」を読みやすくするための集計（2026-12-11 運営者の要望） ──

/** 同じ長さの、ひとつ前の期間の日付（古い順）。days は古い順で連続していること */
export function previousDays(days: readonly string[]): string[] {
  if (!days.length) return [];
  const [y, m, d] = days[0].split("-").map(Number);
  const out: string[] = [];
  for (let i = days.length; i >= 1; i--) {
    const x = new Date(y, m - 1, d - i);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`);
  }
  return out;
}

export type PeriodComparison = { current: number; previous: number; diff: number; ratio: number | null };

/** 期間の合計を前の期間と比べる（前の期間が 0 なら変化率は出さない） */
export function comparePeriods(current: readonly number[], previous: readonly number[]): PeriodComparison {
  const c = current.reduce((a, b) => a + b, 0);
  const p = previous.reduce((a, b) => a + b, 0);
  return { current: c, previous: p, diff: c - p, ratio: changeRatio(c, p) };
}

/** ページのパスの先頭（/ja/・/en/ など）から、言語ごとの PV を数える。6 言語は 0 件でも並べ、多い順（同数は元の順） */
export function pageviewsByLocale(metrics: readonly Pick<AnalyticsMetric, "path" | "pageviews">[]): { locale: AnalyticsMetric["locale"]; value: number }[] {
  const sums = new Map<AnalyticsMetric["locale"], number>(SITE_LOCALES.map((l): [AnalyticsMetric["locale"], number] => [l, 0]));
  for (const m of metrics) {
    const l = classifyPath(m.path).locale;
    sums.set(l, (sums.get(l) ?? 0) + m.pageviews);
  }
  return SITE_LOCALES.map((locale, i) => ({ locale, value: sums.get(locale) ?? 0, i }))
    .sort((a, b) => b.value - a.value || a.i - b.i)
    .map(({ locale, value }) => ({ locale, value }));
}

/** 内訳の割合（表示した項目の合計に対する割合。合計が 0 なら 0） */
export function withShares<T extends { value: number }>(items: readonly T[]): (T & { share: number })[] {
  const total = items.reduce((a, i) => a + i.value, 0);
  return items.map((i) => ({ ...i, share: total ? i.value / total : 0 }));
}

/** 日別の表の行（新しい日が先） */
export function dailyRows(days: readonly string[], pv: readonly number[], visitors: readonly number[]): { date: string; pv: number; visitors: number }[] {
  return days.map((date, i) => ({ date, pv: pv[i] ?? 0, visitors: visitors[i] ?? 0 })).reverse();
}

/**
 * 前の期間との比較に使う日付。GA4 は集計に 24〜48 時間かかるため、今日と昨日（lag 日）を外し、
 * 集計が済んだ直近 n 日（current）と、その前の n 日（previous）を比べる。どちらも古い順
 */
export function comparisonWindows(today: Date, n: number, lag = 2): { current: string[]; previous: string[] } {
  const current = lastDays(new Date(today.getFullYear(), today.getMonth(), today.getDate() - lag), n);
  return { current, previous: previousDays(current) };
}

/**
 * 期間の合計（画面上部の大きな数字）。PV は表示中の期間（今日・昨日を含む）の日別の和で、日別の表・グラフと必ず一致させる。
 * 訪問者は GA4 で期間をまとめて数えた実数（totals）があればそれを使い、無ければ日別の和を出して exact=false にする
 * （日別の和は同じ人を重ねて数えるため、期間の実人数ではない）。2026-12-11 claude-hub #74
 */
export function periodTotals(
  traffic: { pv: readonly number[]; visitors: readonly number[] },
  totals: { pageviews: number; visitors: number } | null,
): { pv: number; visitors: number; exact: boolean } {
  const pv = traffic.pv.reduce((a, b) => a + b, 0);
  if (totals) return { pv, visitors: totals.visitors, exact: true };
  return { pv, visitors: traffic.visitors.reduce((a, b) => a + b, 0), exact: false };
}

/** 日ごとの訪問者を、GA4 で日付だけに分けた実数で置き換える（ページごとの重ねた数えを外す）。実数の無い日は元の値 */
export function exactDailyVisitors(days: readonly string[], fallback: readonly number[], daily: readonly { date: string; visitors: number }[] | null): number[] {
  if (!daily) return [...fallback];
  const m = new Map(daily.map((d) => [d.date, d.visitors]));
  return days.map((d, i) => m.get(d) ?? fallback[i] ?? 0);
}
