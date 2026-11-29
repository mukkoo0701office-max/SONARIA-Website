import { test } from "node:test";
import assert from "node:assert/strict";
import { formationGroups, formationOrder, formations } from "../src/data/works.ts";

// 編成の表示順（検索画面）。並べ替えで既存の編成が検索できなくならないこと
test("編成の表示順は、すべての編成を 1 回ずつ含む", () => {
  assert.equal(formationOrder.length, formations.length);
  assert.deepEqual([...formationOrder].sort(), [...formations].sort());
  assert.equal(new Set(formationOrder).size, formationOrder.length);
});

test("弦楽器だけ → ピアノと → 管弦楽・その他、弦楽器だけは人数の少ない順", () => {
  assert.deepEqual(formationGroups.map((g) => g.key), ["strings", "piano", "orchestra"]);
  assert.deepEqual(formationGroups[0].items, ["solo-string", "string-duo", "string-trio", "string-quartet", "quintet", "string-orchestra"]);
});
