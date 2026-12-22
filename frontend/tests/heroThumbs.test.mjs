// トップの小窓（決定 0023）: すべてのスライドに、専用の画像と 6 言語の短い名前がある
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { heroSlides, heroThumbSrc } from "../src/data/site.ts";
import { ja } from "../src/data/dictionaries/ja.ts";
import { en } from "../src/data/dictionaries/en.ts";
import { de } from "../src/data/dictionaries/de.ts";
import { fr } from "../src/data/dictionaries/fr.ts";
import { es } from "../src/data/dictionaries/es.ts";
import { it } from "../src/data/dictionaries/it.ts";

test("小窓の画像がすべてある", () => {
  for (const { key } of heroSlides) assert.ok(existsSync(new URL(`../public${heroThumbSrc(key)}`, import.meta.url)), key);
});

test("小窓の短い名前が 6 言語にすべてあり、同じ言語の中で重ならない", () => {
  for (const [locale, dict] of Object.entries({ ja, en, de, fr, es, it })) {
    const names = heroSlides.map(({ key }) => dict.hero.thumbs[key]);
    assert.ok(names.every(Boolean), `${locale}: ${names}`);
    assert.equal(new Set(names).size, names.length, `${locale}: ${names}`);
  }
});

// 運営者の指示「この感じは無くすな」（2026-12-22）。見本の店と同じ、1 列で横に流せる小窓をやめないための見張り。
// 実際に流したときの動きは scripts/screenshots.mjs の hero-swipe で確かめる
test("小窓は 1 列で横に流せる（2 段・固定の並びに戻していない）", () => {
  const source = readFileSync(new URL("../src/components/home/HeroCarousel.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /grid-cols|flex-wrap/);
  assert.match(source, /ref=\{thumbsRef\}[^>]*rowStyle\("thumbs"[^>]*rowHandlers\("thumbs"\)/s);
});
