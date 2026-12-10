// ホームページ制作の相談・見積もり依頼（docs/decisions/0007）のテスト。
// 画面の選択肢と受付関数の検証が一致すること・許可した値だけ受け付けること・管理画面で整理して読めること
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as webConsult from "../src/data/webConsult.ts";
import { WEB_BUDGETS, WEB_CUSTOM, WEB_DEADLINES, WEB_FEATURES, WEB_FROM, WEB_TEMPLATES, validateSubmission } from "../../supabase/functions/_shared/validate.ts";
import * as validate from "../../supabase/functions/_shared/validate.ts";
const { readConsultQuery, consultHref, webBudgets, webConsultCopy, webConsultTemplates, webCustomItems, webDeadlines, webFeatures, webFrom, webLimits } = webConsult;
import { describeSubmission } from "../src/admin/replies/describe.ts";

const payload = {
  kind: "contact",
  locale: "ja",
  pageLocale: "ja",
  topic: "web",
  message: "",
  contact: { name: "山本 さくら", email: "sakura@example.com" },
  consent: true,
  webConsult: { template: "natural", customItems: ["colors", "photos"], business: "さくらピアノ教室", phone: "090-1234-5678", purpose: "生徒募集", customization: "色を緑に", features: ["booking", "news"], deadline: "within3m", budget: "100k_300k", from: "demo" },
};

test("画面の選択肢と受付関数の検証が同じ", () => {
  assert.deepEqual([...webConsultTemplates], [...WEB_TEMPLATES]);
  assert.deepEqual([...webFeatures], [...WEB_FEATURES]);
  assert.deepEqual([...webDeadlines], [...WEB_DEADLINES]);
  assert.deepEqual([...webBudgets], [...WEB_BUDGETS]);
  assert.deepEqual([...webFrom], [...WEB_FROM]);
  assert.deepEqual([...webCustomItems], [...WEB_CUSTOM]);
});

test("必須はお名前・メール・同意だけ（要望・テンプレート以外の項目は空でも受け付ける）", () => {
  const r = validateSubmission(payload);
  assert.equal(r.ok, true, JSON.stringify(r));
  const minimal = { ...payload, message: "", webConsult: { template: "undecided", features: [], deadline: "", budget: "" } };
  assert.equal(validateSubmission(minimal).ok, true, JSON.stringify(validateSubmission(minimal)));
  assert.equal(validateSubmission({ ...payload, consent: false }).ok, false);
  assert.equal(validateSubmission({ ...payload, contact: { name: "", email: "sakura@example.com" } }).ok, false);
});

test("許可していない値・項目は受け付けない（テンプレート・機能・未知の項目・電話番号・長さ）", () => {
  const bad = (wc) => validateSubmission({ ...payload, webConsult: { ...payload.webConsult, ...wc } }).ok;
  assert.equal(bad({ template: "luxury" }), false);
  assert.equal(bad({ template: "<script>" }), false);
  assert.equal(bad({ features: ["booking", "payment"] }), false);
  assert.equal(bad({ features: ["booking", "booking"] }), false);
  assert.equal(bad({ deadline: "tomorrow" }), false);
  // 旧プランの選択は 0013 で廃止。新しい送信に plan は付けられない
  assert.equal(bad({ plan: "support" }), false);
  assert.equal("webPlans" in webConsult, false);
  assert.equal("WEB_PLANS" in validate, false);
  assert.equal(bad({ customItems: ["colors", "hacking"] }), false);
  assert.equal(bad({ budget: "1000000" }), false);
  assert.equal(bad({ phone: "call me" }), false);
  assert.equal(bad({ customization: "あ".repeat(webLimits.customization + 1) }), false);
  assert.equal(validateSubmission({ ...payload, webConsult: { ...payload.webConsult, price: 9800 } }).ok, false);
  assert.equal(validateSubmission({ ...payload, webConsult: undefined }).ok, false);
});

test("制作相談以外のお問い合わせに webConsult を混ぜられない", () => {
  const r = validateSubmission({ ...payload, topic: "general", message: "質問です" });
  assert.equal(r.ok, false);
});

