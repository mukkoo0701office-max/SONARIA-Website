// 入力検証の単体テスト: node --experimental-strip-types --test supabase/tests/validate.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTACT_MESSAGE_MAX, isAllowedOrigin, validateSubmission } from "../functions/_shared/validate.ts";
import { buildNotifyMail } from "../functions/_shared/notify.ts";
import { hashQuestionsToken, newQuestionsToken, validateQuestionnaire, WQ_TOKEN } from "../functions/_shared/webQuestions.ts";

const lesson = {
  service: "lesson",
  locale: "ja",
  estimateTotal: 1000,
  lesson: { trialTaken: false, plan: "trial", candidates: [{ date: "2026-12-01", slot: "evening" }] },
  customer: { name: "山田 花子", email: "hanako@example.com", remarks: "" },
};
const performance = {
  kind: "performance_quote",
  locale: "en",
  schedule: { mode: "fixed", dates: [{ date: "2027-01-10", slot: "any", time: "" }], period: "" },
  budget: "100k_200k",
  ensemble: "quartet",
  contact: { name: "Alex", email: "alex@example.com" },
  consent: true,
};
const teacher = {
  kind: "teacher_application",
  locale: "ja",
  public: { displayName: "山田先生", nameKana: "てすと", instruments: ["violin"], prefectureCode: "13", formats: ["online"], audiences: ["beginner"], education: { school: "桐朋学園大学", enrollment: "graduate" }, intro: "テストの自己紹介です。", externalLinks: [] },
  private: { legalName: "山田 太郎", email: "taro@example.com", phone: "090-1234-5678" },
  agreements: { eligibility: true, publish: true, privacy: true },
};

const contact = {
  kind: "contact",
  locale: "ja",
  pageLocale: "ja",
  topic: "business",
  message: "予約システムについて相談したいです。",
  contact: { name: "佐藤 一郎", email: "ichiro@example.com" },
  consent: true,
};

test("各フォームの正しい送信を受け付ける", () => {
  for (const [p, kind] of [[lesson, "lesson"], [performance, "performance_quote"], [teacher, "teacher_application"], [contact, "contact"]] as const) {
    const r = validateSubmission(p);
    assert.equal(r.ok, true, JSON.stringify(r));
    if (r.ok) assert.equal(r.kind, kind);
  }
});

test("統合申込の概算は参考値として整数だけ取り込む", () => {
  const r = validateSubmission(lesson);
  assert.ok(r.ok && r.estimate === 1000);
  const r2 = validateSubmission({ ...lesson, estimateTotal: -5 });
  assert.ok(r2.ok && r2.estimate === null);
});

test("種類・言語・氏名・メールの不備を拒否する", () => {
  assert.equal(validateSubmission({ ...lesson, service: "other" }).ok, false);
  assert.equal(validateSubmission({ ...lesson, locale: "fr" }).ok, false);
  assert.equal(validateSubmission({ ...lesson, customer: { name: "", email: "a@b.co" } }).ok, false);
  assert.equal(validateSubmission({ ...lesson, customer: { name: "a", email: "not-an-email" } }).ok, false);
  assert.equal(validateSubmission({ ...lesson, lesson: undefined }).ok, false);
});

test("同意がない依頼・講師登録を拒否する", () => {
  assert.equal(validateSubmission({ ...performance, consent: false }).ok, false);
  assert.equal(validateSubmission({ ...teacher, agreements: { eligibility: true, publish: false, privacy: true } }).ok, false);
});

test("長すぎる文字列・深すぎる入れ子・多すぎる要素を拒否する", () => {
  assert.equal(validateSubmission({ ...lesson, customer: { ...lesson.customer, remarks: "x".repeat(4001) } }).ok, false);
  let deep: Record<string, unknown> = {};
  const root = deep;
  for (let i = 0; i < 8; i++) deep = (deep.n = {}) as Record<string, unknown>;
  assert.equal(validateSubmission({ ...lesson, extra: root }).ok, false);
  assert.equal(validateSubmission({ ...lesson, extra: Array.from({ length: 51 }, () => 1) }).ok, false);
  assert.equal(validateSubmission("text").ok, false);
});

test("Origin は完全一致だけ許可する", () => {
  const allowed = ["https://mukkoo0701office-max.github.io"];
  assert.equal(isAllowedOrigin("https://mukkoo0701office-max.github.io", allowed), true);
  assert.equal(isAllowedOrigin("https://evil.example", allowed), false);
  assert.equal(isAllowedOrigin(null, allowed), false);
});

