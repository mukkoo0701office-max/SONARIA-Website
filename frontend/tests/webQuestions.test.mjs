// 事前の質問フォーム（docs/web-business/12-questionnaire.md・決定 0018）の保護テスト。
// 画面の選択肢・上限がサーバーの検査（supabase/functions/_shared/webQuestions.ts）と同じこと、
// 画面が組み立てる回答がサーバーの検査を通ること、合言葉の扱い（解析を読み込まない・ハッシュから読む）を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as wq from "../src/data/webQuestions.ts";
import * as server from "../../supabase/functions/_shared/webQuestions.ts";
import { isNoTrackingPath } from "../src/lib/noTracking.ts";
import { parseQuestions } from "../src/lib/orders/submit.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("選択肢と上限がサーバーの検査と同じ", () => {
  const pairs = [
    [wq.wqPeriods, server.WQ_PERIODS],
    [wq.wqMethods, server.WQ_METHODS],
    [wq.wqMainActions, server.WQ_MAIN_ACTIONS],
    [wq.wqPageText, server.WQ_PAGE_TEXT],
    [wq.wqShowHide, server.WQ_SHOW_HIDE],
    [wq.wqAddress, server.WQ_ADDRESS],
    [wq.wqYesNoUndecided, server.WQ_YES_NO_UNDECIDED],
    [wq.wqHighlights, server.WQ_HIGHLIGHTS],
    [wq.wqLogo, server.WQ_LOGO],
    [wq.wqPhotos, server.WQ_PHOTOS],
    [wq.wqBooking, server.WQ_BOOKING],
    [wq.wqSns, server.WQ_SNS],
    [wq.wqFormTo, server.WQ_FORM_TO],
    [wq.wqDomainStatus, server.WQ_DOMAIN_STATUS],
    [wq.wqAccount, server.WQ_ACCOUNT],
    [wq.wqAdvice, server.WQ_ADVICE],
  ];
  for (const [a, b] of pairs) assert.deepEqual([...a], [...b]);
  assert.deepEqual({ ...wq.wqLimits }, { ...server.WQ_LIMITS });
  assert.equal(wq.wqKeyPattern.source, server.WQ_TOKEN.source);
});

test("どの選択肢にも画面の文言がある", () => {
  const t = wq.webQuestionsCopy();
  const has = (list, map) => list.every((v) => typeof map[v] === "string" && map[v].length > 0);
  assert.ok(has(wq.wqPeriods, t.hearing.periods));
  assert.ok(has(wq.wqMethods, t.hearing.methods));
  assert.ok(has(wq.wqMainActions, t.site.mainActions));
  assert.ok(has(wq.wqPageText, t.pages.texts));
  assert.ok(has(wq.wqShowHide, t.publicContact.showHide));
  assert.ok(has(wq.wqAddress, t.publicContact.addresses));
  assert.ok(has(wq.wqYesNoUndecided, t.content.yesNo));
  assert.ok(has(wq.wqHighlights, t.content.highlightOptions));
  assert.ok(has(wq.wqLogo, t.look.logos));
  assert.ok(has(wq.wqPhotos, t.look.photoOptions));
  assert.ok(has(wq.wqBooking, t.features.bookings));
  assert.ok(has(wq.wqSns, t.features.snsOptions));
  assert.ok(has(wq.wqFormTo, t.features.formTos));
  assert.ok(has(wq.wqDomainStatus, t.domain.statuses));
  assert.ok(has(wq.wqAccount, t.domain.accounts));
  assert.ok(has(wq.wqAdvice, t.advice.methods));
});

test("パスワード・カード番号を書かない注意を固定で出す。有料の更新サポートに触れない", () => {
  const t = wq.webQuestionsCopy();
  assert.match(t.noSecrets, /パスワード/);
  assert.match(t.noSecrets, /カード番号/);
  // 画面に出る文字だけを見る（コメントの「触れない」という説明は除く）
  const all = JSON.stringify(t) + read("../src/components/forms/WebQuestionsForm.tsx").replace(/\/\/.*$/gm, "");
  assert.ok(!/更新サポート|月額/.test(all));
});

test("見本の回答と、画面が組み立てた回答はサーバーの検査を通る", () => {
  const today = wq.wqToday();
  const demo = wq.wqDemoAnswers(today);
  assert.equal(server.validateQuestionnaire(demo, today).ok, true);
  // 見本 → 入力中の形 → 送る形 で、同じ回答に戻る
  const back = wq.wqAnswersFromDraft(wq.wqDraftFromAnswers(demo), today);
  assert.deepEqual(back.errors, {});
  assert.deepEqual(back.answers, demo);
  const v = server.validateQuestionnaire(back.answers, today);
  assert.ok(v.ok);
  assert.deepEqual(v.value, demo);
});

test("必須が足りない・過ぎた日・ドメインの形の違いは画面でも止める", () => {
  const today = "2026-12-14";
  const empty = wq.wqAnswersFromDraft(wq.wqEmptyDraft(), today);
  assert.equal(empty.answers, null);
  for (const id of ["wq-slot-0", "wq-method", "wq-audience", "wq-main-action", "wq-page-0", "wq-contact", "wq-logo", "wq-photos", "wq-booking", "wq-domain", "wq-accounts"]) assert.ok(empty.errors[id], id);
  const d = wq.wqDraftFromAnswers({ ...wq.wqDemoAnswers(today), hearing: { slots: [{ date: "2026-12-01", period: "morning" }], method: "video" } });
  assert.deepEqual(wq.wqStaleSlots(d, today), [0]);
  assert.ok(wq.wqAnswersFromDraft(d, today).errors["wq-slot-0"]);
  const bad = wq.wqDraftFromAnswers({ ...wq.wqDemoAnswers(today), domain: { status: "have", name: "not a domain" } });
  assert.ok(wq.wqAnswersFromDraft(bad, today).errors["wq-domain-name"]);
  const idn = wq.wqDraftFromAnswers({ ...wq.wqDemoAnswers(today), domain: { status: "have", name: "xn--r8jz45g.jp" } });
  assert.deepEqual(wq.wqAnswersFromDraft(idn, today).errors, {});
});

