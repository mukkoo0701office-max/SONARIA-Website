// 管理人のページの「発明品」と、ぴょこミニマルの写し（/play/pyoko-minimal/。docs/decisions/0039）の保護テスト。
// 写しは tools/pyoko-minimal/sync.py が作る
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { analyticsConfig } from "../src/data/analytics.ts";
import { inventions } from "../src/data/inventions.ts";
import { ja } from "../src/data/dictionaries/ja.ts";
import { en } from "../src/data/dictionaries/en.ts";
import { de } from "../src/data/dictionaries/de.ts";
import { fr } from "../src/data/dictionaries/fr.ts";
import { es } from "../src/data/dictionaries/es.ts";
import { it } from "../src/data/dictionaries/it.ts";

const locales = { ja, en, de, fr, es, it };
const publicDir = new URL("../public/", import.meta.url);
const appDir = new URL("play/pyoko-minimal/", publicDir);
const html = readFileSync(new URL("index.html", appDir), "utf8");
const files = readdirSync(appDir);

test("発明品は、ぴょこミニマル → メトロノームの順", () => {
  assert.deepEqual(inventions.map((v) => v.key), ["pyokoMinimal", "metronome"]);
});

test("画像と小窓がすべてあり、文言が 6 言語にすべてある", () => {
  for (const { key, image, thumbSrc } of inventions) {
    for (const src of [image.src, image.srcMobile, thumbSrc]) assert.ok(existsSync(new URL(`.${src}`, publicDir)), src);
    for (const [locale, dict] of Object.entries(locales)) {
      const item = dict.inventions.items[key];
      for (const field of ["title", "catchCopy", "cta", "thumb", "alt"]) assert.ok(item[field], `${locale} ${key} ${field}`);
    }
  }
});

test("行き先のページと見出しがある", () => {
  for (const { key, path, staticPage } of inventions) {
    if (staticPage) assert.ok(existsSync(new URL(`.${path}index.html`, publicDir)), key);
  }
  const tuner = readFileSync(new URL("../src/components/tools/TunerMetronome.tsx", import.meta.url), "utf8");
  assert.ok(tuner.includes('id="metronome-heading"'));
  const about = readFileSync(new URL("../src/app/[locale]/about/page.tsx", import.meta.url), "utf8");
  assert.ok(about.includes('id="inventions"'), "アプリの「戻る」の行き先が無い");
});

test("アプリの画面は日本語だけなので、日本語以外の説明にその旨がある", () => {
  for (const [locale, word] of Object.entries({ en: "in Japanese", de: "auf Japanisch", fr: "en japonais", es: "en japonés", it: "in giapponese" })) {
    assert.ok(locales[locale].inventions.items.pyokoMinimal.catchCopy.includes(word), locale);
  }
});

test("アプリは検索に載せず、解析は本番のドメインでだけ読み込む", () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.ok(!html.includes(analyticsConfig.ga4MeasurementId), "HTML に測定 ID がある");
  assert.ok(html.includes('<script src="straura-ga.js"></script>'));
  const ga = readFileSync(new URL("straura-ga.js", appDir), "utf8");
  assert.ok(ga.includes(`'${analyticsConfig.ga4MeasurementId}'`), "GA4 の測定 ID が data/analytics.ts と違う");
  assert.ok(ga.includes("gtag('consent', 'default'"), "同意モードが無い");
  assert.ok(ga.includes("straura\\.jp"), "本番のドメインの条件が無い");
});

test("アプリから STRAURA に戻れる", () => {
  assert.ok(html.includes('id="st-back" href="../../ja/about/#inventions"'));
});

test("アプリは外のサイトから何も読み込まず、書体は使用条件の文と一緒に置く", () => {
  assert.doesNotMatch(html, /(?:src|href)=["']https?:\/\/|url\(["']?https?:\/\//);
  for (const w of [500, 700, 900]) assert.ok(files.includes(`zen-maru-gothic-${w}.woff2`), String(w));
  assert.ok(files.includes("OFL-ZenMaruGothic.txt"));
});

// 2026-12-30 運営者が公開してよいと答えた録音だけを置く。ファイルが欠けると、アプリは黙って計算の音に替えてしまう
test("せせらぎと波の録音があり、アプリがそれを使う", () => {
  assert.deepEqual(files.filter((f) => /\.(mp3|m4a|wav|ogg)$/.test(f)).sort(), ["env-river.mp3", "env-sea.mp3"]);
  assert.match(html, /river:\{f:'env-river\.mp3',/);
  assert.match(html, /wave:\{f:'env-sea\.mp3',/);
});
