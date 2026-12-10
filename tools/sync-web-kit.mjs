#!/usr/bin/env node
// STRAURA の 3 テンプレートの見た目（templates/core/base.css と各 theme.css）を、
// お客さまのリポジトリの雛形（web-kit/build/themes/）へ複製する。
// web-kit は将来ひとつのリポジトリとして独立させるため、templates/ を参照せず、複製を同梱している。
// templates/ の見た目を直したら、このスクリプトを実行する（frontend/tests/webKit.test.mjs が食い違いを検出する）。
//
//   node tools/sync-web-kit.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const syncPairs = [
  ["templates/core/base.css", "web-kit/build/themes/base.css"],
  ["templates/classic/theme.css", "web-kit/build/themes/classic.css"],
  ["templates/modern/theme.css", "web-kit/build/themes/modern.css"],
  ["templates/natural/theme.css", "web-kit/build/themes/natural.css"],
];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [from, to] of syncPairs) {
    fs.mkdirSync(path.dirname(path.join(repo, to)), { recursive: true });
    fs.copyFileSync(path.join(repo, from), path.join(repo, to));
    console.log(`複製しました: ${from} → ${to}`);
  }
}
