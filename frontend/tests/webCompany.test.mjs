// 企業・事業者向けのホームページ制作（/business/web/company/）と見積もりフォーム（2026-12-10 の整理）の保護テスト。
// 金額は priceRange が null の間は出さない・機能のチップと受付関数の値の対応・整形後の message が 3000 字以内・
// 送信内容が受付関数の検証に通る・実際の仕組みだけを書く・転送ページが noindex、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  companyCopy,
  companyFeatureIds,
  companyFeatureLine,
  companyFeatureLineMax,
  companyFeatureToWebFeature,
  companyMessage,
  companyMessageInputMax,
  companyMessageTotalMax,
  companyPriceLabel,
  companyWebFeatures,
  priceRange,
  webCompanyGuidePath,
  webCompanyPath,
  webEstimateAnchor,
} from "../src/data/webCompany.ts";
import { webFeatures } from "../src/data/webConsult.ts";
import { CONTACT_MESSAGE_MAX, WEB_FEATURES, validateSubmission } from "../../supabase/functions/_shared/validate.ts";
import { describeSubmission } from "../src/admin/replies/describe.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

// 企業向けのフォームが作る送信データ（WebConsultForm の variant="company" の payload と同じ形）
const companyPayload = (selected, text, locale = "ja") => ({
  kind: "contact",
  locale,
  pageLocale: locale,
  topic: "web",
  message: companyMessage(selected, text, locale),
  contact: { name: "山本 さくら", email: "sakura@example.com" },
  consent: true,
  webConsult: {
    template: "undecided",
    customItems: [],
    business: "さくら整体院",
    phone: "",
    purpose: "予約の受付",
    customization: "",
    features: companyWebFeatures(selected),
    deadline: "within3m",
    budget: "",
    from: "web",
  },
});

test("場所: 企業向けのページ・資料・見積もりフォームの位置", () => {
  assert.equal(webCompanyPath, "/business/web/company/");
  assert.equal(webCompanyGuidePath, "/business/web/company/guide/");
  assert.equal(webEstimateAnchor, "estimate");
});

test("料金: priceRange が null の間は「個別お見積もり」だけで、金額を出さない", () => {
  assert.equal(priceRange, null);
  assert.equal(companyPriceLabel(null, "ja"), "個別お見積もり");
  assert.equal(companyPriceLabel(null, "en"), "Quoted individually");
  assert.ok(!/[0-9０-９]|円|¥/.test(companyPriceLabel(null, "ja") + companyPriceLabel(null, "en")));
  // 値を入れたときだけ「目安：〇〇円〜」
  assert.equal(companyPriceLabel({ fromJpy: 300000 }, "ja"), "目安：300,000円〜");
  assert.equal(companyPriceLabel({ fromJpy: 300000 }, "en"), "From ¥300,000");
  // 文言・ページに金額を直書きしない
  const all = JSON.stringify([companyCopy("ja"), companyCopy("en")]) + read("../src/app/[locale]/business/web/company/page.tsx") + read("../src/components/business/CompanyOverview.tsx");
  assert.ok(!/[0-9]{1,3}(,[0-9]{3})+ ?円|¥ ?[0-9]|[0-9]+ ?万円/.test(all), "金額の直書きがある");
});

test("機能のチップ: 12 個・既存の値に当たる 5 つだけ features[] に入る", () => {
  assert.equal(companyFeatureIds.length, 12);
  assert.deepEqual(companyFeatureToWebFeature, { booking: "booking", contact: "contact", news: "news", multilingual: "multilingual", other: "other" });
  for (const v of Object.values(companyFeatureToWebFeature)) {
    assert.ok(WEB_FEATURES.includes(v), v);
    assert.ok(webFeatures.includes(v), v);
  }
  assert.deepEqual(companyWebFeatures([...companyFeatureIds]), ["booking", "contact", "multilingual", "news", "other"]);
  assert.deepEqual(companyWebFeatures(["payments", "aiChat"]), []);
  // 表示名は日英とも 12 個すべてにある
  for (const l of ["ja", "en"]) for (const id of companyFeatureIds) assert.ok(companyCopy(l).form.features[id], `${l}: ${id}`);
  assert.equal(companyCopy("ja").form.features.booking, "予約システム");
  assert.equal(companyCopy("ja").form.features.other, "その他");
});

test("希望機能の 1 行: 「【希望機能】予約システム、決済機能」の形で message の先頭に付く", () => {
  assert.equal(companyFeatureLine(["payments", "booking"], "ja"), "【希望機能】予約システム、決済機能");
  assert.equal(companyFeatureLine([], "ja"), "");
  assert.equal(companyMessage(["booking"], "  よろしくお願いします  ", "ja"), "【希望機能】予約システム\nよろしくお願いします");
  assert.equal(companyMessage([], "", "ja"), "");
  assert.equal(companyMessage(["booking"], "", "en"), "[Requested features] Booking system");
});

test("message の上限: 先頭の 1 行の分だけ入力の上限を下げ、整形後も 3000 字以内", () => {
  assert.equal(companyMessageTotalMax, CONTACT_MESSAGE_MAX);
  assert.equal(companyMessageInputMax(), CONTACT_MESSAGE_MAX - companyFeatureLineMax());
  for (const l of ["ja", "en"]) {
    const longest = companyMessage([...companyFeatureIds], "あ".repeat(companyMessageInputMax()), l);
    assert.ok(longest.length <= CONTACT_MESSAGE_MAX, `${l}: ${longest.length}`);
    assert.equal(validateSubmission(companyPayload([...companyFeatureIds], "あ".repeat(companyMessageInputMax()), l)).ok, true);
  }
  const form = read("../src/components/forms/WebConsultForm.tsx");
  assert.match(form, /const messageMax = company \? companyMessageInputMax\(\) : webLimits\.message;/);
  assert.match(form, /maxLength=\{messageMax\}/);
});

