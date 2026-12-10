// ホームページ制作の販売ページ（/business/web/。docs/decisions/0013、docs/web-business/02・10）の保護テスト。
// 価格の段階・カードのみ・受付状況の数字を作らない・AI について保証しない、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webPackageCopy, webPackageTiers, webSupportDays } from "../src/data/webPackage.ts";

const ja = webPackageCopy("ja");
const en = webPackageCopy("en");
const all = JSON.stringify([ja, en]);

test("料金の段階は運営者の決定どおり（第1期 6,000・第2期 12,000・第3期 19,800）", () => {
  assert.deepEqual(
    webPackageTiers.map((t) => [t.id, t.priceJpy, t.capacity]),
    [["tier1", 6000, 5], ["tier2", 12000, 5], ["regular", 19800, null]],
  );
});

test("日英の文言は同じ構造で、法人格を名乗らない", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  assert.deepEqual(keys(ja), keys(en));
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC|Corporation/.test(all));
});

test("旧プラン（9,800 円）・銀行振込での支払い・月額保守の込みを書かない", () => {
  assert.ok(!/(^|[^1])9,?800/.test(all));
  assert.match(ja.pricing.notes.join(""), /クレジットカードのみ/);
  assert.match(en.pricing.notes.join(""), /Credit card is the only payment method/);
  assert.ok(!/振込で|振込先|by bank transfer to/.test(all));
});

test("受付状況は数字を作らない（残り○名・○/5名 のような表示が無い）", () => {
  assert.ok(!/残り\s*\d|\d\s*\/\s*\d+\s*名|\d+ (places|spots) (left|remaining)/i.test(all));
  assert.match(ja.pricing.status, /集計の仕組みが整いしだい/);
  assert.match(ja.pricing.optional, /任意/);
});

test("AI について保証しない（自動で直す・GitHub と完全に連携する、と書かない）", () => {
  // 分担1の調査（無料プランの範囲）で「言わない」とした表現
  assert.ok(!/自動で直します|自動で更新します|自動でサイトを更新|直接書き込みます|完全に連携|完全連携|Claude Code|完全無料|ずっと無料|ワンクリック|失敗しない|スマホアプリだけ|プレビューは非公開|automatically updates|fully integrat|completely free|free forever|one click/i.test(all));
  assert.match(ja.ai.caution.join(""), /自動でホームページを直すわけではありません/);
  assert.match(ja.ai.caution.join(""), /有料プラン/);
  assert.match(en.ai.caution.join(""), /does not update your site on its own/);
});

test("含まれるものに 修正1回・アドバイス1回・メール質問の日数 がある", () => {
  const items = ja.includes.items.map((i) => i.title).join("|");
  assert.match(items, /修正1回/);
  assert.match(items, /アドバイス1回/);
  assert.ok(items.includes(`${webSupportDays}日間`));
});

test("販売ページに実績・お客様の声の欄を作っていない（実際の掲載が始まるまで）", () => {
  const src = readFileSync(new URL("../src/app/[locale]/business/web/page.tsx", import.meta.url), "utf8");
  assert.ok(!/testimonial|works\.map|reviews/i.test(src));
  assert.ok(!/AdSlot|adsense/i.test(src), "決済に関わるページに広告を置かない");
});
