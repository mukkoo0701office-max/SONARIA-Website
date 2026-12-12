// Web・AI 顧問の申込ページと、楽譜ページの直販広告の枠を撮る（Visual check から。プレビュー用のビルドの仮の料金・仮の広告を撮る）
// 使い方: node scripts/advisory-screenshots.mjs <baseURL> <出力先ディレクトリ>
// 設計: docs/payments/ADVISORY_DESIGN.md
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
};
for (const [vp, viewport] of Object.entries({ mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } })) {
  const page = await (await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo" })).newPage();
  await page.goto(`${base}/ja/business/web/advisory/apply/`, { waitUntil: "networkidle" });
  await page.locator('section[aria-labelledby="advisory-prices"]').waitFor({ timeout: 10000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vp}: 申込ページが横にはみ出さない`, overflow <= 1, `${overflow}px`);
  check(`${vp}: 料金の表に3つの払い方が並ぶ`, (await page.locator("tbody tr").count()) === 3);
  // スマホは払い方ごとの枠、パソコンは表。見えている方に「月払いとの差額」が出ている
  // スマホは払い方ごとの枠（「月払いより」／「13,200円少ない」の2行）、パソコンは表。見えている方に差額が出ている
  check(`${vp}: 月払いとの差額が見える`, await page.getByText(/13,200円少ない/).filter({ visible: true }).first().isVisible());
  if (vp === "mobile") await page.locator("ul.sm\\:hidden").first().screenshot({ path: `${outDir}/${vp}-ja-advisory-prices.png` });
  await page.screenshot({ path: `${outDir}/${vp}-ja-advisory-apply.png`, fullPage: true });
  // 何も選ばずに送ると、誤りが出る
  await page.locator('button[type="submit"]').click();
  await page.screenshot({ path: `${outDir}/${vp}-ja-advisory-apply-errors.png`, fullPage: true });

  await page.goto(`${base}/ja/scores/bach-sonatas-and-partitas/`, { waitUntil: "networkidle" });
  const slot = page.locator('aside:has(a[rel="sponsored noopener"])').first();
  await slot.waitFor({ timeout: 10000 });
  check(`${vp}: 直販広告に「広告」の表記がある`, (await slot.innerText()).includes("広告"));
  // ダウンロードのボタン（PDF のリンク）と同じ区画に広告を置かない
  const nearDownload = await slot.evaluate((el) => !!el.closest("section")?.querySelector('a[href$=".pdf"]'));
  check(`${vp}: 広告がダウンロードの区画の中にない`, !nearDownload);
  await slot.scrollIntoViewIfNeeded();
  await slot.screenshot({ path: `${outDir}/${vp}-ja-work-sponsored.png` });
}
await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