test("送信内容: 企業向けの送信は受付関数の検証に通る（選ばない・一部・全部）", () => {
  for (const selected of [[], ["payments", "aiChat"], ["booking", "news", "other"], [...companyFeatureIds]]) {
    const r = validateSubmission(companyPayload(selected, "相談です"));
    assert.equal(r.ok, true, `${selected.join(",")}: ${JSON.stringify(r)}`);
  }
  assert.equal(validateSubmission(companyPayload(["booking"], "", "en")).ok, true);
});

test("管理画面: 希望機能の行が本文の先頭に出て、デザイン未定を件名に出さない", () => {
  const raw = { kind: "contact", locale: "ja", payload: companyPayload(["payments", "booking"], "相談です"), estimate: null, receiptNo: "SN-261210-ABCDE", receivedAt: "2026-12-10T00:00:00Z" };
  const rows = describeSubmission(raw, "ja").sections[0].rows.map((r) => `${r.label}=${r.value}`);
  assert.ok(rows.some((r) => r.includes("【希望機能】予約システム、決済機能")), rows.join(" | "));
  const repo = read("../src/admin/supabase/supabaseRepository.ts");
  assert.ok(!/デザイン未定/.test(repo));
});

test("確認画面: 企業向けは「希望機能」の行を出し、フォームは aria-pressed のチップ", () => {
  const form = read("../src/components/forms/WebConsultForm.tsx");
  assert.match(form, /\[cc\.featuresRow, names\.join\(cc\.featureSep\) \|\| none\]/);
  assert.match(form, /<Chip key=\{id\} size="lg" pressed=\{companyFeatures\.includes\(id\)\} onClick=\{\(\) => toggleCompanyFeature\(id\)\}>/);
  const chip = read("../src/components/ui/Chip.tsx");
  assert.match(chip, /aria-pressed=\{pressed\}/);
  assert.match(chip, /min-h-11/);
  assert.equal(companyCopy("ja").form.featuresRow, "希望機能");
});

test("文言: 日英は同じ構造・実際にある仕組みだけ・事例は自社サイト・法人格を名乗らない", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  assert.deepEqual(keys(companyCopy("ja")), keys(companyCopy("en")));
  const ja = companyCopy("ja");
  assert.equal(ja.hero.title, "ビジネスに合わせたWebサイトを。");
  assert.equal(ja.hero.titleParts.join(""), ja.hero.title);
  assert.match(ja.capabilities.lead, /最大で、このサイト（straura\.jp）と同じ水準まで/);
  assert.deepEqual(ja.capabilities.items.map((x) => x.title), ["6 言語の表示", "予約", "カード決済", "管理画面", "フォームの受付と通知"]);
  assert.match(ja.capabilities.note, /別途/);
  assert.deepEqual(ja.flow.steps.map((x) => x.title), ["ご相談", "ヒアリング", "お見積もり", "ご契約", "制作", "公開"]);
  assert.match(ja.works.lead, /自社サイトの事例/);
  const all = JSON.stringify([companyCopy("ja"), companyCopy("en")]);
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC|Corporation/.test(all));
  assert.ok(!/お客様の声|ご感想|testimonial|導入実績 ?[0-9]|[0-9]+ ?社|[0-9]+ ?件/.test(all), "架空の実績・声・件数がある");
});

test("資料（印刷用）: 日本語だけ・noindex・印刷の CSS と印刷ボタン・同じデータから作る", () => {
  const page = read("../src/app/[locale]/business/web/company/guide/page.tsx");
  assert.match(page, /return \[\{ locale: "ja" \}\];/);
  assert.match(page, /robots: \{ index: false, follow: true \}/);
  assert.match(page, /@media print/);
  assert.match(page, /<PrintButton label=\{t\.guide\.print\} \/>/);
  assert.match(page, /<CompanyOverview locale="ja"/);
  assert.match(read("../src/components/business/PrintButton.tsx"), /window\.print\(\)/);
  assert.equal(companyCopy("ja").guide.print, "印刷して PDF で保存");
});

test("転送ページ: 旧 templates・consult は noindex・canonical は移転先・すぐに移る", () => {
  for (const [file, dest] of [
    ["../src/app/[locale]/business/web/templates/page.tsx", "#designs"],
    ["../src/app/[locale]/business/web/consult/page.tsx", "webEstimateAnchor"],
  ]) {
    const src = read(file);
    assert.match(src, /<meta httpEquiv="refresh"/, file);
    assert.match(src, /robots: \{ index: false, follow: true \}/, file);
    assert.match(src, /alternates: \{ canonical \}/, file);
    assert.ok(src.includes(dest), `${file}: ${dest}`);
    assert.ok(!/WebConsultForm|templateIds/.test(src), `${file} に旧ページの中身が残っている`);
  }
  // 転送ページは sitemap に入れない（sitemap は businessPaths だけを使う）
  const { businessPaths } = { businessPaths: read("../src/data/business.ts") };
  assert.ok(!/templates|consult/.test(businessPaths.slice(businessPaths.indexOf("export const businessPaths"), businessPaths.indexOf("} as const;"))));
});
