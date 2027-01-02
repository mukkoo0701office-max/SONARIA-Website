// プレビュー用ビルド（out/）をブラウザで開いて画面を撮影し、操作を確認する（CI 専用）。
// 使い方: node scripts/screenshots.mjs <baseURL> <出力先ディレクトリ>
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import catalog from "../src/data/scores/catalog.json" with { type: "json" };

// 作品ページの楽譜のダウンロードのリンク（#223 から download 属性を外し、別のタブで開く。紺のボタンがダウンロード、白地は「開く」）
const DOWNLOAD_SEL = 'a[target="_blank"].bg-navy:not([rel~="sponsored"])'; // 広告（Amazon）のボタンも同じ深い青なので外す

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const log = [];
const check = (name, ok, detail = "") => log.push(`${ok ? "OK  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);

const browser = await chromium.launch();
const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

// 確認のまとまりを実行する。途中で例外（要素が見つからない・時間切れ）が起きても、FAIL として記録して次のまとまりへ進む
async function section(name, fn) {
  try {
    await fn();
  } catch (e) {
    // どの行で止まったか分かるように、このファイルの行番号を添える
    const at = (String(e?.stack ?? "").match(/screenshots\.mjs:(\d+)/) ?? [])[1];
    check(`section ${name} stopped${at ? ` at line ${at}` : ""}`, false, String(e?.message ?? e).split("\n")[0]);
  }
}

// 期待する件数はカタログから数える（作品が増えても確認を書き換えなくて済むように）
const beethovenWorks = catalog.works.filter((w) => w.composerId === "beethoven").length;
const beethovenQuartets = catalog.works.filter((w) => w.composerId === "beethoven" && w.scoring === "string-quartet").length;

// トップのスライドの枚数（src/data/site.ts の heroSlides。2026-12-24 に 8 枚から 6 枚へ。docs/decisions/0034）
const HERO_TOTAL = 6;

async function shot(page, name, fullPage = true) {
  // ページ全体を撮るときは、下の区画（data-reveal。画面に入ると浮かぶ）が隠れたまま写らないよう、その間だけ「動きを減らす」にする
  if (fullPage) await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage });
  if (!fullPage) return;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // 戻すと見出しの動きが最初から始まるので、続けて撮る写真で見出しが消えないよう、動きを終わりまで進めておく
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      try {
        a.finish();
      } catch {
        // 終わりの無い動き（読み込み中の印など）は進められない。そのままでよい
      }
    }
  });
}

for (const [vpName, viewport] of Object.entries(viewports)) {
  const context = await browser.newContext({ viewport, reducedMotion: "no-preference", locale: "ja-JP", timezoneId: "Asia/Tokyo" }); // 請求地域は端末の時間帯で推定するため、日本の時間帯で確かめる
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
  // 読み込めなかったファイルは URL ごと記録する（「404」だけでは原因が分からないため）
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(base, "")}`));

  const opt = (text) => page.locator('[role="listbox"]:visible [role="option"]', { hasText: text }).first();
  const chipsOf = async (inputId) => (await page.locator(`#${inputId}-chips li`).allInnerTexts()).map((s) => s.replace("×", "").trim());
  const resultCount = async () => Number(((await page.locator("#score-result-count").innerText()).match(/(\d+)/) ?? [])[1]);
  // 2026-12-08: 1 つの確認が失敗（要素が見つからない等）しても止めずに次の確認へ進む（失敗は checks.txt に FAIL として残す）
  await section("top-and-header", async () => {
  // 6 言語すべてのトップ。欧州 4 言語は文言が長いので、横にはみ出していないかも確認する
  for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
    await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: ${lang} home has no horizontal overflow`, overflow <= 0, String(overflow));
    await shot(page, `${vpName}-${lang}-home`);
    await shot(page, `${vpName}-${lang}-home-top`, false);
    // チューナー・メトロノームのバナー（docs/decisions/0034）。外した列が戻っていないかも見る
    const tuner = page.locator('section[aria-labelledby="tuner-banner"]');
    check(`${vpName}: ${lang} home has one tuner banner and no removed rows`, (await tuner.locator(`a[href$="/${lang}/tools/tuner/"]`).count()) === 1 && (await page.locator("#pickup-newest, #pickup-open").count()) === 0);
    await page.emulateMedia({ reducedMotion: "reduce" }); // 浮かぶ途中が写らないようにする
    await tuner.screenshot({ path: `${outDir}/${vpName}-${lang}-home-tuner.png` });
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }

  // PC のナビ（講師を探すを追加して 9 項目）が、横並びになるいちばん狭い幅（1280px）でもはみ出さないか
  if (vpName === "desktop") {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
      await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
      // 最後の項目の右端が、ナビの右端（内側の余白を除く）を越えていないか
      const over = await page.evaluate(() => {
        const u = document.querySelector("header nav ul");
        const last = u?.querySelector("li:last-child");
        if (!u || !last) return 999;
        return Math.round(last.getBoundingClientRect().right - (u.getBoundingClientRect().right - parseFloat(getComputedStyle(u).paddingRight)));
      });
      check(`desktop 1280: ${lang} header nav fits`, over <= 0, String(over));
      if (lang === "de") await page.locator("header").first().screenshot({ path: `${outDir}/desktop1280-de-header.png` });
    }
    await page.setViewportSize(viewport);
  }

  // 言語の切り替え（3 言語以上はドロップダウン）。ドイツ語のヘッダーで開いた状態を撮る
  await page.goto(`${base}/de/`, { waitUntil: "networkidle" });
  const langSummary = page.locator("header details > summary").first();
  if (await langSummary.isVisible()) {
    await langSummary.click();
    const items = await page.locator("header details[open] a").count();
    check(`${vpName}: language dropdown lists 6 languages`, items === 6, String(items));
    await shot(page, `${vpName}-de-language-menu`, false);
  }

  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  // 透明になってはいけない部分（色の透明度指定が効いているか）
  const transparent = "rgba(0, 0, 0, 0)";
  const headerBg = await page.locator("header").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  check(`${vpName}: sticky header has background`, headerBg !== transparent, headerBg);
  if (vpName === "desktop") {
    const arrowBg = await page.locator(`[aria-roledescription="carousel"] button[aria-label="前のスライド"]`).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    check("desktop: hero arrow visible", arrowBg !== transparent, arrowBg);
  }
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(400);
  await shot(page, `${vpName}-ja-scrolled`, false);
  await page.mouse.wheel(0, -2000);

  // スライダー: 下の小窓（1 列で流れる。aria-hidden の付いた前後の複製を除いた 6 つが本物。押すとその画像へ移り、ページは移らない）
  const indicator = page.locator('[aria-roledescription="carousel"] ul li:not([aria-hidden]) button').nth(2);
  await indicator.click();
  await page.waitForTimeout(700);
  check(`${vpName}: hero thumb moves to slide 3`, (await indicator.getAttribute("aria-current")) === "true");
  const activeSlides = await page.locator('[aria-roledescription="slide"]:not([aria-hidden])').count();
  check(`${vpName}: exactly one active slide`, activeSlides === 1, `active=${activeSlides}`);
  await shot(page, `${vpName}-ja-hero-slide3`, false);

  // スマホ: ハンバーガー
  if (vpName === "mobile") {
    const menuBtn = page.locator("#nav-tab-open"); // 2026-12: ハンバーガーをやめ、ヘッダーのまとまり（タブ）がメニューを開く
    await menuBtn.click();
    await page.waitForTimeout(300);
    check("mobile: menu opens", (await menuBtn.getAttribute("aria-expanded")) === "true");
    await shot(page, "mobile-ja-menu-open", false);
    await page.keyboard.press("Escape");
    check("mobile: Esc closes menu", (await menuBtn.getAttribute("aria-expanded")) === "false");
  }

  // 言語の切り替え: 6 言語なのでヘッダー・フッターともドロップダウン。今の言語を強調し、同じページの英語版へ移動する
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  const headerSwitch = page.locator('header nav[aria-label="言語"]');
  const footerSwitch = page.locator('footer nav[aria-label="言語"]');
  check(`${vpName}: language switch in header and footer`, (await headerSwitch.isVisible()) && (await footerSwitch.count()) === 1);
  // 閉じた状態のボタンに今の言語が出ている
  check(`${vpName}: current language is shown`, (await headerSwitch.locator("summary").innerText()).includes("日本語"));
  const headerBox = await page.locator("header").first().boundingBox();
  check(`${vpName}: header does not wrap with language switch`, (headerBox?.height ?? 999) <= 140 /* ロゴの行＋ナビの行（2026-12 のヘッダー）。言語切替で3行目に折り返さないこと */, `h=${headerBox?.height}`);
  await page.locator("header").first().screenshot({ path: `${outDir}/${vpName}-header-language.png` });
  await footerSwitch.scrollIntoViewIfNeeded();
  await footerSwitch.screenshot({ path: `${outDir}/${vpName}-footer-language.png` });
  await headerSwitch.locator("summary").click();
  check(`${vpName}: current language is marked`, (await headerSwitch.locator('[aria-current="true"]').innerText()).includes("日本語"));
  await headerSwitch.locator("a", { hasText: "English" }).click();
  await page.waitForURL(/\/en\/scores\//, { timeout: 5000 }).catch(() => {});
  check(`${vpName}: switching keeps the same page`, /\/en\/scores\/$/.test(new URL(page.url()).pathname), page.url());
  const cookies = await page.context().cookies();
  check(`${vpName}: chosen language is remembered`, cookies.some((c) => c.value === "en"));
  await page.context().clearCookies();

  });
  await section("suggest", async () => {
  // 段階的な入力補完（2026-12-01 運営者の確定仕様）: 作曲家 → 曲種 → 作品番号を検索欄の中で選ぶ。
  // 候補を選んだだけではページを移らない・結果を変えない。「この条件で探す」か Enter のときだけ検索する

  // トップ: 楽譜検索ページと同じ部品（2026-12-24。docs/decisions/0032）。打って候補 → 矢印キーと Enter で作曲家をチップに（結果はまだ出ない）
  const homeSearch = page.locator("#score-search");
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  await page.locator("#score-q").scrollIntoViewIfNeeded();
  await page.fill("#score-q", "ベート");
  await page.waitForTimeout(200);
  const listbox = page.locator('[role="listbox"]:visible').first();
  const optCount = await listbox.locator('[role="option"]').count();
  check(`${vpName}: autocomplete shows suggestions`, (await listbox.isVisible()) && optCount >= 2, `options=${optCount}`);
  check(`${vpName}: autocomplete input is a combobox`, (await page.getAttribute("#score-q", "aria-expanded")) === "true");
  await homeSearch.screenshot({ path: `${outDir}/${vpName}-ja-home-autocomplete.png` });
  await page.keyboard.press("Escape");
  check(`${vpName}: autocomplete closes on Escape`, (await page.locator('[role="listbox"]:visible').count()) === 0);
  await page.keyboard.press("ArrowDown");
  check(`${vpName}: autocomplete arrow selects option`, (await page.getAttribute("#score-q", "aria-activedescendant")) !== null);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  check(`${vpName}: picking a composer does not search`, new URL(page.url()).pathname.endsWith("/ja/") && !page.url().includes("?"), page.url());
  check(`${vpName}: picked composer becomes a chip`, (await chipsOf("score-q")).join("|") === "ベートーヴェン", (await chipsOf("score-q")).join("|"));
  check(`${vpName}: forms are suggested next`, (await opt("弦楽四重奏曲").count()) === 1 && (await page.locator('[role="listbox"]:visible span', { hasText: "曲種" }).count()) === 1);

  // ベートーヴェン → 弦楽四重奏曲 → 第6番（タップ／クリック）。どの段階でも、まだ探さない
  await opt("弦楽四重奏曲").click();
  await page.waitForTimeout(300);
  check(`${vpName}: picking a form does not search`, new URL(page.url()).pathname.endsWith("/ja/") && !page.url().includes("?"), page.url());
  const numbers = await page.locator('[role="listbox"]:visible [role="option"]').allInnerTexts();
  check(`${vpName}: work numbers listed in order (recorded only)`, numbers.length === beethovenQuartets && numbers[0].includes("第1番") && numbers[5].startsWith("第6番") && numbers[5].includes("Op.18-6"), numbers.map((x) => x.replace("作品番号\n", "").split("\n")[0]).join(","));
  await opt("第6番").click();
  await page.waitForTimeout(300);
  const sq6 = "ベートーヴェン|弦楽四重奏曲|第6番 変ロ長調 Op.18-6";
  check(`${vpName}: three chips in the input`, (await chipsOf("score-q")).join("|") === sq6 && !page.url().includes("?"), (await chipsOf("score-q")).join("|"));
  // 「この条件で探す」: トップのその場に結果が出る（ページは移らない）
  await homeSearch.getByRole("button", { name: "この条件で探す" }).last().click();
  await page.waitForTimeout(900);
  check(`${vpName}: home shows the result in place`, new URL(page.url()).pathname.endsWith("/ja/") && page.url().includes("composer=beethoven") && page.url().includes("kind=string-quartet") && page.url().includes("work=beethoven-string-quartet-6") && (await resultCount()) === 1, `${page.url()} → ${await resultCount()}`);
  check(`${vpName}: the result is Op.18 No.6`, (await page.locator('section[aria-label="検索結果"] article').first().innerText()).includes("第6番"));
  // 同じクエリで楽譜検索ページを開いても、同じチップ・同じ件数
  await page.goto(`${base}/ja/scores/${new URL(page.url()).search}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  check(`${vpName}: the scores page gives the same result for the same query`, (await chipsOf("score-q")).join("|") === sq6 && (await resultCount()) === 1, `${(await chipsOf("score-q")).join("|")} ${await resultCount()}`);
  await shot(page, `${vpName}-ja-scores-beethoven-sq6`);

  // 検索ページ: チップの個別削除は、すぐ結果に効く（2026-12-24。条件はすべて検索欄の中に並ぶため）。途中の選択では結果を変えない
  await page.locator('#score-q-chips li', { hasText: "弦楽四重奏曲" }).locator("button").click();
  await page.waitForTimeout(300);
  check(`${vpName}: removing a form chip also removes the work`, (await chipsOf("score-q")).join("|") === "ベートーヴェン", (await chipsOf("score-q")).join("|"));
  check(`${vpName}: removing a chip updates the results at once`, (await resultCount()) === beethovenWorks && !page.url().includes("work="), `${await resultCount()} ${page.url()}`);
  const before = await resultCount();
  // 文字が無い間は候補を開かない（docs/decisions/0035）。↓ キーで開ける
  check(`${vpName}: removing a chip leaves the suggestions closed`, (await page.locator('[role="listbox"]:visible').count()) === 0);
  await page.keyboard.press("ArrowDown");
  // 曲種の候補 → 選んでも結果は変わらない
  await opt("ヴァイオリン・ソナタ").click();
  await page.waitForTimeout(300);
  check(`${vpName}: mid-way selection keeps results`, (await resultCount()) === before, String(await resultCount()));
  // 番号を打って Enter: 1 作品に決まればそれを選んで検索
  await page.fill("#score-q", "9");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  check(`${vpName}: typed number + Enter selects that work and searches`, page.url().includes("work=beethoven-violin-sonata-9") && (await resultCount()) === 1, page.url());
  check(`${vpName}: nickname shown in the chip`, (await chipsOf("score-q")).some((c) => c.includes("クロイツェル")), (await chipsOf("score-q")).join("|"));
  // Backspace で最後のチップから外す → 作曲家だけで検索（途中の条件で検索）
  await page.locator("#score-q").focus();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(200);
  check(`${vpName}: Backspace removes the last chips`, (await chipsOf("score-q")).join("|") === "ベートーヴェン", (await chipsOf("score-q")).join("|"));
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "この条件で探す" }).first().click();
  await page.waitForTimeout(400);
  check(`${vpName}: composer-only search`, page.url().includes("composer=beethoven") && !page.url().includes("kind=") && !page.url().includes("work=") && (await resultCount()) === beethovenWorks, `${page.url()} → ${await resultCount()}`);

  // 候補一覧のスクロール（スマホ幅でも一覧の中だけが動き、選ばれない・移らない）
  // チップだけで文字が無いときは、欄を押しても候補は開かない。↓ キーか 1 文字目で開く（docs/decisions/0035）
  await page.locator("#score-q").click();
  check(`${vpName}: a chip without text does not open the suggestions`, (await page.locator('[role="listbox"]:visible').count()) === 0);
  await page.keyboard.press("ArrowDown");
  await opt("弦楽四重奏曲").click();
  await page.waitForTimeout(300);
  const lb = page.locator('[role="listbox"]:visible');
  const scrollable = await lb.evaluate((el) => el.scrollHeight > el.clientHeight);
  const lbBox = await lb.boundingBox();
  await page.mouse.move(lbBox.x + lbBox.width / 2, lbBox.y + lbBox.height / 2);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  const scrolled = await lb.evaluate((el) => el.scrollTop);
  check(`${vpName}: suggestion list scrolls by itself`, (!scrollable || scrolled > 0) && (await lb.isVisible()), `scrollable=${scrollable} top=${scrolled}`);
  check(`${vpName}: scrolling the list does not pick or search`, (await chipsOf("score-q")).join("|") === "ベートーヴェン|弦楽四重奏曲" && (await resultCount()) === beethovenWorks, `${(await chipsOf("score-q")).join("|")} ${await resultCount()}`);
  await shot(page, `${vpName}-ja-scores-stage-scroll`, false);
  await page.keyboard.press("Escape");

  // 曲種の候補を打って選ぶ（トップ）: 「ショパン」→「ショパン — バラード」→ Enter でその場に結果
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  await page.fill("#score-q", "ショパン");
  await page.waitForTimeout(200);
  const formOpt = opt("ショパン — バラード");
  check(`${vpName}: composer query suggests its forms`, (await formOpt.count()) === 1 && (await formOpt.innerText()).includes("4"), await formOpt.innerText().catch(() => "none"));
  await formOpt.click();
  await page.waitForTimeout(300);
  check(`${vpName}: form suggestion only adds chips`, !page.url().includes("?") && (await chipsOf("score-q")).join("|") === "ショパン|バラード", page.url());
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  check(`${vpName}: Enter searches with the chips on the home page`, new URL(page.url()).pathname.endsWith("/ja/") && page.url().includes("composer=chopin") && page.url().includes("kind=ballade") && (await resultCount()) === 4, `${page.url()} → ${await resultCount()}`);
  await shot(page, `${vpName}-ja-home-chopin-ballade`);

  // 通称: 「春」で作品の候補 → 作曲家・曲種・作品のチップ
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  await page.locator("#score-q").focus();
  await page.waitForTimeout(200);
  check(`${vpName}: empty focus shows top composers`, (await page.locator('[role="listbox"] span', { hasText: "作品の多い作曲家" }).count()) === 1);
  await page.locator('#score-q').screenshot({ path: `${outDir}/${vpName}-ja-scores-empty-focus.png` }).catch(() => {});
  await page.fill("#score-q", "クロイツェル");
  await page.waitForTimeout(200);
  // 「クロイツェル」は作曲家（R. クロイツェル）の候補にもなる。作品（《クロイツェル》）の候補を選ぶ
  check(`${vpName}: nickname query lists the work`, (await opt("《クロイツェル》").count()) === 1);
  await opt("《クロイツェル》").click();
  await page.waitForTimeout(300);
  check(`${vpName}: nickname suggestion selects the work`, (await chipsOf("score-q")).join("|").startsWith("ベートーヴェン|ヴァイオリン・ソナタ|第9番"), (await chipsOf("score-q")).join("|"));

  // 文字だけの検索（従来どおり）: 複数語の AND・ひらがな → Enter で検索
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  const allCount = await resultCount();
  await page.fill("#score-q", "しょぱん ばらーど");
  await page.waitForTimeout(200);
  check(`${vpName}: typing does not search by itself`, (await resultCount()) === allCount, String(await resultCount()));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const andCount = await resultCount();
  check(`${vpName}: multi-word hiragana search finds ballades`, andCount === 4 && page.url().includes("q="), `${andCount} ${page.url()}`);
  // 打ち間違い → 候補に「もしかして」、検索すると 0 件で「もしかして」
  await page.fill("#score-q", "ショパソ");
  await page.waitForTimeout(300);
  check(`${vpName}: typo suggests did-you-mean`, (await opt("ショパン").count()) === 1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const dym = page.locator('[role="status"] button', { hasText: "ショパン" });
  check(`${vpName}: zero results offer did-you-mean`, (await dym.count()) === 1);
  await shot(page, `${vpName}-ja-scores-did-you-mean`, false);
  await dym.click();
  await page.waitForTimeout(300);
  check(`${vpName}: did-you-mean filters by the composer`, page.url().includes("composer=chopin"), page.url());

  // 英語: Beethoven → String Quartet → No. 6
  await page.goto(`${base}/en/scores/`, { waitUntil: "networkidle" });
  await page.fill("#score-q", "beethoven");
  await page.waitForTimeout(200);
  await opt("Beethoven").click();
  await opt("String Quartet").click();
  await page.waitForTimeout(200);
  check(`${vpName}: English work number label`, (await opt("No. 6").innerText()).includes("Op.18-6"), await opt("No. 6").innerText().catch(() => "none"));
  await opt("No. 6").click();
  await page.getByRole("button", { name: "Search with these conditions" }).first().click();
  await page.waitForTimeout(400);
  check(`${vpName}: English search with chips`, page.url().includes("work=beethoven-string-quartet-6") && (await resultCount()) === 1, page.url());
  await shot(page, `${vpName}-en-scores-beethoven-sq6`, false);

  });
  await section("quick-search", async () => {
  // トップの楽譜検索（2026-12-24: 楽譜検索ページと同じ部品。バナー → 検索欄にチップ → その場に結果）
  await page.goto(`${base}/ja/?utm_source=test`, { waitUntil: "networkidle" });
  const homeCard = page.locator("#score-search");
  check(`${vpName}: home shows no result list before searching`, (await homeCard.locator('section[aria-label="検索結果"]').count()) === 0 && page.url().includes("utm_source=test"), page.url());
  await homeCard.screenshot({ path: `${outDir}/${vpName}-ja-home-score-search.png` });
  const quartet = homeCard.locator("#score-topic-list button", { hasText: "弦楽四重奏" });
  const quartetCount = Number(((await quartet.innerText()).match(/(\d+)作品/) ?? [])[1]);
  await quartet.click();
  await page.waitForTimeout(1200);
  check(`${vpName}: home banner puts its name in the search box`, (await chipsOf("score-q")).join("|") === "弦楽四重奏", (await chipsOf("score-q")).join("|"));
  check(`${vpName}: home banner shows results in place`, page.url().includes("topic=string-quartet") && page.url().includes("utm_source=test") && quartetCount > 0 && (await resultCount()) === quartetCount && (await homeCard.locator("article").count()) === 10, `${page.url()} ${quartetCount} → ${await resultCount()}`);
  await shot(page, `${vpName}-ja-home-topic-quartet`, false);
  // 押した後は、入った名前の次にカーソルがあり、候補は閉じたまま。1 文字目で開き、全部消すと閉じる（docs/decisions/0035）
  const suggestions = page.locator('[role="listbox"]:visible');
  const focusedId = () => page.evaluate(() => document.activeElement?.id ?? "");
  check(`${vpName}: the cursor is in the search box after the banner`, (await focusedId()) === "score-q", await focusedId());
  check(`${vpName}: suggestions stay closed until something is typed`, (await suggestions.count()) === 0);
  await page.keyboard.type("べ");
  await page.waitForTimeout(200);
  check(`${vpName}: one letter opens the suggestions of that ensemble`, (await suggestions.count()) === 1 && (await suggestions.locator('[role="option"]').first().innerText()).includes("ベートーヴェン") && (await suggestions.locator('[role="option"]').first().innerText()).includes(String(beethovenQuartets)), await suggestions.innerText().catch(() => "none"));
  await shot(page, `${vpName}-ja-home-topic-quartet-typed`, false);
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(200);
  check(`${vpName}: deleting the letter closes the suggestions and keeps the banner`, (await suggestions.count()) === 0 && (await chipsOf("score-q")).join("|") === "弦楽四重奏" && (await resultCount()) === quartetCount);
  check(`${vpName}: home has no composer list`, (await homeCard.getByText("作曲家から探す").count()) === 0);
  await homeCard.screenshot({ path: `${outDir}/${vpName}-ja-home-topic-quartet-card.png` });
  // 「検索欄を消す」の × は、チップが入っても入力欄と同じ行の右端にある（× だけが次の行に落ちない）
  const boxInput = await page.locator("#score-q").boundingBox();
  const boxClear = await homeCard.locator('button[aria-label="検索欄を消す"]').boundingBox();
  check(`${vpName}: clear button stays beside the input`, !!boxInput && !!boxClear && boxClear.x >= boxInput.x + boxInput.width && Math.abs(boxClear.y + boxClear.height / 2 - (boxInput.y + boxInput.height / 2)) < 6, `${JSON.stringify(boxInput)} / ${JSON.stringify(boxClear)}`);
  // ロゴを押すと最初の状態に戻り、ブラウザの「戻る」で結果に戻る
  await page.locator('header a[href$="/ja/"]').first().click();
  await page.waitForTimeout(1200);
  check(`${vpName}: the logo resets the home search`, !page.url().includes("topic=") && (await homeCard.locator("article").count()) === 0, page.url());
  await page.goBack();
  await page.waitForTimeout(1200);
  check(`${vpName}: back brings the result again`, page.url().includes("topic=string-quartet") && (await chipsOf("score-q")).join("|") === "弦楽四重奏" && (await resultCount()) === quartetCount, `${page.url()} ${await resultCount()}`);
  // 0 件のとき（トップ）
  // （候補が無いので Esc は押さない。押すとブラウザが文字ごと消す）
  await page.fill("#score-q", "zzzzzzzz");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  check(`${vpName}: home shows the zero-result guidance`, await homeCard.locator("text=条件に一致する楽譜がありません。").isVisible());
  await homeCard.screenshot({ path: `${outDir}/${vpName}-ja-home-empty.png` });
  // 続けて作曲家名を足す
  await page.fill("#score-q", "ベートーヴェン");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  const both = await resultCount();
  check(`${vpName}: composer name narrows the banner result`, both === beethovenQuartets, `${both} / ${beethovenQuartets}`);
  // 楽譜検索ページで同じ言葉を手で打っても、同じ件数
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  await page.fill("#score-q", "弦楽四重奏 ベートーヴェン");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  check(`${vpName}: typing the same words gives the same result`, (await resultCount()) === both && page.url().includes("topic=string-quartet"), `${page.url()} → ${await resultCount()}`);
  // 6 言語とも、バナーの名前を打つとバナーと同じ件数（いちばん食い違いやすかった 3 つ）
  if (vpName === "desktop") {
    for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
      for (const i of [2, 3, 7]) {
        await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
        const banner = page.locator("#score-topic-list button").nth(i);
        const [name, count] = (await banner.innerText()).split("\n").map((x) => x.trim()).filter(Boolean);
        await page.fill("#score-q", name.replace(/[\u200b\u00ad]/g, ""));
        await page.keyboard.press("Escape");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(300);
        check(`${lang} home: typing "${name}" equals the banner`, (await resultCount()) === Number((count.match(/\d+/) ?? [])[0]), `${count} → ${await resultCount()}`);
      }
      // バナー → 1 文字で、その編成の作曲家が先頭に出る
      await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
      await page.locator("#score-topic-list button.topic-string-quartet").click();
      await page.waitForTimeout(600);
      await page.keyboard.type(lang === "ja" ? "は" : "h");
      await page.waitForTimeout(200);
      const firstOption = await suggestions.locator('[role="option"]').first().innerText().catch(() => "none");
      check(`${lang} home: one letter after the banner suggests a composer first`, firstOption.includes(lang === "ja" ? "ハイドン" : "Haydn"), firstOption);
    }
  }

  // 講師の簡易検索 → 講師検索ページへ条件を引き継ぐ
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  await page.selectOption("#quick-category", "strings");
  await page.selectOption("#quick-pref", "13");
  await page.locator('form:has(#quick-category) button[type="submit"]').click();
  await page.waitForURL(/teachers/);
  await page.waitForTimeout(500);
  check(`${vpName}: quick search carries query`, page.url().includes("category=strings") && page.url().includes("pref=13"), page.url());
  const cards = await page.locator('section[aria-label="講師の検索結果"] article').count();
  check(`${vpName}: teacher results shown`, cards > 0, `cards=${cards}`);
  await shot(page, `${vpName}-ja-teachers`);

  // プロフィール
  await page.locator('section[aria-label="講師の検索結果"] article a').first().click();
  await page.waitForURL(/teachers\/profile/);
  await page.waitForTimeout(500);
  await shot(page, `${vpName}-ja-teacher-profile`);

  });
  await section("pages-and-forms", async () => {
  // ナビの全ページが表示できるか（直接アクセス）
  for (const path of ["scores", "bowing", "lessons", "recording", "performance", "community", "profile", "about", "contact", "legal/privacy", "services/music"]) {
    const res = await page.goto(`${base}/ja/${path}/`, { waitUntil: "networkidle" });
    check(`${vpName}: /ja/${path}/ loads`, res && res.status() === 200, String(res && res.status()));
  }
  for (const path of ["bowing", "lessons", "recording", "community", "profile", "services/music"]) {
    await page.goto(`${base}/ja/${path}/`, { waitUntil: "networkidle" });
    await shot(page, `${vpName}-ja-${path.replace("/", "-")}`);
  }
  // 演奏依頼の見積もりフォーム: 未入力では確認へ進まず、送信先が未設定なら「届いていない」と表示する
  await page.goto(`${base}/ja/performance/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-ja-performance`);
  await shot(page, `${vpName}-ja-performance-top`, false);
  // 入力 → 確認 → 完了 の進み具合（いまの段階に印）
  const stepAt = async () => (await page.locator('ol[aria-label="手続きの進み具合"] [aria-current="step"]').innerText()).replace(/\s+/g, "");
  check(`${vpName}: form stepper starts at input`, (await stepAt()).includes("入力"), await stepAt());
  await page.locator('form:has(#pd-name) button[type="submit"]').click();
  check(`${vpName}: performance form blocks empty submit`, (await page.locator("text=入力内容に不足があります").count()) > 0 && (await page.locator("h2", { hasText: "入力内容の確認" }).count()) === 0);
  await page.locator('label:has(input[name="schedule"][value="candidates"])').click();
  await page.fill("#pd-date-0", "2027-03-20");
  await page.locator('button', { hasText: "候補日を追加" }).click();
  await page.fill("#pd-date-1", "2027-03-27");
  await page.locator('label:has(input[name="budget"][value="100to200k"])').click();
  await page.locator('label:has(input[name="ensemble"][value="quartet"])').click();
  await page.fill("#pd-remarks", "表示確認用のテスト入力です。");
  await page.fill("#pd-name", "テスト");
  await page.fill("#pd-email", "test@example.com");
  await page.locator("#pd-consent").check();
  await page.locator('form:has(#pd-name) button[type="submit"]').click();
  await page.locator("h2", { hasText: "入力内容の確認" }).waitFor();
  await page.waitForTimeout(800); // スクロールと描画が終わるのを待つ
  check(`${vpName}: form stepper moves to review`, (await stepAt()).includes("確認"), await stepAt());
  await shot(page, `${vpName}-ja-performance-confirm`);
  await page.locator("button", { hasText: "無料で見積もりを依頼する" }).click();
  await page.locator("h2", { hasText: "オンライン送信は準備中です" }).waitFor();
  check(`${vpName}: performance form shows not-connected (no fake success)`, (await page.locator("h2", { hasText: "受け付けました" }).count()) === 0);
  check(`${vpName}: stepper does not claim done when not sent`, !(await stepAt()).includes("完了"), await stepAt());
  await page.waitForTimeout(800);
  await shot(page, `${vpName}-ja-performance-result`, false);

  // 一般のお問い合わせ: 未入力では確認へ進まない。事業紹介からは種類を選んだ状態で開く。送信先が未設定なら「届いていない」と表示する
  await page.goto(`${base}/ja/contact/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-ja-contact`);
  const contactOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vpName}: contact page has no horizontal overflow`, contactOverflow <= 0, String(contactOverflow));
  check(`${vpName}: contact form has no payment fields`, (await page.locator('main input[name="paymentMethod"]').count()) === 0 && (await page.locator("main").getByText("お支払い方法").count()) === 0);
  await page.locator('form:has(#ct-name) button[type="submit"]').click();
  check(`${vpName}: contact form blocks empty submit`, (await page.locator("text=入力内容に不足があります").count()) > 0 && (await page.locator("h2", { hasText: "入力内容の確認" }).count()) === 0);
  // 事業紹介（業務DX）のページの「お問い合わせ」から、種類を選んだ状態で開く（ホームページ制作のページは 2026-12-10 から見積もりフォームを持つため、業務DX で確かめる）
  await page.goto(`${base}/ja/business/dx/`, { waitUntil: "networkidle" });
  await page.locator("main a", { hasText: "お問い合わせ" }).click();
  await page.waitForURL(/contact\/\?topic=business/);
  await page.locator('input[name="topic"][value="business"]:checked').waitFor({ state: "attached" });
  check(`${vpName}: business consult preselects topic`, (await page.locator('input[name="topic"][value="business"]:checked').count()) === 1);
  await page.fill("#ct-message", "表示確認用のテスト入力です。");
  await page.fill("#ct-name", "テスト");
  await page.fill("#ct-email", "test@example.com");
  await page.locator("#ct-consent").check();
  await page.locator('form:has(#ct-name) button[type="submit"]').click();
  await page.locator("h2", { hasText: "入力内容の確認" }).waitFor();
  await page.waitForTimeout(800);
  await shot(page, `${vpName}-ja-contact-confirm`);
  await page.locator("button", { hasText: "この内容で送信する" }).click();
  await page.locator("h2", { hasText: "オンライン送信は準備中です" }).waitFor();
  check(`${vpName}: contact form shows not-connected (no fake success)`, (await page.locator("h2", { hasText: "受け付けました" }).count()) === 0);
  for (const lang of ["en", "de"]) {
    await page.goto(`${base}/${lang}/contact/`, { waitUntil: "networkidle" });
    check(`${vpName}: ${lang} contact form renders`, (await page.locator("#ct-message").count()) === 1);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: ${lang} contact page has no horizontal overflow`, o <= 0, String(o));
    await shot(page, `${vpName}-${lang}-contact`);
  }

  // 講師登録: 講師検索の近くに登録ボタン → 登録ページ
  await page.goto(`${base}/ja/teachers/`, { waitUntil: "networkidle" });
  await page.locator("a", { hasText: "講師として無料登録する" }).first().click();
  await page.waitForURL(/teachers\/register\//);
  check(`${vpName}: teacher register CTA links to register page`, page.url().includes("/ja/teachers/register/"), page.url());
  await page.waitForTimeout(300);
  await shot(page, `${vpName}-ja-teacher-register`);
  const registerOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vpName}: register page has no horizontal overflow`, registerOverflow <= 0, String(registerOverflow));
  check(`${vpName}: register form has no fee field`, (await page.locator("text=/料金を入力|レッスン料金（/").count()) === 0);
  await page.goto(`${base}/en/teachers/register/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-en-teacher-register`);
  await page.goto(`${base}/en/performance/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-en-performance`);

  await page.goto(`${base}/en/lessons/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-en-lessons`);
  await page.goto(`${base}/en/scores/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-en-scores`);
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-ja-scores`, false);
  });
  await section("share-list", async () => {
  // 楽譜リスト（/list/）：スクリプトを動かす前の HTML にも大見出しがあること（2026-12-14 の SEO 点検で h1 が無かった）
  for (const lang of ["ja", "en"]) {
    const res = await page.request.get(`${base}/${lang}/list/`);
    const html = await res.text();
    check(`${vpName}: ${lang} list page static HTML has h1`, /<h1[\s>]/.test(html), String(res.status()));
    await page.goto(`${base}/${lang}/list/`, { waitUntil: "networkidle" });
    check(`${vpName}: ${lang} list page shows one h1 after load`, (await page.locator("h1").count()) === 1);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: ${lang} list page has no horizontal overflow`, o <= 0, String(o));
    await shot(page, `${vpName}-${lang}-list`);
  }
  });
  // 次の filters は日本語の楽譜検索のページから始まる前提なので、楽譜リストから戻しておく
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  await section("filters", async () => {
  // 2026-12-24: 絞り込みの欄はやめ、条件はすべて検索欄に並べる（docs/decisions/0032）
  check(`${vpName}: the filter panel is gone`, (await page.locator("#score-filters").count()) === 0);
  check(`${vpName}: library browse sections folded`, (await page.locator("details:has(h2#by-composer)").evaluate((d) => !d.open)) === true);
  check(`${vpName}: scores page has 1 AdSense slot at the bottom`, (await page.locator('[data-ad-slot-preview="scores-search-bottom"], aside[aria-label="広告"]').count()) === 1);
  // 前からある絞り込みつきのリンクは、条件が検索欄のチップになって開く
  await page.goto(`${base}/ja/scores/?inst=viola&fmt=string-quartet`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const facetUrl = page.url();
  const facetText = await page.locator("#score-result-count").innerText();
  const facetCount = Number((facetText.match(/(\d+)/) ?? [])[1]);
  check(`${vpName}: score facets (viola × string quartet)`, (await chipsOf("score-q")).join("|") === "弦楽四重奏|ヴィオラ" && facetCount > 0, `${facetUrl} → ${facetCount} ${(await chipsOf("score-q")).join("|")}`);
  const scoresOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vpName}: scores page has no horizontal overflow`, scoresOverflow <= 0, String(scoresOverflow));
  await shot(page, `${vpName}-ja-scores-facets`, false);

  // 2026-12-24: 編成から選ぶ入口（色つきの写真バナー。docs/decisions/0027）
  {
    // 6 言語とも、名前が枠からはみ出さないか（ドイツ語・フランス語が長い）
    for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
      await page.goto(`${base}/${lang}/scores/`, { waitUntil: "networkidle" });
      const topics = page.locator('section[aria-labelledby="score-topics"]');
      const over = await topics.locator("button").evaluateAll((bs) =>
        bs.filter((b) => {
          const r = b.getBoundingClientRect();
          return [...b.querySelectorAll("span")].some((x) => { const q = x.getBoundingClientRect(); return q.left < r.left || q.right > r.right + 1 || q.top < r.top || q.bottom > r.bottom + 1 || x.scrollWidth > x.clientWidth + 1; });
        }).map((b) => b.innerText.replace(/\s+/g, " ")));
      check(`${vpName}: ${lang} score topics fit in 9 banners`, (await topics.locator("button").count()) === 9 && over.length === 0, over.join(" / "));
      await topics.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "end" }));
      await topics.screenshot({ path: `${outDir}/${vpName}-${lang}-scores-topics.png` });
    }
    if (vpName === "mobile") {
      // いちばん狭いスマホ（幅 320px）でも、名前が枠に収まる
      const size = page.viewportSize();
      await page.setViewportSize({ width: 320, height: 640 });
      for (const lang of ["ja", "de"]) {
        await page.goto(`${base}/${lang}/scores/`, { waitUntil: "networkidle" });
        const topics = page.locator('section[aria-labelledby="score-topics"]');
        const over = await topics.locator("button").evaluateAll((bs) => bs.filter((b) => [...b.querySelectorAll("span")].some((x) => { const q = x.getBoundingClientRect(), r = b.getBoundingClientRect(); return q.left < r.left || q.right > r.right + 1 || q.top < r.top || q.bottom > r.bottom + 1; })).map((b) => b.innerText.replace(/\s+/g, " ")));
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${vpName}: ${lang} score topics fit at 320px`, over.length === 0 && wide <= 0, `${over.join(" / ")} ${wide}`);
        await topics.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "end" }));
        await topics.screenshot({ path: `${outDir}/320-${lang}-scores-topics.png` });
      }
      if (size) await page.setViewportSize(size);
    }
    await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
    const cello = page.locator('section[aria-labelledby="score-topics"] button', { hasText: "チェロ曲" });
    const expected = Number(((await cello.innerText()).match(/(\d+)作品/) ?? [])[1]);
    await cello.click();
    await page.waitForTimeout(1200);
    const text = await page.locator("#score-result-count").innerText();
    check(`${vpName}: topic banner puts its name in the search box and filters`, (await chipsOf("score-q")).join("|") === "チェロ曲" && page.url().includes("topic=cello") && expected > 0 && text.includes(`現在 ${expected} 作品`), `${page.url()} ${expected} → ${text}`);
    // 押した後は、検索欄（入った言葉）とそのすぐ下の結果が、上の帯に隠れずに一緒に見える
    const pos = await page.evaluate(() => ["header", "#score-q", "#score-result-count"].map((q, i) => { const r = document.querySelector(q).getBoundingClientRect(); return i === 0 ? r.bottom : r.top; }));
    check(`${vpName}: search box and results are both in view after the banner`, pos[1] >= pos[0] && pos[2] > pos[1] && pos[2] < (page.viewportSize()?.height ?? 800) * 0.6, pos.join(" / "));
    await shot(page, `${vpName}-ja-scores-topic-cello`, false);
    // バナーは見出しだけに畳まれる。開くと別の編成に替えられる
    const fold = page.locator("button#score-topics");
    check(`${vpName}: banners are folded while searching`, (await fold.getAttribute("aria-expanded")) === "false" && !(await page.locator("#score-topic-list").isVisible()));
    await fold.click();
    await page.waitForTimeout(200);
    check(`${vpName}: the pressed banner is marked`, (await cello.getAttribute("aria-pressed")) === "true");
    await page.locator('section[aria-labelledby="score-topics"]').screenshot({ path: `${outDir}/${vpName}-ja-scores-topics-selected.png` });
    await page.locator("#score-topic-list button", { hasText: "ピアノ曲" }).click();
    await page.waitForTimeout(900);
    check(`${vpName}: another banner replaces the word`, (await chipsOf("score-q")).join("|") === "ピアノ曲" && page.url().includes("topic=piano"), (await chipsOf("score-q")).join("|"));
    // 探した文字を消すと、チップが残っていても結果に効く
    await page.fill("#score-q", "ショパン");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const chopin = await resultCount();
    await page.fill("#score-q", "");
    await page.waitForTimeout(300);
    check(`${vpName}: clearing the typed word widens the results at once`, chopin < (await resultCount()) && !page.url().includes("q=") && page.url().includes("topic=piano"), `${chopin} → ${await resultCount()} ${page.url()}`);
    // 検索欄の × で外すと、バナーに戻る
    await page.locator("#score-q-chips li button").first().click();
    await page.waitForTimeout(300);
    check(`${vpName}: removing the word brings the banners back`, !page.url().includes("topic=") && (await page.locator("#score-topic-list").isVisible()), page.url());
    // 打ちかけの文字が何にも当たらないときは、バナーだけで探す
    // （候補が無いので Esc は押さない。押すとブラウザが文字ごと消し、開いた候補の一覧がバナーに重なる）
    await page.fill("#score-q", "げんがく");
    await cello.click();
    await page.waitForTimeout(900);
    check(`${vpName}: half-typed text does not empty the banner result`, (await resultCount()) === expected && (await chipsOf("score-q")).join("|") === "チェロ曲", String(await resultCount()));
    // 条件として読まれる言葉（人数）が打ちかけでも同じ
    await page.fill("#score-q", "2人");
    await page.keyboard.press("Escape");
    await fold.click();
    await page.locator("#score-topic-list button", { hasText: "弦楽四重奏" }).click();
    await page.waitForTimeout(900);
    check(`${vpName}: a half-typed condition does not empty the banner result`, (await resultCount()) > 100 && (await chipsOf("score-q")).join("|") === "弦楽四重奏", String(await resultCount()));
    // 上の「楽譜を探す」を押すと、検索も最初の状態に戻る
    await page.locator('nav[aria-label="STRAURAのページ"] a', { hasText: "楽譜を探す" }).click();
    await page.waitForTimeout(900);
    check(`${vpName}: the page link resets the search`, !page.url().includes("?") && (await chipsOf("score-q")).length === 0 && (await resultCount()) > 100, `${page.url()} ${await resultCount()}`);
    // 条件つきで開いたときは、バナーの下にある結果まで送る
    await page.goto(`${base}/ja/scores/?q=${encodeURIComponent("バッハ")}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const at = await page.evaluate(() => { const r = document.querySelector("#score-result-count").getBoundingClientRect(); return [document.querySelector("header").getBoundingClientRect().bottom, r.top, window.innerHeight]; });
    check(`${vpName}: opening with a query shows the results first`, at[1] >= at[0] && at[1] < at[2] * 0.6, at.join(" / "));
    await shot(page, `${vpName}-ja-scores-open-with-query`, false);
    await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
    check(`${vpName}: opening without a query stays at the top`, (await page.evaluate(() => window.scrollY)) === 0);
  }

  // 2026-11-29: 件数の表示（総数の併記）・選択中の条件の個別解除・人数と編成の連動・0 件の案内・全件へ戻る・先頭へ戻る
  {
    await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
    const initial = await page.locator("#score-result-count").innerText();
    const all = Number((initial.match(/全\s*(\d+)/) ?? [])[1]);
    check(`${vpName}: scores initial shows all works`, all > 100 && !initial.includes("表示中"), initial);
    // 前は絞り込みの欄で選んでいた条件を、検索欄に打つ（「2人」「バロック」）
    const type = async (q) => {
      await page.fill("#score-q", q);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(400);
    };
    await type("4人");
    const four = await page.locator("#score-result-count").innerText();
    check(`${vpName}: filtered count states total`, new RegExp(`現在\\s*\\d+\\s*作品を表示中（全\\s*${all}\\s*作品）`).test(four) && page.url().includes("players=4"), four);
    await type("バロック");
    check(`${vpName}: typed conditions line up in the search box`, (await chipsOf("score-q")).join("|") === "バロック|演奏人数: 4人" && page.url().includes("era=baroque"), `${(await chipsOf("score-q")).join("|")} ${page.url()}`);
    await shot(page, `${vpName}-ja-scores-active-filters`, false);
    await page.locator("#score-q-chips li button").first().click(); // 1 つだけ外す
    await page.waitForTimeout(200);
    check(`${vpName}: removing one condition keeps the other`, page.url().includes("players=4") && !page.url().includes("era="), page.url());
    await page.locator('input[type="search"]').first().fill("zzzzzzzz");
    await page.keyboard.press("Enter"); // 文字は Enter で検索する（2026-12-01 確定仕様）
    await page.waitForTimeout(300);
    const emptyVisible = await page.locator("text=条件に一致する楽譜がありません。").isVisible();
    check(`${vpName}: zero results guidance`, emptyVisible);
    await shot(page, `${vpName}-ja-scores-empty`, false);
    await page.locator("button", { hasText: "すべての楽譜を表示" }).click();
    await page.waitForTimeout(300);
    const back = await page.locator("#score-result-count").innerText();
    check(`${vpName}: show all resets to all works`, back.includes(`全 ${all} 作品`) && !back.includes("表示中") && !page.url().includes("?"), `${back} ${page.url()}`);
    // 先頭へ戻るボタン: 下までスクロールすると出て、押すと先頭へ
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    const topBtn = page.locator('button[aria-label="ページの先頭へ戻る"]');
    check(`${vpName}: back-to-top appears after scrolling`, await topBtn.isVisible());
    await shot(page, `${vpName}-ja-scores-back-to-top`, false);
    await topBtn.click();
    await page.waitForFunction(() => window.scrollY < 5, null, { timeout: 4000 }).catch(() => {});
    check(`${vpName}: back-to-top scrolls to top`, (await page.evaluate(() => window.scrollY)) < 5, String(await page.evaluate(() => window.scrollY)));
  }

  });
  await section("lessons", async () => {
  // レッスンの予約（カレンダーで最大 5 日・初期値 10:00〜22:00・時間帯は縦ホイールのシート・確認画面）と生徒登録
  // 2026-12-01: 氏名・確認コードの未入力・形式違いは、入力欄の近くに同じメッセージ（ページは移らない・入力は消さない）
  {
    const IDENTITY = "氏名または電話番号の確認コードが正しくありません。入力内容をご確認ください。";
    await page.goto(`${base}/ja/lessons/book/`, { waitUntil: "networkidle" });
    check(`${vpName}: booking labels say full name or kana, middle 4 digits`, (await page.locator('label[for="book-name"]').innerText()).includes("ふりがな") && (await page.locator('label[for="book-digits"]').innerText()).includes("中 4 桁"));
    // 今月の選べる日と翌月の日を合わせて 6 日押す → 選ばれるのは 5 日まで（月をまたいでも数える）
    let clicked = 0;
    for (let month = 0; month < 2 && clicked < 6; month++) {
      const days = page.locator('form fieldset button[aria-pressed="false"]:not([disabled])');
      const n = await days.count();
      for (let i = 0; i < n && clicked < 6; i++) {
        await page.locator('form fieldset button[aria-pressed="false"]:not([disabled])').first().click();
        clicked++;
      }
      if (clicked < 6) await page.locator('form fieldset button[aria-label="次の月"]').click();
    }
    const selectedText = await page.locator("form fieldset p[aria-live]").first().innerText();
    check(`${vpName}: lesson booking allows up to 5 dates`, clicked === 6 && selectedText.startsWith("5 / 5") && selectedText.includes("5 日まで"), `${clicked} clicked: ${selectedText}`);
    const rangeBtn = page.locator("form ul li button", { hasText: "〜" }).first();
    check(`${vpName}: lesson booking default range is 10:00〜22:00`, (await rangeBtn.innerText()).includes("10:00〜22:00"), await rangeBtn.innerText());
    // 未入力のまま確認 → 氏名・確認コードの近くにメッセージ。確認の画面へは進まない
    const urlBefore = page.url();
    await page.locator("form button[type=submit]").click();
    await page.waitForTimeout(200);
    const idErr = page.locator("#book-identity-error");
    check(`${vpName}: empty name/code shows the identity message near the fields`, (await idErr.isVisible()) && (await idErr.innerText()).trim() === IDENTITY && !(await page.locator("text=入力内容の確認").isVisible()) && page.url() === urlBefore);
    // 確認コードが 3 桁 → 同じメッセージ。入力した氏名は消えない
    await page.locator("#book-name").fill("テスト 花子");
    await page.locator("#book-digits").fill("123");
    await page.locator("form button[type=submit]").click();
    await page.waitForTimeout(200);
    check(`${vpName}: 3-digit code shows the identity message and keeps input`, (await idErr.isVisible()) && (await page.locator("#book-name").inputValue()) === "テスト 花子" && (await page.locator("#book-name").getAttribute("aria-invalid")) === "true");
    await shot(page, `${vpName}-ja-lesson-book-identity-error`, false);
    // 時間帯のシート: 開始・終了の縦ホイール（サイト共通の部品）。開始を 1 つ下へ → 決定 → 10:30〜22:00
    await rangeBtn.scrollIntoViewIfNeeded();
    const yBefore = await page.evaluate(() => window.scrollY);
    await rangeBtn.click();
    const sheet = page.locator("dialog[open]");
    await sheet.waitFor();
    const rowH = await page.locator("#range-start [role=option]").first().evaluate((el) => Math.round(el.getBoundingClientRect().height));
    check(`${vpName}: range sheet has start/end wheels (44px rows)`, (await page.locator("#range-start").count()) === 1 && (await page.locator("#range-end").count()) === 1 && rowH === 44, String(rowH));
    if (vpName === "mobile") {
      const r = await sheet.evaluate((el) => { const b = el.getBoundingClientRect(); return { bottom: Math.round(b.bottom), top: Math.round(b.top), width: Math.round(b.width) }; });
      check("mobile: range sheet sits at the bottom and fits the screen", r.bottom === 844 && r.top >= 0 && r.width === 390, JSON.stringify(r));
    }
    // 開いたとき、今の値（10:00〜22:00）がそれぞれ真ん中に選ばれて見えている
    const centered = async (sel) =>
      page.locator(sel).evaluate((el) => {
        const o = el.querySelector('[aria-selected="true"]');
        if (!o) return "none";
        const a = el.getBoundingClientRect();
        const b = o.getBoundingClientRect();
        return Math.abs(b.top + b.height / 2 - (a.top + a.height / 2)) <= 4 ? o.textContent : `off:${o.textContent}`;
      });
    await page.waitForTimeout(300);
    check(`${vpName}: range sheet opens at the current values`, (await centered("#range-start")) === "10:00" && (await centered("#range-end")) === "22:00", `${await centered("#range-start")} / ${await centered("#range-end")}`);
    await shot(page, `${vpName}-ja-lesson-book-range-sheet`, false);
    await page.locator("#range-start").focus();
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(300);
    await sheet.locator("button", { hasText: "決定" }).click();
    await page.waitForTimeout(200);
    check(`${vpName}: range wheel changes the start`, (await rangeBtn.innerText()).includes("10:30〜22:00"), await rangeBtn.innerText());
    check(`${vpName}: choosing in the sheet does not scroll the page`, Math.abs((await page.evaluate(() => window.scrollY)) - yBefore) <= 2, `${yBefore} → ${await page.evaluate(() => window.scrollY)}`);
    await page.locator("#book-digits").fill("1234");
    check(`${vpName}: editing the code clears the identity message`, !(await idErr.isVisible()));
    await shot(page, `${vpName}-ja-lesson-book`);
    await page.locator("form button[type=submit]").click();
    await page.locator("text=入力内容の確認").waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: lesson booking shows a confirmation step`, await page.locator("text=入力内容の確認").isVisible());
    await shot(page, `${vpName}-ja-lesson-book-confirm`, false);
    await page.goto(`${base}/ja/lessons/register/`, { waitUntil: "networkidle" });
    check(`${vpName}: registration asks for furigana`, (await page.locator("#reg-kana").count()) === 1);
    check(`${vpName}: registration asks new or current student`, (await page.locator('input[name="reg-type"]').count()) === 2);
    await shot(page, `${vpName}-ja-lesson-register`);
    // 受付が希望日なしの登録を断ったとき（2026-12-22）の案内。確認用ビルドは送信先を持たないので、
    // 管理画面の案内と同じ仕組み（iframe の中のフォーム → 親が結果を返す）で「no_dates」を返させて表示を撮る（送信しない）
    for (const [lang, title, submitLabel, expected] of [
      ["ja", "入力内容の確認", "登録を申請する", "レッスンの希望日が入っていません"],
      ["en", "Please check your details", "Submit registration", "No preferred lesson dates were included"],
    ]) {
      await page.goto(`${base}/${lang}/lessons/`, { waitUntil: "networkidle" });
      await page.evaluate((src) => {
        document.body.innerHTML = `<iframe id="reg-frame" src="${src}" style="display:block;width:100%;height:3000px;border:0"></iframe>`;
        window.addEventListener("message", (e) => {
          if (e.data?.type === "sonaria-tour-send") e.source.postMessage({ type: "sonaria-tour-result", id: e.data.id, result: "no_dates" }, location.origin);
        });
      }, `${base}/${lang}/lessons/register/?tour=1`);
      const fr = page.frameLocator("#reg-frame");
      await fr.locator("#reg-name").waitFor();
      await fr.locator("#reg-name").fill(lang === "ja" ? "テスト 花子" : "Test Hanako");
      await fr.locator("#reg-kana").fill("てすと はなこ");
      await fr.locator("#reg-email").fill("test@example.com");
      await fr.locator("#reg-phone").fill("090-0000-1234");
      await fr.locator('input[name="reg-type"]').first().check();
      await fr.locator('form fieldset button[aria-pressed="false"]:not([disabled])').first().click();
      await fr.locator('form input[type="checkbox"]').last().check();
      await fr.locator("form button[type=submit]").click();
      await fr.locator("h2", { hasText: title }).waitFor({ timeout: 5000 }).catch(() => {});
      await fr.locator("button", { hasText: submitLabel }).click();
      const alert = fr.locator('[role="alert"]', { hasText: expected });
      await alert.waitFor({ timeout: 5000 }).catch(() => {});
      check(`${vpName}: ${lang} registration without dates shows what is missing`, await alert.isVisible());
      const card = fr.locator("h2", { hasText: title }).locator("..");
      if (await card.isVisible()) await card.screenshot({ path: `${outDir}/${vpName}-${lang}-lesson-register-no-dates.png` });
    }
    const res = await page.goto(`${base}/en/lessons/book/`, { waitUntil: "networkidle" });
    check(`${vpName}: /en/lessons/book/ loads`, res && res.status() === 200, String(res && res.status()));
  }

  });
  // 予約の管理ページ（確定のメールのリンクから開く。2026-12-21）。確認用ビルドだけの見本（?t=demo など）で表示する（送信しない）
  await section("lesson-manage", async () => {
    const manage = `${base}/ja/lessons/manage/`;
    const openManage = async (q = "") => {
      await page.goto("about:blank");
      await page.goto(`${manage}${q}`, { waitUntil: "networkidle" });
    };
    await openManage("?t=demo");
    await page.locator("button", { hasText: "日を変えたい" }).waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: lesson manage removes the key from the address bar`, !page.url().includes("?t="), page.url());
    check(`${vpName}: lesson manage is noindex/nofollow and sends no referrer`, (await page.locator('meta[name="robots"][content*="noindex"][content*="nofollow"]').count()) >= 1 && (await page.locator('meta[name="referrer"][content="no-referrer"]').count()) === 1);
    check(`${vpName}: lesson manage loads no analytics tag`, (await page.locator('script[src*="googletagmanager"]').count()) === 0);
    check(`${vpName}: lesson manage shows the lesson and both actions`, (await page.locator("dd", { hasText: "ヴァイオリンレッスン（60分）" }).count()) === 1 && (await page.locator("button", { hasText: "日を変えたい（希望日を出し直す）" }).count()) === 1 && (await page.locator("button", { hasText: /^キャンセルする$/ }).count()) === 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: lesson manage has no horizontal overflow`, overflow <= 0, String(overflow));
    await shot(page, `${vpName}-ja-lesson-manage`);
    // キャンセルは確かめの一段を挟む（前日までは 1 回分として扱わない）
    await page.locator("button", { hasText: /^キャンセルする$/ }).click();
    check(`${vpName}: lesson manage asks before cancelling`, (await page.getByText("このレッスンをキャンセルしますか？").count()) === 1 && (await page.getByText("前日までのキャンセルのため").count()) === 1);
    await page.locator("button", { hasText: "やめる" }).click();
    // 希望日の出し直し（予約フォームと同じカレンダー）→ 送ると「受け取りました」
    await page.locator("button", { hasText: "日を変えたい" }).click();
    await page.locator("text=新しい希望日").waitFor({ timeout: 5000 }).catch(() => {});
    await page.locator("button", { hasText: "希望日を送る" }).click();
    check(`${vpName}: lesson manage requires a preferred date`, (await page.locator('[role="alert"]', { hasText: "入力内容を確認してください" }).count()) >= 1);
    await page.locator('fieldset button[aria-pressed="false"]:not([disabled])').first().click().catch(() => {});
    await shot(page, `${vpName}-ja-lesson-manage-change`);
    await page.locator("button", { hasText: "希望日を送る" }).click();
    await page.locator("text=新しい日時が決まったらメールでお知らせします。").waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: lesson manage change is received`, (await page.getByText("新しい日時が決まったらメールでお知らせします。").count()) === 1);
    // レッスンの日: 変更はできず、キャンセルだけ。キャンセルの確かめに「当日のキャンセルは1回分として扱います」
    await openManage("?t=demo-today");
    await page.locator("button", { hasText: /^キャンセルする$/ }).waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: lesson day offers only cancelling`, (await page.locator("button", { hasText: "日を変えたい" }).count()) === 0);
    await page.locator("button", { hasText: /^キャンセルする$/ }).click();
    check(`${vpName}: lesson day cancel warns it counts as one lesson`, (await page.getByText("当日のキャンセルは1回分として扱います。").count()) === 1);
    await shot(page, `${vpName}-ja-lesson-manage-today`, false);
    await page.locator('[role="group"] button', { hasText: /^キャンセルする$/ }).click();
    await page.locator("text=キャンセルを受け付けました").waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: lesson day cancel is received and counted`, (await page.getByText("キャンセルを受け付けました").count()) >= 1 && (await page.getByText("当日のキャンセルのため、1回分として扱います。").count()) === 1);
    // 管理人からの日程変更の提案（2026-12-24）: 候補を第1候補から出す → 選ぶ → 決まる。埋まった候補は選べない
    await openManage("?t=demo-offer");
    await page.locator("text=レッスン日程変更のご相談").first().waitFor({ timeout: 5000 }).catch(() => {});
    const offerRadios = page.locator('input[name="offer-option"]');
    check(`${vpName}: offer lists the choices from the first, taken ones disabled`, (await offerRadios.count()) === 4 && (await page.locator("label", { hasText: "第1候補" }).count()) === 1 && (await offerRadios.nth(2).isDisabled()) && (await page.getByText("ほかの予定が入りました").count()) === 1);
    const offerOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: offer has no horizontal overflow`, offerOverflow <= 0, String(offerOverflow));
    await page.locator("button", { hasText: "この日時に決める" }).click();
    check(`${vpName}: offer asks to choose first`, (await page.locator('[role="alert"]', { hasText: "候補を1つ選んでください" }).count()) === 1);
    await page.locator("label", { hasText: "第2候補" }).click();
    await shot(page, `${vpName}-ja-lesson-manage-offer`);
    // どれも合わない → 希望日の出し直し（戻ると候補に戻る）
    await page.locator("button", { hasText: "どれも合わない" }).click();
    check(`${vpName}: none of the choices leads to sending preferred dates`, (await page.locator("h2", { hasText: "新しい希望日" }).count()) === 1);
    await page.locator("button", { hasText: /^戻る$/ }).click();
    await page.locator("label", { hasText: "第2候補" }).click();
    await page.locator("button", { hasText: "この日時に決める" }).click();
    await page.locator("text=新しい日時に決まりました").waitFor({ timeout: 5000 }).catch(() => {});
    check(`${vpName}: choosing a time settles it`, (await page.getByText("新しい日時に決まりました").count()) === 1 && (await page.locator('[role="status"]', { hasText: "18:00〜19:00" }).count()) === 1);
    // メールの送信元が未設定の間（見本も同じ）は、届かないメールを約束しない
    check(`${vpName}: settled page does not promise an email`, (await page.locator('[role="status"]', { hasText: "日時を控えておいてください" }).count()) === 1 && (await page.locator('[role="status"]', { hasText: "メール" }).count()) === 0);
    await page.waitForTimeout(600);
    // 決まったあとの見出しが、画面の上やメニューに隠れない
    const doneTop = await page.locator("h2", { hasText: "新しい日時に決まりました" }).evaluate((h) => { const r = h.getBoundingClientRect(); return document.elementFromPoint(r.left + 5, r.top + r.height / 2) === h ? r.top : -1; });
    check(`${vpName}: the settled heading is visible`, doneTop >= 0 && doneTop < 700, String(doneTop));
    await shot(page, `${vpName}-ja-lesson-manage-offer-done`, false);
    await openManage("?t=demo-withdrawn");
    check(`${vpName}: withdrawn offer says the booking stays`, (await page.getByText("取り下げになりました").count()) === 1);
    // 変更の依頼が回答待ち・取り消し済み・終わったレッスン・日程を変更したもの・リンクの間違い・リンク無し
    await openManage("?t=demo-pending");
    check(`${vpName}: lesson manage shows a pending change`, (await page.getByText("日程の変更のご希望を受け付けています").count()) === 1);
    await openManage("?t=demo-cancelled");
    check(`${vpName}: cancelled lesson says so`, (await page.getByText("このレッスンはキャンセル済みです。").count()) === 1 && (await page.locator("button", { hasText: "キャンセルする" }).count()) === 0);
    await openManage("?t=demo-past");
    check(`${vpName}: past lesson says so`, (await page.getByText("このレッスンは終わっています。").count()) === 1);
    await openManage("?t=demo-replaced");
    check(`${vpName}: replaced lesson points to the new email`, (await page.getByText("このレッスンは日程を変更しました。").count()) === 1);
    await openManage("?t=bad");
    check(`${vpName}: lesson manage with a bad link says so`, (await page.getByText("リンクが正しくないか").count()) === 1);
    await page.evaluate(() => sessionStorage.clear());
    await openManage();
    check(`${vpName}: lesson manage without a link explains how to open it`, (await page.getByText("メールにあるリンクから開いてください").count()) === 1);
    const en = await page.goto(`${base}/en/lessons/manage/`, { waitUntil: "networkidle" });
    check(`${vpName}: /en/lessons/manage/ loads`, en && en.status() === 200, String(en && en.status()));
  });
  await section("page-heroes", async () => {
  // 上部メニューの全ページの見出しの寸法（ホーム以外）。画像の高さ・タイトルの文字の大きさ・本文の幅がそろっているか
  {
    const rows = [];
    for (const path of ["scores", "teachers", "bowing", "lessons", "recording", "performance", "community", "profile"]) {
      for (const lang of ["ja", "en"]) {
        await page.goto(`${base}/${lang}/${path}/`, { waitUntil: "networkidle" });
        const m = await page.evaluate(() => {
          const h1 = document.querySelector("main h1");
          const img = document.querySelector("main img");
          const card = img?.closest("div.rounded-card, article.rounded-card") ?? img;
          const r = (el) => (el ? el.getBoundingClientRect() : null);
          return { h1: h1 ? getComputedStyle(h1).fontSize : null, imgH: Math.round(r(img)?.height ?? -1), cardW: Math.round(r(card)?.width ?? -1), top: Math.round((r(card)?.top ?? -1) + window.scrollY) };
        });
        rows.push({ page: `${lang}/${path}`, ...m });
        if (lang === "ja") await shot(page, `${vpName}-nav-${path}`, false);
      }
    }
    console.log(`${vpName} header metrics:\n` + rows.map((r) => `  ${r.page.padEnd(16)} h1=${r.h1} imgH=${r.imgH} cardW=${r.cardW} top=${r.top}`).join("\n"));
    const std = rows.filter((r) => !r.page.endsWith("/community")); // 弦楽コミュニティは文字入りのバナーのため高さが違う（意図した例外）
    const same = (k) => new Set(std.map((r) => r[k])).size === 1;
    check(`${vpName}: page title size is the same on all nav pages`, same("h1"), JSON.stringify([...new Set(std.map((r) => r.h1))]));
    check(`${vpName}: header image height is the same on all nav pages`, same("imgH"), JSON.stringify([...new Set(std.map((r) => r.imgH))]));
    check(`${vpName}: header width is the same on all nav pages`, same("cardW"), JSON.stringify([...new Set(std.map((r) => r.cardW))]));
    check(`${vpName}: header top spacing is the same on all nav pages`, same("top"), JSON.stringify([...new Set(std.map((r) => r.top))]));
  }

  });
  // 管理人ブログ（docs/decisions/0038）。一覧・記事・月ごとの一覧と、管理人・レッスンのページの入口
  await section("blog", async () => {
    await page.goto(`${base}/ja/blog/`, { waitUntil: "networkidle" });
    const month = page.locator('main a[href*="/ja/blog/archive/"]').first();
    const monthHref = await month.getAttribute("href");
    const postHref = await page.locator('main section[aria-labelledby="blog-latest"] a').first().getAttribute("href");
    const root = new URL(base).origin; // href はプレビューのサブパスを含む
    for (const [name, url] of [["index", `${base}/ja/blog/`], ["post", `${root}${postHref}`], ["month", `${root}${monthHref}`]]) {
      await page.goto(url, { waitUntil: "networkidle" });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${vpName}: blog ${name} has a title and no horizontal overflow`, over <= 0 && (await page.locator("main h1").count()) === 1, String(over));
      await shot(page, `${vpName}-ja-blog-${name}`);
    }
    for (const p of ["about", "lessons"]) {
      await page.goto(`${base}/ja/${p}/`, { waitUntil: "networkidle" });
      const teaser = page.locator('section[aria-labelledby="blog-teaser"]');
      check(`${vpName}: ${p} links to the blog`, (await teaser.locator('a[href$="/ja/blog/"]').count()) === 1);
      await page.goto(`${base}/en/${p}/`, { waitUntil: "networkidle" });
      check(`${vpName}: en ${p} has no blog link`, (await page.locator('a[href*="/blog/"]').count()) === 0);
    }
  });

  await section("music-services", async () => {
    // 音楽サービスのまとめ（2026-12-14 運営者の指示）: 4つのカードに写真。上部メニューの「STRAURA」に「Open」が付かない
    await page.goto(`${base}/ja/services/music/`, { waitUntil: "networkidle" });
    // 写真を全部読み込ませてから数える（要素があるだけでは、読み込まれて写っているか分からない）
    const imgs = page.locator("main li img");
    for (let k = 0; k < (await imgs.count()); k++) await imgs.nth(k).scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll("main li img")].every((im) => im.complete && im.naturalWidth > 0), null, { timeout: 10000 }).catch(() => {});
    const loaded = await imgs.evaluateAll((els) => els.filter((im) => im.complete && im.naturalWidth > 0).length);
    check(`${vpName}: music services cards have loaded photos`, loaded === 4, String(loaded));
    const navText = await page.locator("nav[aria-label] ul").first().innerText();
    check(`${vpName}: nav label has no "Open"`, !/Open/.test(navText), navText.replace(/\s+/g, " "));
    const msOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: music services has no horizontal overflow`, msOverflow <= 0, String(msOverflow));
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, `${vpName}-ja-music-services`);
  });
  await section("library", async () => {
  // 独語の作品ページの表（2026-12-14 claude-hub #8）: 見出しが値に重ならない・調が独語の書き方（F-Dur）
  {
    await page.goto(`${base}/de/scores/beethoven-violin-sonata-5/`, { waitUntil: "networkidle" });
    const facts = page.locator("dl").filter({ has: page.locator("dt", { hasText: "Tonart" }) }).first();
    const overflow = await facts.locator("dt").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    check(`${vpName}: de work facts headings do not overflow`, overflow.length === 0, overflow.join(" / "));
    const keyText = (await facts.locator("div", { has: page.locator("dt", { hasText: "Tonart" }) }).locator("dd").innerText()).trim();
    check(`${vpName}: de work key in German`, keyText === "F-Dur", keyText);
    await facts.scrollIntoViewIfNeeded();
    await shot(page, `${vpName}-de-work-facts`, false);
  }
  // 楽譜ライブラリ（カタログの作品ページ・作曲家ページ）
  for (const [path, name] of [["ja/scores/beethoven-violin-sonata-5", "ja-work"], ["ja/scores/tchaikovsky-serenade-for-strings", "ja-work-strings"], ["ja/composers/beethoven", "ja-composer"], ["ja/composers", "ja-composers"], ["ja/scores/category/string-quartet", "ja-category"], ["ja/scores/haydn-string-quartets-op20", "ja-work-haydn-op20"]]) {
    const res = await page.goto(`${base}/${path}/`, { waitUntil: "networkidle" });
    check(`${vpName}: /${path}/ loads`, res && res.status() === 200, String(res && res.status()));
    await shot(page, `${vpName}-${name}`);
  }
  // プレビュー環境では PDF をリリースの添付ファイルから取得する（ダウンロードのリンクが外部 URL になる）
  await page.goto(`${base}/ja/scores/beethoven-violin-sonata-5/`, { waitUntil: "networkidle" });
  // #223 からダウンロードのリンクは download 属性が無く、別のタブで開く（target=_blank）。紺のボタンがダウンロード（白地は「開く」）
  const dl = await page.locator(DOWNLOAD_SEL).first().getAttribute("href");
  check(`${vpName}: PDF download points to release asset`, Boolean(dl && dl.includes("/releases/download/scores-v1/")), String(dl));
  // Amazon の広告枠: ページ最下部の 1 枠だけ（運営者の指示 2026-11-27）。トラッキング ID と rel="sponsored"、関連作品より後
  const adSel = 'aside#amazon-search, aside[aria-labelledby="amazon-search"], aside[aria-labelledby="amazon-banner"], aside[aria-labelledby="amazon-related"]';
  const adCount = await page.locator(adSel).count();
  const adHref = await page.locator(`${adSel}`).first().locator("a").first().getAttribute("href");
  const adRel = await page.locator(`${adSel}`).first().locator("a").first().getAttribute("rel");
  check(`${vpName}: work page has exactly 1 Amazon slot`, adCount === 1, String(adCount));
  check(`${vpName}: Amazon link has tag and sponsored rel`, Boolean(adHref && adHref.includes("tag=mukkoo-22") && adRel && adRel.includes("sponsored")), `${adHref} ${adRel}`);
  const order = await page.evaluate(([sel, dlSel]) => {
    const dl = document.querySelector(dlSel);
    const ad = document.querySelector(sel);
    const related = document.querySelector("#related");
    const afterDl = dl && ad ? Boolean(dl.compareDocumentPosition(ad) & Node.DOCUMENT_POSITION_FOLLOWING) : false;
    const afterRelated = related && ad ? Boolean(related.compareDocumentPosition(ad) & Node.DOCUMENT_POSITION_FOLLOWING) : true;
    return afterDl && afterRelated;
  }, [adSel, DOWNLOAD_SEL]);
  check(`${vpName}: Amazon slot is at the bottom (after downloads and related works)`, order);
  await page.locator(adSel).first().scrollIntoViewIfNeeded();
  await shot(page, `${vpName}-ja-work-amazon-banner`, false);

  // 広告枠（未接続のためプレビューだけ枠の位置を表示）: 1 枠、表記は「広告」、
  // ダウンロードボタンの後ろで出典などを挟み、Amazon 枠より前
  // 日本語の楽譜ページは、顧問のオプションの直販広告が当たればそれ、当たらなければ AdSense を同じ場所に出す
  // （プレビューは仮の直販広告を出す。docs/payments/ADVISORY_DESIGN.md）
  const slotSel = "[data-ad-slot-preview], [data-ad-slot-sponsored]";
  const adsense = page.locator(slotSel);
  check(`${vpName}: work page has 1 ad slot (preview)`, (await adsense.count()) === 1, String(await adsense.count()));
  check(`${vpName}: ad slot labelled 広告`, (await adsense.first().locator("p").first().innerText()).trim() === "広告");
  const adsenseOrder = await page.evaluate(([sel, slotSel, dlSel]) => {
    const after = (a, b) => Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const slot = document.querySelector(slotSel);
    const dls = [...document.querySelectorAll(dlSel)];
    const faq = document.querySelector('section[aria-labelledby="sources"]');
    const amazon = document.querySelector(sel);
    return dls.every((d) => after(d, slot)) && after(faq, slot) && after(slot, amazon);
  }, [adSel, slotSel, DOWNLOAD_SEL]);
  check(`${vpName}: ad slot is after downloads + sources and before Amazon`, adsenseOrder);
  await adsense.first().scrollIntoViewIfNeeded();
  await shot(page, `${vpName}-ja-work-adsense`, false);

  // 詳細ページの整理（2026-11-28）: 概要（2〜3 文）と事実の表。「この楽譜について」の質問と答えは廃止
  check(`${vpName}: work page shows summary`, (await page.locator("text=モーリッツ・フォン・フリース").count()) === 1);
  check(`${vpName}: work facts include contents and printing`, (await page.locator("dt", { hasText: "収録" }).count()) === 1 && (await page.locator("dt", { hasText: "印刷の目安" }).count()) === 1);
  check(`${vpName}: FAQ section removed`, (await page.locator("#faq").count()) === 0);
  await page.locator("h1").first().scrollIntoViewIfNeeded();
  await shot(page, `${vpName}-ja-work-top`, false);
  await page.goto(`${base}/en/scores/beethoven-violin-sonata-5/`, { waitUntil: "networkidle" });
  check(`${vpName}: en work page shows summary and original title`, (await page.locator("text=Count Moritz von Fries").count()) === 1 && (await page.locator("text=Frühlingssonate").count()) >= 1);
  await shot(page, `${vpName}-en-work-top`, false);

  // 作曲家・カテゴリのページにも AdSense 枠（プレビューだけ位置を表示）
  for (const path of ["/ja/composers/beethoven/", "/ja/scores/category/string-quartet/"]) {
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    check(`${vpName}: ${path} has 1 AdSense slot (preview)`, (await page.locator("[data-ad-slot-preview]").count()) === 1);
  }

  });
  await section("legal-business-apply", async () => {
  // プライバシーポリシー
  await page.goto(`${base}/ja/legal/privacy/`, { waitUntil: "networkidle" });
  check(`${vpName}: privacy policy covers GA4, AdSense and Amazon`, (await page.locator("text=Google アナリティクス").count()) > 0 && (await page.locator("text=Google AdSense").count()) > 0 && (await page.locator("text=Amazon アソシエイト").count()) > 0);
  await shot(page, `${vpName}-ja-privacy`);
  check(`${vpName}: privacy policy covers Stripe and attachments`, (await page.locator("text=Stripe, Inc.").count()) > 0 && (await page.locator("text=添付ファイル").count()) > 0);

  // 特定商取引法に基づく表示（日本語が正本。英語版は日本語優先の注記つき）。フッターから行ける
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  check(`${vpName}: footer links to the commerce notice`, (await page.locator('footer a[href$="/ja/legal/commerce/"]').count()) === 1);
  await page.goto(`${base}/ja/legal/commerce/`, { waitUntil: "networkidle" });
  check(`${vpName}: commerce notice has seller, refund policy and disclosure-on-request`, (await page.locator("text=販売事業者").count()) > 0 && (await page.locator("text=作業を始める前のキャンセルは").count()) > 0 && (await page.locator("text=ご請求があれば、遅滞なく開示します").count()) > 0);
  await shot(page, `${vpName}-ja-commerce`);
  await page.goto(`${base}/en/legal/commerce/`, { waitUntil: "networkidle" });
  check(`${vpName}: English commerce notice says Japanese prevails`, (await page.locator("text=the Japanese version prevails").count()) > 0);

  // 管理人プロフィール: note・X のカード（新しいタブ・rel）
  for (const lang of ["ja", "en", "de"]) {
    await page.goto(`${base}/${lang}/profile/`, { waitUntil: "networkidle" });
    const cards = page.locator('section[aria-labelledby="curator-channels"] a[target="_blank"]');
    const hrefs = await cards.evaluateAll((els) => els.map((e) => `${e.getAttribute("href")} ${e.getAttribute("rel")}`));
    check(`${vpName}: ${lang} profile has note and X links`, hrefs.length === 2 && hrefs[0].startsWith("https://note.com/2108113") && hrefs[1].startsWith("https://x.com/2108113") && hrefs.every((h) => h.includes("noopener")), hrefs.join(" | "));
    const profileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: ${lang} profile has no horizontal overflow`, profileOverflow <= 0, String(profileOverflow));
    await page.locator("#curator-channels").scrollIntoViewIfNeeded();
    await shot(page, `${vpName}-${lang}-profile-channels`, false);
    await shot(page, `${vpName}-${lang}-profile`);
  }
  // 事業紹介（Web/DX。Phase 1）: 入口は管理人プロフィールとフッターだけ。日英だけで、他の言語は英語へ。購入・申し込みの導線は無い
  for (const [lang, target] of [["ja", "ja"], ["en", "en"], ["de", "en"]]) {
    await page.goto(`${base}/${lang}/profile/`, { waitUntil: "networkidle" });
    check(`${vpName}: ${lang} profile links to ${target} business page`, (await page.locator(`main a[href$="/${target}/business/"]`).count()) === 1);
    check(`${vpName}: ${lang} footer links to ${target} business page`, (await page.locator(`footer a[href$="/${target}/business/"]`).count()) === 1);
    check(`${vpName}: ${lang} header has no business link`, (await page.locator('header a[href*="/business/"]').count()) === 0);
  }
  for (const lang of ["ja", "en"]) {
    for (const sub of ["", "dx/"]) {
      await page.goto(`${base}/${lang}/business/${sub}`, { waitUntil: "networkidle" });
      const name = `${lang} business/${sub}`;
      check(`${vpName}: ${name} has a heading`, (await page.locator("main h1").count()) === 1);
      const bizOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${vpName}: ${name} has no horizontal overflow`, bizOverflow <= 0, String(bizOverflow));
      const buy = await page.locator('main a[href*="/apply"], main a[href*="payment"], main a[href*="checkout"], main form').count();
      check(`${vpName}: ${name} has no purchase or application path`, buy === 0, String(buy));
      if (sub) {
        check(`${vpName}: ${name} shows product status`, (await page.locator(`main li:has-text("${lang === "ja" ? "開発中" : "In development"}")`).count()) > 0);
        check(`${vpName}: ${name} links to contact page`, (await page.locator(`main a[href$="/${lang}/contact/?topic=business"]`).count()) === 1);
      }
      await shot(page, `${vpName}-${lang}-business${sub ? "-" + sub.replace("/", "") : ""}`);
    }
  }
  // ホームページ制作（2026-12-10 の整理）: 入口・個人向け・企業・事業者向け・資料（日本語だけ）。旧ページは転送だけ
  // 2026-12-13（claude-hub Issue #177）: Web・AI 顧問の販売ページ・広告の案内を足した
  for (const [lang, sub] of [["ja", "web/"], ["en", "web/"], ["ja", "web/personal/"], ["en", "web/personal/"], ["ja", "web/company/"], ["en", "web/company/"], ["ja", "web/company/guide/"], ["ja", "web/advisory/"], ["en", "web/advisory/"], ["ja", "web/ads/"], ["en", "web/ads/"]]) {
    await page.goto(`${base}/${lang}/business/${sub}`, { waitUntil: "networkidle" });
    const name = `${lang} business/${sub}`;
    check(`${vpName}: ${name} has a heading`, (await page.locator("main h1").count()) === 1);
    const webOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: ${name} has no horizontal overflow`, webOverflow <= 0, String(webOverflow));
    await shot(page, `${vpName}-${lang}-business-${sub.replace(/\/$/, "").replaceAll("/", "-")}`);
  }
  // 入口は 4 枚のカード（作る 2・作ったあと 2）。顧問の販売ページは料金の欄があり、申込へは料金の部品からだけ移る
  await page.goto(`${base}/ja/business/web/`, { waitUntil: "networkidle" });
  check(`${vpName}: web entry links to advisory and ads`, (await page.locator('main a[href$="/ja/business/web/advisory/"]').count()) === 1 && (await page.locator('main a[href$="/ja/business/web/ads/"]').count()) === 1);
  // カード 1 枚に写真 1 枚。スマホでも出し、同じ写真を使い回さない（2026-12-24 向山さんの依頼。docs/decisions/0030）
  for (const card of await page.locator("main li > a").all()) {
    await card.scrollIntoViewIfNeeded();
    await card.locator("img").evaluate((el) => el.decode().catch(() => {}));
  }
  const cardPhotos = await page.locator("main li > a img").evaluateAll((els) => els.map((el) => ({ src: el.currentSrc.replace(/(-640)?\.(webp|jpg)$/, ""), ok: el.naturalWidth > 0 && el.clientWidth >= 100 && el.clientHeight >= 100 })));
  check(`${vpName}: web entry shows one distinct photo per card`, cardPhotos.length === 4 && cardPhotos.every((p) => p.ok) && new Set(cardPhotos.map((p) => p.src)).size === 4, JSON.stringify(cardPhotos));
  await page.goto(`${base}/ja/business/web/advisory/`, { waitUntil: "networkidle" });
  check(`${vpName}: advisory LP has the pricing section`, (await page.locator("#pricing").count()) === 1);
  await page.locator("#pricing").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot(page, `${vpName}-ja-business-web-advisory-pricing`, false);
  await page.goto(`${base}/ja/business/web/ads/`, { waitUntil: "networkidle" });
  // 広告の案内（決定 0019）: 決済の直リンク・フォームは置かない。申込へは受付中のときだけのボタン1つ（プレビューのデモは受付中）。規約は /ja/legal/ads/
  check(`${vpName}: ads page has no payment path`, (await page.locator('main a[href*="checkout"], main form').count()) === 0);
  check(`${vpName}: ads page links only to the ad application`, (await page.locator('main a[href*="/apply"]').count()) <= 1 && (await page.locator('main a[href*="/apply"]:not([href$="/ja/business/web/ads/apply/"])').count()) === 0);
  check(`${vpName}: ads page links to the ad terms`, (await page.locator('main a[href$="/ja/legal/ads/"]').count()) === 1);
  // 広告枠の申込ページ（日本語だけ。料金はプレビューの仮の値）と規約
  const adApply = await page.goto(`${base}/ja/business/web/ads/apply/`, { waitUntil: "networkidle" });
  check(`${vpName}: /ja/business/web/ads/apply/ loads`, adApply && adApply.status() === 200 && (await page.locator("main h1").count()) === 1);
  check(`${vpName}: ad apply form has no image field`, (await page.locator('main input[type="file"]').count()) === 0);
  check(`${vpName}: ad apply form lists 11 categories`, (await page.locator("#sa-category option").count()) === 12);
  await shot(page, `${vpName}-ja-business-web-ads-apply`);
  const adTermsRes = await page.goto(`${base}/ja/legal/ads/`, { waitUntil: "networkidle" });
  check(`${vpName}: /ja/legal/ads/ loads`, adTermsRes && adTermsRes.status() === 200 && (await page.locator("main h1").count()) === 1);
  await shot(page, `${vpName}-ja-legal-ads`);
  // 利用規約（日本語だけ）
  const advTerms = await page.goto(`${base}/ja/legal/advisory/`, { waitUntil: "networkidle" });
  check(`${vpName}: /ja/legal/advisory/ loads`, advTerms && advTerms.status() === 200 && (await page.locator("main h1").count()) === 1);
  await shot(page, `${vpName}-ja-legal-advisory`);
  // ホームページの更新サポート（受付停止の間はフォームを出さない。料金はデータベースから。claude-hub Issue #206）
  const sup = await page.goto(`${base}/ja/business/web/support/apply/`, { waitUntil: "networkidle" });
  check(`${vpName}: /ja/business/web/support/apply/ loads`, sup && sup.status() === 200 && (await page.locator("main h1").count()) === 1);
  await shot(page, `${vpName}-ja-business-web-support-apply`);
  const supTerms = await page.goto(`${base}/ja/legal/support/`, { waitUntil: "networkidle" });
  check(`${vpName}: /ja/legal/support/ loads`, supTerms && supTerms.status() === 200 && (await page.locator("main h1").count()) === 1);

  // 企業・事業者向け: 機能のチップは押すと選択・もう一度で解除（aria-pressed）
  await page.goto(`${base}/ja/business/web/company/`, { waitUntil: "networkidle" });
  const chip = page.locator("#estimate button[aria-pressed]").first();
  await chip.click();
  check(`${vpName}: company feature chip toggles on`, (await chip.getAttribute("aria-pressed")) === "true");
  await chip.click();
  check(`${vpName}: company feature chip toggles off`, (await chip.getAttribute("aria-pressed")) === "false");
  await page.locator("#estimate").scrollIntoViewIfNeeded();
  await shot(page, `${vpName}-ja-business-web-company-estimate`, false);
  for (const old of ["templates", "consult"]) {
    await page.goto(`${base}/ja/business/web/${old}/`, { waitUntil: "networkidle" });
    check(`${vpName}: old /ja/business/web/${old}/ moves on`, new URL(page.url()).pathname.includes(old === "templates" ? "/business/web/personal/" : "/business/web/company/"), page.url());
  }


  // 統合申込フォーム（Issue #13）。料金の受け入れテストと、送信先未設定時に「未接続」を表示することを確かめる
  const yenText = async () => (await page.locator("#order-summary + dl, section[aria-labelledby='order-summary'] dl").first().innerText()).replace(/\s+/g, " ").trim();
  await page.goto(`${base}/ja/apply/?service=recording`, { waitUntil: "networkidle" });
  const inc = (id, n) => page.locator(`button[aria-label^="${id}"][aria-label$="1つ増やす"]`).first();
  for (const [inst, n] of [["ヴァイオリン", 2], ["ヴィオラ", 1], ["チェロ", 1]]) for (let i = 0; i < n; i++) await inc(inst).click();
  const totalBase = await yenText();
  check(`${vpName}: recording Vn2+Va1+Vc1 = ¥41,000`, /合計 ¥41,000$/.test(totalBase), totalBase);
  await page.locator('label:has(input[name="delivery-recording"][value="nextDay"])').click();
  const totalNext = await yenText();
  check(`${vpName}: recording next-day = ¥49,200`, /合計 ¥49,200$/.test(totalNext), totalNext);
  await shot(page, `${vpName}-ja-apply-recording`);
  await page.goto(`${base}/ja/apply/?service=bowing&composer=Beethoven&title=Spring&part=Violin`, { waitUntil: "networkidle" });
  check(`${vpName}: bowing prefill from score page`, (await page.locator("#score").inputValue()) === "Beethoven Spring (Violin)");
  const bowTotal = await yenText();
  check(`${vpName}: bowing set 1 page = ¥1,500`, /合計 ¥1,500$/.test(bowTotal), bowTotal);
  await page.fill("#name", "テスト");
  await page.fill("#email", "test@example.invalid");
  await page.locator('input[type="checkbox"]').check();
  await shot(page, `${vpName}-ja-apply-bowing`);
  await page.locator('form button[type="submit"]:visible').first().click();
  await page.getByRole("button", { name: "この内容で申し込む" }).click();
  check(`${vpName}: submission shows not-connected`, await page.getByRole("heading", { name: "オンライン送信は準備中です" }).isVisible());
  await shot(page, `${vpName}-ja-apply-not-connected`);
  // 2026-12-19: 申込フォームからレッスン（体験レッスン）の入り口をなくした。タブは運指・運弓付けと録音の2つ。レッスンは生徒登録 → 予約フォーム
  await page.goto(`${base}/ja/apply/?service=lesson`, { waitUntil: "networkidle" });
  const applyTabs = await page.locator('[role="tab"]').allInnerTexts();
  check(`${vpName}: apply has no lesson tab`, applyTabs.length === 2 && !applyTabs.some((x) => x.includes("レッスン")), applyTabs.join(" / "));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vpName}: apply page has no horizontal overflow`, overflow <= 0, String(overflow));
  await shot(page, `${vpName}-ja-apply-default`);
  await page.goto(`${base}/ja/lessons/`, { waitUntil: "networkidle" });
  check(`${vpName}: lessons page leads to student registration, no trial`, (await page.locator('main a[href*="/lessons/register/"]').count()) >= 1 && (await page.locator("main", { hasText: "体験レッスン" }).count()) === 0 && (await page.locator("main", { hasText: "初回のレッスンが1,000円" }).count()) === 1);
  await shot(page, `${vpName}-ja-lessons-cta`);
  await page.goto(`${base}/en/apply/?service=recording`, { waitUntil: "networkidle" });
  await shot(page, `${vpName}-en-apply-recording`);

  check(`${vpName}: no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
  });

  // 事前の質問フォーム（docs/web-business/12-questionnaire.md）。確認用ビルドだけの見本（#t=demo など）で表示する
  // ホームページ制作の申込（2026-12-25。0036）: 支払い方法を選ぶと、案内の文と確認画面が変わる。振込先は出さない。確認用のビルドでは送信できない
  await section("web-apply-payment", async () => {
    await page.goto(`${base}/ja/business/web/apply/?template=classic`, { waitUntil: "networkidle" });
    const bank = page.locator('input[name="payment"][value="bank_transfer"]');
    await bank.waitFor({ timeout: 5000 });
    check(`${vpName}: web apply starts with card`, await page.locator('input[name="payment"][value="card"]').isChecked());
    const note = page.locator('form [role="note"]');
    check(`${vpName}: web apply card note`, (await note.innerText()).includes("カードでお支払い"));
    await bank.check();
    check(`${vpName}: web apply bank note`, (await note.innerText()).includes("お支払いの前に制作を始めます"));
    await page.fill("#wo-business", "見本の教室");
    await page.fill("#wo-industry", "音楽教室");
    await page.fill("#wo-name", "見本 太郎");
    await page.fill("#wo-email", "sample@example.com");
    await page.check("#wo-consent");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${vpName}: web apply has no horizontal overflow`, wide <= 0, String(wide));
    await shot(page, `${vpName}-ja-business-web-apply`);
    await page.locator('form button[type="submit"]').click();
    await page.locator("#wo-price").waitFor({ timeout: 5000 });
    const main = await page.locator("main").innerText();
    check(`${vpName}: web apply confirm shows the chosen payment`, main.includes("銀行振込（後払いできます）") && main.includes("お支払いの前に制作を始めます"));
    check(`${vpName}: web apply never shows bank details`, !/口座番号|支店|普通預金/.test(main));
    await shot(page, `${vpName}-ja-business-web-apply-confirm`);
  });

  await section("web-questions", async () => {
    const wq = `${base}/ja/business/web/apply/questions/`;
    // 同じページでハッシュだけ変えると読み込み直さないため、毎回いったん空のページへ移ってから開く
    const openWq = async (hash = "") => {
      await page.goto("about:blank");
      await page.goto(`${wq}${hash}`, { waitUntil: "networkidle" });
    };
    await openWq("#t=demo");
    await page.locator("form button[type=submit]").waitFor({ timeout: 5000 });
    check(`${vpName}: questionnaire removes the key from the address bar`, !page.url().includes("#t="), page.url());
    check(`${vpName}: questionnaire is noindex/nofollow and sends no referrer`, (await page.locator('meta[name="robots"][content*="noindex"][content*="nofollow"]').count()) >= 1 && (await page.locator('meta[name="referrer"][content="no-referrer"]').count()) === 1);
    check(`${vpName}: questionnaire loads no analytics tag`, (await page.locator('script[src*="googletagmanager"]').count()) === 0);
    check(`${vpName}: questionnaire warns not to write passwords`, (await page.locator('[role="note"]', { hasText: "パスワード" }).count()) === 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vpName}: questionnaire has no horizontal overflow`, overflow <= 0, String(overflow));
    // アカウント・アドバイスの選択肢（「分からない」「ビデオ通話」など）が 1 行に収まる
    const wrapped = await page.evaluate(() =>
      [...document.querySelectorAll('input[name="wq-github"], input[name="wq-cloudflare"], input[name="wq-advice"]')]
        .map((i) => i.closest("label")?.querySelector("span.font-bold"))
        .filter((x) => x && x.getBoundingClientRect().height >= (parseFloat(getComputedStyle(x).lineHeight) || 21) * 1.5)
        .map((x) => x.textContent),
    );
    check(`${vpName}: questionnaire account and advice options fit on one line`, wrapped.length === 0, wrapped.join("/"));
    // 入力例（placeholder）の文字の幅を、入力欄の中の幅と比べる
    const ph = await page.evaluate(() => {
      const i = document.querySelector("#wq-audience");
      if (!i) return "none";
      const cs = getComputedStyle(i);
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const text = ctx.measureText(i.placeholder).width;
      const room = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return text <= room ? "ok" : `${Math.round(text)}>${Math.round(room)}`;
    });
    check(`${vpName}: questionnaire audience placeholder is not cut off`, ph === "ok", ph);
    await shot(page, `${vpName}-ja-business-web-apply-questions`);
    // 何も選ばずに送ると、足りない項目を示す（送らない）
    await page.locator("form button[type=submit]").click();
    check(`${vpName}: questionnaire blocks an empty answer`, (await page.locator('[role="alert"]', { hasText: "入力の足りないところ" }).count()) === 1);
    await openWq("#t=demo-answered");
    await page.locator("button", { hasText: "回答を直す" }).waitFor({ timeout: 5000 });
    check(`${vpName}: answered questionnaire shows the summary`, (await page.locator("dl dt", { hasText: "いちばん押してほしいボタン" }).count()) === 1);
    await shot(page, `${vpName}-ja-business-web-apply-questions-answered`);
    await openWq("#t=demo-readonly");
    check(`${vpName}: confirmed questionnaire is read-only`, (await page.locator("button", { hasText: "回答を直す" }).count()) === 0 && (await page.getByText("読むだけ").count()) >= 1);
    await openWq();
    check(`${vpName}: questionnaire without a link explains how to open it`, (await page.getByText("リンクから開いてください").count()) >= 1);
    await openWq("#t=bad");
    check(`${vpName}: questionnaire with a bad link says so`, (await page.getByText("リンクが正しくないか").count()) === 1);
  });

  await section("score-list", async () => {
    // 2026-12-24: 入口（メニュー・作品ページの「リストに追加」）は外した。前に作ったリスト（端末に残っている物）と、送られたリンクは開ける（docs/decisions/0034）
    const work = catalog.works[0];
    await page.goto(`${base}/ja/scores/${work.id}/`, { waitUntil: "networkidle" });
    check(`${vpName}: no way into the score list from the menu or a work page`, (await page.locator('a[href*="/list/"]').count()) === 0 && (await page.getByRole("button", { name: "リストに追加" }).count()) === 0);
    const edition = work.editions[0];
    await page.evaluate((item) => localStorage.setItem("sonaria-share-list", JSON.stringify({ items: [item] })), { w: work.id, e: edition.id, a: edition.assets[0].id });
    await page.goto(`${base}/ja/list/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    check(`${vpName}: list shows the part kept on the device`, (await page.getByText("1 件", { exact: true }).count()) === 1);
    await page.getByLabel("担当（任意）").first().fill("1st テスト");
    await page.getByLabel("担当（任意）").first().blur();
    await page.waitForTimeout(200);
    const lineHref = (await page.locator('section[aria-labelledby="list-send"] a[href*="line.me"]').getAttribute("href")) ?? "";
    const shared = decodeURIComponent(lineHref.replace(/^.*[?&]url=/, ""));
    check(`${vpName}: share link carries items and names`, /[?&]i=/.test(shared) && shared.includes("1st") && !/bpm=|ref=/.test(shared), shared);
    await shot(page, `${vpName}-ja-list-edit`);
    await page.goto(shared.replace(/^https?:\/\/[^/]+(\/SONARIA-Website)?/, base), { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    check(`${vpName}: shared list opens read-only`, (await page.getByRole("heading", { name: "共有された楽譜リスト" }).count()) === 1 && (await page.getByText("1st テスト").count()) >= 1);
    check(`${vpName}: shared list has a download`, (await page.getByRole("link", { name: "PDF をダウンロード" }).count()) === 1);
    await shot(page, `${vpName}-ja-list-shared`);
    // 共有ページの最下部に広告枠（プレビューでは仮表示）。編集画面には出さない（2026-12-08）
    check(`${vpName}: shared list has the ad slot at the bottom`, (await page.locator('[data-ad-slot-preview="tools-list-bottom"], aside[aria-label="広告"]').count()) === 1);
  });

  // チューナー・メトロノーム: 片方を鳴らすともう片方は止まる（排他再生）
  await section("tuner-metronome", async () => {
    await page.goto(`${base}/ja/tools/tuner/`, { waitUntil: "networkidle" });
    const plays = page.locator("button.group[aria-pressed]");
    check(`${vpName}: tuner page has two play buttons`, (await plays.count()) === 2);
    await plays.nth(1).click();
    await page.waitForTimeout(300);
    await plays.nth(0).click();
    await page.waitForTimeout(300);
    const states = [await plays.nth(0).getAttribute("aria-pressed"), await plays.nth(1).getAttribute("aria-pressed")];
    check(`${vpName}: only one of tuner and metronome plays`, states.filter((v) => v === "true").length === 1, states.join(","));
    await shot(page, `${vpName}-ja-tuner-playing`);
    await plays.nth(0).click();
  });

  // ヘッダーのメニュー: どのまとまりを開いても箱の高さが同じ（2026-12-07 運営者の指示）
  await section("header-panels", async () => {
    await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
    const tabs = page.locator('[id^="nav-tab-"]');
    const heights = [];
    for (let k = 0; k < (await tabs.count()); k++) {
      const tab = tabs.nth(k);
      if (!(await tab.isVisible())) continue;
      await tab.click();
      await page.waitForTimeout(150);
      const panel = page.locator(`[id="${await tab.getAttribute("aria-controls")}"] ul`).first();
      heights.push(Math.round((await panel.boundingBox())?.height ?? 0));
      await tab.click();
    }
    check(`${vpName}: header panels have the same height`, heights.length > 0 && heights.every((h) => h === heights[0] && h > 0), heights.join(","));
  });

  // 楽譜の利用条件・権利者の方へ（2026-12-08）: 6 言語のページがあり、フッターからたどれる
  await section("legal-score-terms", async () => {
    for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
      const res = await page.goto(`${base}/${lang}/legal/scores/`, { waitUntil: "networkidle" });
      check(`${vpName}: /${lang}/legal/scores/ loads`, res && res.status() === 200 && (await page.locator("main h1").count()) === 1, String(res && res.status()));
    }
    await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
    check(`${vpName}: footer links to score terms`, (await page.locator('footer a[href$="/ja/legal/scores/"]').count()) === 1);
    await page.goto(`${base}/ja/legal/scores/`, { waitUntil: "networkidle" });
    await shot(page, `${vpName}-ja-legal-scores`);
  });

  // シェアボタン（全ページ。2026-12-07 運営者の指示）
  await section("share-buttons", async () => {
    for (const path of ["/ja/", "/ja/scores/", "/ja/about/", "/en/tools/tuner/"]) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      check(`${vpName}: share buttons on ${path}`, (await page.locator('button:has-text("X")').count()) >= 1 && (await page.locator('button:has-text("Facebook")').count()) === 1);
    }
  });
  await context.close();
}

// iPhone（タッチ操作）: 段階的な入力補完を指で選ぶ。途中の選択・一覧のスクロールで検索・画面遷移が起きないこと
{
  await section("iphone-touch", async () => {
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const opt = (text) => page.locator('[role="listbox"]:visible [role="option"]', { hasText: text }).first();
  const chips = async (id) => (await page.locator(`#${id}-chips li`).allInnerTexts()).map((s) => s.replace("×", "").trim()).join("|");
  const resultCount = async () => Number(((await page.locator("#score-result-count").innerText()).match(/(\d+)/) ?? [])[1]);
  const navs = [];
  page.on("framenavigated", (f) => f === page.mainFrame() && navs.push(f.url()));

  // トップ: タップだけで 3 段階選んでもページは移らない
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  navs.length = 0;
  await page.locator("#score-q").scrollIntoViewIfNeeded();
  await page.tap("#score-q");
  await page.locator("#score-q").fill("ベートーヴェン");
  await page.waitForTimeout(200);
  await opt("ベートーヴェン").tap();
  await page.waitForTimeout(200);
  await opt("弦楽四重奏曲").tap();
  await page.waitForTimeout(200);
  await opt("第6番").tap();
  await page.waitForTimeout(400);
  check("iphone: tapping through stages does not navigate", navs.length === 0 && new URL(page.url()).pathname.endsWith("/ja/"), `${navs.join(",")} ${page.url()}`);
  check("iphone: chips after taps", (await chips("score-q")) === "ベートーヴェン|弦楽四重奏曲|第6番 変ロ長調 Op.18-6", await chips("score-q"));
  await page.screenshot({ path: `${outDir}/iphone-ja-home-stage-done.png` });
  await page.locator("#score-search").getByRole("button", { name: "この条件で探す" }).last().tap();
  await page.waitForTimeout(900);
  check("iphone: search shows the work on the home page", new URL(page.url()).pathname.endsWith("/ja/") && page.url().includes("work=beethoven-string-quartet-6") && (await resultCount()) === 1, page.url());
  // バナーを指で押す
  await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
  // iPhone がキーボードを出すのは、押した処理の中で focus() したときだけ。そうなっているかを記録する
  await page.evaluate(() => {
    const original = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (...args) {
      if (this.id === "score-q") window.__focusEvent = window.event?.type ?? "none";
      return original.apply(this, args);
    };
  });
  await page.locator("#score-topic-list button", { hasText: "弦楽四重奏" }).tap();
  await page.waitForTimeout(1200);
  check("iphone: the search box is focused inside the tap", (await page.evaluate(() => window.__focusEvent)) === "click" && (await page.evaluate(() => document.activeElement?.id)) === "score-q", String(await page.evaluate(() => window.__focusEvent)));
  check("iphone: banner tap fills the search box", (await chips("score-q")) === "弦楽四重奏" && page.url().includes("topic=string-quartet"), await chips("score-q"));
  await page.screenshot({ path: `${outDir}/iphone-ja-home-topic-quartet.png` });
  // キーボードが出たときの見え方（目安）: iPhone 13 の Safari で、日本語のキーボードの上に残る高さは約 410px。画面をその高さにして確かめる（実機ではない）
  const full = page.viewportSize();
  for (const [name, path] of [["home", "/ja/"], ["scores", "/ja/scores/"]]) {
    await page.setViewportSize(full);
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await page.locator("#score-topic-list button", { hasText: "弦楽四重奏" }).tap();
    await page.setViewportSize({ width: full.width, height: 410 });
    await page.waitForTimeout(1200);
    const seen = await page.evaluate(() => {
      const r = (q) => document.querySelector(q)?.getBoundingClientRect();
      return { box: r("#score-q").top, header: r("header").bottom, count: r("#score-result-count").bottom, first: r('section[aria-label="検索結果"] article').top, h: window.innerHeight };
    });
    check(`iphone keyboard ${name}: the box is at the top and the first result is in view`, seen.box >= 0 && seen.box < 60 && seen.header <= seen.box && seen.first < seen.h - 40, JSON.stringify(seen));
    await page.screenshot({ path: `${outDir}/iphone-keyboard-${name}-0.png` });
    await page.keyboard.type("べ");
    await page.waitForTimeout(300);
    const list = await page.evaluate(() => {
      const ul = [...document.querySelectorAll('[role="listbox"]')].find((el) => el.offsetParent);
      if (!ul) return null;
      const panel = ul.parentElement.getBoundingClientRect();
      return { top: panel.top, bottom: panel.bottom, list: ul.clientHeight, all: ul.scrollHeight, h: window.innerHeight };
    });
    check(`iphone keyboard ${name}: the suggestions fit above the keyboard`, !!list && list.top >= 0 && list.bottom <= list.h && list.list >= Math.min(132, list.all), JSON.stringify(list));
    await page.screenshot({ path: `${outDir}/iphone-keyboard-${name}-1.png` });
    // 打ち終わって画面を送ると、上の帯が戻る
    await page.keyboard.press("Backspace");
    await page.evaluate(() => document.activeElement.blur());
    await page.setViewportSize(full);
    await page.evaluate(() => window.scrollBy(0, 300));
    await page.waitForTimeout(400);
    check(`iphone keyboard ${name}: the header comes back after typing`, Math.abs(await page.evaluate(() => document.querySelector("header").getBoundingClientRect().top)) < 1);
    // 検索欄にカーソルを残したまま結果を送って見て、ほかのアプリから戻っても、見ていた場所のまま
    const stay = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const input = document.querySelector("#score-q");
      input.focus({ preventScroll: true });
      await wait(900);
      window.scrollBy(0, 700);
      await wait(400);
      const before = window.scrollY;
      document.hasFocus = () => false;
      input.blur();
      delete document.hasFocus;
      input.focus({ preventScroll: true });
      await wait(900);
      return [before, window.scrollY, Math.round(document.querySelector("header").getBoundingClientRect().top)];
    });
    check(`iphone keyboard ${name}: coming back from another app does not move the page`, stay[0] === stay[1] && stay[2] === 0, stay.join(" / "));
  }

  // 検索ページ: 一覧を指でスクロールしても選ばれない・検索しない
  await page.goto(`${base}/ja/scores/`, { waitUntil: "networkidle" });
  const all = await resultCount();
  const url0 = page.url();
  await page.tap("#score-q");
  await page.locator("#score-q").fill("ベートーヴェン");
  await page.waitForTimeout(200);
  await opt("ベートーヴェン").tap();
  await page.waitForTimeout(200);
  await opt("弦楽四重奏曲").tap();
  await page.waitForTimeout(300);
  const lb = page.locator('[role="listbox"]:visible');
  // 一覧が画面に入るようにしてから、一覧の中を指で上へなぞる
  await lb.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const box = await lb.boundingBox();
  const vh = page.viewportSize().height;
  const visTop = Math.max(box.y, 0);
  const visBottom = Math.min(box.y + box.height, vh);
  const cdp = await context.newCDPSession(page);
  const pageY0 = await page.evaluate(() => window.scrollY);
  // 指で触れて上へ動かし、離す（タッチの開始 → 移動 → 終了）
  const x = Math.round(box.x + box.width / 2);
  const y0 = Math.round(visTop + (visBottom - visTop) * 0.8);
  const y1 = Math.round(visTop + (visBottom - visTop) * 0.2);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: Math.round(y0 + ((y1 - y0) * i) / 10) }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(500);
  const top = await lb.evaluate((el) => el.scrollTop).catch(() => -1);
  const scrollable = await lb.evaluate((el) => el.scrollHeight > el.clientHeight).catch(() => false);
  check("iphone: suggestion list scrolls with a finger", (!scrollable || top > 0) && (await lb.isVisible()), `scrollable=${scrollable} top=${top}`);
  check("iphone: list scroll does not move the page", (await page.evaluate(() => window.scrollY)) === pageY0, `${pageY0} → ${await page.evaluate(() => window.scrollY)}`);
  check("iphone: list scroll does not pick or search", (await chips("score-q")) === "ベートーヴェン|弦楽四重奏曲" && (await resultCount()) === all && page.url() === url0, `${await chips("score-q")} ${await resultCount()} ${page.url()}`);
  await page.screenshot({ path: `${outDir}/iphone-ja-scores-stage-scroll.png` });
  await opt("第9番").tap();
  await page.waitForTimeout(300);
  check("iphone: picking a work keeps results until search", (await resultCount()) === all && page.url() === url0, `${await resultCount()} ${page.url()}`);
  // チップの × を指で外す
  await page.locator('#score-q-chips li', { hasText: "第9番" }).locator("button").tap();
  await page.waitForTimeout(200);
  check("iphone: chip × removes only that chip", (await chips("score-q")) === "ベートーヴェン|弦楽四重奏曲", await chips("score-q"));
  await page.getByRole("button", { name: "この条件で探す" }).first().tap();
  await page.waitForTimeout(400);
  check("iphone: partial search (composer + form)", page.url().includes("kind=string-quartet") && (await resultCount()) === beethovenQuartets, `${page.url()} → ${await resultCount()}`);
  await page.screenshot({ path: `${outDir}/iphone-ja-scores-partial.png`, fullPage: false });
  check("iphone: no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await context.close();
  });
}

