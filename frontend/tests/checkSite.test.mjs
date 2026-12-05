// 書き出し結果の品質検査（scripts/check-site.mjs）のテスト。
// 小さな仮の out/ を作り、hreflang の不整合・孤立ページ・作品ページの欠落・sitemap の漏れを検出できることを確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const SCRIPT = new URL("../scripts/check-site.mjs", import.meta.url).pathname;
const SITE = "https://example.invalid";

function page(lang, title, { alternates = {}, links = [], noindex = false } = {}) {
  const alt = Object.entries(alternates).map(([hl, p]) => `<link rel="alternate" hreflang="${hl}" href="${SITE}${p}"/>`).join("");
  const a = links.map((l) => `<a href="${l}">x</a>`).join("");
  return `<!DOCTYPE html><html lang="${lang}"><head><title>${title}</title><meta name="description" content="d"/>${noindex ? '<meta name="robots" content="noindex, follow"/>' : ""}${alt}</head><body>${a}</body></html>`;
}

function build(files, works) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-site-"));
  for (const [p, html] of Object.entries(files)) {
    const f = path.join(dir, p, "index.html");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, html);
  }
  fs.writeFileSync(path.join(dir, "robots.txt"), "User-agent: *\n");
  const catalog = path.join(dir, "catalog.json");
  fs.writeFileSync(catalog, JSON.stringify({ works }));
  return { dir, catalog };
}

function run(dir, catalog, sitemap) {
  if (sitemap) fs.writeFileSync(path.join(dir, "sitemap.xml"), `<urlset>${sitemap.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join("")}</urlset>`);
  const r = spawnSync(process.execPath, [SCRIPT, dir], { env: { ...process.env, NEXT_PUBLIC_SITE_URL: SITE, NEXT_PUBLIC_BASE_PATH: "", CHECK_SITE_CATALOG: catalog }, encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
}

const work = (id) => ({ id, composerId: "bach", editions: [{ rights: { status: "pending" }, assets: [{ id: "violin" }] }] });
const both = { ja: "/ja/scores/a/", en: "/en/scores/a/", "x-default": "/ja/scores/a/" };

test("整合しているサイトは合格する", () => {
  const { dir, catalog } = build(
    {
      "ja/composers/bach": page("ja", "バッハ", { links: ["/ja/scores/a/"] }),
      "ja/scores/a": page("ja", "作品A", { alternates: both, links: ["/ja/composers/bach/"] }),
      "en/scores/a": page("en", "Work A", { alternates: both, links: ["/ja/composers/bach/"] }),
      "en/scores": page("en", "Scores", { links: ["/en/scores/a/"] }),
    },
    [work("a")],
  );
  const r = run(dir, catalog, ["/ja/scores/a/", "/en/scores/a/"]);
  assert.equal(r.code, 0, r.out);
});

test("戻りの無い hreflang・存在する言語の漏れを検出する", () => {
  const { dir, catalog } = build(
    {
      "ja/composers/bach": page("ja", "バッハ", { links: ["/ja/scores/a/", "/en/scores/a/"] }),
      // ja は en を指すが、en は ja を指さない
      "ja/scores/a": page("ja", "作品A", { alternates: both }),
      "en/scores/a": page("en", "Work A", { alternates: { en: "/en/scores/a/" } }),
    },
    [work("a")],
  );
  const r = run(dir, catalog);
  assert.equal(r.code, 1);
  assert.match(r.out, /戻りの hreflang がありません/);
  assert.match(r.out, /存在する言語ページが hreflang にありません: ja/);
});

test("公開中の作品のページの欠落・孤立ページ・sitemap の漏れを検出する", () => {
  const { dir, catalog } = build(
    {
      "ja/composers/bach": page("ja", "バッハ"),
      "ja/scores/a": page("ja", "作品A"),
    },
    [work("a"), work("b")],
  );
  const r = run(dir, catalog, ["/ja/composers/bach/"]);
  assert.equal(r.code, 1);
  assert.match(r.out, /作品ページがありません: \/ja\/scores\/b\//);
  assert.match(r.out, /\/ja\/scores\/a\/: どのページからもリンクされていません（孤立ページ）/);
  assert.match(r.out, /sitemap: 作品ページが入っていません: \/ja\/scores\/a\//);
});

test("転送用のページ（meta refresh）は canonical で転送先を示してよい。ただし noindex にする", () => {
  const redirect = (noindex) =>
    `<!DOCTYPE html><html lang="ja"><head><title>旧</title><meta name="description" content="d"/>${noindex ? '<meta name="robots" content="noindex, follow"/>' : ""}<link rel="canonical" href="${SITE}/ja/about/"/><meta http-equiv="refresh" content="0; url=/ja/about/#curator"/></head><body></body></html>`;
  const ok = build({ "ja/about": page("ja", "について"), "ja/profile": redirect(true) }, []);
  assert.equal(run(ok.dir, ok.catalog).code, 0);
  const ng = build({ "ja/about": page("ja", "について"), "ja/profile": redirect(false) }, []);
  const r = run(ng.dir, ng.catalog);
  assert.equal(r.code, 1);
  assert.match(r.out, /転送用のページが noindex ではありません/);
});
