import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../src/lib/lessons/rules.ts";
import * as srv from "../../supabase/functions/_shared/lesson.ts";

test("画面とサーバーで同じ規則（定数・正規化・照合・検査・開始時刻）", () => {
  assert.deepEqual(web.LESSON_RULES, srv.LESSON_RULES);
  assert.deepEqual(web.INSTRUMENTS, srv.INSTRUMENTS);
  for (const n of ["山田 花子", "山田　花子", "ＹＡＭＡＤＡ Hanako", "山田・花子"]) assert.equal(web.nameKey(n), srv.nameKey(n));
  for (const p of ["090-1234-5678", "０９０１２３４５６７８", "+81 90 1234 5678", "03-1234-5678", "12"]) assert.equal(web.phoneDigits(p), srv.phoneDigits(p));
  const today = "2026-12-01";
  for (const c of [[{ day: "2026-12-02", from: "10:00", to: "20:00" }], [], [{ day: "2026-11-30", from: "10:00", to: "20:00" }]]) assert.equal(web.checkCandidates(c, today), srv.checkCandidates(c, today));
  assert.deepEqual(web.startOptions("12:00", "18:00", 60), srv.startOptions("12:00", "18:00", 60));
});

test("照合用の正規化: 空白・全角・国番号", () => {
  assert.equal(srv.nameKey("山田　花子"), "山田花子");
  assert.equal(srv.nameKey("Yamada  HANAKO"), "yamadahanako");
  assert.equal(srv.phoneDigits("090-1234-5678"), "09012345678");
  assert.equal(srv.phoneDigits("+81 90-1234-5678"), "09012345678");
  assert.equal(srv.phoneDigits("１２３"), null);
});

test("電話番号の中 4 桁（2026-12-01 運営者の決定。下 4 桁では照合しない）", () => {
  assert.equal(srv.phoneMatches("09012345678", "5678"), false);
  assert.equal(srv.phoneMatches("09012345678", "1234"), true);
  assert.equal(srv.phoneMatches("09012345678", "0901"), false);
  assert.equal(srv.phoneMatches("0312345678", "1234"), true);
});

test("希望日の検査: 1〜5 件・重複なし・期間内・30 分刻み・開始 < 終了", () => {
  const t = "2026-12-01";
  const ok = (day, from = "10:00", to = "20:00") => ({ day, from, to });
  assert.equal(srv.checkCandidates([ok("2026-12-01")], t), null);
  assert.equal(srv.checkCandidates([ok("2027-01-30")], t), null); // 60 日後
  assert.equal(srv.checkCandidates([ok("2027-01-31")], t), "out_of_range");
  assert.equal(srv.checkCandidates([1, 2, 3, 4, 5, 6].map((i) => ok(`2026-12-0${i + 1}`)), t), "too_many");
  assert.equal(srv.checkCandidates([ok("2026-12-02"), ok("2026-12-02")], t), "duplicate_day");
  assert.equal(srv.checkCandidates([ok("2026-12-02", "10:15", "20:00")], t), "invalid_time");
  assert.equal(srv.checkCandidates([ok("2026-12-02", "20:00", "10:00")], t), "invalid_time");
  assert.equal(srv.checkCandidates([ok("2026-12-02", "06:30", "10:00")], t), "invalid_time");
  // レッスン提供時間は 10:00〜22:00（2026-12-01）
  assert.equal(srv.checkCandidates([ok("2026-12-02", "09:30", "12:00")], t), "invalid_time");
  assert.equal(srv.checkCandidates([ok("2026-12-02", "10:00", "22:00")], t), null);
  assert.equal(srv.checkCandidates([ok("2026-12-02", "10:00", "22:30")], t), "invalid_time");
  assert.equal(srv.LESSON_RULES.defaultFrom + "-" + srv.LESSON_RULES.defaultTo, "10:00-22:00");
});

test("開始時刻の候補: レッスン時間が希望時間帯に収まる時刻だけ", () => {
  const s = srv.startOptions("12:00", "18:00", 60);
  assert.equal(s[0], "12:00");
  assert.equal(s.at(-1), "17:00");
  assert.equal(srv.startOptions("12:00", "12:30", 60).length, 0);
  assert.equal(srv.startOptions("10:00", "20:00", 45).at(-1), "19:15");
});

