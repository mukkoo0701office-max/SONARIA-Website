// 個人向けの LP だけの色（lp-coral・lp-glow・lp-cream。2026-12-22 向山さんの依頼。docs/decisions/0024）を、ほかのページで使っていないか
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = new URL("../src/", import.meta.url).pathname;
const allowed = new Set(["app/[locale]/business/web/personal/page.tsx", "app/globals.css"]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

test("LP だけの色は、個人向けのページ（と色の定義）にしか出てこない", () => {
  const used = walk(src)
    .filter((f) => /\.(tsx?|css)$/.test(f))
    .filter((f) => /\blp-(coral|glow|cream)\b/.test(fs.readFileSync(f, "utf8")))
    .map((f) => path.relative(src, f));
  assert.deepEqual(used.filter((f) => !allowed.has(f)), [], "LP の色をほかの所で使っている");
  assert.ok(used.includes("app/[locale]/business/web/personal/page.tsx"));
});
