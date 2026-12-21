// 楽器違いの版（Edition.arrangement）のまとめ方（2026-12-21 運営者の指示：同じ曲の楽器違いの版を 1 ページに載せる）
import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangementGroups, hasScoring, workInstruments, workScorings } from "../src/data/scores/arrangements.ts";

const ed = (id, arrangement) => ({ id, label: { ja: id, en: id }, source: { type: "imslp" }, rights: { status: "pending", basis: "" }, assets: [], ...(arrangement ? { arrangement } : {}) });
const work = (scoring, editions, instruments = ["viola", "piano"]) => ({ scoring, instruments, editions });

test("楽器違いの版が無い作品は 1 まとまりのまま", () => {
  const w = work("violin-piano", [ed("a"), ed("b")], ["violin", "piano"]);
  assert.deepEqual(workScorings(w), ["violin-piano"]);
  assert.equal(arrangementGroups(w).length, 1);
  assert.equal(arrangementGroups(w)[0].editions.length, 2);
});

test("元の編成が先、残りはヴァイオリン→ヴィオラ→チェロの順", () => {
  const w = work("viola-piano", [ed("cello", "cello-piano"), ed("orig"), ed("violin", "violin-piano")]);
  assert.deepEqual(workScorings(w), ["viola-piano", "violin-piano", "cello-piano"]);
  assert.deepEqual(arrangementGroups(w).map((g) => g.editions.map((e) => e.id)), [["orig"], ["violin"], ["cello"]]);
});

test("楽器違いの版の楽器・編成でも見つかる", () => {
  const w = work("viola-piano", [ed("orig"), ed("cello", "cello-piano")]);
  assert.ok(hasScoring(w, "cello-piano"));
  assert.ok(!hasScoring(w, "violin-piano"));
  assert.deepEqual(workInstruments(w), ["viola", "piano", "cello"]);
});

test("元の編成の版が無くても、ある版だけのまとまりにする", () => {
  const w = work("cello-piano", [ed("violin", "violin-piano")]);
  assert.deepEqual(arrangementGroups(w).map((g) => g.scoring), ["violin-piano"]);
});
