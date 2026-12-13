// 販売ページの計測（claude-hub #147・稼ぐ目標2）。イベント名の決まりと、管理画面の集計
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSalesEvent, salesEventName, salesProducts, salesSteps, summarizeSalesFunnel } from "../src/lib/salesFunnel.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("イベント名は GA4 の決まり（40文字以内・英小文字と _）に収まり、読み戻せる", () => {
  for (const s of salesSteps) {
    for (const p of salesProducts) {
      const n = salesEventName(s, p);
      assert.match(n, /^[a-z_]{1,40}$/);
      assert.deepEqual(parseSalesEvent(n), { step: s, product: p });
    }
  }
  assert.equal(parseSalesEvent("sales_view_unknown"), null);
  assert.equal(parseSalesEvent("score_download"), null);
});

test("管理画面の集計: 商品ごとにまとめ、知らないイベントは捨て、0 だけの商品は出さない", () => {
  const rows = summarizeSalesFunnel([
    { event: "sales_view_advisory", users: 40 },
    { event: "sales_form_advisory", users: 6 },
    { event: "sales_submit_advisory", users: 2 },
    { event: "sales_view_web", users: 120 },
    { event: "sales_submit_web", users: 3 },
    { event: "sales_view_support", users: 0 },
    { event: "sales_view_nope", users: 9 },
  ]);
  assert.deepEqual(rows, [
    { product: "web", view: 120, form: 0, submit: 3 },
    { product: "advisory", view: 40, form: 6, submit: 2 },
  ]);
});

test("販売ページ・申込フォーム・送信のそれぞれで送っている", () => {
  const B = "../src/app/[locale]/business/web/";
  for (const [f, p] of [["personal/page.tsx", "web"], ["company/page.tsx", "web"], ["advisory/page.tsx", "advisory"], ["ads/page.tsx", "ads"]]) {
    assert.match(read(B + f), new RegExp(`<SalesViewTracker product="${p}" />`), f);
  }
  assert.match(read("../src/components/forms/WebOrderForm.tsx"), /trackSales\("form", "web"\)/);
  assert.match(read("../src/lib/orders/submit.ts"), /trackSales\("submit", "web"\)/);
  for (const [f, p] of [["AdvisoryApplyForm.tsx", "advisory"], ["SupportApplyForm.tsx", "support"]]) {
    const s = read(`../src/components/forms/${f}`);
    assert.match(s, new RegExp(`trackSales\\("form", "${p}"\\)`));
    assert.match(s, new RegExp(`trackSales\\("submit", "${p}"\\)`));
  }
  // 氏名・連絡先などをイベントに載せない（イベント名だけを送る）
  assert.match(read("../src/lib/salesFunnel.ts"), /trackEvent\(name\);/);
});
