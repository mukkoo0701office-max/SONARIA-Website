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

test("書き方が違っても同じ番号として扱う（英語の題名・No. の形）", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "42" }, { type: "hob", value: "III:43" }], "String Quartet in D minor, Op. 42"), "Hob.III:43");
  assert.equal(catalogSuffixOf([{ type: "k", value: "8" }], "Violin Sonata in B-flat major, K. 8"), "");
  assert.equal(catalogSuffixOf([{ type: "op", value: "46-2" }], "Slavonic Dance in E minor, Op. 46 No. 2"), "");
  assert.equal(catalogSuffixOf([{ type: "op", value: "33-5" }, { type: "hob", value: "III:42" }], "弦楽四重奏曲 ト長調 Op.33 No.5"), "Hob.III:42");
  assert.equal(catalogSuffixOf([{ type: "op", value: "32" }], "Piano Trio No. 1 in D minor Op.32"), "");
  assert.equal(catalogSuffixOf([{ type: "hob", value: "III:42" }], "Quartet, Hob. III:42"), "");
});

test("まとめて書かれた番号は、全部が題名にあるときだけ添えない", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "1, 2, 3" }], "ヴァイオリン教本 Op.1（第1〜4巻）・Op.2・Op.3"), "");
  assert.equal(catalogSuffixOf([{ type: "op", value: "1, 2, 3" }], "ヴァイオリン教本 Op.1"), "Op.1, 2, 3");
});

test("題名に無い番号は添える", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "88" }], "弦楽五重奏曲第1番 ヘ長調"), "Op.88");
  assert.equal(catalogSuffixOf(undefined, "題名"), "");
});

test("似た番号に誤って一致しない", () => {
  assert.equal(catalogSuffixOf([{ type: "op", value: "1" }], "弦楽四重奏曲集 Op.12（第1番）"), "Op.1");
  assert.equal(catalogSuffixOf([{ type: "op", value: "46" }], "スラヴ舞曲 Op.46-2"), "Op.46");
  assert.equal(catalogSuffixOf([{ type: "k", value: "8" }], "ソナタ K.18"), "K.8");
  assert.equal(catalogSuffixOf([{ type: "d", value: "8" }], "ソナタ D.80"), "D.8");
  assert.equal(catalogSuffixOf([{ type: "op", value: "3" }], "Sonata No. 3"), "Op.3");
  assert.equal(countCatalog("Op.12", "Op.1"), 0);
});

test("全部の番号を並べる形は変わらない", () => {
  assert.equal(catalogLabelOf([{ type: "op", value: "33-5" }, { type: "hob", value: "III:42" }]), "Op.33-5, Hob.III:42");
});

// 実際のカタログでの確かめ。判定に catalogNumber.ts の関数を使わず、ゆるい別の検出で数える:
// 題名に「記号＋同じ数字」（Op. 42、Op.33 No.5、K. 8 など。空白や No. の形を問わない）があるのに、
// 添える番号にもその番号が入っていたら、二重に見える。
const loosePrefix = { op: "Op", k: "K", bwv: "BWV", hob: "Hob", rv: "RV", d: "D", woo: "WoO" };
function looselyInTitle(title, type, value) {
  const p = loosePrefix[type];
  if (!p) return false;
  const first = value.split(/\s*,\s*/)[0];
  const head = first.match(/^[A-Za-z]*[0-9IVXL:]+/)?.[0];
  if (!head) return false;
  const esc = head.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z])${p}\\.?\\s*${esc}(?![0-9])`, "i").test(title);
}

test("実際のカタログで、題名にある番号を添える番号で繰り返さない", () => {
  const { works } = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  // 独・仏・西・伊の訳題（workTexts.json の titles）も重ねて見る（catalog.ts の withTexts と同じ形。2026-12-14）
  const texts = JSON.parse(readFileSync(new URL("../src/data/scores/workTexts.json", import.meta.url), "utf8")).works;
  const pre = { op: "Op.", bwv: "BWV ", k: "K.", rv: "RV ", hob: "Hob.", d: "D.", woo: "WoO ", other: "" };
  const problems = [];
  let checked = 0;
  for (const w of works) {
    for (const [loc, title] of Object.entries({ ...(w.title ?? {}), ...(texts[w.id]?.titles ?? {}) })) {
      if (typeof title !== "string" || !title) continue;
      const suffix = catalogSuffixOf(w.catalog, title);
      for (const c of w.catalog ?? []) {
        checked++;
        const label = `${pre[c.type] ?? ""}${c.value}`;
        const inSuffix = suffix.split(", ").includes(label) || suffix.startsWith(label + ",") || suffix === label;
        if (!inSuffix) continue;
        // 「Op.46」の作品で題名が「Op.46-2」のように、題名の番号の方が細かい場合は二重ではない
        const value = c.value.split(/\s*,\s*/)[0];
        const finer = new RegExp(`${loosePrefix[c.type] ?? "@"}\\.?\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(?:-|No\\.|Nr\\.|n°|n\\.º|n\\.)\\s*\\d`, "i").test(title);
        if (looselyInTitle(title, c.type, c.value) && !finer) problems.push(`${w.id}[${loc}]「${title}」＋「${suffix}」`);
      }
    }
  }
  assert.ok(checked > 300);
  assert.deepEqual(problems, []);
});

// 2026-12-14：独・仏・西・伊の訳題は作品番号を小文字の「op.」と各言語の番号の印で書く。
// 同じ番号と見なさないと、title・見出しが「… op. 46 Nr. 2 Op.46-2」と二重になる
test("訳題の小文字の op. と各言語の番号の印を、同じ作品番号と見なす", () => {
  const op46 = [{ type: "op", value: "46-2" }];
  for (const t of [
    "Slawischer Tanz e-Moll op. 46 Nr. 2",
    "Danse slave en mi mineur op. 46 n° 2",
    "Danza eslava en mi menor op. 46 n.º 2",
    "Danza slava in mi minore op. 46 n. 2",
  ]) assert.equal(catalogSuffixOf(op46, t), "", t);
  // 題名に無い番号（Hob.）だけは今までどおり添える
  assert.equal(
    catalogSuffixOf([{ type: "op", value: "33-1" }, { type: "hob", value: "III:37" }], "Quatuor à cordes en si mineur, op. 33 n° 1"),
    "Hob.III:37",
  );
  // 曲集：「op. 1 Nr. 1–3」は Op.1 を含む
  assert.equal(catalogSuffixOf([{ type: "op", value: "1" }], "Streichquartette op. 1 Nr. 1–3"), "");
  // 番号をまとめて書いたもの：「op. 1 (…), op. 2, op. 3」は Op.1, 2, 3 を全部含む
  assert.equal(catalogSuffixOf([{ type: "op", value: "1, 2, 3" }], "Schule der Violintechnik op. 1 (Hefte 1–4), op. 2, op. 3"), "");
  // 番号が違えば添える（op. 46 Nr. 2 は Op.46-1 ではない）
  assert.equal(catalogSuffixOf([{ type: "op", value: "46-1" }], "Slawischer Tanz e-Moll op. 46 Nr. 2"), "Op.46-1");
  // 単語の途中の「op.」（例 Shop.1）は作品番号と見なさない
  assert.equal(catalogSuffixOf([{ type: "op", value: "1" }], "Shop.1"), "Op.1");
});
