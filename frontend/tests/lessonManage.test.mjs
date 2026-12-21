import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as srv from "../../supabase/functions/_shared/lesson.ts";
import * as manage from "../src/lib/lessons/manage.ts";
import { isNoTrackingPath } from "../src/lib/noTracking.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const base = { locale: "ja", name: "山田花子", dateLabel: "2026年12月10日（木）", timeLabel: "13:00〜14:00", lessonLabel: "ヴァイオリンレッスン（60分）", signature: "STRAURA" };
const url = "https://example.com/ja/lessons/manage/?t=0b7c2a7e-5d1f-4a52-9c1e-2f6f0d3b8a11";

test("確定・日時の変更のお知らせに、変更・キャンセルのリンク（2026-12-21）", () => {
  const c = srv.buildLessonMail({ ...base, kind: "confirm", manageUrl: url });
  assert.match(c.body, /日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。\n\n日程の変更・キャンセルはこちらから：\nhttps:\/\/example\.com\/ja\/lessons\/manage\/\?t=0b7c2a7e-5d1f-4a52-9c1e-2f6f0d3b8a11\n\nお会いできることを楽しみにしております！/);
  const m = srv.buildLessonMail({ ...base, kind: "move", oldLabel: "2026年12月9日（水） 13:00〜14:00", manageUrl: url });
  assert.match(m.body, /【レッスン内容】ヴァイオリンレッスン（60分）\n\n日程の変更・キャンセルはこちらから：\nhttps:\/\/example\.com\/ja\/lessons\/manage\/\?t=[0-9a-f-]{36}\n\n当日はどうぞよろしくお願いいたします。/);
  // 英語のメールにも同じリンク
  for (const kind of ["confirm", "move"]) assert.ok(srv.buildLessonMail({ ...base, locale: "en", kind, oldLabel: "x", manageUrl: url }).body.includes(`To change or cancel your lesson:\n${url}`), kind);
  // 取り消し・再調整・その他の連絡には入れない
  for (const kind of ["cancel", "reschedule", "message"]) assert.ok(!srv.buildLessonMail({ ...base, kind, formUrl: "f", message: "m", manageUrl: url }).body.includes(url), kind);
});

test("リンクが無いときは、見出しの行ごと外す（古い呼び出し・保存した文例でも崩れない）", () => {
  const c = srv.buildLessonMail({ ...base, kind: "confirm" });
  assert.doesNotMatch(c.body, /日程の変更・キャンセル/);
  assert.match(c.body, /1回分として扱わせていただきます。\n\nお会いできることを/);
  // コロンで終わらない見出しは今までどおり残す（再調整の【レッスン予約フォーム】は値と一緒に使う前提）
  assert.equal(srv.fillLessonTemplate("A\n見出し：\n{x}\nB", { x: "" }), "A\nB");
  assert.equal(srv.fillLessonTemplate("A\n【見出し】\n{x}\nB", { x: "" }), "A\n【見出し】\nB");
});

test("確定の前の確認の仮の文は、送るときに本物の URL に置き換わる（管理人が直した文面でも）", () => {
  const pv = srv.buildLessonMail({ ...base, kind: "confirm", manageUrl: srv.LESSON_MANAGE_PLACEHOLDER.ja });
  assert.ok(pv.body.includes("日程の変更・キャンセルはこちらから：\n（確定すると、ここに変更・キャンセルのリンクが入ります）"));
  const edited = `${pv.body}\n追記: 楽譜をお持ちください`;
  const sent = srv.withManageLink(edited, url);
  assert.ok(sent.includes(`日程の変更・キャンセルはこちらから：\n${url}`) && sent.endsWith("追記: 楽譜をお持ちください"));
  assert.ok(!sent.includes("確定すると"));
  const en = srv.buildLessonMail({ ...base, locale: "en", kind: "confirm", manageUrl: srv.LESSON_MANAGE_PLACEHOLDER.en });
  assert.ok(srv.withManageLink(en.body, url).includes(url));
  assert.equal(srv.lessonManageUrl("https://straura.jp/", "en", "abc"), "https://straura.jp/en/lessons/manage/?t=abc");
});

test("合言葉の形はサーバーと画面で同じ。クエリから読む（無い・形が違う）", () => {
  const ok = "0B7C2A7E-5D1F-4A52-9C1E-2F6F0D3B8A11";
  for (const t of [ok, ok.toLowerCase(), "x", "", `${ok}0`, "0b7c2a7e5d1f4a529c1e2f6f0d3b8a11"]) assert.equal(manage.manageTokenPattern.test(t), srv.MANAGE_TOKEN.test(t), t);
  assert.equal(manage.readManageToken(`?t=${ok}`), ok.toLowerCase());
  assert.equal(manage.readManageToken("?t=bad"), "bad");
  assert.equal(manage.readManageToken(""), null);
  assert.equal(manage.readManageToken("?x=1"), null);
  assert.equal(manage.readManageDemoKey("?t=demo-today"), "demo-today");
  assert.equal(manage.readManageDemoKey(`?t=${ok}`), null);
  const today = manage.manageDemoLesson("demo-today");
  assert.equal(today.lessonDay, true);
  assert.equal(manage.manageDemoLesson("demo-cancelled").state, "cancelled");
});

test("管理ページは解析を読み込まず、検索に載せず、リファラーを送らない。合言葉はアドレスバーから消す。日本語・英語だけ", () => {
  assert.equal(isNoTrackingPath("/ja/lessons/manage/"), true);
  assert.equal(isNoTrackingPath("/en/lessons/manage"), true);
  assert.equal(isNoTrackingPath("/ja/lessons/book/"), false);
  const page = read("../src/app/[locale]/lessons/manage/page.tsx");
  assert.match(page, /index: false, follow: false/);
  assert.match(page, /referrer: "no-referrer"/);
  assert.match(page, /lessonLocales\.map/);
  assert.match(read("../src/lib/localeAvailability.ts"), /add\("\/lessons\/manage\/", lessonLocales\)/);
  const comp = read("../src/components/lessons/LessonManage.tsx");
  assert.match(comp, /history\.replaceState/);
  assert.ok(!/trackEvent|console\.(log|error|info)/.test(comp));
});
