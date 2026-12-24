import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as srv from "../../supabase/functions/_shared/lesson.ts";
import * as offers from "../src/lib/lessons/offers.ts";
import * as manage from "../src/lib/lessons/manage.ts";
import { lessonAdminCopy } from "../src/admin/lessons/copy.ts";
import { LESSON_RULES } from "../src/lib/lessons/rules.ts";

// 管理人からの日程変更の提案（2026-12-24 運営者の指示）
const at = (day, hm) => new Date(`${day}T${hm}:00+09:00`).toISOString();
const busy = (day, from, to) => ({ startsAt: at(day, from), endsAt: at(day, to) });
const ctx = (extra = {}) => ({ minutes: 60, current: { day: "2026-12-26", start: "15:00" }, busy: [], now: new Date(at("2026-12-24", "09:00")).getTime(), ...extra });

test("カレンダーの日を押した順に第1候補から並ぶ。日付順には並べ替えない。もう一度押すと外れる", () => {
  let r = offers.toggleDay([], "2026-12-29", ctx());
  r = offers.toggleDay(r.list, "2026-12-27", ctx());
  assert.deepEqual(r.list, [{ day: "2026-12-29", start: "15:00" }, { day: "2026-12-27", start: "15:00" }]);
  assert.equal(r.notice, "added");
  r = offers.toggleDay(r.list, "2026-12-29", ctx());
  assert.deepEqual(r.list, [{ day: "2026-12-27", start: "15:00" }]);
  assert.equal(r.notice, "removed");
});

test("今の予約と同じ日は、今の時間と重ならない時刻が入る。同じ日に何件でも足せる（重ならない時刻を先に選ぶ）", () => {
  let r = offers.toggleDay([], "2026-12-26", ctx());
  assert.deepEqual(r.list, [{ day: "2026-12-26", start: "16:00" }]);
  r = offers.addSlot([{ day: "2026-12-27", start: "15:00" }], "2026-12-27", ctx());
  assert.deepEqual(r.list.map((x) => x.start), ["15:00", "16:00"]);
  r = offers.addSlot(r.list, "2026-12-27", ctx());
  assert.deepEqual(r.list.map((x) => x.start), ["15:00", "16:00", "14:00"]);
});

test("最初の時刻は、ほかの確定レッスンと過ぎた時刻を避ける。空きが無い日・6 件目は足さない", () => {
  assert.equal(offers.defaultStart("2026-12-27", [], ctx({ busy: [busy("2026-12-27", "15:00", "16:00")] })), "16:00");
  assert.equal(offers.defaultStart("2026-12-24", [], ctx({ now: new Date(at("2026-12-24", "18:20")).getTime() })), "18:30");
  assert.equal(offers.addSlot([], "2026-12-27", ctx({ busy: [busy("2026-12-27", "10:00", "22:00")] })).notice, "full");
  const five = [1, 2, 3, 4, 5].map((n) => ({ day: `2027-01-0${n}`, start: "15:00" }));
  assert.equal(LESSON_RULES.maxCandidates, 5);
  const r = offers.addSlot(five, "2027-01-06", ctx());
  assert.equal(r.notice, "max");
  assert.equal(r.list, five);
  // 5 件のときも、選んだ日を押せば外せる
  assert.equal(offers.toggleDay(five, "2027-01-03", ctx()).list.length, 4);
});

test("順番の入れ替え（元の並びは変えない・端では動かない）", () => {
  const list = [{ day: "a", start: "1" }, { day: "b", start: "2" }, { day: "c", start: "3" }];
  assert.deepEqual(offers.moveSlot(list, 2, -1).map((x) => x.day), ["a", "c", "b"]);
  assert.deepEqual(list.map((x) => x.day), ["a", "b", "c"]);
  assert.equal(offers.moveSlot(list, 0, -1), list);
  assert.equal(offers.moveSlot(list, 2, 1), list);
});

test("送る前の確認: 過ぎた時刻・今と同じ・同じ候補・重なり", () => {
  const c = ctx({ busy: [busy("2026-12-28", "10:30", "11:30")] });
  const list = [{ day: "2026-12-23", start: "15:00" }, { day: "2026-12-26", start: "15:00" }, { day: "2026-12-27", start: "11:00" }, { day: "2026-12-27", start: "11:00" }, { day: "2026-12-28", start: "11:15" }];
  assert.deepEqual(list.map((_, i) => offers.slotProblem(list, i, c)), ["past", "same", "duplicate", "duplicate", "clash"]);
  // ぴったり続く時間は重ならない
  assert.equal(offers.slotProblem([{ day: "2026-12-28", start: "11:30" }], 0, c), null);
});

