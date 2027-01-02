// 雛形（content.js・組み立て・検査）のテスト。npm test で動く。
// 見本の content.js で組み立てと検査が通ること、壊した content.js で検査が分かりやすく失敗することを確かめる。
import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "../build/build.mjs";
import { runCheck } from "../build/check.mjs";
import { parseContent, ContentSyntaxError } from "../build/lib/parse.mjs";
import { MAX_PAGES, TEMPLATES } from "../build/lib/schema.mjs";

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

/** 雛形を一時フォルダに写し、content.js を書き換える */
function makeKit(edit = (s) => s) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "web-kit-test-"));
  made.push(dir);
  for (const name of ["build", "images", "package.json"]) fs.cpSync(path.join(kit, name), path.join(dir, name), { recursive: true });
  fs.writeFileSync(path.join(dir, "content.js"), edit(fs.readFileSync(path.join(kit, "content.js"), "utf8")));
  return dir;
}
function replaceOnce(s, from, to) {
  assert.ok(s.includes(from), `見本に ${from} がありません`);
  return s.replace(from, to);
}
const lineOfText = (src, text) => src.split("\n").findIndex((l) => l.includes(text)) + 1;

test("見本の content.js は検査に合格する（注意は送信先と siteUrl だけ）", () => {
  const res = runCheck({ root: makeKit() });
  assert.equal(res.ok, true, res.text);
  assert.match(res.text, /"none"（送信しない）のまま/);
  assert.match(res.text, /siteUrl）が空/);
});

for (const t of TEMPLATES) {
  test(`${t}: 正式版の静的 HTML を組み立てる（体験版の部品を作らない）`, () => {
    const root = makeKit((s) => replaceOnce(s, 'template: "natural"', `template: "${t}"`));
    const out = path.join(root, "dist");
    const res = buildSite({ root, out });
    assert.equal(res.ok, true);
    for (const f of ["index.html", "lessons/index.html", "news/index.html", "access/index.html", "contact/index.html", "404.html", "robots.txt", "assets/base.css", "assets/theme.css", "assets/kit.css", "assets/site.js"]) {
      assert.ok(fs.existsSync(path.join(out, f)), `${t}: ${f} がない`);
    }
    // siteUrl が空のときは sitemap を作らない
    assert.ok(!fs.existsSync(path.join(out, "sitemap.xml")));
    const home = fs.readFileSync(path.join(out, "index.html"), "utf8");
    assert.match(home, new RegExp(`<body class="layout-${t}"`));
    // 中身が HTML に書き出されている（JavaScript で描くのではない）
    assert.match(home, /<h1 class="hero-title" id="hero-title">音楽を、「楽しい」から。<\/h1>/);
    // 体験版だけの部品・STRAURA への導線を作らない
    for (const html of [home, fs.readFileSync(path.join(out, "contact/index.html"), "utf8")]) {
      assert.ok(!/demo-banner|demo-sticky|demo-ai|体験版|STRAURA|consult|noindex/.test(html), `${t}: 体験版の部品が残っている`);
    }
    // 構造化データ（JSON-LD）
    const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(home)[1]);
    assert.equal(ld["@type"], "LocalBusiness");
    assert.equal(ld.address.addressRegion, "架空県");
    // 404 は検索に載せない
    assert.match(fs.readFileSync(path.join(out, "404.html"), "utf8"), /noindex/);
  });
}

