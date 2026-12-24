// 「役に立った」を押す側の動き（決定 0033）。返事が途切れても 2 回数えない・上限と通信の失敗を分ける・保存できないブラウザでも取り消せる
import test from "node:test";
import assert from "node:assert/strict";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.example";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "public-key-for-test";
const { pressedHere, setHelpful } = await import("../src/lib/scoreFeedback.ts");

const work = "haydn-op64-5";
const sent = [];
let reply;
globalThis.fetch = async (_url, init) => {
  sent.push(JSON.parse(init.body));
  return reply();
};
const answer = (status, body) => () => new Response(JSON.stringify(body), { status });
const storage = (writable) => {
  const m = new Map();
  globalThis.window = { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (!writable) throw new Error("full"); m.set(k, v); } } };
};

test("返事が途切れて押し直しても、同じ乱数を送る", async () => {
  storage(true);
  reply = () => { throw new Error("network"); };
  assert.deepEqual(await setHelpful(work, true), { ok: false, reason: "failed" });
  assert.equal(pressedHere(work), false);
  reply = answer(200, { helpful: 1 });
  assert.deepEqual(await setHelpful(work, true), { ok: true, helpful: 1 });
  assert.equal(pressedHere(work), true);
  assert.equal(sent.at(-1).token, sent.at(-2).token);
  assert.match(sent.at(-1).token, /^[0-9a-f-]{36}$/);
});

test("上限で断られたときは、通信の失敗と分ける", async () => {
  reply = answer(429, { error: "rate_limited", helpful: 5 });
  assert.deepEqual(await setHelpful("bach-bwv1001", true), { ok: false, reason: "limited" });
  assert.equal(pressedHere("bach-bwv1001"), false);
});

test("保存できないブラウザでも、開いている間は覚えて取り消せる", async () => {
  storage(false);
  reply = answer(200, { helpful: 1 });
  await setHelpful(work, true);
  assert.equal(pressedHere(work), true);
  reply = answer(200, { helpful: 0 });
  assert.deepEqual(await setHelpful(work, false), { ok: true, helpful: 0 });
  assert.equal(sent.at(-1).token, sent.at(-2).token);
  assert.equal(pressedHere(work), false);
  // 途中で保存できるようになったら、古い控えではなく保存した方を見る
  reply = answer(200, { helpful: 1 });
  await setHelpful(work, true);
  storage(true);
  reply = answer(200, { helpful: 0 });
  await setHelpful(work, false);
  assert.equal(pressedHere(work), false);
});