// Web・AI 顧問の販売ページ・広告の案内・利用規約を、いちばん狭い 320px でも確かめる（2026-12-13 claude-hub Issue #177）
{
  await section("advisory-lp-320", async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    const page = await context.newPage();
    for (const path of ["/ja/business/web/", "/ja/business/web/advisory/", "/en/business/web/advisory/", "/ja/business/web/ads/", "/ja/legal/advisory/", "/ja/business/web/ads/apply/", "/ja/legal/ads/"]) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`320: ${path} has no horizontal overflow`, overflow <= 0, String(overflow));
      await page.screenshot({ path: `${outDir}/w320-${path.replace(/^\/|\/$/g, "").replaceAll("/", "-")}.png`, fullPage: true });
    }
    await context.close();
  });
}

// ホームページ制作の販売ページ（個人向け）の見出し：区切り（span）ごとに1行に収まり、単語の途中で折れないか（2026-12-13 claude-hub #147）
{
  await section("web-personal-hero", async () => {
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/business/web/personal/`, { waitUntil: "networkidle" });
      const parts = await page.evaluate(() => {
        const h1 = document.querySelector("main h1");
        const lh = h1 ? parseFloat(getComputedStyle(h1).lineHeight) : 0;
        return [...(h1?.querySelectorAll("span") ?? [])].map((el) => ({ text: el.textContent, lines: Math.round(el.getBoundingClientRect().height / lh) }));
      });
      check(`${width}: web/personal hero has title parts`, parts.length >= 2, String(parts.length));
      // 見出しの上の小見出し（STRAURA ホームページ制作 個人向け）も、語の途中で折れない（ヒーローは左右2列の div で包むので、section の中の最初の p を見る）
      const eyebrow = await page.evaluate(() => {
        const p = document.querySelector("main section[aria-labelledby='ws-title'] p");
        return [...(p?.querySelectorAll("span") ?? [])].map((el) => ({ text: el.textContent, h: el.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(el).lineHeight) }));
      });
      check(`${width}: web/personal eyebrow is split into words`, eyebrow.length >= 2, String(eyebrow.length));
      for (const e of eyebrow) check(`${width}: web/personal eyebrow word "${e.text}" stays on one line`, Math.round(e.h / e.lh) === 1, `${e.h}/${e.lh}`);
      for (const p of parts) check(`${width}: web/personal hero part "${p.text}" stays on one line`, p.lines === 1, String(p.lines));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${width}: web/personal has no horizontal overflow`, overflow <= 0, String(overflow));
      await page.screenshot({ path: `${outDir}/w${width}-hero-business-web-personal.png` });
      await context.close();
    }
  });
}

