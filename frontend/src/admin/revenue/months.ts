// 月ごとの収益の足し算（画面から切り離してテストする。tests/revenueMonths.test.mjs）。
// 注: node のテストから直接読み込むため、型以外の import は書かない
import type { RevenueCategory, RevenueRow } from "../types";

export type RevenueMonth = {
  /** YYYY-MM */
  month: string;
  /** 収益（円） */
  total: number;
  /** そのうち入金の記録がある分（円） */
  paid: number;
  /** ドルで受けた分（セント）。円には足さない */
  usd: number;
  rows: RevenueRow[];
};

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  const n = y * 12 + (m - 1) + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
};

/** 月ごとにまとめる（新しい月が上）。収益の無い月も 0 で並べ、今月から最低 min か月は出す */
export function revenueMonths(rows: readonly RevenueRow[], today: string, min = 3): RevenueMonth[] {
  const now = today.slice(0, 7);
  const first = rows.reduce((a, r) => (r.day.slice(0, 7) < a ? r.day.slice(0, 7) : a), shift(now, 1 - min));
  const out: RevenueMonth[] = [];
  for (let month = now; month >= first; month = shift(month, -1)) {
    const own = rows.filter((r) => r.day.startsWith(month));
    const jpy = own.filter((r) => r.currency === "JPY");
    out.push({
      month,
      total: jpy.reduce((a, r) => a + r.amount, 0),
      paid: jpy.reduce((a, r) => a + (r.paid ? r.amount : 0), 0),
      usd: own.reduce((a, r) => a + (r.currency === "USD" ? r.amount : 0), 0),
      rows: own.sort((a, b) => b.day.localeCompare(a.day)),
    });
  }
  return out;
}

/** 種類ごとの合計（円。多い順） */
export function byCategory(rows: readonly RevenueRow[]): { category: RevenueCategory; total: number }[] {
  const map = new Map<RevenueCategory, number>();
  for (const r of rows) if (r.currency === "JPY") map.set(r.category, (map.get(r.category) ?? 0) + r.amount);
  return [...map].map(([category, total]) => ({ category, total })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
}

/** 入れてよい日か（今日まで。打ち間違いの古すぎる年は断る。サーバーの private.revenue_check_day と同じ） */
export const validDay = (day: string, today: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= "2000-01-01" && day <= today;

/** 入力の文字から金額（円の整数）を読む。読めなければ null */
export function parseYen(text: string): number | null {
  const s = text.normalize("NFKC").replace(/[,¥円\s]/g, "");
  return /^\d{1,9}$/.test(s) ? Number(s) : null;
}
