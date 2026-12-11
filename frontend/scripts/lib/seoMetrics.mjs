// 検索・アクセスの数値（Search Console・GA4）を取りに行く部分の純粋な関数（テスト: tests/seoMetrics.test.mjs）
// 実行部分は scripts/seo-metrics.mjs。認証はサービスアカウント（JSON 鍵）の JWT で、追加のパッケージは使わない。

import crypto from "node:crypto";

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

/** サービスアカウントの JWT（Google の OAuth トークン交換に使う）を作る */
export function serviceAccountJwt(sa, scopes, now = Math.floor(Date.now() / 1000)) {
  const header = { alg: "RS256", typ: "JWT" };
  const claim = { iss: sa.client_email, scope: scopes.join(" "), aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claim))}`;
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.private_key);
  return `${unsigned}.${b64url(sig)}`;
}

/** 日本時間の日付（YYYY-MM-DD）。Search Console は数日遅れて確定するため、終わりの日は lagDays だけ前にする */
export function jstDate(d) {
  return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function ranges(today = new Date(), lagDays = 3) {
  const end = new Date(today.getTime() - lagDays * 86400000);
  const back = (n) => jstDate(new Date(end.getTime() - (n - 1) * 86400000));
  return { d1: { start: back(1), end: jstDate(end) }, d7: { start: back(7), end: jstDate(end) }, d28: { start: back(28), end: jstDate(end) } };
}

/** Search Console の行（clicks・impressions・ctr・position）を合計する。掲載順位は表示回数で重み付けした平均 */
export function sumGsc(rows = []) {
  const clicks = rows.reduce((s, r) => s + (r.clicks ?? 0), 0);
  const impressions = rows.reduce((s, r) => s + (r.impressions ?? 0), 0);
  const posW = rows.reduce((s, r) => s + (r.position ?? 0) * (r.impressions ?? 0), 0);
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? posW / impressions : null };
}

/** GA4 runReport の結果を { 次元の値: { 指標名: 数値 } } にする */
export function ga4Table(report) {
  const metricNames = (report?.metricHeaders ?? []).map((m) => m.name);
  const out = {};
  for (const row of report?.rows ?? []) {
    const key = (row.dimensionValues ?? []).map((d) => d.value).join(" / ") || "total";
    out[key] = Object.fromEntries(metricNames.map((n, i) => [n, Number(row.metricValues?.[i]?.value ?? 0)]));
  }
  return out;
}