test("siteUrl があると sitemap.xml・canonical・og:image を出す", () => {
  const root = makeKit((s) => replaceOnce(s, 'siteUrl: "",', 'siteUrl: "https://example.jp/",'));
  const out = path.join(root, "dist");
  assert.equal(buildSite({ root, out }).ok, true);
  const sitemap = fs.readFileSync(path.join(out, "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/example\.jp\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/example\.jp\/contact\/<\/loc>/);
  assert.match(fs.readFileSync(path.join(out, "robots.txt"), "utf8"), /Sitemap: https:\/\/example\.jp\/sitemap\.xml/);
  const lessons = fs.readFileSync(path.join(out, "lessons/index.html"), "utf8");
  assert.match(lessons, /<link rel="canonical" href="https:\/\/example\.jp\/lessons\/">/);
  assert.match(lessons, /<meta property="og:image" content="https:\/\/example\.jp\/images\/recital-room-bright\.jpg">/);
  assert.match(lessons, /<title>コースと料金｜こもれび ピアノとヴァイオリン（見本）<\/title>/);
});

test("フォームの送信先: post は受付 URL へ、none は送信ボタンを押せない", () => {
  let root = makeKit((s) => replaceOnce(s, 'forms: { method: "none", to: "", endpoint: "" }', 'forms: { method: "post", to: "", endpoint: "https://forms.example.jp/f/abc" }'));
  buildSite({ root, out: path.join(root, "dist") });
  let html = fs.readFileSync(path.join(root, "dist/contact/index.html"), "utf8");
  assert.match(html, /action="https:\/\/forms\.example\.jp\/f\/abc" method="post"/);
  assert.ok(!/<button type="submit" class="btn btn-primary" disabled>/.test(html));
  root = makeKit();
  buildSite({ root, out: path.join(root, "dist") });
  html = fs.readFileSync(path.join(root, "dist/contact/index.html"), "utf8");
  assert.match(html, /<button type="submit" class="btn btn-primary" disabled>/);
  assert.ok(!/action=/.test(html));
});

test("文字は HTML として実行されない（エスケープ）", () => {
  const root = makeKit((s) => replaceOnce(s, 'title: "音楽を、「楽しい」から。"', 'title: "<script>alert(1)</script>"'));
  buildSite({ root, out: path.join(root, "dist") });
  const html = fs.readFileSync(path.join(root, "dist/index.html"), "utf8");
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("content.js は実行しない（処理を書いても読み取りの誤りになる）", () => {
  assert.throws(() => parseContent('export default { site: require("fs") };'), ContentSyntaxError);
  assert.throws(() => parseContent("export default { a: `${process.env.X}` };"), ContentSyntaxError);
});

// ---------- 壊した content.js：検査が失敗し、行番号と直し方を示す ----------
test("全角のコロン: 行番号と、半角に直す案内", () => {
  let src;
  const root = makeKit((s) => (src = replaceOnce(s, 'nav: "コースと料金",', 'nav： "コースと料金",')));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, new RegExp(`content\\.js の ${lineOfText(src, 'nav： "コースと料金"')} 行目`));
  assert.match(res.text, /全角の「：」.*半角の「:」/);
});

test("カンマの書き忘れ: , を足す行（前の値の行）を示す", () => {
  let src;
  const root = makeKit((s) => (src = replaceOnce(s, 'nav: "コースと料金",', 'nav: "コースと料金"')));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  const line = lineOfText(src, 'nav: "コースと料金"');
  assert.match(res.text, new RegExp(`content\\.js の ${line} 行目`));
  assert.match(res.text, new RegExp(`${line} 行目の終わり（「.*"コースと料金"」のあと）に半角の , を足してください`));
});

test("一覧の中のカンマの書き忘れも、, を足す行を示す", () => {
  let src;
  const from = '{ title: "振替レッスンができます", body: "お休みした回は、同じ月のうちに振り替えられます。" },';
  const root = makeKit((s) => (src = replaceOnce(s, from, from.slice(0, -1))));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  const line = lineOfText(src, "振替レッスンができます");
  assert.match(res.text, /一覧（\[ \]）の中で、値のあとに , がありません/);
  assert.match(res.text, new RegExp(`${line} 行目の終わり.*に半角の , を足してください`));
});

test("料金を引用符なしで 7500円・7,500・全角数字と書いた: 数字だけで書く案内", () => {
  for (const bad of ["7500円", "7,500", "７５００", "75００"]) {
    let src;
    const root = makeKit((s) => (src = replaceOnce(s, "price: 7000", `price: ${bad}`)));
    const res = runCheck({ root });
    assert.equal(res.ok, false, bad);
    assert.match(res.text, /料金などの数字は、数字だけで書いてください（例: 7500）。円やカンマは付けません/, bad);
    assert.match(res.text, new RegExp(`content\\.js の ${lineOfText(src, `price: ${bad}`)} 行目`), bad);
    assert.ok(!/, がありません/.test(res.text), `${bad}: 原因を取り違えている`);
  }
});

test("料金に「円」を付けた: 数字だけで書く案内と行番号", () => {
  let src;
  const root = makeKit((s) => (src = replaceOnce(s, "price: 9500", 'price: "9,500円"')));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, new RegExp(`content\\.js の ${lineOfText(src, '"9,500円"')} 行目`));
  assert.match(res.text, /数字だけで書いてください/);
});

test("写真が見つからない・リンク先のページが無い", () => {
  const root = makeKit((s) => replaceOnce(replaceOnce(s, "images/piano-hands.jpg", "images/no-such-photo.jpg"), 'page: "lessons" }', 'page: "lesson" }'));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, /"images\/no-such-photo\.jpg" が見つかりません/);
  assert.match(res.text, /移動先のページ "lesson" がありません/);
});

test(`ページは ${MAX_PAGES} ページまで`, () => {
  const extra = '    {\n      slug: "extra",\n      nav: "追加",\n      title: "追加",\n      description: "6 ページ目を足したときの検査のためのページです。表示はしません。",\n      sections: [{ type: "text", heading: "見出し", body: "本文" }],\n    },\n';
  const root = makeKit((s) => replaceOnce(s, '    {\n      slug: "contact"', `${extra}    {\n      slug: "contact"`));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, /「pages」は 5 個までです（今は 6 個）/);
  assert.equal(buildSite({ root, out: path.join(root, "dist") }).ok, false, "エラーがあれば組み立てない");
});

