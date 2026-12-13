#!/usr/bin/env node
// 旧サイトと新サイトの SEO 監査（クロール）。GitHub Actions「SEO audit」から動かす（.github/workflows/seo-audit.yml）。
//
// 調べること: ページ数・ステータス・リダイレクト・title・meta description・H1・canonical・robots・hreflang・
//   構造化データ・本文の量・内部リンク（孤立ページ・リンク切れ）・サイトマップ・計測タグ・所有確認タグ・
//   旧サイトの楽譜ページと新サイトの作品ページの対応・（取れれば）PageSpeed Insights のモバイル指標
//
// 方針:
// - 実測できなかった項目は推測で埋めず「未確認」と書く
// - 旧サイトは robots.txt の Crawl-delay（5 秒）を守り、1 本ずつ取りに行く。旧サイトに書き込みはしない
// - 取得するのは HTML だけ（JavaScript は実行しない＝Googlebot が最初に受け取る本文）
//
// 使い方: node scripts/seo-audit.mjs --out ../seo-audit-out [--old https://www.mukkoo0701music.jp] [--new https://straura.jp] [--max-old 600] [--max-new 3000]
//   環境変数 PAGESPEED_API_KEY があれば PageSpeed Insights に使う（無くても少数なら動く。失敗したら未確認）

import fs from "node:fs";
import path from "node:path";
import { csvRow, looksLikeScorePage, normalizeUrl, parsePage, parseRobots, parseSitemap, robotsAllowed, summarize, titleKeyword } from "./lib/seoAudit.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => (a.startsWith("--") ? [...acc, [a.slice(2), arr[i + 1]?.startsWith("--") || arr[i + 1] == null ? "1" : arr[i + 1]]] : acc), []),
);
const OUT = path.resolve(args.out ?? "seo-audit-out");
const OLD = (args.old ?? "https://www.mukkoo0701music.jp").replace(/\/$/, "");
const NEW = (args.new ?? "https://straura.jp").replace(/\/$/, "");
const MAX_OLD = Number(args["max-old"] ?? 600);
const MAX_NEW = Number(args["max-new"] ?? 3000);
const UA = "Mozilla/5.0 (compatible; STRAURA-SEO-Audit/1.0; +https://straura.jp/)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

// ホストごとの間隔（ミリ秒）。robots.txt・サイトマップ・リダイレクトの各段を含め、そのホストへのすべての通信の間をあける
const hostDelay = new Map();
const hostLast = new Map();
async function throttle(url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return;
  }
  const delay = hostDelay.get(host) ?? 0;
  // 並列の worker が同時に来ても順番に間隔があくよう、予約してから待つ
  const at = Math.max(Date.now(), (hostLast.get(host) ?? 0) + delay);
  hostLast.set(host, at);
  if (at > Date.now()) await sleep(at - Date.now());
}

async function get(url, { redirect = "manual", timeout = 25000 } = {}) {
  await throttle(url);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect, signal: ctl.signal, headers: { "user-agent": UA, accept: "text/html,application/xml;q=0.9,*/*;q=0.8", "accept-language": "ja,en;q=0.8" } });
    const type = res.headers.get("content-type") ?? "";
    const body = /html|xml|text|json/.test(type) || res.status >= 300 ? await res.text() : "";
    return { status: res.status, headers: res.headers, body, type, ms: Date.now() - started };
  } catch (e) {
    return { status: 0, error: String(e?.message ?? e), headers: new Headers(), body: "", type: "", ms: Date.now() - started };
  } finally {
    clearTimeout(t);
  }
}

/** リダイレクトを 1 段ずつたどって記録する */
async function fetchPage(url) {
  const chain = [];
  let cur = url;
  for (let i = 0; i < 6; i++) {
    const r = await get(cur);
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      const next = normalizeUrl(r.headers.get("location"), cur);
      chain.push({ from: cur, status: r.status, to: next });
      cur = next;
      continue;
    }
    const xr = (r.headers.get("x-robots-tag") ?? "").toLowerCase();
    return {
      url,
      // リダイレクトしたページは最初の段の 3xx を status にする（最終的な 200 と混ぜない）
      status: chain.length ? chain[0].status : r.status,
      finalStatus: r.status,
      redirected: chain.length > 0,
      redirectChain: chain,
      finalUrl: cur,
      ms: r.ms,
      error: r.error,
      xRobotsNoindex: /noindex/.test(xr),
      data: r.status === 200 && /html/.test(r.type) ? parsePage(r.body, cur) : null,
      _html: r.status === 200 && /html/.test(r.type) ? r.body : null,
    };
  }
  return { url, status: 0, error: "too many redirects", redirectChain: chain, finalUrl: cur, data: null };
}

