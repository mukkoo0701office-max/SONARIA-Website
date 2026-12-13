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

/**
 * robots.txt を RFC 9309（Google と同じ規則）で読む。tools/score-migration/audit.py の Robots と同じ考え方:
 * - User-agent 行が続く間だけ同じグループにまとめる（Crawl-delay だけのグループも 1 つのグループ）
 * - 自分の名前のグループが無ければ * のグループを使う
 * - 判定は「最も長く一致した規則」。同じ長さなら Allow を優先する。* と末尾の $、クエリ込みのパスに対応
 */
export function parseRobots(txt, agent = "straura-seo-audit") {
  const lines = String(txt ?? "").split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
  const sitemaps = [];
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const l of lines) {
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].trim();
    if (k === "sitemap") {
      sitemaps.push(v);
      continue;
    }
    if (k === "user-agent") {
      if (!lastWasAgent || !cur) groups.push((cur = { agents: [], rules: [], crawlDelay: null }));
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (k === "allow" || k === "disallow") cur.rules.push({ type: k, path: v });
    else if (k === "crawl-delay" && Number.isFinite(Number(v))) cur.crawlDelay = Number(v);
  }
  const token = agent.toLowerCase();
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && token.includes(a)));
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  const rules = chosen.flatMap((g) => g.rules);
  const delays = chosen.map((g) => g.crawlDelay).filter((d) => d != null);
  return {
    sitemaps,
    groups,
    rules,
    crawlDelay: delays.length ? Math.max(...delays) : null,
    disallowAll: !robotsAllowed(rules, "https://x/") && !robotsAllowed(rules, "https://x/a"),
  };
}

const enc = (s, safe) => {
  let d;
  try {
    d = decodeURIComponent(s);
  } catch {
    d = s;
  }
  return [...d].map((c) => (safe.includes(c) || /[A-Za-z0-9\-._~]/.test(c) ? c : encodeURIComponent(c))).join("");
};

/** 規則が一致すれば規則の長さ、しなければ -1 */
function ruleMatch(pattern, p) {
  if (!pattern) return -1;
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const rx = new RegExp("^" + body.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""));
  return rx.test(p) ? pattern.length : -1;
}

/** robots.txt の規則（parseRobots の rules）でこの URL を取りに行ってよいか */
export function robotsAllowed(rules, url) {
  const u = new URL(url);
  const p = enc(u.pathname, "/%*$") + (u.search ? "?" + enc(u.search.slice(1), "=&%") : "");
  let bestLen = -1;
  let bestAllow = true;
  for (const r of rules) {
    const n = ruleMatch(enc(r.path, "/%*$?=&"), p);
    if (n < 0) continue;
    const allow = r.type === "allow";
    if (n > bestLen || (n === bestLen && allow)) {
      bestLen = n;
      bestAllow = allow;
    }
  }
  return bestAllow;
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
// リダイレクトしたページ（status が 3xx）は ok に入れない。重複・canonical の判定はリダイレクト先のページで行う
export function summarize(pages, { sitemapUrls = [] } = {}) {
  const ok = pages.filter((p) => p.status === 200 && !p.redirected && p.data);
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
  // リダイレクトの先が 404 などのときも、リンク切れとして数える
  const brokenTargets = new Set(pages.filter((p) => p.status >= 400 || p.status === 0 || p.finalStatus >= 400).map((p) => p.url));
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