// トップの小窓の列の形：何段か、画面の左右の端まで続いているか、今の 1 枚が画面の真ん中からどれだけずれているか
async function heroThumbRow(page) {
  return page.evaluate(() => {
    const items = [...document.querySelectorAll('[aria-roledescription="carousel"] ul li')].map((li) => ({ box: li.getBoundingClientRect(), now: li.querySelector('button[aria-current="true"]') }));
    const width = document.documentElement.clientWidth;
    const now = items.find((x) => x.now)?.box;
    return {
      width,
      rows: new Set(items.map((x) => Math.round(x.box.top))).size,
      left: Math.round(Math.min(...items.map((x) => x.box.left))),
      right: Math.round(Math.max(...items.map((x) => x.box.right))),
      centerOff: now ? Math.round((now.left + now.right) / 2 - width / 2) : 9999,
    };
  });
}

// トップのスライド「ホームページ制作・AI導入」（docs/decisions/0023）：真ん中に出したとき、説明文が 2 行に収まるか・行き先が合っているか
{
  await section("hero-web-ai", async () => {
    for (const [width, height] of [[360, 740], [375, 812], [768, 1024], [820, 1180], [1024, 768], [1280, 800]]) {
      // 撮影は、上に貼り付くヘッダーがスライドに重ならないよう縦に長い画面で行う。height は端末の高さ（1 画面に収まるかの判定に使う）
      const context = await browser.newContext({ viewport: { width, height: 1600 }, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
      const page = await context.newPage();
      for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
        await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
        const carousel = page.locator('[aria-roledescription="carousel"]');
        // 大きな画像と小窓の列が 1 画面にまとまって見え（端末の高さから、上に貼り付くヘッダーを引いた分）、短い名前が、選んだときの太字でも 1 行に収まる
        const thumbs = await carousel.locator("ul li:not([aria-hidden]) button").evaluateAll((els) =>
          els.map((el) => {
            const span = el.querySelector("span");
            span.style.fontWeight = "700";
            const cut = span.scrollWidth - span.clientWidth;
            span.style.fontWeight = "";
            const img = el.querySelector("img");
            return { cut, name: span.textContent, loaded: img.naturalWidth > 0 };
          }),
        );
        const heroHeight = (await carousel.boundingBox())?.height ?? 9999;
        const headerHeight = (await page.locator("header").first().boundingBox())?.height ?? 0;
        check(`${width}: ${lang} hero image and thumb row fit one screen`, thumbs.length === HERO_TOTAL && heroHeight <= height - headerHeight, `h=${heroHeight} / ${height}-${headerHeight}`);
        check(`${width}: ${lang} hero thumb images load`, thumbs.every((t) => t.loaded));
        check(`${width}: ${lang} hero thumb names fit`, thumbs.every((t) => t.cut <= 0), thumbs.filter((t) => t.cut > 0).map((t) => `${t.name}+${t.cut}`).join(" "));
        // 小窓は 1 列で、画面の端から端まで続き、今の 1 枚が真ん中（運営者の指示。決定 0023。2 段や固定の並びに戻さない）
        const row = await heroThumbRow(page);
        check(`${width}: ${lang} hero thumbs are one row, edge to edge, current in the center`, row.rows === 1 && row.left <= 0 && row.right >= row.width && Math.abs(row.centerOff) <= 2, JSON.stringify(row));
        await carousel.screenshot({ path: `${outDir}/w${width}-${lang}-hero-thumbs.png` });
        // いちばん後ろのスライドなので、「前へ」1 回で真ん中に来る
        await carousel.locator('ul button[aria-current="true"]').focus();
        await page.keyboard.press("ArrowLeft");
        await page.waitForTimeout(400);
        const link = carousel.locator('[aria-roledescription="slide"]:not([aria-hidden]) a');
        const href = (await link.getAttribute("href")) ?? "";
        check(`${width}: ${lang} hero web slide goes to business/web`, href.endsWith(`/${lang === "ja" ? "ja" : "en"}/business/web/`), href);
        const cut = await link.locator("p").nth(1).evaluate((el) => el.scrollHeight - el.clientHeight);
        check(`${width}: ${lang} hero web slide text is not cut`, cut <= 1, String(cut));
        // 見出しが、画像の中のパソコン・スマホの絵に重ならない（絵の下端は、正方形で上から 34%、横長ではパソコンの台が 55%・右のスマホが 59%。文字の行間の余白ぶんだけ手前まで許す。横長の見出しを右のスマホの下まで伸ばすときは、右端も確かめる）
        const titleTop = await link.evaluate((a) => (a.querySelector("p").getBoundingClientRect().top - a.getBoundingClientRect().top) / a.getBoundingClientRect().height);
        check(`${width}: ${lang} hero web title is below the devices`, titleTop >= (width < 768 ? 0.33 : 0.52), titleTop.toFixed(3));
        await carousel.screenshot({ path: `${outDir}/w${width}-${lang}-hero-web-ai.png` });
        // 今の小窓（web）の 2 つ左を押すと、その画像（演奏依頼）が真ん中に来る（ページは移らない）
        await carousel.locator("ul li:not([aria-hidden]) button").nth(3).click();
        await page.waitForTimeout(200);
        const slideHref = (await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden]) a').getAttribute("href")) ?? "";
        check(`${width}: ${lang} hero thumb 4 brings performance slide`, slideHref.endsWith("/performance/") && page.url().endsWith(`/${lang}/`), slideHref);
      }
      await context.close();
    }
  });
}

