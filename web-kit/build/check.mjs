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
import { buildSite, kitRoot, loadContent } from "./build.mjs";
import { checkHtml } from "./lib/html-check.mjs";
import { scanRepo } from "./lib/secrets.mjs";
import { formatIssues, formatSyntaxError } from "./lib/report.mjs";

/**
 * @param {{ root?: string }} opts
 * @returns {{ ok: boolean, text: string, errors: number, warns: number }}
 */
export function runCheck({ root = kitRoot } = {}) {
  const out = [];
  out.push("content.js を検査しています…");
  const issues = [];
  let errors = 0;

  // 秘密情報は、content.js が読めなくても先に調べる（どのファイルでも公開されると困るため）
  for (const s of scanRepo(root)) {
    issues.push({ level: "error", file: s.file, line: s.line, message: `${s.name}らしい文字列があります。`, fix: "その行を消してください。鍵やパスワードはファイルに書かず、Cloudflare やフォームサービスの設定画面に入れます。すでに GitHub に送ってしまった場合は、その鍵をサービスの画面で無効にして作り直してください。" });
  }

  const loaded = loadContent(root);
  if (loaded.syntaxError) {
    const r = formatIssues(issues);
    out.push(formatSyntaxError(loaded.syntaxError));
    if (r.errors) out.push(r.text);
    out.push("", "検査の結果: 失敗。content.js の書き方を直してから、もう一度 npm run check を実行してください。");
    return { ok: false, text: out.join("\n"), errors: 1 + r.errors, warns: r.warns };
  }
  issues.push(...loaded.issues);

  // 組み立てて HTML を調べる（エラーがないときだけ。dist/ は汚さず、一時フォルダに作る）
  if (!issues.some((x) => x.level === "error" && !x.file)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "web-kit-check-"));
    try {
      const res = buildSite({ root, out: tmp });
      if (res.ok) for (const h of checkHtml(tmp)) issues.push({ ...h, file: `組み立て結果 ${h.file}`, ghFile: "content.js" });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  const r = formatIssues(issues, { locs: loaded.locs });
  errors = r.errors;
  if (r.text) out.push(r.text);
  out.push("", errors ? "検査の結果: 失敗。上のエラーを直してから、もう一度 npm run check を実行してください。" : r.warns ? "検査の結果: 合格（注意あり）。" : "検査の結果: 合格。");
  return { ok: errors === 0, text: out.join("\n"), errors, warns: r.warns };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
  const res = runCheck({ root: args.root ? path.resolve(args.root) : kitRoot });
  (res.ok ? console.log : console.error)(res.text);
  process.exit(res.ok ? 0 : 1);
}
