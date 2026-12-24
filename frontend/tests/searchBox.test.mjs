// 楽譜検索の検索欄の中身と検索条件の行き来（docs/decisions/0032）。
// バナーを押した時と、同じ言葉を手で打った時の結果が、6 言語とも食い違わないことを、公開中の作品で確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { workSummaries as works } from "../src/data/scores/catalog.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";
import { topicIds } from "../src/data/scores/topics.ts";
import { facetLabelsOf } from "../src/lib/scores/facetSuggest.ts";
import { filtersFromSearch, filtersToSearch, hasConditions, initialFilters, looseMode, matchesFilters, mergeSearch } from "../src/lib/scores/filters.ts";
import { conditionsFrom, emptyValue, isEmptyValue, readWords, removedConditions, topicConditions, valueOf } from "../src/lib/scores/searchBox.ts";

const langs = ["ja", "en", "de", "fr", "es", "it"];
const labelsOf = (l) => facetLabelsOf(getDictionary(l).scores);
const search = (f) => {
  const loose = looseMode(works, f);
  return works.filter((w) => matchesFilters(w, f, undefined, loose)).map((w) => w.slug);
};
const typed = (l, q, extra = {}) => readWords(works, conditionsFrom(works, initialFilters, { ...emptyValue, q, ...extra }), labelsOf(l));

test("バナーの名前を手で打つと、バナーを押したのと同じ条件・同じ結果になる（6 言語・9 つ全部）", () => {
  for (const l of langs)
    for (const id of topicIds) {
      const f = typed(l, labelsOf(l).topic[id]);
      const pressed = { ...initialFilters, topic: id };
      assert.deepEqual(f, pressed, `${l} ${id}`);
      assert.ok(search(f).length > 0, `${l} ${id}`);
    }
});

test("続けて作曲家名を足しても同じ。順番・空白・ひらがな・ヴ／バの違いも吸収する", () => {
  const want = search({ ...initialFilters, topic: "string-quartet", q: "ハイドン" });
  assert.ok(want.length > 1);
  for (const q of ["弦楽四重奏 ハイドン", "ハイドン 弦楽四重奏", "ハイドン　弦楽 四重奏", "弦楽四重奏曲 はいどん"]) {
    const f = typed("ja", q);
    assert.equal(f.topic, "string-quartet", q);
    assert.deepEqual(search(f), want, q);
  }
  assert.equal(typed("ja", "バイオリン協奏曲").topic, "violin-concerto");
  assert.equal(typed("ja", "ヴァイオリン ソナタ・小品").topic, "violin-pieces");
  assert.equal(typed("en", "violin concerto").topic, "violin-concerto");
});

test("曲名や作曲家名の検索は変えない（条件の名前に見えても、曲名に当たる言葉はそのまま探す）", () => {
  for (const q of ["ソナタ", "ヴァイオリン", "チェロ", "ピアノ", "バッハ", "春", "チェロ 組曲"]) assert.deepEqual(typed("ja", q), { ...initialFilters, q }, q);
  // 楽器の名前がバナーの名前と同じ言語でも、ほかの言葉と一緒なら曲名として探す
  assert.deepEqual(typed("de", "Klavier Trio"), { ...initialFilters, q: "Klavier Trio" });
  assert.deepEqual(typed("fr", "sonate piano"), { ...initialFilters, q: "sonate piano" });
});

test("絞り込みの欄にあった条件は、検索欄に打っても効く（前は 0 件だった言葉）", () => {
  const c = (q) => {
    const { q: rest, ...f } = typed("ja", q);
    return [filtersToSearch(f), rest];
  };
  assert.deepEqual(c("バロック"), ["?era=baroque", ""]);
  assert.deepEqual(c("2人"), ["?players=2", ""]);
  assert.deepEqual(c("室内楽曲"), ["?genre=chamber", ""]);
  assert.deepEqual(c("ヴァイオリンとピアノ"), ["?fmt=violin-piano", ""]);
  assert.deepEqual(c("両方あり"), ["?sheet=both", ""]);
  assert.deepEqual(c("バロック バッハ"), ["?era=baroque", "バッハ"]);
  for (const q of ["バロック", "2人", "室内楽曲", "ヴァイオリンとピアノ", "両方あり"]) assert.ok(search(typed("ja", q)).length > 0, q);
});

test("検索欄の例の言葉は、6 言語とも、その 1 語で探すと当たる", () => {
  for (const l of langs) {
    const words = getDictionary(l).scores.placeholder.replace(/^(例：|e\.g\. |z\. B\. |ex\. |p\. ej\. |es\. )/, "").split(/、|, /);
    assert.equal(words.length, 3, l);
    for (const w of words) assert.ok(search(typed(l, w)).length > 0, `${l} ${w}`);
  }
});

test("前からあるリンクは壊さない: 絞り込みつきの URL は全部検索欄のチップになり、結果も同じ", () => {
  for (const url of ["?inst=viola&fmt=string-quartet", "?genre=sonata&era=baroque", "?players=4", "?sheet=parts", "?kind=ballade", "?topic=cello&q=バッハ", "?composer=beethoven&kind=string-quartet&work=beethoven-string-quartet-6", "?ensemble=piano", "?form=sonata", "?fmt=other"]) {
    const before = filtersFromSearch(url);
    const f = readWords(works, before, labelsOf("ja"));
    assert.deepEqual(search(f), search(before), url);
    assert.ok(search(f).length > 0, url);
    assert.ok(!isEmptyValue(valueOf(f)), url);
    // 検索欄に並べて、そのまま「この条件で探す」を押しても変わらない
    assert.deepEqual(readWords(works, conditionsFrom(works, f, valueOf(f)), labelsOf("ja")), f, url);
  }
});