test("メールの文面（指示書 9 のひな形）と署名", () => {
  const l = srv.confirmLabels("2026-12-10T04:00:00.000Z", "2026-12-10T05:00:00.000Z", 60, "violin", "ja");
  assert.equal(l.timeLabel, "13:00〜14:00");
  assert.equal(l.lessonLabel, "ヴァイオリンレッスン（60分）");
  assert.match(l.dateLabel, /2026年12月10日（木）/);
  const m = srv.buildLessonMail({ kind: "confirm", locale: "ja", name: "山田花子", ...l, signature: "STRAURA代表" });
  assert.equal(m.subject, "【STRAURA】レッスン日時確定のお知らせ");
  assert.match(m.body, /^山田花子さま\n\nご希望の日程から、レッスンの日時が決まりましたのでお知らせします。/);
  assert.match(m.body, /【レッスン日時】2026年12月10日（木） 13:00〜14:00\n【レッスン内容】ヴァイオリンレッスン（60分）\n\nご都合が悪くなった場合は/);
  assert.match(m.body, /日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。/);
  assert.match(m.body, /当日はどうぞよろしくお願いいたします。\n\nSTRAURA代表$/);
  const r = srv.buildLessonMail({ kind: "reschedule", locale: "ja", name: "山田花子", formUrl: "https://example.com/ja/lessons/book/", signature: "" });
  assert.equal(r.subject, "【STRAURA】レッスン日程の再調整について");
  assert.match(r.body, /【レッスン予約フォーム】\nhttps:\/\/example\.com\/ja\/lessons\/book\//);
  assert.match(r.body, /STRAURA$/);
  assert.equal(srv.buildLessonMail({ kind: "confirm", locale: "en", name: "A", ...srv.confirmLabels("2026-12-10T04:00:00.000Z", "2026-12-10T05:00:00.000Z", 60, "cello", "en"), signature: "S" }).subject, "[STRAURA] Your lesson is confirmed");
});

test("管理人への通知: その申請の管理画面へのリンクとやること。個人情報は載せない", () => {
  const at = new Date("2026-11-29T07:00:00Z");
  const reg = srv.buildLessonNotifyMail({ kind: "register", at, url: "https://example.com/admin/students/detail/?id=abc" });
  assert.match(reg.text, /https:\/\/example\.com\/admin\/students\/detail\/\?id=abc/);
  assert.match(reg.text, /承認して生徒番号を発行/);
  assert.match(reg.text, /16:00（日本時間）/);
  const req = srv.buildLessonNotifyMail({ kind: "request", at, url: "https://example.com/admin/lessons/detail/?id=r1", requestNo: "LR-261129-ABCDE", matched: true, days: 3 });
  assert.equal(req.subject, "[STRAURA] レッスンの予約申請が届きました（LR-261129-ABCDE）");
  assert.match(req.text, /\/admin\/lessons\/detail\/\?id=r1/);
  assert.match(req.text, /確定する/);
  const un = srv.buildLessonNotifyMail({ kind: "request", at, url: "u", requestNo: "LR-1", matched: false, days: 1 });
  assert.match(un.subject, /未照合/);
  assert.match(un.text, /この生徒につなぐ/);
});

test("日時の変更のお知らせ: 変更前と変更後の日時を書く（ja・en）", () => {
  const l = srv.confirmLabels("2026-12-12T06:00:00.000Z", "2026-12-12T07:00:00.000Z", 60, "violin", "ja");
  const m = srv.buildLessonMail({ kind: "move", locale: "ja", name: "山田花子", ...l, oldLabel: "2026年12月10日（木） 13:00〜14:00", signature: "STRAURA" });
  assert.equal(m.subject, "【STRAURA】レッスン日時変更のお知らせ");
  assert.match(m.body, /【変更前】2026年12月10日（木） 13:00〜14:00\n【変更後】2026年12月12日（土） 15:00〜16:00\n【レッスン内容】ヴァイオリンレッスン（60分）/);
  const e = srv.buildLessonMail({ kind: "move", locale: "en", name: "A", ...srv.confirmLabels("2026-12-12T06:00:00.000Z", "2026-12-12T07:00:00.000Z", 60, "violin", "en"), oldLabel: "x", signature: "S" });
  assert.equal(e.subject, "[STRAURA] Your lesson time has changed");
});

test("取り消しのお知らせ: キャンセル料ありのときだけ「1 回分」と書く", () => {
  const l = srv.confirmLabels("2026-12-12T06:00:00.000Z", "2026-12-12T07:00:00.000Z", 60, "violin", "ja");
  assert.match(srv.buildLessonMail({ kind: "cancel", locale: "ja", name: "山田花子", ...l, charged: true, signature: "S" }).body, /日付けが当日となってからのキャンセルのため、今回は1回分として扱わせていただきます。/);
  assert.doesNotMatch(srv.buildLessonMail({ kind: "cancel", locale: "ja", name: "山田花子", ...l, charged: false, signature: "S" }).body, /1回分/);
});

test("確定のメール: レッスン場所を【レッスン内容】のあとに入れる。空なら書かない（2026-12-19）", () => {
  const base = { kind: "confirm", locale: "ja", name: "山田花子", dateLabel: "2026年12月10日（木）", timeLabel: "13:00〜14:00", lessonLabel: "ヴァイオリンレッスン（60分）", signature: "STRAURA" };
  const withPlace = srv.buildLessonMail({ ...base, placeLabel: "デモ教室\n東京都デモ区1-2-3" });
  assert.match(withPlace.body, /【レッスン内容】ヴァイオリンレッスン（60分）\n【レッスン場所】デモ教室\n東京都デモ区1-2-3\n\nご都合が悪くなった場合は/);
  assert.doesNotMatch(srv.buildLessonMail({ ...base, placeLabel: "  " }).body, /レッスン場所/);
  assert.match(srv.buildLessonMail({ ...base, locale: "en", placeLabel: "Hall A" }).body, /\[Place\] Hall A/);
});

test("メールの署名の下に管理人の住所（確定・変更・取り消しだけ。2026-12-19）", () => {
  const base = { locale: "ja", name: "山田花子", dateLabel: "2026年12月10日（木）", timeLabel: "13:00〜14:00", lessonLabel: "ヴァイオリンレッスン（60分）", oldLabel: "x", signature: "STRAURA", footer: "デモ教室\n東京都デモ区1-2-3" };
  for (const kind of ["confirm", "move", "cancel"]) assert.match(srv.buildLessonMail({ ...base, kind }).body, /\n\nSTRAURA\nデモ教室\n東京都デモ区1-2-3$/);
  for (const kind of ["reschedule", "message"]) assert.doesNotMatch(srv.buildLessonMail({ ...base, kind, message: "m", formUrl: "u" }).body, /デモ教室/);
  assert.match(srv.buildLessonMail({ ...base, kind: "confirm", footer: "" }).body, /STRAURA$/);
});

test("確定のメールの【料金】: 初回は「1,000円（初回）」、それ以外は 1 回の額、額が無ければ書かない（2026-12-20）", () => {
  assert.equal(srv.lessonPriceLabel("ja", true, 1000), "1,000円（初回）");
  assert.equal(srv.lessonPriceLabel("ja", false, 6000), "6,000円");
  assert.equal(srv.lessonPriceLabel("ja", false, 0), "");
  assert.equal(srv.lessonPriceLabel("ja", false, null), "");
  assert.equal(srv.lessonPriceLabel("en", true, 1000), "¥1,000 (first lesson)");
  const base = { kind: "confirm", locale: "ja", name: "山田花子", dateLabel: "2026年12月10日（木）", timeLabel: "13:00〜14:00", lessonLabel: "ヴァイオリンレッスン（60分）", signature: "S" };
  assert.match(srv.buildLessonMail({ ...base, placeLabel: "向山の自宅レッスン室\n〒000-0000 デモ", priceLabel: "1,000円（初回）" }).body, /【レッスン場所】向山の自宅レッスン室\n〒000-0000 デモ\n【料金】1,000円（初回）\n\n/);
  assert.doesNotMatch(srv.buildLessonMail(base).body, /【料金】/);
});

test("メールの文例（2026-12-21）: 保存した文例に差し込む。値の無い行は外す。画面の標準の文例はサーバーと同じ", async () => {
  const base = { kind: "confirm", locale: "ja", name: "山田花子", dateLabel: "2026年12月10日（木）", timeLabel: "13:00〜14:00", lessonLabel: "ヴァイオリンレッスン（60分）", signature: "S" };
  const custom = { confirm: { subject: "【STRAURA】{お名前}さま 確定", body: "{お名前}さま\n{日時}\n【料金】{料金}\n持ち物: 楽譜\n\n{署名}" } };
  const m = srv.buildLessonMail({ ...base, priceLabel: "1,000円（初回）", templates: custom });
  assert.equal(m.subject, "【STRAURA】山田花子さま 確定");
  assert.equal(m.body, "山田花子さま\n2026年12月10日（木） 13:00〜14:00\n【料金】1,000円（初回）\n持ち物: 楽譜\n\nS");
  // 料金が空なら【料金】の行ごと外す
  assert.doesNotMatch(srv.buildLessonMail({ ...base, templates: custom }).body, /料金/);
  // 保存していない種類は標準の文例
  assert.match(srv.buildLessonMail({ ...base, kind: "cancel", templates: custom }).body, /のレッスンを取り消しました。/);
  // 件名を空で保存しても標準の件名
  assert.equal(srv.buildLessonMail({ ...base, templates: { confirm: { subject: "", body: "x" } } }).subject, "【STRAURA】レッスン日時確定のお知らせ");
  // 本文が空になる文例なら標準の本文を使う（空のメールを送らない）
  assert.match(srv.buildLessonMail({ ...base, templates: { confirm: { subject: "x", body: "  " } } }).body, /ご希望の日程から/);
  // {constructor} などの名前でも壊れない
  assert.equal(srv.fillLessonTemplate("{constructor}{toString}と{お名前}", { お名前: "A" }), "{constructor}{toString}とA");
    // 知らない差し込みはそのまま残す
  assert.equal(srv.fillLessonTemplate("{知らない}と{お名前}", { お名前: "A" }), "{知らない}とA");
  const web = await import("../src/admin/lessons/mailTemplates.ts");
  assert.deepEqual(web.lessonMailDefaults, srv.LESSON_MAIL_DEFAULTS);
});
