// 作品の調を独・仏・西・伊の書き方で出す（2026-12-14 claude-hub #8。独語のページで「F minor」のまま出ていた）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { musicalKeyName } from "../src/lib/scores/musicalKey.ts";

const catalog = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));

test("代表的な調を各言語の決まりで書く", () => {
  const k = (en) => ({ ja: "", en });
  assert.equal(musicalKeyName(k("F minor"), "de"), "f-Moll");
  assert.equal(musicalKeyName(k("E-flat major"), "de"), "Es-Dur");
  assert.equal(musicalKeyName(k("E-flat minor"), "de"), "es-Moll");
  assert.equal(musicalKeyName(k("A-flat major"), "de"), "As-Dur");
  assert.equal(musicalKeyName(k("B-flat major"), "de"), "B-Dur");
  assert.equal(musicalKeyName(k("B-flat minor"), "de"), "b-Moll");
  assert.equal(musicalKeyName(k("B minor"), "de"), "h-Moll");
  assert.equal(musicalKeyName(k("C-sharp minor"), "de"), "cis-Moll");
  assert.equal(musicalKeyName(k("F-sharp minor"), "de"), "fis-Moll");
  assert.equal(musicalKeyName(k("D minor"), "fr"), "ré mineur");
  assert.equal(musicalKeyName(k("E-flat major"), "fr"), "mi bémol majeur");
  assert.equal(musicalKeyName(k("C-sharp minor"), "es"), "do sostenido menor");
  assert.equal(musicalKeyName(k("B-flat major"), "es"), "si bemol mayor");
  assert.equal(musicalKeyName(k("G major"), "it"), "sol maggiore");
  assert.equal(musicalKeyName(k("A-flat major"), "it"), "la bemolle maggiore");
  // 日本語・英語はデータのまま。読めない形は英語のまま
  assert.equal(musicalKeyName({ ja: "ヘ短調", en: "F minor" }, "ja"), "ヘ短調");
  assert.equal(musicalKeyName({ ja: "ヘ短調", en: "F minor" }, "en"), "F minor");
  assert.equal(musicalKeyName(k("various"), "de"), "various");
});

test("カタログのすべての調が、独・仏・西・伊で英語のまま残らない", () => {
  for (const w of catalog.works) {
    if (!w.key) continue;
    for (const loc of ["de", "fr", "es", "it"]) {
      const s = musicalKeyName(w.key, loc);
      assert.ok(!/\b(major|minor|flat|sharp)\b/.test(s), `${w.id} ${loc}: ${s}`);
    }
  }
});

test("独語の作品ページの表の見出しが、値に重ならない（長い1語を避け、見出しの中で折り返す）", () => {
  assert.match(readFileSync(new URL("../src/data/dictionaries/de.ts", import.meta.url), "utf8"), /catalogNumber: "Werkverzeichnis",/);
  assert.match(readFileSync(new URL("../src/app/[locale]/scores/[workId]/page.tsx", import.meta.url), "utf8"), /<dt className="w-32 flex-none text-muted hyphens-auto \[overflow-wrap:anywhere\]">/);
});
