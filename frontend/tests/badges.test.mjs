import { test } from "node:test";
import assert from "node:assert/strict";
import { badgeText, countBadges } from "../src/admin/badges.ts";

test("バッジ: やることの一覧から画面ごとに数える", () => {
  const list = [
    { code: "submission_new", urgent: false },
    { code: "lesson_request_new", urgent: false },
    { code: "lesson_request_unmatched", urgent: false },
    { code: "student_new", urgent: false },
    { code: "teacher_new", urgent: true },
    { code: "payment_disputed", urgent: true },
    { code: "ad_review_waiting", urgent: false },
    { code: "score_comment_waiting", urgent: false, ref: "2" },
  ];
  assert.deepEqual(countBadges(list), { dashboard: 9, inquiries: 5, calendar: 1, students: 1, teachers: 1, advisory: 1, reactions: 2, more: 4, urgent: 2 });
});

test("バッジ: 何も無ければ全部 0（バッジを出さない）・100 以上は 99+", () => {
  assert.deepEqual(countBadges([]), { dashboard: 0, inquiries: 0, calendar: 0, students: 0, teachers: 0, advisory: 0, reactions: 0, more: 0, urgent: 0 });
  assert.equal(badgeText(120), "99+");
  assert.equal(badgeText(3), "3");
});

test("バッジ: 日程変更の提案の返事待ち・生徒へのメールを送る分は「案件」にも数える", () => {
  const c = countBadges([{ code: "lesson_offer_waiting", urgent: false }, { code: "student_mail_manual", urgent: false }]);
  assert.equal(c.dashboard, 2);
  assert.equal(c.inquiries, 2);
});
