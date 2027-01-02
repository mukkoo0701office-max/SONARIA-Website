// 対象別の見本サイト（web-kit/samples/。楽器店・工房／音楽教室・講師／若手の音楽家）を、out/sample-site/<名前>/ に組み立てる。
// postbuild から呼ぶ。見本は架空の内容で、検索に載せない（各ページの noindex と、_headers の X-Robots-Tag）。
// フォームは送信しない設定（forms.method: "none"）のまま。外部への通信もしない。
// STRAURA の体験版として開かれるので、各ページのいちばん下に「ホームページ制作に戻る／このデザインで申し込む」の帯を足す
// （見本のリポジトリには入らない。STRAURA の中で公開するときだけ）。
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
    const design = res.content.design.template;
    for (const f of res.files.filter((x) => x.endsWith(".html") && fs.existsSync(path.join(dest, x)))) {
      const file = path.join(dest, f);
      const html = fs.readFileSync(file, "utf8");
      if (!html.includes("</body>")) throw new Error(`見本 ${name} の ${f} に </body> がありません。`);
      // サイトの直下を指すリンクにしない（basePath の有無に関係なく動くよう、ページの深さから相対のパスを作る）
      const up = "../".repeat(2 + String(f).split("/").length - 1);
      fs.writeFileSync(file, html.replace("</body>", `${strauraBand(design, up)}\n</body>`));
    }
    built.push({ name, pages: res.content.pages.length });
  }
  return built;
}

// 体験版の帯（STRAURA の中で公開するときだけ）。戻り先は個人向けのページの3つのデザイン、申込はデザインを選んだ状態で開く
// （申込フォームは ?template= を許可した値だけ読む。旧体験版 templates/build.mjs と同じ道）
export function strauraBand(design, up) {
  return demoBand({
    note: "このホームページは、STRAURA のホームページ制作の見本です。内容はすべて架空です。",
    apply: `${up}ja/business/web/apply/?template=${encodeURIComponent(design)}&amp;from=demo`,
    applyLabel: "このデザインで申し込む",
    back: `${up}ja/business/web/personal/#designs`,
  });
}

/** 帯の見た目（音楽家向けの見本 scripts/musicSamples.mjs と共通） */
export function demoBand({ note, apply, applyLabel, back }) {
  return `<aside class="straura-demo-band" aria-label="STRAURA ホームページ制作の見本" style="background:#182B45;color:#fff;padding:24px 20px;font-family:system-ui,-apple-system,'Noto Sans JP',sans-serif;line-height:1.7">
<style>.straura-demo-band a{color:#fff}.straura-demo-band a:focus-visible{outline:2px solid #fff;outline-offset:2px}</style>
<div style="max-width:1120px;margin:0 auto;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between">
<p style="margin:0;font-size:14px">${note}</p>
<p style="margin:0;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;font-size:14px">
<a href="${apply}" style="display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:999px;background:#fff;color:#182B45;font-weight:700;text-decoration:none">${applyLabel}</a>
<a href="${back}" style="display:inline-flex;align-items:center;min-height:44px">ホームページ制作のページへ戻る</a>
</p>
</div>
</aside>`;
}