// トップのスライドと小窓のスワイプ。ほかの確認が途中で止まっても必ず動くよう、別のまとまりにする。
// スマホ幅は本物の指の操作（touch）、パソコン幅はマウスで、動かしている途中の位置まで確かめる
{
  await section("hero-swipe", async () => {
    for (const [width, height, touch] of [[390, 1200, true], [820, 1180, true], [1280, 900, false], [1800, 900, false]]) {
      const context = await browser.newContext({ viewport: { width, height }, locale: "ja-JP", timezoneId: "Asia/Tokyo", hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      const carousel = page.locator('[aria-roledescription="carousel"]');
      await carousel.scrollIntoViewIfNeeded();
      if (!touch) {
        // パソコンは数秒ごとに自動で進む（決定 0029）。ここでは手で動かしたときだけを確かめるので、止めて 1 枚目から始める。自動の動きは hero-auto で確かめる
        await carousel.locator('button[aria-label="自動再生を停止"]').click();
        await carousel.locator("ul li:not([aria-hidden]) button").first().click();
        await page.waitForTimeout(1000);
      }
      const cdp = await context.newCDPSession(page);
      const down = (x, y) => (touch ? cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }) : page.mouse.move(x, y).then(() => page.mouse.down()));
      const move = (x, y) => (touch ? cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }) : page.mouse.move(x, y));
      const up = () => (touch ? cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }) : page.mouse.up());
      const state = async () => ({
        now: await carousel.locator("ul li:not([aria-hidden]) button").evaluateAll((els) => els.findIndex((el) => el.getAttribute("aria-current") === "true") + 1),
        slide: await carousel.locator('[aria-roledescription="slide"]').first().evaluate((el) => el.getBoundingClientRect().left),
        thumb: await carousel.locator("ul li:not([aria-hidden])").first().evaluate((el) => el.getBoundingClientRect().left),
      });
      // row の高さで、画面の真ん中から dx だけ動かす。離す前の位置も返す
      const swipe = async (row, dx, shotName) => {
        const box = await (row === "main" ? carousel.locator('[aria-roledescription="slide"]').first() : carousel.locator("ul li:not([aria-hidden])").first()).boundingBox();
        const x = width / 2 - dx / 2;
        const y = box.y + (row === "main" ? 60 : box.height / 3);
        const before = await state();
        await down(x, y);
        for (let i = 1; i <= 12; i++) {
          await move(x + (dx * i) / 12, y);
          await page.waitForTimeout(25);
        }
        const during = await state();
        if (shotName) await carousel.screenshot({ path: `${outDir}/${shotName}.png` });
        await up();
        await page.waitForTimeout(800);
        const after = await state();
        const aligned = await heroThumbRow(page);
        return { before, during, after, moved: { slide: Math.round(during.slide - before.slide), thumb: Math.round(during.thumb - before.thumb) }, centerOff: aligned.centerOff, edges: aligned.left <= 0 && aligned.right >= aligned.width };
      };
      const say = (r) => JSON.stringify({ from: r.before.now, to: r.after.now, moved: r.moved, centerOff: r.centerOff, edges: r.edges });
      const ok = (r, to) => r.after.now === to && Math.abs(r.centerOff) <= 2 && r.edges;

      const a = await swipe("thumbs", -120, `w${width}-hero-thumb-swipe`);
      check(`${width}: swiping the thumb row moves it under the finger, then both go to slide 2`, ok(a, 2) && Math.abs(a.moved.thumb + 120) <= 3 && a.moved.slide === 0, say(a));
      const b = await swipe("thumbs", -Math.min(300, width * 0.7));
      check(`${width}: a long swipe on the thumb row still moves one`, ok(b, 3), say(b));
      const c = await swipe("thumbs", -14);
      check(`${width}: a tiny swipe on the thumb row comes back`, ok(c, 3), say(c));
      const d = await swipe("main", 170);
      check(`${width}: swiping the big image moves the thumb row too`, ok(d, 2) && Math.abs(d.moved.slide - 170) <= 3, say(d));
      const e1 = await swipe("thumbs", 120);
      const e2 = await swipe("thumbs", 120);
      check(`${width}: thumb row wraps from the first to the last`, ok(e1, 1) && ok(e2, HERO_TOTAL), `${say(e1)} ${say(e2)}`);
      let last = e2;
      for (let i = 0; i < HERO_TOTAL + 1; i++) last = await swipe("thumbs", -120);
      check(`${width}: thumb row never ends (one full round and one more)`, ok(last, 1), say(last));
      if (touch) {
        // 小窓を流している途中で 2 本目の指が大きな画像に触れても、ずれたまま固まらない（1 本目を先に離す）
        const small = await carousel.locator('ul li:not([aria-hidden]) button[aria-current="true"]').boundingBox();
        const big = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').boundingBox();
        const first = { x: width / 2 + 30, y: small.y + small.height / 3, id: 1 };
        const second = { x: width / 2 - 60, y: big.y + 60, id: 2 };
        const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
        await send("touchStart", [first]);
        for (let i = 1; i <= 6; i++) {
          await send("touchMove", [{ ...first, x: first.x - i * 9 }]);
          await page.waitForTimeout(25);
        }
        const held = { ...first, x: first.x - 54 };
        await send("touchStart", [held, second]);
        await page.waitForTimeout(100);
        await send("touchEnd", [second]);
        await page.waitForTimeout(50);
        await send("touchEnd", []);
        await page.waitForTimeout(800);
        const two = { ...(await state()), ...(await heroThumbRow(page)) };
        const centered = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').evaluate((el) => Math.round(el.getBoundingClientRect().left + el.offsetWidth / 2 - document.documentElement.clientWidth / 2));
        check(`${width}: a second finger never leaves the rows off center`, Math.abs(two.centerOff) <= 2 && Math.abs(centered) <= 2, JSON.stringify({ now: two.now, thumb: two.centerOff, slide: centered }));
        // どちらの指の扱いでも、次の確かめは 1 枚目から始める
        for (let i = 0; i < HERO_TOTAL && (await state()).now !== 1; i++) await swipe("thumbs", 120);
      }
      // 流している途中で「離した」が届かずに切れても、元の 1 枚に戻り、ずれたまま固まらない（指は取り消し、マウスはボタンの離れた動き）
      for (const row of ["thumbs", "main"]) {
        const from = (await state()).now;
        const box = await (row === "main" ? carousel.locator('[aria-roledescription="slide"]').first() : carousel.locator("ul li:not([aria-hidden])").first()).boundingBox();
        const y = box.y + (row === "main" ? 60 : box.height / 3);
        const before = await state();
        await down(width / 2 + 60, y);
        for (let i = 1; i <= 6; i++) {
          await move(width / 2 + 60 - i * 20, y);
          await page.waitForTimeout(25);
        }
        const during = await state();
        if (touch) await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
        else await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: width / 2 - 70, y, button: "none", buttons: 0 });
        await page.waitForTimeout(800);
        const cut = { from, ...(await state()), ...(await heroThumbRow(page)) };
        const centered = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').evaluate((el) => Math.round(el.getBoundingClientRect().left + el.offsetWidth / 2 - document.documentElement.clientWidth / 2));
        const key = row === "main" ? "slide" : "thumb";
        const moved = Math.round(during[key] - before[key]);
        check(`${width}: an interrupted swipe on the ${row} row comes back to the center`, moved < -100 && cut.now === from && Math.abs(cut.centerOff) <= 2 && Math.abs(centered) <= 2, JSON.stringify({ from, now: cut.now, moved, thumb: cut.centerOff, slide: centered }));
        if (!touch) {
          // スライドの外で離す（同じスライドの上で離すと、点検の都合だけでクリックになり、リンクが開く）
          await page.mouse.move(2, 2);
          await page.mouse.up();
        }
      }
      check(`${width}: interrupted swipes never leave the page`, page.url().endsWith("/ja/"), page.url());
      // 端に近い小窓（複製も含む）を押すと、それが真ん中に来る
      const step = width < 768 ? 85 : 196;
      const thumbBox = await carousel.locator("ul").boundingBox();
      const count = Math.min(3, Math.floor((width / 2 - 20) / step));
      const press = [width / 2 - step * count, thumbBox.y + thumbBox.height / 3];
      await (touch ? page.touchscreen.tap(...press) : page.mouse.click(...press));
      await page.waitForTimeout(800);
      const f = { ...(await state()), ...(await heroThumbRow(page)) };
      check(`${width}: pressing a thumb ${count} to the left centers it`, f.now === HERO_TOTAL + 1 - count && Math.abs(f.centerOff) <= 2, JSON.stringify(f));
      check(`${width}: swipes and presses never leave the page`, page.url().endsWith("/ja/"), page.url());
      if (touch) {
        // 小窓・大きな画像の上で縦に指を動かしたら、ページがスクロールする（横に流す仕組みが、縦の動きを止めていない）。
        // 見出しの上は、この確かめ方そのものが効いているかの比べ用
        const imageBox = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').boundingBox();
        const headBox = await page.locator("h1").boundingBox();
        for (const [name, y] of [["heading (control)", headBox.y + 20], ["thumb row", press[1]], ["big image", imageBox.y + imageBox.height / 2]]) {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.waitForTimeout(200);
          await down(width / 2, y);
          for (let i = 1; i <= 12; i++) {
            await move(width / 2, y - i * 12);
            await page.waitForTimeout(25);
          }
          const scrolled = await page.evaluate(() => window.scrollY);
          await up();
          await page.waitForTimeout(600);
          const g = await state();
          check(`${width}: vertical swipe on the ${name} scrolls the page and keeps the slide`, scrolled > 60 && g.now === f.now, `scrollY=${scrolled} now=${g.now}/${f.now}`);
        }
      }
      await context.close();
    }
  });
}

