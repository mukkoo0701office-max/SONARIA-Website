// Cloudflare Pages 用の設定（言語の振り分け・防御のヘッダー・転送）
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickLocale, buildHeaders, buildRedirects } from "../scripts/cloudflare.mjs";
import { buildHtaccess } from "../scripts/htaccess.mjs";
import { locales } from "../src/lib/i18n.ts";

test("トップの振り分け: Cookie → ブラウザの第一言語 → 英語", () => {
  assert.equal(pickLocale("a=1; sonaria_lang=fr; b=2", "ja-JP,ja;q=0.9", locales), "fr");
  assert.equal(pickLocale("sonaria_lang=xx", "ja-JP,ja;q=0.9", locales), "ja");
  assert.equal(pickLocale(null, "de-DE,de;q=0.9,en;q=0.8", locales), "de");
  // 第一言語だけを見る（.htaccess と同じ）
  assert.equal(pickLocale("", "ko-KR,ja;q=0.9", locales), "en");
  assert.equal(pickLocale(undefined, undefined, locales), "en");
});

test("防御のヘッダーは .htaccess と同じものを出す", () => {
  const h = buildHeaders();
  const ht = buildHtaccess(locales);
  for (const name of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) {
    const value = new RegExp(`Header always set ${name} "([^"]+)"`).exec(ht)[1];
    assert.ok(h.includes(`  ${name}: ${value}`), name);
  }
  assert.match(h, /\/_next\/static\/\*\n  Cache-Control: public, max-age=31536000, immutable/);
  // 旧サイトの移行ウィジェットは短めのキャッシュ（文言の修正を早く反映する）
  assert.match(h, /\/widgets\/\*\n  Cache-Control: public, max-age=3600/);
  // 確認用ドメインは検索に載せない
  assert.match(h, /https:\/\/:project\.pages\.dev\/\*\n  X-Robots-Tag: noindex/);
});

test("旧 /profile/ は全言語で /about/#curator へ恒久転送", () => {
  const r = buildRedirects(locales);
  for (const l of locales) assert.ok(r.includes(`/${l}/profile/ /${l}/about/#curator 301`), l);
});

test("旧ホームページ制作のページ（日英）は、統合先へ恒久転送（末尾のスラッシュあり・なし）", () => {
  const r = buildRedirects(locales);
  for (const l of ["ja", "en"]) {
    for (const tail of ["/", ""]) {
      assert.ok(r.includes(`/${l}/business/web/templates${tail} /${l}/business/web/personal/#designs 301`), `${l} templates${tail}`);
      assert.ok(r.includes(`/${l}/business/web/consult${tail} /${l}/business/web/company/#estimate 301`), `${l} consult${tail}`);
    }
  }
  // ホームページ制作のページは日英だけ。ほかの言語の転送は作らない
  for (const l of locales.filter((x) => x !== "ja" && x !== "en")) assert.ok(!r.includes(`/${l}/business/web/`), l);
});
