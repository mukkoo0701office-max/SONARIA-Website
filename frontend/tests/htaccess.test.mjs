// さくら用 .htaccess（言語の振り分け・防御の設定）
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHtaccess } from "../scripts/htaccess.mjs";

test("言語の振り分けと防御のヘッダーが入る", () => {
  const h = buildHtaccess(["ja", "en"], { cookie: "sonaria_lang" });
  assert.match(h, /RewriteRule \^\$ \/ja\/ \[R=302,L\]/);
  for (const name of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) {
    assert.match(h, new RegExp(`Header always set ${name} `), name);
  }
  assert.match(h, /immutable/);
  // マイクを使う機能はなくした（2026-12-07）ので禁止してよい。決済（Stripe）を妨げる payment は指定しない
  assert.doesNotMatch(h, /payment=/);
});
