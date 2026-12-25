// シフト管理の体験版（/demo/shift/）を、店長の流れで操作して撮る（Visual check から）
// 使い方: node scripts/shift-demo-screenshots.mjs <baseURL> <出力先ディレクトリ>
// 見るところ: 店舗が5つだけか・店舗の行の時間を足すと大きな数字に合うか・どの幅でも横にはみ出さないか・画面のエラーが無いか
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const STORES = ["北口店", "南口店", "東口店", "西口店", "中央口店"];
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
};
for (const [vp, viewport] of Object.entries({ w320: { width: 320, height: 640 }, w390: { width: 390, height: 844 }, w1280: { width: 1280, height: 900 } })) {
  const page = await (await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo" })).newPage();
  // 見本の中身は開いた日で変わるので、日付を決めて撮る（空きが無い週に当たって止まらないように）
  await page.clock.setFixedTime(new Date("2026-12-26T09:00:00+09:00"));
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // full: ページの最後まで撮る（上に固定したメニューが途中に写り込まないよう、固定を外して撮る）
  const shot = async (file, name, full = true) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`シフト体験版 ${vp}: ${name} が横にはみ出さない`, over <= 1, `${over}px`);
    const style = full && (await page.addStyleTag({ content: ".nav-wrap,.toolbar,.seg-4{position:static!important}.toast{display:none!important}" }));
    await page.screenshot({ path: `${outDir}/shift-${vp}-${file}.png`, fullPage: full });
    if (style) await style.evaluate((el) => el.remove());
  };
  // 押した直後の1画面に、いちばん大事な数字（か「すべて埋まりました」）が見えているか。上に固定したメニューの下に隠れていたら失敗にする
  const seen = async (name) => {
    const ok = await page.evaluate(() => {
      const el = document.querySelector(".fill-lg .fill-nums, .fill-lg .fill-full");
      if (!el) return false;
      const b = el.getBoundingClientRect();
      return [b.top + 4, b.bottom - 4].every((y) => el.contains(document.elementFromPoint(b.left + 20, y)));
    });
    check(`シフト体験版 ${vp}: ${name}、大きな数字が隠れずに見える`, ok);
  };
  await page.goto(`${base}/demo/shift/`, { waitUntil: "load" });
  await shot("0-entry", "入口");
  await page.locator('[data-act="trial"][data-v="gm"]').click();
  await page.screenshot({ path: `${outDir}/shift-${vp}-1-first.png` });
  // 開いた直後の1画面に、店舗5つぶんの直近の空き（今日・3日・7日）が入っているか（320 幅は途中まででよい）
  if (viewport.width >= 390) {
    const bottom = await page.locator(".near-list .near-row").nth(4).evaluate((el) => el.getBoundingClientRect().bottom);
    check(`シフト体験版 ${vp}: 最初の1画面に5店舗の直近の空きが入る`, bottom <= viewport.height, `${Math.round(bottom)}px`);
  }
  await shot("1-before", "最初の画面");
  await page.locator('[data-act="allrun"]').first().click();
  await page.locator(".fill-lg").waitFor({ timeout: 20000 });
  await seen("組んだ直後");
  await page.screenshot({ path: `${outDir}/shift-${vp}-2-drafted.png` });
  await shot("3-drafted-full", "組んだ後");
  const names = await page.locator('[data-act="allopen"] .frow-name').allInnerTexts();
  check(`シフト体験版 ${vp}: 店舗が5つ`, JSON.stringify(names.map((s) => s.trim())) === JSON.stringify(STORES), names.join("・"));
  const num = (s) => Number(s.replace(/,/g, ""));
  const total = num(await page.locator(".fill-nums b").nth(1).innerText());
  const rows = (await page.locator('[data-act="allopen"] .fs-gap').allInnerTexts()).reduce((a, s) => a + num(s.match(/・([\d,.]+)時間/)[1]), 0);
  check(`シフト体験版 ${vp}: 店舗の時間の合計が大きな数字と同じ`, rows === total, `${rows} / ${total}`);
  await page.locator('[data-act="allopen"]').first().click();
  await shot("4-store", "店舗の画面");
  await page.locator('[data-act="openday"]').first().click();
  await shot("5-day", "日の画面");
  await page.locator('[data-act="tab"][data-v="tasks"]').click();
  await page.locator('[data-act="second"]').click();
  await page.locator(".result-line").waitFor({ timeout: 20000 });
  await seen("募集した直後");
  await shot("6-recruited", "募集した後");
  for (const tab of ["shifts", "subs"]) {
    await page.locator(`.icon-nav [data-v="${tab === "shifts" ? "make" : tab}"]`).click();
    if (tab === "shifts") {
      check(`シフト体験版 ${vp}: 「シフト」を押すと店舗5つが開く`, (await page.locator('[data-act="pickstore"]').count()) === 5);
      await page.screenshot({ path: `${outDir}/shift-${vp}-7-menu.png` });
      await page.locator('[data-act="pickstore"]').first().click();
      await page.locator('.sub-seg [data-v="shifts"]').click();
      for (const v of ["month", "week"]) {
        await page.locator(`[data-act="view"][data-v="${v}"]`).click();
        await shot(`7-${v}`, `シフト表 ${v}`);
      }
    } else await shot(`7-${tab}`, "提出・連絡");
  }
  await page.locator('[data-act="logout"]').click();
  await page.locator('[data-act="trial"][data-v="staff"]').click();
  await shot("8-staff", "スタッフ");
  await page.locator('[data-act="etab"][data-v="store"]').click();
  await page.locator('[data-act="smode"][data-v="day"]').click();
  await shot("8-staff-day", "スタッフの店舗のシフト（日）");
  // 24時間の目盛りが、横に送らなくても全部見えるか
  const tl = await page.locator(".tl").first().evaluate((el) => el.parentElement.scrollWidth - el.parentElement.clientWidth);
  check(`シフト体験版 ${vp}: 日の目盛りが24時間ぶん見える`, tl <= 1, `${tl}px`);
  check(`シフト体験版 ${vp}: 画面のエラーが無い`, errors.length === 0, errors.join(" / "));
}
await browser.close();
process.exit(failed ? 1 : 0);