// とても広い画面で離れた小窓を押しても、動いている途中も、大きな画像と小窓の列の両端が途切れない（枚数が減ると複製が足りなくなる。docs/decisions/0034）
{
  await section("hero-wide", async () => {
    for (const width of [2560, 3840]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      const carousel = page.locator('[aria-roledescription="carousel"]');
      await carousel.locator('button[aria-label="自動再生を停止"]').click();
      const real = carousel.locator("ul li:not([aria-hidden]) button");
      const nowOf = () => real.evaluateAll((els) => els.findIndex((el) => el.getAttribute("aria-current") === "true") + 1);
      const press = async (count) => {
        const row = await carousel.locator("ul").boundingBox();
        // 押してから動き終わるまでの間、毎コマ、両方の列の端を測る
        const measured = page.evaluate(
          () =>
            new Promise((done) => {
              const box = document.querySelector('[aria-roledescription="carousel"]');
              const rows = [box.querySelector('[aria-roledescription="slide"]').parentElement, box.querySelector("ul")];
              const until = performance.now() + 1200;
              let gap = 0;
              const tick = () => {
                for (const r of rows) gap = Math.max(gap, r.firstElementChild.getBoundingClientRect().left, document.documentElement.clientWidth - r.lastElementChild.getBoundingClientRect().right);
                if (performance.now() < until) requestAnimationFrame(tick);
                else done(Math.round(gap));
              };
              tick();
            }),
        );
        await page.mouse.click(width / 2 + 196 * count, row.y + row.height / 3);
        return measured;
      };
      for (let i = 0; i < HERO_TOTAL && (await nowOf()) !== 1; i++) {
        await carousel.locator('button[aria-label="前のスライド"]').click();
        await page.waitForTimeout(900);
      }
      const left = await press(-5);
      const afterLeft = await nowOf();
      for (let i = 0; i < HERO_TOTAL && (await nowOf()) !== HERO_TOTAL; i++) {
        await carousel.locator('button[aria-label="次のスライド"]').click();
        await page.waitForTimeout(900);
      }
      const right = await press(5);
      const afterRight = await nowOf();
      const wrap = (n) => ((n - 1 + HERO_TOTAL * 2) % HERO_TOTAL) + 1;
      check(`${width}: pressing a far thumb never shows the end of the rows`, left === 0 && right === 0 && afterLeft === wrap(1 - 5) && afterRight === wrap(HERO_TOTAL + 5), JSON.stringify({ left, right, afterLeft, afterRight }));
      await carousel.screenshot({ path: `${outDir}/w${width}-hero-wide.png` });
      await context.close();
    }
  });
}

