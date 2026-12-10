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
    assert.equal(ld["@type"], "MusicSchool");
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
  assert.match(lessons, /<title>コースと料金｜こもれび音楽教室（見本）<\/title>/);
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
