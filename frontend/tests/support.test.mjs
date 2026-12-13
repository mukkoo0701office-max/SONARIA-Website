// ホームページの更新サポートの文言・パスの検査（2026-12-13 claude-hub Issue #206）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { supportApplyCopy, supportApplyPath } from "../src/data/support.ts";
import { supportTermsCopy, supportTermsPagePath, supportTermsPath, supportTermsTitleParts } from "../src/data/supportTerms.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("パス: 申込ページは決済の戻り先と同じ。規約は申込フォームのリンク先と同じ。どちらも日本語だけ", () => {
  assert.equal(supportApplyPath, "/business/web/support/apply/");
  assert.match(read("../../supabase/functions/advisory/index.ts"), /support: "business\/web\/support\/apply\/"/);
  assert.equal(`/ja${supportTermsPagePath}`, supportTermsPath);
  const avail = read("../src/lib/localeAvailability.ts");
  assert.match(avail, /add\(supportApplyPath, \["ja"\]\)/);
  assert.match(avail, /add\(supportTermsPagePath, \["ja"\]\)/);
  assert.match(read("../src/app/[locale]/legal/support/page.tsx"), /return \[\{ locale: "ja" \}\];/);
  assert.match(read("../src/app/[locale]/business/web/support/apply/page.tsx"), /return \[\{ locale: "ja" \}\];/);
  assert.equal(supportTermsTitleParts.join(""), supportTermsCopy.title);
});

test("料金の数字を文言に書かない（正本はデータベースの support_offer()）", () => {
  const all = JSON.stringify([supportApplyCopy, supportTermsCopy]);
  assert.ok(!/\d{1,3},\d{3}\s*円|¥\s?\d|3,?300/.test(all), "文言に料金の数字がある");
});

test("申込ページと利用規約で、回数・含まないことが同じ", () => {
  const terms = JSON.stringify(supportTermsCopy);
  assert.ok(supportApplyCopy.includes.items[0].startsWith("月1回まで"));
  assert.match(terms, /月1回まで/);
  for (const x of ["ページの追加・作り直し", "繰り越し", "ほかの会社で作ったホームページ"]) {
    assert.ok(JSON.stringify(supportApplyCopy.includes.excludes).includes(x), x);
    assert.ok(terms.includes(x), `規約: ${x}`);
  }
  // 返金が決まるまで受付を始めないことを規約に書く
  assert.match(terms, /返金の扱いは準備中/);
});
