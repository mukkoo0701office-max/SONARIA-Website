// 紹介動画の素材撮影（一時ブランチ専用。main にはマージしない）。
// プレビュー用ビルド（架空のデモデータ）を開き、スクリーンショットと操作の録画を撮る。本番のデータには触れない。
// 使い方: node scripts/video-capture.mjs <baseURL> <出力先>
import { chromium } from "playwright";
import { mkdirSync, readdirSync, renameSync, writeFileSync } from "node:fs";

const [base, out] = process.argv.slice(2);
mkdirSync(`${out}/screens`, { recursive: true });
mkdirSync(`${out}/raw`, { recursive: true });
const log = [];
const note = (s) => {
  log.push(s);
  console.log(s);
};
const browser = await chromium.launch();

// タップした位置に小さな丸を出す（録画で操作が分かるように。撮影用の表示で、SONARIA の画面には含まれない）
const TAP = `
  addEventListener("pointerdown", (e) => {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;left:" + (e.clientX - 22) + "px;top:" + (e.clientY - 22) + "px;width:44px;height:44px;border-radius:50%;background:rgba(183,150,86,.35);border:2px solid rgba(183,150,86,.9);pointer-events:none;z-index:2147483647;transition:transform .45s ease-out,opacity .45s ease-out;";
    document.documentElement.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = "scale(1.6)"; d.style.opacity = "0"; });
    setTimeout(() => d.remove(), 600);
  }, true);
`;

const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo" };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" };

async function ctx(opts, video) {
  const c = await browser.newContext({ ...opts, ...(video ? { recordVideo: { dir: `${out}/raw`, size: video } } : {}) });
  await c.addInitScript(TAP);
  return c;
}
const pause = (p, ms) => p.waitForTimeout(ms);
async function shot(p, name, opts = {}) {
  await pause(p, 800);
  await p.screenshot({ path: `${out}/screens/${name}.png`, ...opts });
  note(`screen ${name}`);
}
async function el(p, selector, name) {
  await pause(p, 800);
  await p.locator(selector).first().screenshot({ path: `${out}/screens/${name}.png` });
  note(`screen ${name}`);
}
async function demoLogin(p) {
  await p.goto(`${base}/admin/`, { waitUntil: "networkidle" });
  await p.locator("button", { hasText: "デモデータで画面を確認する" }).click();
  await p.waitForURL(/\/admin\/dashboard\//);
  await p.locator("h1", { hasText: "ホーム" }).waitFor();
  await p.addStyleTag({ content: '[role="note"]{display:none!important}' });
}
async function hideDemoNote(p) {
  await p.addStyleTag({ content: '[role="note"]{display:none!important}' }).catch(() => {});
}
// スマホの月のマス目で n 日後を選ぶ（デモの【希望】は 3・5・9 日後）
async function pickDay(p, n) {
  const label = await p.evaluate((n) => {
    const d = new Date(Date.now() + 9 * 3600e3 + n * 86400e3);
    return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  }, n);
  await p.locator(`[data-swipe="calendar"] button[aria-pressed][aria-label^="${label}"]`).first().click();
}
// 録画を名前を付けて保存する
async function finishVideo(c, p, name) {
  const v = p.video();
  await c.close();
  if (v) {
    const path = await v.path();
    renameSync(path, `${out}/raw/${name}.webm`);
    note(`video ${name}`);
  }
}

// ── 生徒: 登録・予約（スマホ） ───────────────────────────
{
  const c = await ctx(MOBILE);
  const p = await c.newPage();
  await p.goto(`${base}/ja/lessons/register/`, { waitUntil: "networkidle" });
  await shot(p, "s02_student_register_mobile");
  await p.goto(`${base}/ja/lessons/book/`, { waitUntil: "networkidle" });
  await shot(p, "s03_student_book_top_mobile");
  const days = p.locator("button[aria-pressed]:not([disabled])");
  await days.first().scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -120));
  await shot(p, "s03_student_calendar_mobile");
  for (const i of [2, 5, 8]) await days.nth(i).click();
  await shot(p, "s03_student_calendar_selected_mobile");
  const sel = p.locator("select").first();
  await sel.scrollIntoViewIfNeeded();
  await sel.selectOption("14:00").catch(() => {});
  await p.evaluate(() => window.scrollBy(0, -80));
  await shot(p, "s04_student_timeranges_mobile");
  await p.fill("#book-name", "デモ 花子");
  await p.fill("#book-digits", "1234");
  await p.locator('form button[type="submit"]').click();
  await p.locator("text=入力内容の確認").first().waitFor({ timeout: 5000 }).catch(() => {});
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "s05_student_confirm_mobile");
  await c.close();
}
// 同じ流れをパソコンの幅でも（スライドの大きな画面用）
{
  const c = await ctx(DESKTOP);
  const p = await c.newPage();
  await p.goto(`${base}/ja/lessons/book/`, { waitUntil: "networkidle" });
  const days = p.locator("button[aria-pressed]:not([disabled])");
  for (const i of [2, 5, 8]) await days.nth(i).click();
  await p.locator("form").first().scrollIntoViewIfNeeded();
  await el(p, "form", "s03_student_book_form_desktop");
  await c.close();
}
// 録画: カレンダーで希望日をタップ → 時間帯を変える（スマホ）
{
  const c = await ctx(MOBILE, { width: 780, height: 1688 });
  const p = await c.newPage();
  await p.goto(`${base}/ja/lessons/book/`, { waitUntil: "networkidle" });
  await pause(p, 800);
  const days = p.locator("button[aria-pressed]:not([disabled])");
  await days.first().scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy({ top: -120 }));
  await pause(p, 1200);
  for (const i of [2, 5, 8]) {
    await days.nth(i).click();
    await pause(p, 1100);
  }
  await pause(p, 600);
  const sel = p.locator("select").first();
  await sel.scrollIntoViewIfNeeded();
  await pause(p, 900);
  await sel.selectOption("14:00").catch(() => {});
  await pause(p, 1800);
  await finishVideo(c, p, "clip_s03_student_select_days_mobile");
}

