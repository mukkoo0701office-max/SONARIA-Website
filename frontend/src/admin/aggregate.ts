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

// ── 「アクセス」の画面（2026-12-24 業務用の作り直し。今日／直近 7 日／直近 30 日、日ごとの折れ線、楽譜・流入元の表） ──

export type DailyTraffic = { date: string; pageviews: number; visitors: number };

/** 昨日までの直近 n 日（古い順）。今日は集計の途中なので、期間の合計・比較・折れ線には入れない */
export function closedDays(today: Date, n: number): string[] {
  return lastDays(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1), n);
}

/** 記録が始まった日（PV か訪問者が 1 以上の、いちばん古い日）。記録が無ければ null */
export function firstRecordDay(daily: readonly DailyTraffic[]): string | null {
  return daily.reduce<string | null>((a, r) => (r.pageviews > 0 || r.visitors > 0) && (a === null || r.date < a) ? r.date : a, null);
}

/** 折れ線に出す日。記録が始まる前の日は出さない。アクセスが無かった日（GA4 が行を返さない日）は 0 */
export function dailySeries(days: readonly string[], daily: readonly DailyTraffic[]): DailyTraffic[] {
  const first = firstRecordDay(daily);
  if (first === null) return [];
  const byDate = new Map(daily.map((r) => [r.date, r]));
  return days.filter((d) => d >= first).map((date) => byDate.get(date) ?? { date, pageviews: 0, visitors: 0 });
}

/** 1 日の訪問者の最高（同じ数なら先に出した日）。記録が無ければ null */
export function bestDay(daily: readonly DailyTraffic[]): DailyTraffic | null {
  return [...daily].sort((a, b) => a.date.localeCompare(b.date)).reduce<DailyTraffic | null>((a, r) => (r.visitors > (a?.visitors ?? 0) ? r : a), null);
}

/**
 * 期間のうち記録がある日数と、前の期間と比べてよいか。
 * 記録が前の期間の途中から始まっているときは比べない（記録の短い期間と比べると、伸びが大きく見えすぎる）
 */
export function periodCoverage(days: readonly string[], first: string | null): { recorded: number; full: boolean; comparable: boolean } {
  if (first === null) return { recorded: 0, full: false, comparable: false };
  const recorded = days.filter((d) => d >= first).length;
  const prev = previousDays(days);
  return { recorded, full: recorded === days.length, comparable: prev.length > 0 && first <= prev[0] };
}

export type PageRow = { key: string; pageviews: number; visitors: number };

/** ページごとの PV と訪問者（日ごとの人数を足した延べ人数）。多い順 */
export function pageRows(metrics: readonly Pick<AnalyticsMetric, "path" | "pageviews" | "visitors">[]): PageRow[] {
  return sumBy(metrics, (m) => m.path.split("?")[0]);
}

/** 楽譜（作品ページ）ごとの PV と訪問者。6 言語のページは 1 つの作品にまとめる。key は作品 ID（/ja/scores/<ID>/） */
export function workRows(metrics: readonly Pick<AnalyticsMetric, "path" | "pageviews" | "visitors">[]): PageRow[] {
  return sumBy(metrics, (m) => (classifyPath(m.path).category === "work" ? (/\/scores\/([^/?]+)/.exec(m.path)?.[1] ?? null) : null));
}

function sumBy(metrics: readonly Pick<AnalyticsMetric, "path" | "pageviews" | "visitors">[], keyOf: (m: Pick<AnalyticsMetric, "path">) => string | null): PageRow[] {
  const map = new Map<string, PageRow>();
  for (const m of metrics) {
    const key = keyOf(m);
    if (!key) continue;
    const row = map.get(key) ?? { key, pageviews: 0, visitors: 0 };
    row.pageviews += m.pageviews;
    row.visitors += m.visitors;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.visitors - a.visitors || b.pageviews - a.pageviews || a.key.localeCompare(b.key));
}

/** 縦の目盛り。0 から始め、5 段以内のきりのよい数で区切る */
export function axisTicks(max: number): number[] {
  const top = Math.max(1, max);
  const p = Math.pow(10, Math.floor(Math.log10(top)));
  const step = Math.max(1, [0.2, 0.25, 0.5, 1, 2].map((k) => k * p).find((k) => Number.isInteger(k) && top / k <= 5) ?? p);
  const out = [0];
  while (out[out.length - 1] < top) out.push(out[out.length - 1] + step);
  return out;
}

/** GA4 の流入元の名前を、同じサイトでまとめるための短い名前にする（知らない名前は null） */
export function knownSource(raw: string): string | null {
  const s = raw.toLowerCase();
  if (s === "(direct)" || s === "direct") return "direct";
  if (s === "(not set)" || s === "") return "unknown";
  if (s === "other") return "other";
  const rules: [RegExp, string][] = [
    [/^google(\.|$)/, "google"],
    [/(^|\.)bing(\.|$)/, "bing"],
    [/(^|\.)yahoo(\.|$)/, "yahoo"],
    [/duckduckgo/, "duckduckgo"],
    [/^(t\.co|x\.com|twitter(\.com)?|x \(twitter\))$/, "x"],
    [/(^|\.)instagram(\.|$)/, "instagram"],
    [/(^|\.)facebook(\.|$)/, "facebook"],
    [/(^|\.)youtube(\.|$)/, "youtube"],
    [/(^|\.)tiktok(\.|$)/, "tiktok"],
    [/chatgpt|openai/, "chatgpt"],
    [/(^|\.)imslp(\.|$)/, "imslp"],
  ];
  return rules.find(([re]) => re.test(s))?.[1] ?? null;
}

/** 名前を付け替えた結果、同じ名前になった行を足し合わせる（多い順） */
export function mergeByLabel(rows: readonly { label: string; value: number }[], labelOf: (raw: string) => string): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(labelOf(r.label), (map.get(labelOf(r.label)) ?? 0) + r.value);
  return [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
