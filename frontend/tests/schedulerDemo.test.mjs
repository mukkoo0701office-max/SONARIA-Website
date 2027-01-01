// シフト管理の体験版（/demo/shift/。docs/decisions/0017）の保護テスト。
// 体験版は sonaria-scheduler の写し（tools/scheduler-demo/sync.sh）。検索に載せない・GA4 で数える・業務DX のページへ戻れる・売る導線を作らない、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { analyticsConfig } from "../src/data/analytics.ts";
import { businessCopy, businessProducts, isPurchasable } from "../src/data/business.ts";

const demoDir = new URL("../public/demo/shift/", import.meta.url);
const html = readFileSync(new URL("index.html", demoDir), "utf8");
const ga = readFileSync(new URL("straura-ga.js", demoDir), "utf8");

test("体験版の写しがあり、本体（css・js）がそろっている", () => {
  for (const f of ["css/app.css", "js/engine.js", "js/i18n.js", "js/store.js", "js/app.js"]) assert.ok(existsSync(new URL(f, demoDir)), f);
  // tests・docs・supabase は写さない
  for (const d of ["tests", "docs", "supabase"]) assert.ok(!existsSync(new URL(d, demoDir)), d);
});

test("体験版は検索に載せず、STRAURA の GA4 を本番のドメインでだけ読み込む", () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  // 測定 ID は HTML に書かない（CI が確認用のビルドの HTML に測定 ID が無いことを確かめるため）。straura-ga.js に置き、HTML から読み込む
  assert.ok(!html.includes(analyticsConfig.ga4MeasurementId), "HTML に測定 ID がある");
  assert.ok(html.includes('<script src="straura-ga.js"></script>'));
  assert.ok(ga.includes(`'${analyticsConfig.ga4MeasurementId}'`), "GA4 の測定 ID が data/analytics.ts と違う");
  assert.ok(ga.includes("googletagmanager.com/gtag/js"));
  assert.ok(ga.includes("gtag('consent', 'default'"), "同意モードが無い");
  assert.ok(ga.includes("straura\\.jp"), "本番のドメインの条件が無い");
});

test("体験版の一番下に、業務DX のページへ戻るリンクと相談のリンクがある", () => {
  assert.ok(html.includes('href="../../ja/business/dx/"'));
  assert.ok(html.includes('href="../../ja/business/dx/#business-consult"'));
  // 相談の欄の id は業務DX のページの部品が持つ
  const page = readFileSync(new URL("../src/components/business/BusinessPage.tsx", import.meta.url), "utf8");
  assert.ok(page.includes('id="business-consult"'));
});

test("体験版に申し込み・決済の導線が無く、実在の会社名を出さない", () => {
  assert.ok(!/checkout|stripe|\/apply/i.test(html));
  assert.ok(!html.includes("すき家"));
});

test("体験版の店舗は5つだけ（2026-12-26 運営者の指示。docs/decisions/0017 の追記）", () => {
  const store = readFileSync(new URL("js/store.js", demoDir), "utf8");
  const names = [...store.matchAll(/name: storeName\('([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(names, ["北口店", "南口店", "東口店", "西口店", "中央口店"]);
});

test("業務DX のページでは、シフト希望管理にだけ体験版のボタンを出す。売る導線にはしない", () => {
  const withDemo = businessProducts.filter((p) => p.demoPath);
  assert.deepEqual(
    withDemo.map((p) => [p.id, p.demoPath]),
    [["shift-requests", "/demo/shift/"]],
  );
  for (const p of withDemo) assert.equal(isPurchasable(p), false);
  for (const l of ["ja", "en"]) {
    const t = businessCopy(l);
    assert.ok(t.products["shift-requests"].demo?.button, l);
    assert.ok(t.products["shift-requests"].demo?.note, l);
    assert.equal(t.products.booking.demo, undefined, l);
  }
  assert.equal(businessCopy("ja").products["shift-requests"].demo.button, "体験版を開く");
  assert.equal(businessCopy("en").products["shift-requests"].demo.button, "Try the demo");
});
