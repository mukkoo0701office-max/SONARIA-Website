// バナーを押した後、1 文字打っただけで、その編成の中の作曲家が候補に出ることを、公開中の作品で 6 言語とも確かめる（docs/decisions/0035）
import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestComposerList, workSummaries as works } from "../src/data/scores/catalog.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";
import { topicIds } from "../src/data/scores/topics.ts";
import { facetLabelsOf, facetSuggest, matchesFacets } from "../src/lib/scores/facetSuggest.ts";
import { suggest } from "../src/lib/scores/suggest.ts";

const langs = ["ja", "en", "de", "fr", "es", "it"];

test("9 つの編成 × 6 言語: いちばん作品の多い作曲家が、名前の 1 文字目で候補に出る", () => {
  for (const l of langs) {
    const lc = l === "ja" ? "ja" : "en";
    const composers = suggestComposerList(l);
    for (const topic of topicIds) {
      const scoped = works.filter((w) => w.slug && matchesFacets(w, { topic }));
      const n = (id) => scoped.filter((w) => w.composerId === id).length;
      const top = [...composers].sort((a, b) => n(b.id) - n(a.id))[0];
      const letter = [...(lc === "ja" ? top.name.ja : top.name.en.split(/\s+/).pop())][0];
      const r = suggest(letter, scoped, composers, lc);
      assert.ok(r.composers.some((c) => c.id === top.id && c.count === n(top.id)), `${l} ${topic} ${letter}`);
      // 選んだ編成に無い作曲家は出さない
      for (const c of r.composers) assert.ok(n(c.id) > 0, `${l} ${topic} ${c.name}`);
    }
  }
});

test("ひらがな・カタカナ・変換中の全角の英字のどれでも同じ作曲家が先頭に出る", () => {
  const scoped = works.filter((w) => w.slug && matchesFacets(w, { topic: "string-quartet" }));
  const composers = suggestComposerList("ja");
  const first = (q) => suggest(q, scoped, composers, "ja").composers[0]?.id;
  for (const q of ["べ", "ベ", "ｂ", "b"]) assert.equal(first(q), "beethoven", q);
  // 「J.S.バッハ」も、頭の「J.S.」を外した姓で比べる
  assert.equal(suggest("ば", works.filter((w) => w.slug), composers, "ja").composers[0]?.name, "J.S.バッハ");
  // 「ヴ」は「ヴァ」「ヴィ」の途中。ブラームスではなく、ヴで始まる人を出す
  const v = suggest("ヴ", works.filter((w) => w.slug), composers, "ja").composers.map((c) => c.id);
  assert.ok(v.includes("vivaldi") && !v.includes("brahms"), v.join(","));
  for (const q of ["は", "ハ", "ｈ"]) assert.equal(first(q), "haydn", q);
});

test("その文字で始まるものが無いときは、途中に含むものを出す", () => {
  const scoped = works.filter((w) => w.slug && matchesFacets(w, { topic: "cello" }));
  const r = suggest("ら", scoped, suggestComposerList("ja"), "ja");
  assert.ok(r.composers.length + r.works.length > 0);
});

test("編成を選んだ後は、足しても結果が減らない条件を候補に出さない", () => {
  const labels = facetLabelsOf(getDictionary("ja").scores);
  const kinds = (sel) => facetSuggest("ヴ", works, labels, sel).map((o) => o.label);
  assert.ok(kinds({}).includes("ヴァイオリン"));
  assert.ok(!kinds({ topic: "string-quartet" }).includes("ヴァイオリン"));
});
