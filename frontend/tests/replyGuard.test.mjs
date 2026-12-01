import { test } from "node:test";
import assert from "node:assert/strict";
import { checkReply, joinWhen, splitWhen } from "../src/admin/replies/guard.ts";

const values = { confirmed_amount: "￥5,000", pay_by: "2026年12月3日(木) 18:00", bank_number: "1234567" };
const okBody = "金額 ￥5,000\nお支払い期限 2026年12月3日(木) 18:00\n口座番号 1234567";

test("銀行振込: 金額・期限・口座番号が本文にあれば送れる", () => {
  assert.deepEqual(checkReply("payment_bank", { subject: "件名", body: okBody }, values), []);
});

test("手で直して金額の行を消すと送れない（手直しで点検を弱めない）", () => {
  const issues = checkReply("payment_bank", { subject: "件名", body: okBody.replace("金額 ￥5,000\n", "") }, values);
  assert.deepEqual(issues, [{ kind: "mismatch", key: "confirmed_amount" }]);
});

test("値が無ければ「足りない」、【要入力】が残れば止める", () => {
  const issues = checkReply("payment_bank", { subject: "件名", body: "【要入力: confirmed_amount】" }, { pay_by: values.pay_by });
  assert.ok(issues.some((i) => i.kind === "placeholder"));
  assert.ok(issues.some((i) => i.kind === "missing" && i.key === "confirmed_amount"));
  assert.ok(issues.some((i) => i.kind === "missing" && i.key === "bank_number"));
});

test("期限を入力欄で変えたのに本文が古いままなら食い違い", () => {
  const issues = checkReply("payment_bank", { subject: "s", body: okBody }, { ...values, pay_by: "2026年12月5日(土) 18:00" });
  assert.deepEqual(issues, [{ kind: "mismatch", key: "pay_by" }]);
});

test("カード: 決済リンクが必要。納期を入れたら本文にも必要", () => {
  const v = { confirmed_amount: "$50.00", pay_by: "Dec 3", payment_link: "https://pay.example/x", deadline: "Dec 10, 6:00 PM" };
  assert.deepEqual(checkReply("payment_card", { subject: "s", body: "$50.00 Dec 3 https://pay.example/x by Dec 10, 6:00 PM" }, v), []);
  assert.deepEqual(checkReply("payment_card", { subject: "s", body: "$50.00 Dec 3 https://pay.example/x" }, v), [{ kind: "mismatch", key: "deadline" }]);
});

test("支払い以外の返信は【要入力】だけを見る。空白の違いは食い違いにしない", () => {
  assert.deepEqual(checkReply("first_reply", { subject: "s", body: "こんにちは" }, {}), []);
  assert.deepEqual(checkReply("first_reply", { subject: "[TODO: name]", body: "x" }, {}), [{ kind: "placeholder" }]);
  assert.deepEqual(checkReply("payment_bank", { subject: "s", body: okBody.replace("18:00", " 18:00 ") }, values), []);
});

test("期限の日付と時刻を分けて記録し、同じ値に戻す", () => {
  assert.deepEqual(splitWhen("2026-12-03T15:00"), { date: "2026-12-03", time: "15:00" });
  assert.deepEqual(splitWhen("2026-12-03"), { date: "2026-12-03", time: undefined });
  assert.equal(joinWhen("2026-12-03", "15:00", "18:00"), "2026-12-03T15:00");
  assert.equal(joinWhen("2026-12-03", undefined, "18:00"), "2026-12-03T18:00");
  assert.equal(joinWhen(undefined, undefined, "18:00"), "");
});
