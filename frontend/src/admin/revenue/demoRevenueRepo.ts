// 月ごとの収益のデモ（管理画面のデモモードだけ。名前も金額も架空）。日付は「今日」を基準に作る
import type { RevenueRow, RevenueWaiting } from "../types";
import type { RevenueRepo } from "./repo";

const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));
const todayTokyo = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());

export function createDemoRevenueRepo(): RevenueRepo {
  const today = todayTokyo();
  const [y, m] = today.split("-").map(Number);
  /** n か月前の d 日 */
  const at = (n: number, d: number) => {
    const x = new Date(Date.UTC(y, m - 1 - n, d));
    return x.toISOString().slice(0, 10);
  };
  let seq = 0;
  const row = (o: Partial<RevenueRow> & Pick<RevenueRow, "day" | "title" | "amount">): RevenueRow => {
    const lesson = (o.source ?? "lesson") === "lesson";
    return { source: "lesson", ref: `demo-rev-${++seq}`, category: "lesson", currency: "JPY", paid: false, paidOn: null, paidBy: null, note: null, autoAmount: lesson ? o.amount : null, linkId: lesson ? "lr-4" : null, ...o };
  };
  const paid = (r: RevenueRow, by: RevenueRow["paidBy"] = "mark"): RevenueRow => ({ ...r, paid: true, paidOn: r.day, paidBy: by });
  const all: RevenueRow[] = [];
  for (let n = 5; n >= 0; n--) {
    all.push(row({ source: "monthly", ref: "st-a", linkId: "st-a", autoAmount: 20000, day: at(n, 4), title: "デモ 花子", amount: 20000, note: "monthly" }), row({ day: at(n, 4), title: "デモ 花子", amount: 0, note: "monthly_included" }), row({ day: at(n, 18), title: "デモ 花子", amount: 0, note: "monthly_included" }), row({ day: at(n, 9), title: "デモ 次郎", amount: 6000 }));
    if (n % 2 === 0) all.push(row({ day: at(n, 23), title: "デモ 次郎", amount: 6000 }));
    if (n === 4 || n === 1) all.push(row({ source: "payment", category: "recording", day: at(n, 12), title: "デモ 録音の依頼", amount: 9000, linkId: "demo-inq-2" }));
    if (n === 3) all.push(row({ source: "manual", category: "performance", day: at(n, 15), title: "デモ 演奏の謝礼", amount: 30000 }));
  }
  all.push(row({ day: at(1, 20), title: "デモ 太郎", amount: 1000, note: "first" }), row({ day: at(1, 22), title: "デモ 次郎", amount: 6000, note: "cancel_charged" }), row({ source: "payment", category: "bowing", day: at(1, 25), title: "Demo Client", amount: 3000, currency: "USD", linkId: "demo-inq-3" }));
  // 前の前の月までは入金済み。先月は一部だけ
  let rows = all.filter((r) => r.day <= today).map((r) => (r.source === "payment" ? paid(r, "payment") : r.day < at(1, 1) || r.day === at(1, 4) ? paid(r) : r));
  let waiting: RevenueWaiting[] = [
    { requestId: "lr-1", name: "デモ 三郎", days: [at(1, 14), at(1, 16)], suggested: 6000, monthly: false },
    { requestId: "lr-6", name: "デモ 花子", days: [at(1, 27)], suggested: 0, monthly: true },
  ];
  const edit = (ref: string, patch: Partial<RevenueRow>) => {
    rows = rows.map((r) => (r.ref === ref ? { ...r, ...patch } : r));
  };
  const mark = (paidOn: string | null): Partial<RevenueRow> => ({ paid: !!paidOn, paidOn, paidBy: paidOn ? "mark" : null });
  const seen = new Set<string>();

  return {
    get: () => wait({ today, rows: [...rows].sort((a, b) => b.day.localeCompare(a.day)), upcoming: 2, waiting: [...waiting] }),
    async setLesson(id, amount, paidOn) {
      const r = rows.find((x) => x.ref === id);
      if (!r) throw new Error("not_found");
      edit(id, { amount: amount ?? r.autoAmount ?? 0, ...mark(paidOn) });
      await wait(null);
    },
    async setMonthly(studentId, month, amount, paidOn) {
      rows = rows.map((r) => (r.source === "monthly" && r.ref === studentId && r.day.startsWith(month) ? { ...r, amount: amount ?? r.autoAmount ?? 0, ...mark(paidOn) } : r));
      await wait(null);
    },
    async saveEntry(id, key, v) {
      if (v.day > today) throw new Error("future_day");
      if (id) edit(id, { day: v.day, category: v.category, title: v.title, amount: v.amount, ...mark(v.paidOn) });
      else if (!seen.has(key)) {
        seen.add(key);
        rows = [...rows, row({ source: "manual", day: v.day, category: v.category, title: v.title, amount: v.amount, ...mark(v.paidOn) })];
      }
      await wait(null);
    },
    async deleteEntry(id) {
      rows = rows.filter((r) => r.ref !== id);
      await wait(null);
    },
    async markMonthPaid(month) {
      rows = rows.map((r) => (r.day.startsWith(month) && !r.paid && r.amount > 0 ? paid(r) : r));
      await wait(null);
    },
    async recordLesson(requestId, day, amount, paidOn) {
      const w = waiting.find((x) => x.requestId === requestId);
      if (!w) throw new Error("invalid_state");
      waiting = waiting.filter((x) => x !== w);
      rows = [...rows, row({ day, title: w.name, amount, note: w.monthly ? "monthly_included" : null, linkId: requestId, ...mark(paidOn) })];
      await wait(null);
    },
  };
}
