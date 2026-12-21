// 事業紹介（Web/DX）の保護テスト（監査報告書 Phase 0-e・1-c、PR #93 §1）。
// 未完成の商品を売れる状態にしない・購入導線を作らない・メインナビに出さない、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { businessCopy, businessLocale, businessLocales, businessPaths, businessProducts, isPurchasable, productStatuses } from "../src/data/business.ts";
import { headerNav, heroSlides } from "../src/data/site.ts";

test("商品の状態は 6 段階のどれか", () => {
  for (const p of businessProducts) assert.ok(productStatuses.includes(p.status), `${p.id}: ${p.status}`);
});

test("Phase 1 では販売中・販売準備の商品を置かない（販売の承認の仕組みがまだ無い）", () => {
  for (const p of businessProducts) assert.ok(!["selling", "prelaunch"].includes(p.status), `${p.id} は ${p.status}`);
});

test("どの商品も購入・申し込みの導線を出さない（状態が販売中でも）", () => {
  for (const p of businessProducts) assert.equal(isPurchasable(p), false);
  assert.equal(isPurchasable({ id: "booking", unit: "web", status: "selling" }), false);
});

test("事業紹介はメインナビに出さない。トップのスライドはホームページ制作・AI導入の 1 枚だけ（決定 0023）で、音楽のサービスより後ろに置く", () => {
  assert.ok(!/business|web/.test(JSON.stringify(headerNav)));
  assert.equal(heroSlides.filter((s) => s.key === "web").length, 1);
  assert.equal(heroSlides.at(-1).key, "web");
  assert.ok(!heroSlides.some((s) => /business|dx/.test(s.key)));
});

test("事業紹介のページは日本語・英語だけ。他の言語は英語のページへ案内する", () => {
  assert.deepEqual([...businessLocales], ["ja", "en"]);
  for (const l of ["de", "fr", "es", "it"]) assert.equal(businessLocale(l), "en");
  assert.equal(businessLocale("ja"), "ja");
});

// 事業紹介のページ・部品のソースに、申し込み・決済への導線が無いこと
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

// ホームページ制作（/business/web/ 以下と、その部品）は 2026-12-10 の運営者の決定（docs/decisions/0013）で販売ページになった。
// その保護は tests/webSales.test.mjs で行い、ここでは残りの事業紹介（事業の一覧・業務DX・商品一覧）に申込の導線が無いことを確かめる
test("事業紹介のページ（ホームページ制作を除く）に申し込み・決済・特商法へのリンクが無い", () => {
  const root = new URL("../src/", import.meta.url).pathname;
  const web = join(root, "app/[locale]/business/web");
  const sources = [
    ...files(join(root, "app/[locale]/business")).filter((f) => !f.startsWith(web)),
    ...files(join(root, "components/business")).filter((f) => !f.endsWith("WebCampaign.tsx")),
    join(root, "data/business.ts"),
  ];
  assert.ok(sources.length >= 3);
  for (const f of sources) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/\/apply|checkout|stripe|payment|pagePaths\.(apply|commerce)|<form/i.test(src), `${f} に購入・申し込みの導線がある`);
  }
});

test("日英の文言は同じ構造で、法人格を名乗らない", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  const ja = businessCopy("ja");
  const en = businessCopy("en");
  assert.deepEqual(keys(ja), keys(en));
  for (const id of businessProducts.map((p) => p.id)) {
    assert.ok(ja.products[id] && en.products[id], id);
  }
  const all = JSON.stringify([ja, en]);
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC|Corporation/.test(all));
  // シフト希望管理は飲食店に限定しない（運営者の決定 2026-12-01）
  assert.ok(!/飲食|restaurant/i.test(JSON.stringify([ja.products["shift-requests"], en.products["shift-requests"], ja.dx, en.dx])));
});

test("パスはすべて /business/ の下", () => {
  // 2026-12-10 の整理で /business/web/ の下に personal・company を置いた（2 段まで）
  for (const p of Object.values(businessPaths)) assert.match(p, /^\/business\/([a-z]+\/){0,2}$/);
  assert.equal(businessPaths.personal, "/business/web/personal/");
  assert.equal(businessPaths.company, "/business/web/company/");
});
