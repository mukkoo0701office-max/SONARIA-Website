// 作曲家の一覧の検索結果用の title・description（2026-12-14 claude-hub #101 の3。SEO 監査で description が 27 字だった）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { composersMeta } from "../src/data/seo/composersMeta.ts";

test("6言語とも、title は短く、description は検索結果で切れにくい長さで、作曲家の数と名前が入る", () => {
  const top = ["Mozart", "Haydn", "Beethoven"];
  for (const [loc, m] of Object.entries(composersMeta)) {
    assert.ok(m.title.length <= 50, `${loc} title ${m.title.length}`);
    const d = m.description(68, top);
    const [min, max] = loc === "ja" ? [50, 110] : [90, 180];
    assert.ok(d.length >= min && d.length <= max, `${loc} description ${d.length}`);
    assert.match(d, /68/);
    for (const n of top) assert.ok(d.includes(n), `${loc}: ${n}`);
    if (loc !== "ja") assert.doesNotMatch(d, /Mozart, Haydn, Beethoven/, `${loc}: 最後の2人を接続詞でつなぐ`);
    assert.match(d, /PDF/);
  }
  assert.deepEqual(Object.keys(composersMeta).sort(), ["de", "en", "es", "fr", "it", "ja"]);
});

test("作曲家の一覧ページが、この title・description と共有用の画像を使う", () => {
  const s = readFileSync(new URL("../src/app/[locale]/composers/page.tsx", import.meta.url), "utf8");
  assert.match(s, /composersMeta\[locale\]/);
  assert.match(s, /image: \{ url: img\.src/);
  assert.match(s, /noindex: publishedComposers\.length === 0/);
});
