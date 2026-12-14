// 地域の共通の部品（lib/places/areas.ts）と市区町村データ（public/data/municipalities.json）のテスト（claude-hub #232 段階2）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { areaTier, distanceKm, parentCityOf, parsePlaces, sameMunicipality, sortByArea, suggestMunicipalities } from "../src/lib/places/areas.ts";
import { buildTeacherQuery, teacherFiltersFromSearch } from "../src/lib/teacherQuery.ts";

const raw = JSON.parse(readFileSync(new URL("../public/data/municipalities.json", import.meta.url), "utf8"));
const data = parsePlaces(raw);

test("データ: 47 都道府県と 1,700 以上の市区町村があり、出典が書いてある", () => {
  assert.ok(data);
  assert.equal(Object.keys(data.prefs).length, 47);
  assert.ok(data.items.length >= 1700, String(data.items.length));
  assert.match(data.source.positions, /国土数値情報/);
  assert.match(data.source.positions, /CC BY 4\.0/);
  // 都道府県のコード（xx000）と所属未定地は入れない
  assert.ok(data.items.every((m) => /^\d{5}$/.test(m.code) && !m.code.endsWith("000") && m.name !== "所属未定地"));
  // 位置は日本の範囲
  assert.ok(data.items.every((m) => m.lat > 20 && m.lat < 46 && m.lng > 122 && m.lng < 154));
  assert.equal(data.byCode.get("13113")?.name, "渋谷区");
  assert.equal(data.byCode.get("14100")?.name, "横浜市");
});

test("政令指定都市: 区から市全体が分かり、市全体と区は同じ市区町村とみなす", () => {
  assert.equal(parentCityOf(data, "14101"), "14100");
  assert.equal(parentCityOf(data, "14151"), "14150"); // 相模原市緑区
  assert.equal(parentCityOf(data, "13113"), null); // 東京の特別区は区そのもの
  // 区のコードの形からは親が決まらない区（検品の指摘）。データの親で決まる
  for (const [ward, city] of [["14118", "14100"], ["01110", "01100"], ["23116", "23100"], ["27128", "27100"], ["26111", "26100"], ["28111", "28100"], ["11110", "11100"], ["22140", "22130"]]) {
    assert.equal(parentCityOf(data, ward), city, ward);
    assert.ok(sameMunicipality(data, city, ward), ward);
  }
  // 区はすべて親を持ち、親は市全体の行
  const wards = data.items.filter((m) => m.parent);
  assert.ok(wards.length >= 170, String(wards.length));
  assert.ok(wards.every((m) => data.byCode.get(m.parent) && !data.byCode.get(m.parent).parent && m.name.startsWith(data.byCode.get(m.parent).name)));
  assert.ok(sameMunicipality(data, "14100", "14101"));
  assert.ok(!sameMunicipality(data, "14101", "14102"));
});

test("距離: 渋谷区と横浜市はおよそ 20〜40 km、札幌市は 800 km 以上", () => {
  const p = (c) => [data.byCode.get(c).lat, data.byCode.get(c).lng];
  const yokohama = distanceKm(p("13113"), p("14100"));
  assert.ok(yokohama > 15 && yokohama < 40, String(yokohama));
  assert.ok(distanceKm(p("13113"), p("01100")) > 800);
});

test("並べ替え: 同じ市区町村 → 同じ都道府県 → 近い → その他。誰も隠さない", () => {
  const people = [
    { id: "sapporo", pref: "01", muni: "01101" },
    { id: "yokohama", pref: "14", muni: "14101" },
    { id: "hachioji", pref: "13", muni: "13201" },
    { id: "shibuya", pref: "13", muni: "13113" },
    { id: "tokyo-no-muni", pref: "13", muni: null },
  ];
  const sorted = sortByArea(people, data, { pref: "13", muni: "13113" }, (x) => x);
  assert.equal(sorted.length, people.length);
  assert.equal(sorted[0].item.id, "shibuya");
  assert.equal(sorted[0].tier, "same_municipality");
  assert.deepEqual(sorted.slice(1, 3).map((x) => x.tier), ["same_prefecture", "same_prefecture"]);
  assert.equal(sorted.find((x) => x.item.id === "yokohama").tier, "near");
  assert.equal(sorted.at(-1).item.id, "sapporo");
  assert.equal(sorted.at(-1).tier, "other");
  // 同じ都道府県の中は近い順（都の代表点より八王子の方が渋谷から遠い）
  const tokyo = sorted.filter((x) => x.tier === "same_prefecture");
  assert.ok(tokyo[0].km <= tokyo[1].km);
});

test("都道府県の位置: 都道府県庁のある市区町村（島や北方領土に引っぱられない）", () => {
  const near = (a, b) => distanceKm(data.prefs[a], [data.byCode.get(b).lat, data.byCode.get(b).lng]);
  assert.ok(near("13", "13104") < 1, "東京都 = 新宿区");
  assert.ok(near("01", "01100") < 1, "北海道 = 札幌市");
  // 東京都だけで探すと、さいたま市・川崎市の先生はどちらも「近い」
  assert.equal(areaTier(data, { pref: "13" }, { pref: "11", muni: "11100" }).tier, "near");
  assert.equal(areaTier(data, { pref: "13" }, { pref: "14", muni: "14130" }).tier, "near");
  // さいたま市から探すと、市区町村を登録していない都内の先生は「近い」
  assert.equal(areaTier(data, { pref: "11", muni: "11100" }, { pref: "13" }).tier, "near");
});

test("並べ替え: 都道府県だけ選んだとき・データが読めないときも隠さない", () => {
  const people = [{ id: "a", pref: "27", muni: "27100" }, { id: "b", pref: "13", muni: null }];
  const byPref = sortByArea(people, data, { pref: "13" }, (x) => x);
  assert.deepEqual(byPref.map((x) => x.item.id), ["b", "a"]);
  const noData = sortByArea(people, null, { pref: "13" }, (x) => x);
  assert.deepEqual(noData.map((x) => [x.item.id, x.tier]), [["b", "same_prefecture"], ["a", "other"]]);
  assert.equal(areaTier(null, { pref: "13" }, { pref: "14" }).tier, "other");
});

test("予測入力: 名前・読み・区の名前で出る。都道府県を選べばその中だけ", () => {
  const names = (q, pref = null) => suggestMunicipalities(data, q, pref).map((m) => m.name);
  assert.ok(names("せたがや").includes("世田谷区"));
  assert.ok(names("世田").includes("世田谷区"));
  assert.ok(names("つるみ", "14").includes("横浜市鶴見区"));
  assert.ok(names("横浜").includes("横浜市"));
  assert.ok(names("中央区", "13").every((n) => n === "中央区"));
  assert.deepEqual(names(""), []);
  assert.equal(suggestMunicipalities(data, "", "13", 5).length, 5);
  assert.deepEqual(suggestMunicipalities(null, "せたがや", null), []);
});

test("URL: 市区町村は都道府県とそろっているときだけ持つ", () => {
  assert.equal(teacherFiltersFromSearch("?pref=13&muni=13113").muni, "13113");
  assert.equal(teacherFiltersFromSearch("?pref=14&muni=13113").muni, "all");
  assert.equal(teacherFiltersFromSearch("?muni=13113").muni, "all");
  assert.equal(buildTeacherQuery({ pref: "13", muni: "13113" }), "?pref=13&muni=13113");
  assert.equal(buildTeacherQuery({ pref: "all", muni: "13113" }), "");
});