test("通知メールは種類・受付番号・日本時間を含み、個人情報を含まない", () => {
  const m = buildNotifyMail("performance_quote", "SN-261128-ABCDE", new Date("2026-11-27T21:30:00Z"), "https://example.com/admin");
  assert.match(m.subject, /演奏依頼/);
  assert.match(m.subject, /SN-261128-ABCDE/);
  assert.match(m.text, /2026-11-28 06:30/);
  // 文面にメールアドレス等の個人情報が入らないこと（通知先の URL 以外に @ を含まない）
  assert.ok(!m.text.includes("@"));
});

test("お問い合わせ: 種類・本文・同意・連絡先の不備を拒否する", () => {
  assert.equal(validateSubmission({ ...contact, topic: "purchase" }).ok, false);
  assert.equal(validateSubmission({ ...contact, topic: undefined }).ok, false);
  assert.equal(validateSubmission({ ...contact, message: "   " }).ok, false);
  assert.equal(validateSubmission({ ...contact, message: "x".repeat(CONTACT_MESSAGE_MAX + 1) }).ok, false);
  assert.equal(validateSubmission({ ...contact, consent: false }).ok, false);
  assert.equal(validateSubmission({ ...contact, contact: { name: "a", email: "bad" } }).ok, false);
  const r = validateSubmission(contact);
  assert.ok(r.ok && r.name === "佐藤 一郎" && r.email === "ichiro@example.com" && r.estimate === null);
});

test("お問い合わせの通知メールにも本文・連絡先を載せない", () => {
  const m = buildNotifyMail("contact", "SN-261202-ABCDE", new Date("2026-12-01T21:30:00Z"), "https://example.com/admin");
  assert.match(m.subject, /お問い合わせ/);
  assert.ok(!/佐藤|ichiro|予約システム/.test(m.subject + m.text));
});

// ── ホームページ制作の事前の質問フォーム（docs/web-business/12-questionnaire.md） ─────────────

const TODAY = "2026-12-14";
const answers = {
  hearing: { slots: [{ date: "2026-12-20", period: "afternoon" }, { date: "2026-12-21", period: "evening" }], method: "video" },
  site: { sameAsBusiness: true, audience: "近所の小学生と保護者", mainAction: "contact" },
  pages: [{ title: "トップ", text: "ready" }, { title: "レッスン案内", text: "write" }],
  publicContact: { email: "show", phone: "hide", address: "area" },
  showHours: "yes",
  highlights: ["qualifications", "testimonials"],
  logo: "none",
  photos: { own: "some", faces: true },
  accent: "default",
  booking: "external",
  sns: ["instagram", "line"],
  formTo: "same",
  domain: { status: "have", name: "Example.JP" },
  accounts: { github: "no", cloudflare: "unknown" },
  advice: { method: "inperson", area: "横浜市" },
  notes: "  よろしくお願いします  ",
};
const wq = (patch: Record<string, unknown>) => validateQuestionnaire({ ...answers, ...patch }, TODAY);

test("質問フォーム: 正しい回答を受け付け、空白を除き、ドメインを小文字にそろえる", () => {
  const r = validateQuestionnaire(answers, TODAY);
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!r.ok) return;
  assert.equal(r.value.notes, "よろしくお願いします");
  assert.equal(r.value.domain.name, "example.jp");
  assert.equal(r.value.site.sameAsBusiness, true);
  assert.equal(r.value.site.name, undefined);
  // 必須だけでも通る（任意の項目は省ける）
  const { showHours: _a, highlights: _b, accent: _c, sns: _d, formTo: _e, advice: _f, notes: _g, ...min } = answers;
  assert.equal(validateQuestionnaire(min, TODAY).ok, true);
});

test("質問フォーム: 知らないキーを拒否する（どの深さでも）", () => {
  assert.equal(wq({ phoneNumber: "090-1234-5678" }).ok, false);
  assert.equal(wq({ publicContact: { email: "show", phone: "show", address: "full", addressText: "東京都" } }).ok, false);
  assert.equal(wq({ hearing: { ...answers.hearing, extra: 1 } }).ok, false);
  assert.equal(wq({ pages: [{ title: "トップ", text: "ready", body: "x" }] }).ok, false);
  assert.equal(validateQuestionnaire("text", TODAY).ok, false);
  assert.equal(validateQuestionnaire([answers], TODAY).ok, false);
});

test("質問フォーム: 必須の項目が無ければ拒否する", () => {
  for (const k of ["hearing", "site", "pages", "publicContact", "logo", "photos", "booking", "domain", "accounts"]) {
    const { [k]: _omit, ...rest } = answers as Record<string, unknown>;
    assert.equal(validateQuestionnaire(rest, TODAY).ok, false, k);
  }
  assert.equal(wq({ site: { sameAsBusiness: true, audience: "  ", mainAction: "contact" } }).ok, false);
  assert.equal(wq({ photos: { own: "some" } }).ok, false);
});

