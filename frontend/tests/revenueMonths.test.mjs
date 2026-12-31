// 月ごとの収益（決定 0042）の画面側の足し算。どれを収益に数えるかはデータベース側（supabase/tests/monthly_revenue.test.sql）で確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import { byCategory, parseYen, revenueMonths, validDay } from "../src/admin/revenue/months.ts";

const row = (day, amount, o = {}) => ({ source: "lesson", ref: day + amount, day, category: "lesson", title: "架空", amount, currency: "JPY", paid: false, paidOn: null, paidBy: null, note: null, autoAmount: amount, linkId: null, ...o });

test("年をまたいで、新しい月から並ぶ。収益の無い月も 0 で出す", () => {
  const m = revenueMonths([row("2026-11-30", 1000), row("2026-12-01", 6000), row("2026-12-31", 5000, { paid: true })], "2027-01-01");
  assert.deepEqual(m.map((x) => [x.month, x.total, x.paid]), [["2027-01", 0, 0], ["2026-12", 11000, 5000], ["2026-11", 1000, 0]]);
  assert.deepEqual(m[1].rows.map((r) => r.day), ["2026-12-31", "2026-12-01"]);
});

test("記録がまだ無くても、今月から 3 か月は出す。古い記録があればそこまで、間の月も抜かさない", () => {
  assert.deepEqual(revenueMonths([], "2027-02-10").map((x) => x.month), ["2027-02", "2027-01", "2026-12"]);
  assert.deepEqual(revenueMonths([row("2026-09-01", 1)], "2027-01-31").map((x) => x.month), ["2027-01", "2026-12", "2026-11", "2026-10", "2026-09"]);
});

test("ドルは円に足さず、別に出す", () => {
  const [m] = revenueMonths([row("2027-01-01", 6000), row("2027-01-01", 3000, { currency: "USD", paid: true })], "2027-01-02");
  assert.equal(m.total, 6000);
  assert.equal(m.paid, 0);
  assert.equal(m.usd, 3000);
});

test("種類ごとの合計は多い順で、0 円の種類は出さない", () => {
  assert.deepEqual(byCategory([row("2027-01-01", 6000), row("2027-01-01", 9000, { category: "recording" }), row("2027-01-02", 5000), row("2027-01-02", 0, { category: "other" })]), [
    { category: "lesson", total: 11000 },
    { category: "recording", total: 9000 },
  ]);
});

test("金額の入力は、全角・コンマ・円を付けても読める。数字でなければ読まない", () => {
  assert.equal(parseYen("６，０００円"), 6000);
  assert.equal(parseYen("¥12,000"), 12000);
  assert.equal(parseYen("0"), 0);
  for (const bad of ["", "-1", "1.5", "六千", "12345678901"]) assert.equal(parseYen(bad), null);
});

test("先の日付と、打ち間違いの古すぎる年は入れられない", () => {
  assert.equal(validDay("2027-01-01", "2027-01-01"), true);
  for (const bad of ["2027-01-02", "0202-12-03", "", "2026-1-1"]) assert.equal(validDay(bad, "2027-01-01"), false);
});
