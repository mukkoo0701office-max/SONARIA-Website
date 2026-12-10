// 組み立てた HTML（dist/）の基本検査: 見出しの順番・写真の説明（alt）・サイト内のリンク切れ・title と説明文。
// 自分で作った HTML を調べるだけなので、正規表現で十分に読める範囲にとどめている。
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/**
 * @param {string} dist 組み立てた結果のフォルダ
 * @returns {{ level: "error" | "warn", file: string, message: string, fix?: string }[]}
 */
export function checkHtml(dist) {
  const issues = [];
  const htmlFiles = walk(dist).filter((f) => f.endsWith(".html"));
  const cache = new Map(htmlFiles.map((f) => [f, fs.readFileSync(f, "utf8")]));
  for (const file of htmlFiles) {
    const rel = path.relative(dist, file);
    const html = cache.get(file);
    const err = (message, fix) => issues.push({ level: "error", file: rel, message, fix });
    const warn = (message, fix) => issues.push({ level: "warn", file: rel, message, fix });

    if (!/<html lang="[a-z]{2}"/.test(html)) err("html に lang（言語）がありません。");
    const title = /<title>([^<]*)<\/title>/.exec(html);
    if (!title || !title[1].trim()) err("ページの title が空です。", "content.js の pages の title を書いてください。");
    const desc = /<meta name="description" content="([^"]*)"/.exec(html);
    if (!desc || !desc[1].trim()) err("ページの説明文（description）が空です。", "content.js の pages の description を書いてください。");

    // 見出し: h1 は 1 つ。h2 → h4 のように段を飛ばさない
    const heads = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({ level: Number(m[1]), text: strip(m[2]) }));
    const h1 = heads.filter((x) => x.level === 1).length;
    if (h1 !== 1) err(`いちばん大きな見出し（h1）が ${h1} 個あります（1 個にします）。`, "ページの最初に hero か intro を 1 つだけ置いてください。");
    let prev = 0;
    for (const x of heads) {
      if (!x.text) err(`空の見出し（h${x.level}）があります。`, "content.js の heading・title が空になっていないか確認してください。");
      if (prev && x.level > prev + 1) err(`見出しの順番が飛んでいます（h${prev} の次が h${x.level}「${x.text}」）。`, "部品の並びを確認してください。");
      prev = x.level;
    }

    // 写真の説明（alt）
    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      const tag = m[0];
      const src = (/src="([^"]*)"/.exec(tag) || [])[1] || "";
      const alt = /\salt="([^"]*)"/.exec(tag);
      if (!alt) err(`写真 ${src} に説明（alt）がありません。`, "content.js で、その写真の alt を書いてください。");
      else if (!alt[1].trim()) warn(`写真 ${src} の説明（alt）が空です。`, "飾りの写真でなければ、何が写っているかを書いてください。");
      if (!/\swidth="\d+"/.test(tag)) warn(`写真 ${src} の大きさが読み取れませんでした。`, "jpg・png・webp の写真を使うと、表示中に画面がずれにくくなります。");
    }

    // サイト内のリンク切れ（ページ・写真・CSS・JavaScript）
    const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(?:[a-z]+:|\/\/)/i.test(ref)) continue; // 外のサイト・メール・電話
      const [p, frag] = ref.split("#");
      let target = p ? (p.startsWith("/") ? path.join(dist, p) : path.resolve(path.dirname(file), p)) : file;
      if (p && (p.endsWith("/") || p === "." || p === "..")) target = path.join(target, "index.html");
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        err(`サイト内のリンク先 "${ref}" がありません。`, "content.js のボタンの page や、写真のファイル名を確認してください。");
        continue;
      }
      if (frag && target.endsWith(".html")) {
        const html2 = cache.get(target) ?? fs.readFileSync(target, "utf8");
        if (!ids(html2).has(frag)) err(`リンク先 "${ref}" の「#${frag}」がページの中にありません。`, "page: \"slug#部品の種類\" の部品の種類（例: contact-form）を確認してください。");
      }
    }
  }
  return issues;
}
