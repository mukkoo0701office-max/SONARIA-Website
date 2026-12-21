#!/usr/bin/env node
// ホームページを組み立てる（npm run build）。
//   content.js と images/ を読み、dist/ に完成した HTML 一式を書き出す。Cloudflare Pages はこの dist/ を公開する。
//   content.js にエラーがあるときは組み立てない（壊れたページを公開しないため）。エラーの直し方は npm run check で確認できる。
//
//   node build/build.mjs                   … このリポジトリの content.js から dist/ を作る
//   node build/build.mjs --root <dir> --out <dir>   … 別の場所で試すとき（テスト用）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ContentSyntaxError, readContentFile } from "./lib/parse.mjs";
import { validateContent } from "./lib/schema.mjs";
import { renderSeoFiles, renderSite } from "./lib/render.mjs";
import { formatIssues, formatSyntaxError } from "./lib/report.mjs";
import { scanRepo } from "./lib/secrets.mjs";
import { checkHtml } from "./lib/html-check.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const kitRoot = path.resolve(here, "..");

/** content.js を読んで検査する。読めないときは syntaxError を返す */
export function loadContent(root) {
  const file = path.join(root, "content.js");
  if (!fs.existsSync(file)) return { syntaxError: new ContentSyntaxError("content.js が見つかりません。リポジトリの直下に置いてください。", 1, 1) };
  try {
    const { value, locs } = readContentFile(file);
    return { content: value, locs, issues: validateContent(value, { root }) };
  } catch (e) {
    if (e instanceof ContentSyntaxError) return { syntaxError: e };
    throw e;
  }
}

/** 秘密情報らしい文字列を、検査の結果の形にする（どのファイルにあっても公開を止める） */
export function secretIssues(root) {
  return scanRepo(root).map((s) => ({
    level: "error", file: s.file, line: s.line, message: `${s.name}らしい文字列があります。`,
    fix: "その行を消してください。鍵やパスワードはファイルに書かず、Cloudflare やフォームサービスの設定画面に入れます。すでに GitHub に送ってしまった場合は、その鍵をサービスの画面で無効にして作り直してください。",
  }));
}

// 体験版だけの部品（バナー・制作の案内・固定ボタン）のスタイルと、STRAURA の原本の説明は、お客さまのサイトには書き出さない。
// build/themes/base.css は templates/ の複製のまま保ち（食い違いの検査のため）、書き出すときに取り除く
const DEMO_START = "/* ---------- 体験版だけの部品";
const LAYOUTS_START = "/* =====";
export function stripDemoCss(css) {
  const a = css.indexOf(DEMO_START);
  const b = css.indexOf(LAYOUTS_START, a);
  if (a < 0 || b < 0) throw new Error("build/themes/base.css の体験版の部品の位置が見つかりません。build/build.mjs の stripDemoCss を直してください。");
  let out = css.slice(0, a) + css.slice(b);
  // ヘッダーの「体験版」の札（.demo-tag）も取り除く
  out = out.replace(/^\.demo-tag \{[^}]*\}\n/m, "").replace(/\.demo-tag \{ display: none; \} ?/g, "");
  // 先頭の説明（STRAURA の原本向け）を、お客さまのサイト向けの説明に置き換える
  out = out.replace(/^\/\*[\s\S]*?\*\/\n/, "/*\n * 共通スタイル。色・書体・角丸は theme.css の変数で決まる。\n * レイアウトの違い（Classic / Modern / Natural）は body の layout-* クラスで切り替える。\n */\n");
  return out;
}

/**
 * 組み立て。content.js の誤り・秘密情報・組み立てた HTML の誤りがあれば、公開物を残さずに返す
 * （Cloudflare Pages は npm run build だけを実行するため、検査と同じ基準でここでも止める）
 * @param {{ root?: string, out?: string, today?: string }} opts today は予定（events）を分ける基準の日。ふつうは渡さない（組み立てた日になる）
 */
