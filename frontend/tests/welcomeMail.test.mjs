import assert from "node:assert/strict";
import { test } from "node:test";
import { fillWelcome, hasWelcome, homePlaceSentence, welcomeDefault, welcomeOffered, welcomeToUse } from "../src/admin/lessons/welcomeMail.ts";

test("文例の「○○ ○○○さま」に生徒の氏名が入る", () => {
  assert.equal(fillWelcome("○○ ○○○さま\n\nこの度は", "山田 花子"), "山田 花子さま\n\nこの度は");
});

test("「{お名前}」でも氏名が入る", () => {
  assert.equal(fillWelcome("{お名前}さま", "山田 花子"), "山田 花子さま");
});

test("見えない文字は取り、ほかの文は変えない", () => {
  const body = "向山 有輝\u200B 090-0000-0000\nhttps://straura.jp/";
  assert.equal(fillWelcome(body, "X"), "向山 有輝 090-0000-0000\nhttps://straura.jp/");
});

test("○ が 1 つだけなら置き換えない", () => {
  assert.equal(fillWelcome("○ 持ち物", "X"), "○ 持ち物");
});

test("本文が空なら送れない", () => {
  assert.equal(hasWelcome(null), false);
  assert.equal(hasWelcome({ subject: "a", body: "  " }), false);
  assert.equal(hasWelcome({ subject: "", body: "a" }), true);
});

test("自宅の場所: 1 行目を「レッスンは、〇〇にて行います。」、2 行目からはそのまま", () => {
  assert.equal(homePlaceSentence("デモ教室\n〒000-0000 デモ区1-2-3"), "レッスンは、デモ教室にて行います。\n〒000-0000 デモ区1-2-3");
  assert.equal(homePlaceSentence("  \n "), "");
});

test("標準の文面（2026-12-20 採用）に氏名・自宅の場所・署名が入る。予約のリンクは入れない", () => {
  const body = fillWelcome(welcomeDefault.body, "山田 花子", { home: "デモ教室\n〒000-0000 デモ区1-2-3", signature: "デモ 運営者\nhttps://straura.jp/" });
  assert.match(body, /^山田 花子さま\n\nこの度は、レッスンにご興味をお持ちいただき、ありがとうございます！/);
  assert.match(body, /初回のレッスンは1,000円です。\n2回目以降の料金は、初回のあとにご案内いたします。\n\nレッスンは、デモ教室にて行います。\n〒000-0000 デモ区1-2-3\n\n当日は/);
  assert.match(body, /引き続き、どうぞよろしくお願いいたします。\n\nデモ 運営者\nhttps:\/\/straura\.jp\/$/);
  assert.doesNotMatch(body, /lessons\/book/);
});

test("自宅の場所が未登録なら、その段落ごと外す（空行を重ねない）", () => {
  const body = fillWelcome(welcomeDefault.body, "X", { home: "", signature: "S" });
  assert.doesNotMatch(body, /レッスン場所の案内|レッスンは、/);
  assert.doesNotMatch(body, /\n\n\n/);
});

test("保存した文面が無ければ標準の文面を使う", () => {
  assert.equal(welcomeToUse(null), welcomeDefault);
  assert.deepEqual(welcomeToUse({ subject: "", body: "本文" }), { subject: "【STRAURA】生徒登録ありがとうございます", body: "本文" });
});

test("登録のお礼は新規の生徒だけ（未選択・既存には出さない。初回1,000円の文が入るため）", () => {
  assert.equal(welcomeOffered("new"), true);
  assert.equal(welcomeOffered("existing"), false);
  assert.equal(welcomeOffered(null), false);
  assert.equal(welcomeOffered(undefined), false);
});
