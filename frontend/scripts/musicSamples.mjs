// 音楽をする人・教える人に向けた見本のホームページ 10 個（frontend/music-samples/<名前>/）を、out/sample-site/<名前>/ に置く（2026-12-31）。
// postbuild から呼ぶ。中身はできあがった静的なファイル（書体と写真も入っている）なので、写して確かめ、いちばん下に体験版の帯を足すだけ。
// 架空の内容で、検索に載せない（各ページの noindex と、_headers の X-Robots-Tag）。どこにも送信しない・外部のファイルを読み込まない。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { demoBand } from "./sampleSites.mjs";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../music-samples");

export const musicSampleNames = () => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

/** content.js（window.SITE = {…}）を読む */
export function readMusicSample(name) {
  const box = {};
  new Function("window", fs.readFileSync(path.join(dir, name, "content.js"), "utf8"))(box);
  return box.SITE;
}

/**
 * @param {{ out: string, labels?: Record<string, string> }} opts out は書き出し先（例: out/sample-site）。labels は見本の呼び名（data/musicSamples.ts）
 * @returns {{ name: string }[]}
 */
export function buildMusicSamples({ out, labels = {} }) {
  return musicSampleNames().map((name) => {
    const dest = path.join(out, name);
    // 対象別の見本（web-kit/samples/）と同じ名前だと、上書きしてしまう
    if (fs.existsSync(path.join(dest, "index.html")) && !fs.existsSync(path.join(dest, "view.js"))) throw new Error(`見本 ${name} の置き場に、ほかの見本があります。`);
    const site = readMusicSample(name).site;
    if (site.noindex !== true || !site.sample) throw new Error(`見本 ${name} の site.noindex か site.sample（架空の印）がありません。見本は検索に載せず、架空と分かるようにします。`);
    fs.cpSync(path.join(dir, name), dest, { recursive: true });
    const file = path.join(dest, "index.html");
    const html = fs.readFileSync(file, "utf8");
    if (!html.includes('<meta name="robots" content="noindex">')) throw new Error(`見本 ${name} の index.html に noindex がありません。`);
    if (!html.includes("</body>")) throw new Error(`見本 ${name} の index.html に </body> がありません。`);
    fs.writeFileSync(file, html.replace("</body>", `${musicBand(labels[name] ?? site.name, "../../")}\n</body>`));
    return { name };
  });
}

// 申込フォームが受け付けるデザインの値は Classic・Modern・Natural だけ（受付側を変えない）。どの見本を見たかは、ご要望の欄に書いてもらう
export function musicBand(label, up) {
  return demoBand({
    note: `このホームページは、STRAURA のホームページ制作の見本です。内容はすべて架空です。<br>申し込むときは、「そのほかのご要望」に「見本：${label}」と書いてください。この見本は、料金に含まれる3つのデザインとは別です。近づけられる範囲と費用は、ヒアリングでお伝えします。`,
    apply: `${up}ja/business/web/apply/?from=demo`,
    applyLabel: "申し込みのページへ",
    back: `${up}ja/business/web/personal/#designs`,
  });
}
