// SEO 監査の解析部分（ネットワークを使わない純粋な関数だけ。テスト: tests/seoAudit.test.mjs）
// 実行部分は scripts/seo-audit.mjs。旧サイト（Jimdo）と新サイト（straura.jp）を同じ物差しで測るため、
// どちらの HTML にも依存しない正規表現ベースの軽い解析にしている。

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function decodeEntities(s) {
  return String(s ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9#]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

const clean = (s) => decodeEntities(String(s ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

/** タグの属性値（name="..." / name='...' / name=...） */
export function attr(tag, name) {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function tags(html, name) {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
}

function metaContent(html, key, by = "name") {
  for (const t of tags(html, "meta")) if ((attr(t, by) ?? "").toLowerCase() === key) return attr(t, "content");
  return null;
}

/** URL の比較用の形（ホスト小文字・フラグメントなし・パスはデコードしてから再エンコード） */
export function normalizeUrl(u, base) {
  try {
    const x = new URL(u, base);
    x.hash = "";
    x.hostname = x.hostname.toLowerCase();
    let p;
    try {
      p = decodeURI(x.pathname);
    } catch {
      p = x.pathname;
    }
    x.pathname = encodeURI(p);
    return x.toString();
  } catch {
    return null;
  }
}

/** 1 ページ分の HTML から SEO に関係する項目を取り出す */
export function parsePage(html, pageUrl) {
  const head = (/<head[\s\S]*?<\/head>/i.exec(html) ?? [html])[0];
  const title = clean((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head) ?? [])[1] ?? "");
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => clean(m[1])).filter(Boolean);
  const links = tags(head, "link");
  const canonicalTag = links.find((t) => (attr(t, "rel") ?? "").toLowerCase().split(/\s+/).includes("canonical"));
  const hreflang = links
    .filter((t) => (attr(t, "rel") ?? "").toLowerCase() === "alternate" && attr(t, "hreflang"))
    .map((t) => ({ lang: attr(t, "hreflang"), href: normalizeUrl(attr(t, "href"), pageUrl) }));
  const jsonld = [];
  let jsonldErrors = 0;
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const walk = (d) => {
        if (Array.isArray(d)) return d.forEach(walk);
        if (d && typeof d === "object") {
          if (d["@type"]) jsonld.push(...[].concat(d["@type"]));
          if (d["@graph"]) walk(d["@graph"]);
        }
      };
      walk(data);
    } catch {
      jsonldErrors++;
    }
  }
  const body = (/<body[\s\S]*<\/body>/i.exec(html) ?? [html])[0]
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  const text = clean(body);
  const internal = new Set();
  const external = new Set();
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  for (const t of tags(html, "a")) {
    const href = attr(t, "href");
    if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
    const n = normalizeUrl(href, pageUrl);
    if (!n || !/^https?:/.test(n)) continue;
    (new URL(n).hostname.replace(/^www\./, "") === host ? internal : external).add(n);
  }
  const robots = (metaContent(head, "robots") ?? "").toLowerCase();
  const gaIds = [...new Set([...html.matchAll(/\b(G-[A-Z0-9]{6,12}|UA-\d{4,10}-\d{1,4}|GTM-[A-Z0-9]{4,10})\b/g)].map((m) => m[1]))];
  return {
    lang: attr((/<html\b[^>]*>/i.exec(html) ?? [""])[0], "lang"),
    title,
    description: (metaContent(head, "description") ?? "").trim(),
    robots,
    noindex: /\bnoindex\b/.test(robots),
    canonical: canonicalTag ? normalizeUrl(attr(canonicalTag, "href"), pageUrl) : null,
    hreflang,
    h1,
    ogTitle: !!metaContent(head, "og:title", "property"),
    ogImage: !!metaContent(head, "og:image", "property"),
    viewport: !!metaContent(head, "viewport"),
    googleVerification: !!metaContent(head, "google-site-verification"),
    bingVerification: !!metaContent(head, "msvalidate.01"),
    analytics: gaIds,
    jsonldTypes: [...new Set(jsonld)],
    jsonldErrors,
    textLength: text.length,
    internalLinks: [...internal],
    externalLinkCount: external.size,
  };
}

/** sitemap.xml（またはサイトマップインデックス）の <loc> を取り出す */
export function parseSitemap(xml) {
  const isIndex = /<sitemapindex\b/i.test(xml);
  const locs = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => decodeEntities(m[1].trim()));
  return { isIndex, locs };
}

/** robots.txt から Sitemap 行と、すべてのクローラー向けの Disallow を取り出す（監査の参考情報） */
export function parseRobots(txt) {
  const lines = String(txt ?? "").split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
  const sitemaps = lines.filter((l) => /^sitemap:/i.test(l)).map((l) => l.replace(/^sitemap:\s*/i, ""));
  const groups = [];
  let cur = null;
  for (const l of lines) {
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l);
    if (!m) continue;
    const [, k, v] = m;
    if (k.toLowerCase() === "user-agent") {
      if (!cur || cur.rules.length) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(v.toLowerCase());
    } else if (cur && /^(dis)?allow$/i.test(k)) cur.rules.push({ type: k.toLowerCase(), path: v });
    else if (cur && /^crawl-delay$/i.test(k)) cur.crawlDelay = Number(v);
  }
  const star = groups.find((g) => g.agents.includes("*"));
  return { sitemaps, crawlDelay: star?.crawlDelay ?? null, disallowAll: !!star?.rules.some((r) => r.type === "disallow" && r.path === "/"), groups };
}