test("秘密情報らしい文字列があれば失敗する（どのファイルでも）", () => {
  // 検査のための偽の値。実在の鍵ではない（このファイル自体が引っかからないよう、実行時に組み立てる）
  const fake = "sk_" + "live_" + "0".repeat(24);
  const root = makeKit((s) => replaceOnce(s, 'phone: "",', `phone: "", // ${fake}`));
  let res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, /Stripe の秘密キーらしい文字列があります/);
  const root2 = makeKit();
  fs.writeFileSync(path.join(root2, "notes.txt"), `api_key = "${"x".repeat(20)}"\n`);
  res = runCheck({ root: root2 });
  assert.equal(res.ok, false);
  assert.match(res.text, /notes\.txt の 1 行目/);
});

test("差し替えの色が明るすぎると失敗する", () => {
  const root = makeKit((s) => replaceOnce(s, 'accentColor: "",', 'accentColor: "#F6C445",'));
  const res = runCheck({ root });
  assert.equal(res.ok, false);
  assert.match(res.text, /明るすぎます/);
});

// ---------- 検品の指摘（2026-12-10）への対応 ----------
test("秘密情報があると npm run build も失敗し、公開物（dist）を残さない", () => {
  const fake = "sk_" + "live_" + "0".repeat(24);
  const root = makeKit((s) => replaceOnce(s, 'footerNote: "はじめての楽器でも大丈夫。', `footerNote: "${fake} はじめての楽器でも大丈夫。`));
  const out = path.join(root, "dist");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "index.html"), "前の組み立て結果");
  const res = buildSite({ root, out });
  assert.equal(res.ok, false);
  assert.ok(res.issues.some((x) => /Stripe の秘密キー/.test(x.message)));
  assert.ok(!fs.existsSync(out), "dist が残っている");
  assert.equal(runCheck({ root }).ok, false);
});

