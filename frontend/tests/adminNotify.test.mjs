import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAdminNotifyMail } from "../../supabase/functions/_shared/adminNotify.ts";

const row = { ref: "LR-261130-AB12", path: "/admin/lessons/detail/?id=x", is_test: false, created_at: "2026-11-30T05:00:00Z", urgency: "normal", title_ja: "レッスンの予約申請が届きました", steps_ja: ["リンクを開く", "確定する"] };

test("件名に番号、本文にリンクとやること（日本時間）", () => {
  const m = buildAdminNotifyMail(row, "https://example.com/site");
  assert.equal(m.subject, "[STRAURA] レッスンの予約申請が届きました（LR-261130-AB12）");
  assert.match(m.text, /https:\/\/example\.com\/site\/admin\/lessons\/detail\/\?id=x/);
  assert.match(m.text, /1\. リンクを開く\n2\. 確定する/);
  assert.match(m.text, /2026-11-30 14:00（日本時間）/);
  assert.match(m.text, /個人情報を載せていません/);
});

test("テストは件名の先頭に【テスト】。番号が無ければ括弧を付けない", () => {
  const m = buildAdminNotifyMail({ ...row, is_test: true, ref: null }, "https://e.x");
  assert.equal(m.subject, "【テスト】[STRAURA] レッスンの予約申請が届きました");
  assert.doesNotMatch(m.text, /番号:/);
});