test("作品だけのリンクから来ても、作曲家を補って同じ 1 作品が出る", () => {
  const f = filtersFromSearch("?work=beethoven-string-quartet-6");
  assert.deepEqual(search(conditionsFrom(works, f, valueOf(f))), ["beethoven-string-quartet-6"]);
});

test("条件に読むと 0 件になる組み合わせは、読み替えずに 1 語でも当たる作品を出す（前と同じ結果）", () => {
  for (const [l, q] of [["ja", "ベートーヴェン ヴァイオリン協奏曲"], ["ja", "ショパン 弦楽四重奏"], ["ja", "ショスタコーヴィチ 弦楽四重奏"], ["ja", "弦楽四重奏 楽譜"], ["ja", "弦楽四重奏 初心者"], ["ja", "バロック モーツァルト"], ["ja", "ショパン スコア"], ["en", "string quartet score"], ["en", "string quartet sheet music"]]) {
    const plain = { ...initialFilters, q };
    assert.ok(search(plain).length > 0, q);
    const f = typed(l, q);
    assert.ok(search(f).length > 0, q);
    if (f.q === q) assert.deepEqual(search(f), search(plain), q);
  }
  // 前に結果が出ていた 2 語の検索が、0 件に変わらない（収録作曲家 × 条件の名前の総当たり）
  const names = [...new Set(works.map((w) => w.composer.ja.split("・").at(-1)))];
  const words = ["弦楽四重奏", "弦楽二重奏", "ピアノ曲", "ヴァイオリン協奏曲", "バロック", "2人", "室内楽曲", "パート譜あり"];
  for (const n of names) for (const w of words) if (search({ ...initialFilters, q: `${n} ${w}` }).length) assert.ok(search(typed("ja", `${n} ${w}`)).length > 0, `${n} ${w}`);
});

test("バナーの後に別の編成を打つと、編成は打った方に替わる", () => {
  assert.equal(typed("ja", "弦楽三重奏", { facets: { topic: "string-quartet" } }).topic, "string-trio");
  const f = typed("ja", "ヴァイオリンとピアノ", { facets: { topic: "string-quartet" } });
  assert.deepEqual([f.topic, f.fmt], ["all", "violin-piano"]);
});

test("バナーを押すと、検索欄に打ちかけの物があっても 0 件にならない", () => {
  const press = (topic, draft, f = initialFilters) => topicConditions(works, f, { ...emptyValue, ...draft }, topic, labelsOf("ja"));
  // 文字のまま残る物・条件として読まれる物（人数・時代・譜種）
  for (const id of topicIds)
    for (const q of ["げんがく", "2人", "バロック", "スコア", "zzz"]) {
      const f = press(id, { q });
      assert.ok(search(f).length > 0, `${q} + ${id}`);
      assert.equal(f.topic, id);
    }
  assert.deepEqual(press("string-quartet", { q: "2人" }), { ...initialFilters, topic: "string-quartet" });
  assert.deepEqual(press("string-trio", { q: "バロック" }), { ...initialFilters, topic: "string-trio" });
  // 合う言葉なら、合わせて探す
  assert.equal(press("string-quartet", { q: "ハイドン" }).q, "ハイドン");
  // 探した文字を書き足している途中なら、探した文字に戻す（バナーの件数はその文字で数えているため）
  assert.deepEqual(press("string-quartet", { q: "ハイドンzzz" }, { ...initialFilters, q: "ハイドン" }), { ...initialFilters, q: "ハイドン", topic: "string-quartet" });
  // 候補から選んだだけで、まだ探していない作曲家も、0 件になるなら外す。結果に効いている作曲家は残す
  const chopin = { sel: { composer: "chopin", form: "", work: "" } };
  assert.deepEqual(press("string-quartet", chopin), { ...initialFilters, topic: "string-quartet" });
  assert.equal(press("string-quartet", chopin, { ...initialFilters, composer: "chopin" }).composer, "chopin");
  assert.equal(press("piano", chopin).composer, "chopin");
});

test("× で外した条件だけを結果から外す。足した条件・打ちかけの文字では結果を変えない", () => {
  const f = { ...initialFilters, topic: "string-quartet", composer: "haydn", players: "4" };
  const v = valueOf(f);
  assert.equal(removedConditions(f, v), null);
  assert.equal(removedConditions(f, { ...v, q: "ひばり", facets: { ...v.facets, era: "classical" } }), null);
  assert.deepEqual(removedConditions(f, { ...v, facets: { players: "4" } }), { topic: "all" });
  assert.deepEqual(removedConditions(f, { ...v, sel: { composer: "", form: "", work: "" } }), { composer: "all" });
  // 探した文字を全部消したら、チップが残っていてもすぐ外れる
  assert.deepEqual(removedConditions({ ...f, q: "ひばり" }, v), { q: "" });
});

test("URL に書くとき、検索と関係ない項目は残す。旧形式の名前は書き直す", () => {
  assert.equal(mergeSearch("?utm_source=x&topic=cello", { ...initialFilters, topic: "viola" }), "?utm_source=x&topic=viola");
  assert.equal(mergeSearch("?utm_source=x&q=a", initialFilters), "?utm_source=x");
  assert.equal(mergeSearch("?ensemble=piano", { ...initialFilters, topic: "piano" }), "?topic=piano");
  assert.equal(hasConditions({ ...initialFilters, sort: "title", page: 3 }), false);
});

test("トップと楽譜検索ページは同じ部品を使う（写しを作らない）", () => {
  const read = (p) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.match(read("components/home/HomeScoreSearch.tsx"), /<ScoreSearch /);
  assert.match(read("app/[locale]/scores/page.tsx"), /<ScoreSearch /);
  assert.ok(!fs.existsSync(new URL("../src/components/home/ScoreQuickSearch.tsx", import.meta.url)));
});