test("AI の答えをそのまま貼った（``` や説明の文）: 消す箇所を案内する", () => {
  for (const wrap of [(s) => "以下が全文です。\n\n```js\n" + s + "\n```\n", (s) => "```javascript\n" + s, (s) => s + "\n```\n変更点: 料金を直しました。\n"]) {
    const res = runCheck({ root: makeKit(wrap) });
    assert.equal(res.ok, false);
    assert.match(res.text, /AI の答えをそのまま貼ったとき/);
    assert.match(res.text, /``` の行/);
    assert.match(res.text, /\/\* … \*\/ の説明は残してかまいません/);
  }
  assert.match(runCheck({ root: makeKit((s) => "以下が全文です。\n" + s) }).text, /「export default \{」より前に、説明の文/);
});

test("__proto__ などの項目名は読み取りの段階でエラーにする", () => {
  for (const key of ["__proto__", "constructor", "prototype"]) {
    assert.throws(() => parseContent(`export default { site: { ${key}: { name: "x" } } };`), (e) => e instanceof ContentSyntaxError && /項目の名前に使えません/.test(e.message));
  }
  assert.throws(() => parseContent('export default { "__proto__": {} };'), ContentSyntaxError);
});

test("実在しない日付（2027-02-30）は通さない", () => {
  const res = runCheck({ root: makeKit((s) => replaceOnce(s, 'date: "2027-01-10", title: "春', 'date: "2027-02-30", title: "春')) });
  assert.equal(res.ok, false);
  assert.match(res.text, /日付の形が正しくありません（"2027-02-30"）/);
  assert.equal(runCheck({ root: makeKit((s) => replaceOnce(s, 'date: "2027-01-10", title: "春', 'date: "2028-02-29", title: "春')) }).ok, true, "うるう日は通す");
});

test("書き出す base.css に体験版の部品と STRAURA の説明を入れない（複製の原本はそのまま）", () => {
  const root = makeKit();
  const out = path.join(root, "dist");
  assert.equal(buildSite({ root, out }).ok, true);
  const css = fs.readFileSync(path.join(out, "assets/base.css"), "utf8");
  assert.ok(!/demo-|STRAURA|#182B45/.test(css));
  assert.match(css, /\.layout-classic/);
  assert.match(css, /\.layout-natural/);
  assert.match(fs.readFileSync(path.join(kit, "build/themes/base.css"), "utf8"), /demo-banner/);
});

// ---------- 足した部品（2026-12）と、対象別の見本（samples/）----------
/** ひな形の見本の「営業時間」の部品のあとに、部品を 1 つ足す */
const addSection = (js) => (s) => replaceOnce(s, '{ type: "hours", heading: "営業時間" },', `{ type: "hours", heading: "営業時間" },\n        ${js},`);
const buildWith = (edit, opts = {}) => {
  const root = makeKit(edit);
  const out = path.join(root, "dist");
  const res = buildSite({ root, out, ...opts });
  return { root, out, res, page: (rel) => fs.readFileSync(path.join(out, rel), "utf8") };
};

test("events: 組み立てた日で「これから」と「これまで」に分け、日付を大きく出す", () => {
  const sec = '{ type: "events", heading: "行事", items: [ { date: "2027-03-20", title: "春の発表会", time: "13:30 開演", place: "市民会館", program: ["第1部", "第2部"], button: { label: "申し込む", page: "contact" } }, { date: "2027-01-10", title: "冬の体験会" } ] }';
  let { res, page } = buildWith(addSection(sec), { today: "2027-02-01" });
  assert.equal(res.ok, true);
  let html = page("access/index.html");
  const [coming, past] = html.split('class="kit-events-past"');
  assert.match(coming, /data-date="2027-03-20"/);
  assert.ok(!/data-date="2027-01-10"/.test(coming), "過ぎた予定が「これから」に残っている");
  assert.match(past, /class="kit-event is-past" data-date="2027-01-10"/);
  assert.match(html, /<time class="kit-event-date" datetime="2027-03-20"><span class="sr-only">2027年3月20日 土曜日<\/span>/);
  assert.match(html, /<span class="kit-event-md" aria-hidden="true">3<span class="kit-event-dot">\.<\/span>20<\/span>/);
  // 予定がすべて過ぎたら、「いま決まっている予定はありません」を出す
  ({ res, page } = buildWith(addSection(sec), { today: "2027-06-01" }));
  html = page("access/index.html");
  assert.match(html, /<p class="kit-events-empty">いま決まっている予定はありません/);
  // past: "hide" なら、過ぎた予定を出さない
  ({ page } = buildWith(addSection(sec.replace('heading: "行事",', 'heading: "行事", past: "hide",')), { today: "2027-02-01" }));
  html = page("access/index.html");
  assert.ok(!/2027-01-10|kit-events-past/.test(html));
});

test("timetable: 曜日ごとに時刻の早い順で並べる。days にない曜日・時刻の形・前後の逆は行番号つきで止める", () => {
  const sec = (slots) => `{ type: "timetable", heading: "時間割", days: ["火", "水"], slots: [ ${slots} ] }`;
  const { res, page } = buildWith(addSection(sec('{ day: "火", start: "17:00", end: "17:45", label: "ピアノ", status: "full" }, { day: "火", start: "9:30", label: "うた", status: "open" }')));
  assert.equal(res.ok, true);
  const html = page("access/index.html");
  const table = html.slice(html.indexOf('class="kit-timetable"'));
  assert.ok(table.indexOf("9:30") < table.indexOf("17:00"), "時刻の順に並んでいない");
  assert.match(html, /<span class="kit-slot-status">満席<\/span>/);
  assert.match(html, /<span class="kit-slot-status">空きあり<\/span>/);
  let src;
  let r = runCheck({ root: makeKit((s) => (src = addSection(sec('{ day: "木", start: "15:00", label: "ピアノ" }'))(s))) });
  assert.equal(r.ok, false);
  assert.match(r.text, /曜日 "木" が、days の一覧にありません/);
  assert.match(r.text, new RegExp(`content\\.js の ${lineOfText(src, 'day: "木"')} 行目`));
  r = runCheck({ root: makeKit(addSection(sec('{ day: "火", start: "15時", label: "ピアノ" }'))) });
  assert.match(r.text, /時刻の形が正しくありません.*\n.*"15:00" のように/);
  r = runCheck({ root: makeKit(addSection(sec('{ day: "火", start: "15:00", end: "14:30", label: "ピアノ" }'))) });
  assert.match(r.text, /終わりの時刻（14:30）が、始まり（15:00）より前/);
});

test("catalog・works・highlights・history・staff: HTML に書き出し、決まりに合わない書き方は止める", () => {
  const ok = [
    '{ type: "catalog", heading: "取り扱い", groups: [ { name: "ピアノ", items: [ { name: "アップライト", tag: "新入荷", price: 385000 }, { name: "グランド", priceText: "お問い合わせください" } ] }, { name: "小物", items: [ { name: "椅子", price: 0 } ] } ], button: { label: "問い合わせる", page: "contact" } }',
    '{ type: "works", heading: "音源", items: [ { kind: "video", title: "夜想曲", url: "https://example.com/v" } ] }',
    '{ type: "highlights", heading: "あらまし", items: [ { value: "45", unit: "分", label: "1回のレッスン" }, { value: "3", unit: "回", label: "ひと月" } ] }',
    '{ type: "history", heading: "歩み", items: [ { year: "2025", text: "教室を開く" } ] }',
    '{ type: "staff", heading: "講師", items: [ { name: "見本 花子", kana: "みほん はなこ", role: "ピアノ", tags: ["火", "木"] } ] }',
  ];
  const { res, page } = buildWith(addSection(ok.join(",\n        ")));
  assert.equal(res.ok, true, JSON.stringify(res.issues));
  const html = page("access/index.html");
  assert.match(html, /<a class="kit-chip" href="#catalog-g2">小物<\/a>/);
  assert.match(html, /<p class="kit-catalog-price">385,000円<\/p>/);
  assert.match(html, /<p class="kit-catalog-price">無料<\/p>/);
  // 作品は外のサイトへのリンクだけ（埋め込まない）
  assert.match(html, /<a class="btn btn-ghost" href="https:\/\/example\.com\/v" rel="noopener">見る<span class="sr-only">：夜想曲（外部のサイトへ移動します）<\/span><\/a>/);
  assert.ok(!/<iframe|<audio|<video|<embed|<object/.test(html));
  assert.match(html, /<span class="kit-highlight-num">45<\/span><span class="kit-highlight-unit">分<\/span>/);
  assert.match(html, /<h3 class="kit-person-name">見本 花子<span class="kit-person-kana">みほん はなこ<\/span><\/h3>/);
  // 止めるもの
  let r = runCheck({ root: makeKit(addSection('{ type: "works", heading: "音源", items: [ { title: "夜想曲", url: "http://example.com/v" } ] }')) });
  assert.match(r.text, /URL の形が正しくありません/);
  r = runCheck({ root: makeKit(addSection('{ type: "highlights", heading: "あらまし", items: [ { value: "45", label: "1回" } ] }')) });
  assert.match(r.text, /2 個以上が必要です/);
  r = runCheck({ root: makeKit(addSection('{ type: "catalog", heading: "取り扱い", groups: [ { name: "ピアノ", items: [ { name: "アップライト", image: "images/piano-hands.jpg" } ] } ] }')) });
  assert.match(r.text, /写真 "images\/piano-hands\.jpg" の説明（alt）がありません/);
});

test("booking-form: 候補の日時は 3 つ（第 1 希望だけ必須）。送信先は forms のまま、初期値は送信しない", () => {
  const sec = '{ type: "booking-form", heading: "予約", types: ["試弾"], timeSlots: ["10:00〜11:00", "13:00〜14:00"], phone: "optional" }';
  let { res, page } = buildWith(addSection(sec), { today: "2027-02-01" });
  assert.equal(res.ok, true);
  let html = page("access/index.html");
  for (const n of [1, 2, 3]) assert.match(html, new RegExp(`<label class="kit-sublabel" for="b-date${n}">日付</label><input type="date" id="b-date${n}" name="date${n}" min="2027-02-01" data-kit-date${n === 1 ? " required" : ""}>`));
  assert.match(html, /<select id="b-time1" name="time1" required>/);
  assert.match(html, /<input type="tel" id="b-tel" name="tel" autocomplete="tel" inputmode="tel">/);
  assert.match(html, /<button type="submit" class="btn btn-primary" disabled>/);
  assert.ok(!/action=/.test(html));
  ({ page } = buildWith((s) => replaceOnce(addSection(sec)(s), 'forms: { method: "none", to: "", endpoint: "" }', 'forms: { method: "post", to: "", endpoint: "https://forms.example.jp/f/abc" }')));
  html = page("access/index.html");
  assert.match(html, /<form class="form" id="booking-form-body" data-kit-form data-method="post"[^>]* action="https:\/\/forms\.example\.jp\/f\/abc" method="post"/);
  // 同じページに同じ種類のフォームを 2 つ置くと止める。時間帯（timeSlots）は必ず書く
  let r = runCheck({ root: makeKit(addSection(`${sec},\n        ${sec}`)) });
  assert.match(r.text, /同じページに、同じ種類のフォームが 2 つあります/);
  r = runCheck({ root: makeKit(addSection('{ type: "booking-form", heading: "予約" }')) });
  assert.match(r.text, /「timeSlots」が空です/);
});

test("design.hero・site.notice・site.noindex・pages の toc", () => {
  for (const h of ["split", "center", "cover"]) {
    const { res, page } = buildWith((s) => replaceOnce(s, 'hero: "",', `hero: "${h}",`));
    assert.equal(res.ok, true);
    assert.match(page("index.html"), new RegExp(`<section class="kit-hero kit-hero-${h} has-image" aria-labelledby="hero-title">`));
    assert.match(page("index.html"), /<h1 class="kit-hero-title" id="hero-title">/);
  }
  assert.match(runCheck({ root: makeKit((s) => replaceOnce(s, 'hero: "",', 'hero: "wide",')) }).text, /次のどれかにしてください: "split" \/ "center" \/ "cover"/);

  const edit = (s) => replaceOnce(replaceOnce(replaceOnce(replaceOnce(s, 'notice: "",', 'notice: "1月1日から3日はお休みです。",'), "noindex: false,", "noindex: true,"), 'siteUrl: "",', 'siteUrl: "https://example.jp/",'), '      title: "コースと料金",\n', '      title: "コースと料金",\n      toc: true,\n');
  const { res, out, page } = buildWith(edit);
  assert.equal(res.ok, true);
  const html = page("lessons/index.html");
  assert.match(html, /<p class="kit-notice"><span class="wrap">1月1日から3日はお休みです。<\/span><\/p>/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.ok(!fs.existsSync(path.join(out, "sitemap.xml")), "noindex なのに sitemap がある");
  assert.ok(!/Sitemap:/.test(fs.readFileSync(path.join(out, "robots.txt"), "utf8")));
  assert.match(html, /<nav class="kit-toc" aria-label="このページの内容">.*<a class="kit-chip" href="#prices">月謝<\/a>.*<a class="kit-chip" href="#faq">よくある質問<\/a>/);
  assert.match(runCheck({ root: makeKit(edit) }).text, /noindex が true です。このホームページは検索エンジンに載りません/);
  assert.match(runCheck({ root: makeKit((s) => replaceOnce(s, "noindex: false,", 'noindex: "true",')) }).text, /「noindex」は true か false で書いてください/);
});

const SAMPLES = { shop: "classic", school: "natural", artist: "modern" };
for (const [name, template] of Object.entries(SAMPLES)) {
  test(`見本 ${name}: 検査に合格し、5 ページ以内で組み立てられる。架空の内容と分かり、外へ通信しない`, () => {
    const root = path.join(kit, "samples", name);
    assert.ok(fs.existsSync(path.join(root, "about.txt")), "説明（about.txt）がない");
    const check = runCheck({ root });
    assert.equal(check.ok, true, check.text);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), `web-kit-sample-${name}-`));
    made.push(out);
    const res = buildSite({ root, out });
    assert.equal(res.ok, true);
    assert.ok(res.content.pages.length <= MAX_PAGES);
    assert.equal(res.content.design.template, template);
    // 初期値は送信しない・検索に載せない
    assert.equal(res.content.forms.method, "none");
    assert.equal(res.content.site.noindex, true);
    const htmls = res.files.filter((f) => f.endsWith(".html")).map((f) => fs.readFileSync(path.join(out, f), "utf8"));
    for (const html of htmls) {
      assert.match(html, /<meta name="robots" content="noindex">/);
      assert.match(html, /<p class="kit-notice"><span class="wrap">見本です。[^<]*すべて架空です。<\/span><\/p>/);
      // 外部のフォント・スクリプト・画像・埋め込みを読み込まない（外へ出るのは、押したときのリンクだけ）
      assert.ok(!/<(?:script|img|link|iframe|audio|video|source|embed|object)\b[^>]*\s(?:src|href)="(?:https?:)?\/\//.test(html), `${name}: 外部のファイルを読み込んでいる`);
      assert.ok(!/<iframe|@import|url\(\s*["']?https?:/.test(html));
    }
    // 架空の連絡先だけを使う。作り物の信用（お客様の声・受賞・実績の数字）を書かない
    const src = fs.readFileSync(path.join(root, "content.js"), "utf8");
    const body = src.slice(src.indexOf("export default"));
    for (const m of body.matchAll(/"(https:\/\/[^"]+)"/g)) assert.match(m[1], /^https:\/\/(example\.com\/|example\.jp\/|www\.instagram\.com\/アカウント名\/|…)/, `${name}: 見本に example 以外の URL がある（${m[1]}）`);
    for (const m of body.matchAll(/[\w.+-]+@[\w-]+\.[\w.-]+/g)) assert.match(m[0], /@example\.(com|jp)$/, `${name}: 見本に example 以外のメールアドレスがある`);
    for (const m of body.matchAll(/0\d{1,3}-\d{2,4}-\d{4}/g)) assert.equal(m[0], "03-0000-0000", `${name}: 見本に 03-0000-0000 以外の電話番号がある`);
    assert.ok(!/お客様の声|お客さまの声|口コミ|受賞|コンクール|満足度|No\.\s?1|ナンバーワン|実績\d|合格者/.test(body), `${name}: 作り物の信用にあたる言葉がある`);
    // 写真は images/ にあるものだけ（組み立てた結果に全部入る）
    for (const img of res.images) assert.ok(fs.existsSync(path.join(out, img)), `${name}: ${img} がない`);
  });
}

test("見本の先頭の説明（書き方の決まり・部品の一覧）は、ひな形の content.js と同じ", () => {
  const head = (s) => s.slice(0, s.indexOf("export default")).replace(/^ \* ※ .*$/m, "");
  const pagesNote = (s) => s.slice(s.indexOf("   * ---------- ページ（5 ページまで）"), s.indexOf("  pages: ["));
  const base = fs.readFileSync(path.join(kit, "content.js"), "utf8");
  for (const name of Object.keys(SAMPLES)) {
    const src = fs.readFileSync(path.join(kit, "samples", name, "content.js"), "utf8");
    assert.equal(head(src), head(base), `samples/${name}/content.js の先頭の説明が、ひな形と違います`);
    assert.equal(pagesNote(src), pagesNote(base), `samples/${name}/content.js の部品の一覧が、ひな形と違います`);
  }
});
