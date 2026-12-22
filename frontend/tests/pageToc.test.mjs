// 縦に長い案内ページの目次（2026-12-22）。目次の行き先がページから消えても気づけるように、id の対応を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { advisoryToc, companyToc, pageTocCopy, personalToc } from "../src/data/pageToc.ts";
import { locales } from "../src/lib/i18n.ts";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const B = "../src/app/[locale]/business/web/";

test("目次のボタンの文言が 6 言語そろっている", () => {
  for (const l of locales) for (const v of Object.values(pageTocCopy(l))) assert.ok(v.length > 0, l);
});

test("売り場の目次の行き先は、ページの見出しの id と同じで、並びも本文と同じ", () => {
  const pages = [
    ["個人向け", personalToc, read(`${B}personal/page.tsx`)],
    ["顧問 ja", advisoryToc.ja, read(`${B}advisory/page.tsx`)],
    ["顧問 en", advisoryToc.en, read(`${B}advisory/page.tsx`)],
    ["企業向け ja", companyToc.ja, read("../src/components/business/CompanyOverview.tsx") + read(`${B}company/page.tsx`)],
    ["企業向け en", companyToc.en, read("../src/components/business/CompanyOverview.tsx") + read(`${B}company/page.tsx`)],
  ];
  for (const [name, items, src] of pages) {
    assert.equal(new Set(items.map((i) => i.id)).size, items.length, `${name}: id が重なっている`);
    // 見出しは SectionHeading か、個人向けの LP の大きな見出し LpHeading（2026-12-22。docs/decisions/0024）
    const heading = (id) => [`<SectionHeading id="${id}">`, `<LpHeading id="${id}">`].find((h) => src.includes(h)) ?? `<SectionHeading id="${id}">`;
    for (const { id } of items) assert.equal(src.split(heading(id)).length, 2, `${name}: 見出し ${id} が 1 つではない`);
    // 個人向けのデザインの一覧は、日英で共通の部品（ファイルの後ろ）にあるので、呼び出している場所で並びを比べる
    const at = items.map(({ id }) => src.indexOf(id === "ws-designs" ? "<DesignList" : heading(id)));
    assert.deepEqual(at, [...at].sort((a, b) => a - b), `${name}: 目次の並びが本文と違う`);
  }
});

test("目次は長いページだけに付ける（短いページには付けない）", () => {
  const P = "../src/app/[locale]/";
  for (const p of ["bowing", "recording"]) assert.match(read(`${P}${p}/page.tsx`), /<ContentPage [^>]*\btoc\b/, p);
  for (const p of ["lessons", "community", "performance", "business/web", "business/web/ads"]) assert.ok(!/PageToc|<ContentPage [^>]*\btoc\b/.test(read(`${P}${p}/page.tsx`)), p);
});
