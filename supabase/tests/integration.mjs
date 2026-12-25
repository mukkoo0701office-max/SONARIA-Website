// ローカル Supabase に対する結合テスト（CI 専用。本番には接続しない）
// 必要な環境変数: API_URL, DB_URL, ANON_KEY（supabase status -o env）, ORIGIN（関数に許可させた Origin）
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const { API_URL, DB_URL, ANON_KEY, ORIGIN, SERVICE_ROLE_KEY } = process.env;
for (const [k, v] of Object.entries({ API_URL, DB_URL, ANON_KEY, ORIGIN })) if (!v) throw new Error(`${k} is not set`);
const endpoint = `${API_URL}/functions/v1/submit`;

const psql = (q) => execFileSync("psql", [DB_URL, "-tAc", q], { encoding: "utf8" }).trim();
const post = (body, { key = crypto.randomUUID(), origin = ORIGIN, ip = "203.0.113.1" } = {}) =>
  fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY, "Idempotency-Key": key, Origin: origin, "X-Forwarded-For": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const lesson = {
  service: "lesson",
  locale: "ja",
  estimateTotal: 6000,
  lesson: { trialTaken: true, plan: "single", candidates: [{ date: "2026-12-01", slot: "evening" }] },
  customer: { name: "テスト 花子", email: "hanako@example.com", remarks: "結合テスト" },
};
const performance = {
  kind: "performance_quote",
  locale: "en",
  schedule: { mode: "undecided", dates: [], period: "spring" },
  budget: "100k_200k",
  ensemble: "quartet",
  contact: { name: "Alex", email: "alex@example.com" },
  consent: true,
};
const teacher = {
  kind: "teacher_application",
  locale: "ja",
  public: { displayName: "テスト講師", nameKana: "てすと", instruments: ["violin"], prefectureCode: "13", formats: ["online"], audiences: ["beginner"], education: { school: "桐朋学園大学", enrollment: "graduate" }, intro: "結合テストの自己紹介です。", externalLinks: [] },
  private: { legalName: "テスト 太郎", email: "taro@example.com", phone: "090-1234-5678" },
  agreements: { eligibility: true, publish: true, privacy: true },
};
const contact = {
  kind: "contact",
  locale: "ja",
  pageLocale: "de",
  topic: "business",
  message: "予約システムについて相談したいです（結合テスト）。",
  contact: { name: "テスト 一郎", email: "ichiro@example.com" },
  consent: true,
};

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`OK   ${name}`);
  } catch (e) {
    failed++;
    console.log(`NG   ${name} — ${e.message}`);
  }
}

await check("ブラウザのプリフライトに CORS ヘッダーを返す", async () => {
  // ゲートウェイがプリフライトに 200 で応答する場合がある（ブラウザは 200／204 のどちらも受け付ける）。
  // Origin の制限は POST で関数が判定する（下の「許可されていない Origin を拒否する」）
  const r = await fetch(endpoint, {
    method: "OPTIONS",
    headers: { Origin: ORIGIN, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,apikey,idempotency-key" },
  });
  assert.ok(r.status === 200 || r.status === 204, `status ${r.status}`);
  assert.ok([ORIGIN, "*"].includes(r.headers.get("access-control-allow-origin")), `allow-origin ${r.headers.get("access-control-allow-origin")}`);
});

await check("4 種類のフォームを保存し、受付番号を返す", async () => {
  for (const [body, kind] of [[lesson, "lesson"], [performance, "performance_quote"], [teacher, "teacher_application"], [contact, "contact"]]) {
    const r = await post(body, { ip: `198.51.100.${kind.length}` });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.match(j.receipt, /^SN-\d{6}-[0-9A-F]{5}$/);
    assert.equal(psql(`select kind from public.submissions where receipt_no = '${j.receipt}'`), kind);
  }
  assert.equal(psql(`select client_estimate from public.submissions where kind = 'lesson'`), "6000");
});

await check("お問い合わせは金額・地域・支払いを持たず、支払いの続きも返さない", async () => {
  const r = await post(contact, { ip: "198.51.100.77" });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.payment?.mode, "none");
  const row = psql(`select coalesce(client_estimate::text,'-') || '|' || coalesce(region,'-') || '|' || coalesce(currency,'-') || '|' || coalesce(payment_method,'-') || '|' || (server_quote is null)::text || '|' || status from public.submissions where receipt_no = '${j.receipt}'`);
  assert.equal(row, "-|-|-|-|true|new");
  assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${j.receipt}'`), "0");
});

await check("お問い合わせの不正な種類はデータベースの制約でも拒否する", async () => {
  assert.throws(() => psql("insert into public.submissions (receipt_no, kind, locale, contact_name, contact_email, payload, idempotency_key) values ('SN-000000-ZZZZZ', 'purchase', 'ja', 'x', 'x@example.com', '{}', gen_random_uuid())"));
});

await check("同じ送信 ID の再送は 1 件だけ保存し、同じ受付番号を返す", async () => {
  const key = crypto.randomUUID();
  const [a, b] = await Promise.all([post(lesson, { key, ip: "192.0.2.10" }), post(lesson, { key, ip: "192.0.2.10" })]);
  const [ja, jb] = [await a.json(), await b.json()];
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(ja.receipt, jb.receipt);
  assert.equal(psql(`select count(*) from public.submissions where idempotency_key = '${key}'`), "1");
});

await check("入力の不備は 400 で、保存しない", async () => {
  const before = psql("select count(*) from public.submissions");
  const r = await post({ ...lesson, customer: { name: "", email: "bad" } }, { ip: "192.0.2.20" });
  assert.equal(r.status, 400);
  const r2 = await post("{not json", { ip: "192.0.2.20" });
  assert.equal(r2.status, 400);
  assert.equal(psql("select count(*) from public.submissions"), before);
});

await check("送信 ID のない送信と、許可されていない Origin を拒否する", async () => {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify(lesson),
  });
  assert.equal(r.status, 400);
  const r2 = await post(lesson, { origin: "https://evil.example", ip: "192.0.2.30" });
  assert.equal(r2.status, 403);
});

await check("同じ送信元からの送信が多すぎると 429 を返す", async () => {
  const limit = Number(process.env.RATE_LIMIT_PER_HOUR ?? "5");
  const statuses = [];
  for (let i = 0; i < limit + 1; i++) statuses.push((await post(lesson, { ip: "192.0.2.99" })).status);
  assert.deepEqual(statuses.slice(0, limit), Array(limit).fill(200));
  assert.equal(statuses[limit], 429);
});

await check("IP は平文で保存しない", async () => {
  assert.equal(psql("select count(*) from private.rate_limits where ip_hash like '%192.0.2%'"), "0");
});

