// 講師ディレクトリ（決定 0014）: 実行時の読み込み・画面の規則と受付関数の規則の一致・大学名の候補
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePublishedTeacher, parsePublishedTeachers } from "../src/lib/teachers/runtime.ts";
import { normalizeJpPhone, isHttpsUrl, TEACHER_INTRO_MAX, TEACHER_LINKS_MAX, TEACHER_PHOTO_MAX_BYTES } from "../src/lib/teachers/rules.ts";
import { instrumentCategoryOf, lessonFormats, audiences, demoTeachers } from "../src/data/teachers.ts";
import { musicSchools } from "../src/data/musicSchools.ts";
import * as server from "../../supabase/functions/_shared/teacher.ts";
import { MUSIC_SCHOOLS } from "../../supabase/functions/_shared/musicSchools.ts";

const row = {
  id: "11111111-1111-4111-8111-111111111111",
  display_name: "山田 花子",
  name_kana: "やまだ はなこ",
  instruments: ["violin", "guitar"],
  prefecture_code: "13",
  station: "新宿",
  travel_minutes: 30,
  formats: ["in_person", "teleport"],
  audiences: ["beginner"],
  age_group: "20s",
  gender: "female",
  school: "桐朋学園大学",
  enrollment: "graduate",
  department: null,
  verification: "page",
  intro: "基礎を大切にしています。",
  external_links: ["https://www.example.com/hanako", "http://insecure.example.com", "javascript:alert(1)"],
  photo: "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg",
};

test("公開の一覧を画面の型にする（知らない値・https 以外のリンクは捨てる）", () => {
  const t = parsePublishedTeacher(row, (p) => (p ? `https://x.example/${p}` : null));
  assert.ok(t);
  assert.equal(t.isDemo, false);
  assert.deepEqual(t.instruments, ["violin"]);
  assert.deepEqual(t.formats, ["in_person"]);
  assert.deepEqual(t.externalLinks, [{ label: "example.com", url: "https://www.example.com/hanako" }]);
  assert.equal(t.education.verified, true);
  assert.equal(t.verification, "page");
  assert.equal(parsePublishedTeacher({ ...row, verification: null }).verification, undefined);
  assert.equal(parsePublishedTeacher({ ...row, verification: "anything" }).education.verified, false);
  assert.equal(t.enrollment, "graduate");
  assert.equal(t.ageGroup, "20s");
  assert.equal(t.travel?.minutes, 30);
  assert.match(t.photoUrl, /^https:\/\/x\.example\//);
});

test("必須の項目が欠けた講師・形の違う応答は出さない", () => {
  assert.equal(parsePublishedTeacher({ ...row, id: "x" }), null);
  assert.equal(parsePublishedTeacher({ ...row, display_name: "" }), null);
  assert.equal(parsePublishedTeacher({ ...row, instruments: ["guitar"] }), null);
  assert.equal(parsePublishedTeachers({ error: "x" }), null);
  assert.deepEqual(parsePublishedTeachers([row, { id: 1 }], () => null).length, 1);
  // 写真の形が違えば URL にしない（Supabase 未設定の環境でも null）
  assert.equal(parsePublishedTeacher({ ...row, photo: "../../etc/passwd" }).photoUrl, null);
});

test("画面の規則と受付関数の規則が同じ", () => {
  assert.deepEqual(Object.keys(instrumentCategoryOf), [...server.TEACHER_INSTRUMENTS]);
  assert.deepEqual([...lessonFormats], [...server.TEACHER_FORMATS]);
  assert.deepEqual([...audiences], [...server.TEACHER_AUDIENCES]);
  assert.equal(TEACHER_INTRO_MAX, server.TEACHER_LIMITS.intro);
  assert.equal(TEACHER_LINKS_MAX, server.TEACHER_LIMITS.links);
  assert.equal(TEACHER_PHOTO_MAX_BYTES, server.MAX_PHOTO_BYTES);
  for (const p of ["090-1234-5678", "03-1234-5678", "+81 90 1234 5678", "０９０１２３４５６７８", "0120-123-456", "12345", "090-1234-567", "050-1234-5678", "(052)123-4567", ""]) {
    assert.equal(normalizeJpPhone(p), server.normalizeJpPhone(p), p);
  }
  for (const u of ["https://example.com", "http://example.com", "https://a b.com", "https://u:p@example.com", "ftp://x"]) {
    assert.equal(isHttpsUrl(u), server.isHttpsUrl(u), u);
  }
});

test("大学名の候補: 重複なし・正式名称の主な学校を含む", () => {
  assert.equal(new Set(musicSchools).size, musicSchools.length);
  for (const name of ["東京藝術大学 音楽学部", "桐朋学園大学 音楽学部", "国立音楽大学", "武蔵野音楽大学", "東京音楽大学", "洗足学園音楽大学", "昭和音楽大学", "大阪音楽大学", "相愛大学 音楽学部", "京都市立芸術大学 音楽学部", "愛知県立芸術大学 音楽学部", "名古屋音楽大学", "エリザベト音楽大学", "沖縄県立芸術大学 音楽学部", "くらしき作陽大学 音楽学部", "同志社女子大学 学芸学部 音楽学科"]) {
    assert.ok(musicSchools.includes(name), name);
  }
  // 自動公開の対象の一覧（受付関数）と同じ
  assert.deepEqual([...musicSchools], [...MUSIC_SCHOOLS]);
  for (const name of musicSchools) assert.ok(server.matchMusicSchool(name, MUSIC_SCHOOLS), name);
});

test("本番ビルドの講師データはファイルに書かない（データベースから読む）", () => {
  const src = readFileSync(new URL("../src/data/teachers.ts", import.meta.url), "utf8");
  assert.ok(!/publishedTeachers/.test(src));
  // テストはプレビューではないので、デモ講師は空
  assert.equal(demoTeachers.length, 0);
});
