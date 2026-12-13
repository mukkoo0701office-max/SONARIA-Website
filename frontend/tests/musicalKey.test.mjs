// 作品の調の各言語の書き方（src/lib/musicalKey.ts）
import { test } from "node:test";
import assert from "node:assert/strict";
import { translateKey, keyLabel } from "../src/lib/musicalKey.ts";

test("ドイツ語：長調は大文字、短調は小文字。B は H、B-flat は B", () => {
  assert.equal(translateKey("D major", "de"), "D-Dur");
  assert.equal(translateKey("D minor", "de"), "d-Moll");
  assert.equal(translateKey("B-flat major", "de"), "B-Dur");
  assert.equal(translateKey("B major", "de"), "H-Dur");
  assert.equal(translateKey("B minor", "de"), "h-Moll");
  assert.equal(translateKey("E-flat major", "de"), "Es-Dur");
  assert.equal(translateKey("A-flat major", "de"), "As-Dur");
  assert.equal(translateKey("C-sharp minor", "de"), "cis-Moll");
  assert.equal(translateKey("F-sharp minor", "de"), "fis-Moll");
  assert.equal(translateKey("E-flat minor", "de"), "es-Moll");
});

test("フランス語・スペイン語・イタリア語", () => {
  assert.equal(translateKey("A major", "fr"), "la majeur");
  assert.equal(translateKey("B-flat major", "fr"), "si bémol majeur");
  assert.equal(translateKey("C-sharp minor", "fr"), "do dièse mineur");
  assert.equal(translateKey("D major", "es"), "re mayor");
  assert.equal(translateKey("E-flat major", "es"), "mi bemol mayor");
  assert.equal(translateKey("G minor", "it"), "sol minore");
  assert.equal(translateKey("F-sharp minor", "it"), "fa diesis minore");
});

test("表示：日本語・英語はデータのまま、ほかは作る、読めなければ英語", () => {
  const k = { ja: "イ長調", en: "A major" };
  assert.equal(keyLabel(k, "ja"), "イ長調");
  assert.equal(keyLabel(k, "en"), "A major");
  assert.equal(keyLabel(k, "fr"), "la majeur");
  assert.equal(keyLabel(k, "de"), "A-Dur");
  assert.equal(keyLabel({ ja: "旋法", en: "Dorian mode" }, "fr"), "Dorian mode");
  assert.equal(keyLabel(null, "fr"), "");
});

test("カタログの調はすべて4言語に直せる", async () => {
  const { readFile } = await import("node:fs/promises");
  const raw = JSON.parse(await readFile(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const works = Array.isArray(raw) ? raw : raw.works;
  const keys = works.map((w) => w.key?.en).filter(Boolean);
  assert.ok(keys.length > 200);
  for (const en of keys) for (const l of ["de", "fr", "es", "it"]) assert.ok(translateKey(en, l), `${en} / ${l}`);
});
