#!/usr/bin/env node
// 旧サイトと新サイトの検索・アクセスの数値を、同じ表で比べるために集める（GitHub Actions「SEO metrics」）。
//
// 集める数値（1日・7日・28日）:
//   Search Console … 検索クリック・表示回数・CTR・平均掲載順位・ページ別の流入・検索語・国別
//   GA4            … 訪問者数（activeUsers）・セッション・表示回数・国別・楽譜のダウンロード（イベント score_download）
//
// 必要な設定（運営者が登録する。未登録の項目は「未確認」と書いて終わる。失敗にはしない）:
//   Actions Secrets  GOOGLE_SERVICE_ACCOUNT_JSON … Google Cloud のサービスアカウントの JSON 鍵
//     （そのメールアドレスを Search Console の各プロパティに「制限付き」ユーザーとして、GA4 の各プロパティに「閲覧者」として追加する）
//   Actions Variables（任意）
//     GSC_SITE_NEW / GSC_SITE_OLD   … Search Console のプロパティ（例 sc-domain:straura.jp）。未設定なら見えるプロパティから探す
//     GA4_PROPERTY_NEW / GA4_PROPERTY_OLD … GA4 のプロパティ ID（数字）。未設定なら見えるプロパティの一覧だけを出す
//
// 使い方: node scripts/seo-metrics.mjs --out ../seo-metrics-out

import fs from "node:fs";
import path from "node:path";
import { ga4Table, ranges, serviceAccountJwt, sumGsc } from "./lib/seoMetrics.mjs";

const outArg = process.argv.indexOf("--out");
const OUT = path.resolve(outArg > 0 ? process.argv[outArg + 1] : "seo-metrics-out");
fs.mkdirSync(OUT, { recursive: true });

const SITES = {
  new: { label: "新サイト（straura.jp）", gscEnv: process.env.GSC_SITE_NEW, gscGuess: ["sc-domain:straura.jp", "https://straura.jp/"], ga4: process.env.GA4_PROPERTY_NEW, ga4Guess: /straura|sonaria/i },
  old: { label: "旧サイト（www.mukkoo0701music.jp）", gscEnv: process.env.GSC_SITE_OLD, gscGuess: ["sc-domain:mukkoo0701music.jp", "https://www.mukkoo0701music.jp/", "http://www.mukkoo0701music.jp/"], ga4: process.env.GA4_PROPERTY_OLD, ga4Guess: /mukkoo|向山|jimdo/i },
};

async function token(sa) {
  const jwt = serviceAccountJwt(sa, ["https://www.googleapis.com/auth/webmasters.readonly", "https://www.googleapis.com/auth/analytics.readonly"]);
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }) });
  if (!res.ok) throw new Error(`トークンの取得に失敗（HTTP ${res.status}）`);
  return (await res.json()).access_token;
}

async function api(tok, url, body) {
  const res = await fetch(url, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

async function gsc(tok, site, r) {
  const q = (range, extra = {}) => api(tok, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, { startDate: range.start, endDate: range.end, dataState: "final", ...extra }).then((j) => j.rows ?? []);
  const out = {};
  for (const [k, range] of Object.entries(r)) out[k] = { ...range, ...sumGsc(await q(range)) };
  out.topPages = (await q(r.d28, { dimensions: ["page"], rowLimit: 50 })).map((x) => ({ page: x.keys[0], clicks: x.clicks, impressions: x.impressions, ctr: x.ctr, position: x.position }));
  out.topQueries = (await q(r.d28, { dimensions: ["query"], rowLimit: 50 })).map((x) => ({ query: x.keys[0], clicks: x.clicks, impressions: x.impressions, ctr: x.ctr, position: x.position }));
  out.countries = (await q(r.d28, { dimensions: ["country"], rowLimit: 20 })).map((x) => ({ country: x.keys[0], clicks: x.clicks, impressions: x.impressions }));
  return out;
}

async function ga4(tok, prop, r) {
  const run = (range, body) => api(tok, `https://analyticsdata.googleapis.com/v1beta/properties/${prop}:runReport`, { dateRanges: [{ startDate: range.start, endDate: range.end }], ...body });
  const metrics = [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }];
  const out = {};
  // GA4 は前日まで確定するので、Search Console より遅れを短くする
  for (const [k, range] of Object.entries(r)) out[k] = { ...range, ...(ga4Table(await run(range, { metrics })).total ?? {}) };
  out.countries = ga4Table(await run(r.d28, { dimensions: [{ name: "country" }], metrics: [{ name: "activeUsers" }], limit: 20, orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }] }));
  out.downloads = {};
  for (const [k, range] of Object.entries(r)) {
    const t = ga4Table(await run(range, { dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "score_download" } } } }));
    out.downloads[k] = t.score_download?.eventCount ?? 0;
  }
  return out;
}

