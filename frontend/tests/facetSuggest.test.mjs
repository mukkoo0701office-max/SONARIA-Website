// 楽譜検索の入力補完: 編成・楽器・種類・時代・人数の候補（2026-12-05 運営者の指示: 作曲家からでなくても絞れる）
import { test } from "node:test";
import assert from "node:assert/strict";
import { facetSuggest, matchesFacets } from "../src/lib/scores/facetSuggest.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";

const t = getDictionary("ja").scores;
const labels = { fmt: t.formationOptions, inst: t.instrumentOptions, genre: t.genreOptions, era: t.eraOptions, players: t.playersOptions };
const works = [
  { formation: "string-quartet", instruments: ["violin", "viola", "cello"], genre: "chamber", era: "classical", players: 4 },
  { formation: "string-quartet", instruments: ["violin", "viola", "cello"], genre: "chamber", era: "romantic", players: 4 },
  { formation: "solo-string", instruments: ["cello"], genre: "suite", era: "baroque", players: 1 },
  { formation: "violin-piano", instruments: ["violin", "piano"], genre: "sonata", era: "classical", players: 2 },
];

test("表示名と別名で当たる（弦楽四重奏・カルテット・ヴィオラ・バロック）", () => {
  const q = (s) => facetSuggest(s, works, labels).map((o) => `${o.kind}:${o.value}:${o.count}`);
  assert.ok(q("弦楽四重奏").includes("fmt:string-quartet:2"));
  assert.ok(q("カルテット").includes("fmt:string-quartet:2"));
  assert.ok(q("カルテット").includes("players:4:2"));
  assert.ok(q("ヴィオラ").includes("inst:viola:2"));
  assert.ok(q("ばろっく").includes("era:baroque:1"));
  assert.ok(q("チェロ").includes("inst:cello:3"));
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
