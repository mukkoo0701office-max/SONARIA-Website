// 音楽をする人・教える人に向けた見本 10 個（music-samples/・data/musicSamples.ts・scripts/musicSamples.mjs）の保護テスト（2026-12-31）
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildMusicSamples, musicSampleNames, readMusicSample } from "../scripts/musicSamples.mjs";
import { sampleSiteNames, SAMPLE_SITE_DIR } from "../scripts/sampleSites.mjs";
import { musicSampleImages, musicSamplePath, musicSamples, musicSamplesNote } from "../src/data/musicSamples.ts";
import { sampleSiteOf } from "../src/data/webTemplates.ts";

const root = new URL("../", import.meta.url).pathname;
const src = (name, file) => fs.readFileSync(path.join(root, "music-samples", name, file), "utf8");

test("並べる見本と、置いてある見本が一致する。前からある見本と名前が重ならない", () => {
  assert.equal(musicSamples.length, 10);
  assert.deepEqual(musicSamples.map((m) => m.id).sort(), musicSampleNames());
  const old = new Set([...sampleSiteNames(), ...Object.values(sampleSiteOf)]);
  for (const m of musicSamples) {
    assert.ok(!old.has(m.id), m.id);
    assert.equal(musicSamplePath(m.id), `/sample-site/${m.id}/`);
    for (const img of Object.values(musicSampleImages(m.id))) assert.ok(fs.existsSync(path.join(root, "public", img.src)), `画像がない: ${img.src}`);
    for (const t of [m.ja, m.en]) for (const k of ["name", "kind", "tagline", "for", "previewAlt"]) assert.ok(t[k], `${m.id}: ${k}`);
  }
  // 料金・法人格を書かない
  assert.ok(!/[0-9,]+円|¥|株式会社|合同会社/.test(JSON.stringify([musicSamples, musicSamplesNote("ja"), musicSamplesNote("en")])));
});

test("見本の中身: 架空と分かる・検索に載せない・送信先も連絡先も空", () => {
  for (const name of musicSampleNames()) {
    const s = readMusicSample(name);
    assert.equal(s.site.noindex, true, name);
    assert.match(s.site.sample, /架空の.+の見本です/, name);
    assert.match(s.site.description, /^架空の/, name);
    assert.equal(s.business.email, "", `${name}: メールアドレス`);
    assert.equal(s.business.phone, "", `${name}: 電話番号`);
    assert.equal(s.business.address.street, "", `${name}: 番地`);
    for (const x of s.sns) assert.equal(x.url, "", `${name}: ${x.label} の行き先`);
    // 金額には「仮」を付ける（計算に使う数の金額は、画面で「目安」「〜」と書く）
    for (const [m] of JSON.stringify(s).matchAll(/"[^"]*[0-9]円[^"]*"/g)) assert.match(m, /仮/, `${name}: 金額に「仮」がない ${m}`);
  }
});

test("見本のプログラム: 外へ通信しない・外部のファイルを読み込まない", () => {
  for (const name of musicSampleNames()) {
    for (const f of ["core.js", "view.js", "content.js"]) assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|import\(/.test(src(name, f)), `${name}/${f}`);
    for (const f of ["core.css", "style.css", "fonts.css"]) assert.ok(!/url\((?!["']?fonts\/)|@import/.test(src(name, f)), `${name}/${f}: 外部のファイル`);
    const css = src(name, "fonts.css");
    for (const [, font] of css.matchAll(/url\((fonts\/[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(root, "music-samples", name, font)), `${name}: ${font}`);
    for (const [, img] of src(name, "content.js").matchAll(/"(images\/[\w.-]+)"/g)) assert.ok(fs.existsSync(path.join(root, "music-samples", name, img)), `${name}: ${img}`);
    assert.match(src(name, "fonts/LICENSE.txt"), /SIL Open Font License/);
    // content.js の文には、行の途中で割れないように見えない印（U+2060）が入る。片仮名・数字・かぎ括弧の文字と比べる所は、印を外してから比べる
    const view = src(name, "view.js");
    for (const m of view.matchAll(/[!=]==\s*"[^"]*[ァ-ヴー0-9「『][^"]*"|\/[^/\s"`<>]*[ァ-ヴー]{3,}[^/\s"`<>]*\/[a-z]*\.test\([^)]*\)*/g)) {
      const near = view.slice(Math.max(0, m.index - 24), m.index + m[0].length);
      assert.match(near, /T\.untie\(/, `${name}/view.js: 印を外さずに比べている … ${near}`);
    }
    // 10 個で共通の部品は、どれも同じ（1 つだけ直して食い違わないように）
    for (const f of ["core.js", "core.css"]) assert.equal(src(name, f), src(musicSampleNames()[0], f), `${name}/${f} がほかの見本と違う`);
  }
});

test("組み立て: out/sample-site/<名前>/ に置き、noindex と体験版の帯が付く", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "music-samples-")), SAMPLE_SITE_DIR);
  const labels = Object.fromEntries(musicSamples.map((m) => [m.id, m.ja.name]));
  assert.deepEqual(buildMusicSamples({ out, labels }).map((b) => b.name), musicSampleNames());
  for (const name of musicSampleNames()) {
    const html = fs.readFileSync(path.join(out, name, "index.html"), "utf8");
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.ok(!/\s(?:href|src)="\//.test(html), `${name}: / で始まるリンクがある`);
    assert.ok(!/<(?:script|img|link|iframe)\b[^>]*\s(?:src|href)="(?:https?:)?\/\//.test(html), `${name}: 外部のファイルを読み込んでいる`);
    assert.ok(!/<form/.test(html), name);
    assert.match(html, /すべて架空です。/);
    // 申込フォームが受け付けるデザインの値は 3 つだけなので、?template= は付けない。見本の名前はご要望の欄に書いてもらう
    assert.match(html, new RegExp(`<aside class="straura-demo-band"[\\s\\S]*「見本：${labels[name]}」[\\s\\S]*href="\\.\\./\\.\\./ja/business/web/apply/\\?from=demo"[\\s\\S]*href="\\.\\./\\.\\./ja/business/web/personal/#designs"`), `${name}: 体験版の帯がない`);
  }
});
