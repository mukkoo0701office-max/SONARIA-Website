// 作品番号の表示（題名にすでにある番号を二重に付けない。2026-12-13）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogLabelOf, catalogSuffixOf, countCatalog } from "../src/lib/scores/catalogNumber.ts";

test("題名に番号があれば添えない", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "46-2" }], "スラヴ舞曲 ホ短調 Op.46-2"), "");
  assert.equal(catalogSuffixOf([{ type: "k", value: "8" }], "ヴァイオリン・ソナタ 変ロ長調 K.8"), "");
  assert.equal(catalogSuffixOf([{ type: "bwv", value: "1001" }], "無伴奏ヴァイオリン・ソナタ第1番 BWV1001"), "");
});

test("題名に無い番号は添える", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "88" }], "弦楽五重奏曲第1番 ヘ長調"), "Op.88");
  assert.equal(catalogSuffixOf([{ type: "op", value: "33-5" }, { type: "hob", value: "III:42" }], "弦楽四重奏曲 ト長調 Op.33 No.5"), "Op.33-5, Hob.III:42");
  assert.equal(catalogSuffixOf(undefined, "題名"), "");
});

test("似た番号に誤って一致しない", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "1" }], "弦楽四重奏曲集 Op.12（第1番）"), "Op.1");
  assert.equal(catalogSuffixOf([{ type: "op", value: "46" }], "スラヴ舞曲 Op.46-2"), "Op.46");
  assert.equal(catalogSuffixOf([{ type: "k", value: "8" }], "ソナタ K.18"), "K.8");
  assert.equal(catalogSuffixOf([{ type: "d", value: "8" }], "ソナタ D.80"), "D.8");
});

test("全部の番号を並べる形は変わらない", () => {
  assert.equal(catalogLabelOf([{ type: "op", value: "33-5" }, { type: "hob", value: "III:42" }]), "Op.33-5, Hob.III:42");
});

test("実際のカタログで、どの番号も題名と添える番号を合わせてちょうど1回だけ出る", () => {
  const { works } = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  let checked = 0;
  for (const w of works) {
    for (const title of Object.values(w.title ?? {})) {
      if (typeof title !== "string" || !title) continue;
      const shown = `${title} ${catalogSuffixOf(w.catalog, title)}`;
      for (const c of w.catalog ?? []) {
        const label = catalogLabelOf([c]);
        if (!label.trim()) continue;
        const count = countCatalog(shown, label);
        assert.equal(count, 1, `${w.id}「${title}」で ${label} が ${count} 回`);
        checked++;
      }
    }
  }
  assert.ok(checked > 300);
});

test("空白の有無と、英語の題名の途中の番号", () => {
  assert.equal(countCatalog("Piano Trio No. 1 in D minor Op.32", "Op.32"), 1);
  assert.equal(catalogSuffixOf([{ type: "op", value: "32" }], "Piano Trio No. 1 in D minor Op.32"), "");
  assert.equal(countCatalog("Sonata BWV1001", "BWV 1001"), 1);
});
