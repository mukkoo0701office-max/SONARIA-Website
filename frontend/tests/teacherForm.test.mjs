// 講師登録フォームのレッスンの聞き方（出張する／しない を先に。claude-hub #232 段階3）
import { test } from "node:test";
import assert from "node:assert/strict";
import { lessonPublic } from "../src/lib/teachers/lesson.ts";

test("出張する: 形態に出張を足し、範囲を送る。教室・オンラインは無くてよい", () => {
  assert.deepEqual(lessonPublic("yes", [], "60"), { formats: ["visiting"], travelMinutes: 60, formatsMissing: false });
  assert.deepEqual(lessonPublic("yes", ["online"], "none").formats, ["online", "visiting"]);
  assert.equal(lessonPublic("yes", ["online"], "none").travelMinutes, null);
});

test("出張しない: 範囲は送らず、教室かオンラインが要る", () => {
  assert.deepEqual(lessonPublic("no", ["in_person"], "90"), { formats: ["in_person"], travelMinutes: null, formatsMissing: false });
  assert.equal(lessonPublic("no", [], "none").formatsMissing, true);
  // 古いチェックに出張が残っていても、しないなら送らない
  assert.deepEqual(lessonPublic("no", ["visiting", "online"], "30").formats, ["online"]);
});

test("まだ選んでいない: 出張は足さない（必須のエラーは別に出す）", () => {
  assert.deepEqual(lessonPublic(null, ["online"], "30"), { formats: ["online"], travelMinutes: null, formatsMissing: false });
});
