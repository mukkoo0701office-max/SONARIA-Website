import { test } from "node:test";
import assert from "node:assert/strict";
import { changeRatio, todoCounts, lastDays, lastMonths, revenueByPeriod, summarizeRevenue } from "../src/admin/aggregate.ts";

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
  assert.deepEqual(classifyPath("/ja/scores/category/string-quartet/"), { locale: "ja", category: "scores" });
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

test("アクセス: 内訳の割合", async () => {
  const { withShares } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(withShares([{ value: 3 }, { value: 1 }]).map((x) => x.share), [0.75, 0.25]);
  assert.deepEqual(withShares([{ value: 0 }]).map((x) => x.share), [0]);
});

const day = (date, pageviews, visitors) => ({ date, pageviews, visitors });

test("アクセス: 期間は昨日まで。今日は入れない", async () => {
  const { closedDays } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(closedDays(new Date(2026, 0, 2), 3), ["2025-12-30", "2025-12-31", "2026-01-01"]);
  assert.equal(closedDays(new Date(2026, 11, 24), 7).at(-1), "2026-12-23");
});

test("アクセス: 折れ線は記録が始まった日から。抜けた日は 0、記録が無ければ空", async () => {
  const { dailySeries, firstRecordDay } = await import("../src/admin/aggregate.ts");
  const daily = [day("2026-12-03", 9, 4), day("2026-12-01", 0, 0), day("2026-12-05", 5, 2)];
  assert.equal(firstRecordDay(daily), "2026-12-03");
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
  assert.deepEqual(dailySeries(days, daily), [day("2026-12-03", 9, 4), day("2026-12-04", 0, 0), day("2026-12-05", 5, 2)]);
  assert.deepEqual(dailySeries(days, []), []);
});

test("アクセス: 1 日の最高は訪問者で決め、同じ数なら先の日", async () => {
  const { bestDay } = await import("../src/admin/aggregate.ts");
  assert.equal(bestDay([day("2026-12-05", 5, 8), day("2026-12-03", 90, 7), day("2026-12-04", 9, 8)]).date, "2026-12-04");
  assert.equal(bestDay([]), null);
  assert.equal(bestDay([day("2026-12-05", 0, 0)]), null);
});

test("アクセス: 前の期間が全部記録されているときだけ比べる", async () => {
  const { closedDays, periodCoverage } = await import("../src/admin/aggregate.ts");
  const today = new Date(2026, 11, 24);
  const w7 = closedDays(today, 7); // 12/17〜12/23。前は 12/10〜12/16
  const w30 = closedDays(today, 30);
  assert.deepEqual(periodCoverage(w7, "2026-12-07"), { recorded: 7, full: true, comparable: true });
  assert.deepEqual(periodCoverage(w7, "2026-12-10"), { recorded: 7, full: true, comparable: true });
  assert.deepEqual(periodCoverage(w7, "2026-12-11"), { recorded: 7, full: true, comparable: false });
  assert.deepEqual(periodCoverage(w30, "2026-12-07"), { recorded: 17, full: false, comparable: false });
  assert.deepEqual(periodCoverage(w30, null), { recorded: 0, full: false, comparable: false });
});

test("アクセス: 楽譜は 6 言語のページを 1 作品にまとめ、ほかのページは数えない", async () => {
  const { workRows, pageRows } = await import("../src/admin/aggregate.ts");
  const m = (path, pageviews, visitors) => ({ path, pageviews, visitors });
  const rows = [m("/ja/scores/elgar-salut/", 5, 3), m("/en/scores/elgar-salut/", 2, 2), m("/ja/scores/", 50, 40), m("/ja/", 9, 9), m("/ja/scores/bach-air/?x=1", 4, 4), m("/ja/", 1, 1), m("/ja/scores/category/string-quartet/", 8, 8)];
  assert.deepEqual(workRows(rows), [
    { key: "elgar-salut", pageviews: 7, visitors: 5 },
    { key: "bach-air", pageviews: 4, visitors: 4 },
  ]);
  assert.deepEqual(pageRows(rows)[0], { key: "/ja/scores/", pageviews: 50, visitors: 40 });
  assert.deepEqual(pageRows(rows)[1], { key: "/ja/", pageviews: 10, visitors: 10 });
});

test("アクセス: 縦の目盛りは 0 から、5 段以内の整数", async () => {
  const { axisTicks } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(axisTicks(497), [0, 100, 200, 300, 400, 500]);
  assert.deepEqual(axisTicks(0), [0, 1]);
  for (const v of [1, 3, 7, 10, 12, 26, 60, 99, 101, 251, 999, 1000, 1700, 7300]) {
    const k = axisTicks(v);
    assert.ok(k.length <= 6 && k.at(-1) >= v && k.every(Number.isInteger), `${v}: ${k}`);
  }
});

test("アクセス: 流入元は同じサイトの別の名前を 1 つにまとめる", async () => {
  const { knownSource, mergeByLabel } = await import("../src/admin/aggregate.ts");
  assert.deepEqual(["google", "(direct)", "t.co", "x.com", "l.instagram.com", "chatgpt.com", "(not set)", "example.com", "googleblog.example"].map(knownSource), ["google", "direct", "x", "x", "instagram", "chatgpt", "unknown", null, null]);
  assert.deepEqual(mergeByLabel([{ label: "t.co", value: 3 }, { label: "example.com", value: 9 }, { label: "x.com", value: 8 }], (r) => knownSource(r) ?? r), [
    { label: "x", value: 11 },
    { label: "example.com", value: 9 },
  ]);
});