test("URL の ?template= / ?from= は許可した値だけ読む", () => {
  assert.deepEqual(readConsultQuery("?template=classic&from=demo"), { template: "classic", from: "demo" });
  assert.deepEqual(readConsultQuery("?template=../../admin&from=evil"), { template: null, from: null });
  assert.deepEqual(readConsultQuery(""), { template: null, from: null });
  assert.equal(consultHref("/ja/business/web/consult/", "modern", "compare"), "/ja/business/web/consult/?template=modern&from=compare");
  assert.equal(consultHref("/ja/business/web/consult/", "undecided"), "/ja/business/web/consult/");
});

test("日英の文言は同じ構造で、購入・決済の確定ではないと明示する", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  assert.deepEqual(keys(webConsultCopy("ja")), keys(webConsultCopy("en")));
  assert.match(webConsultCopy("ja").notice, /購入・お支払いは確定しません/);
  assert.match(webConsultCopy("en").notice, /Nothing is purchased or paid for/);
});

test("フォームに料金・支払いの欄が無い", () => {
  const src = readFileSync(new URL("../src/components/forms/WebConsultForm.tsx", import.meta.url), "utf8");
  assert.ok(!/PaymentFields|paymentMethod|billingRegion|estimateTotal|checkout|stripe/i.test(src));
});

test("管理画面: 希望テンプレート・機能・カスタマイズ・納期・予算を整理して表示する", () => {
  const raw = { kind: "contact", locale: "ja", payload, estimate: null, receiptNo: "SN-261204-ABCDE", receivedAt: "2026-12-04T00:00:00Z" };
  const { sections } = describeSubmission(raw, "ja");
  const rows = sections[0].rows.map((r) => `${r.label}=${r.value}`);
  for (const want of ["お問い合わせの種類=ホームページ制作のご相談・お見積もり", "希望のデザイン=Natural", "変えたいところ=色・フォント、写真の差し替え", "屋号・事業名=さくらピアノ教室", "必要な機能=予約フォーム、お知らせ・ブログ", "希望の納期=3か月以内", "予算の目安=10万〜30万円"]) {
    assert.ok(rows.includes(want), `${want} / ${rows.join(" | ")}`);
  }
  assert.equal(sections.find((s) => s.title === "その他の項目"), undefined);
});

test("管理画面: 廃止前の案件の旧プランは原文のまま読める", () => {
  const old = { ...payload, webConsult: { ...payload.webConsult, plan: "support" } };
  const { sections } = describeSubmission({ kind: "contact", locale: "ja", payload: old, estimate: null, receiptNo: "SN-261204-ABCDE", receivedAt: "2026-12-04T00:00:00Z" }, "ja");
  assert.ok(sections[0].rows.some((r) => r.label.startsWith("ご希望のプラン") && r.value === "support"));
});

// 2026-12-10 の整理: 企業・事業者向けのページに埋め込む variant="company"。受付関数は変えないので、送信データの形はデザイン欄以外同じ
test("variant=company を足しても、送信データのキーは通常と同じ（デザインは undecided 固定）", () => {
  const src = readFileSync(new URL("../src/components/forms/WebConsultForm.tsx", import.meta.url), "utf8");
  const blocks = [...src.matchAll(/webConsult: \{([\s\S]*?)\n {6,8}\},/g)].map((m) => m[1]);
  assert.equal(blocks.length, 2, "通常と企業向けの 2 つの送信データがある");
  const keysOf = (b) => [...b.matchAll(/^\s*(?:\.\.\.\(from \? \{ (from) \} : \{\}\)|([a-zA-Z]+)(?::|,))/gm)].map((m) => m[1] ?? m[2]).sort();
  const companyBlock = blocks.find((b) => /template: "undecided"/.test(b));
  const defaultBlock = blocks.find((b) => b !== companyBlock);
  assert.ok(companyBlock && defaultBlock);
  assert.deepEqual(keysOf(defaultBlock), keysOf(companyBlock));
  assert.match(companyBlock, /from: "web"/);
  // 企業向けではデザイン欄を出さない・URL の ?template= を読まない
  assert.match(src, /\{!company && \(\s*<section className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-6" aria-labelledby="wc-template">/);
  assert.match(src, /if \(q\.template && !company\) setTemplate/);
});