await check("一般利用者（anon キー）は申し込みデータを API から読めない", async () => {
  const r = await fetch(`${API_URL}/rest/v1/submissions?select=*`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  const text = await r.text();
  assert.ok(r.status === 401 || r.status === 403 || text === "[]", `status ${r.status}: ${text.slice(0, 120)}`);
  assert.ok(!text.includes("example.com"));
});

await check("一般利用者は受付処理の関数を API から直接呼べない", async () => {
  const r = await fetch(`${API_URL}/rest/v1/rpc/accept_submission`, {
    method: "POST",
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.notEqual(r.status, 200);
});

await check("停止防止用の ping は一般利用者が呼べる", async () => {
  const r = await fetch(`${API_URL}/rest/v1/rpc/ping`, { method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" }, body: "{}" });
  assert.equal(r.status, 200);
  assert.equal(await r.text(), "true");
});

// ── 管理画面（管理人だけが読める・変えられる）──────────────────
async function createUser(email, password) {
  const r = await fetch(`${API_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`create user ${r.status} ${JSON.stringify(j)}`);
  return j.id;
}
async function signIn(email, password) {
  const r = await fetch(`${API_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const j = await r.json();
  if (!r.ok) throw new Error(`sign in ${r.status}`);
  return j.access_token;
}
const asUser = (token) => (path, init = {}) =>
  fetch(`${API_URL}/rest/v1/${path}`, { ...init, headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });

if (SERVICE_ROLE_KEY) {
  const adminId = await createUser("admin@example.com", "admin-pass-123456");
  await createUser("someone@example.com", "someone-pass-123456");
  psql(`insert into public.admins (user_id) values ('${adminId}')`);
  const admin = asUser(await signIn("admin@example.com", "admin-pass-123456"));
  const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
  const targetId = psql("select id from public.submissions where kind = 'performance_quote' limit 1");

  await check("管理人は申し込みを読める・ログインしただけの人は読めない", async () => {
    const a = await (await admin("submissions?select=id,contact_email")).json();
    assert.ok(Array.isArray(a) && a.length > 0, JSON.stringify(a).slice(0, 100));
    const r = await someone("submissions?select=id,contact_email");
    const t = await r.text();
    assert.ok(r.status !== 200 || t === "[]", `status ${r.status}: ${t.slice(0, 100)}`);
  });

  await check("管理人は状態・既読・メモ・運営側の項目を変えられ、履歴が残る", async () => {
    const r = await admin("rpc/admin_update_submission", { method: "POST", body: JSON.stringify({ p_id: targetId, p_patch: { status: "quoted", read: true, admin_note: "見積送付済み", admin_data: { dueDate: "2027-01-10" } }, p_note: "見積を送った" }) });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.equal(j.status, "quoted");
    assert.ok(j.read_at);
    assert.equal(j.admin_note, "見積送付済み");
    assert.equal(j.admin_data.dueDate, "2027-01-10");
    assert.equal(psql(`select to_status || ':' || coalesce(note,'') from public.submission_events where submission_id = '${targetId}'`), "quoted:見積を送った");
    const ev = await (await admin(`submission_events?select=to_status&submission_id=eq.${targetId}`)).json();
    assert.equal(ev.length, 1);
  });

  await check("管理人でも、お客さんの入力内容（payload・氏名・連絡先）は変えられない", async () => {
    const before = psql(`select contact_name || payload::text from public.submissions where id = '${targetId}'`);
    await admin("rpc/admin_update_submission", { method: "POST", body: JSON.stringify({ p_id: targetId, p_patch: { contact_name: "改ざん", payload: {} } }) });
    const r = await admin(`submissions?id=eq.${targetId}`, { method: "PATCH", body: JSON.stringify({ contact_name: "改ざん" }) });
    assert.notEqual(r.status, 204, "direct PATCH must be refused");
    assert.equal(psql(`select contact_name || payload::text from public.submissions where id = '${targetId}'`), before);
  });

  await check("管理人以外は更新の関数を使えない・ありえない状態は拒否される", async () => {
    const r = await someone("rpc/admin_update_submission", { method: "POST", body: JSON.stringify({ p_id: targetId, p_patch: { status: "completed" } }) });
    assert.notEqual(r.status, 200);
    const r2 = await admin("rpc/admin_update_submission", { method: "POST", body: JSON.stringify({ p_id: targetId, p_patch: { status: "hacked" } }) });
    assert.notEqual(r2.status, 200);
    assert.equal(psql(`select status from public.submissions where id = '${targetId}'`), "quoted");
  });

  await check("案件の整理: アーカイブ・ゴミ箱は戻せる。完全削除はゴミ箱の中だけ（管理人以外は不可）", async () => {
    const ids = psql("select id from public.submissions where kind = 'lesson' order by created_at limit 2").split("\n");
    const [arcId, delId] = ids;
    const call = (fn, body, who = admin) => who(`rpc/${fn}`, { method: "POST", body: JSON.stringify(body) });
    assert.ok([200, 204].includes((await call("admin_archive_submission", { p_id: arcId, p_on: true })).status));
    assert.notEqual(psql(`select archived_at from public.submissions where id = '${arcId}'`), "");
    assert.ok([200, 204].includes((await call("admin_archive_submission", { p_id: arcId, p_on: false })).status));
    assert.equal(psql(`select archived_at is null from public.submissions where id = '${arcId}'`), "t");
    assert.ok(![200, 204].includes((await call("admin_archive_submission", { p_id: arcId, p_on: true }, someone)).status));
    // ゴミ箱に入れる前は完全削除できない
    assert.notEqual((await call("admin_delete_submission", { p_id: delId })).status, 200);
    assert.ok([200, 204].includes((await call("admin_trash_submission", { p_id: delId, p_on: true })).status));
    assert.notEqual((await call("admin_delete_submission", { p_id: delId }, someone)).status, 200);
    assert.equal(psql(`select count(*) from public.submissions where id = '${delId}'`), "1");
    const r = await call("admin_delete_submission", { p_id: delId });
    assert.equal(r.status, 200, await r.text());
    assert.equal(psql(`select count(*) from public.submissions where id = '${delId}'`), "0");
    assert.equal(psql(`select count(*) from public.submission_events where submission_id = '${delId}'`), "0");
    // 迷惑な送信（spam）をゴミ箱から戻すと「新着」に戻る
    psql(`update public.submissions set status = 'spam', trashed_at = now() where id = '${arcId}'`);
    assert.ok([200, 204].includes((await call("admin_trash_submission", { p_id: arcId, p_on: false })).status));
    assert.equal(psql(`select status || ':' || (trashed_at is null) from public.submissions where id = '${arcId}'`), "new:true");
  });

  await check("返信の下書きを保存でき、送った記録は二重にならず、送ったら下書きが消える", async () => {
    const id = psql("select id from public.submissions where kind = 'teacher_application' limit 1");
    const d = await admin("rpc/admin_save_reply_draft", { method: "POST", body: JSON.stringify({ p_submission: id, p_purpose: "received", p_locale: "ja", p_selected: ["salutation"], p_inputs: {}, p_subject: "件名", p_body: "本文" }) });
    assert.equal(d.status, 200, await d.text());
    const got = await (await admin(`reply_drafts?select=subject,body&submission_id=eq.${id}`)).json();
    assert.equal(got[0]?.body, "本文");
    const denied = await someone("rpc/admin_save_reply_draft", { method: "POST", body: JSON.stringify({ p_submission: id, p_purpose: "x", p_locale: "ja", p_selected: [], p_inputs: {}, p_subject: "", p_body: "" }) });
    assert.notEqual(denied.status, 200);
    const rid = crypto.randomUUID();
    const body = JSON.stringify({ p_submission: id, p_kind: "reply_sent", p_request_id: rid, p_data: { subject: "件名", body: "本文" } });
    const [a, b] = await Promise.all([admin("rpc/admin_add_activity", { method: "POST", body }), admin("rpc/admin_add_activity", { method: "POST", body })]);
    assert.equal(a.status, 200, await a.text());
    assert.equal(b.status, 200);
    assert.equal(psql(`select count(*) from public.case_activities where request_id = '${rid}'`), "1");
    assert.equal(psql(`select count(*) from public.reply_drafts where submission_id = '${id}'`), "0");
    assert.ok(psql(`select replied_at is not null from public.submissions where id = '${id}'`) === "t");
    assert.equal(psql(`select occurred_at is null from public.case_activities where request_id = '${rid}'`), "t");
    const someoneRead = await someone(`case_activities?select=id&submission_id=eq.${id}`);
    const txt = await someoneRead.text();
    assert.ok(someoneRead.status !== 200 || txt === "[]", txt.slice(0, 80));
  });

  await check("ログイン直後の管理人判定（is_admin）が正しい", async () => {
    assert.equal(await (await admin("rpc/is_admin", { method: "POST", body: "{}" })).text(), "true");
    assert.equal(await (await someone("rpc/is_admin", { method: "POST", body: "{}" })).text(), "false");
  });

  // ── 料金マスタ・決済（Phase 2）──────────────────────────────
  await check("料金の改定は管理人だけ・過去の日付は不可・未来の日付は可", async () => {
    const args = (d) => JSON.stringify({ p_service: "bowing", p_item: "both", p_mode: "per_unit", p_jpy: 1600, p_usd_cents: 2300, p_effective_from: d });
    assert.notEqual((await someone("rpc/admin_add_price", { method: "POST", body: args("2099-01-01") })).status, 200);
    assert.notEqual((await admin("rpc/admin_add_price", { method: "POST", body: args("2000-01-01") })).status, 200);
    const r = await admin("rpc/admin_add_price", { method: "POST", body: args("2099-01-01") });
    assert.equal(r.status, 200, await r.text());
    // 今日の金額は変わらない（未来の行は有効開始日まで使われない）
    assert.equal(psql("select count(*) from public.price_items where service='bowing' and item='both'"), "2");
  });
}

// 受付時の金額はサーバーが料金マスタで計算する（画面の値は使わない）
const bowing = (region, extra = {}) => ({
  service: "bowing",
  locale: "en",
  billingRegion: region,
  estimateTotal: 1,
  bowing: { type: "bowing", pages: 5, score: "test", delivery: "threePlus", unitPrice: 1 },
  customer: { name: "Test", email: "test@example.com", remarks: "" },
  ...extra,
});
const quoteOf = (receipt) => JSON.parse(psql(`select json_build_object('q', server_quote, 'r', region, 'c', currency, 'm', payment_method)::text from public.submissions where receipt_no = '${receipt}'`));

await check("料金は誰でも読める・一般利用者は料金を書き換えられない", async () => {
  const r = await fetch(`${API_URL}/rest/v1/price_items?select=service,item,jpy,usd_cents`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  const rows = await r.json();
  assert.equal(r.status, 200);
  assert.ok(rows.some((x) => x.service === "recording" && x.item === "violin" && x.jpy === 9000 && x.usd_cents === 6000));
  const w = await fetch(`${API_URL}/rest/v1/price_items`, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ service: "bowing", item: "x", mode: "fixed", jpy: 1, effective_from: "2026-11-28" }) });
  assert.notEqual(w.status, 201);
});

await check("運指・運弓 5 ページ: 日本は 5,000 円、海外は 75 USD（画面の金額を改ざんしても無視）", async () => {
  const jp = await (await post(bowing("jp"), { ip: "203.0.113.51" })).json();
  const q1 = quoteOf(jp.receipt);
  assert.equal(q1.c, "JPY");
  assert.equal(q1.q.total, 5000, JSON.stringify(q1));
  const intl = await (await post(bowing("intl"), { ip: "203.0.113.52" })).json();
  const q2 = quoteOf(intl.receipt);
  assert.equal(q2.c, "USD");
  assert.equal(q2.q.total, 7500, JSON.stringify(q2));
});

await check("銀行振込は日本だけ（海外の申告はカードにする）", async () => {
  const intl = await (await post(bowing("intl", { paymentMethod: "bank_transfer" }), { ip: "203.0.113.53" })).json();
  assert.equal(quoteOf(intl.receipt).m, "card");
  const jp = await (await post(bowing("jp", { paymentMethod: "bank_transfer" }), { ip: "203.0.113.54" })).json();
  assert.equal(quoteOf(jp.receipt).m, "bank_transfer");
});

await check("請求先が不明なら通貨を決めない（金額を作らない）", async () => {
  const b = bowing("jp");
  delete b.billingRegion;
  const r = await (await post(b, { ip: "203.0.113.55" })).json();
  const q = quoteOf(r.receipt);
  assert.equal(q.c, null);
  assert.equal(q.q, null);
});

// ── 楽譜 PDF のアップロード（Phase 5） ──
const uploadEndpoint = `${API_URL}/functions/v1/upload-url`;
const askUpload = (body, { origin = ORIGIN, ip = "203.0.113.80" } = {}) =>
  fetch(uploadEndpoint, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, Origin: origin, "X-Forwarded-For": ip }, body: JSON.stringify(body) });
// 関数の中の SUPABASE_URL はコンテナ内の名前（kong）なので、テストからは API_URL に置き換えて送る
const reachable = (u) => { const x = new URL(u); return `${API_URL}${x.pathname}${x.search}`; };
const tinyPdf = new Blob(["%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"], { type: "application/pdf" });
async function uploadOne(ip) {
  const r = await askUpload({ name: "score.pdf", size: tinyPdf.size, type: "application/pdf" }, { ip });
  const text = await r.text();
  assert.equal(r.status, 200, text);
  const { path, uploadUrl } = JSON.parse(text);
  const form = new FormData();
  form.append("cacheControl", "3600");
  form.append("", tinyPdf, "score.pdf");
  const put = await fetch(reachable(uploadUrl), { method: "PUT", headers: { "x-upsert": "false", apikey: ANON_KEY }, body: form });
  const putText = await put.text();
  assert.equal(put.status, 200, `${reachable(uploadUrl)} ${putText}`);
  return path;
}
let uploadedPath = null;

await check("申込の内容（payload）は JSON のオブジェクトとして保存される（文字列ではない）", async () => {
  const r = await (await post(bowing("jp"), { ip: "203.0.113.79" })).json();
  assert.equal(psql(`select jsonb_typeof(payload) from public.submissions where receipt_no = '${r.receipt}'`), "object");
  assert.equal(psql(`select payload -> 'bowing' ->> 'type' from public.submissions where receipt_no = '${r.receipt}'`), "bowing");
});

await check("以前の形（文字列として保存された payload）は移行で直る", async () => {
  // 20261129000008 の移行と同じ処理を、わざと文字列で入れた行に当てて確かめる
  const id = psql(`insert into public.submissions (receipt_no, kind, locale, contact_name, contact_email, payload, idempotency_key)
    values ('SN-000000-TEST1', 'bowing', 'ja', 't', 't@example.com', to_jsonb('{"service":"bowing","bowing":{"type":"both"}}'::text), gen_random_uuid()) returning id`).split("\n")[0].trim();
  psql(`select private.repair_string_payloads()`);
  assert.equal(psql(`select payload -> 'bowing' ->> 'type' from public.submissions where id = '${id}'`), "both");
});

await check("アップロード URL: PDF 以外・20 MB 超・許可していない Origin は拒否", async () => {
  assert.equal((await askUpload({ name: "a.png", size: 100, type: "image/png" })).status, 400);
  assert.equal((await askUpload({ name: "a.pdf", size: 21 * 1024 * 1024, type: "application/pdf" })).status, 400);
  assert.equal((await askUpload({ name: "a.pdf", size: 100, type: "application/pdf" }, { origin: "https://evil.example" })).status, 403);
});

await check("PDF を送り、そのパスを付けて申込できる（保存先は検査済みの形）", async () => {
  uploadedPath = await uploadOne("203.0.113.81");
  assert.match(uploadedPath, /^pending\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.pdf$/);
  const b = bowing("jp");
  b.bowing = { ...b.bowing, files: [{ path: uploadedPath, name: "score.pdf", size: tinyPdf.size, extra: "x" }] };
  const r = await post(b, { ip: "203.0.113.82" });
  const text = await r.text();
  assert.equal(r.status, 200, text);
  const { receipt } = JSON.parse(text);
  const stored = psql(`select coalesce((payload -> 'bowing' -> 'files')::text, 'null') from public.submissions where receipt_no = '${receipt}'`);
  assert.deepEqual(JSON.parse(stored || "null"), [{ path: uploadedPath, name: "score.pdf", size: tinyPdf.size }], `receipt=${receipt} stored=${stored}`);
});

await check("アップロードしていないパス・形の違うパスは拒否", async () => {
  const b = bowing("jp");
  b.bowing = { ...b.bowing, files: [{ path: `pending/2026-01-01/${crypto.randomUUID()}.pdf`, name: "x.pdf", size: 10 }] };
  assert.equal((await post(b, { ip: "203.0.113.83" })).status, 400);
  b.bowing.files = [{ path: "../secret.pdf", name: "x.pdf", size: 10 }];
  assert.equal((await post(b, { ip: "203.0.113.84" })).status, 400);
});

await check("利用者（公開キー）は添付ファイルを読めない・一覧できない", async () => {
  const r = await fetch(`${API_URL}/storage/v1/object/submission-files/${uploadedPath}`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` } });
  assert.notEqual(r.status, 200);
  const l = await fetch(`${API_URL}/storage/v1/object/list/submission-files`, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ prefix: "pending" }) });
  const t = await l.text();
  assert.ok(l.status !== 200 || t === "[]", t.slice(0, 80));
});

await check("アップロード URL の発行回数を制限する", async () => {
  let limited = false;
  for (let i = 0; i < 25 && !limited; i++) {
    const r = await askUpload({ name: "a.pdf", size: 100, type: "application/pdf" }, { ip: "203.0.113.85" });
    if (r.status === 429) limited = true;
  }
  assert.ok(limited);
});

if (SERVICE_ROLE_KEY) {
  const admin = asUser(await signIn("admin@example.com", "admin-pass-123456"));
  await check("管理人は添付ファイルを短時間の署名付き URL で開ける", async () => {
    const token = await signIn("admin@example.com", "admin-pass-123456");
    const r = await fetch(`${API_URL}/storage/v1/object/sign/submission-files/${uploadedPath}`, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }) });
    assert.equal(r.status, 200, await r.clone().text());
    const { signedURL } = await r.json();
    const f = await fetch(`${API_URL}/storage/v1${signedURL}`);
    assert.equal(f.status, 200);
    assert.match(await f.text(), /^%PDF/);
  });

  const rec = await (await post(bowing("jp"), { ip: "203.0.113.56" })).json();
  const id = psql(`select id from public.submissions where receipt_no = '${rec.receipt}'`);
  const rpc = (name, body) => admin(`rpc/${name}`, { method: "POST", body: JSON.stringify(body) });

  await check("確定金額のある案件は、入金確認前に「制作中」「入金済み」にできない", async () => {
    const c = await rpc("admin_confirm_price", { p_id: id, p_amount: 5000, p_currency: "JPY", p_note: "5ページ" });
    assert.equal(c.status, 200, await c.text());
    const r = await rpc("admin_update_submission", { p_id: id, p_patch: { status: "in_progress" } });
    assert.notEqual(r.status, 200);
    assert.match(await r.text(), /payment_required/);
    psql(`insert into public.payments (submission_id, method, currency, amount, status, received_amount, paid_at) values ('${id}', 'bank_transfer', 'JPY', 5000, 'paid', 5000, now())`);
    const ok = await rpc("admin_update_submission", { p_id: id, p_patch: { status: "in_progress" } });
    assert.equal(ok.status, 200, await ok.text());
  });

  await check("入金済みの案件の金額は変えられない・決済のある案件は削除できない", async () => {
    const r = await rpc("admin_confirm_price", { p_id: id, p_amount: 9999, p_currency: "JPY" });
    assert.notEqual(r.status, 200);
    assert.equal(psql(`select confirmed_amount from public.submissions where id = '${id}'`), "5000");
    assert.ok([200, 204].includes((await rpc("admin_trash_submission", { p_id: id, p_on: true })).status));
    const d = await rpc("admin_delete_submission", { p_id: id });
    assert.notEqual(d.status, 200);
    assert.match(await d.text(), /has_payments/);
    assert.ok([200, 204].includes((await rpc("admin_trash_submission", { p_id: id, p_on: false })).status));
  });

  await check("金額を変えると未払いの古い請求を取り消す", async () => {
    const r2 = await (await post(bowing("intl"), { ip: "203.0.113.57" })).json();
    const id2 = psql(`select id from public.submissions where receipt_no = '${r2.receipt}'`);
    assert.equal((await rpc("admin_confirm_price", { p_id: id2, p_amount: 7500, p_currency: "USD" })).status, 200);
    psql(`insert into public.payments (submission_id, method, currency, amount, status) values ('${id2}', 'card', 'USD', 7500, 'link_sent')`);
    assert.equal((await rpc("admin_confirm_price", { p_id: id2, p_amount: 9000, p_currency: "USD" })).status, 200);
    assert.equal(psql(`select status from public.payments where submission_id = '${id2}'`), "cancelled");
  });

  // ── 銀行振込の手動管理（Phase 4） ──
  const newBank = async (ip) => {
    const r = await (await post(bowing("jp", { paymentMethod: "bank_transfer" }), { ip })).json();
    const sid = psql(`select id from public.submissions where receipt_no = '${r.receipt}'`);
    assert.equal((await rpc("admin_confirm_price", { p_id: sid, p_amount: 5000, p_currency: "JPY" })).status, 200);
    return sid;
  };
  const json = async (res) => { const t = await res.text(); assert.equal(res.status, 200, t); return JSON.parse(t); };

  await check("振込案内の記録 → 入金待ち。同じ操作の再送は 1 件", async () => {
    const sid = await newBank("203.0.113.60");
    const req = crypto.randomUUID();
    const p1 = await json(await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: req }));
    const p2 = await json(await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: req }));
    assert.equal(p1.id, p2.id);
    assert.equal(p1.status, "link_sent");
    assert.equal(psql(`select count(*) from public.payments where submission_id = '${sid}'`), "1");
    assert.equal(psql(`select status from public.submissions where id = '${sid}'`), "awaiting_payment");
  });

  await check("不足 → 追加の着金で入金済み。案件は「入金済み」へ。二重記録はしない", async () => {
    const sid = await newBank("203.0.113.61");
    const pay = await json(await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: crypto.randomUUID() }));
    const today = psql(`select (now() at time zone 'Asia/Tokyo')::date`);
    const r1 = crypto.randomUUID();
    const a = await json(await rpc("admin_record_bank_receipt", { p_payment: pay.id, p_amount: 3000, p_received_on: today, p_request_id: r1 }));
    assert.equal(a.status, "underpaid");
    await json(await rpc("admin_record_bank_receipt", { p_payment: pay.id, p_amount: 3000, p_received_on: today, p_request_id: r1 }));
    assert.equal(psql(`select received_amount from public.payments where id = '${pay.id}'`), "3000");
    assert.notEqual(psql(`select status from public.submissions where id = '${sid}'`), "paid");
    const b = await json(await rpc("admin_record_bank_receipt", { p_payment: pay.id, p_amount: 2000, p_received_on: today, p_request_id: crypto.randomUUID() }));
    assert.equal(b.status, "paid");
    assert.equal(psql(`select status from public.submissions where id = '${sid}'`), "paid");
    // 入金の確認で納期が入る（選んだ納期の時間後。日本時間・正時）。不足のあいだは入らない
    const due = JSON.parse(psql(`select json_build_object('d', admin_data ->> 'dueDate', 't', admin_data ->> 'dueTime', 'h', round(extract(epoch from ((admin_data ->> 'dueDate') || ' ' || (admin_data ->> 'dueTime'))::timestamp - (now() at time zone 'Asia/Tokyo')) / 3600))::text from public.submissions where id = '${sid}'`));
    assert.match(due.t, /^\d{2}:00$/);
    const hours = { nextDay: 48, twoDays: 72, threePlus: 168 }[bowing("jp").bowing.delivery];
    assert.ok(due.h >= hours - 1 && due.h <= hours + 1, JSON.stringify(due));
    // 入金が確定金額に届いたので「対応中」へ進められる
    assert.equal((await rpc("admin_update_submission", { p_id: sid, p_patch: { status: "in_progress" } })).status, 200);
  });

  await check("超過 → 超過分の返金で入金済みに戻る・未来の着金日は拒否", async () => {
    const sid = await newBank("203.0.113.62");
    const pay = await json(await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: crypto.randomUUID() }));
    const today = psql(`select (now() at time zone 'Asia/Tokyo')::date`);
    const future = psql(`select (now() at time zone 'Asia/Tokyo')::date + 3`);
    assert.notEqual((await rpc("admin_record_bank_receipt", { p_payment: pay.id, p_amount: 5000, p_received_on: future, p_request_id: crypto.randomUUID() })).status, 200);
    const o = await json(await rpc("admin_record_bank_receipt", { p_payment: pay.id, p_amount: 10000, p_received_on: today, p_request_id: crypto.randomUUID() }));
    assert.equal(o.status, "overpaid");
    const back = await json(await rpc("admin_record_bank_refund", { p_payment: pay.id, p_amount: 5000, p_request_id: crypto.randomUUID() }));
    assert.equal(back.status, "paid");
    assert.notEqual((await rpc("admin_record_bank_refund", { p_payment: pay.id, p_amount: 6000, p_request_id: crypto.randomUUID() })).status, 200);
    const all = await json(await rpc("admin_record_bank_refund", { p_payment: pay.id, p_amount: 5000, p_request_id: crypto.randomUUID() }));
    assert.equal(all.status, "refunded");
  });

  await check("銀行振込は円の案件だけ。ドルで確定すると料金区分は日本以外・支払いはカードになる", async () => {
    const sid = await newBank("203.0.113.63");
    assert.equal((await rpc("admin_confirm_price", { p_id: sid, p_amount: 7500, p_currency: "USD" })).status, 200);
    assert.equal(psql(`select region || ',' || currency || ',' || payment_method from public.submissions where id = '${sid}'`), "intl,USD,card");
    const r = await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: crypto.randomUUID() });
    assert.notEqual(r.status, 200);
    assert.match(await r.text(), /bank_transfer_jp_only/);
  });

  await check("未払いの振込案内は取り消せる・入金後は取り消せない", async () => {
    const sid = await newBank("203.0.113.64");
    const pay = await json(await rpc("admin_record_bank_notice", { p_id: sid, p_request_id: crypto.randomUUID() }));
    const c = await json(await rpc("admin_cancel_payment", { p_payment: pay.id, p_note: "取り下げ" }));
    assert.equal(c.status, "cancelled");
    const sid2 = await newBank("203.0.113.65");
    const pay2 = await json(await rpc("admin_record_bank_notice", { p_id: sid2, p_request_id: crypto.randomUUID() }));
    const today = psql(`select (now() at time zone 'Asia/Tokyo')::date`);
    await json(await rpc("admin_record_bank_receipt", { p_payment: pay2.id, p_amount: 5000, p_received_on: today, p_request_id: crypto.randomUUID() }));
    assert.notEqual((await rpc("admin_cancel_payment", { p_payment: pay2.id })).status, 200);
  });

  await check("管理人でない利用者は振込の記録関数を使えない", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    const r = await someone("rpc/admin_record_bank_notice", { method: "POST", body: JSON.stringify({ p_id: id, p_request_id: crypto.randomUUID() }) });
    assert.notEqual(r.status, 200);
  });

  // ── カード決済（Stripe・Phase 3）。Stripe には接続せず、署名つきの通知を直接送って確かめる ──
  const { createHmac } = await import("node:crypto");
  const WH = "whsec_ci_test_secret";
  const webhook = (event, { t = Math.floor(Date.now() / 1000), secret = WH } = {}) => {
    const body = JSON.stringify(event);
    const sig = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    return fetch(`${API_URL}/functions/v1/stripe-webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
  };
  const evt = (type, object) => ({ id: `evt_${crypto.randomUUID().replace(/-/g, "")}`, type, data: { object } });
  const cardCase = async (ip, amount = 5000, currency = "JPY") => {
    const r = await (await post(bowing(currency === "JPY" ? "jp" : "intl"), { ip })).json();
    const sid = psql(`select id from public.submissions where receipt_no = '${r.receipt}'`);
    assert.equal((await rpc("admin_confirm_price", { p_id: sid, p_amount: amount, p_currency: currency })).status, 200);
    const session = `cs_test_${crypto.randomUUID().replace(/-/g, "")}`;
    const pid = psql(`insert into public.payments (submission_id, method, currency, amount, status, stripe_session_id) values ('${sid}', 'card', '${currency}', ${amount}, 'pending', '${session}') returning id`).split("\n")[0].trim();
    return { sid, pid, session };
  };
  const payOf = (pid) => JSON.parse(psql(`select json_build_object('s', status, 'r', received_amount, 'f', refunded_amount, 'n', note)::text from public.payments where id = '${pid}'`).split("\n")[0]);

  await check("Webhook: 署名が違う・古い通知は拒否", async () => {
    assert.equal((await webhook(evt("checkout.session.expired", { id: "cs_x" }), { secret: "whsec_wrong" })).status, 400);
    assert.equal((await webhook(evt("checkout.session.expired", { id: "cs_x" }), { t: Math.floor(Date.now() / 1000) - 3600 })).status, 400);
  });

  await check("Webhook: カード決済の完了で入金済み・案件は入金済みへ。同じ通知の再送は 1 回だけ", async () => {
    const { sid, pid, session } = await cardCase("203.0.113.90");
    const e = evt("checkout.session.completed", { id: session, amount_total: 5000, currency: "jpy", payment_status: "paid", payment_intent: "pi_ci_1", metadata: { payment_id: pid } });
    const r1 = await (await webhook(e)).json();
    assert.equal(r1.result, "applied");
    const r2 = await (await webhook(e)).json();
    assert.equal(r2.result, "duplicate");
    assert.equal(payOf(pid).s, "paid");
    assert.equal(psql(`select status from public.submissions where id = '${sid}'`), "paid");
    assert.equal(psql(`select count(*) from public.case_activities where submission_id = '${sid}' and kind = 'paid'`), "1");
  });

  await check("Webhook: 一部返金 → 全額返金", async () => {
    const { pid, session } = await cardCase("203.0.113.91");
    await webhook(evt("checkout.session.completed", { id: session, amount_total: 5000, currency: "jpy", payment_status: "paid", payment_intent: "pi_ci_2" }));
    await webhook(evt("charge.refunded", { payment_intent: "pi_ci_2", amount: 5000, amount_refunded: 2000 }));
    assert.equal(payOf(pid).s, "partially_refunded");
    await webhook(evt("charge.refunded", { payment_intent: "pi_ci_2", amount: 5000, amount_refunded: 5000 }));
    assert.deepEqual([payOf(pid).s, payOf(pid).f], ["refunded", 5000]);
  });

  await check("Webhook: 金額が請求と違えば「要確認」・期限切れ・チャージバック", async () => {
    const a = await cardCase("203.0.113.92");
    await webhook(evt("checkout.session.completed", { id: a.session, amount_total: 4000, currency: "jpy", payment_status: "paid", payment_intent: "pi_ci_3" }));
    assert.equal(payOf(a.pid).s, "underpaid");
    assert.match(payOf(a.pid).n, /要確認/);
    const b = await cardCase("203.0.113.93");
    await webhook(evt("checkout.session.expired", { id: b.session }));
    assert.equal(payOf(b.pid).s, "expired");
    const c = await cardCase("203.0.113.94", 7500, "USD");
    await webhook(evt("checkout.session.completed", { id: c.session, amount_total: 7500, currency: "usd", payment_status: "paid", payment_intent: "pi_ci_4" }));
    await webhook(evt("charge.dispute.created", { payment_intent: "pi_ci_4", status: "needs_response" }));
    assert.equal(payOf(c.pid).s, "disputed");
    await webhook(evt("charge.dispute.closed", { payment_intent: "pi_ci_4", status: "won" }));
    assert.equal(payOf(c.pid).s, "paid");
  });

  await check("決済リンクの作成: 未ログイン・管理人以外は拒否、本番の鍵は管理人でも拒否", async () => {
    const call = (token) => fetch(`${API_URL}/functions/v1/admin-checkout`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ action: "create", submissionId: id }) });
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(await signIn("someone@example.com", "someone-pass-123456"))).status, 403);
    const r = await call(await signIn("admin@example.com", "admin-pass-123456"));
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, "live_key_blocked");
  });

  // ── 申込の直後の支払い（2026-11-29）。CI の鍵は本番の形（sk_live_ci_dummy）なので、カードは自動では作られない ──
  await check("申込の直後: 振込先を設定すると、振込の申込に振込先・金額・期限を返し、金額を自動で確定する", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    // 振込先は項目ごとに登録する（以前の文章での登録は 2026-12-01 に廃止）
    assert.equal((await rpc("admin_set_bank_info", { p_text: "x" })).status >= 400, true);
    assert.equal((await rpc("admin_set_bank_account", { p_account: { bank_name: "テスト銀行", branch_name: "テスト支店", account_type: "普通", account_number: "0000000", account_holder: "ストラウラ" } })).status, 200);
    const got = await (await rpc("admin_get_bank_info", {})).json();
    assert.match(got, /銀行名：テスト銀行\n支店名：テスト支店/);

    const key = crypto.randomUUID();
    const body = bowing("jp", { paymentMethod: "bank_transfer" });
    const r = await (await post(body, { ip: "203.0.113.120", key })).json();
    assert.equal(r.payment.mode, "bank_transfer", JSON.stringify(r));
    assert.equal(r.payment.amount, 5000);
    assert.equal(r.payment.currency, "JPY");
    assert.match(r.payment.bank, /テスト銀行/);
    assert.match(r.payment.payBy, /^\d{4}-\d{2}-\d{2}$/);
    const row = JSON.parse(psql(`select json_build_object('a', confirmed_amount, 'c', confirmed_currency, 's', status, 'by', confirmed_snapshot ->> 'confirmed_by')::text from public.submissions where receipt_no = '${r.receipt}'`));
    assert.deepEqual(row, { a: 5000, c: "JPY", s: "awaiting_payment", by: "auto" });
    assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${r.receipt}' and p.method = 'bank_transfer' and p.status = 'link_sent'`), "1");
    // お客さまに出した支払い期限が、案件の支払い期限にも入る（要点カード・期限切れの「やること」に使う）
    const due = JSON.parse(psql(`select (admin_data -> 'payment')::text from public.submissions where receipt_no = '${r.receipt}'`));
    assert.deepEqual({ d: due.dueDate, t: due.dueTime, s: due.status }, { d: r.payment.payBy, t: "23:59", s: "billed" });
    // 通信の再試行（同じ送信 ID）では、同じ振込先を返し、請求を増やさない
    const again = await (await post(body, { ip: "203.0.113.120", key })).json();
    assert.equal(again.receipt, r.receipt);
    assert.equal(again.payment.mode, "bank_transfer");
    assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${r.receipt}'`), "1");
  });

  await check("申込の直後: カードは鍵が使えなければ自動にしない／その他の楽器を含む録音・海外の振込は対象外", async () => {
    const card = await (await post(bowing("jp", { paymentMethod: "card" }), { ip: "203.0.113.121" })).json();
    assert.equal(card.payment.mode, "none");
    assert.equal(psql(`select coalesce(confirmed_amount::text, 'null') from public.submissions where receipt_no = '${card.receipt}'`), "null");
    assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${card.receipt}'`), "0");

    const rec = (tracks) => ({ service: "recording", locale: "ja", billingRegion: "jp", paymentMethod: "bank_transfer", estimateTotal: 1,
      recording: { tracks, otherDetail: tracks.other ? "フルート" : "", delivery: "threePlus" }, customer: { name: "Test", email: "test@example.com", remarks: "" } });
    const other = await (await post(rec({ violin: 1, viola: 0, cello: 0, other: 1 }), { ip: "203.0.113.122" })).json();
    assert.equal(other.payment.mode, "none");
    const plain = await (await post(rec({ violin: 2, viola: 0, cello: 0, other: 0 }), { ip: "203.0.113.123" })).json();
    assert.equal(plain.payment.mode, "bank_transfer", JSON.stringify(plain));

    const intl = await (await post(bowing("intl", { paymentMethod: "bank_transfer" }), { ip: "203.0.113.124" })).json();
    assert.equal(intl.payment.mode, "none");
  });

  await check("申込の直後: 振込先を消すと、振込も自動では案内しない", async () => {
    assert.equal((await rpc("admin_set_bank_account", { p_account: null })).status, 200);
    const r = await (await post(bowing("jp", { paymentMethod: "bank_transfer" }), { ip: "203.0.113.125" })).json();
    assert.equal(r.payment.mode, "none");
    assert.equal(psql(`select status from public.submissions where receipt_no = '${r.receipt}'`), "new");
  });

  await check("フォーム内のカード入力: 鍵が使えなければ決済を作らない（受付だけ成立）", async () => {
    const r = await (await post(bowing("jp", { paymentMethod: "card", payFlow: "inline" }), { ip: "203.0.113.126" })).json();
    assert.equal(r.status, "accepted");
    assert.equal(r.payment.mode, "none");
    assert.equal(psql(`select count(*) from public.payments p join public.submissions s on s.id = p.submission_id where s.receipt_no = '${r.receipt}'`), "0");
  });

  await check("フォーム内のカード入力: payment_intent.succeeded で入金済み・canceled で取り消し", async () => {
    const r = await (await post(bowing("jp"), { ip: "203.0.113.127" })).json();
    const sid = psql(`select id from public.submissions where receipt_no = '${r.receipt}'`);
    assert.equal((await rpc("admin_confirm_price", { p_id: sid, p_amount: 5000, p_currency: "JPY" })).status, 200);
    const pi = `pi_ci_${crypto.randomUUID().replace(/-/g, "")}`;
    const pid = psql(`insert into public.payments (submission_id, method, currency, amount, status, snapshot) values ('${sid}', 'card', 'JPY', 5000, 'pending', '{"auto": true}') returning id`).split("\n")[0].trim();
    psql(`select private.attach_intent('${pid}', '${pi}')`);
    assert.equal(psql(`select status from public.submissions where id = '${sid}'`), "awaiting_payment");
    // 同じ請求に 2 回目の決済 ID は付けられない
    assert.throws(() => psql(`select private.attach_intent('${pid}', 'pi_other')`));
    const res = await webhook(evt("payment_intent.succeeded", { id: pi, amount: 5000, amount_received: 5000, currency: "jpy", metadata: { payment_id: pid } }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).result, "applied");
    assert.equal(payOf(pid).s, "paid");
    assert.equal(psql(`select status from public.submissions where id = '${sid}'`), "paid");
    // 再送の画面には「支払い済み」を返す
    assert.equal(JSON.parse(psql(`select private.payment_for_receipt('${r.receipt}')::text`)).mode, "paid");

    const r2 = await (await post(bowing("jp"), { ip: "203.0.113.128" })).json();
    const sid2 = psql(`select id from public.submissions where receipt_no = '${r2.receipt}'`);
    const pi2 = `pi_ci_${crypto.randomUUID().replace(/-/g, "")}`;
    const pid2 = psql(`insert into public.payments (submission_id, method, currency, amount, status, stripe_payment_intent) values ('${sid2}', 'card', 'JPY', 5000, 'pending', '${pi2}') returning id`).split("\n")[0].trim();
    assert.equal(JSON.parse(psql(`select private.payment_for_receipt('${r2.receipt}')::text`)).mode, "card_intent");
    await webhook(evt("payment_intent.canceled", { id: pi2, metadata: {} }));
    assert.equal(payOf(pid2).s, "failed");
  });

  await check("決済の取り消し: 自動の請求で Stripe が失敗した原因を記録に残す", async () => {
    const r = await (await post(bowing("jp"), { ip: "203.0.113.129" })).json();
    const sid = psql(`select id from public.submissions where receipt_no = '${r.receipt}'`);
    const pid = psql(`insert into public.payments (submission_id, method, currency, amount, status, snapshot) values ('${sid}', 'card', 'JPY', 5000, 'pending', '{"auto": true}') returning id`).split("\n")[0].trim();
    psql(`select private.cancel_auto_payment('${pid}', 'Stripe 400: test reason')`);
    const p = payOf(pid);
    assert.equal(p.s, "cancelled");
    assert.match(p.n, /Stripe 400: test reason/);
  });

  await check("payment-config: 本番の鍵・公開可能キーなしならカードは使えない／振込は振込先の有無で決まる", async () => {
    const conf = async () => (await fetch(`${API_URL}/functions/v1/payment-config`, { headers: { Origin: ORIGIN, apikey: ANON_KEY } })).json();
    assert.equal((await fetch(`${API_URL}/functions/v1/payment-config`, { headers: { Origin: "https://evil.example", apikey: ANON_KEY } })).status, 403);
    let c = await conf();
    assert.deepEqual(c.card, { available: false });
    assert.equal(c.bankTransfer.available, false);
    assert.equal((await rpc("admin_set_bank_account", { p_account: { bank_name: "テスト銀行", branch_name: "テスト支店", account_type: "普通", account_number: "0000000", account_holder: "ストラウラ" } })).status, 200);
    c = await conf();
    assert.equal(c.bankTransfer.available, true);
    assert.equal(JSON.stringify(c).includes("テスト銀行"), false, "振込先そのものは返さない");
    assert.equal((await rpc("admin_set_bank_account", { p_account: null })).status, 200);
  });

  await check("決済の設定チェック: 管理人だけ・鍵が使えなくても理由を返す", async () => {
    const call = (token) => fetch(`${API_URL}/functions/v1/admin-checkout`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ action: "health" }) });
    assert.equal((await call(null)).status, 401);
    assert.equal((await call(await signIn("someone@example.com", "someone-pass-123456"))).status, 403);
    const r = await call(await signIn("admin@example.com", "admin-pass-123456"));
    assert.equal(r.status, 200);
    const j = await r.json();
    const byId = Object.fromEntries(j.items.map((i) => [i.id, i]));
    assert.deepEqual(byId.secret_key, { id: "secret_key", status: "ng", detail: "live_blocked" });
    assert.equal(byId.publishable_key.status, "ng");
    assert.equal(byId.webhook_secret.status, "ok");
    assert.equal(byId.bank_info.status, "warn");
    assert.ok(Array.isArray(j.recentFailures));
  });

  await check("返金・追加決済: 管理人以外は拒否、本番の鍵は拒否", async () => {
    const call = (token, body) => fetch(`${API_URL}/functions/v1/admin-checkout`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    const refundBody = { action: "refund", paymentId: crypto.randomUUID(), requestId: crypto.randomUUID() };
    assert.equal((await call(null, refundBody)).status, 401);
    assert.equal((await call(await signIn("someone@example.com", "someone-pass-123456"), refundBody)).status, 403);
    const admin = await signIn("admin@example.com", "admin-pass-123456");
    const r = await call(admin, { action: "additional", submissionId: id, amount: 1000 });
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, "live_key_blocked");
  });

  // ── レッスン予約・生徒管理（2026-11-29）──────────────────────────
  const lessonPost = (body, { key = crypto.randomUUID(), ip = "198.51.100.200" } = {}) =>
    fetch(`${API_URL}/functions/v1/lesson`, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, "Idempotency-Key": key, Origin: ORIGIN, "X-Forwarded-For": ip }, body: JSON.stringify(body) });
  const lessonAdmin = async (body, email = "admin@example.com", pass = "admin-pass-123456") =>
    fetch(`${API_URL}/functions/v1/lesson-admin`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, Authorization: `Bearer ${await signIn(email, pass)}` }, body: JSON.stringify(body) });
  const jstDay = (n) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const reqCount = () => Number(psql("select count(*) from public.lesson_requests"));
  let studentId = null;

  await check("レッスン: 新規登録は承認待ちで保存。必須の検査・二重送信は 1 件", async () => {
    assert.equal((await lessonPost({ action: "register", name: "", email: "x", phone: "1", instrument: "violin", consent: true, candidates: [{ day: jstDay(57), from: "10:00", to: "22:00" }] })).status, 400);
    const key = crypto.randomUUID();
    const body = { action: "register", locale: "ja", name: "山田　花子", email: "hanako@example.com", phone: "090-1234-5678", instrument: "violin", note: "初めてです", consent: true, candidates: [{ day: jstDay(57), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { key, ip: "198.51.100.201" })).status, 200);
    assert.equal((await lessonPost(body, { key, ip: "198.51.100.201" })).status, 200);
    assert.equal(psql("select count(*) from public.students where email = 'hanako@example.com'"), "1");
    const row = JSON.parse(psql("select json_build_object('s', status, 'no', student_no, 'k', name_key, 'd', phone_digits)::text from public.students where email = 'hanako@example.com'"));
    assert.deepEqual(row, { s: "pending", no: null, k: "山田花子", d: "09012345678" });
    studentId = psql("select id from public.students where email = 'hanako@example.com'");
  });

  await check("レッスン: 承認前は照合しない（申請を作らず no_match）", async () => {
    const before = reqCount();
    const r = await lessonPost({ action: "request", locale: "ja", name: "山田花子", digits: "1234", candidates: [{ day: jstDay(3), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.202" });
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: "no_match" });
    assert.equal(reqCount(), before);
  });

  await check("レッスン: 承認で生徒番号 ST-0001 と契約 第1版。管理人以外は承認できない", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    const args = { p_student: studentId, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 500, p_discount_reason: "紹介", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.notEqual((await someone("rpc/admin_lesson_approve_student", { method: "POST", body: JSON.stringify(args) })).status, 200);
    const r = await rpc("admin_lesson_approve_student", args);
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await r.json()).student_no, "ST-0001");
    assert.equal(psql(`select count(*) from public.lesson_contracts where student_id = '${studentId}' and superseded_at is null and version = 1`), "1");
  });

  let reqId = null;
  await check("レッスン: 氏名（空白・全角の違いを吸収）＋中 4 桁で照合 → 回答待ち・希望日ごとに【希望】の予定", async () => {
    const before = reqCount();
    const r = await lessonPost({ action: "request", locale: "ja", name: "山田 花子", digits: "１２３４", candidates: [{ day: jstDay(2), from: "10:00", to: "20:00" }, { day: jstDay(5), from: "12:00", to: "18:00" }, { day: jstDay(7), from: "14:00", to: "20:00" }] }, { ip: "198.51.100.203" });
    assert.deepEqual(await r.json(), { status: "accepted" });
    assert.equal(reqCount(), before + 1);
    const row = JSON.parse(psql("select json_build_object('s', status, 'sid', student_id, 'id', id)::text from public.lesson_requests order by created_at desc limit 1"));
    assert.equal(row.s, "pending");
    assert.equal(row.sid, studentId);
    reqId = row.id;
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${reqId}' and kind = 'tentative' and desired = 'present' and summary = '【希望】山田　花子｜レッスン'`), "3");
  });

  await check("レッスン: 下 4 桁・違う 4 桁・氏名の一部・未入力は no_match（申請を作らない・回数制限に数えない）。ふりがなでも照合", async () => {
    const before = reqCount();
    for (const [name, digits] of [["山田花子", "5678"], ["山田花子", "0000"], ["山田", "1234"], ["", "1234"], ["山田花子", ""], ["山田花子", "123"]]) {
      const r = await lessonPost({ action: "request", name, digits, candidates: [{ day: jstDay(10), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.204" });
      assert.equal(r.status, 400, `${name}/${digits}`);
      assert.deepEqual(await r.json(), { error: "no_match" });
    }
    assert.equal(reqCount(), before);
    // 入力の確認（verify）: 一致すれば ok。生徒の情報は返さない
    const v = await lessonPost({ action: "verify", name: "山田花子", digits: "1234" }, { ip: "198.51.100.204" });
    assert.equal(v.status, 200);
    assert.deepEqual(await v.json(), { status: "ok" });
    assert.equal((await lessonPost({ action: "verify", name: "やまだはなこ", digits: "1234" }, { ip: "198.51.100.204" })).status, 400);
    // ふりがなを登録すると、ひらがな・カタカナどちらでも照合できる
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_kana", { p_id: studentId, p_kana: "やまだ はなこ" })).status));
    assert.equal((await lessonPost({ action: "verify", name: "ヤマダハナコ", digits: "1234" }, { ip: "198.51.100.204" })).status, 200);
    await lessonPost({ action: "request", name: "やまだ　はなこ", digits: "1234", candidates: [{ day: jstDay(10), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.205" });
    assert.equal(psql("select status from public.lesson_requests order by created_at desc limit 1"), "pending");
    assert.equal(reqCount(), before + 1);
  });

  await check("レッスン: 希望日は 1〜5 件・過去と 60 日より先・時間の逆転は拒否", async () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ day: jstDay(i + 1), from: "10:00", to: "20:00" }));
    assert.equal((await lessonPost({ action: "request", name: "山田花子", digits: "5678", candidates: six }, { ip: "198.51.100.206" })).status, 400);
    assert.equal((await lessonPost({ action: "request", name: "山田花子", digits: "5678", candidates: [{ day: jstDay(-1), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.206" })).status, 400);
    assert.equal((await lessonPost({ action: "request", name: "山田花子", digits: "5678", candidates: [{ day: jstDay(61), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.206" })).status, 400);
    assert.equal((await lessonPost({ action: "request", name: "山田花子", digits: "5678", candidates: [{ day: jstDay(3), from: "18:00", to: "10:00" }] }, { ip: "198.51.100.206" })).status, 400);
  });

  await check("レッスン: 公開の API から生徒・申請を読めない（anon）", async () => {
    for (const t of ["students", "lesson_requests", "lesson_contracts", "email_notifications", "calendar_events"]) {
      const r = await fetch(`${API_URL}/rest/v1/${t}?select=*`, { headers: { apikey: ANON_KEY } });
      const body = await r.text();
      assert.ok(r.status !== 200 || body === "[]", `${t}: ${body.slice(0, 60)}`);
    }
  });

  await check("レッスン: 確定は希望時間帯の中だけ。確定で仮の予定は消し、確定の予定 1 件・予約済み金額（単価−割引）", async () => {
    assert.equal((await lessonAdmin({ action: "confirm", requestId: reqId, requestKey: crypto.randomUUID(), day: jstDay(5), start: "17:30" })).status, 409); // 12:00〜18:00 に 60 分が収まらない
    assert.equal((await lessonAdmin({ action: "confirm", requestId: reqId, requestKey: crypto.randomUUID(), day: jstDay(5), start: "13:00" }, "someone@example.com", "someone-pass-123456")).status, 403);
    const pv = await (await lessonAdmin({ action: "preview", requestId: reqId, kind: "confirm", day: jstDay(5), start: "13:00" })).json();
    assert.equal(pv.subject, "【STRAURA】レッスン日時確定のお知らせ");
    assert.match(pv.body, /^山田　花子さま\n\nご希望の日程から/);
    assert.match(pv.body, /日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。/);
    assert.match(pv.body, /13:00〜14:00/);
    assert.match(pv.body, /【レッスン内容】ヴァイオリンレッスン（60分）\n【料金】5,500円\n/); // 単価 6,000 − 割引 500
    assert.equal(pv.mailReady, false);
    const key = crypto.randomUUID();
    const r = await lessonAdmin({ action: "confirm", requestId: reqId, requestKey: key, day: jstDay(5), start: "13:00" });
    assert.equal(r.status, 200, await r.clone().text());
    const j = await r.json();
    assert.equal(j.mail.status, "manual"); // 送信元が未設定（CI）。操作は実行され、文面は「メールアプリで送る分」として残る
    // 管理人が「送ったので記録する」。管理人以外は不可・二度目は不可
    const someoneM = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someoneM("rpc/admin_mark_mail_sent", { method: "POST", body: JSON.stringify({ p_id: j.mail.id }) })).status, 204);
    assert.ok([200, 204].includes((await rpc("admin_mark_mail_sent", { p_id: j.mail.id })).status));
    assert.equal(psql(`select status || ':' || provider_id from public.email_notifications where id = '${j.mail.id}'`), "sent:manual");
    assert.ok(![200, 204].includes((await rpc("admin_mark_mail_sent", { p_id: j.mail.id })).status));
    // 同じ操作の送り直し: 予約もメールも増えない
    assert.equal((await lessonAdmin({ action: "confirm", requestId: reqId, requestKey: key, day: jstDay(5), start: "13:00" })).status, 200);
    assert.equal(psql(`select count(*) from public.lesson_bookings where request_id = '${reqId}'`), "1");
    assert.equal(psql(`select count(*) from public.email_notifications where request_id = '${reqId}'`), "1");
    assert.equal(psql(`select booked_amount from public.lesson_bookings where request_id = '${reqId}'`), "5500");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${reqId}' and kind = 'tentative' and desired = 'present'`), "0");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${reqId}' and kind = 'confirmed' and desired = 'present' and summary = '【確定】山田　花子｜ヴァイオリンレッスン'`), "1");
    assert.equal(psql(`select status from public.lesson_requests where id = '${reqId}'`), "confirmed");
  });

  await check("レッスン: 再調整 → 仮の予定を消す・申し直しは元の申請につながる", async () => {
    const r2 = psql("select id from public.lesson_requests where status = 'pending' order by created_at desc limit 1");
    const res = await lessonAdmin({ action: "reschedule", requestId: r2, requestKey: crypto.randomUUID() });
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(psql(`select status from public.lesson_requests where id = '${r2}'`), "reschedule");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${r2}' and desired = 'present'`), "0");
    assert.equal(psql(`select subject from public.email_notifications where request_id = '${r2}'`), "【STRAURA】レッスン日程の再調整について");
    await lessonPost({ action: "request", name: "山田花子", digits: "1234", candidates: [{ day: jstDay(12), from: "10:00", to: "20:00" }] }, { ip: "198.51.100.207" });
    assert.equal(psql("select parent_request_id from public.lesson_requests order by created_at desc limit 1"), r2);
    assert.equal(psql(`select status from public.lesson_requests where id = '${r2}'`), "closed");
  });

  await check("レッスン: 月額の契約は予約ごとに金額を計上しない・契約の変更は新しい版（履歴が残る）", async () => {
    const r = await rpc("admin_lesson_save_contract", { p_student: studentId, p_plan: "monthly", p_unit_price: null, p_monthly_fee: 20000, p_discount: 0, p_discount_reason: "", p_minutes: 45, p_monthly_count: 3, p_ticket_count: null, p_start: jstDay(0), p_note: "" });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal(psql(`select count(*) from public.lesson_contracts where student_id = '${studentId}'`), "2");
    assert.equal(psql(`select version from public.lesson_contracts where student_id = '${studentId}' and superseded_at is null`), "2");
    const r3 = psql("select id from public.lesson_requests where status = 'pending' order by created_at desc limit 1");
    const res = await lessonAdmin({ action: "confirm", requestId: r3, requestKey: crypto.randomUUID(), day: jstDay(12), start: "19:15" });
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(psql(`select booked_amount || '/' || extract(epoch from ends_at - starts_at)::int / 60 from public.lesson_bookings where request_id = '${r3}'`), "0/45");
  });

  await check("レッスン: 実施済み・取り消し（確定の予定を消す）", async () => {
    assert.equal((await rpc("admin_lesson_mark_held", { p_request: reqId })).status, 200);
    assert.equal(psql(`select status from public.lesson_bookings where request_id = '${reqId}'`), "held");
    const r3 = psql("select id from public.lesson_requests where status = 'confirmed' order by created_at desc limit 1");
    // 先生からのリスケ: 日時だけ動かす（長さは同じ）。確定の予定も同じ行が動く。お知らせに変更前・変更後
    const pv = await (await lessonAdmin({ action: "preview", requestId: r3, kind: "move", day: jstDay(14), start: "10:00" })).json();
    assert.equal(pv.subject, "【STRAURA】レッスン日時変更のお知らせ");
    assert.match(pv.body, /【変更前】/);
    assert.match(pv.body, /10:00〜10:45/);
    const mv = await lessonAdmin({ action: "move", requestId: r3, requestKey: crypto.randomUUID(), day: jstDay(14), start: "10:00" });
    assert.equal(mv.status, 200, await mv.clone().text());
    assert.equal((await mv.json()).mail.status, "manual");
    assert.equal(psql(`select to_char(starts_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') || '/' || extract(epoch from ends_at - starts_at)::int / 60 from public.lesson_bookings where request_id = '${r3}'`), `${jstDay(14)} 10:00/45`);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${r3}' and kind = 'confirmed' and desired = 'present' and sync_status = 'pending' and to_char(starts_at at time zone 'Asia/Tokyo', 'HH24:MI') = '10:00'`), "1");
    assert.equal(psql(`select count(*) from public.lesson_activities where request_id = '${r3}' and kind = 'moved'`), "1");
    // 管理人以外は動かせない
    assert.equal((await lessonAdmin({ action: "move", requestId: r3, requestKey: crypto.randomUUID(), day: jstDay(15), start: "10:00" }, "someone@example.com", "someone-pass-123456")).status, 403);
    // 取り消し: 理由とキャンセル料（その都度選ぶ）を記録し、お知らせに「1 回分」
    const cpv = await (await lessonAdmin({ action: "preview", requestId: r3, kind: "cancel", charge: true })).json();
    assert.match(cpv.body, /日付けが当日となってからのキャンセルのため、今回は1回分として扱わせていただきます。/);
    const res = await lessonAdmin({ action: "cancel", requestId: r3, requestKey: crypto.randomUUID(), charge: true, reason: "student" });
    assert.equal(res.status, 200, await res.clone().text());
    assert.equal(psql(`select status || ':' || cancel_charged || ':' || cancel_reason from public.lesson_bookings where request_id = '${r3}'`), "cancelled:true:student");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${r3}' and desired = 'present'`), "0");
    assert.match(psql(`select note from public.lesson_activities where request_id = '${r3}' and kind = 'cancelled'`), /生徒の都合.*キャンセル料あり/);
    // 取り消したレッスンは動かせない
    assert.equal((await lessonAdmin({ action: "move", requestId: r3, requestKey: crypto.randomUUID(), day: jstDay(15), start: "10:00" })).status, 409);
  });

  await check("レッスン: 重なる日時・提供時間（10:00〜22:00）の外には確定・変更できない", async () => {
    const mk = async (ip) => {
      await lessonPost({ action: "request", name: "山田花子", digits: "1234", candidates: [{ day: jstDay(20), from: "10:00", to: "22:00" }] }, { ip });
      return psql("select id from public.lesson_requests where status = 'pending' order by created_at desc limit 1");
    };
    const a = await mk("198.51.100.210");
    assert.equal((await lessonAdmin({ action: "confirm", requestId: a, requestKey: crypto.randomUUID(), day: jstDay(20), start: "10:00" })).status, 200);
    const b = await mk("198.51.100.211");
    const clash = await lessonAdmin({ action: "confirm", requestId: b, requestKey: crypto.randomUUID(), day: jstDay(20), start: "10:30" });
    assert.equal(clash.status, 409);
    assert.equal((await clash.json()).error, "overlap");
    const late = await lessonAdmin({ action: "confirm", requestId: b, requestKey: crypto.randomUUID(), day: jstDay(20), start: "21:30" });
    assert.equal(late.status, 409);
    assert.equal((await late.json()).error, "out_of_hours");
    assert.equal((await lessonAdmin({ action: "confirm", requestId: b, requestKey: crypto.randomUUID(), day: jstDay(20), start: "11:00" })).status, 200);
    const mv = await lessonAdmin({ action: "move", requestId: b, requestKey: crypto.randomUUID(), day: jstDay(20), start: "10:15" });
    assert.equal(mv.status, 409);
    assert.equal((await mv.json()).error, "overlap");
    assert.equal(psql(`select to_char(starts_at at time zone 'Asia/Tokyo', 'HH24:MI') from public.lesson_bookings where request_id = '${b}'`), "11:00");
  });

  await check("レッスン: 予約申請の削除（ソフトデリート）。これからの確定レッスンは取り消し・予定は消す・一覧とやることから外れる。管理人だけ", async () => {
    const a = psql(`select r.id from public.lesson_requests r join public.lesson_bookings b on b.request_id = r.id where b.status = 'booked' and to_char(b.starts_at at time zone 'Asia/Tokyo', 'HH24:MI') = '10:00' and r.deleted_at is null order by r.created_at desc limit 1`);
    const imp = await (await rpc("admin_delete_impact", { p_kind: "request", p_id: a })).json();
    assert.equal(imp.length, 1);
    const someoneD = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someoneD("rpc/admin_lesson_delete_request", { method: "POST", body: JSON.stringify({ p_id: a }) })).status, 200);
    const r = await rpc("admin_lesson_delete_request", { p_id: a });
    assert.equal(r.status, 200, await r.clone().text());
    assert.deepEqual(await r.json(), { cancelled: 1 });
    assert.equal(psql(`select status || ':' || booked_amount from public.lesson_bookings where request_id = '${a}'`), "cancelled:0");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${a}' and desired = 'present'`), "0");
    assert.equal(psql(`select count(*) from public.email_notifications where request_id = '${a}' and kind = 'cancel'`), "0"); // メールは送らない
    // 管理画面から見えない（一覧・詳細）。やることにも出ない。操作もできない
    const list = await (await rpc("admin_next_actions", {})).json();
    assert.ok(!list.some((x) => x.path.includes(a)));
    const admin = asUser(await signIn("admin@example.com", "admin-pass-123456"));
    assert.equal(await (await admin(`lesson_requests?select=id&id=eq.${a}`)).text(), "[]");
    assert.equal((await lessonAdmin({ action: "move", requestId: a, requestKey: crypto.randomUUID(), day: jstDay(21), start: "10:00" })).status, 404);
    // 二度目は見つからない
    assert.notEqual((await rpc("admin_lesson_delete_request", { p_id: a })).status, 200);
    // 確定していない申請もそのまま消せる（LR-… の予約申請が消せなかった問題）
    await lessonPost({ action: "request", name: "山田花子", digits: "1234", candidates: [{ day: jstDay(22), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.212" });
    const p = psql("select id from public.lesson_requests where status = 'pending' and deleted_at is null order by created_at desc limit 1");
    assert.equal((await rpc("admin_lesson_delete_request", { p_id: p })).status, 200);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${p}' and desired = 'present'`), "0");
    // 回答待ちの申請を 1 件残す（やることに出ることを後で確かめる）。削除した申請はやることに出ない
    await lessonPost({ action: "request", name: "山田花子", digits: "1234", candidates: [{ day: jstDay(23), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.213" });
    const list2 = await (await rpc("admin_next_actions", {})).json();
    assert.ok(list2.some((x) => x.code === "lesson_request_new"));
    assert.ok(!list2.some((x) => x.path.includes(p)));
  });

  await check("領収書: 発行者が未登録なら作れない・登録は屋号・氏名・住所が必須・二重発行しない・無効にしても番号は残る", async () => {
    const args = { p_student: studentId, p_payer: "山田　花子 様", p_amount: 20000, p_description: "12月分レッスン代として", p_issued_on: jstDay(0), p_paid_on: null, p_paid_method: "transfer", p_booking_ids: [], p_request_id: crypto.randomUUID() };
    const miss = await rpc("admin_create_receipt", args);
    assert.notEqual(miss.status, 200);
    assert.match(await miss.text(), /issuer_missing/);
    assert.notEqual((await rpc("admin_set_receipt_issuer", { p_issuer: { name: "STRAURA", owner: "", address: "" } })).status, 200);
    assert.equal((await rpc("admin_set_receipt_issuer", { p_issuer: { name: "STRAURA", owner: "テスト 運営者", address: "東京都テスト区1-1" } })).status, 200);
    const someoneR = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someoneR("rpc/admin_create_receipt", { method: "POST", body: JSON.stringify(args) })).status, 200);
    const a = await (await rpc("admin_create_receipt", args)).json();
    const b = await (await rpc("admin_create_receipt", args)).json();
    assert.equal(a.id, b.id);
    assert.match(a.receipt_no, /^R\d{4}-\d{4}$/);
    assert.equal(a.issuer.owner, "テスト 運営者");
    assert.equal(psql(`select count(*) from public.lesson_receipts where student_id = '${studentId}'`), "1");
    // 発行者の登録をあとで変えても、出した領収書の発行者は変わらない
    await rpc("admin_set_receipt_issuer", { p_issuer: { name: "STRAURA", owner: "別の名前", address: "東京都テスト区1-1" } });
    assert.equal(psql(`select issuer ->> 'owner' from public.lesson_receipts where id = '${a.id}'`), "テスト 運営者");
    const v = await (await rpc("admin_void_receipt", { p_id: a.id, p_reason: "金額の誤り" })).json();
    assert.ok(v.voided_at);
    assert.equal(psql(`select count(*) from public.lesson_receipts where receipt_no = '${a.receipt_no}'`), "1");
    const anon = await fetch(`${API_URL}/rest/v1/lesson_receipts?select=*`, { headers: { apikey: ANON_KEY } });
    const body = await anon.text();
    assert.ok(anon.status !== 200 || body === "[]", body.slice(0, 60));
  });

  // ── テスト送信（2026-11-30）。合言葉つきの送信だけ「テスト」の印が付き、ボタンで消せる ──
  const TEST_TOKEN = "ci-test-token-0123456789abcdef";
  const testPost = (fn, body, token = TEST_TOKEN) =>
    fetch(`${API_URL}/functions/v1/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, "Idempotency-Key": crypto.randomUUID(), Origin: ORIGIN, "X-Forwarded-For": "198.51.100.250", "x-sonaria-test": token }, body: JSON.stringify(body) });

  await check("レッスン: 生徒の削除。予約申請も削除・これからの確定レッスンは取り消し。領収書は残る", async () => {
    const body = { action: "register", locale: "ja", name: "佐藤 次郎", kana: "さとう じろう", email: "jiro@example.com", phone: "080-5555-6666", instrument: "cello", consent: true, candidates: [{ day: jstDay(55), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { ip: "198.51.100.220" })).status, 200);
    const sid = psql("select id from public.students where email = 'jiro@example.com'");
    assert.equal(psql(`select name_kana from public.students where id = '${sid}'`), "さとう じろう");
    const args = { p_student: sid, p_plan: "single", p_unit_price: 5000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    // ふりがな（カタカナ）＋中 4 桁で照合
    await lessonPost({ action: "request", name: "サトウジロウ", digits: "5555", candidates: [{ day: jstDay(25), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.221" });
    const rq = psql(`select id from public.lesson_requests where student_id = '${sid}' order by created_at desc limit 1`);
    assert.equal((await lessonAdmin({ action: "confirm", requestId: rq, requestKey: crypto.randomUUID(), day: jstDay(25), start: "15:00" })).status, 200);
    const rc = await rpc("admin_create_receipt", { p_student: sid, p_payer: "佐藤 次郎 様", p_amount: 5000, p_description: "レッスン代として", p_issued_on: jstDay(0), p_paid_on: null, p_paid_method: "cash", p_booking_ids: [], p_request_id: crypto.randomUUID() });
    assert.equal(rc.status, 200, await rc.clone().text());
    assert.equal((await (await rpc("admin_delete_impact", { p_kind: "student", p_id: sid })).json()).length, 1);
    const d = await rpc("admin_lesson_delete_student", { p_id: sid });
    assert.equal(d.status, 200, await d.clone().text());
    assert.deepEqual(await d.json(), { cancelled: 1 });
    assert.equal(psql(`select status from public.lesson_bookings where request_id = '${rq}'`), "cancelled");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${rq}' and desired = 'present'`), "0");
    assert.equal(psql(`select count(*) from public.lesson_requests where student_id = '${sid}' and deleted_at is null`), "0");
    assert.equal(psql(`select count(*) from public.lesson_receipts where student_id = '${sid}'`), "1");
    const admin = asUser(await signIn("admin@example.com", "admin-pass-123456"));
    assert.equal(await (await admin(`students?select=id&id=eq.${sid}`)).text(), "[]");
    // 削除した生徒では予約できない
    const r = await lessonPost({ action: "request", name: "佐藤次郎", digits: "5555", candidates: [{ day: jstDay(26), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.222" });
    assert.equal(r.status, 400);
  });

  await check("レッスン: 新規の生徒の初回は 1,000 円・2 回目から契約の値段。確定のメールにレッスン場所（自宅／その他）。その他は覚える", async () => {
    const body = { action: "register", locale: "ja", name: "鈴木 三郎", kana: "すずき さぶろう", email: "saburo@example.com", phone: "070-7777-8888", instrument: "violin", studentType: "new", consent: true, candidates: [{ day: jstDay(56), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { ip: "198.51.100.230" })).status, 200);
    const sid = psql("select id from public.students where email = 'saburo@example.com'");
    assert.equal(psql(`select student_type from public.students where id = '${sid}'`), "new");
    // 新規／既存は管理人が直せる。決まった値だけ
    assert.ok(![200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "trial" })).status));
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "new" })).status));
    const args = { p_student: sid, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    // 自宅のレッスン場所（管理画面の設定。管理人だけ）
    const someoneH = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someoneH("rpc/admin_set_lesson_home", { method: "POST", body: JSON.stringify({ p_text: "x" }) })).status, 200);
    assert.equal((await rpc("admin_set_lesson_home", { p_text: "テスト教室\n東京都テスト区1-2-3" })).status, 200);
    // 1 回目: 自宅 → 初回 1,000 円
    await lessonPost({ action: "request", name: "鈴木三郎", digits: "7777", candidates: [{ day: jstDay(30), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.231" });
    const q1 = psql(`select id from public.lesson_requests where student_id = '${sid}' order by created_at desc limit 1`);
    const pv = await (await lessonAdmin({ action: "preview", requestId: q1, kind: "confirm", day: jstDay(30), start: "15:00", place: { kind: "home" } })).json();
    assert.match(pv.body, /【レッスン場所】テスト教室\n東京都テスト区1-2-3\n【料金】1,000円（初回）/);
    // 自宅で確定するときは、住所を署名の下に重ねない
    assert.match(pv.body, /STRAURA$/);
    const c1 = await lessonAdmin({ action: "confirm", requestId: q1, requestKey: crypto.randomUUID(), day: jstDay(30), start: "15:00", place: { kind: "home" } });
    assert.equal(c1.status, 200, await c1.clone().text());
    assert.equal(psql(`select booked_amount || '/' || first_lesson || '/' || place_kind from public.lesson_bookings where request_id = '${q1}'`), "1000/true/home");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q1}' and kind = 'confirmed' and summary = '【確定】鈴木 三郎｜ヴァイオリンレッスン（初回）'`), "1");
    // 2 回目: その他の場所 → 契約の値段。打った場所は覚える
    await lessonPost({ action: "request", name: "鈴木三郎", digits: "7777", candidates: [{ day: jstDay(32), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.232" });
    const q2 = psql(`select id from public.lesson_requests where student_id = '${sid}' order by created_at desc limit 1`);
    const pv2 = await (await lessonAdmin({ action: "preview", requestId: q2, kind: "confirm", day: jstDay(32), start: "15:00", place: { kind: "other", text: "テスト会館 第1練習室" } })).json();
    assert.match(pv2.body, /【レッスン場所】テスト会館 第1練習室\n【料金】6,000円\n/);
    const c2 = await lessonAdmin({ action: "confirm", requestId: q2, requestKey: crypto.randomUUID(), day: jstDay(32), start: "15:00", place: { kind: "other", text: "テスト会館 第1練習室" } });
    assert.equal(c2.status, 200, await c2.clone().text());
    assert.equal(psql(`select booked_amount || '/' || first_lesson || '/' || place_kind || '/' || place_text from public.lesson_bookings where request_id = '${q2}'`), "6000/false/other/テスト会館 第1練習室");
    assert.equal(psql("select use_count || '/' || hidden from public.lesson_places where label = 'テスト会館 第1練習室'"), "1/false");
    // 覚えた場所は管理人だけが読める・一覧から外せる
    assert.equal(await (await fetch(`${API_URL}/rest/v1/lesson_places?select=*`, { headers: { apikey: ANON_KEY } })).text().then((t) => (t.startsWith("[") ? t : "[]")), "[]");
    const admin = asUser(await signIn("admin@example.com", "admin-pass-123456"));
    const places = await (await admin("lesson_places?select=id,label&hidden=eq.false")).json();
    assert.equal(places.length, 1);
    assert.ok([200, 204].includes((await rpc("admin_lesson_hide_place", { p_id: places[0].id })).status));
    assert.equal(psql("select hidden from public.lesson_places where label = 'テスト会館 第1練習室'"), "t");
    // 生徒登録への返事の文例（管理人だけ。長さの上限）
    assert.equal((await rpc("admin_set_lesson_welcome", { p_subject: "件名", p_body: "○○ ○○○さま\n本文" })).status, 200);
    assert.deepEqual(await (await rpc("admin_get_lesson_welcome", {})).json(), { subject: "件名", body: "○○ ○○○さま\n本文" });
    assert.notEqual((await someoneH("rpc/admin_get_lesson_welcome", { method: "POST", body: "{}" })).status, 200);
    assert.notEqual((await rpc("admin_set_lesson_welcome", { p_subject: "", p_body: "あ".repeat(4001) })).status, 200);
  });

  await check("レッスン: 生徒登録と一緒に希望日を送る → 承認待ちの生徒の申請。承認してから確定。メールの署名の下に住所。生徒ごとの場所（出張）を覚える", async () => {
    const key = crypto.randomUUID();
    const body = { action: "register", locale: "ja", name: "高橋 四郎", kana: "たかはし しろう", email: "shiro@example.com", phone: "080-4444-9999", instrument: "violin", studentType: "new", consent: true, candidates: [{ day: jstDay(40), from: "10:00", to: "22:00" }, { day: jstDay(41), from: "13:00", to: "18:00" }] };
    // 希望日の形式違いは登録ごと受け付けない
    assert.equal((await lessonPost({ ...body, candidates: [{ day: jstDay(-1), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.240" })).status, 400);
    assert.equal(psql("select count(*) from public.students where email = 'shiro@example.com'"), "0");
    assert.equal((await lessonPost(body, { key, ip: "198.51.100.241" })).status, 200);
    assert.equal((await lessonPost(body, { key, ip: "198.51.100.241" })).status, 200); // 送り直しで増えない
    const sid = psql("select id from public.students where email = 'shiro@example.com'");
    assert.equal(psql(`select status from public.students where id = '${sid}'`), "pending");
    assert.equal(psql(`select count(*) from public.lesson_requests where student_id = '${sid}'`), "1");
    const q = psql(`select id from public.lesson_requests where student_id = '${sid}'`);
    assert.equal(psql(`select status || '/' || entered_digits || '/' || (select count(*) from public.lesson_candidates c where c.request_id = r.id) from public.lesson_requests r where r.id = '${q}'`), "pending/4444/2");
    // 承認前の人の希望日はカレンダーに入れない（承認したときに【希望】の予定になる）
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}'`), "0");
    // 承認前は契約が無いので確定できない → 承認してから確定
    assert.equal((await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(40), start: "15:00", place: { kind: "home" } })).status, 409);
    const args = { p_student: sid, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}' and kind = 'tentative' and desired = 'present' and summary = '【希望】高橋 四郎｜レッスン'`), "2");
    // 生徒ごとの場所（出張）。管理人だけ・出張先は覚える
    assert.ok(![200, 204].includes((await rpc("admin_lesson_set_student_place", { p_id: sid, p_kind: "other", p_text: "" })).status));
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_place", { p_id: sid, p_kind: "other", p_text: "高橋さんのお宅" })).status));
    assert.equal(psql(`select place_kind || '/' || place_text from public.students where id = '${sid}'`), "other/高橋さんのお宅");
    assert.equal(psql("select count(*) from public.lesson_places where label = '高橋さんのお宅'"), "1");
    const pv = await (await lessonAdmin({ action: "preview", requestId: q, kind: "confirm", day: jstDay(40), start: "15:00", place: { kind: "other", text: "高橋さんのお宅" } })).json();
    assert.match(pv.body, /【レッスン場所】高橋さんのお宅\n【料金】1,000円（初回）/);
    assert.match(pv.body, /\n\nSTRAURA\nテスト教室\n東京都テスト区1-2-3$/);
    const c = await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(40), start: "15:00", place: { kind: "other", text: "高橋さんのお宅" } });
    assert.equal(c.status, 200, await c.clone().text());
    assert.equal(psql(`select booked_amount || '/' || first_lesson from public.lesson_bookings where request_id = '${q}'`), "1000/true");
    // 確定済みの送り直しでは、覚えた場所の回数を増やさない
    const before = psql("select use_count from public.lesson_places where label = '高橋さんのお宅'");
    assert.equal((await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(40), start: "15:00", place: { kind: "other", text: "高橋さんのお宅" } })).status, 200);
    assert.equal(psql("select use_count from public.lesson_places where label = '高橋さんのお宅'"), before);
  });

  await check("レッスン: 希望日の無い登録は受付で断る（2026-12-22）。同じ送信で希望日を付けて送り直すと登録と申請ができる。却下すると回答待ちの申請を閉じる", async () => {
    const key = crypto.randomUUID();
    const base = { action: "register", locale: "ja", name: "中村 五郎", kana: "なかむら ごろう", email: "goro@example.com", phone: "090-5555-1212", instrument: "cello", studentType: "existing", consent: true };
    for (const candidates of [undefined, []]) {
      const r = await lessonPost(candidates ? { ...base, candidates } : base, { key, ip: "198.51.100.250" });
      assert.equal(r.status, 400);
      assert.deepEqual(await r.json(), { error: "invalid", errors: ["candidates:no_candidates"] });
    }
    assert.equal(psql("select count(*) from public.students where email = 'goro@example.com'"), "0");
    const withDates = { ...base, candidates: [{ day: jstDay(45), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(withDates, { key, ip: "198.51.100.250" })).status, 200);
    assert.equal((await lessonPost(withDates, { key, ip: "198.51.100.250" })).status, 200);
    const sid = psql("select id from public.students where email = 'goro@example.com'");
    assert.equal(psql(`select count(*) from public.lesson_requests where student_id = '${sid}'`), "1");
    assert.equal(psql("select count(*) from public.students where email = 'goro@example.com'"), "1");
    assert.equal([200, 204].includes((await rpc("admin_lesson_set_student_status", { p_student: sid, p_status: "rejected", p_note: null })).status), true);
    assert.equal(psql(`select status from public.lesson_requests where student_id = '${sid}'`), "closed");
    assert.equal(psql(`select count(*) from public.calendar_events e join public.lesson_requests r on r.id = e.request_id where r.student_id = '${sid}'`), "0");
  });

  await check("レッスン: メールの設定で保存した文例で確定のメールを作る。空で保存すると標準に戻る。管理人だけ（2026-12-21）", async () => {
    const someoneT = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someoneT("rpc/admin_set_lesson_mail_template", { method: "POST", body: JSON.stringify({ p_kind: "confirm", p_subject: "x", p_body: "x" }) })).status, 200);
    assert.ok(![200, 204].includes((await rpc("admin_set_lesson_mail_template", { p_kind: "trial", p_subject: "x", p_body: "x" })).status));
    // 件名だけで本文の空な文例は保存しない
    assert.ok(![200, 204].includes((await rpc("admin_set_lesson_mail_template", { p_kind: "confirm", p_subject: "x", p_body: "  " })).status));
    assert.equal((await rpc("admin_set_lesson_mail_template", { p_kind: "confirm", p_subject: "【STRAURA】{お名前}さま 確定", p_body: "{お名前}さま\n{日時}\n【料金】{料金}\n持ち物: 楽譜\n\n{署名}" })).status, 200);
    assert.deepEqual(Object.keys(await (await rpc("admin_get_lesson_mail_templates", {})).json()), ["confirm"]);
    // 回答待ちの申請を 1 つ作って確定の前の確認を見る
    const body = { action: "register", locale: "ja", name: "加藤 七子", kana: "かとう ななこ", email: "nanako@example.com", phone: "080-7777-1414", instrument: "violin", studentType: "new", consent: true, candidates: [{ day: jstDay(50), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { ip: "198.51.100.251" })).status, 200);
    const sid = psql("select id from public.students where email = 'nanako@example.com'");
    const args = { p_student: sid, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    const q = psql(`select id from public.lesson_requests where student_id = '${sid}'`);
    const pv = await (await lessonAdmin({ action: "preview", requestId: q, kind: "confirm", day: jstDay(50), start: "15:00", place: { kind: "other", text: "加藤さんのお宅" } })).json();
    assert.equal(pv.subject, "【STRAURA】加藤 七子さま 確定");
    assert.match(pv.body, /^加藤 七子さま\n\d{4}年\d+月\d+日（.） 15:00〜16:00\n【料金】1,000円（初回）\n持ち物: 楽譜\n\nSTRAURA/);
    // 空で保存すると標準の文例に戻る
    assert.equal((await rpc("admin_set_lesson_mail_template", { p_kind: "confirm", p_subject: "", p_body: "" })).status, 200);
    assert.deepEqual(await (await rpc("admin_get_lesson_mail_templates", {})).json(), {});
    const pv2 = await (await lessonAdmin({ action: "preview", requestId: q, kind: "confirm", day: jstDay(50), start: "15:00", place: { kind: "other", text: "加藤さんのお宅" } })).json();
    assert.match(pv2.body, /ご希望の日程から、レッスンの日時が決まりましたのでお知らせします。/);
  });

  // ── 生徒がリンクから取り消し・日程の変更の依頼（2026-12-21）───────────────────
  const managePost = (body, opts = {}) => lessonPost(body, { ip: "198.51.100.252", ...opts });
  let manageStudent = null;
  let manageToken = null;
  let manageBooking = null;
  await check("レッスン: 確定のメールに管理ページのリンク。合言葉で予約を読める（連絡先・料金は返さない）。間違った合言葉は同じ not_found", async () => {
    const body = { action: "register", locale: "ja", name: "伊藤 八郎", kana: "いとう はちろう", email: "hachiro@example.com", phone: "080-8888-2323", instrument: "violin", studentType: "new", consent: true, candidates: [{ day: jstDay(52), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { ip: "198.51.100.253" })).status, 200);
    manageStudent = psql("select id from public.students where email = 'hachiro@example.com'");
    const args = { p_student: manageStudent, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    const q = psql(`select id from public.lesson_requests where student_id = '${manageStudent}'`);
    // 確定する前の確認では合言葉がまだ無いので、仮の文
    const pv = await (await lessonAdmin({ action: "preview", requestId: q, kind: "confirm", day: jstDay(52), start: "15:00", place: { kind: "other", text: "伊藤さんのお宅" } })).json();
    assert.match(pv.body, /日程の変更・キャンセルはこちらから：\n（確定すると、ここに変更・キャンセルのリンクが入ります）\n/);
    // 管理人が直した文面（仮の文を含む）で送っても、仮の文は本物のリンクになる
    const c = await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(52), start: "15:00", place: { kind: "other", text: "伊藤さんのお宅" }, subject: pv.subject, body: pv.body });
    assert.equal(c.status, 200, await c.clone().text());
    manageBooking = psql(`select id from public.lesson_bookings where request_id = '${q}'`);
    manageToken = psql(`select manage_token from public.lesson_bookings where id = '${manageBooking}'`);
    const mail = psql(`select body from public.email_notifications where request_id = '${q}' and kind = 'confirm'`);
    assert.ok(mail.includes(`/ja/lessons/manage/?t=${manageToken}`), mail);
    assert.ok(!mail.includes("確定すると、ここに"), mail);
    const j = await (await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(52), start: "15:00" })).json();
    assert.ok(j.sent?.body?.includes(manageToken));
    // 読む
    const g = await managePost({ action: "manage_get", token: manageToken });
    assert.equal(g.status, 200);
    const gj = await g.json();
    assert.equal(gj.lesson.state, "booked");
    assert.equal(gj.lesson.name, "伊藤 八郎");
    assert.equal(gj.lesson.lessonDay, false);
    assert.equal(gj.lesson.changePending, false);
    assert.equal(gj.lesson.minutes, 60);
    const raw = JSON.stringify(gj);
    for (const leak of ["hachiro@example.com", "8888", "6000", "1000", manageBooking]) assert.ok(!raw.includes(leak), leak);
    // 間違った合言葉（知らない UUID・形の違うもの・空）は、どれも同じ not_found
    for (const token of [crypto.randomUUID(), "not-a-token", "", manageToken.slice(0, 30)]) {
      const r = await managePost({ action: "manage_get", token });
      assert.equal(r.status, 404, token);
      assert.deepEqual(await r.json(), { error: "not_found" });
    }
  });

  await check("レッスン: リンクから変更の依頼 → 回答待ちの申請（元の予約は残る）。出し直すと前の依頼は閉じる。管理人の確定で元の予約は取り消し・初回を引き継ぎ・日時の変更のお知らせ", async () => {
    const before = psql(`select count(*) from public.lesson_requests where replaces_booking = '${manageBooking}'`);
    assert.equal(before, "0");
    // 希望日の形が違えば受け付けない
    assert.equal((await managePost({ action: "manage_change", token: manageToken, candidates: [{ day: jstDay(-1), from: "10:00", to: "22:00" }] })).status, 400);
    const key1 = crypto.randomUUID();
    const r1 = await managePost({ action: "manage_change", token: manageToken, candidates: [{ day: jstDay(53), from: "10:00", to: "18:00" }] }, { key: key1 });
    assert.equal(r1.status, 200, await r1.clone().text());
    assert.deepEqual(await r1.json(), { status: "accepted" });
    // 同じ送信の送り直しで増えない
    assert.equal((await managePost({ action: "manage_change", token: manageToken, candidates: [{ day: jstDay(53), from: "10:00", to: "18:00" }] }, { key: key1 })).status, 200);
    assert.equal(psql(`select count(*) from public.lesson_requests where replaces_booking = '${manageBooking}'`), "1");
    const first = psql(`select id from public.lesson_requests where replaces_booking = '${manageBooking}'`);
    assert.equal(psql(`select status || '/' || student_id from public.lesson_requests where id = '${first}'`), `pending/${manageStudent}`);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${first}' and kind = 'tentative' and desired = 'present'`), "1");
    // 管理人への通知は「変更の依頼」。通知・記録に合言葉を出さない
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${first}' and code = 'lesson_change_new'`), "1");
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where path like '%${manageToken}%' or coalesce(ref, '') like '%${manageToken}%'`), "0");
    assert.equal(psql(`select count(*) from public.lesson_activities where data::text like '%${manageToken}%' or coalesce(note, '') like '%${manageToken}%'`), "0");
    assert.equal((await (await managePost({ action: "manage_get", token: manageToken })).json()).lesson.changePending, true);
    // 元の予約はそのまま
    assert.equal(psql(`select status from public.lesson_bookings where id = '${manageBooking}'`), "booked");
    // 出し直し: 前の依頼は閉じ、【希望】の予定も消す
    const r2 = await managePost({ action: "manage_change", token: manageToken, candidates: [{ day: jstDay(52), from: "13:00", to: "20:00" }, { day: jstDay(55), from: "10:00", to: "22:00" }] });
    assert.equal(r2.status, 200);
    assert.equal(psql(`select status from public.lesson_requests where id = '${first}'`), "closed");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${first}' and desired = 'present'`), "0");
    const second = psql(`select id from public.lesson_requests where replaces_booking = '${manageBooking}' and status = 'pending'`);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${second}' and kind = 'tentative' and desired = 'present'`), "2");
    // 確定の前の確認は「日時の変更のお知らせ」（変更前＝元の予約）
    const pv = await (await lessonAdmin({ action: "preview", requestId: second, kind: "confirm", day: jstDay(52), start: "15:30", place: { kind: "other", text: "伊藤さんのお宅" } })).json();
    assert.equal(pv.subject, "【STRAURA】レッスン日時変更のお知らせ");
    assert.match(pv.body, /【変更前】\d{4}年\d+月\d+日（.） 15:00〜16:00\n【変更後】\d{4}年\d+月\d+日（.） 15:30〜16:30/);
    assert.match(pv.body, /（確定すると、ここに変更・キャンセルのリンクが入ります）/);
    // 元の予約（同じ日の 15:00〜16:00）と重なっても、元の予約は数えない（確定のときに取り消すため）
    const c = await lessonAdmin({ action: "confirm", requestId: second, requestKey: crypto.randomUUID(), day: jstDay(52), start: "15:30", place: { kind: "other", text: "伊藤さんのお宅" }, subject: pv.subject, body: pv.body });
    assert.equal(c.status, 200, await c.clone().text());
    const cj = await c.json();
    assert.equal(cj.mail.status, "manual");
    // 元の予約: キャンセル料なしで取り消し。元の申請も取り消し
    assert.equal(psql(`select status || '/' || cancel_charged || '/' || booked_amount || '/' || cancel_reason from public.lesson_bookings where id = '${manageBooking}'`), "cancelled/false/0/student");
    assert.equal(psql(`select r.status from public.lesson_requests r join public.lesson_bookings b on b.request_id = r.id where b.id = '${manageBooking}'`), "cancelled");
    // 新しい予約: 初回（1,000 円）を引き継ぐ
    assert.equal(psql(`select status || '/' || first_lesson || '/' || booked_amount from public.lesson_bookings where request_id = '${second}'`), "booked/true/1000");
    // 生徒へのメールは「日時の変更のお知らせ」。新しい予約の管理ページのリンク入り
    const newToken = psql(`select manage_token from public.lesson_bookings where request_id = '${second}'`);
    assert.notEqual(newToken, manageToken);
    const mail = JSON.parse(psql(`select json_build_object('k', kind, 'b', body)::text from public.email_notifications where request_id = '${second}'`));
    assert.equal(mail.k, "move");
    assert.ok(mail.b.includes(`/ja/lessons/manage/?t=${newToken}`) && !mail.b.includes("確定すると、ここに"), mail.b);
    // 古いリンク: 「日程を変更しました」
    assert.equal((await (await managePost({ action: "manage_get", token: manageToken })).json()).lesson.state, "replaced");
    manageToken = newToken;
    manageBooking = psql(`select id from public.lesson_bookings where request_id = '${second}'`);
  });

  // ── 管理人からの日程変更の提案（2026-12-24）────────────────────────────
  await check("レッスン: 候補を提案 → 生徒のリンクに第1候補から出る → 選ぶとその場で決まる（料金・場所・初回は同じ）。メール・通知・重なり・取り下げ", async () => {
    const q = psql(`select request_id from public.lesson_bookings where id = '${manageBooking}'`);
    const keep = () => psql(`select booked_amount || '/' || first_lesson || '/' || place_kind || '/' || place_text || '/' || manage_token from public.lesson_bookings where id = '${manageBooking}'`);
    const kept = keep();
    // 送信元ごとの回数の上限（1 時間 30 回）に、ほかの確認と合わせて届かないように分ける
    const offerPost = (body) => managePost(body, { ip: "198.51.100.248" });
    const options = [{ day: jstDay(54), start: "11:00" }, { day: jstDay(52), start: "18:00" }];
    // 管理人だけ・候補の検査
    assert.equal((await lessonAdmin({ action: "offer", requestId: q, requestKey: crypto.randomUUID(), options }, "someone@example.com", "someone-pass-123456")).status, 403);
    for (const [bad, reason] of [[[], "offer_invalid"], [[{ day: jstDay(54), start: "21:30" }], "out_of_hours"], [[{ day: jstDay(52), start: "15:30" }], "offer_same_time"], [[{ day: jstDay(-1), start: "15:00" }], "offer_past"]]) {
      const r = await lessonAdmin({ action: "offer", requestId: q, requestKey: crypto.randomUUID(), options: bad });
      assert.equal(r.status, 409, reason);
      assert.deepEqual(await r.json(), { error: reason });
    }
    assert.equal(psql(`select count(*) from public.lesson_offers where booking_id = '${manageBooking}'`), "0");
    // 確認の文面: 候補が順に並び、リンクは仮の文（管理画面に合言葉を出さない）
    const pv = await (await lessonAdmin({ action: "preview", requestId: q, kind: "offer", options, message: "ホールの都合です" })).json();
    assert.equal(pv.subject, "【STRAURA】レッスン日程変更のお願い");
    assert.match(pv.body, /【今のご予約】\d{4}年\d+月\d+日（.） 15:30〜16:30\n\n【候補の日時】\n第1候補：\d{4}年\d+月\d+日（.） 11:00〜12:00\n第2候補：\d{4}年\d+月\d+日（.） 18:00〜19:00\n\nホールの都合です/);
    assert.ok(pv.body.includes("（送るときに、ここに返事のページのリンクが入ります）") && !JSON.stringify(pv).includes(manageToken));
    // 提案（同じ操作の送り直しで増えない）
    const key = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const r = await lessonAdmin({ action: "offer", requestId: q, requestKey: key, options, message: "ホールの都合です", subject: pv.subject, body: pv.body });
      assert.equal(r.status, 200, await r.clone().text());
      assert.equal((await r.json()).mail.status, "manual");
    }
    assert.equal(psql(`select count(*) from public.lesson_offers where booking_id = '${manageBooking}'`), "1");
    const mail = psql(`select string_agg(body, '|') from public.email_notifications where request_id = '${q}' and kind = 'offer'`);
    assert.ok(mail.includes(`/ja/lessons/manage/?t=${manageToken}`) && !mail.includes("ここに返事のページ") && !mail.includes("|"), mail);
    // 同じ操作で候補だけ違う・画面が見ていた日時が古い → 断る
    for (const extra of [{ requestKey: key, options: options.slice(0, 1) }, { requestKey: crypto.randomUUID(), options, base: new Date(0).toISOString() }]) {
      const r = await lessonAdmin({ action: "offer", requestId: q, ...extra });
      assert.equal(r.status, 409);
      assert.deepEqual(await r.json(), { error: "offer_stale" });
    }
    // 生徒のリンク
    const g = (await (await offerPost({ action: "manage_get", token: manageToken })).json()).lesson;
    assert.equal(g.state, "booked");
    assert.equal(g.cancelFree, true);
    assert.equal(g.offer.message, "ホールの都合です");
    assert.deepEqual(g.offer.options.map((o) => [o.rank, o.state]), [[1, "open"], [2, "open"]]);
    // 間違った合言葉・候補の ID の形違い・知らない候補
    assert.equal((await offerPost({ action: "manage_accept", token: crypto.randomUUID(), option: g.offer.options[0].id })).status, 404);
    assert.equal((await offerPost({ action: "manage_accept", token: manageToken, option: "x" })).status, 400);
    assert.deepEqual(await (await offerPost({ action: "manage_accept", token: manageToken, option: crypto.randomUUID() })).json(), { error: "offer_closed" });
    // 取り下げ → 選べない。出し直す
    assert.equal((await lessonAdmin({ action: "offer_withdraw", requestId: q, requestKey: crypto.randomUUID() })).status, 200);
    assert.equal((await offerPost({ action: "manage_accept", token: manageToken, option: g.offer.options[0].id })).status, 409);
    // 送っていない提案のメールは「メールアプリで送る分」から外れる
    assert.equal(psql(`select string_agg(status, ',') from public.email_notifications where request_id = '${q}' and kind = 'offer'`), "skipped");
    // 送信不要になったものは、送り直し・同じ操作の押し直しでも「送る分」に戻らない
    const skippedId = psql(`select id from public.email_notifications where request_id = '${q}' and kind = 'offer'`);
    assert.equal((await lessonAdmin({ action: "resend", notificationId: skippedId })).status, 409);
    assert.equal((await lessonAdmin({ action: "offer", requestId: q, requestKey: key, options })).status, 409);
    assert.equal(psql(`select status from public.email_notifications where id = '${skippedId}'`), "skipped");
    // 画面が見ていた日時が古ければ、日時の変更・取り消しも断る（予約はそのまま）
    for (const act of [{ action: "move", day: jstDay(53), start: "12:00" }, { action: "cancel" }]) {
      const r = await lessonAdmin({ ...act, requestId: q, requestKey: crypto.randomUUID(), base: new Date(0).toISOString() });
      assert.equal(r.status, 409);
      assert.deepEqual(await r.json(), { error: "offer_stale" });
    }
    assert.equal((await lessonAdmin({ action: "offer", requestId: q, requestKey: crypto.randomUUID(), options, base: g.startsAt })).status, 200);
    const g2 = (await (await offerPost({ action: "manage_get", token: manageToken })).json()).lesson;
    // 第2候補を選ぶ（連打しても 1 回）
    const accepted = await Promise.all([1, 2].map(() => offerPost({ action: "manage_accept", token: manageToken, option: g2.offer.options[1].id })));
    for (const r of accepted) {
      assert.equal(r.status, 200, await r.clone().text());
      const j = await r.json();
      assert.equal(j.status, "moved");
      assert.equal(j.mailed, false); // 送信元が未設定 → 生徒の画面で「メールを送りました」と言わない
    }
    assert.equal(psql(`select to_char(starts_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') || '/' || status from public.lesson_bookings where id = '${manageBooking}'`), `${jstDay(52)} 18:00/booked`);
    assert.equal(keep(), kept);
    assert.equal(psql(`select count(*) from public.email_notifications where request_id = '${q}' and kind = 'move' and body like '%18:00〜19:00%'`), "1");
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${q}' and code = 'lesson_offer_accepted'`), "1");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}' and kind = 'offer' and desired = 'present'`), "0");
    assert.equal(psql(`select count(*) from public.lesson_activities where data::text like '%${manageToken}%' or coalesce(note, '') like '%${manageToken}%'`), "0");
  });

  await check("レッスン: リンクから取り消し（前日まで＝料金なし）→ 生徒へ取り消しのお知らせ・管理人へ通知。2 回目は取り消し済み。取り消したあとは変更できない", async () => {
    const r = await managePost({ action: "manage_cancel", token: manageToken });
    assert.equal(r.status, 200, await r.clone().text());
    assert.deepEqual(await r.json(), { status: "cancelled", charged: false, mailed: false });
    assert.equal(psql(`select status || '/' || cancel_charged || '/' || booked_amount || '/' || cancel_reason from public.lesson_bookings where id = '${manageBooking}'`), "cancelled/false/0/student");
    const req = psql(`select request_id from public.lesson_bookings where id = '${manageBooking}'`);
    assert.equal(psql(`select status from public.lesson_requests where id = '${req}'`), "cancelled");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${req}' and desired = 'present'`), "0");
    // 生徒への取り消しのお知らせ（送信元が未設定の CI では、管理人がメールアプリで送る分）
    assert.equal(psql(`select kind || '/' || status || '/' || to_email from public.email_notifications where request_id = '${req}' and kind = 'cancel'`), "cancel/manual/hachiro@example.com");
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${req}' and code = 'lesson_cancelled_by_student'`), "1");
    assert.equal(psql(`select recorded_by is null from public.lesson_activities where request_id = '${req}' and kind = 'cancelled' order by created_at desc limit 1`), "t");
    // 2 回目: 取り消し済み（メールも通知も増えない）
    const again = await managePost({ action: "manage_cancel", token: manageToken });
    assert.equal(again.status, 200);
    assert.equal((await again.json()).status, "already_cancelled");
    assert.equal(psql(`select count(*) from public.email_notifications where request_id = '${req}' and kind = 'cancel'`), "1");
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${req}' and code = 'lesson_cancelled_by_student'`), "1");
    assert.equal((await (await managePost({ action: "manage_get", token: manageToken })).json()).lesson.state, "cancelled");
    assert.equal((await managePost({ action: "manage_change", token: manageToken, candidates: [{ day: jstDay(56), from: "10:00", to: "22:00" }] })).status, 409);
  });

  await check("レッスン: レッスンの日（日本時間）の取り消しはキャンセル料あり（金額は残す）。当日は変更の依頼を受け付けない", async () => {
    // 次のレッスンを確定し、日時を今日の 23:59（日本時間）にする。これまでのレッスンはどれも料金なしの取り消しなので、まだ初回（1,000 円）
    await lessonPost({ action: "request", name: "伊藤八郎", digits: "8888", candidates: [{ day: jstDay(57), from: "10:00", to: "22:00" }] }, { ip: "198.51.100.254" });
    const q = psql(`select id from public.lesson_requests where student_id = '${manageStudent}' and replaces_booking is null and status = 'pending' order by created_at desc limit 1`);
    const c = await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(57), start: "15:00", place: { kind: "other", text: "伊藤さんのお宅" } });
    assert.equal(c.status, 200, await c.clone().text());
    psql(`update public.lesson_bookings set starts_at = (((now() at time zone 'Asia/Tokyo')::date + time '23:59') at time zone 'Asia/Tokyo'), ends_at = (((now() at time zone 'Asia/Tokyo')::date + time '23:59') at time zone 'Asia/Tokyo') + interval '60 minutes' where request_id = '${q}'`);
    const token = psql(`select manage_token from public.lesson_bookings where request_id = '${q}'`);
    const g = (await (await managePost({ action: "manage_get", token })).json()).lesson;
    assert.equal(g.state, "booked");
    assert.equal(g.lessonDay, true);
    const ch = await managePost({ action: "manage_change", token, candidates: [{ day: jstDay(58), from: "10:00", to: "22:00" }] });
    assert.equal(ch.status, 409);
    assert.deepEqual(await ch.json(), { error: "too_late" });
    const r = await managePost({ action: "manage_cancel", token });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { status: "cancelled", charged: true, mailed: false });
    assert.equal(psql(`select status || '/' || cancel_charged || '/' || booked_amount from public.lesson_bookings where request_id = '${q}'`), "cancelled/true/1000");
    assert.match(psql(`select body from public.email_notifications where request_id = '${q}' and kind = 'cancel'`), /日付けが当日となってからのキャンセルのため、今回は1回分として扱わせていただきます。/);
  });

  await check("レッスン: 新規／既存が未選択のまま確定したレッスンは、あとで「新規」を選ぶと初回 1,000 円に、「既存」に戻すと契約の値段に戻る（2026-12-21）", async () => {
    const body = { action: "register", locale: "ja", name: "小林 六郎", kana: "こばやし ろくろう", email: "rokuro@example.com", phone: "080-6666-1313", instrument: "violin", consent: true, candidates: [{ day: jstDay(45), from: "10:00", to: "22:00" }, { day: jstDay(46), from: "10:00", to: "22:00" }] };
    assert.equal((await lessonPost(body, { ip: "198.51.100.250" })).status, 200);
    const sid = psql("select id from public.students where email = 'rokuro@example.com'");
    assert.equal(psql(`select coalesce(student_type, 'null') from public.students where id = '${sid}'`), "null");
    const args = { p_student: sid, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    const q = psql(`select id from public.lesson_requests where student_id = '${sid}'`);
    const c = await lessonAdmin({ action: "confirm", requestId: q, requestKey: crypto.randomUUID(), day: jstDay(45), start: "15:00", place: { kind: "other", text: "小林さんのお宅" } });
    assert.equal(c.status, 200, await c.clone().text());
    assert.equal(psql(`select booked_amount || '/' || first_lesson from public.lesson_bookings where request_id = '${q}'`), "6000/false");
    // 「新規」を選ぶ → まだ受けていない最初のレッスンが初回に。カレンダーの予定にも（初回）
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "new" })).status));
    assert.equal(psql(`select booked_amount || '/' || first_lesson from public.lesson_bookings where request_id = '${q}'`), "1000/true");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}' and kind = 'confirmed' and summary like '%（初回）' and sync_status = 'pending'`), "1");
    assert.equal(psql(`select count(*) from public.lesson_activities where student_id = '${sid}' and kind = 'amount_changed'`), "1");
    // もう一度「新規」を選んでも重ねない
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "new" })).status));
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}' and kind = 'confirmed' and summary like '%（初回）（初回）%'`), "0");
    assert.equal(psql(`select count(*) from public.lesson_activities where student_id = '${sid}' and kind = 'amount_changed'`), "1");
    // 「既存」に戻す → 契約の値段に戻る
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "existing" })).status));
    assert.equal(psql(`select booked_amount || '/' || first_lesson from public.lesson_bookings where request_id = '${q}'`), "6000/false");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q}' and kind = 'confirmed' and summary like '%（初回）%'`), "0");
    // 受け終わったレッスンがある生徒は、あとから「新規」にしても金額を変えない
    assert.equal((await rpc("admin_lesson_mark_held", { p_request: q })).status, 200);
    assert.ok([200, 204].includes((await rpc("admin_lesson_set_student_type", { p_id: sid, p_type: "new" })).status));
    assert.equal(psql(`select booked_amount || '/' || first_lesson || '/' || status from public.lesson_bookings where request_id = '${q}'`), "6000/false/held");
  });

  await check("テスト送信: 合言葉つきの申込はテストの印・件名に【テスト】・管理画面のリンクを返す。違う合言葉は一般扱い", async () => {
    const r = await testPost("submit", { ...lesson, customer: { ...lesson.customer, email: "t1@example.com" } });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.ok(j.test?.adminUrl?.includes("/admin/inquiries/detail/?id="), JSON.stringify(j));
    assert.equal(psql(`select is_test from public.submissions where receipt_no = '${j.receipt}'`), "t");
    const w = await (await testPost("submit", { ...lesson, customer: { ...lesson.customer, email: "t2@example.com" } }, "wrong-token-0123456789abcdef")).json();
    assert.equal(w.test, undefined);
    assert.equal(psql(`select is_test from public.submissions where receipt_no = '${w.receipt}'`), "f");
  });

  await check("テスト送信: 生徒登録 → 承認で TS-0001（一般の番号を消費しない）。予約申請の予定に【テスト】", async () => {
    const reg = await (await testPost("lesson", { action: "register", locale: "ja", name: "【テスト】試験 一郎", email: "t3@example.com", phone: "090-0000-4321", instrument: "viola", consent: true, candidates: [{ day: jstDay(14), from: "10:00", to: "20:00" }] })).json();
    assert.ok(reg.test?.studentId, JSON.stringify(reg));
    const args = { p_student: reg.test.studentId, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    const a = await rpc("admin_lesson_approve_student", args);
    assert.equal(a.status, 200, await a.clone().text());
    assert.equal((await a.json()).student_no, "TS-0001");
    const q = await (await testPost("lesson", { action: "request", locale: "ja", name: "【テスト】試験 一郎", digits: "0000", candidates: [{ day: jstDay(4), from: "10:00", to: "20:00" }, { day: jstDay(6), from: "12:00", to: "18:00" }] })).json();
    assert.equal(q.test?.matched, true, JSON.stringify(q));
    assert.equal(psql(`select is_test from public.lesson_requests where id = '${q.test.requestId}'`), "t");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q.test.requestId}' and summary like '%【テスト】%'`), "2");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${q.test.requestId}' and summary like '%【テスト】%【テスト】%'`), "0");
  });

  await check("テスト送信: 生徒登録と一緒の希望日 → 承認で【希望】の予定。【テスト】は 1 回だけ", async () => {
    const reg = await (await testPost("lesson", { action: "register", locale: "ja", name: "【テスト】試験 二郎", email: "t4@example.com", phone: "090-0000-8765", instrument: "violin", studentType: "new", consent: true, candidates: [{ day: jstDay(8), from: "10:00", to: "20:00" }, { day: jstDay(9), from: "12:00", to: "18:00" }] })).json();
    assert.ok(reg.test?.studentId, JSON.stringify(reg));
    const rid = psql(`select id from public.lesson_requests where student_id = '${reg.test.studentId}'`);
    assert.equal(psql(`select is_test from public.lesson_requests where id = '${rid}'`), "t");
    const args = { p_student: reg.test.studentId, p_plan: "single", p_unit_price: 6000, p_monthly_fee: null, p_discount: 0, p_discount_reason: "", p_minutes: 60, p_monthly_count: null, p_ticket_count: null, p_start: jstDay(0), p_note: "" };
    assert.equal((await rpc("admin_lesson_approve_student", args)).status, 200);
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${rid}' and summary like '%【テスト】%'`), "2");
    assert.equal(psql(`select count(*) from public.calendar_events where request_id = '${rid}' and summary like '%【テスト】%【テスト】%'`), "0");
  });

  await check("ツアー: 管理人のログインで送るとテスト。管理人でない人は断る", async () => {
    const asTour = async (email, pass) =>
      fetch(`${API_URL}/functions/v1/lesson`, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${await signIn(email, pass)}`, "Idempotency-Key": crypto.randomUUID(), Origin: ORIGIN, "X-Forwarded-For": "198.51.100.252", "x-sonaria-test": "admin" }, body: JSON.stringify({ action: "register", locale: "ja", name: "ツアー 花子", email: "tour@example.com", phone: "090-0000-7777", instrument: "cello", consent: true, candidates: [{ day: jstDay(15), from: "10:00", to: "20:00" }] }) });
    assert.equal((await asTour("someone@example.com", "someone-pass-123456")).status, 403);
    assert.equal(psql("select count(*) from public.students where email = 'tour@example.com'"), "0");
    const r = await asTour("admin@example.com", "admin-pass-123456");
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.ok(j.test?.studentId, JSON.stringify(j));
    assert.equal(psql("select is_test from public.students where email = 'tour@example.com'"), "t");
  });

  await check("テスト送信: 状態の要約は合言葉が要る。テストの行だけを返す", async () => {
    const none = await lessonPost({ action: "test_summary" }, { ip: "198.51.100.251" });
    assert.equal(none.status, 403);
    const r = await testPost("lesson", { action: "test_summary" });
    assert.equal(r.status, 200);
    const s = (await r.json()).summary;
    // 2026-12-19: 「生徒登録と一緒の希望日」のテスト送信で、生徒と申請が 1 件ずつ増えた
    // 2026-12-22: 登録には希望日が要るので、試験 一郎とツアー 花子の登録でも申請が 1 件ずつできる（一郎は予約の分と合わせて 2 件）
    assert.equal(s.students.length, 3);
    assert.equal(s.requests.length, 4);
    assert.ok(s.submissions.every((x) => x.receipt));
    assert.equal(s.submissions.length, 1);
  });

  await check("テスト送信: 削除は管理人だけ・テストの行だけを消す", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someone("rpc/admin_delete_test_data", { method: "POST", body: "{}" })).status, 200);
    const before = Number(psql("select count(*) from public.submissions where not is_test")) + Number(psql("select count(*) from public.students where not is_test"));
    const c = await (await rpc("admin_test_data_counts", {})).json();
    assert.deepEqual(c, { submissions: 1, students: 3, requests: 4 });
    const d = await rpc("admin_delete_test_data", {});
    assert.equal(d.status, 200, await d.clone().text());
    assert.deepEqual(await (await rpc("admin_test_data_counts", {})).json(), { submissions: 0, students: 0, requests: 0 });
    assert.equal(Number(psql("select count(*) from public.submissions where not is_test")) + Number(psql("select count(*) from public.students where not is_test")), before);
  });

  // ── 次にやること・管理人への通知（2026-11-30）──
  await check("通知: 受付で送り出し口に 1 行（送信サービス未設定なら skipped）。入金は 1 回だけ。異議申し立ては至急", async () => {
    const r = await post({ ...lesson, customer: { ...lesson.customer, email: "notify@example.com" } }, { ip: "203.0.113.90" });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.equal(psql(`select status || '|' || coalesce(last_error, '') from private.admin_notify_outbox where ref = '${j.receipt}' and code = 'submission_new'`), "skipped|not_configured");
    const sid = psql(`select id from public.submissions where receipt_no = '${j.receipt}'`);
    // 届いてから時間がたって入金 → 「入金がありました」。同じ状態に戻っても重複しない
    psql(`update public.submissions set created_at = now() - interval '2 hours' where id = '${sid}'`);
    psql(`update public.submissions set status = 'paid' where id = '${sid}'`);
    psql(`update public.submissions set status = 'in_progress' where id = '${sid}'`);
    psql(`update public.submissions set status = 'paid' where id = '${sid}'`);
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${sid}' and code = 'submission_paid'`), "1");
    // 異議申し立て
    const pid = psql(`insert into public.payments (submission_id, method, currency, amount, status) values ('${sid}', 'card', 'JPY', 6000, 'disputed') returning id`).split("\n")[0];
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${pid}' and code = 'payment_disputed'`), "1");
  });

  await check("通知: 管理人自身の操作では通知しない", async () => {
    const sid = psql("select id from public.submissions where receipt_no is not null and status <> 'paid' and kind = 'lesson' order by created_at desc limit 1");
    const before = psql(`select count(*) from private.admin_notify_outbox where entity_id = '${sid}'`);
    // 管理人のセッション（auth.uid() あり）での更新を再現
    psql(`select set_config('request.jwt.claim.sub', (select user_id::text from public.admins limit 1), true); update public.submissions set status = 'paid', created_at = now() - interval '2 hours' where id = '${sid}'`);
    assert.equal(psql(`select count(*) from private.admin_notify_outbox where entity_id = '${sid}'`), before);
  });

  await check("やること: 管理人だけ。至急が先頭。予約申請・生徒の承認待ちも入る", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someone("rpc/admin_next_actions", { method: "POST", body: "{}" })).status, 200);
    const r = await rpc("admin_next_actions", {});
    assert.equal(r.status, 200, await r.clone().text());
    const list = await r.json();
    assert.ok(Array.isArray(list) && list.length > 0);
    assert.equal(list[0].code, "payment_disputed");
    assert.equal(list[0].urgent, true);
    assert.ok(list.every((x) => typeof x.path === "string" && x.path.startsWith("/admin/")));
    assert.ok(list.some((x) => x.code === "lesson_request_new" || x.code === "lesson_request_unmatched" || x.code === "student_new"));
  });

  await check("やること: 支払い期限超過・納期が近い案件（過ぎた納期は至急）", async () => {
    const [a, b] = psql("select id from public.submissions where kind = 'lesson' and trashed_at is null and archived_at is null and status not in ('completed','cancelled','paid','in_progress','delivered') order by created_at desc limit 2").split("\n");
    psql(`update public.submissions set admin_data = admin_data || jsonb_build_object('payment', jsonb_build_object('status', 'awaiting', 'dueDate', to_char((now() at time zone 'Asia/Tokyo')::date - 1, 'YYYY-MM-DD'))) where id = '${a}'`);
    psql(`update public.submissions set admin_data = admin_data || jsonb_build_object('dueDate', to_char((now() at time zone 'Asia/Tokyo')::date - 1, 'YYYY-MM-DD')) where id = '${b}'`);
    const list = await (await rpc("admin_next_actions", {})).json();
    assert.ok(list.some((x) => x.code === "payment_overdue" && x.path.endsWith(a)), JSON.stringify(list.map((x) => x.code)));
    const due = list.find((x) => x.code === "delivery_due_soon" && x.path.endsWith(b));
    assert.ok(due && due.urgent === true);
  });

  await check("振込先: 項目ごとに登録（口座番号は 7 桁にそろえる）。申込完了の文面も自動で作る。管理人だけ", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    const acct = { bank_name: "テスト銀行", branch_name: "本店", account_type: "普通", account_number: "１２３-４５６７", account_holder: "ストラウラ" };
    assert.notEqual((await someone("rpc/admin_set_bank_account", { method: "POST", body: JSON.stringify({ p_account: acct }) })).status, 200);
    assert.notEqual((await rpc("admin_set_bank_account", { p_account: { ...acct, account_number: "12345" } })).status, 200);
    assert.notEqual((await rpc("admin_set_bank_account", { p_account: { ...acct, account_type: "貯蓄" } })).status, 200);
    const r = await rpc("admin_set_bank_account", { p_account: acct });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await r.json()).account_number, "1234567");
    assert.equal((await (await rpc("admin_get_bank_account", {})).json()).bank_name, "テスト銀行");
    assert.match(psql("select value from private.settings where key = 'bank_transfer_info'"), /口座番号：1234567/);
    // 削除すると、申込完了の文面も消える
    assert.equal((await rpc("admin_set_bank_account", { p_account: null })).status, 200);
    assert.equal(psql("select count(*) from private.settings where key in ('bank_account', 'bank_transfer_info')"), "0");
  });

  await check("Apple カレンダー: 中身が変わると同期し直し、行が消えると iCloud の予定を消す記録が残る（未設定なら同期しない）", async () => {
    const id = psql("select id from public.calendar_events order by updated_at desc limit 1");
    assert.ok(id, "予定がある");
    psql(`update public.calendar_events set sync_status = 'synced', remote_href = '/cal/test-1.ics', attempts = 3 where id = '${id}'`);
    // 同期の結果だけの更新では、同期待ちに戻らない
    assert.equal(psql(`select sync_status from public.calendar_events where id = '${id}'`), "synced");
    psql(`update public.calendar_events set summary = summary || '（変更）' where id = '${id}'`);
    assert.equal(psql(`select sync_status || ':' || attempts from public.calendar_events where id = '${id}'`), "pending:0");
    // 取り出すと試行回数が増える（同時に動いても二重にしない）
    assert.ok(psql("select count(*) from private.claim_calendar_sync(50)") !== "0");
    psql(`delete from public.calendar_events where id = '${id}'`);
    assert.equal(psql("select count(*) from private.calendar_tombstones where remote_href = '/cal/test-1.ics'"), "1");
    // 管理人の「送り直し」で呼ばれても、未設定なら何もしない（同期したことにしない）
    const r = await fetch(`${API_URL}/functions/v1/lesson-admin`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, apikey: ANON_KEY, Authorization: `Bearer ${await signIn("admin@example.com", "admin-pass-123456")}` }, body: JSON.stringify({ action: "calendar_status" }) });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.equal(j.configured, false);
    assert.equal(psql("select count(*) from private.calendar_tombstones where remote_href = '/cal/test-1.ics'"), "1");
  });

  await check("決済の記録は管理人だけが読める", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    const r = await someone("payments?select=id");
    const t = await r.text();
    assert.ok(r.status !== 200 || t === "[]", t.slice(0, 80));
  });

  // ── ホームページ制作の申込と事前の質問フォーム（2026-12-14。docs/web-business/12-questionnaire.md・決定 0018）──
  // 受付は停止中で始まるため、このテストの間だけ開ける（最後に停止中へ戻す）。枠は第1期（定員 5）を使う
  const sha256 = (s) => createHash("sha256").update(s).digest("hex");
  const wqPost = (body, { origin = ORIGIN, ip = "198.51.100.180" } = {}) =>
    fetch(`${API_URL}/functions/v1/web-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY, Origin: origin, "X-Forwarded-For": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const webOrder = (email, payment) => ({
    kind: "web_order",
    locale: "ja",
    contact: { name: "テスト 制作", email },
    consent: true,
    agreements: { terms: true, cancellation: true },
    campaign: { tier: "tier1", priceJpy: 6000 },
    webOrder: { template: "classic", business: "テスト音楽教室", industry: "音楽教室", purpose: "生徒募集", materials: "partial", launch: "within3m", from: "sales", ...(payment ? { payment } : {}) },
  });
  // 日本時間の今日から n 日後
  const wqDay = (n) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const wqAnswers = {
    hearing: { slots: [{ date: wqDay(7), period: "afternoon" }, { date: wqDay(8), period: "evening" }], method: "video" },
    site: { sameAsBusiness: true, audience: "近所の小学生と保護者", mainAction: "contact" },
    pages: [{ title: "トップ", text: "ready" }, { title: "レッスン案内", text: "write" }],
    publicContact: { email: "show", phone: "hide", address: "area" },
    logo: "none",
    photos: { own: "some", faces: false },
    booking: "none",
    domain: { status: "new" },
    accounts: { github: "no", cloudflare: "no" },
    notes: "  結合テスト  ",
  };
  psql("update public.web_campaigns set status = 'open' where id = 'start-2026'");
  let wqA; // 回答する申込 { receipt, sid, token }
  let wqB; // 未回答のままの申込

  await check("Web 制作の申込: 受付で仮受付の枠と質問フォームの合言葉を返す。データベースにはハッシュだけ", async () => {
    const r = await post(webOrder("wq-a@example.com", "bank_transfer"), { ip: "203.0.113.140" });
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.equal(j.status, "accepted");
    assert.match(j.receipt, /^SN-\d{6}-[0-9A-F]{5}$/);
    assert.equal(j.campaign?.tier, "tier1");
    assert.equal(j.payment?.mode, "none");
    assert.match(j.questions?.token ?? "", /^[A-Za-z0-9_-]{43}$/);
    const sid = psql(`select id from public.submissions where receipt_no = '${j.receipt}'`);
    assert.equal(psql(`select status from public.web_campaign_slots where submission_id = '${sid}'`), "held");
    // 銀行振込（後払いできる。0036）を選んだ申込。応答には振込先を入れない（請求もまだ作らない）
    assert.equal(psql(`select payment_method from public.submissions where id = '${sid}'`), "bank_transfer");
    assert.deepEqual(j.payment, { mode: "none" });
    assert.equal(psql(`select count(*) from public.payments where submission_id = '${sid}'`), "0");
    // 知らない支払い方法は断る
    assert.equal((await post(webOrder("wq-x@example.com", "cash"), { ip: "203.0.113.142" })).status, 400);
    assert.equal(psql(`select count(*) from public.web_questionnaires where submission_id = '${sid}' and token_hash = '${sha256(j.questions.token)}'`), "1");
    assert.equal(psql(`select count(*) from public.web_questionnaires where token_hash = '${j.questions.token}'`), "0");
    wqA = { receipt: j.receipt, sid, token: j.questions.token };
  });

  await check("Web 制作の申込: 再送は 1 時間以内なら合言葉を作り直す（直前のものも使える）。1 時間を過ぎたら返さない", async () => {
    const key = crypto.randomUUID();
    const body = webOrder("wq-b@example.com");
    const j1 = await (await post(body, { key, ip: "203.0.113.141" })).json();
    assert.equal(j1.status, "accepted", JSON.stringify(j1));
    const r2 = await post(body, { key, ip: "203.0.113.141" });
    const j2 = await r2.json();
    assert.equal(r2.status, 200, JSON.stringify(j2));
    assert.equal(j2.status, "duplicate");
    assert.equal(j2.receipt, j1.receipt);
    assert.match(j2.questions?.token ?? "", /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(j2.questions.token, j1.questions.token);
    // 直前の合言葉（最初の応答のもの）も使える
    assert.equal((await wqPost({ action: "load", token: j1.questions.token }, { ip: "198.51.100.181" })).status, 200);
    assert.equal((await wqPost({ action: "load", token: j2.questions.token }, { ip: "198.51.100.181" })).status, 200);
    const sid = psql(`select id from public.submissions where receipt_no = '${j1.receipt}'`);
    psql(`update public.submissions set created_at = now() - interval '2 hours' where id = '${sid}'`);
    const j3 = await (await post(body, { key, ip: "203.0.113.141" })).json();
    assert.equal(j3.status, "duplicate");
    assert.equal(j3.questions, undefined);
    // 1 時間を過ぎた再送では作り直さない（2 回目の合言葉のまま使える）
    assert.equal((await wqPost({ action: "load", token: j2.questions.token }, { ip: "198.51.100.181" })).status, 200);
    wqB = { receipt: j1.receipt, sid, token: j2.questions.token };
  });

  await check("質問フォーム: 読み込み → 保存 → 再読み込みで回答が返る。氏名・メール・事業者名・価格は返さない", async () => {
    const r = await wqPost({ action: "load", token: wqA.token });
    const t = await r.text();
    assert.equal(r.status, 200, t);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const j = JSON.parse(t);
    assert.deepEqual(Object.keys(j).sort(), ["answered", "answeredAt", "answers", "editable", "receipt", "updatedAt", "version"]);
    assert.equal(j.receipt, wqA.receipt);
    assert.equal(j.answered, false);
    assert.equal(j.editable, true);
    assert.equal(j.answers, null);
    for (const secret of ["テスト 制作", "wq-a@example.com", "テスト音楽教室", "6000", "6,000"]) assert.ok(!t.includes(secret), secret);
    const s = await wqPost({ action: "save", token: wqA.token, answers: wqAnswers });
    const sj = await s.json();
    assert.equal(s.status, 200, JSON.stringify(sj));
    assert.equal(sj.version, 1);
    const j2 = await (await wqPost({ action: "load", token: wqA.token })).json();
    assert.equal(j2.answered, true);
    assert.equal(j2.version, 1);
    assert.equal(j2.answers.notes, "結合テスト");
    assert.deepEqual(j2.answers.hearing, wqAnswers.hearing);
    assert.deepEqual(j2.answers.pages, wqAnswers.pages);
    // 直す（期限内の仮受付のあいだ）
    const s2 = await (await wqPost({ action: "save", token: wqA.token, answers: { ...wqAnswers, logo: "have" } })).json();
    assert.equal(s2.version, 2);
    assert.equal(psql(`select answers ->> 'logo' from public.web_questionnaires where submission_id = '${wqA.sid}'`), "have");
    assert.equal(psql(`select count(*) from public.case_activities where submission_id = '${wqA.sid}' and note like '事前の質問フォームの回答が%'`), "2");
  });

  await check("質問フォーム: 知らないキー・長すぎる値・形の違う合言葉・知らない合言葉・許可されていない Origin・大きすぎる本文を拒否する", async () => {
    const ip = "198.51.100.182";
    assert.equal((await wqPost({ action: "save", token: wqA.token, answers: { ...wqAnswers, phoneNumber: "090-1234-5678" } }, { ip })).status, 400);
    assert.equal((await wqPost({ action: "save", token: wqA.token, answers: { ...wqAnswers, publicContact: { email: "show", phone: "show", address: "full", addressText: "東京都" } } }, { ip })).status, 400);
    assert.equal((await wqPost({ action: "save", token: wqA.token, answers: { ...wqAnswers, notes: "x".repeat(1001) } }, { ip })).status, 400);
    assert.equal((await wqPost({ action: "save", token: wqA.token, answers: wqAnswers, extra: 1 }, { ip })).status, 400);
    assert.equal((await wqPost({ action: "load", token: "short" }, { ip })).status, 401);
    assert.equal((await wqPost({ action: "load", token: randomBytes(32).toString("base64url") }, { ip })).status, 401);
    assert.equal((await wqPost({ action: "delete", token: wqA.token }, { ip })).status, 400);
    assert.equal((await wqPost({ action: "load", token: wqA.token }, { ip, origin: "https://evil.example" })).status, 403);
    assert.equal((await wqPost(JSON.stringify({ action: "save", token: wqA.token, answers: { ...wqAnswers, notes: "x".repeat(21000) } }), { ip })).status, 413);
    // 拒否したものは保存されていない
    assert.equal(psql(`select answer_version from public.web_questionnaires where submission_id = '${wqA.sid}'`), "2");
  });

  await check("質問フォーム: 同じ IP からは 1 時間に 20 回まで", async () => {
    const ip = "198.51.100.183";
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await wqPost({ action: "load", token: wqA.token }, { ip })).status;
    assert.equal(last, 429);
  });

  await check("管理人: 回答を読める・出し直したあとも直前のリンクで読める・2 回出し直すと最初のリンクは使えない。回答は残る。管理人以外は使えない", async () => {
    const someone = asUser(await signIn("someone@example.com", "someone-pass-123456"));
    assert.notEqual((await someone("rpc/admin_web_questions", { method: "POST", body: JSON.stringify({ p_submission: wqA.sid }) })).status, 200);
    const anon = await fetch(`${API_URL}/rest/v1/web_questionnaires?select=*`, { headers: { apikey: ANON_KEY } });
    const anonBody = await anon.text();
    assert.ok(anon.status !== 200 || anonBody === "[]", anonBody.slice(0, 60));
    const someoneRead = await someone("web_questionnaires?select=*");
    const someoneBody = await someoneRead.text();
    assert.ok(someoneRead.status !== 200 || someoneBody === "[]", someoneBody.slice(0, 60));

    const g = await rpc("admin_web_questions", { p_submission: wqA.sid });
    assert.equal(g.status, 200, await g.clone().text());
    const gj = await g.json();
    assert.equal(gj.answered, true);
    assert.equal(gj.unanswered_warning, false);
    assert.equal(gj.editable, true);
    assert.equal(gj.answers.logo, "have");
    assert.equal((await (await rpc("admin_web_questions", { p_submission: wqB.sid })).json()).unanswered_warning, true);

    const fresh = randomBytes(32).toString("base64url");
    const someoneRe = await someone("rpc/admin_web_questions_reissue", { method: "POST", body: JSON.stringify({ p_submission: wqA.sid, p_hash: sha256(fresh) }) });
    assert.notEqual(someoneRe.status, 200);
    assert.notEqual((await rpc("admin_web_questions_reissue", { p_submission: wqA.sid, p_hash: "not-a-hash" })).status, 200);
    const re = await rpc("admin_web_questions_reissue", { p_submission: wqA.sid, p_hash: sha256(fresh) });
    assert.equal(re.status, 200, await re.clone().text());
    // 出し直したあとも、前のリンク（完了画面のリンク）で読める
    const oj = await (await wqPost({ action: "load", token: wqA.token }, { ip: "198.51.100.184" })).json();
    assert.equal(oj.answered, true);
    const nj = await (await wqPost({ action: "load", token: fresh }, { ip: "198.51.100.184" })).json();
    assert.equal(nj.answered, true);
    assert.equal(nj.answers.logo, "have");
    assert.equal(psql(`select prev_token_hash = '${sha256(wqA.token)}' from public.web_questionnaires where submission_id = '${wqA.sid}'`), "t");
    // 2 回出し直すと、最初のリンクは使えない（直前の 1 つまで）
    const fresh2 = randomBytes(32).toString("base64url");
    assert.equal((await rpc("admin_web_questions_reissue", { p_submission: wqA.sid, p_hash: sha256(fresh2) })).status, 200);
    assert.equal((await wqPost({ action: "load", token: wqA.token }, { ip: "198.51.100.184" })).status, 401);
    assert.equal((await wqPost({ action: "load", token: fresh }, { ip: "198.51.100.184" })).status, 200);
    const n2 = await (await wqPost({ action: "load", token: fresh2 }, { ip: "198.51.100.184" })).json();
    assert.equal(n2.answers.logo, "have");
    // 直前のリンクでも保存できる
    assert.equal((await wqPost({ action: "save", token: fresh, answers: { ...wqAnswers, logo: "have" } }, { ip: "198.51.100.184" })).status, 200);
    wqA.token = fresh2;
    // Web 制作以外の案件には出せない
    const other = psql("select id from public.submissions where kind = 'lesson' limit 1");
    assert.notEqual((await rpc("admin_web_questions_reissue", { p_submission: other, p_hash: sha256(randomBytes(32).toString("base64url")) })).status, 200);
  });

  await check("やること: 質問フォームの回答が届いた案件・3 日たって未回答の案件", async () => {
    psql(`update public.web_questionnaires set token_issued_at = now() - interval '4 days' where submission_id = '${wqB.sid}'`);
    const list = await (await rpc("admin_next_actions", {})).json();
    assert.ok(list.some((x) => x.code === "web_questions_answered" && x.path.endsWith(wqA.sid)), JSON.stringify(list.map((x) => x.code)));
    assert.ok(list.some((x) => x.code === "web_questions_reminder" && x.path.endsWith(wqB.sid)), JSON.stringify(list.map((x) => x.code)));
    assert.ok(!list.some((x) => x.code === "web_questions_reminder" && x.path.endsWith(wqA.sid)));
    // 日程が決まったら（予約確定）一覧から消える
    psql(`update public.submissions set status = 'booked' where id = '${wqA.sid}'`);
    const list2 = await (await rpc("admin_next_actions", {})).json();
    assert.ok(!list2.some((x) => x.code === "web_questions_answered" && x.path.endsWith(wqA.sid)));
    assert.equal((await (await rpc("admin_web_questions", { p_submission: wqB.sid })).json()).reminder_due, true);
  });

  await check("質問フォーム: 枠が正式受付なら読むだけ。期限切れ・取り消しなら開けない", async () => {
    psql(`update public.web_campaign_slots set status = 'confirmed' where submission_id = '${wqA.sid}'`);
    const j = await (await wqPost({ action: "load", token: wqA.token }, { ip: "198.51.100.185" })).json();
    assert.equal(j.editable, false);
    assert.equal(j.answered, true);
    assert.equal((await wqPost({ action: "save", token: wqA.token, answers: wqAnswers }, { ip: "198.51.100.185" })).status, 409);
    psql(`update public.web_campaign_slots set held_until = now() - interval '1 minute' where submission_id = '${wqB.sid}'`);
    assert.equal((await wqPost({ action: "load", token: wqB.token }, { ip: "198.51.100.185" })).status, 410);
    assert.equal((await wqPost({ action: "save", token: wqB.token, answers: wqAnswers }, { ip: "198.51.100.185" })).status, 410);
    psql(`update public.web_campaign_slots set status = 'cancelled' where submission_id = '${wqA.sid}'`);
    assert.equal((await wqPost({ action: "load", token: wqA.token }, { ip: "198.51.100.185" })).status, 410);
    // 枠が終わった案件には出し直せない
    const ended = await rpc("admin_web_questions_reissue", { p_submission: wqA.sid, p_hash: sha256(randomBytes(32).toString("base64url")) });
    assert.notEqual(ended.status, 200);
    assert.match(await ended.text(), /invalid_state/);
    // ゴミ箱の申込にも出し直せない（Web 制作でないとは言わない）
    psql(`update public.submissions set trashed_at = now() where id = '${wqB.sid}'`);
    const trashed = await rpc("admin_web_questions_reissue", { p_submission: wqB.sid, p_hash: sha256(randomBytes(32).toString("base64url")) });
    assert.notEqual(trashed.status, 200);
    const tt = await trashed.text();
    assert.match(tt, /invalid_state/);
    assert.ok(!tt.includes("not_web_order"), tt);
  });

  await check("テスト送信: Web 制作の申込にも合言葉を返す。テストデータの削除で質問フォームも消える", async () => {
    const r = await testPost("submit", webOrder("wq-test@example.com"));
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.match(j.questions?.token ?? "", /^[A-Za-z0-9_-]{43}$/);
    assert.ok(j.test);
    const sid = psql(`select id from public.submissions where receipt_no = '${j.receipt}'`);
    assert.equal(psql(`select is_test from public.submissions where id = '${sid}'`), "t");
    assert.equal(psql(`select count(*) from public.web_questionnaires where submission_id = '${sid}'`), "1");
    assert.equal((await rpc("admin_delete_test_data", {})).status, 200);
    assert.equal(psql(`select count(*) from public.web_questionnaires where submission_id = '${sid}'`), "0");
    assert.equal((await wqPost({ action: "load", token: j.questions.token }, { ip: "198.51.100.186" })).status, 401);
  });

  psql("update public.web_campaigns set status = 'paused' where id = 'start-2026'");
}

await check("申込の内容（payload）は JSON のオブジェクトとして保存される（文字列ではない）", async () => {
  const r = await (await post(lesson, { ip: "203.0.113.99" })).json();
  assert.equal(psql(`select jsonb_typeof(payload) from public.submissions where receipt_no = '${r.receipt}'`), "object");
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