// トップのスライドの自動送りと、パソコンでのめくり方（2026-12-24。docs/decisions/0029）
{
  await section("hero-auto", async () => {
    const nowOf = (page) => page.locator('[aria-roledescription="carousel"] ul li:not([aria-hidden]) button').evaluateAll((els) => els.findIndex((el) => el.getAttribute("aria-current") === "true") + 1);
    const HOLD = 6500; // 間隔（5 秒）より長く待って、動かないことを確かめる

    // 自動で進まない端末：スマホ・タブレット（指）と、「動きを減らす」設定のパソコン。止めるボタンも出さない
    for (const [name, options] of [
      ["phone 390", { viewport: { width: 390, height: 1200 }, hasTouch: true, isMobile: true }],
      ["tablet 820", { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }],
      ["desktop reduced motion", { viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" }],
    ]) {
      const context = await browser.newContext({ ...options, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(HOLD);
      const buttons = await page.locator('[aria-roledescription="carousel"] button[aria-label^="自動再生"]').count();
      check(`${name}: hero does not move by itself`, (await nowOf(page)) === 1 && buttons === 0, `now=${await nowOf(page)} buttons=${buttons}`);
      await context.close();
    }

    // 矢印が、真ん中の画像の左右のふちに、欠けずに出ているか。止めるボタンが画像の右上の中にあるか
    for (const width of [768, 1024, 1280, 1800]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      const carousel = page.locator('[aria-roledescription="carousel"]');
      // 測っている途中で自動で進まないよう、先に止める
      await carousel.locator('button[aria-label="自動再生を停止"]').click();
      await page.waitForTimeout(1000);
      const slide = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').boundingBox();
      const prev = await carousel.locator('button[aria-label="前のスライド"]').boundingBox();
      const next = await carousel.locator('button[aria-label="次のスライド"]').boundingBox();
      const pause = await carousel.locator('button[aria-label^="自動再生"]').boundingBox();
      const gapL = Math.round(slide.x - (prev.x + prev.width / 2));
      const gapR = Math.round(next.x + next.width / 2 - (slide.x + slide.width));
      const right = await page.evaluate(() => document.documentElement.clientWidth);
      check(`${width}: hero arrows sit on the edges of the center image`, Math.abs(gapL - 10) <= 1 && Math.abs(gapR - 10) <= 1 && prev.x >= 0 && next.x + next.width <= right, JSON.stringify({ gapL, gapR }));
      check(`${width}: hero pause button is inside the center image`, pause.x > slide.x && pause.x + pause.width < slide.x + slide.width && pause.y > slide.y && pause.width >= 44, JSON.stringify(pause));
      await carousel.screenshot({ path: `${outDir}/w${width}-hero-auto.png` });
      await context.close();
    }

    // 窓の低いノートパソコン（スライドの下が切れて見える）でも、開いてすぐ自動で進む
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 580 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      const before = await nowOf(page);
      await page.waitForTimeout(HOLD);
      check("low window 1280x580: hero moves by itself", (await nowOf(page)) !== before, `${before} -> ${await nowOf(page)}`);
      await context.close();
    }

    // パソコン：自動で進む・止まる・めくる
    const size = { width: 1280, height: 900 };
    const context = await browser.newContext({ viewport: size, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    const page = await context.newPage();
    await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
    const carousel = page.locator('[aria-roledescription="carousel"]');
    const box = await carousel.locator('[aria-roledescription="slide"]:not([aria-hidden])').boundingBox();
    const mid = { x: size.width / 2, y: box.y + 80 };
    const away = () => page.mouse.move(size.width / 2, box.y - 60, { steps: 8 });
    const over = () => page.mouse.move(mid.x, mid.y, { steps: 8 });
    const reach = (n, timeout) =>
      page
        .waitForFunction((want) => [...document.querySelectorAll('[aria-roledescription="carousel"] ul li:not([aria-hidden]) button')].findIndex((el) => el.getAttribute("aria-current") === "true") + 1 === want, n, { timeout, polling: 50 })
        .then(() => true)
        .catch(() => false);

    // 1. 何もしなければ、5 秒ごとに 1 枚ずつ
    const start = await nowOf(page);
    const wrap = (n) => ((n - 1 + HERO_TOTAL) % HERO_TOTAL) + 1;
    await away();
    const first = await reach(wrap(start + 1), 9000);
    const t0 = Date.now();
    const second = await reach(wrap(start + 2), 9000);
    const interval = Date.now() - t0;
    check("desktop: hero moves to the next slide every 5 seconds", first && second && interval > 4500 && interval < 6500, `start=${start} interval=${interval}`);
    await page.waitForTimeout(1000);
    const centered = await heroThumbRow(page);
    check("desktop: thumb row follows the auto move", centered.rows === 1 && Math.abs(centered.centerOff) <= 2, JSON.stringify(centered));

    // 2. マウスを乗せている間は止まり、外すとまた進む
    await over();
    const held = await nowOf(page);
    await page.waitForTimeout(HOLD);
    check("desktop: hero waits while the mouse is on it", (await nowOf(page)) === held, `${held} -> ${await nowOf(page)}`);

    // 3. つかんで引く。離しても、画像のリンクは開かない
    await page.mouse.move(mid.x + 120, mid.y, { steps: 6 });
    const cursor = await page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [mid.x + 120, mid.y]);
    await page.mouse.down();
    await page.mouse.move(mid.x - 180, mid.y, { steps: 25 });
    const grabbing = await carousel.locator('[aria-roledescription="slide"]').first().evaluate((el) => getComputedStyle(el.parentElement).cursor);
    await carousel.screenshot({ path: `${outDir}/desktop-hero-grab.png` });
    await page.mouse.up();
    await page.waitForTimeout(900);
    check("desktop: dragging with the mouse turns one slide and opens nothing", (await nowOf(page)) === wrap(held + 1) && page.url().endsWith("/ja/"), `${held} -> ${await nowOf(page)} ${page.url()}`);
    check("desktop: hero shows the grab cursor", cursor === "grab" && grabbing === "grabbing", `${cursor} / ${grabbing}`);

    // 4. トラックパッドの横送り。1 回の送り（余韻まで）で 1 枚。縦はページのスクロール
    const send = async (sizes) => {
      const from = Date.now();
      for (const d of sizes) {
        await page.mouse.wheel(d, 0);
        await page.waitForTimeout(16);
      }
      return Date.now() - from;
    };
    const flick = async (sign) => {
      await send([4, 12, 30, 44, 38, 30, 22, 15, 9, 5, 3, 2, 1].map((d) => sign * d));
      await page.waitForTimeout(900);
      return nowOf(page);
    };
    const w0 = await nowOf(page);
    const w1 = await flick(1);
    const w2 = await flick(1);
    const w3 = await flick(-1);
    check("desktop: one sideways trackpad swipe turns one slide", w1 === wrap(w0 + 1) && w2 === wrap(w0 + 2) && w3 === w1, `${w0} -> ${w1} -> ${w2} -> ${w3}`);
    // 長い余韻：だんだん弱まる間に、量の揺れと、2 つ分がまとまった大きな知らせ（35・24）が混ざっても 1 枚
    const longTail = [6, 20, 45, 60, 55, 48, 42, 37, 33, 30, 28, 26, 25, 24, 23, 22, 21, 20, 19, 19, 35, 18, 17, 19, 16, 15, 14, 15, 13, 12, 24, 11, 11, 10, 11, 9, 8, 9, 7, 7, 6, 7, 5, 5, 4, 5, 3, 3, 2, 3, 2, 1, 2, 1, 1];
    const tailMs = await send(longTail);
    await page.waitForTimeout(900);
    const w4 = await nowOf(page);
    check("desktop: a long fading trackpad swipe still turns one slide", tailMs > 800 && w4 === wrap(w3 + 1), `${tailMs}ms ${w3} -> ${w4}`);
    // 指を付けたまま、ゆっくり送っても 1 枚
    const slowMs = await send(Array.from({ length: 50 }, (_, i) => -(i % 9 === 8 ? 6 : 10)));
    await page.waitForTimeout(900);
    const w5 = await nowOf(page);
    check("desktop: a slow sideways trackpad drag turns one slide", slowMs > 800 && w5 === w3, `${slowMs}ms ${w4} -> ${w5}`);
    // 余韻が消える前にもう一度送ったら、続けて次へ
    await send([...longTail.slice(0, 48), 12, 30, 44, 38, 30, 22, 15, 9, 5, 3, 2, 1]);
    await page.waitForTimeout(900);
    const w6 = await nowOf(page);
    check("desktop: a second swipe during the fade turns the next slide", w6 === wrap(w5 + 2), `${w5} -> ${w6}`);
    await page.mouse.wheel(3, 200);
    await page.waitForTimeout(400);
    const scrolled = await page.evaluate(() => window.scrollY);
    check("desktop: vertical wheel on the hero scrolls the page and keeps the slide", scrolled > 100 && (await nowOf(page)) === w6, `scrollY=${scrolled}`);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(300);

    // 5. 左右にのぞいている画像を押すと、真ん中に来る（ページは移らない）
    await page.mouse.move(size.width - 90, mid.y, { steps: 10 });
    await page.mouse.click(size.width - 90, mid.y);
    await page.waitForTimeout(900);
    const n1 = await nowOf(page);
    await page.mouse.click(90, mid.y);
    await page.waitForTimeout(900);
    check("desktop: pressing a side image centers it", n1 === wrap(w6 + 1) && (await nowOf(page)) === w6 && page.url().endsWith("/ja/"), `${w6} -> ${n1} -> ${await nowOf(page)}`);

    // 6. 矢印
    await carousel.locator('button[aria-label="次のスライド"]').click();
    await page.waitForTimeout(900);
    check("desktop: next arrow turns one slide", (await nowOf(page)) === wrap(w6 + 1));
    await carousel.screenshot({ path: `${outDir}/desktop-hero-arrow-hover.png` });

    // 7. 最後の次は最初へ続く
    for (let i = 0; i < HERO_TOTAL && (await nowOf(page)) !== HERO_TOTAL; i++) {
      await carousel.locator('button[aria-label="前のスライド"]').click();
      await page.waitForTimeout(900);
    }
    check("desktop: previous arrow reaches the last slide", (await nowOf(page)) === HERO_TOTAL, String(await nowOf(page)));
    await away();
    check("desktop: hero goes on from the last slide to the first", await reach(1, 9000));

    // 8. 止めるボタン
    const toggle = carousel.locator('button[aria-label^="自動再生"]');
    await toggle.click();
    await away();
    const p0 = await nowOf(page);
    await page.waitForTimeout(HOLD);
    check("desktop: pause button stops the hero", (await nowOf(page)) === p0 && (await toggle.getAttribute("aria-label")) === "自動再生を開始", `${p0} -> ${await nowOf(page)}`);
    await carousel.screenshot({ path: `${outDir}/desktop-hero-stopped.png` });
    await toggle.click();
    check("desktop: pressing it again starts the hero without moving the mouse away", await reach(wrap(p0 + 1), 9000));
    await away();

    // 9. キーボードで選んでいる間は止まる
    await toggle.focus();
    await page.keyboard.press("Tab");
    const k0 = await nowOf(page);
    const inSlide = await page.evaluate(() => !!document.activeElement?.closest('[aria-roledescription="slide"]'));
    await page.waitForTimeout(HOLD);
    check("desktop: hero waits while a slide has keyboard focus", inSlide && (await nowOf(page)) === k0, `inSlide=${inSlide} ${k0} -> ${await nowOf(page)}`);
    await page.evaluate(() => document.activeElement?.blur());

    // 10. 画面の外にある間は進まない
    await page.evaluate(() => window.scrollTo({ top: 2400, behavior: "instant" }));
    await page.waitForTimeout(300);
    const s0 = await nowOf(page);
    await page.waitForTimeout(HOLD);
    check("desktop: hero waits while it is off screen", (await nowOf(page)) === s0, `${s0} -> ${await nowOf(page)}`);

    // 11. タブの裏にある間は進まない（裏に回った知らせを、見せかけで送る）
    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(HOLD);
    const stay = await nowOf(page);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    check("desktop: hero waits while the tab is hidden, then goes on", stay === s0 && (await reach(wrap(s0 + 1), 9000)), `${s0} -> ${stay} -> ${await nowOf(page)}`);

    await context.close();
  });
}

// ホームページ制作の「3つのデザイン」の体験版：対象別の見本サイト（/sample-site/<名前>/）へ向くか、見本が崩れずに開くか（2026-12-21）
{
  await section("web-design-samples", async () => {
    const samples = { classic: "shop", modern: "artist", natural: "school" };
    for (const [vp, viewport] of [["mobile", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]]) {
      // スクロールで出てくる部品も全体の画像に写るよう、動きを止めて撮る
      const context = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(base, "")}`));
      await page.goto(`${base}/ja/business/web/personal/`, { waitUntil: "networkidle" });
      const hrefs = await page.locator("#designs a").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("href")))]);
      check(`${vp}: web/personal designs link to the 3 sample sites`, Object.values(samples).every((n) => hrefs.some((h) => h.endsWith(`/sample-site/${n}/`))) && !hrefs.some((h) => h.includes("/template-demo/")), hrefs.join(" "));
      await page.locator("#designs").scrollIntoViewIfNeeded();
      await page.locator("#designs").screenshot({ path: `${outDir}/${vp}-ja-web-designs.png` });
      for (const name of Object.values(samples)) {
        const res = await page.goto(`${base}/sample-site/${name}/`, { waitUntil: "networkidle" });
        check(`${vp}: sample ${name} opens`, res?.status() === 200, String(res?.status()));
        check(`${vp}: sample ${name} is noindex`, (await page.locator('meta[name="robots"][content="noindex"]').count()) === 1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${vp}: sample ${name} has no horizontal overflow`, overflow <= 0, String(overflow));
        // 体験版の帯から、デザインを選んだ申込フォームと、制作のページへ戻れる
        const design = Object.keys(samples).find((k) => samples[k] === name);
        check(`${vp}: sample ${name} band links to apply (${design}) and back`, (await page.locator(`.straura-demo-band a[href*="/ja/business/web/apply/?template=${design}&from=demo"]`).count()) === 1 && (await page.locator('.straura-demo-band a[href$="/ja/business/web/personal/#designs"]').count()) === 1);
        await page.screenshot({ path: `${outDir}/${vp}-sample-${name}-top.png` });
        await page.screenshot({ path: `${outDir}/${vp}-sample-${name}.png`, fullPage: true });
      }
      // 音楽をする人・教える人に向けた見本 10 個（2026-12-31。music-samples/）
      for (const name of ["violin", "piano", "cello", "quartet", "voice", "flute", "luthier", "orchestra", "festival", "arrange"]) {
        check(`${vp}: designs link to the music sample ${name}`, hrefs.some((h) => h.endsWith(`/sample-site/${name}/`)));
        const res = await page.goto(`${base}/sample-site/${name}/`, { waitUntil: "networkidle" });
        check(`${vp}: music sample ${name} opens`, res?.status() === 200 && (await page.locator("main h1").count()) === 1, String(res?.status()));
        check(`${vp}: music sample ${name} is noindex`, (await page.locator('meta[name="robots"][content="noindex"]').count()) === 1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${vp}: music sample ${name} has no horizontal overflow`, overflow <= 0, String(overflow));
        check(`${vp}: music sample ${name} band links to apply and back`, (await page.locator('.straura-demo-band a[href$="/ja/business/web/apply/?from=demo"]').count()) === 1 && (await page.locator('.straura-demo-band a[href$="/ja/business/web/personal/#designs"]').count()) === 1);
        await page.screenshot({ path: `${outDir}/${vp}-music-${name}-top.png` });
      }
      check(`${vp}: design samples have no errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  });
}

// 縦に長い案内ページの目次（2026-12-22）：全部の項目を押して、飛んだ先の見出しが上の帯に隠れず、すぐ下に来るか
{
  await section("page-toc", async () => {
    const all = ["ja", "en", "de", "fr", "es", "it"];
    const pages = [["business/web/personal", ["ja"]], ["business/web/advisory", ["ja", "en"]], ["business/web/company", ["ja", "en"]], ["bowing", all], ["recording", all]];
    for (const [vp, viewport] of [["w320", { width: 320, height: 640 }], ["mobile", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]]) {
      const context = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const button = page.locator('button.fixed[aria-haspopup="dialog"]');
      const dialog = page.locator("main dialog[open]");
      for (const [path, langs] of pages) {
        for (const lang of langs) {
          const name = `${vp}: ${lang}/${path} toc`;
          await page.goto(`${base}/${lang}/${path}/`, { waitUntil: "networkidle" });
          const screens = await page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight);
          if (vp === "mobile") check(`${name} is on a long page`, screens > 6, screens.toFixed(1));
          await button.click();
          const links = await dialog.locator("ol a").count();
          check(`${name} opens with items`, links >= 5, String(links));
          const fit = await dialog.evaluate((d) => ({ wide: d.scrollWidth - d.clientWidth, right: Math.round(d.getBoundingClientRect().right - window.innerWidth) }));
          check(`${name} has no horizontal overflow`, fit.wide <= 0 && fit.right <= 0, JSON.stringify(fit));
          if (lang === "ja" || path === "bowing") await shot(page, `${vp}-${lang}-toc-${path.replaceAll("/", "-")}`, false);
          const bad = [];
          for (let i = 0; i < links; i++) {
            // 体験版の小窓に重なる間はボタンが隠れるので、出ている所まで戻してから押す
            if (i > 0 && !(await button.isVisible())) await page.evaluate(() => window.scrollTo(0, 0));
            if (i > 0) await button.click();
            await dialog.locator("ol a").nth(i).click();
            await page.waitForTimeout(80);
            const r = await page.evaluate(() => {
              const id = decodeURIComponent(location.hash.slice(1));
              const el = document.getElementById(id);
              const head = document.querySelector("header").getBoundingClientRect().bottom;
              const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
              return { id, gap: el ? Math.round(el.getBoundingClientRect().top - head) : null, atEnd, focused: document.activeElement === el, open: !!document.querySelector("main dialog[open]") };
            });
            if (r.gap === null || r.gap < 0 || (r.gap > 40 && !r.atEnd) || !r.focused || r.open) bad.push(JSON.stringify(r));
          }
          check(`${name} jumps to every heading below the header`, bad.length === 0, bad.join(" "));
          // もう一度開くと、今いる所に印が付く。Esc で閉じる
          if (!(await button.isVisible())) await page.evaluate(() => window.scrollBy(0, -300));
          await button.click();
          check(`${name} marks the current section`, (await dialog.locator('a[aria-current="location"]').count()) === 1);
          await page.keyboard.press("Escape");
          check(`${name} closes with Esc`, (await dialog.count()) === 0);
          // いちばん下では、フッターの文字に重ならないよう隠れる
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(100);
          check(`${name} button hides at the very end`, !(await button.isVisible()));
        }
      }
      // 区切りごと飛ぶリンク（体験版からの戻り先 #designs など）も、上の帯に隠れない
      for (const [path, id] of [["business/web/personal", "designs"], ["business/web/personal", "pricing"], ["business/web/company", "estimate"], ["bowing", "order"]]) {
        await page.goto(`${base}/ja/${path}/#${id}`, { waitUntil: "networkidle" });
        const gap = await page.evaluate((x) => Math.round(document.getElementById(x).getBoundingClientRect().top - document.querySelector("header").getBoundingClientRect().bottom), id);
        check(`${vp}: ja/${path} #${id} is not under the header`, gap >= 0, String(gap));
      }
      await page.goto(`${base}/ja/lessons/`, { waitUntil: "networkidle" });
      check(`${vp}: short page (lessons) has no toc`, (await button.count()) === 0);
      await context.close();
    }
  });
}

// ホームページのデザインを選ぶ横スワイプと小窓（2026-12-22）：小窓・矢印・スワイプで移り、真ん中のカードから見本が開くか
{
  await section("web-design-carousel", async () => {
    for (const [vp, viewport] of [["w320", { width: 320, height: 640 }], ["mobile", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]]) {
      for (const lang of ["ja", "en"]) {
        const context = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce", hasTouch: vp !== "desktop", isMobile: vp !== "desktop" });
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        const name = `${vp}: ${lang} design carousel`;
        await page.goto(`${base}/${lang}/business/web/personal/#designs`, { waitUntil: "networkidle" });
        const box = page.locator('#designs [aria-roledescription="carousel"]');
        const cards = box.locator("ul").first().locator("li:not([aria-hidden])");
        const all = box.locator("ul").first().locator("li");
        const thumbs = box.locator("ul").nth(1).locator("button");
        // いま真ん中にあるカードの番号と、真ん中からのずれ（px）
        const centered = () => all.evaluateAll((els) => {
          const mid = els[0].parentElement.getBoundingClientRect();
          const off = els.map((e) => Math.round(e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 - (mid.left + mid.width / 2)));
          const i = off.reduce((best, v, k) => (Math.abs(v) < Math.abs(off[best]) ? k : best), 0);
          return { i: i % (els.length / 3), off: off[i], at: i };
        });
        const marked = () => thumbs.evaluateAll((els) => els.map((e, i) => (e.getAttribute("aria-current") === "true" ? i : -1)).filter((i) => i >= 0).join(","));
        // 3 つのデザイン＋音楽家向けの見本 10 個（2026-12-31）
        const total = 13;
        check(`${name} has ${total} cards and ${total} thumbnails`, (await cards.count()) === total && (await thumbs.count()) === total);
        // 小窓は 1 列で、横に流れる（2 段にしない）
        const row = await box.locator("ul").nth(1).evaluate((el) => ({ tops: new Set([...el.children].map((li) => Math.round(li.getBoundingClientRect().top))).size, flows: el.scrollWidth > el.clientWidth }));
        check(`${name} thumbnails stay in one flowing row`, row.tops === 1 && row.flows, JSON.stringify(row));
        const size = await box.evaluate((el) => ({ h: Math.round(el.getBoundingClientRect().height), over: document.documentElement.scrollWidth - window.innerWidth }));
        check(`${name} has no horizontal overflow`, size.over <= 0, JSON.stringify(size));
        for (const i of [12, 7, 2, 1, 0]) {
          await thumbs.nth(i).click();
          await page.waitForTimeout(250);
          const at = await centered();
          check(`${name} thumbnail ${i + 1} centers its card`, at.i === i && Math.abs(at.off) <= 2 && (await marked()) === String(i), `${JSON.stringify(at)} marked=${await marked()}`);
          await page.waitForTimeout(150);
          await box.screenshot({ path: `${outDir}/${vp}-${lang}-design-carousel-${i + 1}.png`, style: "header, button.fixed { opacity: 0 !important; transition: none !important; }" });
        }
        // 端からのぞくカードを押すと、開かずに真ん中へ来る
        // 小窓を押すと画面が下へ動き、カードの上のほうが上の帯に隠れることがあるので、先頭にそろえ直してから押す
        await page.evaluate(() => document.getElementById("designs").scrollIntoView());
        const before = page.url();
        const peek = await cards.nth(1).boundingBox();
        const left = await all.nth(total - 1).boundingBox();
        check(`${name} neighbours peek on both sides`, !!peek && !!left && peek.x < viewport.width && left.x + left.width > 0, JSON.stringify({ left, peek }));
        await page.mouse.click(peek.x + 8, peek.y + 60);
        await page.waitForTimeout(250);
        check(`${name} peeking card moves to the center without opening`, page.url() === before && (await centered()).i === 1, page.url());
        if (vp === "desktop") {
          await box.locator("button").nth(1).click();
          await page.waitForTimeout(250);
          check(`${name} next arrow`, (await centered()).i === 2);
          await thumbs.nth(total - 1).click();
          await page.waitForTimeout(250);
          await box.locator("button").nth(1).click();
          await page.waitForTimeout(250);
          check(`${name} next arrow wraps to the first`, (await centered()).i === 0);
        } else {
          // 横に送って指を離すと、次のカードで止まる
          await box.locator("ul").first().evaluate((el) => el.scrollBy({ left: -el.clientWidth * 0.5 }));
          await page.waitForTimeout(500);
          const at = await centered();
          check(`${name} swipe snaps to a card`, at.i === 0 && Math.abs(at.off) <= 2 && (await marked()) === "0", JSON.stringify(at));
        }
        // 同じ向きにめくり続けても終わらず、止まると真ん中の組に戻っている
        for (let n = 0; n < 5; n++) {
          await box.locator("ul").first().evaluate((el) => el.scrollBy({ left: el.children[1].offsetLeft - el.children[0].offsetLeft }));
          await page.waitForTimeout(300);
        }
        const looped = await centered();
        // 動いている途中に続けて押しても、押した回数ぶん進む（動きを減らさない設定で確かめる）
        if (vp === "desktop") {
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await thumbs.nth(0).click();
          await page.waitForTimeout(1200);
          for (let n = 0; n < 5; n++) {
            await box.locator("button").nth(1).click();
            await page.waitForTimeout(60);
          }
          await page.waitForTimeout(1500);
          const quick = await centered();
          check(`${name} counts quick arrow presses`, quick.i === 5 && quick.at >= total && quick.at < total * 2 && Math.abs(quick.off) <= 2, JSON.stringify(quick));
          // キーボードで隣のカードへ移ると、そのカードが真ん中に来る
          await thumbs.nth(0).click();
          await page.waitForTimeout(1200);
          await cards.nth(0).locator("a").focus();
          await page.keyboard.press("Tab");
          await page.waitForTimeout(1200);
          const tabbed = await centered();
          check(`${name} Tab centers the next card`, tabbed.i === 1 && Math.abs(tabbed.off) <= 2, JSON.stringify(tabbed));
          await page.emulateMedia({ reducedMotion: "reduce" });
        }
        check(`${name} loops without an end`, looped.i === 5 && looped.at >= total && looped.at < total * 2 && Math.abs(looped.off) <= 2, JSON.stringify(looped));
        await thumbs.nth(0).click();
        await page.waitForTimeout(300);
        // 画面の隅に浮かぶボタン（目次・先頭へ戻る）は、小窓に重ならない
        const hits = [];
        for (let y = 0; y <= viewport.height; y += 40) {
          await box.locator("ul").nth(1).evaluate((el, to) => window.scrollBy(0, el.getBoundingClientRect().bottom - to), y + 40);
          await page.waitForTimeout(60);
          hits.push(...(await box.locator("ul").nth(1).evaluate((el) => {
            const t = el.getBoundingClientRect();
            return [...document.querySelectorAll("button.fixed")].filter((b) => {
              const r = b.getBoundingClientRect();
              return getComputedStyle(b).visibility === "visible" && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
            }).map((b) => `${b.textContent.trim() || b.title}@${Math.round(t.bottom)}`);
          })));
        }
        check(`${name} floating buttons never cover the thumbnails`, hits.length === 0, hits.join(" "));
        if (vp !== "desktop") {
          await page.evaluate(() => document.getElementById("designs").scrollIntoView());
          await page.waitForTimeout(150);
          await shot(page, `${vp}-${lang}-design-carousel-screen`, false);
        }
        check(`${name} fits the screen under the header`, vp === "w320" || size.h <= viewport.height - 100, String(size.h));
        await cards.nth(0).locator("a").click();
        await page.waitForURL(/sample-site\/shop\//);
        check(`${name} center card opens the sample`, page.url().includes("/sample-site/shop/"), page.url());
        await context.close();
      }
    }
    // 開いた直後と、画面の大きさが変わったあとも、選んでいるデザインが真ん中のまま（2026-12-22 の検品: 全体の撮影のあと隣へずれていた）
    for (const [vp, viewport] of [["mobile", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]]) {
      const context = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "no-preference" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const name = `${vp}: design carousel stays centered`;
      await page.goto(`${base}/ja/business/web/personal/`, { waitUntil: "networkidle" });
      const box = page.locator('#designs [aria-roledescription="carousel"]');
      const state = () => box.evaluate((el) => {
        const track = el.querySelector("ul");
        const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
        const off = [...track.children].slice(track.children.length / 3, (track.children.length / 3) * 2).map((li) => Math.round(li.getBoundingClientRect().left + li.offsetWidth / 2 - mid));
        const marked = [...el.querySelectorAll(":scope > ul button")].findIndex((b) => b.getAttribute("aria-current") === "true");
        return { off, marked };
      });
      const stays = async (when, i) => {
        await page.waitForTimeout(1000);
        const r = await state();
        check(`${name} ${when}`, Math.abs(r.off[i]) <= 2 && r.marked === i, JSON.stringify(r));
      };
      await stays("after opening", 0);
      await page.setViewportSize({ width: viewport.width, height: viewport.height + 300 });
      await stays("after a height change", 0);
      await page.setViewportSize({ width: viewport.width + 180, height: viewport.height });
      await stays("after a width change", 0);
      await page.setViewportSize(viewport);
      await page.screenshot({ fullPage: true });
      await stays("after a full-page capture", 0);
      await box.locator("ul").nth(1).locator("button").nth(2).click();
      await page.waitForTimeout(1200);
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
      await stays("on the chosen design after rotating", 2);
      await context.close();
    }
  });
}

// 楽譜の作品ページの運指・運弓の案内（2026-12-13 claude-hub #205）。ヴァイオリンの楽譜がある作品だけに出て、
// 「誤りの報告」のすぐ後（ダウンロードと広告枠の隣ではない所）にあり、スマホの幅 320・390 で崩れないか
{
  await section("bowing-banner", async () => {
    const banner = 'aside[aria-label="この楽譜に運指・ボウイングを付けませんか？"]';
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      for (const [work, expected] of [["beethoven-string-quartet-1", true], ["sibelius-violin-concerto", true], ["chopin-ballade-1", false], ["dvorak-cello-concerto", false]]) {
        await page.goto(`${base}/ja/scores/${work}/`, { waitUntil: "networkidle" });
        const count = await page.locator(banner).count();
        check(`${width}: ${work} bowing banner ${expected ? "shown" : "hidden"}`, count === (expected ? 1 : 0), String(count));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${width}: ${work} has no horizontal overflow`, overflow <= 0, String(overflow));
        if (!expected || count !== 1) continue;
        // すぐ前が「誤りの報告」で、ダウンロードの欄（#scores の section）の中ではない
        const place = await page.locator(banner).evaluate((el) => ({
          prev: el.previousElementSibling?.getAttribute("aria-labelledby") ?? el.previousElementSibling?.tagName ?? "",
          inScores: !!el.closest('section[aria-labelledby="scores"]'),
        }));
        check(`${width}: ${work} bowing banner follows the report box`, place.prev === "report" && !place.inScores, JSON.stringify(place));
        const href = (await page.locator(`${banner} a`).getAttribute("href")) ?? "";
        check(`${width}: ${work} bowing link carries the title`, href.includes("service=bowing") && href.includes("title="), href.slice(0, 120));
        await page.locator(banner).scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${outDir}/w${width}-bowing-${work}.png` });
      }
      await context.close();
    }
  });
}

// 作品の概要文（2026-12-13 claude-hub #147 の概要の無い作品の穴埋め）。概要の段落と「参考資料」の IMSLP のリンクが出て、
// 長い日本語・独語の文がスマホの幅 320・390 ではみ出さないか
{
  await section("work-summary", async () => {
    const cases = [
      ["ja", "schubert-piano-quintet-trout", "D.550"],
      ["de", "franck-piano-quintet", "Marsick-Quartett"],
      ["de", "rieding-violin-concerto-op35", "Klavierbegleitung"],
      ["de", "brahms-viola-sonata-1", "Bratsche"],
      ["ja", "chopin-cello-sonata-op65", "フランショーム"],
      ["ja", "haydn-cello-sonatas-grutzmacher", "グリュッツマッハー"],
      ["de", "arensky-variations-op35a", "Tschaikowskys"],
    ];
    for (const width of [320, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      for (const [locale, work, phrase] of cases) {
        await page.goto(`${base}/${locale}/scores/${work}/`, { waitUntil: "networkidle" });
        const summary = page.locator("p", { hasText: phrase }).first();
        const shown = (await summary.count()) === 1;
        check(`${width}: ${locale} ${work} shows the summary`, shown, phrase);
        const imslp = await page.locator('a[href*="imslp.org"]', { hasText: "IMSLP" }).count();
        check(`${width}: ${locale} ${work} shows the IMSLP reference`, imslp >= 1, String(imslp));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${width}: ${locale} ${work} has no horizontal overflow`, overflow <= 0, String(overflow));
        if (shown) await summary.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${outDir}/w${width}-summary-${locale}-${work}.png` });
      }
      await context.close();
    }
  });
}