async function readSitemaps(base, robots) {
  const roots = robots.sitemaps.length ? robots.sitemaps : [`${base}/sitemap.xml`];
  const urls = new Set();
  const seen = new Set();
  const notes = [];
  const queue = [...roots];
  while (queue.length) {
    const sm = queue.shift();
    if (seen.has(sm)) continue;
    seen.add(sm);
    const r = await get(sm, { redirect: "follow" });
    if (r.status !== 200) {
      notes.push(`${sm}: HTTP ${r.status || r.error}`);
      continue;
    }
    const { isIndex, locs } = parseSitemap(r.body);
    if (isIndex) queue.push(...locs);
    else locs.forEach((l) => urls.add(normalizeUrl(l)));
    notes.push(`${sm}: ${isIndex ? "index" : "urlset"} ${locs.length} 件`);
  }
  return { urls: [...urls].filter(Boolean), notes };
}

/** サイトマップの URL ＋ そこから見つかった同じサイトの HTML ページを、上限まで取りに行く */
async function crawl(base, { max, concurrency, robotsRes }) {
  const robots = parseRobots(robotsRes.status === 200 ? robotsRes.body : "");
  const sm = await readSitemaps(base, robots);
  const host = new URL(base).hostname.replace(/^www\./, "");
  const crawlable = (u) => robotsAllowed(robots.rules, u);
  const skipExt = /\.(pdf|jpe?g|png|gif|webp|svg|zip|mp3|mp4|css|js|ico|xml|txt|json)$/i;
  const start = normalizeUrl(`${base}/`);
  const queue = [start, ...sm.urls];
  const seen = new Set();
  const pages = [];
  let idx = 0;
  async function worker() {
    while (pages.length < max) {
      if (idx >= queue.length) {
        // ほかの worker がまだ取得中なら、新しいリンクが積まれるのを待つ
        if (inflight === 0) return;
        await sleep(200);
        continue;
      }
      const u = queue[idx++];
      if (!u || seen.has(u)) continue;
      seen.add(u);
      if (new URL(u).hostname.replace(/^www\./, "") !== host || skipExt.test(new URL(u).pathname) || !crawlable(u)) continue;
      inflight++;
      const p = await fetchPage(u);
      inflight--;
      p.inSitemap = sm.urls.includes(u);
      pages.push(p);
      if (p.redirected && p.finalUrl && !seen.has(p.finalUrl)) queue.push(p.finalUrl);
      if (p.data) for (const l of p.data.internalLinks) if (!seen.has(l)) queue.push(l);
      if (pages.length % 50 === 0) console.log(`  ${base}: ${pages.length} ページ`);
    }
  }
  let inflight = 0;
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { robots, robotsStatus: robotsRes.status, sitemap: sm, pages, truncated: pages.length >= max };
}

