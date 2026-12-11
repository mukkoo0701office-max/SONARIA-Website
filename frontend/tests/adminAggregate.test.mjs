import { test } from "node:test";
import assert from "node:assert/strict";
import { bucket, changeRatio, todoCounts, lastDays, lastMonths, revenueByPeriod, summarizeRevenue, trafficByDay } from "../src/admin/aggregate.ts";

const entry = (o) => ({ id: "x", category: "lesson", amount: 0, currency: "JPY", occurredOn: "2026-11-01", fee: 0, expense: 0, refund: 0, paymentStatus: "paid", source: "manual", certainty: "confirmed", ...o });

test("粗利益は 売上 − 返金 − 手数料 − 経費", () => {
  const s = summarizeRevenue([entry({ amount: 10000, fee: 360, expense: 1000 }), entry({ amount: 5000, refund: 1000, paymentStatus: "unpaid" })]);
  assert.equal(s.gross, 15000);
  assert.equal(s.paid, 10000);
  assert.equal(s.unpaid, 5000);
  assert.equal(s.profit, 15000 - 1000 - 360 - 1000);
});

test("前の値が 0 なら変化率は出さない", () => {
  assert.equal(changeRatio(100, 0), null);
  assert.equal(changeRatio(150, 100), 0.5);
});

test("期間の並びは古い順で、年をまたぐ", () => {
  assert.deepEqual(lastMonths(new Date(2026, 0, 15), 3), ["2025-11", "2025-12", "2026-01"]);
  assert.deepEqual(lastDays(new Date(2026, 2, 1), 2), ["2026-02-28", "2026-03-01"]);
});

test("カテゴリー別・月別の集計は範囲外を数えない", () => {
  const t = revenueByPeriod(
    [entry({ amount: 100, occurredOn: "2026-10-03" }), entry({ amount: 50, occurredOn: "2026-11-09" }), entry({ amount: 999, occurredOn: "2025-01-01" })],
    ["2026-10", "2026-11"],
    (e) => e.occurredOn.slice(0, 7),
    ["lesson", "adsense"],
  );
  assert.deepEqual(t.lesson, [100, 50]);
  assert.deepEqual(t.adsense, [0, 0]);
});

test("日別のアクセスを週・月にまとめる", () => {
  const days = lastDays(new Date(2026, 10, 14), 14);
  const { pv } = trafficByDay([{ date: days[0], pageviews: 5, visitors: 3 }, { date: days[13], pageviews: 7, visitors: 4 }], days);
  assert.equal(pv[0], 5);
  assert.deepEqual(bucket(days, pv, "week").values, [5, 7]);
  assert.deepEqual(bucket(days, pv, "month").values, [12]);
});

test("今日やること: 新規・金額の確定待ち・入金待ち（カード／振込）・制作中を数える", () => {
  const c = todoCounts([
    { kind: "bowing", caseStatus: "new" },
    { kind: "recording", caseStatus: "scheduling", billing: { confirmed: { amount: 9000, currency: "JPY", at: "" } } },
    { kind: "bowing", caseStatus: "awaiting_payment", billing: { paymentMethod: "bank_transfer", confirmed: { amount: 1000, currency: "JPY", at: "" } } },
    { kind: "performance", caseStatus: "awaiting_payment", billing: { paymentMethod: "card", confirmed: { amount: 100, currency: "USD", at: "" } } },
    { kind: "recording", caseStatus: "in_progress", billing: { confirmed: { amount: 9000, currency: "JPY", at: "" } } },
    { kind: "lesson", caseStatus: "new" },
    { kind: "bowing", caseStatus: "cancelled" },
  ]);
  assert.deepEqual(c, { new: 2, scheduling: 1, priceToConfirm: 1, awaitingCard: 1, awaitingBank: 1, inProgress: 1 });
});

test("GA4 のページのパスを言語・種類に分ける（管理画面の「アクセス」）", async () => {
  const { classifyPath } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(classifyPath("/ja/"), { locale: "ja", category: "home" });
  assert.deepEqual(classifyPath("/en/scores/"), { locale: "en", category: "scores" });
  assert.deepEqual(classifyPath("/de/scores/bach-cello-suites/"), { locale: "de", category: "work" });
  assert.deepEqual(classifyPath("/ja/teachers/register/"), { locale: "ja", category: "form" });
  assert.deepEqual(classifyPath("/ja/teachers/"), { locale: "ja", category: "teachers" });
  assert.deepEqual(classifyPath("/ja/lessons/book/"), { locale: "ja", category: "form" });
  assert.deepEqual(classifyPath("/ja/lessons/"), { locale: "ja", category: "service" });
  assert.deepEqual(classifyPath("/ja/about/?x=1"), { locale: "ja", category: "other" });
  assert.deepEqual(classifyPath("/"), { locale: "ja", category: "home" });
});

test("アクセス: 前の期間は同じ長さで、月・年をまたぐ", async () => {
  const { previousDays } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(previousDays(["2026-03-01", "2026-03-02"]), ["2026-02-27", "2026-02-28"]);
  assert.deepEqual(previousDays(["2026-01-01"]), ["2025-12-31"]);
  assert.equal(previousDays(lastDays(new Date(2026, 11, 11), 30)).length, 30);
  assert.deepEqual(previousDays([]), []);
});