// 楽器違いの版（2026-12-21 運営者の指示「各楽器のアレンジを1ページに」）。コル・ニドライで「楽器を選ぶ」のボタンが楽器の数だけ出て、
// 押すとその楽器の見出しがヘッダーに隠れずに見え、スマホの幅ではみ出さないか
{
  await section("work-arrangements", async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(`${base}/ja/scores/bruch-kol-nidrei/`, { waitUntil: "networkidle" });
    const nav = page.locator('nav[aria-labelledby="arrangements-nav"]');
    const links = await nav.locator("a").count();
    check("390: kol nidrei shows 3 instrument links", links === 3, String(links));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check("390: kol nidrei has no horizontal overflow", overflow <= 0, String(overflow));
    await nav.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${outDir}/mobile-ja-work-arrangements.png` });
    await nav.locator("a", { hasText: "ヴィオラとピアノ" }).click();
    await page.waitForTimeout(400);
    const pos = await page.evaluate(() => {
      const h = document.querySelector("#arr-viola-piano h3")?.getBoundingClientRect();
      const header = document.querySelector("header")?.getBoundingClientRect();
      return { top: h ? h.top : -1, headerBottom: header ? header.bottom : 0 };
    });
    check("390: viola heading is not hidden under the header", pos.top >= pos.headerBottom && pos.top < 844, JSON.stringify(pos));
    await page.screenshot({ path: `${outDir}/mobile-ja-work-arrangements-jump.png` });
    await context.close();
  });
}

// 楽譜の「役に立った」とコメント（決定 0033）。確認用ビルドの見本で、押す・取り消す・開く・書くを確かめて撮る
{
  await section("work-feedback", async () => {
    for (const [vp, width, height] of [["mobile", 390, 844], ["desktop", 1280, 900]]) {
      const context = await browser.newContext({ viewport: { width, height }, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const url = `${base}/ja/scores/haydn-string-quartet-op64-1/`;
      await page.goto(url, { waitUntil: "networkidle" });
      const btn = page.locator("button[aria-pressed]", { hasText: "役に立った" });
      const n = async () => Number(((await btn.innerText()).match(/\d+/) ?? [])[0] ?? 0);
      const first = await n();
      check(`${vp}: helpful starts unpressed with a count`, (await btn.getAttribute("aria-pressed")) === "false" && first > 0, String(first));
      const h = (await btn.boundingBox())?.height ?? 0;
      check(`${vp}: helpful button is at least 44px tall`, h >= 44, String(h));
      await page.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-top.png` });
      await btn.click();
      check(`${vp}: pressing helpful adds one`, (await n()) === first + 1 && (await btn.getAttribute("aria-pressed")) === "true", String(await n()));
      await page.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-pressed.png` });
      await page.reload({ waitUntil: "networkidle" });
      check(`${vp}: helpful stays pressed after reload`, (await btn.getAttribute("aria-pressed")) === "true" && (await n()) === first + 1, String(await n()));
      await btn.click();
      check(`${vp}: pressing again takes it back`, (await n()) === first && (await btn.getAttribute("aria-pressed")) === "false", String(await n()));

      // サイトの中でほかのページへ移って戻っても、押した状態と数が合っている（2026-12-24 検品の指摘）
      await btn.click();
      await page.locator('main nav a[href*="/composers/"]').first().click();
      await page.waitForURL("**/ja/composers/**");
      await page.goBack({ waitUntil: "networkidle" });
      check(`${vp}: helpful count matches after moving inside the site`, (await btn.getAttribute("aria-pressed")) === "true" && (await n()) === first + 1, String(await n()));
      await btn.click();

      const box = page.locator('section[aria-labelledby="comments"]');
      const open = box.locator("button", { hasText: "件のコメントを表示" });
      check(`${vp}: comments are folded at first`, (await open.innerText()).trim() === "全3件のコメントを表示" && !(await box.locator("li").first().isVisible()), await open.innerText());
      await page.locator('header a[href="#comments"]').click();
      await page.waitForTimeout(300);
      const pos = await page.evaluate(() => ({ top: document.querySelector("#comments").getBoundingClientRect().top, bar: document.querySelector("header").getBoundingClientRect().bottom }));
      check(`${vp}: comments heading is not hidden under the header`, pos.top >= pos.bar && pos.top < height, JSON.stringify(pos));
      await page.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-folded.png` });
      await open.click();
      await page.waitForTimeout(300);
      check(`${vp}: comments open`, (await box.locator("li:visible").count()) === 3, String(await box.locator("li:visible").count()));
      await box.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-open.png` });
      await box.locator("button", { hasText: "コメントを閉じる" }).click();
      check(`${vp}: comments close again`, (await box.locator("li:visible").count()) === 0);

      await box.locator("button", { hasText: "コメントを書く" }).click();
      const submit = box.locator('button[type="submit"]');
      await submit.click();
      check(`${vp}: empty comment is refused with a reason`, await box.locator('[role="alert"]', { hasText: "コメントを入力してください" }).isVisible());
      check(`${vp}: hidden field is not reachable`, (await box.locator('input[name="website"]').getAttribute("tabindex")) === "-1");
      await box.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-form.png` });
      await box.locator("textarea").fill("安い楽譜は https://example.com へ");
      await submit.click();
      check(`${vp}: comment with a link is refused with a reason`, await box.locator('[role="alert"]', { hasText: "リンク" }).isVisible());
      await box.locator("textarea").fill("第2ヴァイオリンの譜めくりが楽でした。");
      await submit.click();
      check(`${vp}: sent message says it is reviewed first`, await box.locator('[role="status"]', { hasText: "確認してから" }).isVisible());
      check(`${vp}: the write button comes back after sending`, (await box.locator("button", { hasText: "コメントを書く" }).count()) === 1 && !(await box.locator("textarea").isVisible()));
      await box.screenshot({ path: `${outDir}/${vp}-ja-work-feedback-sent.png` });
      await context.close();
    }
    // 「コメントを書く」は、曲名の下のものも、コメントの段のものも、1 回押すだけで書く欄が開いて見える（2026-12-26 運営者の指示）。本文にカーソルも入る
    // 見本では bruch-kol-nidrei だけコメントが 0 件。スマホは指の端末として開く（上の帯を留めない作りが動く）
    const look = (page) =>
      page.evaluate(() => {
        const form = document.querySelector('section[aria-labelledby="comments"] form').getBoundingClientRect();
        const body = document.activeElement.getBoundingClientRect();
        return { focus: document.activeElement.getAttribute("name"), form: Math.round(form.top), body: Math.round(body.bottom), bar: Math.round(document.querySelector("header").getBoundingClientRect().bottom), h: innerHeight };
      });
    for (const [vp, options] of [["mobile", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["desktop", { viewport: { width: 1280, height: 900 } }]]) {
      const context = await browser.newContext({ ...options, locale: "ja-JP", timezoneId: "Asia/Tokyo", reducedMotion: "reduce" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const press = (l) => (vp === "mobile" ? l.tap() : l.click());
      for (const lang of vp === "mobile" ? ["ja", "en", "de", "fr", "es", "it"] : ["ja"]) {
        await page.goto(`${base}/${lang}/scores/bruch-kol-nidrei/`, { waitUntil: "networkidle" });
        if (lang === "ja") await page.screenshot({ path: `${outDir}/${vp}-ja-write-before.png` });
        await press(page.locator("main button[aria-pressed] + button"));
        const s = await look(page);
        // スマホはキーボードが下の約 45% を隠すので、本文の欄が上の半分に入っていること
        check(`${vp} ${lang}: one press on the top link opens the comment form in view`, s.focus === "comment" && s.form >= Math.max(0, s.bar) && s.body <= (vp === "mobile" ? s.h * 0.5 : s.h), JSON.stringify(s));
        if (lang === "ja") await page.screenshot({ path: `${outDir}/${vp}-ja-write-after.png` });
      }
      await page.goto(`${base}/ja/scores/bruch-kol-nidrei/`, { waitUntil: "networkidle" });
      const box = page.locator('section[aria-labelledby="comments"]');
      const write = box.locator("button[aria-expanded]");
      await press(write);
      const s = await look(page);
      check(`${vp}: one press on the lower button also puts the cursor in the form`, s.focus === "comment" && s.form >= Math.max(0, s.bar) && s.body <= s.h, JSON.stringify(s));
      await press(write);
      const shut = await page.evaluate(() => ({ top: document.activeElement.getBoundingClientRect().top, bar: document.querySelector("header").getBoundingClientRect().bottom }));
      check(`${vp}: closing the form keeps the button below the header`, !(await box.locator("textarea").isVisible()) && shut.top >= shut.bar - 1, JSON.stringify(shut));
      // 送った後の知らせも、戻った上の帯に隠れない。続けて上からもう一度開ける
      await press(write);
      await page.keyboard.type("見本の書き込み");
      await press(box.locator('button[type="submit"]'));
      await box.locator("p[tabindex='-1']").waitFor();
      const sent = await page.evaluate(() => ({ top: document.activeElement.getBoundingClientRect().top, bar: document.querySelector("header").getBoundingClientRect().bottom, h: innerHeight }));
      check(`${vp}: the sent message is visible below the header`, sent.top >= sent.bar - 1 && sent.top < sent.h, JSON.stringify(sent));
      await press(page.locator("main button[aria-pressed] + button"));
      check(`${vp}: the form opens again from the top after sending`, (await look(page)).focus === "comment" && !(await box.locator("p[tabindex='-1']").isVisible()));
      // 欄の中や下で高さが変わっただけでは、画面を動かさない（2026-12-26 検品の指摘）
      if (vp === "mobile") {
        const nudge = async (y) => {
          await page.evaluate((v) => window.scrollBy(0, v), y);
          await page.waitForTimeout(200);
          return page.evaluate(() => window.scrollY);
        };
        const y1 = await nudge(60);
        await press(box.locator('button[type="submit"]'));
        await box.locator('[role="alert"]').waitFor();
        await page.waitForTimeout(300);
        const err = await page.evaluate(() => ({ y: window.scrollY, alert: Math.round(document.querySelector('section[aria-labelledby="comments"] [role="alert"]').getBoundingClientRect().bottom) }));
        check("mobile: a refused comment does not move the page", Math.abs(err.y - y1) <= 1 && err.alert <= 844 * 0.5, JSON.stringify({ y1, ...err }));
        await page.goto(`${base}/ja/scores/haydn-string-quartet-op64-1/`, { waitUntil: "networkidle" });
        await press(box.locator("button", { hasText: "コメントを書く" }));
        const y2 = await nudge(-60);
        await press(box.locator("button", { hasText: "件のコメントを表示" }));
        await page.waitForTimeout(300);
        const list = await page.evaluate(() => window.scrollY);
        check("mobile: opening the list while writing does not move the page", Math.abs(list - y2) <= 1 && (await box.locator("li:visible").count()) === 3, JSON.stringify({ y2, list }));
        await page.goto(`${base}/ja/scores/bruch-kol-nidrei/`, { waitUntil: "networkidle" });
        await press(page.locator("main button[aria-pressed] + button"));
      }
      // 押した後に、上へ「演奏動画」が遅れて差し込まれても、欄は画面に残る（位置を保つ機能の無いブラウザと同じ条件にする）
      await page.addStyleTag({ content: "html { overflow-anchor: none; }" });
      await page.evaluate(() => {
        const late = document.createElement("div");
        late.style.height = "600px";
        document.querySelector('section[aria-labelledby="comments"]').before(late);
      });
      await page.waitForTimeout(300);
      const late = await look(page);
      check(`${vp}: the form stays in view when something is inserted above it`, late.form >= Math.max(0, late.bar) && late.body <= late.h, JSON.stringify(late));
      if (vp === "mobile") {
        const unpinned = () => page.evaluate(() => document.documentElement.dataset.scoreTyping !== undefined);
        const go = async (f) => {
          await page.evaluate(f);
          await page.waitForTimeout(300);
        };
        check("mobile: the header is not pinned while writing", await unpinned());
        await go(() => window.scrollTo(0, 0));
        check("mobile: the header is pinned again after leaving the form", !(await unpinned()));
        // ほかのアプリから戻ると、画面の外の欄にも focus がもう一度出る
        await go(() => {
          const t = document.activeElement;
          t.blur();
          t.focus({ preventScroll: true });
        });
        check("mobile: focus on the off-screen form keeps the header pinned", !(await unpinned()) && (await page.evaluate(() => document.activeElement.getAttribute("name"))) === "comment");
        await go(() => document.activeElement.scrollIntoView({ block: "center" }));
        check("mobile: coming back to the form with the cursor in it unpins the header", await unpinned());
      }
      check(`${vp}: no page errors while writing a comment`, errors.length === 0, errors.join(" / "));
      await context.close();
    }
    // いちばん狭い幅で、6 言語とも横にはみ出さないか（開いた状態・書く欄を出した状態）
    const context = await browser.newContext({ viewport: { width: 320, height: 700 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    for (const lang of ["ja", "en", "de", "fr", "es", "it"]) {
      await page.goto(`${base}/${lang}/scores/haydn-string-quartet-op64-1/`, { waitUntil: "networkidle" });
      const buttons = page.locator('section[aria-labelledby="comments"] button[aria-expanded]');
      await buttons.nth(0).click();
      await buttons.nth(1).click();
      await page.waitForTimeout(200);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`320: ${lang} work page with comments open has no horizontal overflow`, over <= 0, String(over));
      if (lang === "de") {
        await page.screenshot({ path: `${outDir}/w320-de-work-feedback-top.png` });
        await page.locator('section[aria-labelledby="comments"]').screenshot({ path: `${outDir}/w320-de-work-feedback.png` });
      }
    }
    await context.close();
  });
}

// 作品ページの題名で作品番号が二重にならないか（2026-12-14。訳題の小文字の「op. 46 n° 2」と「Op.46-2」）
{
  await section("work-title-catalog", async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    for (const locale of ["de", "fr", "es", "it"]) {
      await page.goto(`${base}/${locale}/scores/dvorak-slavonic-dance-op46-2/`, { waitUntil: "networkidle" });
      const h1 = (await page.locator("h1").first().innerText()).replace(/\s+/g, " ");
      const title = await page.title();
      const n = (s) => (s.match(/46/g) ?? []).length;
      check(`${locale} slavonic dance h1 shows the opus once`, n(h1) === 1, h1);
      check(`${locale} slavonic dance <title> shows the opus once`, n(title) === 1, title);
      if (locale === "fr") await page.screenshot({ path: `${outDir}/w390-title-catalog-fr-dvorak.png` });
    }
    await context.close();
  });
}

// ホーム画面から開いたときの下の操作バー（StandaloneNavBar）。通常の撮影では出ないので、
// 確認用ビルドだけで効く ?standalone-preview=1 を付けて、広がった状態と縮んだ状態を撮る（2026-12-11）
{
  await section("standalone-nav", async () => {
    // 付けないときは出ない（通常のブラウザでは表示しない）
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/`, { waitUntil: "networkidle" });
      check("standalone: bar is hidden in a normal browser", (await page.locator('nav[aria-label="ページの移動"]').count()) === 0);
      await context.close();
    }
    const sizes = {
      "320": { width: 320, height: 640 },
      "390": { width: 390, height: 844 },
      "ipad-portrait": { width: 820, height: 1180 },
      "ipad-landscape": { width: 1180, height: 820 },
    };
    for (const [name, viewport] of Object.entries(sizes)) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, reducedMotion: "no-preference", locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${base}/ja/?standalone-preview=1`, { waitUntil: "networkidle" });
      const nav = page.locator('nav[aria-label="ページの移動"]');
      await nav.waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`standalone ${name}: no horizontal overflow`, overflow <= 0, String(overflow));
      // 広い画面でも端まで伸ばさない（中央に 600px まで）
      const bar = await page.locator("#standalone-address").evaluate((el) => {
        const row = el.closest("form").parentElement.parentElement.getBoundingClientRect();
        return { width: Math.round(row.width), center: Math.round(row.left + row.width / 2), mid: Math.round(window.innerWidth / 2) };
      });
      check(`standalone ${name}: bar is capped and centered`, bar.width <= 600 && Math.abs(bar.center - bar.mid) <= 2, JSON.stringify(bar));
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${outDir}/standalone-${name}-expanded.png` });
      // 下へスクロールすると、住所だけの小さな丸に縮む
      for (const y of [40, 160, 420]) {
        await page.evaluate((v) => window.scrollTo(0, v), y);
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(500);
      const pill = page.getByRole("button", { name: "アドレスバーを表示" });
      check(`standalone ${name}: collapses on scroll down`, await pill.isVisible());
      await page.screenshot({ path: `${outDir}/standalone-${name}-collapsed.png` });
      // 上へ戻すと広がる
      await page.evaluate(() => window.scrollTo(0, window.scrollY - 120));
      await page.waitForTimeout(500);
      check(`standalone ${name}: expands on scroll up`, await page.locator("#standalone-address").isVisible());
      check(`standalone ${name}: no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
      await context.close();
    }
  });
}