test("合言葉は URL のハッシュの #t= から 43 字だけを読む", () => {
  const key = "A".repeat(43);
  assert.equal(wq.readQuestionsKey(`#t=${key}`), key);
  assert.equal(wq.readQuestionsKey(`t=${key}`), key);
  assert.equal(wq.readQuestionsKey("#t=short"), null);
  assert.equal(wq.readQuestionsKey(`#x=${key}`), null);
  assert.equal(wq.readQuestionsKey(""), null);
  assert.equal(wq.readDemoKey("#t=demo-answered"), "demo-answered");
  assert.equal(wq.readDemoKey(`#t=${key}`), null);
  assert.equal(wq.webQuestionsLink("https://straura.jp/", "/ja/business/web/apply/questions/", key), `https://straura.jp/ja/business/web/apply/questions/#t=${key}`);
});

test("受付の応答の questions は形の合うものだけ読む（無い応答でも壊れない）", () => {
  const key = "b".repeat(43);
  assert.deepEqual(parseQuestions({ token: key }), { token: key });
  assert.equal(parseQuestions(undefined), undefined);
  assert.equal(parseQuestions({ token: "x" }), undefined);
  assert.equal(parseQuestions("text"), undefined);
});

test("質問フォームのページは解析を読み込まず、検索に載せず、リファラーを送らない。日本語だけ", () => {
  assert.equal(wq.webQuestionsPath, "/business/web/apply/questions/");
  assert.equal(isNoTrackingPath("/ja/business/web/apply/questions/"), true);
  assert.equal(isNoTrackingPath("/ja/business/web/apply/questions"), true);
  assert.equal(isNoTrackingPath("/ja/business/web/apply/"), false);
  assert.equal(isNoTrackingPath("/ja/"), false);
  const page = read("../src/app/[locale]/business/web/apply/questions/page.tsx");
  assert.match(page, /index: false, follow: false/);
  assert.match(page, /referrer: "no-referrer"/);
  assert.match(page, /return \[\{ locale: "ja" \}\]/);
  assert.match(read("../src/lib/localeAvailability.ts"), /add\(webQuestionsPath, \["ja"\]\)/);
  const layout = read("../src/app/[locale]/layout.tsx");
  assert.match(layout, /<TrackingGate>\s*<GoogleAnalytics \/>\s*<\/TrackingGate>/);
  // 合言葉はアドレスバーからすぐ消し、解析のイベントを送らない
  const form = read("../src/components/forms/WebQuestionsForm.tsx");
  assert.match(form, /history\.replaceState/);
  assert.ok(!/trackEvent|trackSales/.test(form));
});

test("回答の表は、知らない形でも壊れない", () => {
  assert.ok(Array.isArray(wq.summarizeWqAnswers(null)));
  assert.ok(Array.isArray(wq.summarizeWqAnswers({ hearing: "x", pages: 3 })));
  const s = wq.summarizeWqAnswers(wq.wqDemoAnswers("2026-12-14"));
  const site = s.find((x) => x.section === "サイトについて");
  assert.equal(site.rows[0][1], "事業者名と同じ");
});

test("返信文: ホームページ制作の最初の連絡に、未回答のときだけ質問フォームのお願いとリンクの入力欄が入る", async () => {
  const { buildReply } = await import("../src/admin/replies/engine.ts");
  const facts = { customer_name: "山本 さくら", case_number: "SN-261214-ABCDE", service_name: "ホームページ制作のお申し込み" };
  const link = `https://straura.jp/ja/business/web/apply/questions/#t=${"c".repeat(43)}`;
  const a = buildReply({ kind: "web_order", purpose: "first_reply", locale: "ja", facts, inputs: { questions_link: link } });
  assert.ok(a.body.includes("事前の質問フォーム"));
  assert.ok(a.body.includes(link));
  assert.deepEqual(a.inputs, ["questions_link"]);
  const b = buildReply({ kind: "web_order", purpose: "first_reply", locale: "ja", facts: { ...facts, questions_answered: "1" } });
  assert.ok(!b.body.includes("事前の質問フォーム"));
  // 回答済み（部品が選ばれていない）なら、リンクの入力欄も出さない。手で部品を選べば出る
  assert.deepEqual(b.inputs, []);
  const b2 = buildReply({ kind: "web_order", purpose: "first_reply", locale: "ja", facts: { ...facts, questions_answered: "1" }, selected: b.available.filter((x) => x.selected).map((x) => x.key).concat("web_questions") });
  assert.deepEqual(b2.inputs, ["questions_link"]);
  // リンクが無ければ「要入力」になる（送れない）
  const c = buildReply({ kind: "web_order", purpose: "first_reply", locale: "ja", facts });
  assert.ok(c.missing.includes("questions_link"));
  // ほかの種類の最初の返信には入力欄を出さない
  assert.deepEqual(buildReply({ kind: "contact", purpose: "first_reply", locale: "ja", facts }).inputs, []);
});

test("管理画面のバッジ: 質問フォームの「やること」も案件に数える", async () => {
  const { countBadges } = await import("../src/admin/badges.ts");
  const c = countBadges([{ code: "web_questions_answered", urgent: false }, { code: "web_questions_reminder", urgent: false }]);
  assert.equal(c.inquiries, 2);
});
