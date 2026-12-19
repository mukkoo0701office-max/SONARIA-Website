import assert from "node:assert/strict";
import { test } from "node:test";
import { fillTrialInvite, hasTrialInvite } from "../src/admin/lessons/trialInvite.ts";

test("文例の「○○ ○○○さま」に生徒の氏名が入る", () => {
  assert.equal(fillTrialInvite("○○ ○○○さま\n\nこの度は", "山田 花子"), "山田 花子さま\n\nこの度は");
});

test("「{お名前}」でも氏名が入る", () => {
  assert.equal(fillTrialInvite("{お名前}さま", "山田 花子"), "山田 花子さま");
});

test("見えない文字は取り、ほかの文は変えない", () => {
  const body = "向山 有輝\u200B 090-0000-0000\nhttps://straura.jp/";
  assert.equal(fillTrialInvite(body, "X"), "向山 有輝 090-0000-0000\nhttps://straura.jp/");
});

test("○ が 1 つだけなら置き換えない", () => {
  assert.equal(fillTrialInvite("○ 持ち物", "X"), "○ 持ち物");
});

test("本文が空なら送れない", () => {
  assert.equal(hasTrialInvite(null), false);
  assert.equal(hasTrialInvite({ subject: "a", body: "  " }), false);
  assert.equal(hasTrialInvite({ subject: "", body: "a" }), true);
});
