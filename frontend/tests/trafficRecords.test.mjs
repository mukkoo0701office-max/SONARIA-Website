import { test } from "node:test";
import assert from "node:assert/strict";
import { dayRecord, dynamicsProgress, fillDays, historyWindows, mondayOf, shiftDay, weekRecord } from "../src/admin/records/records.ts";

const run = (start, visitors, k = 5) => visitors.map((v, i) => ({ date: shiftDay(start, i), visitors: v, pageviews: v * k }));

test("数え始めから今日までを 365 日以内に分け、すき間も重なりも無い", () => {
  assert.deepEqual(historyWindows("2026-12-23"), [{ from: "2026-11-01", to: "2026-12-23" }]);
  const w = historyWindows("2028-02-10");
  assert.equal(w[w.length - 1].to, "2028-02-10");
  for (let i = 1; i < w.length; i++) assert.equal(w[i].from, shiftDay(w[i - 1].to, 1));
  assert.deepEqual(historyWindows("2027-10-31"), [{ from: "2026-11-01", to: "2027-10-31" }]);
});

test("数え始めは最初に数字のある日。抜けた日は 0、順番が乱れていても古い順", () => {
  const days = fillDays([{ date: "2026-12-12", pageviews: 9, visitors: 3 }, { date: "2026-12-09", pageviews: 5, visitors: 2 }, { date: "2026-12-01", pageviews: 0, visitors: 0 }], "2026-12-13");
  assert.deepEqual(days.map((d) => [d.date, d.visitors]), [["2026-12-09", 2], ["2026-12-10", 0], ["2026-12-11", 0], ["2026-12-12", 3], ["2026-12-13", 0]]);
  assert.deepEqual(fillDays([], "2026-12-13"), []);
});

test("最高記録と、今日からの残り。下がった日はそのまま", () => {
  const r = dayRecord(run("2026-12-07", [50, 90, 70, 60, 40, 30, 20, 10, 12]), "visitors");
  assert.deepEqual(r.best, { date: "2026-12-08", value: 90 });
  assert.deepEqual(r.before, { date: "2026-12-07", value: 50 });
  assert.equal(r.isNew, false);
  assert.equal(r.now, 12);
  assert.equal(r.gap, 78);
  assert.equal(dayRecord(run("2026-12-07", [0, 0]), "visitors"), null);
});

test("新記録は、7日分たまったあとの今日か昨日だけ。同じ値では新記録にしない", () => {
  const base = [10, 20, 30, 40, 50, 60, 70];
  assert.equal(dayRecord(run("2026-12-07", base), "visitors").isNew, false); // 7日目まではお祝いしない
  assert.equal(dayRecord(run("2026-12-07", [...base, 80]), "visitors").isNew, true); // 今日
  assert.equal(dayRecord(run("2026-12-07", [...base, 80, 5]), "visitors").isNew, true); // 昨日
  assert.equal(dayRecord(run("2026-12-07", [...base, 80, 5, 5]), "visitors").isNew, false); // おととい
  const tie = dayRecord(run("2026-12-07", [...base, 70]), "visitors");
  assert.equal(tie.isNew, false);
  assert.equal(tie.best.date, "2026-12-13");
  assert.equal(tie.gap, 0);
});

test("週の記録は月曜から日曜の PV の和", () => {
  assert.equal(mondayOf("2026-12-20"), "2026-12-14");
  assert.equal(mondayOf("2026-12-21"), "2026-12-21");
  const days = run("2026-12-09", [10, 10, 10, 10, 10, 20, 20, 20, 20, 20, 20, 20, 5], 1); // 12/9(水)〜12/21(月)
  const w = weekRecord(days);
  assert.deepEqual(w.best, { date: "2026-12-14", value: 140 });
  assert.deepEqual(w.before, { date: "2026-12-07", value: 50 });
  assert.equal(w.isNew, false);
  assert.equal(w.now, 5);
  assert.equal(w.gap, 135);
  assert.equal(weekRecord(days.slice(0, 12)).isNew, true); // 今週が最高
  assert.equal(weekRecord(days.slice(0, 3)).isNew, false); // 最初の週は祝わない
});

test("強弱記号バッジ: 届いた段の日付・次の段・くさびの埋まり具合", () => {
  const p = dynamicsProgress(run("2026-12-07", [8, 60, 40, 150]));
  assert.deepEqual(p.steps.map((s) => s.reachedOn), ["2026-12-08", "2026-12-08", "2026-12-10", null, null, null, null]);
  assert.deepEqual(p.next, { mark: "mf", at: 200, gap: 50 });
  assert.ok(Math.abs(p.fill - 3 / 7) < 1e-9); // mp と mf の中間
  const low = dynamicsProgress(run("2026-12-07", [5]));
  assert.deepEqual(low.next, { mark: "pp", at: 10, gap: 5 });
  assert.ok(Math.abs(low.fill - 0.25 / 7) < 1e-9);
  // ちょうど届いた段は、その記号の真ん中まで埋まる
  assert.ok(Math.abs(dynamicsProgress(run("2026-12-07", [100])).fill - 2.5 / 7) < 1e-9);
  const top = dynamicsProgress(run("2026-12-07", [3000]));
  assert.equal(top.next, null);
  assert.equal(top.fill, 1);
});
