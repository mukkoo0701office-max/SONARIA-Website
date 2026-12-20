#!/usr/bin/env node
// 対象別の見本（web-kit/samples/<名前>/）を、そのまま 1 つのリポジトリになるフォルダに組み立てる。
// ひな形の一式（build・guide・AI_INSTRUCTIONS.md・README.md・package.json・.github・.gitignore・.node-version）に、
// その見本の content.js と images/ を入れる。出力先でそのまま npm run check と npm run build が通る。
//
//   node tools/make-sample-repo.mjs <名前> <出力先>
//     名前   … shop（楽器店・工房）・school（音楽教室・講師）・artist（若手の音楽家）
//     出力先 … まだ無いフォルダか、空のフォルダ（中身のあるフォルダには書き込まない。消すこともしない）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const kit = path.join(repo, "web-kit");

// ひな形のうち、見本のリポジトリに入れない物:
//   content.js・images … 見本のものに入れ替える
//   samples             … ほかの見本
//   tests               … ひな形そのもののテスト（ひな形の見本の文言を前提にしているので、見本のリポジトリでは動かない）
//   dist・node_modules  … 組み立てた結果など
const SKIP = new Set(["content.js", "images", "samples", "tests", "dist", "node_modules"]);

export const sampleNames = () => fs.readdirSync(path.join(kit, "samples"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

const LABELS = { shop: "楽器店・工房", school: "音楽教室・講師", artist: "若手の音楽家" };

/** README の頭に足す 1 段 */
export function sampleLead(name) {
  return [
    `> **これは STRAURA の見本（架空の内容）です。** 対象は「${LABELS[name] || name}」。お客さま向けに手直しして使う土台です。`,
    "> 店・教室・人物・地名・料金・公演・リンク先はすべて架空で、検索に載せない設定（`site.noindex: true`）と、いちばん上の帯（`site.notice`）を入れています。",
    "> 見本の説明は `SAMPLE.txt`。ひな形のほかの見本（`samples/`）とひな形そのもののテスト（`tests/`）は、このリポジトリには入れていません。",
    "",
    "",
  ].join("\n");
}

/**
 * @param {string} name 見本の名前
 * @param {string} outDir 出力先
 * @returns {{ out: string, files: string[] }}
 */
export function makeSampleRepo(name, outDir) {
  const names = sampleNames();
  if (!names.includes(name)) throw new Error(`見本 "${name}" がありません。次のどれかにしてください: ${names.join(" / ")}`);
  if (!outDir) throw new Error("出力先のフォルダを指定してください。");
  const out = path.resolve(outDir);
  if (out === kit || out.startsWith(kit + path.sep)) throw new Error("出力先は web-kit/ の外にしてください。");
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`出力先 ${out} には、すでにファイルがあります。空のフォルダか、まだ無いフォルダを指定してください。`);
  fs.mkdirSync(out, { recursive: true });

  for (const ent of fs.readdirSync(kit, { withFileTypes: true })) {
    if (SKIP.has(ent.name) || ent.name === ".DS_Store") continue;
    fs.cpSync(path.join(kit, ent.name), path.join(out, ent.name), { recursive: true });
  }
  const sample = path.join(kit, "samples", name);
  fs.copyFileSync(path.join(sample, "content.js"), path.join(out, "content.js"));
  fs.cpSync(path.join(sample, "images"), path.join(out, "images"), { recursive: true });
  fs.copyFileSync(path.join(sample, "about.txt"), path.join(out, "SAMPLE.txt"));

  // README の頭に、見本であることを 1 段足す
  const readme = fs.readFileSync(path.join(out, "README.md"), "utf8");
  const firstBreak = readme.indexOf("\n\n");
  fs.writeFileSync(path.join(out, "README.md"), `${readme.slice(0, firstBreak + 2)}${sampleLead(name)}${readme.slice(firstBreak + 2)}`);

  // package.json: 名前を見本のものにし、入れていないテストのコマンドを外す
  const pkg = JSON.parse(fs.readFileSync(path.join(out, "package.json"), "utf8"));
  pkg.name = `straura-sample-${name}`;
  pkg.description = `STRAURA ホームページ制作の見本（${LABELS[name] || name}）。架空の内容。content.js と images/ から静的なホームページを組み立てる`;
  delete pkg.scripts.test;
  fs.writeFileSync(path.join(out, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);

  const files = [];
  (function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p); else files.push(path.relative(out, p));
    }
  })(out);
  return { out, files: files.sort() };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [name, outDir] = process.argv.slice(2);
  if (!name || !outDir) {
    console.error(`使い方: node tools/make-sample-repo.mjs <名前> <出力先>\n  名前: ${sampleNames().join(" / ")}`);
    process.exit(1);
  }
  try {
    const res = makeSampleRepo(name, outDir);
    console.log(`見本 "${name}" のリポジトリの中身を作りました: ${res.out}（${res.files.length} ファイル）`);
    console.log("確かめ方: そのフォルダで npm run check と npm run build を実行します。");
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
