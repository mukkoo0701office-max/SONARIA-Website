// 楽譜検索の入力補完: 編成・楽器・種類・時代・人数の候補（2026-12-05 運営者の指示: 作曲家からでなくても絞れる）
import { test } from "node:test";
import assert from "node:assert/strict";
import { facetLabelsOf, facetSuggest, matchesFacets } from "../src/lib/scores/facetSuggest.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";

const t = getDictionary("ja").scores;
const labels = facetLabelsOf(t);
const works = [
  { formation: "string-quartet", instruments: ["violin", "viola", "cello"], genre: "chamber", era: "classical", players: 4 },
  { formation: "string-quartet", instruments: ["violin", "viola", "cello"], genre: "chamber", era: "romantic", players: 4 },
  { formation: "solo-string", instruments: ["cello"], genre: "suite", era: "baroque", players: 1 },
  { formation: "violin-piano", instruments: ["violin", "piano"], genre: "sonata", era: "classical", players: 2 },
];

test("表示名と別名で当たる（弦楽四重奏・カルテット・ヴィオラ・バロック）", () => {
  const q = (s) => facetSuggest(s, works, labels).map((o) => `${o.kind}:${o.value}:${o.count}`);
  assert.ok(q("弦楽四重奏").includes("topic:string-quartet:2"));
  assert.ok(q("カルテット").includes("topic:string-quartet:2"));
  assert.ok(q("カルテット").includes("players:4:2"));
  assert.ok(q("ヴィオラ").includes("inst:viola:2"));
  assert.ok(q("ばろっく").includes("era:baroque:1"));
  assert.ok(q("チェロ").includes("inst:cello:3"));
  // 編成のバナーも候補に出る。中身が同じ「編成」の弦楽四重奏は、重ねて出さない（2026-12-24）
  assert.ok(q("チェロ").includes("topic:cello:1"));
  assert.ok(!q("弦楽四重奏").some((x) => x.startsWith("fmt:string-quartet")));
});

test("0 件の候補・「その他」・選択済みの種類は出さない。件数は選んだ条件に当てはまる作品で数える", () => {
  assert.equal(facetSuggest("コントラバス", works, labels).length, 0);
  assert.equal(facetSuggest("その他", works, labels).length, 0);
  const withEra = facetSuggest("チェロ", works, labels, { era: "classical" });
  assert.deepEqual(withEra.find((o) => o.kind === "inst"), { kind: "inst", value: "cello", label: "チェロ", count: 1 });
  assert.equal(facetSuggest("古典派", works, labels, { era: "baroque" }).filter((o) => o.kind === "era").length, 0);
});

test("選んだ条件で作品を絞る（すべての条件を満たすもの）", () => {
  assert.equal(works.filter((w) => matchesFacets(w, { inst: "violin", era: "classical" })).length, 2);
  assert.equal(works.filter((w) => matchesFacets(w, { players: "1" })).length, 1);
  assert.equal(works.filter((w) => matchesFacets(w, {})).length, 4);
});

test("譜面の種類も検索欄の候補に出る（2026-12-24 に下の絞り込みから移した）", () => {
  const ws = [{ ...works[0], sheet: "both" }, { ...works[1], sheet: "parts" }, { ...works[2], sheet: "score" }];
  const of = (s) => facetSuggest(s, ws, labels).filter((o) => o.kind === "sheet").map((o) => `${o.value}:${o.count}`);
  assert.ok(of("パート譜").includes("parts:2"));
  assert.ok(of("スコア").includes("score:2"));
});
