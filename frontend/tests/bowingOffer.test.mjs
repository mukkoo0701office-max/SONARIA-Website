import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { offersBowing } from "../src/lib/scores/bowingOffer.ts";

const w = (scoring, parts) => ({ scoring, editions: [{ assets: parts.map((part) => ({ part })) }] });

test("運指・運弓の案内: ヴァイオリンの楽譜がある作品だけに出す", () => {
  assert.equal(offersBowing(w("violin-piano", ["score"])), true);
  assert.equal(offersBowing(w("string-quartet", ["violin1", "violin2", "viola", "cello"])), true);
  assert.equal(offersBowing(w("solo-orchestra", ["solo", "violin1", "violin2", "viola", "cello", "bass"])), true);
  assert.equal(offersBowing(w("piano", ["piano"])), false);
  assert.equal(offersBowing(w("cello-piano", ["cello", "piano"])), false);
  assert.equal(offersBowing(w("viola-piano", ["viola", "piano"])), false);
  assert.equal(offersBowing(w("other", ["score"])), false);
  // 協奏曲：独奏パートの名前が solo・other でも、楽器にヴァイオリンがあれば出す。チェロ協奏曲には出さない
  assert.equal(offersBowing({ ...w("solo-orchestra", ["solo", "piano"]), instruments: ["piano", "violin"] }), true);
  assert.equal(offersBowing({ ...w("solo-orchestra", ["cello", "piano"]), instruments: ["cello", "piano"] }), false);
  // 楽器の項目が空の協奏曲は、題名で拾う
  assert.equal(offersBowing({ ...w("solo-orchestra", ["other"]), instruments: [], title: { ja: "ヴァイオリン協奏曲 ニ長調", en: "Violin Concerto in D major" } }), true);
  // 総譜だけの弦楽合奏・弦楽二重奏
  assert.equal(offersBowing(w("string-orchestra", ["score"])), true);
  assert.equal(offersBowing(w("string-duo", ["score"])), true);
});

test("運指・運弓の案内: 本物の楽譜ライブラリで、ピアノ独奏に出ず、弦楽四重奏には出る", () => {
  const cat = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url)));
  const works = Array.isArray(cat) ? cat : cat.works;
  for (const x of works.filter((x) => x.scoring === "piano")) assert.equal(offersBowing(x), false, x.id);
  for (const x of works.filter((x) => x.scoring === "string-quartet")) assert.equal(offersBowing(x), true, x.id);
  // 題名にヴァイオリンが入る作品（協奏曲・ソナタ・二重奏）には全部出る。チェロ協奏曲には出ない
  for (const x of works.filter((x) => /ヴァイオリン/.test(x.title.ja ?? ""))) assert.equal(offersBowing(x), true, x.id);
  // チェロ協奏曲は、オーケストラのヴァイオリンのパート譜まで載っている作品（例：ハイドン第1番）を除いて出さない
  const hasViolinPart = (x) => x.editions.some((e) => e.assets.some((a) => ["violin", "violin1", "violin2"].includes(a.part)));
  for (const x of works.filter((x) => /^チェロ協奏曲/.test(x.title.ja ?? "") && !hasViolinPart(x))) assert.equal(offersBowing(x), false, x.id);
});

test("運指・運弓の案内: 作品ページで、ダウンロードの欄の中と広告枠のすぐ後に置かない", () => {
  const src = readFileSync(new URL("../src/app/[locale]/scores/[workId]/page.tsx", import.meta.url), "utf8");
  const banner = src.indexOf("<BowingBanner");
  const scoresEnd = src.indexOf("</section>", src.indexOf('aria-labelledby="scores"'));
  const sponsored = src.indexOf("<SponsoredSlot");
  const report = src.indexOf('aria-labelledby="report"');
  const amazon = src.indexOf("<AmazonRelated");
  assert.ok(banner > scoresEnd, "ダウンロードの欄の外にある");
  assert.ok(sponsored < report && report < banner, "広告枠との間に「誤りの報告」がある");
  assert.ok(banner < src.indexOf('aria-labelledby="explore"') && banner < amazon, "Amazon 枠との間に「探す」がある");
});