async function pagespeed(url) {
  const key = process.env.PAGESPEED_API_KEY ? `&key=${process.env.PAGESPEED_API_KEY}` : "";
  const r = await get(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile&category=performance${key}`, { redirect: "follow", timeout: 90000 });
  if (r.status !== 200) return { url, status: "未確認", reason: `HTTP ${r.status || r.error}` };
  try {
    const j = JSON.parse(r.body);
    const field = j.loadingExperience?.metrics ?? {};
    const audits = j.lighthouseResult?.audits ?? {};
    return {
      url,
      status: "ok",
      labScore: Math.round((j.lighthouseResult?.categories?.performance?.score ?? NaN) * 100),
      labLcpMs: Math.round(audits["largest-contentful-paint"]?.numericValue ?? NaN),
      labCls: audits["cumulative-layout-shift"]?.numericValue ?? null,
      labTbtMs: Math.round(audits["total-blocking-time"]?.numericValue ?? NaN),
      fieldLcpMs: field.LARGEST_CONTENTFUL_PAINT_MS?.percentile ?? "未確認（実利用データなし）",
      fieldInpMs: field.INTERACTION_TO_NEXT_PAINT?.percentile ?? "未確認（実利用データなし）",
      fieldCls: field.CUMULATIVE_LAYOUT_SHIFT_SCORE?.percentile != null ? field.CUMULATIVE_LAYOUT_SHIFT_SCORE.percentile / 100 : "未確認（実利用データなし）",
      fieldCategory: j.loadingExperience?.overall_category ?? "未確認",
    };
  } catch (e) {
    return { url, status: "未確認", reason: String(e) };
  }
}

function pagesCsv(pages) {
  const head = ["url", "status", "final_url", "in_sitemap", "noindex", "title", "title_len", "description_len", "h1_count", "h1", "canonical", "canonical_self", "hreflang_count", "jsonld_types", "text_length", "internal_links", "lang", "ms"];
  const rows = pages.map((p) => {
    const d = p.data;
    return csvRow([p.url, p.status, p.finalUrl !== p.url ? p.finalUrl : "", p.inSitemap ? 1 : 0, d ? (d.noindex || p.xRobotsNoindex ? 1 : 0) : "", d?.title, d?.title.length, d?.description.length, d?.h1.length, d?.h1[0], d?.canonical, d ? (d.canonical === p.url ? 1 : 0) : "", d?.hreflang.length, d?.jsonldTypes.join(" "), d?.textLength, d?.internalLinks.length, d?.lang, p.ms]);
  });
  return "﻿" + [csvRow(head), ...rows].join("\n") + "\n";
}

/** 旧サイトの楽譜ページ ⇔ 新サイトの作品ページ（catalog.json の editions[].oldSiteUrl を正とする） */
function legacyMap(oldPages, newPages) {
  const catalog = JSON.parse(fs.readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8")).works;
  // http／https・www の有無の違いは同じページとして扱う（catalog には http:// の URL も残っている）
  const key = (u) => (normalizeUrl(u) ?? "").replace(/^https?:\/\/(www\.)?/, "");
  // 同じ旧 URL を複数の作品が使っていることがある（例: ポッパーのチェロ協奏曲集）ので、値は配列
  const byOld = new Map();
  for (const w of catalog) for (const e of w.editions) if (e.oldSiteUrl) byOld.set(key(e.oldSiteUrl), [...(byOld.get(key(e.oldSiteUrl)) ?? []).filter((x) => x.w.id !== w.id), { w, url: e.oldSiteUrl }]);
  const lookup = (u) => (byOld.get(key(u)) ?? []).map((x) => x.w);
  const newSet = new Map(newPages.map((p) => [p.url, p]));
  // 新サイトの URL の状態。クロールしていない URL は「未確認」（無いとは言わない）
  const workCols = (w) => {
    if (!w) return { work_id: "", new_ja: "", new_ja_status: "", new_en: "", new_en_status: "" };
    const ja = `${NEW}/ja/scores/${w.id}/`;
    const en = `${NEW}/en/scores/${w.id}/`;
    return { work_id: w.id, new_ja: ja, new_ja_status: newSet.get(ja)?.status ?? "未確認（未クロール）", new_en: en, new_en_status: newSet.get(en)?.status ?? "未確認（未クロール）" };
  };
  const rows = [];
  const seenKeys = new Set();
  for (const p of oldPages) {
    const found = [...new Set([...lookup(p.url), ...lookup(p.finalUrl ?? "")])];
    if (!found.length && !looksLikeScorePage(p.url, p.data?.title)) continue;
    seenKeys.add(key(p.url));
    if (p.finalUrl) seenKeys.add(key(p.finalUrl));
    const base = { old_url: p.url, old_status: p.status, old_title: p.data?.title ?? "", keyword_guess: titleKeyword(p.data?.title ?? ""), links_to_new: p._html ? (p._html.includes("straura.jp") ? 1 : 0) : "" };
    if (!found.length) rows.push({ ...base, ...workCols(null), match: "未対応" });
    for (const w of found) rows.push({ ...base, ...workCols(w), match: "catalog" });
  }
  // catalog にあるのに旧サイトのクロールで見つからなかった oldSiteUrl（上限での打ち切りを含む）
  for (const [k, list] of byOld) if (!seenKeys.has(k)) for (const { w, url } of list) rows.push({ old_url: url, old_status: "未クロール", old_title: "", keyword_guess: "", links_to_new: "", ...workCols(w), match: "catalog（クロールで見つからない）" });
  return rows;
}

function list(arr, n = 15) {
  if (!arr?.length) return "なし";
  const items = arr.slice(0, n).map((x) => `- ${typeof x === "string" ? x : JSON.stringify(x)}`);
  return items.join("\n") + (arr.length > n ? `\n- …ほか ${arr.length - n} 件` : "");
}

async function main() {
  const startedAt = new Date().toISOString();
  console.log(`新サイト ${NEW} をクロール`);
  hostDelay.set(new URL(NEW).hostname, 100);
  const newRobotsRes = await get(`${NEW}/robots.txt`, { redirect: "follow" });
  hostDelay.set(new URL(NEW).hostname, Math.max(100, (parseRobots(newRobotsRes.body).crawlDelay ?? 0) * 1000));
  const neu = await crawl(NEW, { max: MAX_NEW, concurrency: 4, robotsRes: newRobotsRes });
  console.log(`旧サイト ${OLD} をクロール（Crawl-delay を守る）`);
  // robots.txt を読む前から 5 秒あける。Crawl-delay が数字でない・無いときも 5 秒（旧サイトの robots.txt の値）
  const oldHosts = [new URL(OLD).hostname, new URL(OLD).hostname.replace(/^www\./, ""), `www.${new URL(OLD).hostname.replace(/^www\./, "")}`];
  oldHosts.forEach((h) => hostDelay.set(h, 5000));
  const oldRobotsRes = await get(`${OLD}/robots.txt`, { redirect: "follow" });
  const oldDelay = Math.max(1000, (parseRobots(oldRobotsRes.body).crawlDelay ?? 5) * 1000);
  oldHosts.forEach((h) => hostDelay.set(h, oldDelay));
  const old = await crawl(OLD, { max: MAX_OLD, concurrency: 1, robotsRes: oldRobotsRes });

  const sNew = summarize(neu.pages, { sitemapUrls: neu.sitemap.urls });
  const sOld = summarize(old.pages, { sitemapUrls: old.sitemap.urls });
  const map = legacyMap(old.pages, neu.pages);

  const psTargets = [`${NEW}/ja/`, `${NEW}/ja/scores/`, neu.sitemap.urls.find((u) => /\/ja\/scores\/[^/]+\/$/.test(u) && !/category/.test(u)), `${OLD}/`, old.pages.find((p) => looksLikeScorePage(p.url, p.data?.title))?.url].filter(Boolean);
  const ps = [];
  for (const u of psTargets) {
    ps.push(await pagespeed(u));
    await sleep(2000);
  }

  const strip = (pages) => pages.map(({ _html, ...p }) => p);
  fs.writeFileSync(path.join(OUT, "pages-new.csv"), pagesCsv(neu.pages));
  fs.writeFileSync(path.join(OUT, "pages-old.csv"), pagesCsv(old.pages));
  const mapHead = Object.keys(map[0] ?? { old_url: "" });
  fs.writeFileSync(path.join(OUT, "legacy-map.csv"), "﻿" + [csvRow(mapHead), ...map.map((r) => csvRow(mapHead.map((k) => r[k])))].join("\n") + "\n");
  const summary = {
    startedAt,
    finishedAt: new Date().toISOString(),
    new: { base: NEW, robotsStatus: neu.robotsStatus, robots: neu.robots, sitemap: { count: neu.sitemap.urls.length, notes: neu.sitemap.notes }, truncated: neu.truncated, ...sNew },
    old: { base: OLD, robotsStatus: old.robotsStatus, robots: old.robots, sitemap: { count: old.sitemap.urls.length, notes: old.sitemap.notes }, truncated: old.truncated, ...sOld },
    legacy: {
      scorePagesOnOld: new Set(map.filter((r) => r.old_status !== "未クロール").map((r) => r.old_url)).size,
      mapped: map.filter((r) => r.work_id).length,
      unmapped: map.filter((r) => !r.work_id).map((r) => ({ url: r.old_url, title: r.old_title })),
      newPageMissing: map.filter((r) => r.work_id && r.new_ja_status !== 200).map((r) => ({ old: r.old_url, ja: r.new_ja, status: r.new_ja_status })),
      oldPagesLinkingToNew: new Set(map.filter((r) => r.links_to_new === 1).map((r) => r.old_url)).size,
    },
    pagespeed: ps,
    notMeasured: ["Search Console の表示回数・クリック・掲載順位（API の認証情報が無い）", "GA4 の訪問者数（API の認証情報が無い）", "Google のインデックス登録数（Search Console でしか正確に分からない）", "JavaScript 実行後の描画（この監査は HTML だけを見る）"],
  };
  fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(OUT, "pages-new.json"), JSON.stringify(strip(neu.pages)));
  fs.writeFileSync(path.join(OUT, "pages-old.json"), JSON.stringify(strip(old.pages)));

  const sec = (label, s, site) => `## ${label}（${site.base}）

| 項目 | 値 |
|---|---|
| robots.txt | HTTP ${site.robotsStatus}・Crawl-delay ${site.robots.crawlDelay ?? "なし"}・全体ブロック ${site.robots.disallowAll ? "あり" : "なし"} |
| sitemap の URL 数 | ${site.sitemap.count}（${site.sitemap.notes.join(" / ")}） |
| クロールしたページ | ${s.crawled}${site.truncated ? "（上限で打ち切り）" : ""}・200 は ${s.ok}・ステータス内訳 ${JSON.stringify(s.statusCounts)} |
| インデックス可能（noindex なし） | ${s.indexable} |
| title なし／description なし | ${s.missingTitle.length}／${s.missingDescription.length} |
| title 重複／description 重複（グループ数） | ${s.duplicateTitles.length}／${s.duplicateDescriptions.length} |
| H1 なし／H1 複数 | ${s.h1Missing.length}／${s.h1Multiple.length} |
| canonical なし／他 URL を指す | ${s.canonicalMissing.length}／${s.canonicalOther.length} |
| hreflang があるページ | ${s.hreflangPages} |
| 構造化データがあるページ | ${s.jsonldPages}（${JSON.stringify(s.jsonldTypes)}）・壊れた JSON-LD ${s.jsonldErrors.length} |
| 本文 400 字未満のページ | ${s.thinPages.length} |
| sitemap にあるが内部リンクが無い（孤立） | ${s.orphansInSitemap.length}${site.truncated ? "（上限で打ち切ったため、クロールしていないページからのリンクは未確認）" : ""} |
| 内部リンク切れ | ${s.brokenInternalLinks.length} |
| sitemap にあるのに 200 でない／noindex | ${s.sitemapNon200.length}／${s.noindexInSitemap.length} |
| リダイレクトしたページ | ${s.redirects.length} |
| 計測タグ | ${s.analyticsIds.join(" ") || "見つからない"} |
| 所有確認タグ（Google／Bing） | ${s.googleVerification ? "あり" : "なし（DNS など別の方法で確認済みの可能性あり＝未確認）"}／${s.bingVerification ? "あり" : "なし"} |

### title 重複
${list(s.duplicateTitles.map((d) => `${d.value}（${d.urls.length} ページ）`))}

### 孤立ページ
${list(s.orphansInSitemap)}

### 内部リンク切れ
${list(s.brokenInternalLinks)}

### sitemap にあるのに 200 でない
${list(s.sitemapNon200)}

### canonical が他 URL
${list(s.canonicalOther)}
`;

  const md = `# SEO 監査（自動）${startedAt.slice(0, 10)}

実行: ${startedAt} 〜 ${summary.finishedAt}（scripts/seo-audit.mjs）。HTML だけを取得し、JavaScript は実行していない。

${sec("新サイト", sNew, summary.new)}
${sec("旧サイト", sOld, summary.old)}
## 旧サイトの楽譜ページと新サイトの対応

- 旧サイトで見つかった楽譜ページ: ${summary.legacy.scorePagesOnOld}
- 新サイトの作品と対応づけ済み（行数。1 つの旧ページが複数の作品に対応することがある）: ${summary.legacy.mapped}
- 対応先が無い旧ページ: ${summary.legacy.unmapped.length}
- 対応先の新ページが 200 でない: ${summary.legacy.newPageMissing.length}
- straura.jp へのリンクを含む旧楽譜ページ: ${summary.legacy.oldPagesLinkingToNew}

### 対応先が無い旧ページ
${list(summary.legacy.unmapped.map((u) => `${u.title} ${u.url}`), 40)}

## PageSpeed Insights（モバイル）
${ps.map((p) => `- ${p.url}: ${p.status === "ok" ? `ラボ ${p.labScore} 点・LCP ${p.labLcpMs}ms・CLS ${p.labCls}・TBT ${p.labTbtMs}ms／実利用 LCP ${p.fieldLcpMs}・INP ${p.fieldInpMs}・CLS ${p.fieldCls}（${p.fieldCategory}）` : `未確認（${p.reason}）`}`).join("\n")}

## 未確認の項目
${summary.notMeasured.map((x) => `- ${x}`).join("\n")}
`;
  fs.writeFileSync(path.join(OUT, "summary.md"), md);
  console.log(md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
