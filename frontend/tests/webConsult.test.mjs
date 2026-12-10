// ホームページ制作の相談・見積もり依頼（docs/decisions/0007）のテスト。
// 画面の選択肢と受付関数の検証が一致すること・許可した値だけ受け付けること・管理画面で整理して読めること
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readConsultQuery, consultHref, webBudgets, webConsultCopy, webConsultTemplates, webCustomItems, webDeadlines, webFeatures, webFrom, webLimits, webPackagePlan, webPlanChoices, webPlans } from "../src/data/webConsult.ts";
import { webPackageTiers } from "../src/data/webPackage.ts";
import { WEB_BUDGETS, WEB_CUSTOM, WEB_DEADLINES, WEB_FEATURES, WEB_FROM, WEB_PLANS, WEB_TEMPLATES, validateSubmission } from "../../supabase/functions/_shared/validate.ts";
import { describeSubmission } from "../src/admin/replies/describe.ts";

const payload = {
  kind: "contact",
  locale: "ja",
  pageLocale: "ja",
  topic: "web",
  message: "",
  contact: { name: "山本 さくら", email: "sakura@example.com" },
  consent: true,
  webConsult: { template: "natural", plan: "support", customItems: ["colors", "photos"], business: "さくらピアノ教室", phone: "090-1234-5678", purpose: "生徒募集", customization: "色を緑に", features: ["booking", "news"], deadline: "within3m", budget: "100k_300k", from: "demo" },
};

test("画面の選択肢と受付関数の検証が同じ", () => {
  assert.deepEqual([...webConsultTemplates], [...WEB_TEMPLATES]);
  assert.deepEqual([...webFeatures], [...WEB_FEATURES]);
  assert.deepEqual([...webDeadlines], [...WEB_DEADLINES]);
  assert.deepEqual([...webBudgets], [...WEB_BUDGETS]);
  assert.deepEqual([...webFrom], [...WEB_FROM]);
  assert.deepEqual([...webPlans], [...WEB_PLANS]);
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
  assert.equal(bad({ plan: "premium" }), false);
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

test("URL の ?template= / ?from= / ?plan= は許可した値だけ読む", () => {
  assert.deepEqual(readConsultQuery("?template=classic&from=demo"), { template: "classic", from: "demo", plan: null });
  assert.deepEqual(readConsultQuery("?template=../../admin&from=evil&plan=template"), { template: null, from: null, plan: null });
  assert.deepEqual(readConsultQuery(""), { template: null, from: null, plan: null });
  assert.equal(readConsultQuery("?plan=package").plan, webPackagePlan);
  assert.equal(readConsultQuery("?plan=custom").plan, "custom");
  assert.equal(readConsultQuery("?plan=__proto__").plan, null);
  assert.equal(consultHref("/ja/business/web/consult/", undefined, "web", "package"), "/ja/business/web/consult/?from=web&plan=package");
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
  for (const want of ["お問い合わせの種類=ホームページ制作のご相談・お見積もり", "希望のデザイン=Natural", "ご希望の内容=AI対応ホームページ制作パッケージ", "変えたいところ=色・フォント、写真の差し替え", "屋号・事業名=さくらピアノ教室", "必要な機能=予約フォーム、お知らせ・ブログ", "希望の納期=3か月以内", "予算の目安（オーダーメイドの場合）=10万〜30万円"]) {
    assert.ok(rows.includes(want), `${want} / ${rows.join(" | ")}`);
  }
  assert.equal(sections.find((s) => s.title === "その他の項目"), undefined);
});

// 2026-12-10（docs/decisions/0013）: 旧プランを廃止し、1 つのパッケージとオーダーメイドの相談に直した。送信データの形は変えない
test("フォームで選べる内容は、パッケージ・オーダーメイド・未定だけ（旧プランの template を出さない）", () => {
  assert.deepEqual([...webPlanChoices], [webPackagePlan, "custom", "undecided"]);
  assert.ok(!webPlanChoices.includes("template"));
  for (const v of webPlanChoices) assert.ok(webPlans.includes(v), `${v} は受付関数が受け付ける値`);
  const src = readFileSync(new URL("../src/components/forms/WebConsultForm.tsx", import.meta.url), "utf8");
  assert.ok(!/templatePricing|webPlans\.map/.test(src), "フォームが旧プランの価格・全プランを出している");
});

test("フォームのパッケージの価格の表示が、販売ページの段階と一致する", () => {
  const yen = (n, l) => (l === "ja" ? `${n.toLocaleString("ja-JP")}円` : `¥${n.toLocaleString("en-US")}`);
  for (const l of ["ja", "en"]) {
    const text = webConsultCopy(l).plan.packagePrice;
    for (const tier of webPackageTiers) assert.ok(text.includes(yen(tier.priceJpy, l)), `${l}: ${text} に ${tier.priceJpy}`);
    assert.ok(!/(^|[^1])9,800/.test(text));
  }
  assert.match(webConsultCopy("ja").notice, /クレジットカードのみ/);
});
