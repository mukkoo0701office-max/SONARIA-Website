#!/usr/bin/env node
// ホームページの検査（npm run check）。公開の前と、content.js を直したあとに実行する。
//   1. content.js の書き方（読み取れるか・必須の項目・数字や URL の形・ページ数・写真の有無）
//   2. 秘密情報（API キーなど）が紛れ込んでいないか
//   3. 実際に組み立てた HTML の基本検査（見出しの順番・写真の説明・サイト内のリンク切れ）
// エラーが 1 つでもあれば失敗（終了コード 1）にする。注意だけなら成功にする。
//
//   node build/check.mjs                 … このリポジトリを検査する
//   node build/check.mjs --root <dir>    … 別の場所を検査する（テスト用）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, kitRoot } from "./build.mjs";
import { formatIssues, formatSyntaxError } from "./lib/report.mjs";

/**
 * 検査は「組み立てと同じ基準」で行う。組み立て（npm run build）が止まる誤りは、ここでもすべてエラーになる。
 * dist/ は汚さず、一時フォルダに組み立てて調べる
 * @param {{ root?: string }} opts
 * @returns {{ ok: boolean, text: string, errors: number, warns: number }}
 */
export function runCheck({ root = kitRoot } = {}) {
  const out = ["content.js を検査しています…"];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "web-kit-check-"));
  let res;
  try {
    res = buildSite({ root, out: path.join(tmp, "dist") });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (res.syntaxError) {
    const r = formatIssues(res.issues);
    out.push(formatSyntaxError(res.syntaxError));
    if (r.errors) out.push(r.text);
    out.push("", "検査の結果: 失敗。content.js の書き方を直して保存し直すと、もう一度検査されます（手元で作業しているときは npm run check）。");
    return { ok: false, text: out.join("\n"), errors: 1 + r.errors, warns: r.warns };
  }
  const r = formatIssues(res.issues, { locs: res.locs });
  if (r.text) out.push(r.text);
  out.push("", r.errors ? "検査の結果: 失敗。上のエラーを直して保存し直すと、もう一度検査されます（手元で作業しているときは npm run check）。" : r.warns ? "検査の結果: 合格（注意あり）。" : "検査の結果: 合格。");
  return { ok: r.errors === 0, text: out.join("\n"), errors: r.errors, warns: r.warns };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
  const res = runCheck({ root: args.root ? path.resolve(args.root) : kitRoot });
  (res.ok ? console.log : console.error)(res.text);
  process.exit(res.ok ? 0 : 1);
}
