// 見た目を大きく変える PR で、直す前（本番 https://straura.jp）と後（この PR）を同じ画面・同じ幅で撮り比べる（CI 専用。docs/decisions/0026）。
// 使い方: node scripts/theme-screenshots.mjs <後の baseURL> <出力先> [前の baseURL]
// 動くのは PR の本文に [前後の撮影] と書いたときだけ（.github/workflows/visual-check.yml）
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [after, outDir, before = "https://straura.jp"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const log = [];
const check = (name, ok, detail = "") => log.push(`${ok ? "OK  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);

const pages = {
  home: "ja/",
  personal: "ja/business/web/personal/",
  web: "ja/business/web/",
  company: "ja/business/web/company/",
  advisory: "ja/business/web/advisory/",
  music: "ja/services/music/",
  lessons: "ja/lessons/",
  scores: "ja/scores/",
  work: "ja/scores/beethoven-string-quartet-6/",
  bowing: "ja/bowing/",
  contact: "ja/contact/",
  performance: "ja/performance/",
  about: "ja/about/",
  tuner: "ja/tools/tuner/",
  privacy: "ja/legal/privacy/",
};
const widths = { 320: 640, 390: 844, 1280: 800 };
// 月ごとの見た目（作曲家の誕生日に当たらない水曜を選ぶ。土日・記念日・誕生日は「ひとこと」の帯が出て比べにくいため）
const months = [
  ["winter", "2027-01-13"], ["winter", "2027-02-10"], ["spring", "2027-03-17"], ["spring", "2027-04-07"],
  ["spring", "2027-05-19"], ["summer", "2027-06-16"], ["summer", "2027-07-07"], ["summer", "2027-08-11"],
  ["autumn", "2027-09-15"], ["autumn", "2027-10-06"], ["autumn", "2027-11-10"], ["winter", "2027-12-15"],
];
const compareDate = months[0][1];

const browser = await chromium.launch();

// 画面の下の方の画像は、近づくまで読み込まれない。ページ全体を撮る前に一度下まで送って、読み込ませてから上へ戻す
async function loadImages(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
}

async function open(width, reducedMotion) {
  const context = await browser.newContext({ viewport: { width: Number(width), height: widths[width] }, reducedMotion, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  // 本番を開いても、アクセス解析に数えさせない
  await context.route(/googletagmanager\.com|google-analytics\.com|pagead2\.googlesyndication\.com/, (r) => r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  return { context, page };
}
async function visit(page, url) {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
}
async function step(name, fn) {
  try {
    await fn();
  } catch (e) {
    check(name, false, String(e?.message ?? e).split("\n")[0]);
  }
}

for (const width of Object.keys(widths)) {
  for (const [side, base] of [["before", before], ["after", after]]) {
    // ページ全体は、下の区画の動きを待たずに撮れるよう「動きを減らす」で撮る
    const { context, page } = await open(width, "reduce");
    for (const [name, path] of Object.entries(pages)) {
      await step(`${side} ${width} ${name}`, async () => {
        // 前と後を同じ日付で撮る（季節の設定が違うと、変えていない所まで違って見える）
        await visit(page, `${base}/${path}?seasonal=${compareDate}`);
        await page.screenshot({ path: `${outDir}/theme-${side}-${width}-${name}-top.png` });
        await loadImages(page);
        await page.screenshot({ path: `${outDir}/theme-${side}-${width}-${name}.png`, fullPage: true });
        if (side === "after") {
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          check(`${width} ${name}: 横にはみ出さない`, over <= 0, String(over));
        }
      });
    }
    await context.close();
  }
}

for (const width of ["390", "1280"]) {
  const { context, page } = await open(width, "reduce");
  for (const [tone, date] of months) {
    // トップ・売り場・文字の多いページ
    for (const name of ["home", "personal", "privacy"]) {
      const month = date.slice(5, 7);
      await step(`season ${month} ${name}`, async () => {
        await visit(page, `${after}/${pages[name]}?seasonal=${date}`);
        await page.waitForTimeout(300);
        const got = await page.evaluate(() => document.documentElement.dataset.seasonTone);
        check(`${width} ${name}: ${date} は ${tone}`, got === tone, String(got));
        await page.screenshot({ path: `${outDir}/theme-season-${month}-${width}-${name}.png` });
        // ページ全体はトップだけ（フッターの線の上の絵まで見るため。ほかのページは最初の画面で足りる）
        if (name !== "home") return;
        await loadImages(page);
        await page.screenshot({ path: `${outDir}/theme-season-${month}-${width}-${name}-full.png`, fullPage: true });
      });
    }
  }
  await context.close();
}

// 動き：下の区画は、送っていくと必ず全部出る。途中の並びはずれない（CLS）
for (const name of ["home", "personal", "web", "music"]) {
  await step(`motion ${name}`, async () => {
    const { context, page } = await open("390", "no-preference");
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__cls += e.hadRecentInput ? 0 : e.value))).observe({ type: "layout-shift", buffered: true });
    });
    await visit(page, `${after}/${pages[name]}`);
    const waiting = await page.locator('[data-reveal="wait"]').count();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 400) {
      await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y);
      await page.waitForTimeout(120);
      if (y === 1200) await page.screenshot({ path: `${outDir}/theme-motion-390-${name}.png` });
    }
    await page.waitForTimeout(1000);
    const left = await page.evaluate(() => [...document.querySelectorAll("[data-reveal]")].filter((e) => e.dataset.reveal === "wait" || getComputedStyle(e).opacity !== "1").length);
    check(`${name}: 下の区画が全部出る`, left === 0, `待ち ${waiting} → 残り ${left}`);
    const cls = await page.evaluate(() => window.__cls);
    check(`${name}: 並びがずれない（CLS 0.1 未満）`, cls < 0.1, cls.toFixed(3));
    await context.close();
  });
}
// 動きを減らす設定では、最初から全部出ている
await step("reduced", async () => {
  const { context, page } = await open("390", "reduce");
  await visit(page, `${after}/${pages.personal}`);
  const n = await page.locator('[data-reveal="wait"]').count();
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector("main h1")).animationName);
  check("動きを減らす設定：待たせる物も、見出しの動きも無い", n === 0 && anim === "none", `${n} ${anim}`);
  await context.close();
});

await browser.close();
writeFileSync(`${outDir}/theme-checks.txt`, log.join("\n") + "\n");
console.log(log.join("\n"));