export function buildSite({ root = kitRoot, out = path.join(root, "dist"), today } = {}) {
  const secrets = secretIssues(root);
  const loaded = loadContent(root);
  if (loaded.syntaxError) {
    fs.rmSync(out, { recursive: true, force: true });
    return { ok: false, ...loaded, issues: secrets };
  }
  const issues = [...secrets, ...loaded.issues];
  if (issues.some((x) => x.level === "error")) {
    fs.rmSync(out, { recursive: true, force: true });
    return { ok: false, ...loaded, issues };
  }
  const { content } = loaded;
  const { files, images } = renderSite(content, { root, ...(today ? { today } : {}) });
  for (const [rel, data] of renderSeoFiles(content)) files.set(rel, data);

  // 書き出し先を空にしてから作る（消したページが残らないように）
  fs.rmSync(out, { recursive: true, force: true });
  const write = (rel, data) => {
    const p = path.join(out, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, data);
  };
  for (const [rel, html] of files) write(rel, html);
  // 見た目: 共通スタイル・選んだデザインの配色・汎用の部品・動き
  const theme = path.join(here, "themes");
  write("assets/base.css", stripDemoCss(fs.readFileSync(path.join(theme, "base.css"), "utf8")));
  let themeCss = fs.readFileSync(path.join(theme, `${content.design.template}.css`), "utf8");
  if (content.design.accentColor) {
    // 1 色の差し替え（標準の範囲）。ボタン・リンク・フォーカスの色だけを変える。濃さは検査で確認済み
    const c = content.design.accentColor;
    themeCss += `\n/* content.js の design.accentColor で差し替えた色 */\n:root { --accent: ${c}; --accent-strong: ${c}; --link: ${c}; --focus: ${c}; }\n`;
  }
  write("assets/theme.css", themeCss);
  write("assets/kit.css", fs.readFileSync(path.join(here, "assets", "kit.css")));
  write("assets/site.js", fs.readFileSync(path.join(here, "assets", "site.js")));
  // content.js が参照している写真だけを入れる
  for (const img of images) write(img, fs.readFileSync(path.join(root, img)));

  // 組み立てた HTML の検査。エラーがあれば公開物を消す
  for (const h of checkHtml(out)) issues.push({ ...h, file: `組み立て結果 ${h.file}`, ghFile: "content.js" });
  if (issues.some((x) => x.level === "error")) {
    fs.rmSync(out, { recursive: true, force: true });
    return { ok: false, ...loaded, issues };
  }
  return { ok: true, ...loaded, issues, out, files: [...files.keys()], images: [...images] };
}

function displayPath(p) {
  const rel = path.relative(process.cwd(), p);
  return rel && !rel.startsWith("..") ? rel : p;
}

// コマンドとして実行されたとき
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
  const root = args.root ? path.resolve(args.root) : kitRoot;
  const res = buildSite({ root, out: args.out ? path.resolve(args.out) : path.join(root, "dist") });
  if (res.syntaxError) {
    console.error(formatSyntaxError(res.syntaxError));
    if (res.issues.length) console.error(formatIssues(res.issues).text);
    console.error("\n組み立てを中止しました。上の行を直してから、もう一度 npm run build を実行してください。");
    process.exit(1);
  }
  const report = formatIssues(res.issues, { locs: res.locs });
  if (!res.ok) {
    console.error(report.text);
    console.error("\n組み立てを中止しました。エラーを直してから、もう一度 npm run build を実行してください。");
    process.exit(1);
  }
  if (report.warns) console.log(report.text);
  console.log(`\n組み立てました: ${displayPath(res.out)}/ に ${res.content.pages.length} ページ（ほかに 404.html・robots.txt${res.content.site.siteUrl && res.content.site.noindex !== true ? "・sitemap.xml" : ""}）、写真 ${res.images.length} 枚`);
  if (res.content.site.siteUrl && res.content.site.noindex === true) console.log("※ noindex が true のため、sitemap.xml は作っていません。");
  if (!res.content.site.siteUrl) console.log("※ siteUrl が空のため、sitemap.xml は作っていません。");
}
