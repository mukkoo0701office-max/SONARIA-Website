#!/usr/bin/env node
// next build の後に実行（npm の postbuild）。
// 1. 仮ページ（_none）を消す  2. .htaccess（さくら用）と _headers・_redirects（Cloudflare Pages 用）を公開中の言語から作る
// 公開作品・作曲家・カテゴリが 0 件のとき、静的書き出しを通すために作った仮ページ（_none）を消す。
// 消さないと /ja/scores/_none/ のような意味の無い URL が公開されてしまう。
import fs from "node:fs";
import path from "node:path";
import { buildHtaccess } from "./htaccess.mjs";
import { buildHeaders, buildRedirects } from "./cloudflare.mjs";
import { buildTemplates } from "../../templates/build.mjs";
import { buildSampleSites, SAMPLE_SITE_DIR } from "./sampleSites.mjs";
import { buildMusicSamples } from "./musicSamples.mjs";
import { musicSamples } from "../src/data/musicSamples.ts";
import { locales, LOCALE_COOKIE } from "../src/lib/i18n.ts";
import { buildAdsTxt, parseAdSenseEnv } from "../src/lib/adsense.ts";

const out = path.resolve("out");
if (!fs.existsSync(out)) process.exit(0);
let removed = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.name === "_none" || e.name === "_none.txt" || e.name === "_none.html") {
      fs.rmSync(p, { recursive: true, force: true });
      removed++;
    } else if (e.isDirectory() && e.name !== "_next") walk(p);
  }
}
walk(out);
console.log(`postbuild: removed ${removed} placeholder entries (_none)`);

// .htaccess を公開中の言語から作る（言語を公開すると振り分けも自動で増える）
fs.writeFileSync(path.join(out, ".htaccess"), buildHtaccess(locales, { cookie: LOCALE_COOKIE }));
console.log(`postbuild: wrote .htaccess for ${locales.join(", ")}`);

// Cloudflare Pages 用（2026-12-08 運営者の決定。docs/decisions/0008）。トップの振り分けは functions/index.js
fs.writeFileSync(path.join(out, "_headers"), buildHeaders());
fs.writeFileSync(path.join(out, "_redirects"), buildRedirects(locales));
console.log("postbuild: wrote _headers and _redirects for Cloudflare Pages");

// ホームページテンプレートの体験版（Web・AI 事業。docs/decisions/0006）を out/template-demo/ に組み立てる。
// 体験版は noindex・販売ページへ戻るバナー付き。フォームは送信せず、決済・外部送信もしない
const demos = buildTemplates({ mode: "demo", out: path.join(out, "template-demo") });
console.log(`postbuild: built template demos ${demos.map((d) => d.id).join(", ")}`);

// 対象別の見本サイト（楽器店・工房／音楽教室・講師／若手の音楽家）を out/sample-site/<名前>/ に組み立てる。
// 架空の内容で、noindex。フォームは送信しない。体験版（/template-demo/）とは別の場所に置く
const samples = buildSampleSites({ out: path.join(out, SAMPLE_SITE_DIR) });
console.log(`postbuild: built sample sites ${samples.map((s) => `${s.name}(${s.pages})`).join(", ")}`);

// 音楽をする人・教える人に向けた見本 10 個（frontend/music-samples/）も、同じ out/sample-site/<名前>/ に置く
const music = buildMusicSamples({ out: path.join(out, SAMPLE_SITE_DIR), labels: Object.fromEntries(musicSamples.map((m) => [m.id, m.ja.name])) });
console.log(`postbuild: copied music samples ${music.map((s) => s.name).join(", ")}`);

// ads.txt（AdSense。2026-12-09）: サイト運営者 ID（NEXT_PUBLIC_ADSENSE_CLIENT）が設定されたときだけ作る。
// 未設定なら作らない（架空の行を公開しない）。形式は AdSense 公式のとおり（lib/adsense.ts の buildAdsTxt）
const adsTxt = buildAdsTxt(parseAdSenseEnv({ client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT }).client);
const adsPath = path.join(out, "ads.txt");
if (adsTxt) {
  fs.writeFileSync(adsPath, adsTxt);
  console.log("postbuild: wrote ads.txt");
} else if (fs.existsSync(adsPath)) {
  fs.rmSync(adsPath);
}
