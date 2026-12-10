// お客さまのリポジトリの雛形（web-kit/）の保護テスト。
// web-kit は将来ひとつのリポジトリとして独立させるため、3 テンプレートの見た目を複製して同梱している。
// ここでは STRAURA 側から「複製が templates/ と食い違っていない」「雛形が templates/ に依存していない」ことを確かめる。
// 雛形そのものの動き（組み立て・検査）は web-kit/tests/（CI で npm test --prefix ../web-kit）で確かめる。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { syncPairs } from "../../tools/sync-web-kit.mjs";
import { runCheck } from "../../web-kit/build/check.mjs";

const repo = new URL("../../", import.meta.url).pathname;

test("web-kit の見た目の複製は templates/ と同じ（違えば node tools/sync-web-kit.mjs を実行）", () => {
  for (const [from, to] of syncPairs) {
    assert.equal(fs.readFileSync(path.join(repo, to), "utf8"), fs.readFileSync(path.join(repo, from), "utf8"), `${to} が ${from} と違います。node tools/sync-web-kit.mjs を実行してください`);
  }
});

test("web-kit は templates/ や frontend/ を参照しない（独立したリポジトリとして動く）", () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const f of walk(path.join(repo, "web-kit")).filter((x) => /\.(mjs|js|json|yml)$/.test(x))) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/\.\.\/\.\.\/(templates|frontend|tools)\b|from\s+["'][^"']*templates\//.test(src), `${path.relative(repo, f)} が STRAURA のファイルを参照しています`);
  }
});

test("web-kit の見本は検査に合格する", () => {
  const res = runCheck({ root: path.join(repo, "web-kit") });
  assert.equal(res.ok, true, res.text);
});

test("web-kit の Actions は秘密情報を要求せず、デプロイもしない", () => {
  const yml = fs.readFileSync(path.join(repo, "web-kit/.github/workflows/check.yml"), "utf8");
  assert.ok(!/secrets\.|wrangler|cloudflare\/pages-action|deploy/i.test(yml.replace(/^\s*#.*$/gm, "")));
  assert.match(yml, /npm run check/);
  assert.match(yml, /npm run build/);
});
