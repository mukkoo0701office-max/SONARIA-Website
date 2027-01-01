// 管理画面（SONARIA_ADMIN_PREVIEW=1 のビルド）を開いて撮影し、操作を確認する（CI 専用）。
// 使い方: node scripts/admin-screenshots.mjs <baseURL> <出力先ディレクトリ>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const log = [];
const check = (name, ok, detail = "") => log.push(`${ok ? "OK  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
// 確認のまとまりを実行する。途中で例外（要素が見つからない・時間切れ）が起きても、FAIL として記録して次のまとまりへ進む
async function section(name, fn) {
  try {
    await fn();
  } catch (e) {
    check(`section ${name} stopped`, false, String(e?.message ?? e).split("\n")[0]);
  }
}

const browser = await chromium.launch();
const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const sections = ["dashboard", "revenue", "inquiries", "calendar", "teachers", "prices", "advisory", "analytics", "videos", "reactions"];

async function shot(page, name, fullPage = true) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/admin-${name}.png`, fullPage });
}
// 指で払う（Chrome の本物のタッチ入力。pointer イベントも本物と同じに出る）
async function drag(page, from, to, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
// 横のはみ出し（2026-12-13）。管理画面は html・body に overflow-x: clip があり、そのままでは scrollWidth に出ないので、2つの方法で測る
// 1. html・body の overflow-x を一時的に visible に戻してページの幅を測る（箱の中の改行できない長い文字のはみ出しも拾う）
// 2. 右端が画面の外に出ている要素を1つずつ数える。横に動く箱（overflow-x: auto・scroll）と、わざと切る箱（hidden。SwipeRow など）の中、
//    見えない要素は数えない。overflow-y: auto の箱は計算上 overflow-x も auto になるので、その中（開いたシート・ダイアログ）も数えない
async function noOverflow(page, label) {
  const r = await page.evaluate(() => {
    const root = document.documentElement;
    const vw = root.clientWidth;
    const saved = [root.style.overflowX, document.body.style.overflowX];
    root.style.overflowX = "visible";
    document.body.style.overflowX = "visible";
    const pageOverflow = root.scrollWidth - root.clientWidth;
    root.style.overflowX = saved[0];
    document.body.style.overflowX = saved[1];
    const scrollerOf = (el) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden") return p;
      }
      return null;
    };
    const bad = [];
    for (const el of document.body.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (rect.right <= vw + 1 && rect.left >= -1) continue;
      if (scrollerOf(el)) continue;
      // 画面の外に隠したもの（スクリーンリーダー用・閉じたシート）は数えない
      if (el.closest(".sr-only,[aria-hidden='true'],[inert],dialog:not([open])")) continue;
      if (cs.position === "fixed" && (rect.left >= vw || rect.right <= 0)) continue;
      bad.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}(${Math.round(rect.left)}–${Math.round(rect.right)})`);
    }
    return { page: pageOverflow, bad };
  });
  check(`${label}: no horizontal overflow`, r.page <= 0 && r.bad.length === 0, r.bad.length ? r.bad.slice(0, 4).join(" ") : String(r.page));
}

for (const [vp, viewport] of Object.entries(viewports)) {
  // スマホは指での操作（払う・引く）も確かめるため、タッチを有効にする
  const context = await browser.newContext({ viewport, locale: "ja-JP", hasTouch: vp === "mobile" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // 2026-12-08: 1 つの確認が失敗しても止めずに次のまとまりへ進む（失敗は FAIL として記録）
  await section("login", async () => {
  // ログイン画面: パスワードはブラウザで照合しない（未接続を表示）
  await page.goto(`${base}/admin/`, { waitUntil: "networkidle" });
  await page.locator("#admin-password").waitFor();
  await shot(page, `${vp}-login`, false);
  await page.fill("#admin-email", "test@example.com");
  await page.fill("#admin-password", "test-password");
  await page.locator('form button[type="submit"]').click();
  await page.locator("#admin-login-msg").waitFor();
  check(`${vp}: login shows not-connected`, (await page.locator("#admin-login-msg").innerText()).includes("未接続"));
  check(`${vp}: password cleared after attempt`, (await page.inputValue("#admin-password")) === "");
  await shot(page, `${vp}-login-not-connected`, false);

  // 管理画面は未ログインでは見えない（ログインへ戻る）
  await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
  // ログイン後に戻れるよう、開こうとしたページを next に付ける
  await page.waitForURL(/\/admin\/\?next=/);
  check(`${vp}: dashboard redirects to login without session`, /\/admin\/\?next=%2Fadmin%2Fdashboard%2F$/.test(page.url()), page.url());

  // デモで入る
  await page.locator("button", { hasText: "デモデータで画面を確認する" }).click();
  await page.waitForURL(/\/admin\/dashboard\//);
  await page.locator("h1", { hasText: "ホーム" }).waitFor();
  // 画面の中のリンクで移っても、URL のクエリ（絞り込み・開く日）が効く（2026-12-21）
  {
    await page.locator('a[href*="?todo=new"]').first().click();
    await page.waitForURL(/\/admin\/inquiries\/\?todo=new/);
    await page.locator("#inq-q").waitFor();
    await page.waitForTimeout(400);
    check(`${vp}: home tile opens the filtered case list`, (await page.locator("p", { hasText: "で絞り込み中" }).count()) === 1 && page.url().includes("todo=new"), page.url());
    await page.goBack();
    await page.locator("h1", { hasText: "ホーム" }).waitFor();
    const dayLink = page.locator('section[aria-labelledby="dash-upcoming"] a[href*="/admin/calendar/?date="]').first();
    // 今後の予定のカードはデータを読んでから出るので、出るまで待つ
    await dayLink.waitFor({ timeout: 8000 }).catch(() => {});
    if ((await dayLink.count()) > 0) {
      const href = await dayLink.getAttribute("href");
      const date = /date=(\d{4}-\d{2}-\d{2})/.exec(href ?? "")?.[1] ?? "";
      await dayLink.click();
      await page.waitForURL(/\/admin\/calendar\/\?date=/);
      await page.waitForTimeout(600);
      check(`${vp}: upcoming date opens that day in the calendar`, page.url().includes(`date=${date}`) && page.url().includes("view=day"), page.url());
    } else check(`${vp}: upcoming date opens that day in the calendar`, false, "no date link");
    await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
    await page.locator("h1", { hasText: "ホーム" }).waitFor();
  }
  });
  // 月ごとの収益（2027-01-01。決定 0042）: ホームのいちばん上に月ごとの額、押すとその月の内訳、直す・足す・過ぎた申請の記録
  await section("revenue", async () => {
    await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
    const card = page.locator('section[aria-labelledby="dash-revenue"]');
    await card.locator("tbody tr").first().waitFor();
    const box = await card.boundingBox();
    check(`${vp}: home shows revenue by month on the first screen`, (await card.locator("tbody tr").count()) >= 3 && !!box && box.y + box.height <= viewport.height, JSON.stringify(box));
    await shot(page, `${vp}-revenue-home`, false);
    const href = await card.locator("tbody a").nth(1).getAttribute("href");
    await card.locator("tbody a").nth(1).click();
    await page.waitForURL(/\/admin\/revenue\/\?m=\d{4}-\d{2}/);
    const month = /m=(\d{4}-\d{2})/.exec(href ?? "")?.[1] ?? "";
    const panel = page.locator(`[id="rv-${month}"]`);
    await panel.locator("li").first().waitFor();
    check(`${vp}: a month on the home opens its breakdown`, (await panel.locator("li").count()) >= 5);
    await shot(page, `${vp}-revenue-month`);
    const head = page.locator(`button[aria-controls="rv-${month}"]`);
    const yenOf = async (i) => Number((/[0-9][0-9,]*/.exec(await head.locator(":scope > span").nth(i).innerText())?.[0] ?? "").replaceAll(",", ""));
    const [total0, paid0] = [await yenOf(1), await yenOf(2)];
    check(`${vp}: revenue and received are shown apart`, total0 > paid0 && paid0 > 0, `${total0} / ${paid0}`);
    // レッスンの金額を直す
    await panel.locator("li button", { hasText: "デモ 太郎" }).click();
    await page.locator("dialog[open] #rv-amount").fill("３，０００");
    await shot(page, `${vp}-revenue-edit`, false);
    await page.locator("dialog[open] button", { hasText: "保存" }).click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
    check(`${vp}: editing a lesson amount updates the month`, (await yenOf(1)) === total0 + 2000, String(await yenOf(1)));
    // 未記録をまとめて入金済みに（確認を 1 回はさむ）
    page.once("dialog", (x) => void x.accept());
    await panel.locator("button", { hasText: "まとめて入金済みにする" }).click();
    await page.waitForTimeout(600);
    check(`${vp}: marking the month as received fills the received column`, (await yenOf(2)) === (await yenOf(1)), `${await yenOf(1)} / ${await yenOf(2)}`);
    // 手で足す
    await page.locator("button", { hasText: "収益を足す" }).click();
    await page.locator("dialog[open] #rv-day").fill(`${month}-03`);
    await page.locator("dialog[open] #rv-name").fill("デモ 対面のレッスン");
    await page.locator("dialog[open] #rv-amount").fill("8000");
    await shot(page, `${vp}-revenue-add`, false);
    await page.locator("dialog[open] button", { hasText: "保存" }).click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
    check(`${vp}: revenue added by hand counts in its month`, (await yenOf(1)) === total0 + 10000 && (await panel.locator("li", { hasText: "デモ 対面のレッスン" }).count()) === 1, String(await yenOf(1)));
    // 日を決めないまま過ぎた申請を記録する
    const waiting = page.locator('section[aria-labelledby="rv-waiting"]');
    await waiting.locator("button", { hasText: "レッスンをした" }).first().click();
    await shot(page, `${vp}-revenue-record`, false);
    await page.locator("dialog[open] button", { hasText: "保存" }).click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
    check(`${vp}: a past request can be recorded as a lesson`, (await yenOf(1)) === total0 + 16000 && (await waiting.locator("li").count()) === 1, String(await yenOf(1)));
    await noOverflow(page, `${vp} revenue open`);
    // 次のまとまりはホームから始まる
    await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
  });
  await section("inbox", async () => {
  // ホームの「やること」（押すとその案件へ）
  await page.locator('section[aria-labelledby="next-title"] li a').first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: home shows the to-do list`, (await page.locator("#next-title").innerText()).startsWith("やること") && (await page.locator('section[aria-labelledby="next-title"] li a').count()) > 0);
  check(`${vp}: demo banner visible`, (await page.locator('[role="note"]', { hasText: "デモデータ" }).count()) === 1);

  for (const s of sections) {
    await page.goto(`${base}/admin/${s}/`, { waitUntil: "networkidle" });
    await page.locator("h1").first().waitFor();
    await page.waitForTimeout(400);
    await noOverflow(page, `${vp} ${s}`);
    await shot(page, `${vp}-${s}`);
  }

  const trendShot = (name) => page.locator('section[aria-labelledby="an-trend"]').screenshot({ path: `${outDir}/admin-${name}.png` });
  // 販売ページの流れ（claude-hub #147）: デモを GA4 につながったように見せて、表を撮る
  await page.goto(`${base}/admin/analytics/?demo_ga=1`, { waitUntil: "networkidle" });
  await page.locator("#an-sales").waitFor();
  // 「—」は更新サポートの販売ページだけ（広告枠は 2026-12-14 から申込ページがあるので3つの段を数える）
  check(`${vp}: sales funnel shows dashes for missing steps`, (await page.locator('section[aria-labelledby="an-sales"] td', { hasText: "—" }).count()) >= 1);
  await noOverflow(page, `${vp} analytics sales`);
  // #an-sales は見出しの id。表と注記を写すため、見出しを含むカード（section）ごと撮る
  const salesCard = page.locator('section[aria-labelledby="an-sales"]');
  await salesCard.scrollIntoViewIfNeeded();
  await salesCard.screenshot({ path: `${outDir}/admin-${vp}-analytics-sales.png` });
  // アクセス（2026-12-24 業務用の作り直し）: 記録が 90 日ある状態。値の吹き出し・表の切り替え・全部見る・期間の切り替え
  const chart = page.locator('section[aria-labelledby="an-trend"]');
  await chart.scrollIntoViewIfNeeded();
  const plot = await chart.locator("svg rect").last().boundingBox();
  await page.mouse.move(plot.x + plot.width * 0.7, plot.y + plot.height * 0.5);
  await page.locator("[data-chart-tip]").waitFor();
  check(`${vp}: chart shows the values of the day`, /訪問者[\s\S]*PV/.test(await page.locator("[data-chart-tip]").innerText()));
  await chart.screenshot({ path: `${outDir}/admin-${vp}-analytics-tip.png` });
  await page.mouse.move(2, 2);
  const works = page.locator("#an-pages");
  check(`${vp}: score names come from the catalog`, (await works.getByText("愛の挨拶").count()) >= 1);
  await works.getByRole("button", { name: /すべての楽譜を見る/ }).click();
  check(`${vp}: score list opens in full`, (await works.locator("tbody tr").count()) > 6);
  const sources = page.locator("#an-breakdowns");
  await sources.getByRole("button", { name: "国", exact: true }).click();
  check(`${vp}: country names are in Japanese`, (await sources.getByText("日本", { exact: true }).count()) === 1);
  await chart.getByRole("button", { name: "90日" }).click();
  await works.getByText("直近90日").waitFor();
  await noOverflow(page, `${vp} analytics 90 days`);
  await shot(page, `${vp}-analytics-90`);
  // 記録が始まったばかりの状態: 30 日は日数を書き、比べない。90 日は押せない
  await page.goto(`${base}/admin/analytics/?demo_ga=new`, { waitUntil: "networkidle" });
  await page.locator("#an-sales").waitFor();
  check(`${vp}: short record says how many days`, (await page.locator("#an-summary").innerText()).includes("から17日分"));
  check(`${vp}: 90 days is off while the record is short`, await page.locator('section[aria-labelledby="an-trend"]').getByRole("button", { name: "90日" }).isDisabled());
  await noOverflow(page, `${vp} analytics new`);
  // 1 日ごとの一覧（2026-12-25）: ふだんは閉じている。開くと、今日と記録のある 17 日が新しい順に並ぶ
  const byDay = page.locator("#an-daily");
  const dayList = page.locator("#an-daily-list");
  check(`${vp}: daily list is closed at first`, !(await dayList.isVisible()));
  await trendShot(`${vp}-analytics-daily-closed`);
  await byDay.getByRole("button", { name: /1日ごとの訪問者とPV/ }).click();
  const dayRows = dayList.locator("tbody tr");
  check(`${vp}: daily list has today and every recorded day`, (await dayRows.count()) === 18);
  check(`${vp}: today is on top of the daily list`, (await dayRows.first().innerText()).includes("集計中"));
  await noOverflow(page, `${vp} analytics daily`);
  await trendShot(`${vp}-analytics-daily`);
  await dayList.getByRole("button", { name: "閉じる" }).click();
  check(`${vp}: daily list closes from the bottom`, !(await dayList.isVisible()));
  if (vp === "desktop") {
    // 小さめのパソコン・iPad の横向き（左のメニューが出る、いちばん狭い幅）
    await page.setViewportSize({ width: 1024, height: 768 });
    await shot(page, "narrow-analytics");
    await noOverflow(page, "narrow analytics");
    for (const s of ["dashboard", "inquiries", "calendar", "students"]) {
      await page.goto(`${base}/admin/${s}/`, { waitUntil: "networkidle" });
      await noOverflow(page, `narrow ${s}`);
      await shot(page, `narrow-${s}`, false);
    }
    await page.setViewportSize(viewport);
    await page.goto(`${base}/admin/analytics/?demo_ga=new`, { waitUntil: "networkidle" });
    await page.locator("#an-sales").waitFor();
  }
  await shot(page, `${vp}-analytics-new-top`, false);
  await shot(page, `${vp}-analytics-new`);

  // 顧問・広告枠（docs/payments/ADVISORY_DESIGN.md）: 契約の詳細と、料金と受付・広告枠の数字のタブ
  await page.goto(`${base}/admin/advisory/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "詳細" }).first().click();
  await page.locator("dialog[open]").waitFor();
  await page.waitForTimeout(300);
  check(`${vp}: advisory detail shows the ad editor`, (await page.locator("dialog[open]").innerText()).includes("広告の中身"));
  await page.locator("dialog[open]").screenshot({ path: `${outDir}/admin-${vp}-advisory-detail.png` });
  await page.keyboard.press("Escape");
  // 広告枠だけの契約（決定 0019）: 確認待ちの印 → 詳細で下書き・合格・不合格（押す前の確認に返金の案内と支払いの情報）・月の終わりで止める
  check(`${vp}: advisory list shows the ad review badge`, (await page.getByText(/広告の確認待ち 1 件/).count()) >= 1);
  const adRow = page.locator("li", { hasText: "（デモ）架空の楽譜店" });
  await adRow.getByRole("button", { name: "詳細" }).click();
  await page.locator("dialog[open]").waitFor();
  await page.waitForTimeout(300);
  const adDialog = page.locator("dialog[open]");
  check(`${vp}: ad review shows the draft`, (await adDialog.innerText()).includes("（デモ）弦楽四重奏の楽譜をそろえています"));
  check(`${vp}: ad review has approve`, (await adDialog.getByRole("button", { name: "合格にして掲載を始める" }).count()) === 1);
  check(`${vp}: ad contract can stop at period end`, (await adDialog.getByRole("button", { name: "月の終わりで止める…" }).count()) === 1);
  await adDialog.locator("textarea").first().fill("（デモ）掲載の基準に合わないため");
  await adDialog.getByRole("button", { name: "不合格にする…" }).click();
  const adText = await adDialog.innerText();
  check(`${vp}: reject confirm explains the manual refund`, adText.includes("向山さんが Stripe の管理画面で") && adText.includes("SA-261214-C1D2") && adText.includes("請求書"));
  await adDialog.screenshot({ path: `${outDir}/admin-${vp}-advisory-ad-review.png` });
  await page.keyboard.press("Escape");
  // 顧問の詳細には「広告枠を作る」を出さない
  await page.locator("li", { hasText: "（デモ）架空の弦楽器工房" }).getByRole("button", { name: "詳細" }).click();
  await page.locator("dialog[open]").waitFor();
  await page.waitForTimeout(300);
  check(`${vp}: advisory detail has no ad creation`, (await page.locator("dialog[open]").getByRole("button", { name: "広告枠を作る" }).count()) === 0);
  await page.keyboard.press("Escape");
  for (const [tab, name] of [["料金と受付", "advisory-settings"], ["広告枠の数字", "advisory-ads"]]) {
    await page.getByRole("button", { name: tab }).click();
    await page.waitForTimeout(400);
    await noOverflow(page, `${vp} ${name}`);
    await shot(page, `${vp}-${name}`);
  }
  // 料金と受付の「楽譜ページの広告枠」のカード（受付・料金の追加・履歴）
  await page.getByRole("button", { name: "料金と受付" }).click();
  await page.waitForTimeout(300);
  const adCard = page.getByRole("heading", { name: "楽譜ページの広告枠" }).locator("xpath=ancestor::section[1]");
  check(`${vp}: settings has the ad slot card`, (await page.getByRole("heading", { name: "楽譜ページの広告枠" }).count()) === 1 && (await page.locator("#ad-price-cap").count()) === 1);
  check(`${vp}: settings has no legacy ad unit field`, (await page.locator("#adv-unit, #adv-cap").count()) === 0);
  await adCard.scrollIntoViewIfNeeded();
  await adCard.screenshot({ path: `${outDir}/admin-${vp}-advisory-settings-ad.png` });

  // お問い合わせ: 絞り込み（URL に残る）→ 詳細 → テンプレート → プレビュー → 送信（未接続）
  await page.goto(`${base}/admin/inquiries/`, { waitUntil: "networkidle" });
  await page.locator("#inq-q").waitFor();
  // スマホ: 氏名がカードの 1 行目（大きく）・「誰の番か」のバッジ
  if (vp === "mobile") {
    const firstCard = page.locator("ul.md\\:hidden li a").first();
    const nameSize = await firstCard.locator("p").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    check(`${vp}: case card shows the name first and large`, nameSize >= 17, String(nameSize));
    check(`${vp}: case card has a turn badge`, (await firstCard.locator("span", { hasText: /あなたの番|相手待ち|予定あり|完了|入金待ち|入金済み|対応中|納品・実施済み|見積もり提示済み|予約確定/ }).count()) > 0);
    // ロゴの下のタブ（2026-12-12 に画面の下から上へ移した）→ 「その他」で残りのメニュー
    check(`${vp}: top tabs visible in the header`, await page.locator('header nav[aria-label="メニュー"] a', { hasText: "カレンダー" }).isVisible());
    await page.locator("button", { hasText: "その他" }).click();
    check(`${vp}: more sheet lists the rest`, await page.locator('#admin-more a', { hasText: "料金" }).isVisible());
    await shot(page, `${vp}-more-sheet`, false);
    // バッジ: 未対応があるとき、下のタブ（案件）と「その他」の中（生徒）に件数が出る
    check(`${vp}: badge on the cases tab`, (await page.locator('nav[aria-label="メニュー"] a', { hasText: "案件" }).last().locator('[class*="bg-[#b42318]"]').count()) > 0);
    // 生徒は 2026-12-21 に上のタブへ移した
    check(`${vp}: badge on the students tab`, (await page.locator('header nav[aria-label="メニュー"] a', { hasText: "生徒" }).locator('[class*="bg-[#b42318]"]').count()) > 0);
    // つまみを下に引くと閉じる
    await page.waitForTimeout(300);
    const grip = await page.locator("#admin-more .admin-sheet-grip").boundingBox();
    await drag(page, { x: grip.x + grip.width / 2, y: grip.y + 10 }, { x: grip.x + grip.width / 2, y: grip.y + 210 });
    await page.waitForTimeout(300);
    check(`${vp}: pulling the sheet down closes it`, (await page.locator("#admin-more").count()) === 0);
    if (await page.locator("#admin-more").count()) await page.keyboard.press("Escape");
  }
  await page.locator("summary", { hasText: "条件を追加" }).click();
  await page.locator("label", { hasText: "未返信のみ" }).click();
  await page.waitForTimeout(200);
  check(`${vp}: inquiry filter kept in URL`, page.url().includes("unreplied=1"), page.url());
  // 受信箱: 予約申請も「案件」に並ぶ（種類のチップで絞り込める）
  await page.goto(`${base}/admin/inquiries/?kind=lesson_request`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  check(`${vp}: inbox lists booking requests`, (await page.locator("a", { hasText: "希望 3 日" }).count()) > 0);
  await shot(page, `${vp}-inbox-requests`);
  // まとめて整理: 「選択」→ 案件を 1 件選ぶ → 削除 →「本当に削除しますか？」（氏名つき）→ 削除する → 結果の表示 → 元に戻す
  await page.goto(`${base}/admin/inquiries/`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: /^選択$/ }).click();
  const formCard = page.locator("li button[aria-pressed]").filter({ hasNotText: /予約申請|生徒登録/ }).first();
  const formName = (await formCard.locator("span.block").first().innerText()).trim();
  await formCard.click();
  await page.locator("button", { hasText: /^削除$/ }).last().click();
  await page.locator("dialog[open]", { hasText: "本当に削除しますか？" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: delete asks once with the name`, (await page.locator("dialog[open]", { hasText: "本当に削除しますか？" }).count()) === 1 && (await page.locator("dialog[open] li", { hasText: formName }).count()) === 1 && (await page.locator("dialog[open] input").count()) === 0, formName);
  await shot(page, `${vp}-delete-confirm`, false);
  await page.locator("dialog[open] button", { hasText: "削除する" }).click();
  await page.locator('[role="status"]', { hasText: "件を削除しました" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: bulk delete shows the result with undo`, (await page.locator('[role="status"]', { hasText: "件を削除しました" }).count()) === 1 && (await page.locator('[role="status"] button', { hasText: "元に戻す" }).count()) === 1);
  await shot(page, `${vp}-bulk-trash`);
  await page.locator('[role="status"] button', { hasText: "元に戻す" }).click();
  await page.waitForTimeout(500);
  // 予約申請（LR-…）も選んで削除できる。これからの確定レッスンがあれば確認画面に出す
  await page.goto(`${base}/admin/inquiries/?kind=lesson_request`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: /^選択$/ }).click();
  const confirmedCard = page.locator("li button[aria-pressed]", { hasText: "確定" }).first();
  check(`${vp}: confirmed request shows the confirmed time, not wishes`, (await confirmedCard.count()) === 1 && !(await confirmedCard.innerText()).includes("希望"), await confirmedCard.innerText().catch(() => "none"));
  // 「確定 12/3(水) 15:00」の部分（削除後に一覧から消えたことの確認に使う）
  const confirmedText = ((await confirmedCard.innerText()).match(/確定 [^\n]+/) ?? [""])[0].trim();
  await confirmedCard.click();
  await page.locator("button", { hasText: /^削除$/ }).last().click();
  await page.locator("dialog[open]", { hasText: "次の確定レッスンも取り消されます" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: deleting a confirmed request warns about the upcoming lesson`, (await page.locator("dialog[open]", { hasText: "次の確定レッスンも取り消されます" }).count()) === 1);
  await shot(page, `${vp}-delete-request-confirm`, false);
  await page.locator("dialog[open] button", { hasText: "削除する" }).click();
  await page.locator('[role="status"]', { hasText: "件を削除しました" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: booking request can be deleted`, (await page.locator('[role="status"]', { hasText: "件を削除しました" }).count()) === 1 && !!confirmedText && (await page.getByText(confirmedText, { exact: false }).count()) === 0, confirmedText);
  if (vp === "mobile") {
    // カードを右へ払う → アーカイブ（元に戻せる）。払っただけでは詳細は開かない
    await page.goto(`${base}/admin/inquiries/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    // 払えるのはフォームの案件だけ（予約申請・生徒登録は払えない）。デモデータの並びは時刻で変わるので、払える最初のカードを選ぶ
    const card = page.locator("ul.md\\:hidden li a").filter({ hasNotText: /予約申請|生徒登録/ }).first();
    const name1 = await card.locator("p").first().innerText();
    // 画面下のタブに隠れないよう、カードを画面の中央へ
    await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const b = await card.boundingBox();
    await drag(page, { x: b.x + 40, y: b.y + b.height / 2 }, { x: b.x + 260, y: b.y + b.height / 2 + 4 });
    await page.locator('[role="status"]', { hasText: "件をアーカイブしました" }).waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vp}: swipe right archives with undo`, (await page.locator('[role="status"]', { hasText: "件をアーカイブしました" }).count()) === 1 && /\/admin\/inquiries\/$/.test(page.url()), page.url());
    await shot(page, `${vp}-swipe-archive`, false);
    await page.locator('[role="status"] button', { hasText: "元に戻す" }).click();
    await page.waitForTimeout(600);
    check(`${vp}: swipe archive undone`, (await page.locator("ul.md\\:hidden li a").filter({ hasNotText: /予約申請|生徒登録/ }).first().locator("p").first().innerText()) === name1);
    // 縦に動かしただけでは何も起きない
    const b2 = await card.boundingBox();
    await drag(page, { x: b2.x + 60, y: b2.y + 10 }, { x: b2.x + 80, y: b2.y + 200 });
    await page.waitForTimeout(400);
    check(`${vp}: vertical drag does not swipe`, (await page.locator('[role="status"]', { hasText: "アーカイブしました" }).count()) === 0);
    // 左へ払う途中の見た目（ゴミ箱の色が出る）
    const b3 = await card.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b3.x + 300, y: b3.y + 20 }] });
    // 実行される距離（96px）より手前で止める
    for (let i = 1; i <= 5; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: b3.x + 300 - i * 16, y: b3.y + 20 }] });
    await page.waitForTimeout(100);
    check(`${vp}: swipe left reveals trash`, (await page.locator("ul.md\\:hidden li div.bg-\\[\\#b42318\\]", { hasText: "ゴミ箱へ" }).count()) === 1);
    await shot(page, `${vp}-swipe-trash-reveal`, false);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await page.waitForTimeout(300);
    check(`${vp}: short swipe snaps back`, (await page.locator('[role="status"]', { hasText: "ゴミ箱に移しました" }).count()) === 0);

    // 下にスクロールすると上のバーが隠れ、上に戻すと出る
    const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    await page.mouse.move(195, 600);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(400);
    const hidden = await page.locator("header[data-admin-header]").getAttribute("data-hidden");
    const y1 = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, -60);
    await page.waitForTimeout(400);
    const shown = (await page.locator("header[data-admin-header]").getAttribute("data-hidden")) === null;
    check(`${vp}: header hides on scroll down and returns on scroll up`, hidden === "true" && shown, `hidden=${hidden} shown=${shown} y=${y1} room=${room}`);
  }
  // 返信文の組み立て（送信時の原文がある案件 = demo-inq-1）
  await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-1`, { waitUntil: "networkidle" });
  await page.locator("#r-body").waitFor();
  // 下に固定の操作バー: 「返信を書く」で返信欄へ
  check(`${vp}: detail shows the summary first`, (await page.locator('section[aria-labelledby="d-summary"]').count()) === 1);
  // 要点カードの最上段に「次にやること」（下の操作バーと同じ判定）
  check(`${vp}: summary shows the next step`, (await page.locator('section[aria-labelledby="d-summary"] button', { hasText: "返信を書く" }).count()) === 1 && (await page.locator('section[aria-labelledby="d-summary"]', { hasText: "次にやること" }).count()) === 1);
  const writeBtn = page.locator('[role="region"][aria-label="この案件の操作"] button', { hasText: "返信を書く" });
  if (await writeBtn.count()) {
    await writeBtn.click();
    await page.waitForTimeout(600);
    check(`${vp}: action bar jumps to the reply`, await page.evaluate(() => document.activeElement?.id === "r-body"));
  } else check(`${vp}: action bar has "write a reply"`, false);
  await page.waitForTimeout(300);
  const replyBody = await page.inputValue("#r-body");
  check(`${vp}: reply is built from the submission`, replyBody.includes("佐藤 花子（デモ） 様") && replyBody.includes("弦楽四重奏") && replyBody.includes("STRAURA"), replyBody.slice(0, 80));
  check(`${vp}: reply does not ask about venue or duration`, !/会場|演奏時間/.test(replyBody));
  // スマホでは申込の内容は最初は要点だけ（縦に長くしない）。「すべて見る」で開く
  const showAll = page.locator('section[aria-labelledby="d-request"] button', { hasText: "申込の内容をすべて見る" });
  if (vp === "mobile") check(`${vp}: request content starts collapsed`, (await showAll.count()) === 1);
  if (await showAll.count()) await showAll.click();
  check(`${vp}: tidy view shows labelled answers`, await page.locator('section[aria-labelledby="d-request"] dt', { hasText: "予算範囲" }).first().isVisible());
  await page.locator('section[aria-labelledby="d-request"] button', { hasText: "送信時の原文" }).click();
  check(`${vp}: raw view shows submitted JSON`, (await page.locator('section[aria-labelledby="d-request"] pre').innerText()).includes('"budget": "100to200k"'));
  await page.locator('section[aria-labelledby="d-request"] button', { hasText: "整理して表示" }).click();
  // 見積: 金額は入力するまで【要入力】
  await page.selectOption("#r-purpose", "quote");
  await page.waitForTimeout(200);
  check(`${vp}: quote asks for amount until entered`, (await page.inputValue("#r-body")).includes("【要入力: quote_amount】"));
  await page.fill("#r-in-quote_amount", "135000");
  await page.waitForTimeout(200);
  check(`${vp}: quote amount is inserted`, (await page.inputValue("#r-body")).includes("￥135,000") || (await page.inputValue("#r-body")).includes("¥135,000"));
  const mailHref = await page.getAttribute("#r-open-mail", "href");
  check(`${vp}: open-in-mail link is mailto with encoded body`, (mailHref ?? "").startsWith("mailto:demo-1@example.com?subject=") && !(mailHref ?? "").includes("\n"));
  await shot(page, `${vp}-reply-composer`);
  // 送った確認 → 「送った」で対応記録に残る（コピーやリンクだけでは記録しない）
  await page.locator("button", { hasText: "送ったので記録する" }).click();
  await page.locator('[role="alertdialog"]').waitFor();
  await shot(page, `${vp}-reply-ask-sent`, false);
  await page.locator('[role="alertdialog"] button', { hasText: "送った" }).first().click();
  await page.waitForTimeout(500);
  check(`${vp}: sent reply is saved to the timeline`, await page.locator('section[aria-labelledby="d-timeline"]', { hasText: "返信を送った（見積を送る）" }).isVisible());
  // 見積を送ったら案件は「見積もり提示済み」へ進む（2026-12-21）
  check(`${vp}: quote reply moves the case to quoted`, (await page.locator("span", { hasText: "見積もり提示済み" }).count()) > 0);
  // 管理画面から直接送る（デモは送ったことにするだけ）。宛先を確かめてから送り、対応記録に残る（2026-12-21）
  await page.selectOption("#r-purpose", "follow_up");
  await page.waitForTimeout(300);
  const sendBtn = page.locator("#r-send");
  check(`${vp}: send-now button is shown when the sender is set`, (await sendBtn.count()) === 1);
  if ((await sendBtn.count()) === 1 && (await sendBtn.isEnabled())) {
    page.once("dialog", (d) => void d.accept());
    await sendBtn.click();
    await page.waitForTimeout(800);
    check(`${vp}: send-now records the reply`, (await page.locator('section[aria-labelledby="d-timeline"] li', { hasText: "返信を送った" }).count()) >= 2);
    await shot(page, `${vp}-reply-sent-direct`, false);
  }

  // 銀行振込の返信: 振込先（登録済み）・納期の条件・支払い期限（2 日後 18:00）が自動で入る（demo-inq-8 = 録音・銀行振込・円）
  await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-8`, { waitUntil: "networkidle" });
  await page.locator("#r-purpose").waitFor();
  await page.selectOption("#r-purpose", "payment_bank");
  await page.waitForTimeout(500);
  const bankBody = await page.inputValue("#r-body");
  check(`${vp}: bank reply includes the registered account`, bankBody.includes("【お振込先】") && bankBody.includes("デモ銀行") && bankBody.includes("振込手数料"), bankBody.slice(0, 120));
  check(`${vp}: bank reply states delivery terms before payment`, bankBody.includes("ご入金の確認後 1 週間以内"));
  check(`${vp}: pay-by defaults to 18:00`, /T18:00$/.test(await page.inputValue("#r-in-pay_by")));
  check(`${vp}: bank reply can be opened in mail`, (await page.locator("a#r-open-mail").count()) === 1);
  await shot(page, `${vp}-reply-bank`);
  // 手で直して金額を消すと送れない（手直しで点検を弱めない）。記録のボタンも押せない
  await page.fill("#r-body", bankBody.replace(/[￥¥][\d,]+/g, ""));
  await page.waitForTimeout(200);
  check(`${vp}: edited bank reply without amount is blocked`, (await page.locator("a#r-open-mail").count()) === 0 && (await page.locator("#r-issues", { hasText: "確定金額" }).count()) === 1 && (await page.locator("button", { hasText: "送ったので記録する" }).isDisabled()));
  await shot(page, `${vp}-reply-bank-blocked`, false);
  // 本文を戻してから期限だけ変える → 本文の期限が古いので送れない
  await page.fill("#r-body", bankBody);
  await page.fill("#r-in-pay_by", "2030-01-10T12:00");
  await page.waitForTimeout(200);
  check(`${vp}: changed deadline with stale body is blocked`, (await page.locator("a#r-open-mail").count()) === 0 && (await page.locator("#r-issues", { hasText: "入力欄と違います" }).count()) === 1);

  // 原文がない案件では、従来の返信欄（テンプレート）を使う
  await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-2`, { waitUntil: "networkidle" });
  await page.locator("#d-template").waitFor();
  await page.selectOption("#d-template", "thanks");
  check(`${vp}: template fills reply`, (await page.inputValue("#d-body")).length > 0);
  await page.locator("button", { hasText: "プレビュー" }).click();
  await page.locator("dialog[open]").waitFor();
  await shot(page, `${vp}-inquiry-preview`, false);
  await page.locator("dialog[open] button", { hasText: "送信" }).click();
  await page.locator("text=送信していません").first().waitFor();
  const historyEntry = await page.locator("text=未接続（未送信）").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
  check(`${vp}: reply is not sent (not connected)`, historyEntry);
  await shot(page, `${vp}-inquiry-detail`);

  // ホームページ制作の事前の質問フォームの欄（デモの申込 demo-inq-web。回答は架空）
  await section(`${vp} web-questions`, async () => {
    await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-web`, { waitUntil: "networkidle" });
    const panel = page.locator('section[aria-labelledby="d-web-questions"]');
    await panel.waitFor({ timeout: 5000 });
    await panel.locator("dt", { hasText: "いちばん押してほしいボタン" }).first().waitFor({ timeout: 5000 });
    check(`${vp}: questionnaire panel shows answers with labels`, (await panel.getByText("回答済み").count()) >= 1);
    page.once("dialog", (d) => d.accept());
    await panel.locator("button", { hasText: "新しいリンクを作る" }).click();
    await panel.locator("#d-web-questions-link").waitFor({ timeout: 5000 });
    const link = await panel.locator("#d-web-questions-link").inputValue();
    check(`${vp}: new questionnaire link is shown once`, /\/ja\/business\/web\/apply\/questions\/#t=[A-Za-z0-9_-]{43}$/.test(link), link.replace(/#t=.*/, "#t=…"));
    check(`${vp}: questionnaire panel explains the previous link`, (await panel.getByText("直前のリンクは使えます").count()) === 1);
    await panel.scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-questions`);
    await noOverflow(page, `${vp} inquiry web questions`);
    // 未回答の申込で日程にあたる状態を選ぶと、すぐそばに警告が出る（止めない。決定 0018 #3）
    await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-web2`, { waitUntil: "networkidle" });
    await page.locator("#d-status").waitFor({ timeout: 5000 });
    await page.locator('section[aria-labelledby="d-web-questions"]').getByText("未回答").first().waitFor({ timeout: 5000 });
    await page.selectOption("#d-status", "booked");
    const warn = page.locator("#d-status-wq");
    await warn.waitFor({ timeout: 5000 });
    check(`${vp}: unanswered questionnaire warns next to the status`, (await warn.innerText()).includes("未回答"));
    check(`${vp}: the warning does not block saving`, !(await page.locator('section[aria-labelledby="d-case"] button', { hasText: "保存" }).first().isDisabled().catch(() => true)));
    await warn.scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-questions-warning`, false);
  });

  // ホームページ制作の銀行振込（後払い。0036）: 範囲の確認 → 振込で受け付ける → 制作開始 → 納品 → 振込先の案内 → 着金（デモの架空の口座）
  const backTo = page.url();
  await section(`${vp} web-bank`, async () => {
    await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-web`, { waitUntil: "networkidle" });
    const slot = page.locator('section[aria-labelledby="d-web-slot"]');
    await slot.locator("button", { hasText: "範囲の確認済みにする" }).waitFor({ timeout: 5000 });
    const purposes = async () => (await page.locator("#r-purpose option").allInnerTexts()).join("・");
    const before = await purposes();
    check(`${vp}: web bank notice is not offered before acceptance`, !before.includes("銀行振込の案内"), before);
    check(`${vp}: web bank accept is hidden before the scope is confirmed`, (await slot.locator("button", { hasText: "銀行振込（後払い）で受け付ける" }).count()) === 0);
    await slot.locator("button", { hasText: "範囲の確認済みにする" }).click();
    const accept = slot.locator("button", { hasText: "銀行振込（後払い）で受け付ける" });
    await accept.waitFor({ timeout: 5000 });
    await slot.scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-bank-accept`, false);
    page.once("dialog", (d) => d.accept());
    await accept.click();
    await slot.getByText("入金の前に制作を始められます").first().waitFor({ timeout: 5000 });
    const next = (label) => page.locator('section[aria-labelledby="d-summary"] button', { hasText: label });
    await next("作業開始を連絡する").waitFor({ timeout: 5000 });
    await next("作業開始を連絡する").click();
    await page.waitForTimeout(400);
    await page.fill("#r-in-deadline", "2027-01-20T18:00");
    await page.waitForTimeout(300);
    const started = await page.locator("#r-body").inputValue();
    check(`${vp}: web start mail says pay later without bank details`, started.includes("後払い") && !started.includes("0000000"), started.slice(0, 80));
    await page.locator("#r-body").scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-bank-start`, false);
    await page.selectOption("#d-status", "in_progress");
    await page.locator('section[aria-labelledby="d-case"] button', { hasText: "保存" }).first().click();
    await next("納品済みにする").waitFor({ timeout: 5000 });
    check(`${vp}: web pay-later case can start before payment`, true);
    await next("納品済みにする").click();
    await next("振込先を案内する").waitFor({ timeout: 5000 });
    await next("振込先を案内する").click();
    await page.waitForTimeout(600);
    const mail = await page.locator("#r-body").inputValue();
    check(`${vp}: web bank mail has the amount, due date and account`, /6,000/.test(mail) && mail.includes("【お支払い期限】") && mail.includes("0000000") && !mail.includes("【要入力"), mail.slice(0, 120));
    await page.locator("#r-body").scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-bank-mail`, false);
    const pay = page.locator('section[aria-labelledby="d-payment"]');
    await pay.locator("summary", { hasText: "振込" }).first().click();
    await pay.locator('input[type="checkbox"]').first().check();
    await pay.locator("details[open] button").first().click();
    await next("着金を記録する").waitFor({ timeout: 5000 });
    await next("着金を記録する").click();
    // 記録した直後の読み直しと重なっても、開いたままになる
    await page.waitForTimeout(1200);
    await pay.locator('details[id^="bank-receipt-"][open]').waitFor({ timeout: 5000 });
    await shot(page, `${vp}-inquiry-web-bank-receipt`, false);
    await pay.locator('details[id^="bank-receipt-"] button').first().click();
    // メールを送らずに進めたので、次にやることは「返信を書く」に戻る。ここでは請求が入金済みになったかを見る
    await pay.getByText("入金済み").first().waitFor({ timeout: 5000 });
    check(`${vp}: web bank receipt settles the case`, (await next("着金を記録する").count()) === 0);
    await noOverflow(page, `${vp} inquiry web bank`);
  });

  // カードで申し込んだ人が、あとから銀行振込に変える道（0036）: 決済リンク → 無効にする → 振込で受け付ける → 作業開始を送る → 納品 → 振込の案内
  await section(`${vp} web-card-to-bank`, async () => {
    await page.goto(`${base}/admin/inquiries/detail/?id=demo-inq-web`, { waitUntil: "networkidle" });
    const slot = page.locator('section[aria-labelledby="d-web-slot"]');
    const pay = page.locator('section[aria-labelledby="d-payment"]');
    const next = (label) => page.locator('section[aria-labelledby="d-summary"] button', { hasText: label });
    const sent = async () => {
      await page.locator("button", { hasText: "送ったので記録する" }).click();
      await page.locator('[role="alertdialog"] button', { hasText: /^送った$/ }).click();
      await page.waitForTimeout(600);
    };
    const payBy = async () => Math.round((new Date(`${(await page.inputValue("#r-in-pay_by")).slice(0, 10)}T00:00:00+09:00`) - Date.now()) / 86400e3);
    await slot.locator("button", { hasText: "範囲の確認済みにする" }).click();
    await slot.locator("button", { hasText: "銀行振込（後払い）で受け付ける" }).waitFor({ timeout: 5000 });
    // カードの案内を送った姿にする
    await pay.locator("button", { hasText: "カード決済のリンクを作成" }).click();
    await pay.locator("button", { hasText: "リンクを無効にする" }).waitFor({ timeout: 5000 });
    await page.selectOption("#r-purpose", "payment_card");
    await page.waitForTimeout(500);
    check(`${vp}: web card notice is due within days`, (await payBy()) <= 3, String(await payBy()));
    await sent();
    check(`${vp}: web card notice waits for payment`, (await page.inputValue("#d-status")) === "awaiting_payment", await page.inputValue("#d-status"));
    // 決済リンクが残っている間は、振込で受け付けられない
    page.once("dialog", (d) => d.accept());
    await slot.locator("button", { hasText: "銀行振込（後払い）で受け付ける" }).click();
    await slot.locator('[role="alert"]').waitFor({ timeout: 5000 });
    page.once("dialog", (d) => d.accept());
    await pay.locator("button", { hasText: "リンクを無効にする" }).click();
    await page.waitForTimeout(500);
    page.once("dialog", (d) => d.accept());
    await slot.locator("button", { hasText: "銀行振込（後払い）で受け付ける" }).click();
    await next("作業開始を連絡する").waitFor({ timeout: 5000 });
    check(`${vp}: web card-to-bank asks to start the work`, (await page.inputValue("#d-status")) === "quoted", await page.inputValue("#d-status"));
    await next("作業開始を連絡する").click();
    await page.waitForTimeout(400);
    await page.fill("#r-in-deadline", "2027-01-20T18:00");
    await page.waitForTimeout(300);
    await sent();
    await next("納品済みにする").waitFor({ timeout: 5000 });
    check(`${vp}: web card-to-bank start mail moves the case on`, (await page.inputValue("#d-status")) === "in_progress", await page.inputValue("#d-status"));
    await next("納品済みにする").click();
    await next("振込先を案内する").click();
    await page.waitForTimeout(600);
    const days = await payBy();
    check(`${vp}: web card-to-bank notice does not reuse the card due date`, days >= 13 && days <= 14, String(days));
    await sent();
    await next("着金を記録する").waitFor({ timeout: 5000 });
    await pay.getByText("銀行振込の案内が残っています").waitFor({ timeout: 5000 });
    check(`${vp}: web card link is not offered while the bank notice is open`, (await pay.locator("button", { hasText: "カード決済のリンクを作成" }).count()) === 0 && (await pay.getByText("銀行振込の案内が残っています").count()) === 1);
    await pay.scrollIntoViewIfNeeded();
    await shot(page, `${vp}-inquiry-web-card-to-bank`, false);
    await noOverflow(page, `${vp} inquiry web card to bank`);
  });
  await page.goto(backTo, { waitUntil: "networkidle" });

  // 整理: アーカイブ → 元に戻す（1 タップ）。ゴミ箱へ → 完全に削除（受付番号の入力が要る）→ ゴミ箱の一覧へ
  await page.locator("section[aria-labelledby=\"d-remove\"] button", { hasText: "アーカイブ" }).click();
  await page.locator('[role="status"]', { hasText: "アーカイブ済み" }).waitFor();
  await page.locator('[role="status"] button', { hasText: "元に戻す" }).click();
  await page.waitForTimeout(400);
  check(`${vp}: archive can be undone`, (await page.locator('[role="status"]', { hasText: "アーカイブ済み" }).count()) === 0);
  // 削除 →「本当に削除しますか？」→ 削除する → 一覧へ（ゴミ箱に入る）
  const detailUrl = page.url();
  await page.locator("section[aria-labelledby=\"d-remove\"] button", { hasText: /^削除$/ }).click();
  await page.locator("dialog[open] button", { hasText: "削除する" }).click();
  await page.waitForURL(/\/admin\/inquiries\/$/, { timeout: 5000 }).catch(() => {});
  check(`${vp}: detail delete returns to the list`, /\/admin\/inquiries\/$/.test(page.url()), page.url());
  // デモのデータは再読み込みで戻るので、画面の中で移る: ゴミ箱 → その案件を開く
  await page.locator('[role="group"] button', { hasText: /^ゴミ箱$/ }).click();
  await page.locator(`a[href="${new URL(detailUrl).pathname}${new URL(detailUrl).search}"]:visible`).first().click();
  await page.locator('[role="status"]', { hasText: "ゴミ箱に入っています" }).waitFor();
  await page.locator("section[aria-labelledby=\"d-remove\"] button", { hasText: "完全に削除する" }).click();
  await page.locator("dialog[open]", { hasText: "本当に削除しますか？" }).waitFor();
  if (vp === "mobile") {
    // スマホでは下から出るシート（画面の下端に付く・全幅）
    await page.waitForTimeout(400);
    const r = await page.locator("dialog[open]").evaluate((el) => { const b = el.getBoundingClientRect(); return { bottom: Math.round(b.bottom), width: Math.round(b.width) }; });
    check(`${vp}: modal is a bottom sheet`, r.bottom === 844 && r.width === 390, JSON.stringify(r));
  }
  const delBtn = page.locator("dialog[open] button", { hasText: "削除する" }).first();
  // 管理番号の手入力は求めない（2026-12-01）
  check(`${vp}: permanent delete needs no typing`, !(await delBtn.isDisabled()) && (await page.locator("dialog[open] input").count()) === 0);
  await shot(page, `${vp}-inquiry-delete-confirm`, false);
  await delBtn.click();
  await page.waitForURL(/\/admin\/inquiries\/\?box=trash$/, { timeout: 5000 }).catch(() => {});
  check(`${vp}: delete returns to the trash list`, /\/admin\/inquiries\/\?box=trash$/.test(page.url()), page.url());

  });
  // 生徒登録と一緒に届いた希望日（承認待ちの生徒 st-b の申請 lr-5）: 同じ画面で承認してから確定する（2026-12-19）
  await section("register-and-book", async () => {
  await page.goto(`${base}/admin/lessons/detail/?id=lr-5`, { waitUntil: "networkidle" });
  await page.locator("h2", { hasText: "まず承認" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: request from a pending student shows approval on the same page`, (await page.locator("h2", { hasText: "まず承認" }).count()) === 1);
  await shot(page, `${vp}-request-approve-and-book`);
  });
  // 生徒が確定メールのリンクから出した日程の変更の依頼（デモの lr-8。元の予約は lr-3 の bk-3。2026-12-21）
  await section("change-request", async () => {
  await page.goto(`${base}/admin/inquiries/`, { waitUntil: "networkidle" });
  await page.locator('a[href*="/admin/lessons/detail/?id=lr-8"]').first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: inbox marks the change request`, (await page.locator('a[href*="/admin/lessons/detail/?id=lr-8"]', { hasText: "変更の依頼" }).count()) >= 1);
  await page.goto(`${base}/admin/lessons/detail/?id=lr-8`, { waitUntil: "networkidle" });
  await page.locator("h2", { hasText: "日程の変更の依頼" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: change request shows the original booking`, (await page.locator("p", { hasText: /^変更の依頼：元の予約 .+ 15:00$/ }).count()) === 1 && (await page.locator('a[href*="/admin/lessons/detail/?id=lr-3"]', { hasText: "元の予約を開く" }).count()) === 1);
  await noOverflow(page, `${vp} change request`);
  await shot(page, `${vp}-lesson-change-request`);
  // 確定の前の確認は「日時の変更のお知らせ」。変更・キャンセルのリンクは確定のときに入る（仮の文）
  await page.locator("ul.tabular-nums button").first().click();
  await page.locator("#start-time").waitFor({ timeout: 5000 }).catch(() => {});
  await page.locator("button", { hasText: "確定する（メールを確認）" }).click();
  await page.locator("#mail-body").waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: change request confirm sends the change notice with the link placeholder`, (await page.locator("#mail-subject").inputValue().catch(() => "")) === "【STRAURA】レッスン日時変更のお知らせ" && ((await page.locator("#mail-body").inputValue().catch(() => "")) ?? "").includes("ここに変更・キャンセルのリンクが入ります"));
  await shot(page, `${vp}-lesson-change-request-mail`, false);
  await page.locator("button", { hasText: "送信して実行" }).click();
  await page.locator('[role="status"]', { hasText: "日時を変更しました" }).first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: confirming a change request cancels the original booking`, (await page.locator('[role="status"]', { hasText: "元の予約は取り消しました" }).count()) === 1 && (await page.locator("p", { hasText: "元の予約は、すでに取り消されているか実施済みです。" }).count()) === 1);
  // メールアプリで送る文面には、仮の文ではなく本物のリンク
  check(`${vp}: manual mail has the real manage link`, (await page.locator('a[href^="mailto:"][href*="lessons%2Fmanage"]').count()) >= 1 && (await page.locator('a[href^="mailto:"][href*="%E3%81%93%E3%81%93%E3%81%AB%E5%A4%89%E6%9B%B4"]').count()) === 0);
  });
  await section("teachers-students", async () => {
  // 講師: 審査を始める → 状態が変わる
  await page.goto(`${base}/admin/teachers/`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: "審査を始める" }).first().click();
  await page.waitForTimeout(400);
  check(`${vp}: teacher status changes`, (await page.locator("text=審査中").count()) > 0);
  // 講師の絞り込みは 5 つ（すべて・申請中・公開中・非公開・却下）
  const tFilters = await page.locator('[role="group"][aria-label="対応状況"] button').allInnerTexts();
  check(`${vp}: teacher filters are the five`, ["すべて", "申請中", "公開中", "非公開", "却下"].every((x) => tFilters.some((f) => f.startsWith(x))) && tFilters.length === 5, tFilters.join("/"));
  // 講師の削除（確認 1 回）
  const tCount = await page.locator("ul.content-start li").count();
  await page.locator("button", { hasText: "この講師を削除" }).click();
  await page.locator("dialog[open] button", { hasText: "削除する" }).click();
  await page.waitForTimeout(400);
  check(`${vp}: teacher can be deleted`, (await page.locator("ul.content-start li").count()) === tCount - 1, `${tCount} → ${await page.locator("ul.content-start li").count()}`);

  // 予約申請の詳細: 確定後は確定の内容だけ（希望日のカレンダーは出さない）。見出しは生徒名
  await page.goto(`${base}/admin/lessons/detail/?id=lr-3`, { waitUntil: "networkidle" });
  await page.locator("h2", { hasText: "確定したレッスン" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: confirmed request shows only the confirmed lesson`, (await page.locator("h2", { hasText: "確定したレッスン" }).count()) === 1 && (await page.locator("text=希望日（青）").count()) === 0 && (await page.locator("h1", { hasText: "デモ 花子" }).count()) === 1);
  check(`${vp}: confirmed lesson has change and cancel`, (await page.locator("button", { hasText: "日時を変更" }).count()) === 1 && (await page.locator("button", { hasText: /^キャンセル$/ }).count()) >= 1);
  await shot(page, `${vp}-request-confirmed`);
  // 生徒の削除（確認 1 回）→ 生徒の一覧へ
  await page.goto(`${base}/admin/students/detail/?id=st-b`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: "この生徒を削除" }).click();
  await page.locator("dialog[open]", { hasText: "デモ 太郎" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: student delete dialog names the student`, (await page.locator("dialog[open]", { hasText: "デモ 太郎" }).count()) === 1);
  await page.locator("dialog[open] button", { hasText: "削除する" }).click();
  await page.waitForURL(/\/admin\/students\/$/, { timeout: 5000 }).catch(() => {});
  check(`${vp}: student delete returns to the list`, /\/admin\/students\/$/.test(page.url()) && (await page.locator("text=デモ 太郎").count()) === 0, page.url());

  });
  // 生徒登録への返事の文例「登録のお礼」（2026-12-19。2026-12-20 運営者が採用した文を標準にした）。デモの状態は再読み込みで消えるので、画面の中のリンクで移る
  await section("welcome", async () => {
  // 既存の生徒（デモの花子）には「初回1,000円」の文が入る登録のお礼を出さない
  await page.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  await page.locator("h1").first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: welcome is not offered to an existing student`, (await page.locator("a", { hasText: "登録のお礼を送る" }).count()) === 0);
  // 新規の生徒（デモの太郎）: 文例を保存していなくても、標準の文面で送れる（自宅の場所と署名を差し込む）
  await page.goto(`${base}/admin/students/detail/?id=st-b`, { waitUntil: "networkidle" });
  const send = page.locator("a", { hasText: "登録のお礼を送る" });
  await send.first().waitFor({ timeout: 5000 }).catch(() => {});
  const href = (await send.first().getAttribute("href")) ?? "";
  const subject = decodeURIComponent((href.split("subject=")[1] ?? "").split("&")[0]);
  const body = decodeURIComponent(href.split("&body=")[1] ?? "");
  check(
    `${vp}: welcome opens mail with the standard text, name, home place and signature`,
    href.startsWith("mailto:demo-taro@example.com?subject=") && subject === "【STRAURA】生徒登録ありがとうございます" && body.startsWith("デモ 太郎さま\r\n\r\nこの度は") && body.includes("レッスンは、デモ教室にて行います。") && body.includes("初回のレッスンは1,000円です。") && body.trimEnd().endsWith("STRAURA") && !body.includes("lessons/book"),
    `${subject} / ${body.slice(0, 20)}`,
  );
  await shot(page, `${vp}-welcome-student`, false);
  // 署名・自宅の場所・文例は生徒の一覧には出さず、「メールの設定」に置く（2026-12-21）
  await page.goto(`${base}/admin/students/`, { waitUntil: "networkidle" });
  await page.locator("h1").first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: students list has no settings cards`, (await page.locator("#lesson-home-text, #welcome-body, #mail-signature").count()) === 0);
  // 「メールの設定」はメニューから開く（生徒管理にはその生徒の情報だけ。2026-12-21）
  if (vp === "desktop") check(`${vp}: menu has email settings`, (await page.locator('a[href$="/admin/mail/"]').count()) >= 1);
  await page.goto(`${base}/admin/mail/`, { waitUntil: "networkidle" });
  await page.locator("#welcome-body").waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: email settings has the home lesson place and signature`, (await page.locator("#lesson-home-text").count()) === 1 && (await page.locator("#mail-signature").count()) === 1);
  // 生徒へのメールの文例（確定・変更・取り消し・再調整）も直せる。標準の確定の文例が入っている
  await page.locator("summary", { hasText: "レッスン日時確定のお知らせ" }).click().catch(() => {});
  check(`${vp}: email settings has lesson mail templates`, ((await page.locator("#tpl-confirm-body").inputValue().catch(() => "")) ?? "").includes("ご希望の日程から、レッスンの日時が決まりましたのでお知らせします。") && (await page.locator("summary").filter({ hasText: /お知らせ|お願い/ }).count()) === 5);
  // 確定の文例に、生徒が自分で変更・キャンセルするページのリンクの差し込み（2026-12-21）
  check(`${vp}: confirm template has the change/cancel link`, ((await page.locator("#tpl-confirm-body").inputValue().catch(() => "")) ?? "").includes("日程の変更・キャンセルはこちらから：\n{変更・キャンセル}"));
  await shot(page, `${vp}-mail-settings`);
  check(`${vp}: welcome card shows the standard text`, ((await page.locator("#welcome-body").inputValue().catch(() => "")) ?? "").includes("{レッスン場所の案内}"));
  // 保存した文例は「標準の文面に戻す」で戻せる
  await page.fill("#welcome-body", "（デモの古い文例）");
  // 「この文例を保存」（生徒へのメールの文例）と見分けるため、名前がぴったり同じボタンを押す
  await page.getByRole("button", { name: "文例を保存", exact: true }).click();
  await page.getByRole("button", { name: "標準の文面に戻す", exact: true }).click();
  await page.locator("text=標準の文面に戻して保存しました").first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: welcome card restores the standard text`, ((await page.locator("#welcome-body").inputValue().catch(() => "")) ?? "").includes("初回のレッスンは1,000円です。"));
  await page.locator("#welcome-body").scrollIntoViewIfNeeded().catch(() => {});
  await shot(page, `${vp}-welcome-settings`, false);
  // 次のレッスン日を押すと、その日のカレンダー（日の表示）へ（2026-12-21。URL は ?date=…&view=day にそろえた）
  await page.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  await page.locator('a[href*="/admin/calendar/?date="]').first().click();
  await page.waitForURL(/\/admin\/calendar\/\?date=/, { timeout: 5000 }).catch(() => {});
  await page.locator("main").first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: next lesson opens the calendar on that day`, /\/admin\/calendar\/\?date=\d{4}-\d{2}-\d{2}&view=day/.test(page.url()) && (await page.locator('[aria-pressed="true"]', { hasText: /^日$/ }).count()) >= 1, page.url());
  await shot(page, `${vp}-calendar-from-student`);
  // 承認待ちの生徒（デモの太郎）の予約申請は、案件の一覧から生徒のページへ飛ぶ（2026-12-21）
  await page.goto(`${base}/admin/inquiries/`, { waitUntil: "networkidle" });
  const taroReq = page.locator('a[href*="/admin/students/detail/?id=st-b"]', { hasText: "デモ 太郎" });
  await taroReq.first().waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: pending student's request opens the student page`, (await taroReq.count()) >= 1 && (await page.locator('a[href*="/admin/lessons/detail/?id=lr-5"]').count()) === 0);
  await page.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  // 新規／既存（2026-12-19）。デモの花子は既存の生徒
  check(`${vp}: student page shows new or current student`, (await page.locator('button[aria-pressed="true"]', { hasText: "既存の生徒" }).count()) === 1 && (await page.locator('button[aria-pressed="false"]', { hasText: "新規の生徒" }).count()) === 1);
  });
  // 「新規／既存」が未選択の生徒（2026-12-21）: 確定の前に知らせる。あとから新規にすると、まだ受けていない最初のレッスンが初回（1,000 円）になり、知らせが出る
  await section("type-unset", async () => {
  await page.goto(`${base}/admin/lessons/detail/?id=lr-6`, { waitUntil: "networkidle" });
  await page.locator("ul.tabular-nums button").first().click().catch(() => {});
  await page.locator("#start-time").waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: request warns when new or current is not chosen`, (await page.locator('[role="alert"]', { hasText: "「新規／既存」が未選択です" }).count()) === 1);
  await noOverflow(page, `${vp} request type unset`);
  await shot(page, `${vp}-lesson-request-type-unset`);
  await page.goto(`${base}/admin/students/detail/?id=st-c`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: "新規の生徒" }).first().click();
  const changedMsg = page.locator('[role="status"]', { hasText: "初回（¥1,000）にしました" });
  await changedMsg.waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: choosing new later makes the first lesson ¥1,000 and asks to tell the student`, (await changedMsg.count()) === 1 && (await changedMsg.locator("a", { hasText: "その予約を開く" }).count()) === 1);
  await noOverflow(page, `${vp} student type changed`);
  await shot(page, `${vp}-student-type-changed`);
  });
  await section("calendar-lessons", async () => {
  // カレンダー: 週・日に切り替え
  await page.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  // 凡例は 4 つのまとまり（レッスン・希望・依頼の予定・締切）
  check(`${vp}: calendar legend has 4 color groups`, (await page.locator('ul[aria-label="凡例"] li').count()) === 6, String(await page.locator('ul[aria-label="凡例"] li').count()));
  if (vp === "mobile") {
    // スマホでも月のマス目。日を押すとその日の予定が下に出る
    const cellsN = await page.locator('[data-swipe="calendar"] button[aria-pressed][aria-label*="予定"]').count();
    const withEvent = page.locator('[data-swipe="calendar"] button[aria-pressed][aria-label*="予定 "]').first();
    const hasEvent = (await withEvent.count()) > 0;
    if (hasEvent) await withEvent.click();
    await page.waitForTimeout(200);
    check(`${vp}: month grid shows on mobile and a day lists its events`, cellsN >= 35 && (!hasEvent || (await page.locator('[data-swipe="calendar"] button[aria-pressed="true"]').count()) === 1), `cells=${cellsN}`);
    await shot(page, `${vp}-calendar-month`, false);
    // 前の月の日を押すと月が移るので、今日に戻してから週の表示へ
    await page.locator("button", { hasText: /^今日$/ }).click();
  }
  await page.locator('button[aria-pressed]', { hasText: "週" }).click();
  await shot(page, `${vp}-calendar-week`);
  if (vp === "mobile") {
    // 左へ払うと次の週、右へ払うと戻る
    const title0 = await page.locator("main h2[aria-live]").innerText();
    const area = await page.locator('[data-swipe="calendar"]').boundingBox();
    const y = area.y + Math.min(area.height / 2, 120);
    await drag(page, { x: area.x + area.width - 30, y }, { x: area.x + 30, y });
    await page.waitForTimeout(400);
    const title1 = await page.locator("main h2[aria-live]").innerText();
    await drag(page, { x: area.x + 30, y }, { x: area.x + area.width - 30, y });
    await page.waitForTimeout(400);
    const title2 = await page.locator("main h2[aria-live]").innerText();
    check(`${vp}: calendar swipes to next and back`, title1 !== title0 && title2 === title0, `${title0} → ${title1} → ${title2}`);
  }
  await page.locator('button[aria-pressed]', { hasText: "日" }).click();
  check(`${vp}: calendar day view`, (await page.locator('button[aria-pressed="true"]', { hasText: "日" }).count()) === 1);
  // 【希望】の予定を押すと、その場で確定するシート: 日が選ばれている → ホイール → 内容を確認 → 確定 → メールアプリで送る
  await page.locator('button[aria-pressed]', { hasText: "週" }).click();
  await page.locator("button", { hasText: "【希望】デモ 花子" }).first().click();
  await page.locator("dialog[open] #sheet-start").waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: calendar wish opens the confirm sheet with the day selected`, (await page.locator('dialog[open] button[aria-pressed="true"]').count()) === 1 && (await page.locator("dialog[open] #sheet-start").count()) === 1);
  await page.locator("dialog[open] button", { hasText: "確定の内容を確認" }).click();
  await page.locator("dialog[open] textarea").waitFor({ timeout: 5000 }).catch(() => {});
  await page.locator("dialog[open] button", { hasText: /^確定する$/ }).click();
  await page.locator("dialog[open] a", { hasText: "メールアプリで送る" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: sheet confirms and offers the mail app`, (await page.locator('dialog[open] [role="status"]', { hasText: "予約を確定しました" }).count()) === 1 && (await page.locator("dialog[open] a", { hasText: "メールアプリで送る" }).count()) === 1);
  await shot(page, `${vp}-calendar-sheet-done`, false);
  await page.locator("dialog[open] button", { hasText: "送ったので記録する" }).click();
  await page.waitForTimeout(400);
  check(`${vp}: sheet marks the mail as sent`, (await page.locator('dialog[open] [role="status"]', { hasText: "送ったと記録しました" }).count()) === 1);
  await page.locator("dialog[open] button", { hasText: "閉じる" }).last().click();

  // 確定したレッスンを押す → 候補を出して日程変更を提案（2026-12-24）: 日を順に押す → 順番を入れ替える → 同じ日の別の時間 → お知らせを確認 → 提案
  await page.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await page.locator('button[aria-pressed]', { hasText: "週" }).click();
  await page.locator("button", { hasText: "【確定】デモ 花子" }).first().click();
  await page.locator("dialog[open] button", { hasText: "候補を出して日程変更を提案" }).click();
  await page.locator("dialog[open] button[data-day]:not([disabled])").first().waitFor({ timeout: 5000 }).catch(() => {});
  const free = page.locator("dialog[open] button[data-day]:not([disabled])");
  const offerNext = page.locator("dialog[open] button", { hasText: /カレンダーで候補を選んでください|生徒へのお知らせを確認/ });
  check(`${vp}: offer needs at least one choice`, await offerNext.isDisabled());
  // 今の予約と同じ日に 3 件: 「今」の印がある日でも、順番の印が日付の数字に重ならない
  const markOf = (cell) => cell.evaluate((el) => {
    const mark = el.querySelector("span");
    const range = document.createRange();
    range.selectNode([...el.childNodes].find((n) => n.nodeType === 3));
    const [c, m, d] = [el.getBoundingClientRect(), mark.getBoundingClientRect(), range.getBoundingClientRect()];
    // 箱には文字の上下の余白（印は約 2px、数字は約 5px）が含まれるので、その分を引いて比べる
    return { ok: m.left >= c.left && m.right <= c.right && m.bottom - 2 <= d.top + 5, text: mark.textContent, m: [m.left - c.left, m.bottom - c.top], d: [d.left - c.left, d.top - c.top] };
  });
  const nowCell = page.locator('dialog[open] button[data-day][aria-label*="今の予約の日"]');
  await nowCell.click();
  for (let i = 0; i < 2; i++) await page.locator('dialog[open] li[data-rank="1"] button', { hasText: "同じ日の別の時間" }).click();
  const nowMark = await markOf(nowCell);
  check(`${vp}: rank mark fits on the day of the current booking`, nowMark.ok && nowMark.text === "1〜3", JSON.stringify(nowMark));
  await nowCell.scrollIntoViewIfNeeded();
  await shot(page, `${vp}-lesson-offer-today`, false);
  await nowCell.click();
  // 後ろの日を先に押す → 第1候補のまま（日付順に並べ替えない）
  const nDays = await free.count();
  const dayA = await free.nth(Math.min(nDays - 1, 5)).getAttribute("data-day");
  const dayB = await free.nth(Math.min(nDays - 1, 3)).getAttribute("data-day");
  await page.locator(`dialog[open] button[data-day="${dayA}"]`).click();
  await page.locator(`dialog[open] button[data-day="${dayB}"]`).click();
  const rankOf = async (n) => (await page.locator(`dialog[open] li[data-rank="${n}"]`).innerText()).replace(/\s+/g, " ");
  const jd = (d) => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;
  check(`${vp}: first tapped day is the first choice`, (await rankOf(1)).includes(jd(dayA)) && (await rankOf(1)).includes("第1候補") && (await rankOf(2)).includes(jd(dayB)), `${await rankOf(1)} / ${await rankOf(2)}`);
  check(`${vp}: calendar shows the rank on the tapped day`, (await page.locator(`dialog[open] button[data-day="${dayA}"]`).getAttribute("aria-label")).includes("第1候補"));
  await page.locator('dialog[open] li[data-rank="1"] button', { hasText: "同じ日の別の時間" }).click();
  check(`${vp}: another time on the same day becomes the third choice`, (await rankOf(3)).includes(jd(dayA)));
  await page.locator('dialog[open] li[data-rank="3"] button[aria-label*="上へ"]').click();
  check(`${vp}: choices can be reordered`, (await rankOf(2)).includes(jd(dayA)) && (await rankOf(3)).includes(jd(dayB)));
  // 押しやすさ: 日・時刻・順番のボタンは 44px 以上
  const smallTargets = await page.locator('dialog[open] button[data-day]:not([disabled]), dialog[open] li[data-rank] button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).length);
  check(`${vp}: offer buttons are at least 44px high`, smallTargets === 0, String(smallTargets));
  check(`${vp}: offer sheet has no sideways scroll`, await page.locator("dialog[open]").evaluate((d) => [...d.querySelectorAll("div")].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).overflowX === "visible")));
  // 順番を動かしたあとも、動かした候補のボタンにフォーカスが残る
  check(`${vp}: focus stays on the moved choice`, await page.evaluate(() => document.activeElement?.closest("li[data-rank]")?.getAttribute("data-rank") === "2"));
  // 同じ日に 5 件まで足しても、カレンダーの順番の印がマスからはみ出さず、日付の数字に重ならない。日を押して外しても元に戻せる
  await page.locator('dialog[open] li[data-rank="2"] button', { hasText: "同じ日の別の時間" }).click();
  await page.locator('dialog[open] li[data-rank="2"] button', { hasText: "同じ日の別の時間" }).click();
  const cellA = page.locator(`dialog[open] button[data-day="${dayA}"]`);
  const markFits = await markOf(cellA);
  check(`${vp}: rank mark fits in the day cell`, markFits.ok, JSON.stringify(markFits));
  await cellA.scrollIntoViewIfNeeded();
  await shot(page, `${vp}-lesson-offer-same-day`, false);
  await cellA.click();
  check(`${vp}: tapping the day again removes its choices`, (await page.locator("dialog[open] li[data-rank]").count()) === 1);
  await page.locator("dialog[open] button", { hasText: "元に戻す" }).click();
  check(`${vp}: undo restores the choices`, (await page.locator("dialog[open] li[data-rank]").count()) === 5);
  await page.locator('dialog[open] li[data-rank="5"] button', { hasText: "外す" }).click();
  await page.locator('dialog[open] li[data-rank="4"] button', { hasText: "外す" }).click();
  await page.locator("dialog[open] button[data-day]").first().scrollIntoViewIfNeeded();
  await shot(page, `${vp}-lesson-offer-calendar`, false);
  await page.locator('dialog[open] li[data-rank="3"]').scrollIntoViewIfNeeded();
  await shot(page, `${vp}-lesson-offer-list`, false);
  await page.locator('dialog[open] li[data-rank="1"] button[aria-expanded]').click();
  await page.locator("dialog[open] #offer-start-0").waitFor({ timeout: 5000 }).catch(() => {});
  await page.locator("dialog[open] #offer-start-0").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot(page, `${vp}-lesson-offer-time`, false);
  await page.locator("dialog[open] button", { hasText: "この時刻にする" }).click();
  await page.locator("dialog[open] textarea").fill("急な本番が入ってしまいました。");
  await page.locator("dialog[open] button", { hasText: "生徒へのお知らせを確認（候補 3 件）" }).click();
  await page.locator("dialog[open] button", { hasText: /^生徒に提案する$/ }).waitFor({ timeout: 5000 }).catch(() => {});
  const offerBody = page.locator("dialog[open] textarea");
  const offerText = await offerBody.inputValue();
  check(`${vp}: offer mail lists the choices in order with the reply link placeholder`, /第1候補：[\s\S]*第2候補：[\s\S]*第3候補：/.test(offerText) && offerText.includes("ここに返事のページのリンクが入ります"));
  await shot(page, `${vp}-lesson-offer-mail`, false);
  await offerBody.fill("リンクを消した文");
  check(`${vp}: offer cannot be sent without the reply link`, await page.locator("dialog[open] button", { hasText: /^生徒に提案する$/ }).isDisabled());
  await offerBody.fill(offerText);
  await page.locator("dialog[open] button", { hasText: /^生徒に提案する$/ }).click();
  await page.locator('dialog[open] [role="status"]', { hasText: "日程変更の候補を提案しました" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: offer sent and the mail app has the real link`, (await page.locator('dialog[open] [role="status"]', { hasText: "日程変更の候補を提案しました" }).count()) === 1 && (await page.locator('dialog[open] a[href^="mailto:"][href*="lessons%2Fmanage"]').count()) === 1);
  await page.locator("dialog[open] button", { hasText: "閉じる" }).last().click();
  // 返事待ち: もう一度開くと候補と、出し直し・取り下げ
  await page.locator("button", { hasText: "【確定】デモ 花子" }).first().click();
  await page.locator("dialog[open] section", { hasText: "日程変更を提案中" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: open offer shows the choices and can be withdrawn`, (await page.locator("dialog[open] section li").count()) === 3 && (await page.locator("dialog[open] button", { hasText: "提案を取り下げる" }).count()) === 1 && (await page.locator("dialog[open] button", { hasText: "候補を出して日程変更を提案" }).count()) === 0);
  await shot(page, `${vp}-lesson-offer-open`, false);
  await page.locator("dialog[open] button", { hasText: "提案を取り下げる" }).click();
  await page.locator("dialog[open] button", { hasText: /^取り下げる$/ }).click();
  await page.locator('dialog[open] [role="status"]', { hasText: "提案を取り下げました" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: offer withdrawn, booking stays`, (await page.locator('dialog[open] [role="status"]', { hasText: "今の予約はそのままです" }).count()) === 1);
  await page.locator("dialog[open] button", { hasText: "閉じる" }).last().click();
  // 生徒の画面: 返事待ちの提案の印（デモの次郎）
  await page.goto(`${base}/admin/students/detail/?id=st-c`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: "日程変更を提案中（候補 3 件）" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: student page marks the open offer`, (await page.locator("button", { hasText: "日程変更を提案中（候補 3 件）" }).count()) === 1);
  await noOverflow(page, `${vp} student with offer`);
  await shot(page, `${vp}-student-offer`);

  // 確定したレッスンを押す → 日時を変更（ホイール）→ お知らせを確認 → 変更 → メールアプリで送る
  await page.goto(`${base}/admin/calendar/`, { waitUntil: "networkidle" });
  await page.locator('button[aria-pressed]', { hasText: "週" }).click();
  await page.locator("button", { hasText: "【確定】デモ 花子" }).first().click();
  await page.locator("dialog[open] button", { hasText: "日時を変更" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: confirmed lesson opens change/cancel sheet`, (await page.locator("dialog[open] button", { hasText: "日時を変更" }).count()) === 1 && (await page.locator("dialog[open] button", { hasText: "キャンセル" }).count()) === 1);
  await shot(page, `${vp}-lesson-manage`, false);
  await page.locator("dialog[open] button", { hasText: "日時を変更" }).click();
  await page.locator("dialog[open] #move-start").waitFor();
  // 開始時刻のホイールは、今のレッスンの開始時刻（デモは 15:00）から始まる
  await page.waitForTimeout(400);
  const initialStart = await page.locator('#move-start [aria-selected="true"]').innerText();
  check(`${vp}: move sheet starts at the current lesson time`, initialStart === "15:00", initialStart);
  await page.locator("#move-start").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(500);
  await page.locator("dialog[open] button", { hasText: "生徒へのお知らせを確認" }).click();
  // お知らせの確認画面（「日時を変更する」のボタンが出るまで待つ。入力画面にもひとことの欄がある）
  await page.locator("dialog[open] button", { hasText: /^日時を変更する$/ }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: move preview shows the change notice`, (await page.locator("dialog[open] input").first().inputValue()).includes("日時変更"));
  await page.locator("dialog[open] button", { hasText: /^日時を変更する$/ }).click();
  await page.locator('dialog[open] [role="status"]', { hasText: "日時を変更しました" }).waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: lesson moved and mail app offered`, (await page.locator('dialog[open] [role="status"]', { hasText: "日時を変更しました" }).count()) === 1 && (await page.locator("dialog[open] a", { hasText: "メールアプリで送る" }).count()) === 1);
  await page.locator("dialog[open] button", { hasText: "閉じる" }).last().click();

  // 生徒の画面: これからのレッスン（変更・キャンセル）→ キャンセル（理由・料金）／領収書を作る → 印刷画面
  await page.goto(`${base}/admin/students/detail/?id=st-a`, { waitUntil: "networkidle" });
  await page.locator("#st-upcoming").waitFor();
  check(`${vp}: student page lists upcoming lesson with actions`, (await page.locator("section:has(#st-upcoming) button", { hasText: "日時を変更" }).count()) >= 1 && (await page.locator("section:has(#st-upcoming) button", { hasText: "キャンセル" }).count()) >= 1);
  await noOverflow(page, `${vp} student detail`);
  await shot(page, `${vp}-student-detail`);
  await page.locator("section:has(#st-upcoming) button", { hasText: "キャンセル" }).first().click();
  await page.locator('dialog[open] input[name="cancel-fee"]').first().waitFor();
  check(`${vp}: cancel asks reason and fee`, (await page.locator('dialog[open] input[name="cancel-reason"]').count()) === 2 && (await page.locator('dialog[open] input[name="cancel-fee"]').count()) === 2);
  await shot(page, `${vp}-lesson-cancel`, false);
  await page.keyboard.press("Escape");
  await page.locator("section:has(#st-receipts) summary", { hasText: "領収書を作る" }).click();
  await page.locator("section:has(#st-receipts) button", { hasText: "月謝" }).click();
  await page.locator("section:has(#st-receipts) button", { hasText: /^発行する$/ }).click();
  await page.waitForURL(/\/admin\/students\/receipt\//, { timeout: 5000 }).catch(() => {});
  await page.locator("article").waitFor({ timeout: 5000 }).catch(() => {});
  const receiptText = await page.locator("article").innerText().catch(() => "");
  check(`${vp}: receipt shows recipient, amount and issuer`, receiptText.includes("デモ 花子 様") && receiptText.includes("¥20,000") && receiptText.includes("STRAURA") && receiptText.includes("デモ 運営者"), receiptText.slice(0, 80));
  check(`${vp}: receipt offers print/PDF`, (await page.locator("button", { hasText: "印刷・PDF に保存" }).count()) === 1);
  await noOverflow(page, `${vp} receipt`);
  await shot(page, `${vp}-receipt`);

  });
  await section("tour", async () => {
  // ツアー（体験）: 本物の登録フォームが iframe に出て、送信は管理画面が受け取る（デモでは送らない）
  await page.goto(`${base}/admin/tour/`, { waitUntil: "networkidle" });
  await page.locator("h1", { hasText: "ツアー" }).waitFor();
  const tf = page.frameLocator('iframe[title="生徒の画面（本物のフォーム）"]');
  await tf.locator("#reg-name").fill("体験 太郎");
  await tf.locator("#reg-kana").fill("たいけん たろう");
  await tf.locator("#reg-email").fill("taiken@example.com");
  await tf.locator("#reg-phone").fill("090-0000-1234");
  await tf.locator('input[name="reg-type"][value="new"]').check();
  await tf.locator('button[aria-pressed="false"]:not([disabled])').first().click();
  await tf.locator('input[type="checkbox"]').first().check();
  await tf.locator('button[type="submit"]').click();
  await tf.locator("button", { hasText: "登録を申請する" }).click();
  await page.locator('[role="status"]', { hasText: "デモなので届いていません" }).waitFor({ timeout: 10000 }).catch(() => undefined);
  check(`${vp}: tour receives the form send (demo, not sent)`, (await page.locator('[role="status"]', { hasText: "デモなので届いていません" }).count()) === 1);
  check(`${vp}: tour form shows done screen`, (await tf.locator('[role="status"]').count()) > 0);
  await noOverflow(page, `${vp} tour`);
  await shot(page, `${vp}-tour-register`);
  await page.locator("nav[aria-label='ステップ'] button", { hasText: "予定" }).click();
  check(`${vp}: tour calendar shows the sent name`, (await page.locator("text=【希望】体験 太郎").count()) > 0);
  // ⑤ 予定を押す → 中の「申請を開く」→ ⑥ がその日を選んだ状態で開く
  await page.locator("button[aria-expanded]", { hasText: "【希望】" }).first().click();
  await shot(page, `${vp}-tour-calendar`);
  await page.locator("button", { hasText: "申請を開く（この日を選んだ状態）" }).click();
  check(`${vp}: tour opens confirm with the day selected`, (await page.locator('button[aria-pressed="true"]', { hasText: "〜" }).count()) === 1);
  // ⑥ ホイールで開始時刻を選ぶ（キーボードで 2 つ下へ）→ 確定 → 【確定】が 1 件
  const wheel = page.locator("#tour-start");
  // ステップを移ると見出しにフォーカスが移る（次のフレーム）。それを待ってからホイールへ
  await page.waitForFunction(() => document.activeElement?.tagName === "H2");
  await wheel.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(500);
  const picked = await wheel.locator('[aria-selected="true"]').innerText();
  check(`${vp}: tour wheel moves with the keyboard`, picked === "10:30", picked);
  await shot(page, `${vp}-tour-confirm`);
  await page.locator("button", { hasText: "確定する" }).click();
  check(`${vp}: tour confirm shows one confirmed event`, (await page.locator("li span.bg-navy", { hasText: "【確定】" }).count()) === 1 && (await page.locator('[role="status"]', { hasText: "で確定しました" }).count()) === 1);
  await shot(page, `${vp}-tour-confirmed`);

  // 本物の申請画面も同じホイール（デモの申請 lr-1: 希望日を押す → 開始時刻のホイール → 終了時刻）
  await page.goto(`${base}/admin/lessons/detail/?id=lr-1`, { waitUntil: "networkidle" });
  await page.locator("ul.tabular-nums button").first().click();
  await page.locator("#start-time").waitFor();
  check(`${vp}: request page uses the time wheel`, (await page.locator('#start-time [role="option"]').count()) > 3 && (await page.locator('#start-time [aria-selected="true"]').innerText()) === "10:00");
  await noOverflow(page, `${vp} request detail`);
  await shot(page, `${vp}-lesson-request-wheel`);
  // レッスン場所（2026-12-19）: 基本は自宅（登録した文章が見える）。その他は前に使った場所を選べ、確定のメールに入る
  check(`${vp}: request page asks the lesson place, home by default`, (await page.locator('input[name="detail-place"]').first().isChecked()) && (await page.locator("p", { hasText: "デモ教室" }).count()) === 1);
  await page.locator("label", { has: page.locator('input[name="detail-place"]') }).nth(1).click();
  await page.locator("button", { hasText: "デモ会館 第1練習室" }).click();
  check(`${vp}: saved place fills the other place`, (await page.locator("#detail-place-text").inputValue()) === "デモ会館 第1練習室");
  await shot(page, `${vp}-lesson-request-place`);
  await page.locator("button", { hasText: "確定する（メールを確認）" }).click();
  await page.locator("#mail-body").waitFor({ timeout: 5000 }).catch(() => {});
  check(`${vp}: confirm mail includes the chosen place`, ((await page.locator("#mail-body").inputValue().catch(() => "")) ?? "").includes("【レッスン場所】デモ会館 第1練習室"));
  await shot(page, `${vp}-lesson-request-place-mail`, false);
  await page.locator('[role="dialog"] button, dialog[open] button', { hasText: "閉じる" }).first().click().catch(() => {});

  // 生徒管理: 在籍 → 休止 → 承認待ち（バッジ）→ 却下
  await page.goto(`${base}/admin/students/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const tabs = await page.locator('main [role="group"] button').allInnerTexts();
  check(`${vp}: students tabs start with active and show pending last-ish`, tabs[0]?.startsWith("在籍") && tabs[2]?.startsWith("承認待ち"), tabs.join(" | "));
  await shot(page, `${vp}-students-tabs`);

  });
  await section("english", async () => {
  // 英語に切り替え
  await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
  await page.locator("button", { hasText: "English" }).click();
  await page.locator("h1", { hasText: "Home" }).waitFor();
  check(`${vp}: switches to English`, (await page.locator("html").getAttribute("lang")) === "en");
  await shot(page, `${vp}-dashboard-en`);
  await page.goto(`${base}/admin/analytics/`, { waitUntil: "networkidle" });
  await noOverflow(page, `${vp} analytics (en)`);
  await shot(page, `${vp}-analytics-en`);

  if (vp === "mobile") {
    await page.locator('button[aria-controls="admin-more"]').click();
    await shot(page, `${vp}-menu-open`, false);
  }

  check(`${vp}: no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
  });
  await context.close();
}

// 小さいスマホ（320）と iPad（縦 820）でも、ページ全体が横にはみ出さないこと。拡大縮小を止める設定が管理画面に効いていること（2026-12-13）
for (const [vp, viewport] of Object.entries({ small: { width: 320, height: 640 }, ipad: { width: 820, height: 1180 } })) {
  const context = await browser.newContext({ viewport, locale: "ja-JP", hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await section(`${vp}-widths`, async () => {
    // メインの確認と同じ入り方（ホームを開く → ログインへ戻る → デモで入る → ホームへ戻る）
    await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
    await page.waitForURL(/\/admin\/\?next=/);
    await page.locator("button", { hasText: "デモデータで画面を確認する" }).click();
    await page.waitForURL(/\/admin\/dashboard\//);
    const meta = await page.locator('meta[name="viewport"]').getAttribute("content");
    check(`${vp}: admin viewport blocks zoom`, /maximum-scale=1/.test(meta ?? "") && /user-scalable=(no|0)/.test(meta ?? ""), meta ?? "");
    const ta = await page.evaluate(() => getComputedStyle(document.documentElement).touchAction);
    check(`${vp}: admin blocks pinch and double-tap (touch-action)`, ta === "pan-x pan-y", ta);
    for (const s of [...sections, "students", "tour"]) {
      await page.goto(`${base}/admin/${s}/`, { waitUntil: "networkidle" });
      await page.locator("h1").first().waitFor();
      await page.waitForTimeout(300);
      await noOverflow(page, `${vp} ${s}`);
    }
    await shot(page, `${vp}-tour`, false);
    await page.goto(`${base}/admin/dashboard/`, { waitUntil: "networkidle" });
    await shot(page, `${vp}-dashboard`, false);
  });
  await context.close();
}

await browser.close();
writeFileSync(`${outDir}/admin-checks.txt`, log.join("\n") + "\n");
console.log(log.join("\n"));
