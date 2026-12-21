// ホームページのデザイン（docs/decisions/0006 → 0013）の保護テスト。
// 旧プランの価格を出さない・体験版から外部へ送信しない・体験版と正式版をモードで切り替える、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildTemplates, readContent, templateIds as builtIds, templatePages } from "../../templates/build.mjs";
import * as webTemplates from "../src/data/webTemplates.ts";
const { templateCopy, templateIds, templateSalesPath, demoPath } = webTemplates;

const templatesDir = new URL("../../templates/", import.meta.url).pathname;

test("旧プラン（テンプレート単体 9,800 円・対面サポート付き 19,800 円）を持たない・出さない（0013）", () => {
  assert.equal("templatePricing" in webTemplates, false);
  assert.equal("templateSales" in webTemplates, false);
  const text = JSON.stringify([templateCopy("ja"), templateCopy("en")]);
  assert.ok(!/9,?800|19,?800|対面サポート|In-person support|予定価格|Planned prices/.test(text), "旧プランの文言が残っている");
  const page = fs.readFileSync(new URL("../src/app/[locale]/business/web/templates/page.tsx", import.meta.url), "utf8");
  assert.ok(!/templatePricing|pricing\.plans|t\.support/.test(page));
  // 2026-12-10 の整理: 比較ページは個人向けの #designs に統合し、旧 URL は転送だけ（noindex・canonical は移転先）
  assert.match(page, /httpEquiv="refresh"/);
  assert.match(page, /index: false/);
  assert.match(page, /#designs/);
});

test("販売ページのテンプレートと、組み立てるテンプレートが一致する", () => {
  assert.deepEqual([...templateIds], [...builtIds]);
  assert.equal(templateSalesPath, "/business/web/templates/");
  // 体験版は対象別の見本サイト（web-kit/samples/）へ。見本はそのデザインで作っている
  const samples = { classic: "shop", modern: "artist", natural: "school" };
  for (const id of templateIds) assert.equal(demoPath(id), `/sample-site/${samples[id]}/`);
  // 見本の中身のデザインが、カードのデザインと同じか（見本を作り替えたときに食い違わないように）
  for (const id of templateIds) {
    const src = fs.readFileSync(new URL(`../../web-kit/samples/${samples[id]}/content.js`, import.meta.url), "utf8");
    assert.match(src, new RegExp(`template: "${id}"`), `見本 ${samples[id]} のデザインが ${id} ではない`);
  }
});

test("日英の文言は同じ構造", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  assert.deepEqual(keys(templateCopy("ja")), keys(templateCopy("en")));
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC/.test(JSON.stringify([templateCopy("ja"), templateCopy("en")])));
});

test("AI による更新は、自動で公開まで終わると誤解させない（注意書きがある）", () => {
  assert.match(templateCopy("ja").ai.caution, /自動で公開まで終わるわけではありません/);
  assert.match(templateCopy("en").ai.caution, /does not publish your site automatically/);
});

test("各テンプレートの内容に 5 ページ分のデータがある", () => {
  for (const id of builtIds) {
    const c = readContent(id);
    for (const p of templatePages) {
      assert.ok(c.nav[p.id], `${id}: nav.${p.id}`);
      assert.ok(c.pages[p.id]?.title && c.pages[p.id]?.description, `${id}: pages.${p.id}`);
    }
    assert.ok(c.lessons.courses.length >= 2 && c.shop.products.length >= 3 && c.concerts.items.length >= 3, id);
    // 体験版では「開催予定」と「終了」を常に両方見せる（今日からの相対日付）
    assert.ok(c.concerts.items.some((x) => /^today\+/.test(x.date)) && c.concerts.items.some((x) => /^today-/.test(x.date)), id);
  }
});

test("共通エンジンと内容は、外部へ送信しない・お支払い情報の入力欄を作らない", () => {
  const files = [path.join(templatesDir, "core/template.js"), ...builtIds.map((id) => path.join(templatesDir, id, "content.js"))];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|navigator\.send|https?:\/\//.test(src), `${f} に外部への通信・URL がある`);
    assert.ok(!/cc-number|cc-exp|cc-csc|card-number|カード番号を入力/.test(src), `${f} にカード情報の入力欄がある`);
  }
});

