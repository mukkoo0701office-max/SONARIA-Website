// 楽譜のカテゴリページ（まとめのページ。docs/decisions/0047）。公開中の作品のデータで確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { categoryDefs } from "../src/data/scores/categories.ts";
import { categoryPicks } from "../src/data/scores/categoryPicks.ts";
import { ja } from "../src/data/dictionaries/ja.ts";
import { en } from "../src/data/dictionaries/en.ts";
import { de } from "../src/data/dictionaries/de.ts";
import { fr } from "../src/data/dictionaries/fr.ts";
import { es } from "../src/data/dictionaries/es.ts";
import { it } from "../src/data/dictionaries/it.ts";

const works = JSON.parse(fs.readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8")).works;
const shown = works.filter((w) => w.editions.some((e) => ["approved", "pending"].includes(e.rights.status) && e.assets.length > 0));
const def = (id) => categoryDefs.find((c) => c.id === id);
const inCat = (id) => shown.filter(def(id).match);
const LOCALES = ["ja", "en", "de", "fr", "es", "it"];

test("ID が重ならず、名前・説明・見出し用の名前が 6 言語そろっている", () => {
  assert.equal(new Set(categoryDefs.map((c) => c.id)).size, categoryDefs.length);
  for (const c of categoryDefs)
    for (const l of LOCALES) {
      assert.ok(c.name[l], `${c.id} name ${l}`);
      assert.ok(c.intro[l], `${c.id} intro ${l}`);
      if (c.pageName) assert.ok(c.pageName[l], `${c.id} pageName ${l}`);
    }
});

test("旧サイトの「楽譜倉庫」9 つに当たるカテゴリがあり、どれも中身がある", () => {
  for (const id of ["violin-concerto", "violin-pieces", "string-orchestra", "string-quartet", "string-trio", "string-duo", "viola", "cello", "piano"]) assert.ok(inCat(id).length >= 4, `${id}: ${inCat(id).length}`);
});

test("ヴァイオリン協奏曲に、ほかの楽器の協奏曲と合奏協奏曲が混ざらない。《四季》・スペイン交響曲・ザイツは入る", () => {
  const ids = inCat("violin-concerto").map((w) => w.id);
  for (const id of ["mendelssohn-violin-concerto", "vivaldi-four-seasons-spring", "lalo-symphonie-espagnole", "seitz-student-concerto-2", "bach-double-violin-concerto"]) assert.ok(ids.includes(id), id);
  for (const id of ["dvorak-cello-concerto", "mozart-clarinet-concerto", "corelli-christmas-concerto"]) assert.ok(!ids.includes(id), id);
});

test("チェロ・ヴィオラに、伴奏のパート譜があるだけの曲が混ざらない。題名に楽器名の無い独奏曲は入る", () => {
  const cello = inCat("cello").map((w) => w.id);
  for (const id of ["dvorak-cello-concerto", "haydn-cello-concerto-1", "tchaikovsky-rococo-variations", "bach-cello-suites"]) assert.ok(cello.includes(id), id);
  for (const id of ["mozart-oboe-concerto", "handel-concerti-grossi-op6"]) assert.ok(!cello.includes(id), id);
  const viola = inCat("viola").map((w) => w.id);
  assert.ok(viola.includes("brahms-viola-sonata-1"));
  assert.ok(viola.includes("reger-viola-suites-op131d")); // 説明文の「無伴奏の曲と、ピアノとの曲」に当たる作品がある
  assert.ok(!viola.includes("vivaldi-concerto-two-violins-rv522"));
  assert.ok(inCat("violin-pieces").some((w) => w.id === "mozart-rondo-k373"));
});

test("名曲・小品にソナタ・練習曲・協奏曲が混ざらない", () => {
  for (const w of inCat("violin-pieces")) assert.ok(!["sonata", "etude", "concerto"].includes(w.genre), w.id);
});

test("選び方の入口: 作品が公開中で、そのカテゴリに入っていて、重ならない。見出しは 6 言語", () => {
  const ids = new Set(shown.map((w) => w.id));
  for (const [cat, picks] of Object.entries(categoryPicks)) {
    assert.ok(def(cat), cat);
    const members = new Set(inCat(cat).map((w) => w.id));
    const all = picks.flatMap((p) => p.works);
    assert.equal(new Set(all).size, all.length, `${cat}: 同じ作品が 2 度ある`);
    for (const id of all) {
      assert.ok(ids.has(id), `${cat}: 公開中でない ${id}`);
      assert.ok(members.has(id), `${cat}: カテゴリに入っていない ${id}`);
    }
    for (const p of picks) for (const l of LOCALES) assert.ok(p.heading[l], `${cat}/${p.id} ${l}`);
  }
});

test("title と説明文: 長すぎず、title は全カテゴリで違う", () => {
  const dicts = { ja, en, de, fr, es, it };
  for (const [l, d] of Object.entries(dicts)) {
    const t = d.library.category;
    const titles = categoryDefs.map((c) => t.metaTitle((c.pageName ?? c.name)[l]));
    assert.equal(new Set(titles).size, titles.length, l);
    for (const x of titles) assert.ok(x.length <= (l === "ja" ? 34 : 64), `${l}: ${x}（${x.length}）`);
    for (const c of categoryDefs) {
      const s = t.metaDescription(c.name[l], 30, "");
      const long = t.metaDescription(c.name[l], 118, l === "ja" ? "メンデルスゾーン、ヴィエニアフスキー、ヴィヴァルディ" : "Mendelssohn, Tchaikovsky, Saint-Saëns");
      assert.ok(s.length >= 40 && long.length <= (l === "ja" ? 120 : 200), `${l} ${c.id}: ${s.length}〜${long.length}`);
      assert.ok(!/undefined|null/.test(s + long));
    }
  }
});
