// 楽譜を探すページの検索結果用の title・description（2026-12-14 claude-hub #101 の3。SEO 監査で description が 14 文字だった）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoresMeta } from "../src/data/seo/scoresMeta.ts";

test("6言語とも、title は短く、description は検索結果で切れにくい長さで、作品数・作曲家数が入る", () => {
  for (const [loc, m] of Object.entries(scoresMeta)) {
    assert.ok(m.title.length <= 40, `${loc} title ${m.title.length}`);
    const d = m.description(379, 68);
    const max = loc === "ja" ? 110 : 200;
    const min = loc === "ja" ? 50 : 100;
    assert.ok(d.length >= min && d.length <= max, `${loc} description ${d.length}`);
    assert.match(d, /379/);
    assert.match(d, /68/);
    assert.match(m.title, /PDF/);
  }
  assert.deepEqual(Object.keys(scoresMeta).sort(), ["de", "en", "es", "fr", "it", "ja"]);
});

test("楽譜を探すページが、この title・description と共有用の画像を使う", () => {
  const s = readFileSync(new URL("../src/app/[locale]/scores/page.tsx", import.meta.url), "utf8");
  assert.match(s, /scoresMeta\[locale\]/);
  assert.match(s, /image: \{ url: img\.src/);
});
