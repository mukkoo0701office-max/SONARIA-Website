// 楽譜の版のライセンス名からライセンス本文の URL を作る（CC BY・CC BY-SA の表示の条件。2026-12-13）
import { test } from "node:test";
import assert from "node:assert/strict";
import { licenseUrl } from "../src/data/scores/license.ts";

test("CC BY・CC BY-SA は版の番号つきの URL", () => {
  assert.equal(licenseUrl("CC BY 3.0"), "https://creativecommons.org/licenses/by/3.0/");
  assert.equal(licenseUrl("CC BY-SA 3.0"), "https://creativecommons.org/licenses/by-sa/3.0/");
  assert.equal(licenseUrl("CC BY-SA 4.0"), "https://creativecommons.org/licenses/by-sa/4.0/");
  assert.equal(licenseUrl("CC BY-NC-SA 4.0"), "https://creativecommons.org/licenses/by-nc-sa/4.0/");
});

test("CC0 はパブリックドメインの宣言の URL", () => {
  assert.equal(licenseUrl("CC0 1.0"), "https://creativecommons.org/publicdomain/zero/1.0/");
  assert.equal(licenseUrl("CC0"), "https://creativecommons.org/publicdomain/zero/1.0/");
});

test("知らない書き方はリンクにしない", () => {
  assert.equal(licenseUrl("Public domain"), null);
  assert.equal(licenseUrl("CC BY"), null);
});
