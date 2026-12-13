// Web・AI 顧問の申込ページと、楽譜ページの直販広告の画面側の検査（docs/payments/ADVISORY_DESIGN.md）
import { test } from "node:test";
import assert from "node:assert/strict";
import { isCheckoutUrl, parseOffer } from "../src/lib/advisory.ts";
import { parseSponsoredAd } from "../src/lib/sponsoredAds.ts";
import { planRow } from "../../supabase/functions/_shared/advisory.ts";

const plans = [
  { plan: "monthly", months: 1, amount: 22000, perMonth: 22000, saving: 0 },
  { plan: "semiannual", months: 6, amount: 118800, perMonth: 19800, saving: 13200 },
  { plan: "annual", months: 12, amount: 211200, perMonth: 17600, saving: 52800 },
];

test("料金の表: データベースの応答をそのまま通す（受付中・3つそろう）", () => {
  const o = parseOffer({ accepting: true, plans, minMonths: 3, portalUrl: "https://billing.stripe.com/p/login/abc" });
  assert.equal(o?.accepting, true);
  assert.equal(o?.plans.length, 3);
  assert.equal(o?.portalUrl, "https://billing.stripe.com/p/login/abc");
});

test("料金の表: 画面の計算（1か月あたり・差額）がサーバーと同じ", () => {
  for (const p of plans) assert.deepEqual(planRow(p.plan, p.amount, 22000), p);
});

test("料金の表: 3つそろわない・形が違うときは受け付けず、数字を出さない", () => {
  const two = parseOffer({ accepting: true, plans: plans.slice(0, 2), minMonths: 3 });
  assert.equal(two?.accepting, false);
  assert.deepEqual(two?.plans, []);
  assert.equal(parseOffer({ accepting: true, plans: [{ ...plans[0], amount: "22000" }] }), null);
  assert.equal(parseOffer(null), null);
  // ポータルの入口は Stripe のものだけ
  assert.equal(parseOffer({ accepting: true, plans, minMonths: 3, portalUrl: "https://evil.example/" })?.portalUrl, null);
});

test("移動先は Stripe の決済画面だけ", () => {
  assert.equal(isCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_1"), true);
  assert.equal(isCheckoutUrl("https://evil.example/checkout.stripe.com"), false);
  assert.equal(isCheckoutUrl(null), false);
});

test("直販広告: 形の正しい広告だけを出す（リンクは https・画像は公開バケットだけ）", () => {
  const origin = "https://x.supabase.co";
  const ad = { id: "11111111-2222-3333-4444-555555555555", title: "架空の弦楽器工房", body: "調整・修理", link: "https://example.com/", image: `${origin}/storage/v1/object/public/ad-creatives/a/b.png` };
  assert.deepEqual(parseSponsoredAd({ ad }, origin), { ...ad, host: "example.com" });
  assert.equal(parseSponsoredAd({ ad: { ...ad, link: "https://[" } }, origin), null);
  assert.equal(parseSponsoredAd({ ad: null }, origin), null);
  assert.equal(parseSponsoredAd({ ad: { ...ad, link: "javascript:alert(1)" } }, origin), null);
  assert.equal(parseSponsoredAd({ ad: { ...ad, link: "http://example.com/" } }, origin), null);
  assert.equal(parseSponsoredAd({ ad: { ...ad, image: "https://evil.example/x.png" } }, origin)?.image, null);
  assert.equal(parseSponsoredAd({ ad: { ...ad, title: "" } }, origin), null);
});
