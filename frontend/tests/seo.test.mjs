// 検索エンジンの所有確認・監修メモ・構造化データのテスト（docs/seo/SEARCH_CONSOLE.md）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("所有確認のコードは環境変数があるときだけ出し、不正な値は出さない", async () => {
  const { siteVerification } = await import("../src/lib/seo.ts");
  delete process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  delete process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
  assert.equal(siteVerification(), undefined);
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = "abcDEF123_-xyz";
  assert.deepEqual(siteVerification(), { google: "abcDEF123_-xyz" });
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION = "0123456789ABCDEF";
  assert.deepEqual(siteVerification(), { google: "abcDEF123_-xyz", other: { "msvalidate.01": "0123456789ABCDEF" } });
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = '"><script>';
  assert.deepEqual(siteVerification(), { other: { "msvalidate.01": "0123456789ABCDEF" } });
  delete process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  delete process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
});

test("監修メモ: 掲載中の作品だけ・日付つき・言語ごとの文章", () => {
  const raw = JSON.parse(readFileSync(new URL("../src/data/scores/curatorNotes.json", import.meta.url), "utf8"));
  const catalog = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const ids = new Set(catalog.works.map((w) => w.id));
  for (const [id, n] of Object.entries(raw.notes)) {
    assert.ok(ids.has(id), `${id} は作品にない`);
    assert.match(n.updatedAt, /^\d{4}-\d{2}-\d{2}$/, `${id}.updatedAt`);
    const langs = Object.keys(n).filter((k) => k !== "updatedAt");
    assert.ok(langs.length >= 1 && langs.every((l) => ["ja", "en", "de", "fr", "es", "it"].includes(l) && typeof n[l] === "string" && n[l].trim()), `${id} の文章`);
  }
});

test("構造化データを入れたページ（サービス・管理人・SONARIA について）", () => {
  for (const [page, fn] of [["lessons", "serviceLd"], ["bowing", "serviceLd"], ["recording", "serviceLd"], ["about", "curatorPersonLd"], ["about", "aboutLd"]]) {
    const src = readFileSync(new URL(`../src/app/[locale]/${page}/page.tsx`, import.meta.url), "utf8");
    assert.ok(src.includes(`<JsonLd data={${fn}(`), `${page} に ${fn}`);
  }
});
