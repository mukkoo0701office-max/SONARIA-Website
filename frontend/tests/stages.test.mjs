// 段階的な入力補完（作曲家 → 曲種 → 作品番号）。実際のカタログで確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectForm } from "../src/lib/scores/forms.ts";
import { filtersFromSearch, filtersToSearch, initialFilters, matchesFilters } from "../src/lib/scores/filters.ts";
import {
  catalogText,
  formOptions,
  matchesNumber,
  nicknameMatches,
  parseNumberQuery,
  resolveTypedWork,
  sanitizeSelection,
  selectionForWork,
  stageOf,
  workNickname,
  workNumber,
  workOptions,
} from "../src/lib/scores/stages.ts";

const catalog = JSON.parse(fs.readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8")).works;
// 検索画面に渡す要約と同じ形（slug・曲種・作品番号）
const works = catalog.map((w) => ({ slug: w.id, title: w.title, composerId: w.composerId, form: detectForm(w.title), catalog: w.catalog ?? [] }));

test("ベートーヴェン → 弦楽四重奏曲 → 第6番 で Op.18 No.6 を作品 ID で選ぶ", () => {
  let sel = { composer: "", form: "", work: "" };
  assert.equal(stageOf(sel), "composer");

  sel = { ...sel, composer: "beethoven" };
  assert.equal(stageOf(sel), "form");
  const forms = formOptions(works, "beethoven", "ja");
  const sq = forms.find((f) => f.form === "string-quartet");
  assert.ok(sq, "弦楽四重奏曲が曲種の候補にある");
  assert.equal(sq.label, "弦楽四重奏曲");
  assert.equal(sq.count, 16);

  sel = { ...sel, form: "string-quartet" };
  assert.equal(stageOf(sel), "work");
  const list = workOptions(works, "beethoven", "string-quartet", "ja");
  assert.deepEqual(
    list.map((o) => o.number),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    "番号の順（収録済みの 16 曲だけ）",
  );
  const no6 = list.find((o) => o.number === 6);
  assert.equal(no6.slug, "beethoven-string-quartet-6");
  assert.equal(no6.label, "第6番 変ロ長調");
  assert.equal(no6.sub, "Op.18-6");

  sel = { ...sel, work: no6.slug };
  assert.equal(stageOf(sel), "done");

  // 検索の条件（URL）に作品 ID が残り、その 1 作品だけに当たる
  const f = { ...initialFilters, composer: sel.composer, kind: sel.form, work: sel.work };
  const qs = filtersToSearch(f);
  assert.equal(qs, "?kind=string-quartet&composer=beethoven&work=beethoven-string-quartet-6");
  const back = filtersFromSearch(qs);
  assert.equal(back.work, "beethoven-string-quartet-6");
  const summaries = catalog.map((w) => ({ ...works.find((x) => x.slug === w.id), composer: { ja: "", en: "" }, players: w.players, instruments: w.instruments, formation: "string-quartet", genre: w.genre, era: w.era, sheet: null }));
  const hits = summaries.filter((w) => matchesFilters(w, back));
  assert.deepEqual(
    hits.map((w) => w.slug),
    ["beethoven-string-quartet-6"],
  );
  assert.equal(catalogText(hits[0].catalog), "Op.18-6");
});

test("途中の条件でも検索できる（作曲家だけ・作曲家＋曲種だけ）", () => {
  const summaries = works.map((w) => ({ ...w, composer: { ja: "", en: "" }, sheet: null, players: 4, instruments: [], formation: "other", genre: "other", era: "classical" }));
  const onlyComposer = summaries.filter((w) => matchesFilters(w, { ...initialFilters, composer: "beethoven" }));
  assert.equal(onlyComposer.length, catalog.filter((w) => w.composerId === "beethoven").length);
  const withForm = summaries.filter((w) => matchesFilters(w, { ...initialFilters, composer: "beethoven", kind: "string-quartet" }));
  assert.equal(withForm.length, 16);
});

test("番号は数として比べる（「6」で第16番・Op.60 を出さない）", () => {
  assert.deepEqual(parseNumberQuery("6"), { kind: "no", n: 6 });
  assert.deepEqual(parseNumberQuery("第6番"), { kind: "no", n: 6 });
  assert.deepEqual(parseNumberQuery("No.6"), { kind: "no", n: 6 });
  assert.deepEqual(parseNumberQuery("Op.18-6"), { kind: "catalog", type: "op", nums: [18, 6] });
  assert.deepEqual(parseNumberQuery("op 18 no 6"), { kind: "catalog", type: "op", nums: [18, 6] });
  assert.deepEqual(parseNumberQuery("18-6"), { kind: "catalog", type: "op", nums: [18, 6] });
  assert.deepEqual(parseNumberQuery("ｏｐ１８"), { kind: "catalog", type: "op", nums: [18] });
  assert.deepEqual(parseNumberQuery("K.525"), { kind: "catalog", type: "k", nums: [525] });

  const w = (ja, en, catalog = []) => ({ slug: ja, title: { ja, en }, composerId: "x", catalog });
  assert.equal(matchesNumber(w("弦楽四重奏曲第6番", "String Quartet No. 6"), parseNumberQuery("6")), true);
  assert.equal(matchesNumber(w("弦楽四重奏曲第16番", "String Quartet No. 16"), parseNumberQuery("6")), false);
  assert.equal(matchesNumber(w("ヴァイオリン協奏曲", "Concerto", [{ type: "op", value: "60" }]), parseNumberQuery("Op.6")), false);
  // 通称の中の番号では当てない（第7番《ラズモフスキー第1番》は 1 番ではない）
  assert.equal(workNumber({ ja: "弦楽四重奏曲第7番 ヘ長調《ラズモフスキー第1番》", en: "String Quartet No. 7 “Razumovsky No. 1”" }), 7);

  // Op.18 だけなら 6 曲、Op.18-6 なら 1 曲
  assert.equal(workOptions(works, "beethoven", "string-quartet", "ja", "op18").length, 6);
  assert.deepEqual(workOptions(works, "beethoven", "string-quartet", "ja", "Op.18-6").map((o) => o.slug), ["beethoven-string-quartet-6"]);
  assert.deepEqual(workOptions(works, "beethoven", "string-quartet", "ja", "6").map((o) => o.slug), ["beethoven-string-quartet-6"]);
  assert.deepEqual(workOptions(works, "beethoven", "string-quartet", "ja", "16").map((o) => o.slug), ["beethoven-string-quartet-16"]);
  assert.deepEqual(workOptions(works, "beethoven", "string-quartet", "ja", "17"), [], "未収録の番号は出さない");
});

test("Enter: 番号が 1 作品に決まればその作品を選ぶ。決まらなければ選ばない", () => {
  const sel = { composer: "beethoven", form: "string-quartet", work: "" };
  assert.equal(resolveTypedWork(works, sel, "6", "ja"), "beethoven-string-quartet-6");
  assert.equal(resolveTypedWork(works, sel, "op18", "ja"), null);
  assert.equal(resolveTypedWork(works, { ...sel, form: "" }, "6", "ja"), null, "曲種を選ぶ前は番号で決めない");
});

test("通称（春・クロイツェル）は曲名から取り出して表示・検索に使う", () => {
  assert.deepEqual(workNickname({ ja: "ヴァイオリン・ソナタ第5番 ヘ長調《春》", en: "Violin Sonata No. 5 in F major “Spring”" }), { ja: "春", en: "Spring" });
  assert.deepEqual(workNickname({ ja: "協奏曲集《四季》より「春」", en: "The Four Seasons: Spring" }), { ja: undefined, en: undefined }, "作品集の題名は通称にしない");
  assert.deepEqual(nicknameMatches(works, "beethoven", "ja", "春").map((o) => o.slug), ["beethoven-violin-sonata-5"]);
  assert.deepEqual(nicknameMatches(works, "beethoven", "en", "kreutzer").map((o) => o.slug), ["beethoven-violin-sonata-9"]);
  const vs = workOptions(works, "beethoven", "violin-sonata", "ja");
  assert.equal(vs.find((o) => o.number === 5).label, "第5番 ヘ長調《春》");
  assert.equal(vs.find((o) => o.number === 9).label, "第9番 イ長調《クロイツェル》");
  assert.deepEqual(workOptions(works, "beethoven", "violin-sonata", "ja", "クロイツェル").map((o) => o.slug), ["beethoven-violin-sonata-9"]);
  // 未収録の通称（ショパン《革命》）は候補にしない
  assert.deepEqual(nicknameMatches(works, "chopin", "ja", "革命"), []);
});

test("候補は収録作品だけ。存在しない作品 ID や作曲家の違う作品は条件から外す", () => {
  assert.equal(selectionForWork(works, "beethoven-string-quartet-17"), null);
  assert.deepEqual(selectionForWork(works, "beethoven-violin-sonata-5"), { composer: "beethoven", form: "violin-sonata", work: "beethoven-violin-sonata-5" });
  assert.deepEqual(sanitizeSelection(works, { composer: "beethoven", form: "string-quartet", work: "beethoven-string-quartet-17" }), { composer: "beethoven", form: "string-quartet", work: "" });
  assert.deepEqual(sanitizeSelection(works, { composer: "mozart", form: "string-quartet", work: "beethoven-string-quartet-6" }).work, "");
  assert.deepEqual(sanitizeSelection(works, { composer: "nobody", form: "", work: "" }), { composer: "", form: "", work: "" });
  // URL の work は ID の形だけ受け付ける
  assert.equal(filtersFromSearch("?work=../x").work, "");
  // 曲種の候補は件数 0 のものを出さない
  for (const f of formOptions(works, "beethoven", "ja")) assert.ok(f.count > 0);
});

test("英語の表示（Beethoven → String Quartet → No. 6）", () => {
  const forms = formOptions(works, "beethoven", "en");
  assert.equal(forms.find((f) => f.form === "string-quartet").label, "String Quartet");
  const no6 = workOptions(works, "beethoven", "string-quartet", "en").find((o) => o.number === 6);
  assert.equal(no6.label, "No. 6 in B-flat major");
  assert.equal(no6.sub, "Op.18-6");
});