test("フォームの送信先は STRAURA と無関係で、初期値は「送信しない」", () => {
  const engine = fs.readFileSync(path.join(templatesDir, "core/template.js"), "utf8");
  assert.ok(!/supabase|functions\/v1|SONARIA_|sonaria\.|mukkoo/i.test(engine), "共通エンジンに STRAURA の受付先がある");
  for (const id of builtIds) {
    const c = readContent(id);
    assert.equal(JSON.stringify(c.forms), JSON.stringify({ method: "none", to: "", endpoint: "" }), `${id}: forms の初期値`);
  }
});

test("ショップは決済をせず、振込などアナログな支払いと注文後の流れを持つ", () => {
  for (const id of builtIds) {
    const c = readContent(id);
    const o = c.shop.order;
    assert.ok(o && o.payments.length >= 1, `${id}: 支払い方法`);
    assert.ok(o.payments.some((p) => p.value === "bank" && !p.only), `${id}: 銀行振込はどの注文でも選べる`);
    for (const p of o.payments) {
      assert.ok(Array.isArray(p.steps) && p.steps.length >= 2, `${id}: ${p.value} の注文後の流れ`);
      assert.ok(!p.only || ["ship", "pickup"].includes(p.only), `${id}: ${p.value}.only`);
    }
    assert.ok(Number.isInteger(o.shipping.fee) && o.shipping.fee >= 0, `${id}: 送料`);
    for (const pr of c.shop.products) assert.ok(["digital", "physical"].includes(pr.type), `${id}: ${pr.id}.type`);
    assert.ok(c.shop.products.some((p) => p.type === "physical") && c.shop.products.some((p) => p.type === "digital"), `${id}: 配送とダウンロードの両方の例`);
  }
});

test("レッスンの申し込みは候補日時（STRAURA と同じ挙動）を使う", () => {
  for (const id of builtIds) {
    const b = readContent(id).lessons.booking;
    assert.ok(Array.isArray(b.times) && b.times.length >= 3 && b.times.every((t) => /^\d{2}:\d{2}$/.test(t)), `${id}: 開始時刻`);
    assert.ok(b.maxCandidates >= 1 && b.maxCandidates <= 5, `${id}: 候補の数`);
  }
});

test("体験版: 5 ページ・noindex・demo モード・販売ページへ戻る URL", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "tpl-demo-"));
  const res = buildTemplates({ mode: "demo", out });
  assert.equal(res.length, 3);
  for (const id of builtIds) {
    for (const p of templatePages) {
      const html = fs.readFileSync(path.join(out, id, p.file), "utf8");
      assert.match(html, /<meta name="robots" content="noindex/);
      assert.match(html, new RegExp(`data-page="${p.id}"`));
    }
    const mode = fs.readFileSync(path.join(out, id, "mode.js"), "utf8");
    assert.match(mode, /"demo":true/);
    // 戻り先は個人向けのページの 3つのデザイン（2026-12-10 の整理で比較ページを統合）
    assert.match(mode, /"backUrl":\{"ja":"\.\.\/\.\.\/ja\/business\/web\/personal\/#designs","en":"\.\.\/\.\.\/en\/business\/web\/personal\/#designs"\}/);
    assert.ok(!/business\/web\/(templates|consult)\//.test(mode), "旧ページへのリンクが残っている");
    // 日本語は申込フォーム（どのデザインから来たかを渡す）、英語は企業・事業者向けの見積もりフォームへ（申込フォームは日本語だけ。0013 #6）
    assert.match(mode, new RegExp(`"consultUrl":\\{"ja":"\\.\\./\\.\\./ja/business/web/apply/\\?template=${id}&from=demo","en":"\\.\\./\\.\\./en/business/web/company/#estimate"`));
    for (const f of ["assets/template.js", "assets/base.css", "assets/theme.css", "content.js"]) assert.ok(fs.existsSync(path.join(out, id, f)), `${id}/${f}`);
  }
  fs.rmSync(out, { recursive: true, force: true });
});

test("正式版: demo モードではなく、noindex も販売ページの URL も入らない", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "tpl-prod-"));
  buildTemplates({ mode: "production", out });
  for (const id of builtIds) {
    const mode = fs.readFileSync(path.join(out, id, "mode.js"), "utf8");
    assert.match(mode, /"demo":false/);
    assert.ok(!/business|backUrl|consultUrl/.test(mode));
    const html = fs.readFileSync(path.join(out, id, "index.html"), "utf8");
    assert.ok(!/noindex/.test(html));
  }
  fs.rmSync(out, { recursive: true, force: true });
});
