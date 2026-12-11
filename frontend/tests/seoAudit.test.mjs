import { test } from "node:test";
import assert from "node:assert/strict";
import { looksLikeScorePage, normalizeUrl, parsePage, parseRobots, parseSitemap, summarize, titleKeyword } from "../scripts/lib/seoAudit.mjs";

const html = `<!doctype html><html lang="ja"><head>
<title>ベートーヴェン｜スプリング &amp; 楽譜</title>
<meta name="description" content="説明文">
<meta name="robots" content="noindex, follow">
<meta name="viewport" content="width=device-width">
<link rel="canonical" href="https://straura.jp/ja/scores/a/">
<link rel="alternate" hreflang="en" href="https://straura.jp/en/scores/a/">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"MusicComposition"},{"@type":"BreadcrumbList"}]}</script>
<script type="application/ld+json">{broken</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-HJT4YXBKPR"></script>
</head><body><h1>スプリング <span>ソナタ</span></h1>
<a href="/ja/scores/b/">b</a><a href="https://straura.jp/ja/scores/c/#x">c</a><a href="https://example.com/">ext</a><a href="mailto:a@b">m</a>
<script>var t="本文に数えない";</script></body></html>`;

test("ページの SEO 項目を取り出す", () => {
  const p = parsePage(html, "https://straura.jp/ja/scores/a/");
  assert.equal(p.title, "ベートーヴェン｜スプリング & 楽譜");
  assert.equal(p.description, "説明文");
  assert.equal(p.noindex, true);
  assert.equal(p.canonical, "https://straura.jp/ja/scores/a/");
  assert.deepEqual(p.hreflang, [{ lang: "en", href: "https://straura.jp/en/scores/a/" }]);
  assert.deepEqual(p.h1, ["スプリング ソナタ"]);
  assert.deepEqual(p.jsonldTypes, ["MusicComposition", "BreadcrumbList"]);
  assert.equal(p.jsonldErrors, 1);
  assert.deepEqual(p.internalLinks, ["https://straura.jp/ja/scores/b/", "https://straura.jp/ja/scores/c/"]);
  assert.equal(p.externalLinkCount, 1);
  assert.deepEqual(p.analytics, ["G-HJT4YXBKPR"]);
  assert.equal(p.lang, "ja");
  assert.ok(!p.textLength || p.textLength < 40, "script の中身を本文に数えない");
});

test("エンコードの違う同じ URL は同じ形になる", () => {
  const a = normalizeUrl("https://WWW.example.jp/2025/09/16/%e6%a5%bd%e8%ad%9c/#top");
  const b = normalizeUrl("https://www.example.jp/2025/09/16/楽譜/");
  assert.equal(a, b);
});

test("サイトマップとインデックスを読む", () => {
  assert.deepEqual(parseSitemap("<urlset><url><loc> https://a.jp/x?a=1&amp;b=2 </loc></url></urlset>"), { isIndex: false, locs: ["https://a.jp/x?a=1&b=2"] });
  assert.equal(parseSitemap("<sitemapindex><sitemap><loc>https://a.jp/s1.xml</loc></sitemap></sitemapindex>").isIndex, true);
});

test("robots.txt の Crawl-delay と全体ブロックを読む", () => {
  const r = parseRobots("User-agent: *\nDisallow: /app/\nAllow: /app/download/\nCrawl-delay: 5\n\nUser-agent: AhrefsBot\nDisallow: /\nSitemap: https://a.jp/sitemap.xml");
  assert.equal(r.crawlDelay, 5);
  assert.equal(r.disallowAll, false);
  assert.deepEqual(r.sitemaps, ["https://a.jp/sitemap.xml"]);
  assert.equal(parseRobots("User-agent: *\nDisallow: /").disallowAll, true);
});

test("旧サイトの楽譜ページの見分けと想定キーワード", () => {
  assert.equal(looksLikeScorePage("https://www.mukkoo0701music.jp/2025/09/16/x/", "アッコーライ 無料楽譜"), true);
  assert.equal(looksLikeScorePage("https://www.mukkoo0701music.jp/lesson/", "レッスン"), false);
  assert.equal(titleKeyword("アッコーライ作曲ヴァイオリン協奏曲第1番 無料楽譜 - 向山弦楽器塾"), "アッコーライ作曲ヴァイオリン協奏曲第1番 無料楽譜");
});

test("重複・孤立・リンク切れを数える", () => {
  const page = (url, o = {}) => ({ url, status: 200, finalUrl: url, data: { title: "T", description: "", noindex: false, h1: ["h"], canonical: url, hreflang: [], jsonldTypes: [], jsonldErrors: 0, textLength: 1000, internalLinks: [], viewport: true, analytics: [], ...o } });
  const pages = [page("https://a.jp/", { internalLinks: ["https://a.jp/b/", "https://a.jp/404/"] }), page("https://a.jp/b/"), page("https://a.jp/c/"), { url: "https://a.jp/404/", status: 404, data: null }];
  const s = summarize(pages, { sitemapUrls: ["https://a.jp/", "https://a.jp/b/", "https://a.jp/c/"] });
  assert.equal(s.duplicateTitles[0].urls.length, 3);
  assert.deepEqual(s.orphansInSitemap, ["https://a.jp/", "https://a.jp/c/"]);
  assert.deepEqual(s.brokenInternalLinks, [{ from: "https://a.jp/", to: "https://a.jp/404/", status: 404 }]);
  assert.equal(s.missingDescription.length, 3);
});
