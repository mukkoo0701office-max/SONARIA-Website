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
    assert.match(s, new RegExp(`trackSalesThenGo\\("${p}", r\\.url\\)`));
  }
  // 氏名・連絡先などをイベントに載せない（イベント名だけを送る）
  assert.match(read("../src/lib/salesFunnel.ts"), /trackEvent\(name\);/);
});

test("gtag がまだ無いときは印を付けずに待ち、できてから1回だけ送る", async () => {
  const { trackSales } = await import("../src/lib/salesFunnel.ts");
  const store = new Map();
  const sent = [];
  const timers = [];
  globalThis.window = {
    location: { pathname: "/ja/business/web/advisory/" },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    setTimeout: (fn) => timers.push(fn),
  };
  trackSales("view", "advisory");
  assert.equal(store.size, 0, "gtag が無いのに印を付けた");
  assert.equal(timers.length, 1);
  window.gtag = (...a) => sent.push(a);
  timers.shift()();
  assert.deepEqual(sent, [["event", "sales_view_advisory", {}]]);
  assert.equal(store.size, 1);
  trackSales("view", "advisory");
  assert.equal(sent.length, 1, "同じタブで2回送った");
  // 送ったは毎回
  trackSales("submit", "advisory");
  trackSales("submit", "advisory");
  assert.equal(sent.length, 3);
  delete globalThis.window;
});
