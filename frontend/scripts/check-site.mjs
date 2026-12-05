#!/usr/bin/env node
// 書き出し結果（out/）の品質検査。CI で実行する。
// 調べること:
//   - 各ページの title・meta description があり、html の lang が URL の言語と一致する
//   - JSON-LD が JSON として読める
//   - サイト内リンク・画像・PDF のリンク先が実在する（リンク切れが無い）
//   - canonical・hreflang がある場合、指す先が実在する
//   - sitemap.xml の URL が実在し、noindex のページを含まない
//   - 同じ title のページが無い（作品・作曲家・カテゴリページ）
//   - hreflang が相互に参照し合い、実際に存在する言語ページと一致する（存在しない言語を指さない・存在する言語を漏らさない）
//   - 公開中の作品（catalog.json）・作曲家のページが書き出され、sitemap に入っている
//   - 孤立ページ（どこからもリンクされていない作品・作曲家・カテゴリページ）が無い
// 使い方: node scripts/check-site.mjs [out ディレクトリ]
//   環境変数 NEXT_PUBLIC_BASE_PATH・NEXT_PUBLIC_SITE_URL はビルド時と同じ値を渡す
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? "out");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const errors = [];
const warnings = [];
const stats = { pages: 0, workPages: 0, composerPages: 0, categoryPages: 0, jsonLd: 0, links: 0, pdfLinks: 0, sitemapUrls: 0 };

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/** サイト内の URL パス（basePath 付き）が書き出し結果に存在するか */
function exists(urlPath) {
  let p = decodeURIComponent(urlPath.split("#")[0].split("?")[0]);
  if (basePath) {
    if (!p.startsWith(basePath + "/") && p !== basePath) return false;
    p = p.slice(basePath.length) || "/";
  }
  const f = path.join(outDir, p);
  if (p.endsWith("/")) return fs.existsSync(path.join(f, "index.html"));
  return fs.existsSync(f) || fs.existsSync(path.join(f, "index.html"));
}