/** 旧サイトの URL が楽譜ページらしいか（Jimdo のブログ記事 /YYYY/MM/DD/... で、題に「楽譜」を含む） */
export function looksLikeScorePage(url, title) {
  return /\/\d{4}\/\d{2}\/\d{2}\//.test(url) && /楽譜|score|sheet/i.test(title ?? "");
}

/** title の「|」「-」「｜」より前を、その検索で狙っている語（想定キーワード）として取り出す */
export function titleKeyword(title) {
  return String(title ?? "").split(/\s[|｜\-–—]\s|[|｜]/)[0].trim();
}

/** ページの一覧から、サイト全体の問題を数える（重要度は呼び出し側で決める） */
export function summarize(pages, { sitemapUrls = [] } = {}) {
  const ok = pages.filter((p) => p.status === 200 && p.data);
  const by = (f) => {
    const m = new Map();
    for (const p of ok) {
      const k = f(p);
      if (!k) continue;
      m.set(k, [...(m.get(k) ?? []), p.url]);
    }
    return [...m.entries()].filter(([, v]) => v.length > 1).map(([k, urls]) => ({ value: k, urls }));
  };
  const inbound = new Map();
  for (const p of ok) for (const l of p.data.internalLinks) if (l !== p.url) inbound.set(l, (inbound.get(l) ?? 0) + 1);
  const smSet = new Set(sitemapUrls);
  const crawled = new Map(pages.map((p) => [p.url, p]));
  const brokenTargets = new Set(pages.filter((p) => p.status >= 400 || p.status === 0).map((p) => p.url));
  const brokenLinks = [];
  for (const p of ok) for (const l of p.data.internalLinks) if (brokenTargets.has(l)) brokenLinks.push({ from: p.url, to: l, status: crawled.get(l)?.status });
  return {
    crawled: pages.length,
    ok: ok.length,
    statusCounts: pages.reduce((m, p) => ((m[p.status] = (m[p.status] ?? 0) + 1), m), {}),
    redirects: pages.filter((p) => p.redirectChain?.length).map((p) => ({ url: p.url, chain: p.redirectChain, final: p.finalUrl })),
    indexable: ok.filter((p) => !p.data.noindex && !p.xRobotsNoindex).length,
    noindex: ok.filter((p) => p.data.noindex || p.xRobotsNoindex).map((p) => p.url),
    noindexInSitemap: ok.filter((p) => (p.data.noindex || p.xRobotsNoindex) && smSet.has(p.url)).map((p) => p.url),
    sitemapNon200: pages.filter((p) => smSet.has(p.url) && p.status !== 200).map((p) => ({ url: p.url, status: p.status })),
    missingTitle: ok.filter((p) => !p.data.title).map((p) => p.url),
    missingDescription: ok.filter((p) => !p.data.description).map((p) => p.url),
    duplicateTitles: by((p) => p.data.title),
    duplicateDescriptions: by((p) => p.data.description),
    h1Missing: ok.filter((p) => p.data.h1.length === 0).map((p) => p.url),
    h1Multiple: ok.filter((p) => p.data.h1.length > 1).map((p) => p.url),
    canonicalMissing: ok.filter((p) => !p.data.canonical).map((p) => p.url),
    canonicalOther: ok.filter((p) => p.data.canonical && p.data.canonical !== p.url).map((p) => ({ url: p.url, canonical: p.data.canonical })),
    hreflangPages: ok.filter((p) => p.data.hreflang.length > 0).length,
    jsonldPages: ok.filter((p) => p.data.jsonldTypes.length > 0).length,
    jsonldErrors: ok.filter((p) => p.data.jsonldErrors > 0).map((p) => p.url),
    jsonldTypes: ok.reduce((m, p) => (p.data.jsonldTypes.forEach((t) => (m[t] = (m[t] ?? 0) + 1)), m), {}),
    thinPages: ok.filter((p) => p.data.textLength < 400 && !p.data.noindex).map((p) => ({ url: p.url, textLength: p.data.textLength })),
    orphansInSitemap: sitemapUrls.filter((u) => crawled.get(u)?.status === 200 && !inbound.get(u)),
    brokenInternalLinks: brokenLinks,
    missingViewport: ok.filter((p) => !p.data.viewport).map((p) => p.url),
    analyticsIds: [...new Set(ok.flatMap((p) => p.data.analytics))],
    googleVerification: ok.some((p) => p.data.googleVerification),
    bingVerification: ok.some((p) => p.data.bingVerification),
  };
}

/** CSV の 1 行（Excel で文字化けしないよう、呼び出し側で先頭に BOM を付ける） */
export function csvRow(cells) {
  return cells.map((c) => {
    const s = c == null ? "" : String(c);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",");
}