test("アクセス: 期間の合計を前の期間と比べる（前が 0 なら変化率なし）", async () => {
  const { comparePeriods } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(comparePeriods([10, 20], [5, 10]), { current: 30, previous: 15, diff: 15, ratio: 1 });
  assert.deepEqual(comparePeriods([3], [0, 0]), { current: 3, previous: 0, diff: 3, ratio: null });
  assert.equal(comparePeriods([5], [10]).ratio, -0.5);
});

test("アクセス: 言語別の PV はパスの先頭で分け、6 言語を多い順に並べる", async () => {
  const { pageviewsByLocale } = await import("../src/admin/aggregate.ts");
  const r = pageviewsByLocale([
    { path: "/en/scores/", pageviews: 5 },
    { path: "/ja/", pageviews: 3 },
    { path: "/fr/teachers/", pageviews: 7 },
    { path: "/en/", pageviews: 4 },
  ]);
  assert.deepEqual(r.map((x) => x.locale), ["en", "fr", "ja", "de", "es", "it"]);
  assert.deepEqual(r.map((x) => x.value), [9, 7, 3, 0, 0, 0]);
});

test("アクセス: 内訳の割合と、日別の表（新しい日が先）", async () => {
  const { withShares, dailyRows } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(withShares([{ value: 3 }, { value: 1 }]).map((x) => x.share), [0.75, 0.25]);
  assert.deepEqual(withShares([{ value: 0 }]).map((x) => x.share), [0]);
  assert.deepEqual(dailyRows(["2026-12-01", "2026-12-02"], [1, 2], [1, 1]), [
    { date: "2026-12-02", pv: 2, visitors: 1 },
    { date: "2026-12-01", pv: 1, visitors: 1 },
  ]);
});

test("アクセス: 比較は今日・昨日を外した直近 n 日と、その前の n 日", async () => {
  const { comparisonWindows } = await import("../src/admin/aggregate.ts");
  const w = comparisonWindows(new Date(2026, 11, 11), 7);
  assert.deepEqual(w.current, ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
  assert.deepEqual(w.previous, ["2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  // 月初は前の月へ、年初は前の年へまたぐ
  const j = comparisonWindows(new Date(2026, 0, 2), 3);
  assert.deepEqual(j.current, ["2025-12-29", "2025-12-30", "2025-12-31"]);
  assert.deepEqual(j.previous, ["2025-12-26", "2025-12-27", "2025-12-28"]);
  assert.equal(comparisonWindows(new Date(2026, 11, 11), 30, 0).current.at(-1), "2026-12-11");
});

test("期間の合計：今日・昨日を含む表示中の期間の PV を足し、日別の表と一致する（claude-hub #74）", async () => {
  const { lastDays, trafficByDay, periodTotals, dailyRows } = await import("../src/admin/aggregate.ts");
  const days = lastDays(new Date(2026, 11, 11), 7);
  const m = (date, pageviews, visitors) => ({ date, path: "/ja/", pageviews, visitors, locale: "ja", category: "home", source: "analytics_api" });
  const traffic = trafficByDay([m("2026-12-09", 32, 18), m("2026-12-10", 368, 106), m("2026-12-11", 284, 111)], days);
  const p = periodTotals(traffic, null);
  assert.equal(p.pv, 684);
  assert.equal(p.pv, dailyRows(days, traffic.pv, traffic.visitors).reduce((a, r) => a + r.pv, 0));
  // 実数が無いときは日別の和（重ねて数える）で、exact=false
  assert.equal(p.visitors, 235);
  assert.equal(p.exact, false);
  // GA4 の期間の実数があれば訪問者はそれを使う（日別の和にはしない）
  const e = periodTotals(traffic, { pageviews: 684, visitors: 190 });
  assert.equal(e.visitors, 190);
  assert.equal(e.exact, true);
  assert.equal(e.pv, 684);
});

test("期間の合計：データが無い期間は 0 で、exact は実数の有無で決まる", async () => {
  const { lastDays, trafficByDay, periodTotals } = await import("../src/admin/aggregate.ts");
  const days = lastDays(new Date(2026, 11, 11), 30);
  const t = trafficByDay([], days);
  assert.deepEqual(periodTotals(t, null), { pv: 0, visitors: 0, exact: false });
  assert.deepEqual(periodTotals(t, { pageviews: 0, visitors: 0 }), { pv: 0, visitors: 0, exact: true });
});

test("日ごとの訪問者は GA4 の日別の実数で置き換え、無い日は元の値", async () => {
  const { exactDailyVisitors } = await import("../src/admin/aggregate.ts");
  const days = ["2026-12-09", "2026-12-10", "2026-12-11"];
  assert.deepEqual(exactDailyVisitors(days, [18, 106, 111], [{ date: "2026-12-10", visitors: 90 }]), [18, 90, 111]);
  assert.deepEqual(exactDailyVisitors(days, [18, 106, 111], null), [18, 106, 111]);
});