const fmt = (v, d = 0) => (typeof v === "number" ? v.toLocaleString("ja-JP", { maximumFractionDigits: d }) : v ?? "未確認");

async function main() {
  const result = { generatedAt: new Date().toISOString(), sites: {}, notes: [] };
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    result.notes.push("GOOGLE_SERVICE_ACCOUNT_JSON が未登録のため、Search Console・GA4 の数値はすべて未確認");
  } else {
    let tok = null;
    try {
      tok = await token(JSON.parse(raw));
    } catch (e) {
      result.notes.push(`認証に失敗したため未確認: ${e.message}`);
    }
    if (tok) {
      const gscSites = await api(tok, "https://www.googleapis.com/webmasters/v3/sites").then((j) => (j.siteEntry ?? []).map((s) => s.siteUrl)).catch((e) => (result.notes.push(`Search Console のプロパティ一覧を取得できない: ${e.message}`), []));
      const ga4Props = await api(tok, "https://analyticsadmin.googleapis.com/v1beta/accountSummaries").then((j) => (j.accountSummaries ?? []).flatMap((a) => (a.propertySummaries ?? []).map((p) => ({ id: p.property.replace("properties/", ""), name: p.displayName })))).catch((e) => (result.notes.push(`GA4 のプロパティ一覧を取得できない: ${e.message}`), []));
      result.visible = { gscSites, ga4Props };
      for (const [key, s] of Object.entries(SITES)) {
        const site = { label: s.label };
        const gscSite = s.gscEnv || s.gscGuess.find((g) => gscSites.includes(g));
        site.gscProperty = gscSite ?? "未確認（サービスアカウントから見えるプロパティが無い）";
        if (gscSite) site.gsc = await gsc(tok, gscSite, ranges(new Date(), 3)).catch((e) => ({ error: e.message }));
        const prop = s.ga4 || (ga4Props.filter((p) => s.ga4Guess.test(p.name)).length === 1 ? ga4Props.find((p) => s.ga4Guess.test(p.name)).id : null);
        site.ga4Property = prop ?? "未確認（GA4_PROPERTY_* が未設定で、名前からも決められない）";
        if (prop) site.ga4 = await ga4(tok, prop, ranges(new Date(), 1)).catch((e) => ({ error: e.message }));
        result.sites[key] = site;
      }
    }
  }
  fs.writeFileSync(path.join(OUT, "metrics.json"), JSON.stringify(result, null, 2));

  const row = (label, f) => `| ${label} | ${["new", "old"].map((k) => f(result.sites[k]) ?? "未確認").join(" | ")} |`;
  const g = (k, m, d) => (s) => (s?.gsc?.[k] ? fmt(m === "ctr" ? s.gsc[k][m] * 100 : s.gsc[k][m], d) + (m === "ctr" ? "%" : "") : "未確認");
  const a = (k, m) => (s) => (s?.ga4?.[k] ? fmt(s.ga4[k][m]) : "未確認");
  const md = [
    `# 検索・アクセスの数値 ${result.generatedAt.slice(0, 10)}`,
    "",
    ...result.notes.map((n) => `- ${n}`),
    "",
    "| 指標 | 新サイト | 旧サイト |",
    "|---|---|---|",
    ...["d1", "d7", "d28"].flatMap((k) => {
      const n = { d1: "1日", d7: "7日", d28: "28日" }[k];
      return [row(`訪問者数（${n}）`, a(k, "activeUsers")), row(`検索クリック（${n}）`, g(k, "clicks")), row(`検索表示回数（${n}）`, g(k, "impressions")), row(`CTR（${n}）`, g(k, "ctr", 1)), row(`平均掲載順位（${n}）`, g(k, "position", 1)), row(`楽譜ダウンロード（${n}）`, (s) => (s?.ga4?.downloads ? fmt(s.ga4.downloads[k]) : "未確認"))];
    }),
    "",
    "Search Console の数値は確定まで数日かかるため、3日前までの期間で集計している。",
  ].join("\n");
  fs.writeFileSync(path.join(OUT, "metrics.md"), md + "\n");
  console.log(md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
