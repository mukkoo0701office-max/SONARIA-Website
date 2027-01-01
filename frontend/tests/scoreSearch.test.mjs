import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectForm, formById, FORMS } from "../src/lib/scores/forms.ts";
import { editDistance, searchNorm, searchTokens } from "../src/lib/scores/searchNorm.ts";
import { suggest } from "../src/lib/scores/suggest.ts";

const catalog = JSON.parse(fs.readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8")).works;
const composersJson = JSON.parse(fs.readFileSync(new URL("../src/data/scores/composers.json", import.meta.url), "utf8"));
const composerList = Array.isArray(composersJson) ? composersJson : composersJson.composers;
const byId = new Map(composerList.map((c) => [c.id, c]));
const works = catalog.map((w) => ({
  slug: w.id,
  title: w.title,
  composer: { ja: byId.get(w.composerId)?.name.ja ?? w.composerId, en: byId.get(w.composerId)?.name.en ?? w.composerId },
  composerId: w.composerId,
  searchText: (w.catalog ?? []).map((c) => `${c.type} ${c.value}`).join(" "),
}));
const composers = composerList.map((c) => ({ id: c.id, name: { ja: c.short?.ja ?? c.name.ja, en: c.name.en }, aliases: c.aliases }));

test("曲種: 曲名から判定する（具体的なものを優先・出典の括弧は無視）", () => {
  assert.equal(detectForm({ ja: "バラード第1番 ト短調" }), "ballade");
  assert.equal(detectForm({ ja: "ヴァイオリン協奏曲 ニ長調" }), "violin-concerto");
  assert.equal(detectForm({ ja: "2つのヴァイオリンのための協奏曲 ニ短調" }), "violin-concerto");
  assert.equal(detectForm({ ja: "ピアノ協奏曲 第2番" }), "piano-concerto");
  assert.equal(detectForm({ ja: "合奏協奏曲 ト短調《クリスマス協奏曲》" }), "concerto-grosso");
  assert.equal(detectForm({ ja: "G線上のアリア（管弦楽組曲第3番より）" }), "air");
  assert.equal(detectForm({ ja: "弦楽三重奏のためのセレナード ニ長調" }), "serenade");
  assert.equal(detectForm({ ja: "ディヴェルティメント 変ホ長調（弦楽三重奏）" }), "divertimento");
  assert.equal(detectForm({ en: "Scherzo No. 2 in B-flat minor" }), "scherzo");
});

test("曲種: 固有の題名だけの曲は未設定のまま（推測しない）", () => {
  assert.equal(detectForm({ ja: "愛の挨拶", en: "Salut d’amour" }), undefined);
  assert.equal(detectForm({ ja: "ツィゴイネルワイゼン", en: "Zigeunerweisen" }), undefined);
});

test("曲種: 収録作品の大半に付き、ID は重複しない", () => {
  const n = catalog.filter((w) => detectForm(w.title)).length;
  assert.ok(n / catalog.length > 0.85, `${n}/${catalog.length}`);
  assert.equal(new Set(FORMS.map((f) => f.id)).size, FORMS.length);
  assert.ok(FORMS.length >= 40);
  assert.equal(formById("ballade")?.ja, "バラード");
});

test("文字のそろえ方: ひらがな・ヴ・記号・作品番号の書き方", () => {
  assert.equal(searchNorm("ばらーど"), searchNorm("バラード"));
  assert.equal(searchNorm("ベートーヴェン"), searchNorm("ベートーベン"));
  assert.equal(searchNorm("ヴァイオリン・ソナタ"), searchNorm("バイオリンソナタ"));
  assert.equal(searchNorm("Op.23"), searchNorm("op 23"));
  assert.equal(searchNorm("BWV 1043"), searchNorm("bwv1043"));
  assert.equal(searchNorm("Dvořák"), "dvorak");
  assert.deepEqual(searchTokens("ショパン　バラ"), ["ショパン", "バラ"]);
  assert.equal(editDistance("ショパソ", "ショパン"), 1);
});

test("候補: 「ショパン」→ 作曲家 → その曲種（バラード・スケルツォ）", () => {
  const r = suggest("ショパン", works, composers, "ja");
  assert.equal(r.composers[0]?.id, "chopin");
  const labels = r.forms.map((f) => `${f.label}:${f.count}`);
  assert.ok(labels.includes("バラード:4") && labels.includes("スケルツォ:4"), labels.join(","));
  assert.ok(r.forms.every((f) => f.composerId === "chopin"));
});

test("候補: 複数の語は AND（「ショパン バラ」→ バラードだけ）", () => {
  const r = suggest("ショパン バラ", works, composers, "ja");
  assert.deepEqual(r.forms.map((f) => f.form), ["ballade"]);
  assert.ok(r.works.length > 0 && r.works.every((w) => w.title.startsWith("バラード")));
});

test("候補: 曲種の名前だけなら、その曲種がある作曲家を並べる", () => {
  const r = suggest("バラード", works, composers, "ja");
  assert.equal(r.composers.length, 0);
  assert.equal(r.forms[0]?.composerId, "chopin");
  const vc = suggest("ヴァイオリン協奏曲", works, composers, "ja");
  assert.ok(vc.forms.length >= 3 && vc.forms.every((f) => f.form === "violin-concerto"));
});

test("候補: ひらがな・ブ表記・英語名・作品番号でも当たる", () => {
  assert.equal(suggest("しょぱん", works, composers, "ja").composers[0]?.id, "chopin");
  assert.equal(suggest("ベートーベン", works, composers, "ja").composers[0]?.id, "beethoven");
  assert.equal(suggest("chopin", works, composers, "en").composers[0]?.id, "chopin");
  // 2027-01-02: Op.23 の作品が 9 曲に増え、候補（6 件まで）に全部は出なくなったので、作曲家と合わせて打ったときで確かめる。
  // 番号だけのときも、出る候補はどれも Op.23 の作品であること
  assert.ok(suggest("ショパン op.23", works, composers, "ja").works.some((w) => w.title.startsWith("バラード第1番")));
  const op23 = new Set(catalog.filter((w) => (w.catalog ?? []).some((c) => c.type === "op" && /^23(?:\b|-)/.test(c.value))).map((w) => w.id));
  const hits = suggest("op.23", works, composers, "ja").works;
  assert.ok(hits.length > 0 && hits.every((w) => op23.has(w.slug)), hits.map((w) => w.slug).join(","));
});

test("候補: 何も当たらないときは「もしかして」", () => {
  const r = suggest("ショパソ", works, composers, "ja");
  assert.equal(r.works.length + r.composers.length + r.forms.length, 0);
  assert.equal(r.didYouMean[0]?.id, "chopin");
  assert.deepEqual(suggest("zzzzqqq", works, composers, "ja").didYouMean, []);
});