test("画面で選べる候補は、サーバーの検査にも通る", () => {
  const today = "2026-12-24";
  for (const minutes of [30, 45, 60, 90]) {
    const starts = offers.offerStarts("2026-12-27", ctx({ minutes }));
    assert.equal(srv.checkOfferOptions([{ day: "2026-12-27", start: starts[0] }, { day: "2026-12-27", start: starts.at(-1) }], minutes, today), null);
  }
  assert.equal(srv.checkOfferOptions([], 60, today), "offer_invalid");
  assert.equal(srv.checkOfferOptions(null, 60, today), "offer_invalid");
  assert.equal(srv.checkOfferOptions([1, 2, 3, 4, 5, 6].map((n) => ({ day: `2027-01-0${n}`, start: "15:00" })), 60, today), "offer_invalid");
  assert.equal(srv.checkOfferOptions([{ day: "2026-12-27", start: "15:00" }, { day: "2026-12-27", start: "15:00" }], 60, today), "offer_invalid");
  assert.equal(srv.checkOfferOptions([{ day: "2026-12-27", start: "3pm" }], 60, today), "offer_invalid");
  assert.equal(srv.checkOfferOptions([{ day: "2026-12-23", start: "15:00" }], 60, today), "offer_past");
  assert.equal(srv.checkOfferOptions([{ day: "2027-02-23", start: "15:00" }], 60, today), "offer_past");
  assert.equal(srv.checkOfferOptions([{ day: "2026-12-27", start: "21:15" }], 60, today), "out_of_hours");
  assert.equal(srv.checkOfferOptions([{ day: "2026-12-27", start: "09:45" }], 60, today), "out_of_hours");
});

const mailBase = { kind: "offer", name: "山田花子", oldLabel: "2026年12月26日（土） 15:00〜16:00", signature: "STRAURA" };
const url = "https://example.com/ja/lessons/manage/?t=0b7c2a7e-5d1f-4a52-9c1e-2f6f0d3b8a11";
test("提案のメール: 候補が第1候補から並び、今のご予約・返事のページ・元の予約が残ることを書く", () => {
  const optionsLabel = srv.offerOptionsLabel([{ day: "2026-12-29", start: "11:00" }, { day: "2026-12-26", start: "18:00" }], 60, "ja");
  assert.equal(optionsLabel, "第1候補：2026年12月29日（火） 11:00〜12:00\n第2候補：2026年12月26日（土） 18:00〜19:00");
  const m = srv.buildLessonMail({ ...mailBase, locale: "ja", optionsLabel, manageUrl: url, footer: "東京都テスト区1-2-3" });
  assert.equal(m.subject, "【STRAURA】レッスン日程変更のお願い");
  assert.ok(m.body.startsWith("山田花子さま\n\nレッスンの日時を変更させていただきたく"));
  assert.ok(m.body.includes(`【今のご予約】2026年12月26日（土） 15:00〜16:00\n\n【候補の日時】\n${optionsLabel}\n\nお返事はこちらから：\n${url}\n\n`), m.body);
  assert.match(m.body, /新しい日時が決まるまで、今のご予約はそのまま残ります。/);
  // 住所は付けない（日時が決まったときのお知らせに付く）
  assert.ok(!m.body.includes("東京都テスト区") && m.body.endsWith("STRAURA"));
  assert.ok(srv.buildLessonMail({ ...mailBase, locale: "ja", optionsLabel, manageUrl: url, message: "ホールの都合です" }).body.includes("19:00\n\nホールの都合です\n\nお返事はこちらから"));
  const en = srv.buildLessonMail({ ...mailBase, locale: "en", optionsLabel: srv.offerOptionsLabel([{ day: "2026-12-29", start: "11:00" }], 60, "en"), manageUrl: url, message: "Sorry!" });
  assert.match(en.body, /Choice 1: Tuesday, December 29, 2026 11:00–12:00\n\nSorry!\n\nPlease reply here:\nhttps:/);
});

test("確認の文面の仮の文は、送るときに本物の URL に置き換わる。管理画面の文言と同じ文", () => {
  for (const l of ["ja", "en"]) {
    assert.equal(lessonAdminCopy(l).offer.placeholder, srv.LESSON_OFFER_PLACEHOLDER[l]);
    const pv = srv.buildLessonMail({ ...mailBase, locale: l, optionsLabel: "x", manageUrl: srv.LESSON_OFFER_PLACEHOLDER[l] });
    assert.ok(pv.body.includes(srv.LESSON_OFFER_PLACEHOLDER[l]));
    assert.ok(srv.withManageLink(pv.body, url).includes(url) && !srv.withManageLink(pv.body, url).includes(srv.LESSON_OFFER_PLACEHOLDER[l]));
  }
});

test("確認用の見本: 候補は第1候補から。埋まった候補もある。画面が先に公開されても（サーバーが古くても）落ちない", () => {
  const d = manage.manageDemoLesson("demo-offer");
  assert.deepEqual(d.offer.options.map((o) => o.rank), [1, 2, 3, 4]);
  assert.ok(d.offer.options.some((o) => o.state === "taken") && d.cancelFree);
  assert.equal(manage.manageDemoLesson("demo-withdrawn").offerWithdrawn, true);
  assert.equal(manage.manageDemoLesson("demo").offer, null);
  const comp = readFileSync(new URL("../src/components/lessons/LessonManage.tsx", import.meta.url), "utf8");
  assert.match(comp, /lesson\.offer \?\? null/);
});

test("カレンダーの順番の印は、同じ日に 3 件以上でも短い", () => {
  assert.deepEqual([[1], [1, 2], [1, 2, 3], [2, 3, 4, 5], [1, 3, 5], [1, 2, 4, 5]].map(offers.rankMark), ["1", "1・2", "1〜3", "2〜5", "1,3,5", "1,2,4,5"]);
});
