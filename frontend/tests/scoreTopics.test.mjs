// 楽譜検索の「編成から選ぶ」入口（docs/decisions/0027）
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import catalog from "../src/data/scores/catalog.json" with { type: "json" };
import { getDictionary } from "../src/data/dictionaries/index.ts";
import { matchesTopic, topicIds, topicPhotoOf, topicPhotos } from "../src/data/scores/topics.ts";
import { filtersFromSearch, filtersToSearch, initialFilters, matchesFilters } from "../src/lib/scores/filters.ts";
import { detectForm } from "../src/lib/scores/forms.ts";
import { workOptions } from "../src/lib/scores/stages.ts";

const css = fs.readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const work = (o) => ({ title: { ja: "", en: "" }, composer: { ja: "", en: "" }, composerId: "x", players: 1, formation: "other", instruments: [], genre: "piece", era: "romantic", ...o });
const topicsOf = (o) => {
  const w = work(o);
  return topicIds.filter((id) => matchesTopic(w, detectForm(w.title), id));
};

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("9 つの入口それぞれに色があり、文字はどちらの地の色の上でも 4.5:1 以上。同じ色は無い", () => {
  const seen = new Set();
  for (const id of topicIds) {
    const m = new RegExp(`\\.topic-${id} \\{ --topic-from: (#[0-9a-f]{6}); --topic-to: (#[0-9a-f]{6}); --topic-ink: (#[0-9a-f]{6}); \\}`).exec(css);
    assert.ok(m, `${id} の色が無い`);
    for (const bg of [m[1], m[2]]) assert.ok(ratio(m[3], bg) >= 4.5, `${id}: ${ratio(m[3], bg).toFixed(2)}`);
    seen.add(m[2]);
  }
  assert.equal(seen.size, topicIds.length);
});

test("名前は 6 言語とも全部あり、写真のファイルもある", () => {
  for (const l of ["ja", "en", "de", "fr", "es", "it"]) {
    const t = getDictionary(l).scores;
    assert.ok(t.topicHeading);
    for (const id of topicIds) assert.ok(t.topicOptions[id], `${l} ${id}`);
  }
  for (const id of topicIds) assert.ok(fs.existsSync(new URL(`../public${topicPhotos[topicPhotoOf(id)].src}`, import.meta.url)), id);
});

test("チェロの入口は、無伴奏・ピアノと・協奏曲をまとめる。弦楽四重奏は入れない", () => {
  assert.deepEqual(topicsOf({ title: { ja: "無伴奏チェロ組曲", en: "Cello Suites" }, formation: "solo-string", instruments: ["cello"], genre: "suite" }), ["cello"]);
  assert.deepEqual(topicsOf({ title: { ja: "チェロ・ソナタ第3番", en: "" }, formation: "cello-piano", instruments: ["cello", "piano"], genre: "sonata" }), ["cello"]);
  assert.deepEqual(topicsOf({ title: { ja: "チェロ協奏曲 ロ短調", en: "" }, formation: "solo-orchestra", instruments: ["cello", "piano"], genre: "concerto" }), ["cello"]);
  assert.deepEqual(topicsOf({ title: { ja: "弦楽四重奏曲第1番", en: "" }, formation: "string-quartet", instruments: ["cello", "viola", "violin"], genre: "chamber" }), ["string-quartet"]);
});

test("ヴァイオリン協奏曲の入口に、題名に楽器名の無い《四季》・スペイン交響曲も入り、ほかの楽器の協奏曲は入らない", () => {
  const c = { formation: "solo-orchestra", instruments: ["bass", "cello", "viola", "violin"], genre: "concerto" };
  for (const ja of ["ヴァイオリン協奏曲 ホ短調", "協奏曲集《四季》より「冬」", "スペイン交響曲", "生徒のための協奏曲第2番 ト長調", "2つのヴァイオリンのための協奏曲 ニ短調"]) assert.deepEqual(topicsOf({ ...c, title: { ja, en: "" } }), ["violin-concerto"], ja);
  for (const ja of ["オーボエ協奏曲 ハ長調", "クラリネット協奏曲 イ長調", "ブランデンブルク協奏曲第3番", "合奏協奏曲集 Op.6"]) assert.deepEqual(topicsOf({ ...c, title: { ja, en: "" } }), [], ja);
  assert.deepEqual(topicsOf({ ...c, title: { ja: "ヴィオラ協奏曲 ニ長調", en: "" } }), ["viola"]);
});

test("ヴァイオリンの練習曲は、ソナタ・小品の入口に入れない", () => {
  const w = { formation: "solo-string", instruments: ["violin"] };
  assert.deepEqual(topicsOf({ ...w, title: { ja: "無伴奏ヴァイオリンのためのソナタとパルティータ", en: "" }, genre: "sonata" }), ["violin-pieces"]);
  assert.deepEqual(topicsOf({ ...w, title: { ja: "42の練習曲", en: "" }, genre: "etude" }), []);
});

test("どの入口にも、公開中の楽譜が 1 つ以上ある", () => {
  // scoring を検索の「編成」に読み替える（catalog.ts と同じ。ここで要る分だけ）
  const fmt = { "violin-duo": "string-duo", violin: "solo-string", viola: "solo-string", cello: "solo-string" };
  const ws = catalog.works.map((w) => work({ title: w.title, formation: fmt[w.scoring] ?? w.scoring, instruments: w.instruments, genre: w.genre }));
  for (const id of topicIds) assert.ok(ws.some((w) => matchesTopic(w, detectForm(w.title), id)), id);
});

test("入口の条件は URL に残り、知らない値は無視する", () => {
  assert.equal(filtersToSearch({ ...initialFilters, topic: "cello" }), "?topic=cello");
  assert.equal(filtersFromSearch("?topic=cello").topic, "cello");
  assert.equal(filtersFromSearch("?topic=guitar").topic, "all");
  const w = work({ formation: "string-trio", instruments: ["violin", "viola", "cello"], title: { ja: "弦楽三重奏曲", en: "" } });
  assert.ok(matchesFilters(w, { ...initialFilters, topic: "string-trio" }));
  assert.ok(!matchesFilters(w, { ...initialFilters, topic: "string-quartet" }));
});

test("曲種を「ヴァイオリン協奏曲」に足した作品も、検索の候補に曲名が残る（《四季》を削らない）", () => {
  const ws = ["協奏曲集《四季》より「春」", "スペイン交響曲", "生徒のための協奏曲第2番 ト長調"].map((ja, i) => ({ slug: `w${i}`, title: { ja, en: "" }, composerId: "x" }));
  const labels = workOptions(ws, "x", "violin-concerto", "ja").map((o) => o.label);
  assert.deepEqual([...labels].sort(), ["《四季》より「春」", "スペイン交響曲", "第2番 ト長調"].sort());
});
