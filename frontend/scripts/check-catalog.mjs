#!/usr/bin/env node
// 楽譜カタログの品質検査（GitHub Actions の Score catalog check・Score migrate・Preview から実行する）。
// 検査の中身と方針は scripts/lib/catalogCheck.mjs。
//
// 使い方:
//   node scripts/check-catalog.mjs [--base 基準のcatalog.json] [--release-assets assets.json] [--pdf-dir DIR]
//                                  [--report report.md] [--changed-assets changed.txt]
//   --base            比べる基準（main の catalog.json など）。追加・更新された作品の不備だけをエラーにする。省略時はすべての作品が対象
//   --audit           全作品の点検（すべて「注意」として報告し、失敗にしない。管理者向けの定期点検用）
//   --release-assets  リリースの添付ファイル名の一覧（{"scores-v1": ["a.pdf", …], …}）。渡したときだけ PDF のリンク先を調べる
//   --pdf-dir         取得した PDF の置き場所（ファイル名で照合）。渡したときだけ PDF が開けるか・ページ数・SHA-256 を調べる
//   --changed-assets  追加・更新された作品の PDF（「リリースのタグ<TAB>ファイル名」の行）を書き出す（取得する PDF を決めるため）
// 終了コード: エラーがあれば 1（不完全なカタログを公開に進めない）
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { checkCatalog, changedWorkIds, formatReport } from "./lib/catalogCheck.mjs";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const root = path.resolve(new URL("..", import.meta.url).pathname);
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

const catalog = readJson(path.join(root, "src/data/scores/catalog.json"));
const baseFile = opt("--base");
const base = args.includes("--audit") ? catalog : baseFile && fs.existsSync(baseFile) && fs.statSync(baseFile).size > 0 ? readJson(baseFile) : undefined;
const composerIds = new Set(readJson(path.join(root, "src/data/scores/composers.json")).map((c) => c.id));
const fileExists = (f) => fs.existsSync(path.join(root, "public", f));

const changedOut = opt("--changed-assets");
if (changedOut) {
  const changed = changedWorkIds(catalog, base);
  const lines = [];
  for (const w of catalog.works.filter((x) => changed.has(x.id)))
    for (const e of w.editions) for (const a of e.assets) {
      const m = String(a.remote ?? "").match(/\/releases\/download\/([^/]+)\/([^/]+)$/);
      if (m) lines.push(`${m[1]}\t${decodeURIComponent(m[2])}`);
    }
  fs.writeFileSync(changedOut, lines.join("\n") + (lines.length ? "\n" : ""));
  console.log(`changed works: ${changed.size}, assets: ${lines.length}`);
  process.exit(0);
}

let releaseAssets;
const ra = opt("--release-assets");
if (ra) releaseAssets = new Map(Object.entries(readJson(ra)).map(([tag, names]) => [tag, new Set(names)]));

let pdfs;
const pdfDir = opt("--pdf-dir");
if (pdfDir && fs.existsSync(pdfDir)) {
  pdfs = new Map();
  for (const name of fs.readdirSync(pdfDir).filter((n) => n.endsWith(".pdf"))) {
    const f = path.join(pdfDir, name);
    let pages = null;
    try {
      // pdfinfo（poppler-utils）でページ数を読む。読めなければ壊れた PDF とみなす
      const out = execFileSync("pdfinfo", [f], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const m = out.match(/^Pages:\s+(\d+)/m);
      pages = m ? Number(m[1]) : null;
    } catch {
      pages = null;
    }
    const sha256 = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    pdfs.set(name, { pages, sha256 });
  }
}

const result = checkCatalog({ catalog, base, composerIds, fileExists, releaseAssets, pdfs });
const md = formatReport(result);
const reportFile = opt("--report");
if (reportFile) fs.writeFileSync(reportFile, md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(JSON.stringify({ works: result.works, changed: result.changed.length, errors: result.errors.length, warnings: result.warnings.length, pdfsChecked: pdfs?.size ?? 0 }));
for (const e of result.errors.slice(0, 100)) console.error("ERROR", e.work, e.message);
process.exit(result.errors.length ? 1 : 0);
