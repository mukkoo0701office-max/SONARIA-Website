// 楽譜の「役に立った」とコメントの検査（supabase/functions/_shared/scoreFeedback.ts。決定 0033）
import test from "node:test";
import assert from "node:assert/strict";
import { blockedContent, cleanText, helpfulHash, SF_BODY_MAX, SF_MAX_BODY_BYTES, SF_TOKEN, validateComment } from "../functions/_shared/scoreFeedback.ts";

const base = { action: "comment", work: "haydn-op64-5", locale: "ja", body: "第2ヴァイオリンの譜めくりが楽でした。" };
const err = (o: Record<string, unknown>) => {
  const v = validateComment({ ...base, ...o });
  return v.ok ? null : v.error;
};

test("ふつうのコメントは通し、名前が空なら null にする", () => {
  assert.deepEqual(validateComment({ ...base, name: "  ", website: "" }), { ok: true, value: { work: "haydn-op64-5", name: null, body: base.body, locale: "ja" } });
  assert.equal(err({ name: "ヴィオラ弾き" }), null);
});

test("楽譜の話でよく出る書き方を、URL や電話番号と間違えない", () => {
  for (const s of [
    "Op.18-6 と Op.59 No.1 を見比べました", "pizz.とarco.の切り替えが読みやすい", "10 11 12 13 14 15 小節目が薄いです", "1770-1827 の版", "M.M.=120-126",
    "it's good.Me too", "bella.Io suono", "BWV1001-1006 と K.421", "ed. Peters, 1890-1895", "102-103, 110-111 小節", "p.12-13-14-15",
  ]) assert.equal(blockedContent(s), null, s);
});

test("URL・メールアドレス・電話番号の入った文は断る（全角・https なしも）", () => {
  for (const s of ["https://example.com/a", "www.example.com", "example.com を見て", "ｅｘａｍｐｌｅ．ｃｏｍ", "詳しくは shop-abc.jp へ"]) assert.equal(blockedContent(s), "url", s);
  for (const s of ["a@example.com", "連絡は a＠example.com まで", "090-1234-5678", "０９０−１２３４−５６７８", "+81-90-1234-5678", "09012345678"]) assert.equal(blockedContent(s), "contact", s);
  assert.equal(err({ body: "見て https://example.com" }), "url");
  assert.equal(err({ name: "a@example.com" }), "contact");
  // どちらの欄を直せばよいかを返す
  assert.deepEqual(validateComment({ ...base, name: "a@example.com" }), { ok: false, error: "contact", field: "name" });
  // 楽譜の番号と、小節番号の並びは断らない
  for (const s of ["ISMN 979-0-006-20123-4", "978-4-11-123456-7", "9790006201234", "100-104-108-112 小節"]) assert.equal(blockedContent(s), null, s);
});

test("空・長すぎ・知らない項目・知らない言語・運営者のふりをした名前を断る", () => {
  assert.equal(err({ body: " \n\u200b " }), "empty");
  assert.equal(err({ body: "あ".repeat(SF_BODY_MAX) }), null);
  assert.equal(err({ body: "あ".repeat(SF_BODY_MAX + 1) }), "too_long");
  assert.equal(err({ name: "あ".repeat(31) }), "too_long");
  assert.equal(err({ extra: 1 }), "invalid");
  assert.equal(err({ locale: "xx" }), "invalid");
  assert.equal(err({ work: "../etc" }), "invalid");
  assert.equal(err({ body: 1 }), "invalid");
  for (const n of ["STRAURA", "S T R A U R A 運営", "管理人", "ＳＴＲＡＵＲＡ"]) assert.equal(err({ name: n }), "name", n);
});

test("いちばん長いコメントが、受け口の大きさの上限に入る（名前と絵文字を含む）", () => {
  const body = JSON.stringify({ ...base, body: "😀".repeat(SF_BODY_MAX), name: "あ".repeat(30), work: "a".repeat(80), website: "" });
  assert.ok(new TextEncoder().encode(body).length <= SF_MAX_BODY_BYTES);
});

test("見えない文字を除き、改行をそろえる", () => {
  assert.equal(cleanText("a\u202eb\u200bc\r\n\r\n\r\n\r\nd\u0000 ", true), "abc\n\nd");
  assert.equal(cleanText("a\n b\t c", false), "a b c");
});

test("「役に立った」の印は作品ごとに別の値になる", async () => {
  const token = crypto.randomUUID();
  assert.match(token, SF_TOKEN);
  const a = await helpfulHash("haydn-op64-5", token);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, await helpfulHash("haydn-op64-6", token));
  assert.equal(a, await helpfulHash("haydn-op64-5", token));
});
