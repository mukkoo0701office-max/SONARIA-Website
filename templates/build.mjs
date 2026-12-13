#!/usr/bin/env node
// ホームページテンプレートを、ブラウザでそのまま開ける形（ビルド不要の HTML 一式）に組み立てる。
//
//   体験版（STRAURA の中で公開）: node templates/build.mjs --mode demo --out frontend/out/template-demo
//   正式版（購入者に配布）      : node templates/build.mjs --mode production --out dist/templates
//
// 出力（テンプレートごと）:
//   index.html / lessons.html / shop.html / concerts.html / contact.html … 5 ページの入れ物（中身は JS で描画）
//   content.js   … 文章・料金・写真などの内容（購入者が編集する）
//   mode.js      … 体験版か正式版か（体験版だけ demo: true。販売ページへ戻るバナーはこの値で作るかどうかを決める）
//   assets/      … 共通エンジン（template.js・base.css）、配色（theme.css）、写真（img/）
//
// 体験版の HTML には noindex を入れる（同じ内容の架空サイトを検索結果に出さない）。
// 注意: 体験版の写真は STRAURA の写真を流用している（templates/IMAGE_CREDITS.md）。
//       配布 ZIP（優先度 B）では、権利処理済みの写真に差し替えてから正式版を作る。
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const templateIds = ["classic", "modern", "natural"];
export const templatePages = [
  { id: "home", file: "index.html" },
  { id: "lessons", file: "lessons.html" },
  { id: "shop", file: "shop.html" },
  { id: "concerts", file: "concerts.html" },
  { id: "contact", file: "contact.html" },
];

/** content.js を読み込んで内容を返す（ブラウザの window の代わりに空のオブジェクトを渡す） */
export function readContent(id) {
  const code = fs.readFileSync(path.join(here, id, "content.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: `${id}/content.js` });
  if (!sandbox.window.SITE_CONTENT) throw new Error(`${id}/content.js に window.SITE_CONTENT がありません`);
  return sandbox.window.SITE_CONTENT;
}

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function pageHtml(content, pageId, { demo }) {
  const meta = content.pages?.[pageId] ?? {};
  const name = content.site.name;
  const title = pageId === "home" ? `${name}${meta.title ? `｜${meta.title}` : ""}` : `${meta.title ?? ""}｜${name}`;
  const lang = content.lang === "en" ? "en" : "ja";
  const noscript = lang === "en" ? "Please enable JavaScript to view this page." : "このページを表示するには、JavaScript を有効にしてください。";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(meta.description ?? "")}">
${demo ? '<meta name="robots" content="noindex, nofollow">\n' : ""}<link rel="stylesheet" href="assets/base.css">
<link rel="stylesheet" href="assets/theme.css">
<script src="mode.js"></script>
<script src="content.js"></script>
<script src="assets/template.js" defer></script>
${demo ? '<script src="assets/standalone-nav.js" defer></script>\n' : ""}</head>
<body data-page="${pageId}">
<div id="site"><noscript><p style="padding:24px">${noscript}</p></noscript></div>
</body>
</html>
`;
}

/**
 * @param {{ mode: "demo" | "production", out: string, ids?: string[], imagesDir?: string, backUrl?: { ja: string, en: string } }} opts
 * @returns {{ id: string, files: string[] }[]}
 */
export function buildTemplates(opts) {
  const demo = opts.mode === "demo";
  const ids = opts.ids ?? templateIds;
  // 写真の置き場所: テンプレート専用（templates/images。配布版にも使える）→ STRAURA の写真（体験版のみ。IMAGE_CREDITS.md）の順に探す
  const imageDirs = [path.join(here, "images"), opts.imagesDir ?? path.resolve(here, "../frontend/public/images/site")];
  const results = [];
  for (const id of ids) {
    const content = readContent(id);
    const dir = path.join(opts.out, id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, "assets", "img"), { recursive: true });
    const files = [];
    const write = (rel, data) => {
      fs.writeFileSync(path.join(dir, rel), data);
      files.push(rel);
    };
    const copy = (from, rel) => {
      fs.copyFileSync(from, path.join(dir, rel));
      files.push(rel);
    };
    copy(path.join(here, "core", "template.js"), "assets/template.js");
    copy(path.join(here, "core", "base.css"), "assets/base.css");
    // 体験版だけ: ホーム画面から開いたときの下のアドレスバー（本サイトの StandaloneNavBar と同じ見た目。正式版には入れない）
    if (demo) copy(path.join(here, "core", "standalone-nav.js"), "assets/standalone-nav.js");
    copy(path.join(here, id, "theme.css"), "assets/theme.css");
    copy(path.join(here, id, "content.js"), "content.js");
    // 体験版かどうかはこのファイルだけで決まる。正式版には販売ページの URL も入れない
    // 体験版: 個人向けのページへ戻る URL と、申込・見積もりフォームの URL（日本語はどのテンプレートから来たかを ?template= で渡す。フォーム側は許可した値だけ読む）
    const mode = demo
      ? {
          demo: true,
          template: id,
          // 戻り先は個人向けのページの 3つのデザイン（2026-12-10 の整理で比較ページを統合）
          backUrl: opts.backUrl ?? { ja: "../../ja/business/web/personal/#designs", en: "../../en/business/web/personal/#designs" },
          // 日本語は申込フォーム（デザインを選んだ状態）、英語は企業・事業者向けの見積もりフォーム（申込フォームは日本語だけ。docs/decisions/0013 #6）
          consultUrl: { ja: `../../ja/business/web/apply/?template=${id}&from=demo`, en: `../../en/business/web/company/#estimate` },
        }
      : { demo: false };
    write("mode.js", `// 表示モード。demo: true は STRAURA の体験版（販売ページへ戻るバナーを出し、フォームは送信しない）\nwindow.SITE_MODE = ${JSON.stringify(mode)};\n`);
    // content.js が参照している写真だけを入れる
    const src = fs.readFileSync(path.join(here, id, "content.js"), "utf8");
    const images = [...new Set([...src.matchAll(/assets\/img\/([\w.-]+)/g)].map((m) => m[1]))];
    for (const img of images) {
      const from = imageDirs.map((d) => path.join(d, img)).find((f) => fs.existsSync(f));
      if (!from) throw new Error(`${id}: 写真がありません: ${img}（${imageDirs.join(" / ")}）`);
      copy(from, `assets/img/${img}`);
    }
    for (const p of templatePages) write(p.file, pageHtml(content, p.id, { demo }));
    results.push({ id, files });
  }
  return results;
}

// コマンドとして実行されたとき
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(
    process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
  );
  if (!args.out || !["demo", "production"].includes(args.mode)) {
    console.error("使い方: node templates/build.mjs --mode demo|production --out <出力先>");
    process.exit(1);
  }
  const res = buildTemplates({ mode: args.mode, out: path.resolve(args.out) });
  for (const r of res) console.log(`templates: ${args.mode} ${r.id} (${r.files.length} files)`);
}
