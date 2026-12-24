// 楽譜の「役に立った」とコメントの受け口の結合テスト（CI 専用。ローカルの Supabase に対して動かす。本番には接続しない）
// 必要な環境変数: API_URL, DB_URL, ANON_KEY, ORIGIN。作品 ID・文は架空のもの。決定 0032
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const { API_URL, DB_URL, ANON_KEY, ORIGIN } = process.env;
for (const [k, v] of Object.entries({ API_URL, DB_URL, ANON_KEY, ORIGIN })) if (!v) throw new Error(`${k} is not set`);
const psql = (q) => execFileSync("psql", [DB_URL, "-tAc", q], { encoding: "utf8" }).trim().split("\n")[0].trim();
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`OK   ${name}`);
  } catch (e) {
    failed++;
    console.log(`NG   ${name}\n     ${e instanceof Error ? e.message : e}`);
  }
}
const send = async (body, { origin = ORIGIN, ip = "198.51.100.70" } = {}) => {
  const r = await fetch(`${API_URL}/functions/v1/score-feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY, "X-Forwarded-For": ip, ...(origin ? { Origin: origin } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: r.status, json: await r.json() };
};
const rpc = async (fn, args) => (await fetch(`${API_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) })).json();
const work = "ci-score-feedback";
const token = crypto.randomUUID();
const comment = (o = {}) => ({ action: "comment", work, body: "譜めくりが楽でした", locale: "ja", website: "", ...o });

await check("押す → もう一度押しても 1 → 取り消すと 0", async () => {
  assert.deepEqual(await send({ action: "helpful", work, token, on: true }), { status: 200, json: { helpful: 1 } });
  assert.deepEqual(await send({ action: "helpful", work, token, on: true }), { status: 200, json: { helpful: 1 } });
  assert.equal((await rpc("score_feedback", { p_work: work })).helpful, 1);
  assert.deepEqual(await send({ action: "helpful", work, token, on: false }), { status: 200, json: { helpful: 0 } });
});

await check("元の乱数は保存しない", async () => {
  await send({ action: "helpful", work, token, on: true });
  assert.equal(psql(`select count(*) from public.score_helpful h where h::text like '%${token}%'`), "0");
  assert.equal(psql(`select count(*) from public.score_helpful where work_id = '${work}'`), "1");
});

await check("別のサイトからの送信・形の違う送信を断る", async () => {
  assert.equal((await send({ action: "helpful", work, token, on: true }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await send({ action: "helpful", work, token, on: true }, { origin: null })).status, 403);
  assert.equal((await send({ action: "helpful", work, token: "x", on: true })).status, 400);
  assert.equal((await send("[1]")).status, 400);
  assert.equal((await send(comment({ body: "あ".repeat(9000) }))).status, 413);
});

await check("コメントは確認待ちで届き、まだページに出ない。IP は保存しない", async () => {
  assert.deepEqual(await send(comment({ name: "テスト" })), { status: 200, json: { status: "pending" } });
  assert.deepEqual(await rpc("score_comments_list", { p_work: work }), []);
  assert.equal(psql(`select status || '/' || display_name from public.score_comments where work_id = '${work}'`), "pending/テスト");
  assert.equal(psql(`select count(*) from public.score_comments c where c::text like '%198.51.100%'`), "0");
});

await check("URL・連絡先は理由つきで断り、自動の書き込みは受け取ったふりをして捨てる", async () => {
  assert.deepEqual(await send(comment({ body: "https://example.com" })), { status: 400, json: { error: "url" } });
  assert.deepEqual(await send(comment({ body: "a@example.com" })), { status: 400, json: { error: "contact" } });
  assert.deepEqual(await send(comment({ body: "買いませんか", website: "x" })), { status: 200, json: { status: "pending" } });
  assert.equal(psql(`select count(*) from public.score_comments where work_id = '${work}'`), "1");
});

await check("同じ送信元からの連続投稿は 1 時間に 5 件まで", async () => {
  const s = [];
  for (let i = 0; i < 6; i++) s.push((await send(comment({ body: `連続 ${i}` }), { ip: "198.51.100.71" })).status);
  assert.deepEqual(s, [200, 200, 200, 200, 200, 429]);
});

await check("載せたコメントだけがページに出る", async () => {
  psql(`update public.score_comments set status = 'published' where work_id = '${work}' and body = '譜めくりが楽でした'`);
  const list = await rpc("score_comments_list", { p_work: work });
  assert.deepEqual(list.map((c) => [c.name, c.body]), [["テスト", "譜めくりが楽でした"]]);
});

await check("一般の人は表を直接読めない・書けない", async () => {
  for (const t of ["score_helpful", "score_comments"]) {
    const r = await fetch(`${API_URL}/rest/v1/${t}?select=*`, { headers: { apikey: ANON_KEY } });
    assert.notEqual(r.status, 200, t);
  }
  assert.ok((await rpc("admin_score_feedback", {})).code, "admin_score_feedback");
});

if (failed) {
  console.error(`${failed} 件失敗`);
  process.exit(1);
}
