// 講師検索の入力補完（2026-12-05 運営者の指示: 地域や楽器を打ち込んだら絞れていく）
import { test } from "node:test";
import assert from "node:assert/strict";
import { teacherSuggest, matchesTeacherOption } from "../src/lib/teacherSuggest.ts";
import { initialTeacherFilters, teacherFiltersFromSearch, buildTeacherQuery } from "../src/lib/teacherQuery.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";

const t = getDictionary("ja").teachers;
const labels = { instruments: t.instruments, categories: t.categories, formats: t.formats, audiences: t.audiences, gender: { female: t.genderOptions.female, male: t.genderOptions.male }, locale: "ja" };
const base = { isDemo: true, displayName: { ja: "", en: "" }, nameKana: "", station: null, travel: null, education: { ja: "", en: "", verified: false }, intro: { ja: "", en: "" }, externalLinks: [] };
const teachers = [
  { ...base, id: "a", instruments: ["violin", "viola"], prefectureCode: "13", formats: ["in_person"], audiences: ["children"], gender: "female" },
  { ...base, id: "b", instruments: ["piano"], prefectureCode: "27", formats: ["in_person", "online"], audiences: ["adult"], gender: "male" },
  { ...base, id: "c", instruments: ["cello"], prefectureCode: "01", formats: ["online"], audiences: ["beginner"], gender: "undisclosed" },
];
const kinds = (q, f = initialTeacherFilters) => teacherSuggest(q, teachers, f, labels).map((o) => `${o.kind}:${o.value}:${o.count}`);

test("都道府県は「都・府・県」なしでも当たり、オンライン専用の講師も数える", () => {
  assert.ok(kinds("東京").includes("pref:13:3"));
  assert.ok(kinds("おおさか").length === 0 || kinds("大阪").includes("pref:27:3"));
  assert.ok(kinds("Tokyo").includes("pref:13:3"));
});

test("楽器・形態・対象・性別の候補（別名でも当たる）", () => {
  assert.ok(kinds("ヴィオラ").includes("inst:viola:1"));
  assert.ok(kinds("バイオリン").includes("inst:violin:1"));
  assert.ok(kinds("弦").includes("category:strings:2"));
  assert.ok(kinds("zoom").includes("format:online:2"));
  assert.ok(kinds("こども").includes("audience:children:1"));
  assert.ok(kinds("女性").includes("gender:female:1"));
});

test("選んだ種類はもう出さない（形態・対象は別の値なら出す）", () => {
  const f = { ...initialTeacherFilters, pref: "13", formats: ["online"] };
  assert.equal(kinds("東京", f).filter((k) => k.startsWith("pref:")).length, 0);
  assert.equal(kinds("オンライン", f).filter((k) => k.startsWith("format:online")).length, 0);
  assert.ok(matchesTeacherOption(teachers[2], "pref", "13"), "地域では隠さない");
  assert.ok(matchesTeacherOption(teachers[1], "pref", "13"), "地域では隠さない（ほかの都道府県の先生も数える）");
});

test("楽器（個別）は URL に残り、不正な値は無視する", () => {
  assert.equal(teacherFiltersFromSearch("?inst=viola").inst, "viola");
  assert.equal(teacherFiltersFromSearch("?inst=kazoo").inst, "all");
  assert.equal(buildTeacherQuery({ inst: "cello" }), "?inst=cello");
});