test("質問フォーム: 長すぎる値・数の上限・選択肢にない値を拒否する", () => {
  assert.equal(wq({ site: { name: "あ".repeat(61), audience: "a", mainAction: "contact" } }).ok, false);
  assert.equal(wq({ site: { name: "あ".repeat(60), audience: "a", mainAction: "contact" } }).ok, true);
  assert.equal(wq({ site: { name: "店", sameAsBusiness: true, audience: "a", mainAction: "contact" } }).ok, false);
  assert.equal(wq({ site: { audience: "a".repeat(201), mainAction: "contact" } }).ok, false);
  assert.equal(wq({ site: { audience: "a", mainAction: "fax" } }).ok, false);
  assert.equal(wq({ pages: [] }).ok, false);
  assert.equal(wq({ pages: Array.from({ length: 6 }, (_, i) => ({ title: `p${i}`, text: "ready" })) }).ok, false);
  assert.equal(wq({ pages: [{ title: "x".repeat(41), text: "ready" }] }).ok, false);
  assert.equal(wq({ accent: "x".repeat(31) }).ok, false);
  assert.equal(wq({ notes: "x".repeat(1001) }).ok, false);
  assert.equal(wq({ notes: "x".repeat(1000) }).ok, true);
  assert.equal(wq({ highlights: ["qualifications", "qualifications"] }).ok, false);
  assert.equal(wq({ sns: ["myspace"] }).ok, false);
  assert.equal(wq({ showPrices: "maybe" }).ok, false);
  assert.equal(wq({ photos: { own: "some", faces: "yes" } }).ok, false);
  assert.equal(wq({ publicContact: { email: "show", phone: "show", address: "東京都千代田区" } }).ok, false);
});

test("質問フォーム: ヒアリングの希望日は 1〜3 件・実在する日付・今日から 180 日先まで・重複なし", () => {
  assert.equal(wq({ hearing: { slots: [], method: "video" } }).ok, false);
  const four = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"].map((date) => ({ date, period: "morning" }));
  assert.equal(wq({ hearing: { slots: four, method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: four.slice(0, 3), method: "video" } }).ok, true);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-02-30", period: "morning" }], method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-12-13", period: "morning" }], method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-12-14", period: "morning" }], method: "phone" } }).ok, true);
  assert.equal(wq({ hearing: { slots: [{ date: "2027-07-01", period: "morning" }], method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-12-20", period: "night" }], method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-12-20", period: "morning" }, { date: "2026-12-20", period: "morning" }], method: "video" } }).ok, false);
  assert.equal(wq({ hearing: { slots: [{ date: "2026-12-20", period: "morning" }], method: "zoom" } }).ok, false);
});

test("質問フォーム: ドメインの形・アドバイスの地域は対面のときだけ", () => {
  assert.equal(wq({ domain: { status: "new" } }).ok, true);
  assert.equal(wq({ domain: { status: "have", name: "not a domain" } }).ok, false);
  assert.equal(wq({ domain: { status: "have", name: "-bad.jp" } }).ok, false);
  assert.equal(wq({ domain: { status: "have", name: "例え.jp" } }).ok, true);
  assert.equal(wq({ domain: { status: "have", name: "xn--r8jz45g.jp" } }).ok, true);
  assert.equal(wq({ domain: { status: "have", name: "example.xn--zckzah" } }).ok, true);
  assert.equal(wq({ domain: { status: "have", name: "example.xn--" } }).ok, false);
  assert.equal(wq({ domain: { status: "have", name: "example.j1" } }).ok, false);
  assert.equal(wq({ domain: { status: "have", name: `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(60)}.jp` } }).ok, false);
  assert.equal(wq({ advice: { method: "video", area: "横浜市" } }).ok, false);
  assert.equal(wq({ advice: { method: "video" } }).ok, true);
  assert.equal(wq({ advice: { method: "inperson", area: "x".repeat(41) } }).ok, false);
});

test("質問フォーム: 入れ子が深すぎる値を拒否する", () => {
  assert.equal(wq({ hearing: { slots: [{ date: { a: { b: 1 } }, period: "morning" }], method: "video" } }).ok, false);
});

test("質問フォーム: 合言葉は 43 字の base64url。ハッシュは SHA-256 の 16 進 64 字", async () => {
  const t = newQuestionsToken();
  assert.match(t, WQ_TOKEN);
  assert.notEqual(newQuestionsToken(), t);
  assert.equal(await hashQuestionsToken("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.match(await hashQuestionsToken(t), /^[0-9a-f]{64}$/);
  assert.equal(WQ_TOKEN.test(t + "A"), false);
  assert.equal(WQ_TOKEN.test(t.slice(0, 42) + "+"), false);
});
