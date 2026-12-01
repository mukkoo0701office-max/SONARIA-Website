// 一般のお問い合わせフォームのテスト（画面の選択肢と受付関数の検証が食い違わないこと・管理画面の表示と返信）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contactMessageMax, contactTopics, topicFromQuery } from "../src/data/contact.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";
import { CONTACT_MESSAGE_MAX, CONTACT_TOPICS, validateSubmission } from "../../supabase/functions/_shared/validate.ts";
import { describeSubmission } from "../src/admin/replies/describe.ts";
import { buildReply, purposesByKind } from "../src/admin/replies/engine.ts";

const payload = {
  kind: "contact",
  locale: "ja",
  pageLocale: "ja",
  topic: "business",
  message: "予約システムについて相談したいです。",
  contact: { name: "佐藤 一郎", email: "ichiro@example.com" },
  consent: true,
};

test("画面の選択肢・文字数と受付関数の検証が同じ", () => {
  assert.deepEqual([...contactTopics], [...CONTACT_TOPICS]);
  assert.equal(contactMessageMax, CONTACT_MESSAGE_MAX);
});

test("画面が送る形を受付関数が受け付ける", () => {
  const r = validateSubmission(payload);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.kind, "contact");
});

test("6 言語すべてに、すべての種類の表示名がある", () => {
  for (const l of ["ja", "en", "de", "fr", "es", "it"]) {
    const t = getDictionary(l).contactForm;
    for (const topic of contactTopics) assert.ok(t.topic.options[topic]?.trim(), `${l}:${topic}`);
    assert.ok(t.pageTitle && t.submit && t.errors.message, l);
  }
});

test("URL の ?topic= は選択肢にある値だけ読む", () => {
  assert.equal(topicFromQuery("?topic=business"), "business");
  assert.equal(topicFromQuery("?topic=purchase"), null);
  assert.equal(topicFromQuery(""), null);
});

test("フォームに料金・支払い・申し込みの欄が無い", () => {
  const src = readFileSync(new URL("../src/components/forms/ContactForm.tsx", import.meta.url), "utf8");
  assert.ok(!/PaymentFields|paymentMethod|billingRegion|estimate|checkout|stripe/i.test(src));
});

test("管理画面: 種類と本文を整理して表示し、返信は「お礼」と「催促」だけ", () => {
  const raw = { kind: "contact", locale: "ja", payload, estimate: null, receiptNo: "SN-261202-ABCDE", receivedAt: "2026-12-02T00:00:00Z" };
  const { sections, facts } = describeSubmission(raw, "ja");
  const rows = sections[0].rows.map((r) => `${r.label}=${r.value}`);
  assert.ok(rows.includes("お問い合わせの種類=Web 事業・業務DX 事業のご相談"), rows.join(" | "));
  assert.ok(rows.some((r) => r.startsWith("お問い合わせ内容=予約システム")));
  assert.equal(sections.find((s) => s.title === "その他の項目"), undefined);
  assert.deepEqual(purposesByKind.contact, ["first_reply", "follow_up"]);
  const reply = buildReply({ kind: "contact", purpose: "first_reply", locale: "ja", facts });
  assert.match(reply.subject, /お問い合わせありがとうございます/);
  assert.match(reply.body, /^佐藤 一郎 様/);
  assert.ok(!/お支払い|お見積もり|ご入金/.test(reply.body));
});
