// 対象別の見本サイト（web-kit/samples/。楽器店・工房／音楽教室・講師／若手の音楽家）を、out/sample-site/<名前>/ に組み立てる。
// postbuild から呼ぶ。見本は架空の内容で、検索に載せない（各ページの noindex と、_headers の X-Robots-Tag）。
// フォームは送信しない設定（forms.method: "none"）のまま。外部への通信もしない。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "../../web-kit/build/build.mjs";

const samplesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web-kit/samples");
export const SAMPLE_SITE_DIR = "sample-site";

export const sampleSiteNames = () => fs.readdirSync(samplesDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

/**
 * @param {{ out: string }} opts out は書き出し先（例: out/sample-site）
 * @returns {{ name: string, pages: number }[]}
 */
export function buildSampleSites({ out }) {
  const built = [];
  for (const name of sampleSiteNames()) {
    const dest = path.join(out, name);
    const res = buildSite({ root: path.join(samplesDir, name), out: dest });
    if (!res.ok) throw new Error(`見本 ${name} を組み立てられませんでした: ${(res.issues || []).filter((x) => x.level === "error").map((x) => x.message).join(" / ") || res.syntaxError?.message}`);
    // サイトの直下に置く前提のファイルは、下の階層では働かないので入れない（robots.txt は straura.jp のものが効く）
    for (const f of ["404.html", "robots.txt", "sitemap.xml"]) fs.rmSync(path.join(dest, f), { force: true });
    // 検索に載せない・送信しない、を公開の前に確かめる（見本の設定が変わっても、ここで止まる）
    if (res.content.site.noindex !== true) throw new Error(`見本 ${name} の site.noindex が true ではありません。見本は検索に載せません。`);
    if (res.content.forms.method !== "none") throw new Error(`見本 ${name} の forms.method が "none" ではありません。見本のフォームは送信しません。`);
    for (const f of res.files.filter((x) => x.endsWith(".html") && x !== "404.html")) {
      if (!/<meta name="robots" content="noindex">/.test(fs.readFileSync(path.join(dest, f), "utf8"))) throw new Error(`見本 ${name} の ${f} に noindex がありません。`);
    }
    built.push({ name, pages: res.content.pages.length });
  }
  return built;
}
