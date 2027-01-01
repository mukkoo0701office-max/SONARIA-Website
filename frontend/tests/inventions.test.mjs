// 管理人のページの「発明品」と、アプリの写し（/play/pyoko-minimal/・/play/pyoko-metro/・/play/pyoko-synth/。docs/decisions/0039・0040・0043）の保護テスト。
// 写しは tools/pyoko-minimal/sync.py・tools/pyoko-metro/sync.py・tools/pyoko-synth/sync.py が作る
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
const openApp = (name) => {
  const dir = new URL(`play/${name}/`, publicDir);
  return { name, dir, html: readFileSync(new URL("index.html", dir), "utf8"), files: readdirSync(dir) };
};
const minimal = openApp("pyoko-minimal");
const metro = openApp("pyoko-metro");
const synth = openApp("pyoko-synth");
const apps = [minimal, metro, synth];

test("発明品は、ぴょこミニマル → ぴょこメトロ → ぴょこシンセ → メトロノームの順", () => {
  assert.deepEqual(inventions.map((v) => v.key), ["pyokoMinimal", "pyokoMetro", "pyokoSynth", "metronome"]);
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
    for (const key of ["pyokoMinimal", "pyokoMetro", "pyokoSynth"]) assert.ok(locales[locale].inventions.items[key].catchCopy.includes(word), `${locale} ${key}`);
  }
});

for (const { name, dir, html, files } of apps) {
  test(`アプリは検索に載せず、解析は本番のドメインでだけ読み込む（${name}）`, () => {
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.ok(!html.includes(analyticsConfig.ga4MeasurementId), "HTML に測定 ID がある");
    assert.ok(html.includes('<script src="straura-ga.js"></script>'));
    const ga = readFileSync(new URL("straura-ga.js", dir), "utf8");
    assert.ok(ga.includes(`'${analyticsConfig.ga4MeasurementId}'`), "GA4 の測定 ID が data/analytics.ts と違う");
    assert.ok(ga.includes("gtag('consent', 'default'"), "同意モードが無い");
    assert.ok(ga.includes("straura\\.jp"), "本番のドメインの条件が無い");
  });

  test(`アプリから STRAURA に戻れる（${name}）`, () => {
    assert.ok(html.includes('id="st-back" href="../../ja/about/#inventions"'));
  });

  test(`アプリは外のサイトから何も読み込まず、書体は使用条件の文と一緒に置く（${name}）`, () => {
    assert.doesNotMatch(html, /(?:src|href)=["']https?:\/\/|url\(["']?https?:\/\//);
    for (const w of [500, 700, 900]) assert.ok(files.includes(`zen-maru-gothic-${w}.woff2`), String(w));
    assert.ok(files.includes("OFL-ZenMaruGothic.txt"));
  });
}

// 2026-12-30 運営者が公開してよいと答えた録音だけを置く。ファイルが欠けると、アプリは黙って計算の音に替えてしまう
test("せせらぎと波の録音があり、アプリがそれを使う", () => {
  assert.deepEqual(minimal.files.filter((f) => /\.(mp3|m4a|wav|ogg)$/.test(f)).sort(), ["env-river.mp3", "env-sea.mp3"]);
  assert.match(minimal.html, /river:\{f:'env-river\.mp3',/);
  assert.match(minimal.html, /wave:\{f:'env-sea\.mp3',/);
});

test("ぴょこメトロは、4分の4の8分・16分・3連を裏拍だけに置き、テンポは 30〜260", () => {
  for (const at of ["s:'8分',at:1/2,ev:1", "s:'16分',at:3/4,ev:1", "s:'3連',at:2/3,ev:1"]) assert.ok(metro.html.includes(at), at);
  assert.ok(metro.html.includes("LO=30,HI=260"));
  assert.ok(metro.html.includes('id="vol"'), "全体の音量のつまみが無い");
});

test("ぴょこシンセは、戻る帯のぶん高さを詰め、音色は見る人の端末の中だけに残す", () => {
  assert.ok(synth.html.includes("body.st{--bar:45px;--h:calc(100dvh - var(--bar))}"), "帯のぶんの高さの調整が無い");
  assert.ok(synth.html.includes("body.st .app{height:var(--h)}"), "アプリの高さを詰めていない");
  assert.ok(synth.html.includes("const KEY='pyoko-synth-v1';"), "保存の鍵が変わった");
  assert.ok(synth.html.includes('<div id="keys" role="group" aria-label="鍵盤">'), "鍵盤が無い");
  assert.ok(synth.html.includes('<button id="rand">新しい音を作る</button>'), "「新しい音を作る」が無い");
  assert.deepEqual(synth.files.filter((f) => /\.(mp3|m4a|wav|ogg)$/.test(f)), [], "音声のファイルは持たない");
});