// 管理人のページの「発明品」と、ぴょこミニマル（/play/pyoko-minimal/）・ぴょこメトロ（/play/pyoko-metro/）・ぴょこシンセ（/play/pyoko-synth/）。docs/decisions/0039・0040・0043
{
  await section("inventions", async () => {
    for (const [width, height, touch] of [[320, 640, true], [360, 740, true], [390, 844, true], [768, 1024, true], [1280, 900, false]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(base, "")}`));
      for (const lang of width === 390 || width === 1280 ? ["ja", "en", "de", "fr", "es", "it"] : ["ja"]) {
        await page.goto(`${base}/${lang}/about/`, { waitUntil: "networkidle" });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${width}: ${lang} about has no horizontal overflow`, over <= 0, String(over));
        const block = page.locator("#inventions");
        await block.scrollIntoViewIfNeeded();
        // 真ん中の見出し・説明・ボタンが画像の中に収まり、説明が 2 行で切れていない
        const fits = await block.locator('[aria-roledescription="slide"]').evaluateAll((els) =>
          els.map((el) => {
            const box = el.getBoundingClientRect();
            const [title, copy] = el.querySelectorAll("p");
            return title.getBoundingClientRect().top >= box.top && copy.scrollHeight <= copy.clientHeight + 1;
          }),
        );
        check(`${width}: ${lang} invention banners fit their text`, fits.length === 4 && fits.every(Boolean), JSON.stringify(fits));
        await page.waitForTimeout(700); // 見出しが浮かび終わるまで
        await block.screenshot({ path: `${outDir}/w${width}-${lang}-inventions.png` });
      }
      await page.goto(`${base}/ja/about/`, { waitUntil: "networkidle" });
      const carousel = page.locator('#inventions [aria-roledescription="carousel"]');
      const order = await carousel.locator("ul li:not([aria-hidden]) button").allInnerTexts();
      check(`${width}: inventions are in order`, JSON.stringify(order.map((s) => s.trim())) === JSON.stringify(["ぴょこミニマル", "ぴょこメトロ", "ぴょこシンセ", "メトロノーム"]), order.join("→"));
      await carousel.scrollIntoViewIfNeeded();
      const box = await carousel.boundingBox();
      const card = await page.locator("article").first().boundingBox();
      check(`${width}: invention banners span the card`, Math.abs(box.width - card.width) <= 3, `${box.width} / ${card.width}`);
      // 流すと次の作品へ。1 枚目に戻して押すと、アプリが開く
      if (touch) {
        const cdp = await context.newCDPSession(page);
        const at = await carousel.locator('[aria-roledescription="slide"]').first().boundingBox();
        const y = at.y + 60;
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: width / 2 + 60, y }] });
        for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: width / 2 + 60 - i * 12, y }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        await carousel.locator('button[aria-label="自動再生を停止"]').click();
        await carousel.locator('button[aria-label="次のスライド"]').click();
      }
      await page.waitForTimeout(900);
      const now = () => carousel.locator("ul li:not([aria-hidden]) button").evaluateAll((els) => els.findIndex((el) => el.getAttribute("aria-current") === "true") + 1);
      check(`${width}: inventions move to pyoko metro`, (await now()) === 2, String(await now()));
      await carousel.screenshot({ path: `${outDir}/w${width}-ja-inventions-2.png` });
      await carousel.locator("ul li:not([aria-hidden]) button").first().click();
      await page.waitForTimeout(900);
      await carousel.locator('[aria-roledescription="slide"] a:not([tabindex="-1"])').click();
      await page.waitForURL(/\/play\/pyoko-minimal\/\?from=ja$/);
      await page.locator("#cv").waitFor();
      await page.waitForTimeout(800);
      const fit = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight, tray: Math.round(document.querySelector(".tray").getBoundingClientRect().height), font: document.fonts.check('700 16px "Zen Maru Gothic"', "新しい曲") }));
      check(`${width}: pyoko fits the screen`, fit.x <= 0 && (height < 700 || fit.y <= 1) && fit.font, JSON.stringify(fit));
      await page.screenshot({ path: `${outDir}/w${width}-pyoko-1-first.png` });
      await page.locator("#play").click();
      await page.waitForTimeout(6000);
      const playing = await page.locator("#play").getAttribute("aria-label");
      check(`${width}: pyoko plays`, playing === "止める", playing);
      await page.screenshot({ path: `${outDir}/w${width}-pyoko-2-playing.png` });
      // せせらぎ・波の録音が、計算の音に替わらずに鳴っているか。環境音だけの出口（X.envG）で音の大きさを測る。どの幅でも同じ音なので、1 つの幅だけ
      if (width === 390) {
        await page.locator("#tabs button", { hasText: "伴奏" }).click();
        await page.locator('[data-lock="env"]').click(); // 測っている間に、場面の変わり目で環境音が替わらないようにする
        for (const [kind, seconds] of [["river", 39], ["wave", 79]]) {
          await page.locator(`#envs button[data-v="${kind}"]`).click();
          await page.waitForFunction((k) => X.envK === k && X.envS, kind, { polling: 200, timeout: 20000 });
          // ページが固まっても撮影の全体が止まらないように、時間切れを付ける
          const env = await Promise.race([
            page.evaluate((k) => {
              window.envProbe = X.c.createAnalyser();
              X.envG.connect(window.envProbe);
              return { bad: !!REAL[k].bad, seconds: Math.round(X.envS[0].buffer.duration) };
            }, kind).then(async (state) => {
              await page.waitForTimeout(3000);
              const level = await page.evaluate(() => {
                const d = new Float32Array(window.envProbe.fftSize);
                window.envProbe.getFloatTimeDomainData(d);
                X.envG.disconnect(window.envProbe);
                return Math.max(...d.map(Math.abs));
              });
              return { ...state, level };
            }),
            page.waitForTimeout(20000).then(() => ({ bad: true, seconds: 0, level: 0, timeout: true })),
          ]);
          check(`${width}: pyoko plays the recorded ${kind}`, !env.bad && Math.abs(env.seconds - seconds) <= 1 && env.level > 0.0005, JSON.stringify(env));
        }
      }
      await page.locator("#st-back").click();
      await page.waitForURL(/\/ja\/about\/#inventions$/);
      check(`${width}: pyoko goes back to the inventions`, await page.locator("#inventions").isVisible());
      // ぴょこメトロ：小窓から選んで開き、鳴らして、数字で速さを決めて、戻る
      await page.goto(`${base}/ja/about/`, { waitUntil: "networkidle" });
      await carousel.scrollIntoViewIfNeeded();
      if (!touch) await carousel.locator('button[aria-label="自動再生を停止"]').click();
      await carousel.locator("ul li:not([aria-hidden]) button").nth(1).click();
      await page.waitForTimeout(900);
      await carousel.locator('[aria-roledescription="slide"] a:not([tabindex="-1"])').click();
      await page.waitForURL(/\/play\/pyoko-metro\/\?from=ja$/);
      await page.waitForTimeout(800);
      const metroFit = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight, font: document.fonts.check('700 16px "Zen Maru Gothic"', "付点2分") }));
      check(`${width}: pyoko metro fits the screen`, metroFit.x <= 0 && metroFit.y <= 1 && metroFit.font, JSON.stringify(metroFit));
      await page.screenshot({ path: `${outDir}/w${width}-metro-1-first.png` });
      await page.locator("#bpm").click();
      for (const n of ["6", "0"]) await page.locator(`#pad [data-n="${n}"]`).click();
      await page.screenshot({ path: `${outDir}/w${width}-metro-2-number.png` });
      await page.locator("#pad .play").click();
      await page.waitForTimeout(2600);
      const metroState = await page.evaluate(() => ({ label: document.getElementById("play").getAttribute("aria-label"), bpm: document.getElementById("bpm").textContent }));
      check(`${width}: pyoko metro plays at the typed tempo`, metroState.label === "止める" && metroState.bpm === "60", JSON.stringify(metroState));
      await page.screenshot({ path: `${outDir}/w${width}-metro-3-playing.png` });
      await page.locator("#st-back").click();
      await page.waitForURL(/\/ja\/about\/#inventions$/);
      // ぴょこシンセ：小窓から選んで開き、鍵盤が画面に収まっているのを確かめ、新しい音を作って、鍵盤で鳴らして、戻る
      await page.goto(`${base}/ja/about/`, { waitUntil: "networkidle" });
      await carousel.scrollIntoViewIfNeeded();
      if (!touch) await carousel.locator('button[aria-label="自動再生を停止"]').click();
      // スマホの幅では 3 つ目の小窓が列の外にあるので、2 つ目を押して列を送ってから押す
      await carousel.locator("ul li:not([aria-hidden]) button").nth(1).click();
      await page.waitForTimeout(900);
      await carousel.locator("ul li:not([aria-hidden]) button").nth(2).click();
      await page.waitForTimeout(900);
      await carousel.locator('[aria-roledescription="slide"] a:not([tabindex="-1"])').click();
      await page.waitForURL(/\/play\/pyoko-synth\/\?from=ja$/);
      await page.waitForTimeout(800);
      const synthFit = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - innerWidth,
        y: document.documentElement.scrollHeight - innerHeight,
        font: document.fonts.check('700 16px "Zen Maru Gothic"', "新しい音を作る"),
        keys: [...document.querySelectorAll("#keys .w, #keys .b")].every((el) => {
          const box = el.getBoundingClientRect();
          return box.left >= -0.5 && box.right <= innerWidth + 0.5 && box.top >= 0 && box.bottom <= innerHeight + 0.5;
        }),
        stage: Math.round(document.getElementById("stage").getBoundingClientRect().height),
      }));
      // 戻る帯を足しても、鍵盤が全部見え、キャラクターの絵がつぶれない（tools/pyoko-synth/head.html）
      check(`${width}: pyoko synth fits the screen`, synthFit.x <= 0 && synthFit.y <= 1 && synthFit.font && synthFit.keys && synthFit.stage >= 44, JSON.stringify(synthFit));
      await page.screenshot({ path: `${outDir}/w${width}-synth-1-first.png` });
      await page.locator("#rand").click();
      await page.waitForTimeout(700);
      const key = await page.locator("#keys .w").nth(2).boundingBox();
      await page.mouse.move(key.x + key.width / 2, key.y + key.height - 12);
      await page.mouse.down();
      await page.waitForTimeout(500);
      const synthState = await page.evaluate(() => {
        const wave = new Float32Array(G.an.fftSize);
        G.an.getFloatTimeDomainData(wave);
        return { peak: Math.max(...wave.map(Math.abs)), undo: !document.getElementById("undo").disabled, saved: Boolean(localStorage.getItem("pyoko-synth-v1")) };
      });
      check(`${width}: pyoko synth makes a new sound and plays`, synthState.peak > 0.001 && synthState.undo && synthState.saved, JSON.stringify(synthState));
      await page.screenshot({ path: `${outDir}/w${width}-synth-2-playing.png` });
      await page.mouse.up();
      await page.locator("#st-back").click();
      await page.waitForURL(/\/ja\/about\/#inventions$/);
      check(`${width}: inventions have no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
      await context.close();
    }
    // ぴょこシンセの「波形」のタブ：波形のボタン 6 つが、つまみの下（鍵盤側）にはみ出さずに並び、押すと形と音が変わる
    for (const [width, height, touch] of [[320, 640, true], [375, 667, true], [390, 844, true], [1280, 900, false]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${base}/play/pyoko-synth/`, { waitUntil: "networkidle" });
      await page.locator("#tabs button", { hasText: "波形" }).click();
      await page.waitForTimeout(900);
      const waveFit = await page.evaluate(() => {
        const section = document.querySelector('#pg section[aria-label="波形"]');
        const box = (el) => el.getBoundingClientRect();
        const pages = box(document.getElementById("pg"));
        const buttons = [...section.querySelectorAll(".wv button")];
        const faders = [...section.querySelectorAll(".vf")];
        const lowest = Math.max(...faders.flatMap((el) => [el, ...el.children]).map((el) => box(el).bottom));
        return {
          count: buttons.length,
          below: buttons.every((el) => box(el).top >= lowest - 0.5),
          aboveKeys: buttons.every((el) => box(el).bottom <= box(document.getElementById("keys")).top + 0.5),
          inside: [...buttons, ...faders].every((el) => box(el).left >= -0.5 && box(el).right <= innerWidth + 0.5 && box(el).top >= pages.top - 0.5 && box(el).bottom <= pages.bottom + 0.5),
          text: buttons.every((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1),
          clipped: section.scrollHeight - section.clientHeight,
          x: document.documentElement.scrollWidth - innerWidth,
          y: document.documentElement.scrollHeight - innerHeight,
        };
      });
      check(
        `${width}x${height}: pyoko synth wave buttons sit between the sliders and the keys`,
        waveFit.count === 6 && waveFit.below && waveFit.aboveKeys && waveFit.inside && waveFit.text && waveFit.clipped <= 1 && waveFit.x <= 0 && waveFit.y <= 1,
        JSON.stringify(waveFit),
      );
      await page.screenshot({ path: `${outDir}/w${width}-synth-3-wave.png` });
      // 1 つ目の音だけをソロにし、6 つとも押して同じ鍵盤を鳴らす。波の細かさ（隣の点との差の大きさ ÷ 全体の大きさ）は、まる より のこぎり・ざらざら の方がずっと大きい
      await page.locator("#acts button", { hasText: "ソロ" }).click();
      const key = await page.locator("#keys .w").nth(2).boundingBox();
      const waves = ["sine", "tri", "sq", "saw", "pulse", "noise"];
      const heard = [];
      for (const [i, wave] of waves.entries()) {
        await page.locator('#pg section[aria-label="波形"] .wv button').nth(i).click();
        await page.waitForTimeout(900);
        await page.mouse.move(key.x + key.width / 2, key.y + key.height - 12);
        await page.mouse.down();
        await page.waitForTimeout(450);
        heard.push(
          await page.evaluate(
            ([i, wave]) => {
              const d = new Float32Array(G.an.fftSize);
              G.an.getFloatTimeDomainData(d);
              const size = (a) => Math.sqrt(a.reduce((t, v) => t + v * v, 0) / a.length);
              const pressed = [...document.querySelectorAll('#pg section[aria-label="波形"] .wv button')].map((el) => el.getAttribute("aria-pressed"));
              return {
                wave,
                ok: S.patch.slots[S.sel].wave === wave && pressed.every((v, n) => (v === "true") === (n === i)),
                peak: Number(Math.max(...d.map(Math.abs)).toFixed(4)),
                fine: Number((size(d.slice(1).map((v, n) => v - d[n])) / (size(d) || 1)).toFixed(4)),
              };
            },
            [i, wave],
          ),
        );
        if (wave === "saw") await page.screenshot({ path: `${outDir}/w${width}-synth-4-wave-saw.png` });
        await page.mouse.up();
        await page.waitForTimeout(900);
      }
      const fine = Object.fromEntries(heard.map((v) => [v.wave, v.fine]));
      check(
        `${width}x${height}: pyoko synth wave buttons change the shape and the sound`,
        heard.every((v) => v.ok && v.peak > 0.001) && fine.saw > fine.sine * 1.3 && fine.noise > fine.sine * 1.3,
        JSON.stringify(heard),
      );
      check(`${width}x${height}: pyoko synth wave tab has no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
      await context.close();
    }
    // ぴょこシンセの「貯めた音」：前の版で残した音が消えない・貯めても上書きしない・一覧が画面に収まる（docs/decisions/0046）
    for (const [width, height, touch] of [[320, 640, true], [375, 667, true], [390, 844, true], [844, 390, true], [1280, 900, false]]) {
      const size = `${width}x${height}`;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo", acceptDownloads: true });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${base}/play/pyoko-synth/`, { waitUntil: "networkidle" });
      // 前の版が残した形（名前つきの音色が 1 つ）を置いて、開き直す
      await page.evaluate(() => {
        const old = JSON.parse(JSON.stringify(PRESETS[10]));
        old.name = "まえに残した音";
        localStorage.setItem("pyoko-synth-v1", JSON.stringify({ ...S, user: [old], bank: undefined }));
      });
      await page.reload({ waitUntil: "networkidle" });
      const stock = page.locator("#st-stock");
      const before = await stock.innerText();
      await page.locator("#fav").click();
      await page.locator("#fav").click(); // 同じ音をもう一度：増えない
      const twice = await page.evaluate(() => S.user.map((p) => p.name));
      await page.evaluate(() => {
        S.patch.slots[0].vol = 0.5; // 同じ名前のまま中身を変えて貯める：上書きせず、別の名前で増える
      });
      await page.locator("#fav").click();
      for (let i = 0; i < 3; i++) {
        await page.locator("#rand").click();
        await page.locator("#fav").click();
      }
      // 名前だけが変わっても「進む」の先の音は消えない：2 回変えて 1 回戻し、貯めてから「進む」
      const redo = await page.evaluate(async () => {
        const step = async (v) => {
          S.patch.slots[0].vol = v;
          lastE = 0;
          track();
        };
        const first = S.patch.name;
        await step(0.31);
        await step(0.32);
        document.getElementById("undo").click();
        document.getElementById("fav").click();
        const open = !document.getElementById("redo").disabled;
        document.getElementById("redo").click();
        const vol = S.patch.slots[0].vol;
        const renamed = S.user[S.user.length - 1].name;
        S.user.pop();
        return { first, renamed, open, vol };
      });
      check(`${size}: pyoko synth stock leaves the redo history alone`, redo.open && redo.vol === 0.32 && redo.renamed !== redo.first, JSON.stringify(redo));
      await page.waitForTimeout(1700);
      const kept = await page.evaluate(() => ({ names: S.user.map((p) => p.name), undo: !document.getElementById("undo").disabled, x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
      check(
        `${size}: pyoko synth stock keeps old sounds and never overwrites`,
        before.includes("1") && twice.length === 2 && kept.names.length === 6 && kept.names[0] === "まえに残した音" && new Set(kept.names).size === 6 && kept.undo && kept.x <= 0 && (height < 500 || kept.y <= 1),
        JSON.stringify({ before, twice, kept }),
      );
      await page.screenshot({ path: `${outDir}/w${width}-synth-5-stock-button.png` });
      await stock.click();
      await page.waitForTimeout(300);
      const sheetFit = async () =>
        page.evaluate(() => {
          const d = document.querySelector("#sheet > div");
          const box = d.getBoundingClientRect();
          const parts = [...d.querySelectorAll("button, a, input, .bk-flow li")].filter((el) => el.getClientRects().length);
          const spill = parts.filter((el) => el.getBoundingClientRect().left < box.left - 0.5 || el.getBoundingClientRect().right > box.right + 0.5 || (!el.matches(".bk-go") && el.scrollWidth > el.clientWidth + 1));
          return { rows: d.querySelectorAll(".bk-row").length, x: d.scrollWidth - d.clientWidth, spill: spill.map((el) => el.textContent.trim().slice(0, 20)), small: parts.filter((el) => el.matches("button, a") && el.getBoundingClientRect().height < 36).length };
        });
      let fit = await sheetFit();
      await page.screenshot({ path: `${outDir}/w${width}-synth-6-stock-list.png` });
      await page.locator("[data-more]").nth(2).click();
      await page.locator("#bk-d1 summary").click();
      await page.locator("#bk-d2 summary").click();
      await page.waitForTimeout(200);
      const fit2 = await sheetFit();
      check(`${size}: pyoko synth stock list fits the screen`, [fit, fit2].every((f) => f.rows === 6 && f.x <= 0 && !f.spill.length && !f.small), JSON.stringify([fit, fit2]));
      await page.locator("#bk-d1").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${outDir}/w${width}-synth-7-stock-how.png` });
      // けす → もとにもどす
      await page.locator('[data-del="2"]').click();
      const gone = await page.evaluate(() => S.user.length);
      await page.locator('[data-do="undo"]').click();
      const backAgain = await page.evaluate(() => S.user.map((p) => p.name));
      check(`${size}: pyoko synth stock can undo a delete`, gone === 5 && JSON.stringify(backAgain) === JSON.stringify(kept.names), JSON.stringify({ gone, backAgain }));
      // 実物のブラウザで音源を作る（1 つの音・かるい）。できたファイルを読み返して、音程・つなぎ目・音割れを測る。作っている間も鍵盤が鳴る
      if (width === 390 || width === 1280) {
        await page.evaluate(() => {
          S.user.splice(0, S.user.length, JSON.parse(JSON.stringify(PRESETS[0])));
          S.aud = 1;
        });
        await page.locator("#shx").click();
        await stock.click();
        // 「くわしく決める」は、さっき開いたままの形を覚えている。閉じているときだけ開く
        if (!(await page.locator("#bk-d2").evaluate((el) => el.open))) await page.locator("#bk-d2 summary").click();
        await page.locator('[data-set="step"][data-v="6"]').click();
        const started = Date.now();
        await page.locator('[data-do="all"]').click();
        const during = await page.evaluate(async () => {
          audio();
          noteOn(60);
          await new Promise((f) => setTimeout(f, 350));
          const d = new Float32Array(G.an.fftSize);
          G.an.getFloatTimeDomainData(d);
          panic();
          return { peak: Math.max(...d.map(Math.abs)), live: C instanceof AudioContext, offline: BANK_CTX === null };
        });
        await page.screenshot({ path: `${outDir}/w${width}-synth-8-stock-making.png` });
        await page.locator("a.bk-big, [data-do='share']").first().waitFor({ timeout: 120000 });
        const seconds = (Date.now() - started) / 1000;
        await page.screenshot({ path: `${outDir}/w${width}-synth-9-stock-done.png` });
        const file = await page.evaluate(async () => {
          const link = document.querySelector("#bk-foot a[download]");
          const v = new DataView(await (await fetch(link.href)).arrayBuffer());
          const id = (at) => String.fromCharCode(...new Uint8Array(v.buffer, at, 4));
          const box = {};
          (function walk(at, end) {
            while (at < end) {
              const n = v.getUint32(at + 4, true);
              if (id(at) === "LIST") walk(at + 12, at + 8 + n);
              else box[id(at)] = at + 8;
              at += 8 + n + (n & 1);
            }
          })(12, v.byteLength);
          const out = [];
          for (let s = box.shdr; v.getUint32(s + 36, true); s += 46) {
            const [a, b, l0, l1, rate] = [20, 24, 28, 32, 36].map((o) => v.getUint32(s + o, true));
            const note = v.getUint8(s + 40);
            const d = new Int16Array(v.buffer.slice(box.smpl + a * 2, box.smpl + b * 2));
            const [x, y] = [l0 - a, l1 - a];
            let peak = 0;
            let step = 0;
            for (let i = 1; i < d.length; i++) {
              peak = Math.max(peak, Math.abs(d[i]));
              if (i > x && i < y) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
            }
            // くり返しの中に、弾いた高さの波がちょうど何回入るか
            const f0 = 440 * 2 ** ((note - 69) / 12);
            const cycles = (f0 * (y - x)) / rate;
            out.push({ note, layer: id(s)[0], peak: peak / 32767, seam: Math.abs(d[x] - d[y - 1]) / step, cents: 1200 * Math.log2(Math.round(cycles) / cycles) });
          }
          return { name: link.download, bytes: v.byteLength, out };
        });
        const dry = file.out.filter((o) => o.layer === "D");
        check(
          `${size}: pyoko synth stock makes a sound file`,
          /^pyoko-[A-Za-z0-9-]+\.sf2$/.test(file.name) && dry.length === 15 && file.out.length === 31 && file.out.every((o) => o.peak < 0.9 && o.seam < 1.5) && dry.every((o) => Math.abs(o.cents) < 4) && Math.max(...file.out.map((o) => o.peak)) > 0.1,
          JSON.stringify({ name: file.name, bytes: file.bytes, seconds, seam: Math.max(...file.out.map((o) => o.seam)), cents: Math.max(...dry.map((o) => Math.abs(o.cents))), peak: Math.max(...file.out.map((o) => o.peak)) }),
        );
        // できた後に音が増えたら、古いファイルを「できた」と出さない
        await page.locator("#shx").click();
        await page.locator("#rand").click();
        await page.locator("#fav").click();
        await stock.click();
        const stale = { link: await page.locator("#bk-foot a[download]").count(), all: await page.locator('[data-do="all"]').count() };
        check(`${size}: pyoko synth stock drops a file that is out of date`, stale.link === 0 && stale.all === 1, JSON.stringify(stale));
        check(`${size}: pyoko synth still plays while the file is made`, during.peak > 0.001 && during.live && during.offline, JSON.stringify(during));
        fit = await sheetFit();
        check(`${size}: pyoko synth stock result fits the screen`, fit.x <= 0 && !fit.spill.length, JSON.stringify(fit));
      }
      check(`${size}: pyoko synth stock has no page errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
      await context.close();
    }
    // バナーの画像の元（横長・正方形）。アプリの画面が変わったら、ここの写真から作り直す（assets/photos/build_inventions.py）
    for (const [name, width, height] of [["wide", 859, 978], ["square", 640, 1130]]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/play/pyoko-minimal/`, { waitUntil: "networkidle" });
      await page.locator("#play").click();
      for (let i = 1; i <= 4; i++) {
        await page.waitForTimeout(5200);
        await page.locator("#cv").screenshot({ path: `${outDir}/invention-src-pyoko-${name}-${i}.png` });
      }
      await context.close();
    }
    // ぴょこメトロ：実物の画面から、舞台とつまみだけを横長・正方形に広げて、鳴らしている所を続けて撮る（いちばん良い 1 枚を選ぶ）
    for (const [name, width, height, stage, thumbW, thumbH, mix, note] of [["wide", 1280, 720, 400, 92, 46, 320, 74], ["square", 750, 750, 292, 74, 40, 458, 66]]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/play/pyoko-metro/`, { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: `.st-bar,header,.tp,#tempo,.go,#vol{display:none!important}body.st>.wrap{height:${height}px!important;max-height:none!important;max-width:none!important;min-height:0!important;padding:0!important;display:block!important;margin:0!important}.tray{height:${height}px!important;min-height:0!important;border-radius:0!important;padding:0!important;box-shadow:none!important;grid-template-columns:1fr!important;grid-template-rows:${stage}px auto!important;--tw:${thumbW}px!important;--th:${thumbH}px!important}#cv{border-radius:0!important}#mix{height:${mix}px!important;padding-top:14px!important}.vf svg{height:${note}px!important}.vf{font-size:20px!important}`,
      });
      await page.evaluate(() => {
        [0.62, 0.4, 0.85, 0.7, 0.5, 0.78].forEach((v, i) => setVol(i, v));
        setBpm(96);
        start();
      });
      await page.waitForTimeout(2000);
      for (let i = 1; i <= 8; i++) {
        await page.waitForTimeout(230);
        await page.screenshot({ path: `${outDir}/invention-src-metro-${name}-${i}.png` });
      }
      await context.close();
    }
    // ぴょこシンセ：実物の画面から、キャラクター・波形・つまみだけを横長・正方形に広げて、6 つの波の形を重ねて鳴らしている所を続けて撮る
    for (const [name, width, height, stage, pages, scope] of [["wide", 1280, 720, 430, 252, 84], ["square", 750, 750, 300, 412, 56]]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/play/pyoko-synth/`, { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: `.st-bar,header,.go,.acts,.kb,#toast,#sclab,#scmode{display:none!important}body.st .app{height:${height}px!important;max-width:none!important;padding:0!important;gap:0!important}.tray{flex:none!important;height:${stage}px!important;border-radius:0!important;box-shadow:none!important;padding:10px 14px!important}body.st #scope{height:${scope}px!important}body.st .pages{height:${pages}px!important;margin-inline:0!important}`,
      });
      await page.evaluate(() => {
        const waves = ["sine", "tri", "sq", "saw", "pulse", "noise"];
        const vols = [0.8, 0.55, 0.42, 0.5, 0.36, 0.14];
        const octs = [0, 1, 0, -1, 1, 0];
        const patch = JSON.parse(JSON.stringify(PRESETS[0]));
        patch.slots = waves.map((wave, i) => slot({ wave, vol: vols[i], oct: octs[i], s: 0.8 }));
        setPatch(patch);
        S.sel = 0;
        render();
        dispatchEvent(new Event("resize"));
      });
      await page.waitForTimeout(500);
      await page.evaluate(() => [48, 60, 64, 67].forEach((n) => noteOn(n)));
      await page.waitForTimeout(700);
      for (let i = 1; i <= 6; i++) {
        await page.waitForTimeout(230);
        await page.screenshot({ path: `${outDir}/invention-src-synth-${name}-${i}.png` });
      }
      await context.close();
    }
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
      const page = await context.newPage();
      await page.goto(`${base}/ja/tools/tuner/#metronome-heading`, { waitUntil: "networkidle" });
      await page.locator('section[aria-labelledby="metronome-heading"], [aria-labelledby="metronome-heading"]').first().screenshot({ path: `${outDir}/invention-src-metronome.png` });
      await context.close();
    }
  });
}

await browser.close();
writeFileSync(`${outDir}/checks.txt`, log.join("\n") + "\n");
console.log(log.join("\n"));
