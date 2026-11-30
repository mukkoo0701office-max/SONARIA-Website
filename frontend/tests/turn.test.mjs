import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOf } from "../src/admin/turn.ts";

const c = (caseStatus, readState = "read", replyState = "replied") => ({ caseStatus, readState, replyState });

test("完了・取り消しは done（未読でも）", () => {
  assert.equal(turnOf(c("completed", "unread", "unreplied")), "done");
  assert.equal(turnOf(c("cancelled")), "done");
});
test("未読・未返信は管理人の番", () => {
  assert.equal(turnOf(c("quoted", "unread")), "mine");
  assert.equal(turnOf(c("awaiting_payment", "read", "unreplied")), "mine");
});
test("見積もり・支払い待ち・納品後は相手待ち", () => {
  for (const s of ["quoted", "awaiting_payment", "delivered"]) assert.equal(turnOf(c(s)), "waiting");
});
test("予約確定は予定、ほかは管理人の番", () => {
  assert.equal(turnOf(c("booked")), "scheduled");
  for (const s of ["new", "scheduling", "paid", "in_progress"]) assert.equal(turnOf(c(s)), "mine");
});
