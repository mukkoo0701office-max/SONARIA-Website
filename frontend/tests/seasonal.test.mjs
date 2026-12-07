// 月替わりの背景・土日・記念日の判定
import { test } from "node:test";
import assert from "node:assert/strict";
import { previewDate, seasonalState } from "../src/lib/seasonal.ts";

test("月と土日を判定する", () => {
  const sat = seasonalState(new Date(2026, 11, 5)); // 2026-12-05 は土曜
  assert.equal(sat.month, 12);
  assert.equal(sat.weekend, true);
  assert.equal(seasonalState(new Date(2026, 11, 7)).weekend, false); // 月曜
  assert.equal(seasonalState(new Date(2026, 11, 6)).weekend, true); // 日曜
});

test("音楽の記念日（6/21・10/1）", () => {
  assert.deepEqual(seasonalState(new Date(2027, 5, 21)).special, { kind: "musicDay", key: "musicDay" });
  assert.deepEqual(seasonalState(new Date(2027, 9, 1)).special, { kind: "musicDay", key: "internationalMusicDay" });
  assert.equal(seasonalState(new Date(2027, 9, 2)).special, null);
});

test("誕生日は年月日まである作曲家だけ（年だけのデータは使わない）", () => {
  const cs = [{ id: "a", born: "1756" }, { id: "b", born: "1810-03-01" }];
  assert.deepEqual(seasonalState(new Date(2027, 2, 1), cs).special, { kind: "birthday", composerId: "b", year: 1810 });
  assert.equal(seasonalState(new Date(2027, 0, 27), cs).special, null);
});

test("確認用の ?seasonal=YYYY-MM-DD", () => {
  assert.equal(previewDate("?seasonal=2026-04-04")?.getMonth(), 3);
  assert.equal(previewDate("?seasonal=2026-02-31"), null);
  assert.equal(previewDate("?q=x"), null);
});
