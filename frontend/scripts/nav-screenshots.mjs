// 上部メニュー（見出しでページへ・▼で開閉・サブナビ）とヘッダーの楽譜検索を撮り、動きを確かめる（Visual check から）
// 使い方: node scripts/nav-screenshots.mjs <baseURL> <出力先ディレクトリ>
// 依頼: claude-hub #261（2026-12-13 向山さんの YES）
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
const pathOf = (page) => new URL(page.url()).pathname.replace(/^\/SONARIA-Website/, "");
const overflowOf = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const viewports = { m320: { width: 320, height: 720 }, m390: { width: 390, height: 844 }, pc: { width: 1280, height: 860 } };
for (const [vp, viewport] of Object.entries(viewports)) {
  const mobile = vp !== "pc";
  const ctx = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();

  // 1. トップ: ヘッダーと「STRAURA Open」のサブナビ
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  check(`${vp}: トップが横にはみ出さない`, (await overflowOf(page)) <= 1, `${await overflowOf(page)}px`);
  await page.screenshot({ path: `${outDir}/nav-${vp}-ja-home-top.png` });

  // 2. 見出しの文字（音楽サービス）でページへ移る
  await page.locator('nav[aria-label="メインメニュー"] a', { hasText: "音楽サービス" }).click();
  await page.waitForURL(/\/ja\/services\/music\/$/, { timeout: 10000 }).catch(() => {});
  check(`${vp}: 見出し「音楽サービス」でまとめのページへ移る`, pathOf(page) === "/ja/services/music/", pathOf(page));
  const sub = page.locator('nav[aria-label="音楽サービスのページ"]');
  check(`${vp}: 移った先にサブナビが出る`, await sub.isVisible().catch(() => false));
  check(`${vp}: サブナビで今のページが選択中`, (await sub.locator('[aria-current="page"]').innerText().catch(() => "")).includes("音楽サービス"));
  check(`${vp}: まとめのページが横にはみ出さない`, (await overflowOf(page)) <= 1, `${await overflowOf(page)}px`);
  check(`${vp}: まとめのページに4つのサービスの説明がある`, (await page.locator("main h2").count()) === 4);
  await page.screenshot({ path: `${outDir}/nav-${vp}-ja-services-music.png`, fullPage: true });

  // 3. ▼ で一覧を開閉する（ページは移らない）
  const toggle = page.locator("#nav-tab-web");
  await toggle.click();
  check(`${vp}: ▼ で一覧が開く`, (await toggle.getAttribute("aria-expanded")) === "true");
  check(`${vp}: ▼ ではページが移らない`, pathOf(page) === "/ja/services/music/", pathOf(page));
  await page.screenshot({ path: `${outDir}/nav-${vp}-ja-menu-open.png` });
  await page.keyboard.press("Escape");
  check(`${vp}: Esc で閉じる`, (await toggle.getAttribute("aria-expanded")) === "false");

  if (!mobile) {
    // 4. PC: カーソルを乗せると開き、ヘッダーから外すと閉じる
    await page.locator("#nav-tab-music").hover();
    await page.waitForTimeout(400); // 通りすがりで開かないよう、少しとどまってから開く作り
    check(`${vp}: カーソルを乗せると一覧が開く`, (await page.locator("#nav-tab-music").getAttribute("aria-expanded")) === "true");
    await page.screenshot({ path: `${outDir}/nav-${vp}-ja-menu-hover.png` });
    await page.mouse.move(640, 840);
    await page.waitForTimeout(200);
    check(`${vp}: ヘッダーから外すと閉じる`, (await page.locator("#nav-tab-music").getAttribute("aria-expanded")) === "false");
  }

  // 5. ヘッダーの楽譜検索（PC は欄、スマホは虫眼鏡で開く）→ /scores/?q= へ
  await page.goto(`${base}/ja/lessons/`, { waitUntil: "networkidle" });
  check(`${vp}: レッスンのページで「音楽サービス」のサブナビが出て、レッスンが選択中`, (await page.locator('nav[aria-label="音楽サービスのページ"] [aria-current="page"]').innerText().catch(() => "")).includes("レッスン"));
  let input;
  if (mobile) {
    await page.locator("#header-search-toggle").click();
    input = page.locator("#header-score-q-mobile");
    check(`${vp}: 虫眼鏡で検索欄が開き、入力欄にカーソルがある`, await input.evaluate((el) => el === document.activeElement).catch(() => false));
  } else {
    input = page.locator("#header-score-q");
    check(`${vp}: PC はヘッダーに検索欄がある`, await input.isVisible());
    await input.click();
  }
  await input.fill("ベートーヴェン");
  await page.waitForTimeout(600);
  const clear = page.getByRole("button", { name: "入力を消す" }).filter({ visible: true });
  check(`${vp}: 入力があると × が見える`, (await clear.count()) > 0);
  await page.screenshot({ path: `${outDir}/nav-${vp}-ja-header-search.png` });
  await input.press("Enter");
  await page.waitForURL(/\/ja\/scores\/\?/, { timeout: 10000 }).catch(() => {});
  check(`${vp}: 送ると /scores/?q= へ移る`, pathOf(page) === "/ja/scores/" && new URL(page.url()).searchParams.get("q") === "ベートーヴェン", page.url());

  // 6. 楽譜検索のページではヘッダーの検索を出さない
  check(`${vp}: 楽譜検索のページではヘッダーの検索を出さない`, (await page.locator("#header-score-q, #header-search-toggle").count()) === 0);

  // 7. 長い言語（ドイツ語）のヘッダーとまとめのページ
  await page.goto(`${base}/de/services/music/`, { waitUntil: "networkidle" });
  check(`${vp}: ドイツ語のまとめのページが横にはみ出さない`, (await overflowOf(page)) <= 1, `${await overflowOf(page)}px`);
  await page.screenshot({ path: `${outDir}/nav-${vp}-de-services-music.png` });
  await ctx.close();
}

// 8. キーボード: Tab で ▼ に届き、Enter で開き、Esc で閉じてフォーカスが ▼ に戻る
{
  const page = await (await browser.newContext({ viewport: viewports.pc, locale: "ja-JP" })).newPage();
  await page.goto(`${base}/ja/about/`, { waitUntil: "networkidle" });
  await page.locator("#nav-tab-open").focus();
  await page.keyboard.press("Enter");
  check("キーボード: Enter で一覧が開く", (await page.locator("#nav-tab-open").getAttribute("aria-expanded")) === "true");
  await page.keyboard.press("Escape");
  check("キーボード: Esc で閉じてフォーカスが ▼ に戻る", await page.locator("#nav-tab-open").evaluate((el) => el === document.activeElement));
}
await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