function fromAbsolute(u) {
  if (!siteUrl || !u.startsWith(siteUrl)) return null;
  // 公開 URL は basePath を含む（例: https://example.github.io/SONARIA-Website）
  return basePath + (u.slice(siteUrl.length) || "/");
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

const htmlFiles = walk(outDir).filter((f) => f.endsWith(".html") && !f.includes(`${path.sep}_next${path.sep}`));
const titles = new Map();
const noindexPages = new Set();
const pages = new Set(); // 書き出されたページ（basePath なしのパス）
const alternates = new Map(); // ページ → { hreflang: パス }
const inbound = new Map(); // ページ → リンク元の数（自分自身からのリンクは数えない）
const stripBase = (u) => (basePath && u.startsWith(basePath) ? u.slice(basePath.length) || "/" : u);
const pageOf = (u) => {
  const p = stripBase(decodeURIComponent(u.split("#")[0].split("?")[0]));
  return p.endsWith("/") ? p : null;
};

for (const file of htmlFiles) {
  const rel = "/" + path.relative(outDir, file).split(path.sep).join("/");
  const html = fs.readFileSync(file, "utf8");
  const isPage = rel.endsWith("/index.html") && /^\/(ja|en|de|fr|es|it)\//.test(rel);
  if (!isPage) continue;
  const pagePath = rel.replace(/index\.html$/, "");
  const lang = pagePath.split("/")[1];
  pages.add(pagePath);
  if (pagePath.includes("/_none/")) errors.push(`${pagePath}: 仮ページ（_none）が残っています（postbuild で削除されるはず）`);
  stats.pages++;
  if (/^\/(ja|en|de|fr|es|it)\/scores\/(?!category\/)[^/]+\/$/.test(pagePath)) stats.workPages++;
  if (/^\/(ja|en|de|fr|es|it)\/composers\/[^/]+\/$/.test(pagePath)) stats.composerPages++;
  if (/^\/(ja|en|de|fr|es|it)\/scores\/category\/[^/]+\/$/.test(pagePath)) stats.categoryPages++;

  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  if (!title) errors.push(`${pagePath}: title がありません`);
  else {
    if (!titles.has(title)) titles.set(title, []);
    titles.get(title).push(pagePath);
  }
  if (!/<meta name="description" content="[^"]+"/.test(html)) errors.push(`${pagePath}: meta description がありません`);
  if (!html.includes(`<html lang="${lang}"`)) errors.push(`${pagePath}: html の lang が ${lang} ではありません`);
  if (/<meta name="robots" content="noindex/.test(html)) noindexPages.add(pagePath);

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    stats.jsonLd++;
    try {
      const data = JSON.parse(m[1]);
      for (const d of [data].flat()) if (!d["@context"] || !d["@type"]) errors.push(`${pagePath}: JSON-LD に @context か @type がありません`);
    } catch {
      errors.push(`${pagePath}: JSON-LD が JSON として読めません`);
    }
  }

  for (const m of html.matchAll(/<(a|link|img|iframe)\b[^>]*>/g)) {
    const tag = m[0];
    const kind = m[1];
    const url = kind === "img" || kind === "iframe" ? attr(tag, "src") : attr(tag, "href");
    if (!url) continue;
    if (kind === "link") {
      const relAttr = attr(tag, "rel");
      if (relAttr === "canonical" || relAttr === "alternate") {
        const local = fromAbsolute(url);
        if (siteUrl && !local) errors.push(`${pagePath}: ${relAttr} が公開 URL の外を指しています: ${url}`);
        else if (local && !exists(local)) errors.push(`${pagePath}: ${relAttr} の指す先がありません: ${url}`);
        // 転送用のページ（meta refresh で移る旧 URL。例: /ja/profile/ → /ja/about/）は、canonical で転送先を示し noindex にする
        const isRedirect = /<meta http-equiv="refresh"/i.test(html);
        if (relAttr === "canonical" && local && local !== basePath + pagePath && !isRedirect) errors.push(`${pagePath}: canonical が自分自身ではありません: ${url}`);
        if (isRedirect && !/<meta name="robots" content="noindex/.test(html)) errors.push(`${pagePath}: 転送用のページが noindex ではありません`);
        const hl = attr(tag, "hreflang");
        if (relAttr === "alternate" && hl && local) {
          if (!alternates.has(pagePath)) alternates.set(pagePath, {});
          alternates.get(pagePath)[hl] = stripBase(local);
        }
        continue;
      }
      if (relAttr !== "preload") continue;
    }
    if (!url.startsWith("/") || url.startsWith("//") || url.startsWith(`${basePath}/_next/`)) continue;
    stats.links++;
    if (url.endsWith(".pdf")) stats.pdfLinks++;
    if (!exists(url)) errors.push(`${pagePath}: リンク切れ ${url}`);
    if (kind === "a") {
      const target = pageOf(url);
      if (target && target !== pagePath) inbound.set(target, (inbound.get(target) ?? 0) + 1);
    }
  }
}

// ---- hreflang の整合 -------------------------------------------------------
// 同じページの言語違い（/ja/scores/x/ と /en/scores/x/）の組を作り、hreflang の組と一致するかを調べる
const LANGS = ["ja", "en", "de", "fr", "es", "it"];
const isLibrary = (p) => /^\/(ja|en|de|fr|es|it)\/(scores|composers)\/.+\/$/.test(p);
for (const [p, alt] of alternates) {
  const rest = p.slice(3); // 「/ja」を除いた残り
  for (const [hl, target] of Object.entries(alt)) {
    if (hl === "x-default") continue;
    const back = alternates.get(target);
    if (pages.has(target) && back && !Object.values(back).includes(p)) errors.push(`${p}: hreflang ${hl} の先 ${target} から戻りの hreflang がありません`);
  }
  if (!alt["x-default"]) warnings.push(`${p}: hreflang x-default がありません`);
  if (isLibrary(p)) {
    const existing = LANGS.filter((l) => pages.has(`/${l}${rest}`));
    const declared = Object.keys(alt).filter((k) => k !== "x-default").map((k) => k.slice(0, 2));
    const missing = existing.filter((l) => !declared.includes(l));
    const extra = declared.filter((l) => !existing.includes(l));
    if (missing.length) errors.push(`${p}: 存在する言語ページが hreflang にありません: ${missing.join(", ")}`);
    if (extra.length) errors.push(`${p}: 存在しない言語ページを hreflang が指しています: ${extra.join(", ")}`);
  }
}

// ---- 公開中の作品・作曲家のページ -------------------------------------------
// catalog.json の公開対象（rights.status が approved／pending でファイルのある版を持つ作品。data/scores/catalog.ts と同じ規則）
// テストでは CHECK_SITE_CATALOG で別のカタログを渡せる
const catalogFile = process.env.CHECK_SITE_CATALOG ? path.resolve(process.env.CHECK_SITE_CATALOG) : new URL("../src/data/scores/catalog.json", import.meta.url);
const visibleWorks = JSON.parse(fs.readFileSync(catalogFile, "utf8")).works.filter((w) => w.editions.some((e) => ["approved", "pending"].includes(e.rights.status) && e.assets.length > 0));
stats.catalogWorks = visibleWorks.length;
const hasSampleCatalog = visibleWorks.length === 0;
if (!hasSampleCatalog) {
  for (const w of visibleWorks) {
    if (!pages.has(`/ja/scores/${w.id}/`)) errors.push(`作品ページがありません: /ja/scores/${w.id}/`);
  }
  for (const id of new Set(visibleWorks.map((w) => w.composerId))) {
    if (!pages.has(`/ja/composers/${id}/`)) errors.push(`作曲家ページがありません: /ja/composers/${id}/`);
  }
}

// ---- 孤立ページ -----------------------------------------------------------
// 日本語の作品ページは作曲家ページ・カテゴリページから必ずリンクされる。どこからもリンクされない作品ページは誤り。
// ほかの言語・作曲家・カテゴリは注意として出す
let orphans = 0;
for (const p of pages) {
  if (!/^\/(ja|en|de|fr|es|it)\/(scores\/(category\/)?[^/]+|composers\/[^/]+)\/$/.test(p)) continue;
  if (inbound.get(p)) continue;
  orphans++;
  if (/^\/ja\/scores\/(?!category\/)[^/]+\/$/.test(p)) errors.push(`${p}: どのページからもリンクされていません（孤立ページ）`);
  else warnings.push(`${p}: どのページからもリンクされていません`);
}
stats.orphanPages = orphans;

for (const [title, pages] of titles) {
  const libraryPages = pages.filter((p) => /\/(scores|composers)\/[^/]+\//.test(p));
  if (libraryPages.length > 1) errors.push(`同じ title のページがあります「${title}」: ${libraryPages.join(", ")}`);
}

const sitemapFile = path.join(outDir, "sitemap.xml");
const sitemapPaths = new Set();
if (fs.existsSync(sitemapFile)) {
  const xml = fs.readFileSync(sitemapFile, "utf8");
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    stats.sitemapUrls++;
    const local = fromAbsolute(m[1]);
    if (!local) errors.push(`sitemap: 公開 URL の外の URL です: ${m[1]}`);
    else if (!exists(local)) errors.push(`sitemap: 存在しない URL です: ${m[1]}`);
    else if (noindexPages.has(local.slice(basePath.length))) errors.push(`sitemap: noindex のページが入っています: ${m[1]}`);
    if (local) sitemapPaths.add(stripBase(local));
  }
  // 掲載を許可したビルド（sitemap に URL がある）では、公開中の作品の日本語ページがすべて入っている
  if (sitemapPaths.size > 0 && !hasSampleCatalog) {
    for (const w of visibleWorks) if (!sitemapPaths.has(`/ja/scores/${w.id}/`)) errors.push(`sitemap: 作品ページが入っていません: /ja/scores/${w.id}/`);
    for (const p of pages) if (sitemapPaths.has(p) === false && isLibrary(p) && !noindexPages.has(p)) warnings.push(`sitemap: 入っていないページ ${p}`);
  }
} else warnings.push("sitemap.xml がありません");

if (!fs.existsSync(path.join(outDir, "robots.txt"))) errors.push("robots.txt がありません");

console.log(JSON.stringify({ stats, errors: errors.length, warnings: warnings.length }, null, 1));
for (const w of warnings.slice(0, 50)) console.warn("WARN", w);
for (const e of errors.slice(0, 100)) console.error("ERROR", e);
process.exit(errors.length ? 1 : 0);
