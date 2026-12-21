// 対象別の見本（web-kit/samples/）を、独立したリポジトリにする道具（tools/make-sample-repo.mjs）と、
// straura.jp の /sample-site/<名前>/ に組み立てる仕組み（scripts/sampleSites.mjs）のテスト。
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeSampleRepo, sampleNames } from "../../tools/make-sample-repo.mjs";
import { buildSampleSites, sampleSiteNames, SAMPLE_SITE_DIR } from "../scripts/sampleSites.mjs";
import { buildHeaders } from "../scripts/cloudflare.mjs";

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); made.push(d); return d; };

test("見本は shop・school・artist の 3 つ", () => {
  assert.deepEqual(sampleNames(), ["artist", "school", "shop"]);
  assert.deepEqual(sampleSiteNames(), ["artist", "school", "shop"]);
});

for (const name of ["shop", "school", "artist"]) {
  test(`make-sample-repo ${name}: そのまま 1 つのリポジトリになり、出力先で検査と組み立てが通る`, () => {
    const out = path.join(tmp(`sample-repo-${name}-`), "repo");
    const res = makeSampleRepo(name, out);
    for (const f of ["content.js", "SAMPLE.txt", "README.md", "AI_INSTRUCTIONS.md", "package.json", ".gitignore", ".node-version", ".github/workflows/check.yml", "build/build.mjs", "build/check.mjs", "build/assets/kit.css", "build/themes/base.css", "guide/index.html", "images/favicon.svg"]) {
      assert.ok(res.files.includes(f), `${name}: ${f} がない`);
    }
    // ほかの見本・ひな形のテスト・組み立てた結果は入れない
    assert.ok(!res.files.some((f) => /^(samples|tests|dist|node_modules)\//.test(f)), `${name}: 入れない物が入っている`);
    // content.js と写真は、その見本のもの
    const kit = new URL("../../web-kit/", import.meta.url).pathname;
    assert.equal(fs.readFileSync(path.join(out, "content.js"), "utf8"), fs.readFileSync(path.join(kit, "samples", name, "content.js"), "utf8"));
    assert.deepEqual(fs.readdirSync(path.join(out, "images")).sort(), fs.readdirSync(path.join(kit, "samples", name, "images")).sort());
    // README の頭に、見本であることを 1 段足している（もとの見出しは残す）
    const readme = fs.readFileSync(path.join(out, "README.md"), "utf8");
    assert.match(readme, /^# ホームページの雛形（STRAURA ホームページ制作）\n\n> \*\*これは STRAURA の見本（架空の内容）です。\*\* .*お客さま向けに手直しして使う土台です。/);
    const pkg = JSON.parse(fs.readFileSync(path.join(out, "package.json"), "utf8"));
    assert.equal(pkg.name, `straura-sample-${name}`);
    assert.deepEqual(Object.keys(pkg.scripts).sort(), ["build", "check"]);
    // 出力先で、そのまま npm run check と npm run build と同じコマンドが通る（STRAURA のリポジトリの外で動く）
    for (const script of ["check", "build"]) execFileSync(process.execPath, pkg.scripts[script].split(" ").slice(1), { cwd: out, stdio: "pipe" });
    assert.ok(fs.existsSync(path.join(out, "dist/index.html")));
    // 出力したファイルは、STRAURA のリポジトリを参照しない
    for (const f of res.files.filter((x) => /\.(mjs|js|json|yml)$/.test(x))) {
      assert.ok(!/\.\.\/\.\.\/(templates|frontend|tools|web-kit)\b/.test(fs.readFileSync(path.join(out, f), "utf8")), `${name}: ${f} が外を参照している`);
    }
  });
}

test("make-sample-repo: 無い見本・中身のある出力先・web-kit の中は断る（上書きも削除もしない）", () => {
  const dir = tmp("sample-repo-guard-");
  assert.throws(() => makeSampleRepo("cafe", path.join(dir, "x")), /見本 "cafe" がありません/);
  fs.writeFileSync(path.join(dir, "keep.txt"), "消さない");
  assert.throws(() => makeSampleRepo("shop", dir), /すでにファイルがあります/);
  assert.equal(fs.readFileSync(path.join(dir, "keep.txt"), "utf8"), "消さない");
  assert.throws(() => makeSampleRepo("shop", new URL("../../web-kit/samples/new", import.meta.url).pathname), /web-kit\/ の外にしてください/);
});

test("sample-site: 3 つの見本を out/sample-site/<名前>/ に組み立てる。全ページ noindex・送信しない・外へ通信しない", () => {
  const out = path.join(tmp("sample-site-"), SAMPLE_SITE_DIR);
  const built = buildSampleSites({ out });
  assert.deepEqual(built.map((b) => b.name), ["artist", "school", "shop"]);
  for (const { name, pages } of built) {
    assert.ok(pages >= 1 && pages <= 5);
    const dir = path.join(out, name);
    assert.ok(fs.existsSync(path.join(dir, "index.html")));
    for (const f of ["404.html", "robots.txt", "sitemap.xml"]) assert.ok(!fs.existsSync(path.join(dir, f)), `${name}: ${f} は入れない`);
    const htmls = fs.readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith(".html"));
    assert.equal(htmls.length, pages);
    for (const f of htmls) {
      const html = fs.readFileSync(path.join(dir, String(f)), "utf8");
      assert.match(html, /<meta name="robots" content="noindex">/, `${name}/${f}`);
      assert.match(html, /見本です。[^<]*すべて架空です。/);
      // サイトの直下（/）を指すリンクを持たない（/sample-site/<名前>/ の下で、そのまま動く）
      assert.ok(!/\s(?:href|src)="\//.test(html), `${name}/${f}: / で始まるリンクがある`);
      assert.ok(!/<(?:script|img|link|iframe)\b[^>]*\s(?:src|href)="(?:https?:)?\/\//.test(html), `${name}/${f}: 外部のファイルを読み込んでいる`);
      assert.ok(!/<form[^>]*\saction=/.test(html), `${name}/${f}: フォームに送信先がある`);
      // STRAURA の体験版の帯：制作のページへ戻る・このデザインで申し込む（相対のパス）
      assert.match(html, /<aside class="straura-demo-band"[\s\S]*href="(?:\.\.\/)+ja\/business\/web\/apply\/\?template=(?:classic|modern|natural)&amp;from=demo"[\s\S]*href="(?:\.\.\/)+ja\/business\/web\/personal\/#designs"/, `${name}/${f}: 体験版の帯がない`);
    }
  }
});

test("_headers: /sample-site/ は検索に載せない", () => {
  assert.match(buildHeaders(), /\n\/sample-site\/\*\n  X-Robots-Tag: noindex\n/);
});
