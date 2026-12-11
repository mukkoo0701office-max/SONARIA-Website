import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { ga4Table, ranges, serviceAccountJwt, sumGsc } from "../scripts/lib/seoMetrics.mjs";

test("期間は日本時間で、確定待ちの日数だけ前で終わる", () => {
  const r = ranges(new Date("2026-12-11T00:00:00Z"), 3);
  assert.deepEqual(r.d1, { start: "2026-12-08", end: "2026-12-08" });
  assert.equal(r.d7.start, "2026-12-02");
  assert.equal(r.d28.start, "2026-11-11");
});

test("掲載順位は表示回数で重み付けして平均する", () => {
  const s = sumGsc([{ clicks: 1, impressions: 10, position: 2 }, { clicks: 3, impressions: 30, position: 6 }]);
  assert.equal(s.clicks, 4);
  assert.equal(s.impressions, 40);
  assert.equal(s.ctr, 0.1);
  assert.equal(s.position, 5);
  assert.equal(sumGsc([]).position, null);
});

test("GA4 の表を次元の値ごとにまとめる", () => {
  const t = ga4Table({ metricHeaders: [{ name: "activeUsers" }], rows: [{ dimensionValues: [{ value: "Japan" }], metricValues: [{ value: "12" }] }] });
  assert.deepEqual(t, { Japan: { activeUsers: 12 } });
  assert.deepEqual(ga4Table({ metricHeaders: [{ name: "sessions" }], rows: [{ metricValues: [{ value: "3" }] }] }), { total: { sessions: 3 } });
});

test("サービスアカウントの JWT は鍵で検証できる", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwt = serviceAccountJwt({ client_email: "a@b.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }, ["s1", "s2"], 1000);
  const [h, c, sig] = jwt.split(".");
  assert.equal(JSON.parse(Buffer.from(c, "base64url")).scope, "s1 s2");
  assert.ok(crypto.createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, Buffer.from(sig, "base64url")));
});