// ── 先生: 管理画面（デモデータ） ─────────────────────────
// スマホ: ホーム（やること・バッジ）・カレンダーの月・確定のシート・生徒の画面
{
  const c = await ctx(MOBILE);
  const p = await c.newPage();
  await demoLogin(p);
  await pause(p, 600);
  await shot(p, "s06_admin_home_mobile");
  await p.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await pause(p, 500);
  // 【希望】がある日（3 日後）を選ぶ
  await pickDay(p, 3);
  await shot(p, "s07_admin_calendar_month_mobile");
  await p.locator("button:visible", { hasText: "【希望】デモ 花子" }).first().click();
  await p.locator("dialog[open] #sheet-start").waitFor({ timeout: 5000 }).catch(() => {});
  await shot(p, "s07_admin_confirm_sheet_mobile");
  await p.locator("#sheet-start").focus();
  for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowDown");
  await pause(p, 600);
  await shot(p, "s07_admin_confirm_time_mobile");
  await p.locator("dialog[open] button", { hasText: "確定の内容を確認" }).click();
  await p.locator("dialog[open] textarea").waitFor({ timeout: 5000 }).catch(() => {});
  await shot(p, "s08_admin_confirm_mail_preview_mobile");
  await p.locator("dialog[open] button", { hasText: /^確定する$/ }).click();
  await p.locator('dialog[open] [role="status"]').first().waitFor({ timeout: 5000 }).catch(() => {});
  await shot(p, "s08_admin_confirm_done_mobile");
  await p.goto(`${base}/admin/students/`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await pause(p, 500);
  await shot(p, "s09_admin_students_list_mobile");
  await p.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await p.locator("#st-upcoming").waitFor();
  await shot(p, "s09_admin_student_detail_mobile");
  await p.locator("section:has(#st-upcoming) button", { hasText: "日時を変更" }).first().click();
  await p.locator("dialog[open] #move-start").waitFor({ timeout: 5000 }).catch(() => {});
  await shot(p, "s09_admin_lesson_move_mobile");
  await p.keyboard.press("Escape");
  await p.locator("section:has(#st-upcoming) button", { hasText: "キャンセル" }).first().click();
  await p.locator('dialog[open] input[name="cancel-fee"]').first().waitFor({ timeout: 5000 }).catch(() => {});
  await shot(p, "s09_admin_lesson_cancel_mobile");
  await c.close();
}
// パソコン: ホーム・カレンダーの週（【希望】が並ぶ）・確定のシート
{
  const c = await ctx(DESKTOP);
  const p = await c.newPage();
  await demoLogin(p);
  await pause(p, 600);
  await shot(p, "s06_admin_home_desktop");
  await p.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await pause(p, 500);
  await shot(p, "s07_admin_calendar_month_desktop");
  await p.locator("button[aria-pressed]", { hasText: "週" }).click();
  await pause(p, 400);
  await el(p, "main", "s07_admin_calendar_week_desktop");
  await p.locator("button:visible", { hasText: "【希望】デモ 花子" }).first().click();
  await p.locator("dialog[open] #sheet-start").waitFor({ timeout: 5000 }).catch(() => {});
  await p.locator("#sheet-start").focus();
  for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowDown");
  await pause(p, 600);
  await shot(p, "s07_admin_confirm_sheet_desktop");
  await c.close();
}
// 録画: カレンダーの【希望】→ 日を選ぶ → 開始時刻をホイールで → 内容を確認 → 確定（パソコン 1920×1080）
{
  const c = await ctx({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "ja-JP", timezoneId: "Asia/Tokyo" }, { width: 1920, height: 1080 });
  const p = await c.newPage();
  await demoLogin(p);
  await p.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await p.locator("button[aria-pressed]", { hasText: "週" }).click();
  await pause(p, 1500);
  await p.locator("button:visible", { hasText: "【希望】デモ 花子" }).first().hover();
  await pause(p, 600);
  await p.locator("button:visible", { hasText: "【希望】デモ 花子" }).first().click();
  await p.locator("dialog[open] #sheet-start").waitFor({ timeout: 5000 }).catch(() => {});
  await pause(p, 1200);
  const wheel = await p.locator("#sheet-start").boundingBox();
  if (wheel) {
    await p.mouse.move(wheel.x + wheel.width / 2, wheel.y + wheel.height / 2);
    for (let i = 0; i < 8; i++) {
      await p.mouse.wheel(0, 60);
      await pause(p, 160);
    }
  }
  await pause(p, 1500);
  await p.locator("dialog[open] button", { hasText: "確定の内容を確認" }).click();
  await pause(p, 2200);
  await p.locator("dialog[open] button", { hasText: /^確定する$/ }).click();
  await pause(p, 2500);
  await finishVideo(c, p, "clip_s07_admin_confirm_desktop");
}
// 録画: 同じ流れをスマホで（月のマス目 → 【希望】→ ホイール → 確定）
{
  const c = await ctx(MOBILE, { width: 780, height: 1688 });
  const p = await c.newPage();
  await demoLogin(p);
  await p.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await pause(p, 1200);
  await pickDay(p, 3);
  await pause(p, 900);
  await p.locator("button:visible", { hasText: "【希望】デモ 花子" }).first().click();
  await p.locator("dialog[open] #sheet-start").waitFor({ timeout: 5000 }).catch(() => {});
  await pause(p, 1000);
  const wheel = await p.locator("#sheet-start").boundingBox();
  if (wheel) {
    const cdp = await c.newCDPSession(p);
    const x = wheel.x + wheel.width / 2;
    const y0 = wheel.y + wheel.height * 0.75;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 - i * 12 }] });
      await pause(p, 30);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await pause(p, 1600);
  await p.locator("dialog[open] button", { hasText: "確定の内容を確認" }).click();
  await pause(p, 2200);
  await p.locator("dialog[open] button", { hasText: /^確定する$/ }).click();
  await pause(p, 2500);
  await finishVideo(c, p, "clip_s07_admin_confirm_mobile");
}
// 録画: 生徒の画面 → 日時を変更（スマホ）
{
  const c = await ctx(MOBILE, { width: 780, height: 1688 });
  const p = await c.newPage();
  await demoLogin(p);
  await p.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  await hideDemoNote(p);
  await p.locator("#st-upcoming").waitFor();
  await pause(p, 1500);
  await p.locator("section:has(#st-upcoming) button", { hasText: "日時を変更" }).first().click();
  await p.locator("dialog[open] #move-start").waitFor({ timeout: 5000 }).catch(() => {});
  await pause(p, 1200);
  await p.locator("#move-start").focus();
  for (let i = 0; i < 4; i++) {
    await p.keyboard.press("ArrowDown");
    await pause(p, 350);
  }
  await pause(p, 1200);
  await p.locator("dialog[open] button", { hasText: "生徒へのお知らせを確認" }).click();
  await pause(p, 2500);
  await finishVideo(c, p, "clip_s09_admin_move_mobile");
}

await browser.close();
writeFileSync(`${out}/capture-log.txt`, log.join("\n") + "\n");
note(`raw: ${readdirSync(`${out}/raw`).join(", ")}`);
