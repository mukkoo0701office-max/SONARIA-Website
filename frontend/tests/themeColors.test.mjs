// 色の組「白と深い青」（docs/decisions/0026）と、季節の差し色（app/season-colors.css）の約束を確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { seasonColorsOn, seasonTone } from "../src/lib/seasonal.ts";

const src = new URL("../src/", import.meta.url).pathname;
const read = (p) => fs.readFileSync(path.join(src, p), "utf8");
const globals = read("app/globals.css");
const seasons = read("app/season-colors.css");

/** セレクタの直後の { } の中の、変数の一覧 */
function block(css, selector) {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `${selector} が無い`);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at)).replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const rgb = (v) => v.split(/\s+/).map(Number);
const lum = (c) => {
  const [r, g, b] = c.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const base = block(globals, ":root");
const tones = ["spring", "summer", "autumn", "winter"];

test("管理画面も公開サイトと同じ色を使う（html.admin-root で色・角を上書きしない。2026-12-24）", () => {
  for (const m of globals.matchAll(/html\.admin-root[^{]*\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /--(color|rgb|radius|font)-/);
});

test("16 進数と RGB の値がそろっている", () => {
  const pairs = ["navy", "gold", "page", "bg", "card", "muted", "border", "ink", "subtle", "icon-muted", "field"];
  for (const k of pairs) {
    const hex = base[`--color-${k}`].slice(1);
    const fromHex = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.deepEqual(rgb(base[`--rgb-${k}`]), fromHex, k);
  }
});

test("文字の読みやすさ：白・淡い面・タグの面の上で 4.5:1 以上。季節の淡い面でも同じ", () => {
  const surfaces = { 白: base["--rgb-card"], 淡い面: base["--rgb-bg"], タグの面: base["--rgb-subtle"] };
  for (const t of tones) surfaces[`淡い面（${t}）`] = block(seasons, `html[data-season-tone="${t}"]`)["--rgb-bg"];
  for (const [name, bg] of Object.entries(surfaces)) {
    for (const text of ["ink", "navy", "muted", "error"]) {
      const r = ratio(base[`--rgb-${text}`], bg);
      assert.ok(r >= 4.5, `${name} の上の ${text} が ${r.toFixed(2)}:1`);
    }
    // 入力欄の枠は 3:1 以上（WCAG 1.4.11）
    assert.ok(ratio(base["--rgb-field"], bg) >= 3, `${name} の上の入力欄の枠`);
  }
  assert.ok(ratio(base["--rgb-card"], base["--rgb-navy"]) >= 4.5, "深い青のボタンの白い文字");
  assert.ok(ratio(base["--rgb-card"], base["--rgb-up"]) >= 4.5, "増えた印の緑（管理画面）");
});

test("季節で変わるのは、細い飾りの線と淡い面の色味だけ（深い青・ロゴ・文字・ボタンは変えない）", () => {
  for (const t of tones) assert.deepEqual(Object.keys(block(seasons, `html[data-season-tone="${t}"]`)).sort(), ["--rgb-accent", "--rgb-bg"], t);
});

test("季節の差し色は、本番でも付く（2026-12-24 運営者の決定。試し表示だけの条件に戻さない）", () => {
  assert.equal(seasonColorsOn, true);
  assert.doesNotMatch(read("lib/seasonal.ts"), /process\.env/);
});

test("チューナーのページ：写真の上の白い幕は、写真が真っ黒でも見出しと説明が 4.5:1 以上になる濃さ", () => {
  const veil = /from-page\/(\d+) via-page\/(\d+) to-page"/.exec(read("app/[locale]/tools/tuner/page.tsx"));
  assert.ok(veil);
  const v = Math.round(255 * (Math.min(Number(veil[1]), Number(veil[2])) / 100));
  for (const text of ["navy", "ink"]) assert.ok(ratio(base[`--rgb-${text}`], `${v} ${v} ${v}`) >= 4.5, text);
});

test("季節の区切り", () => {
  assert.deepEqual([1, 2, 3, 5, 6, 8, 9, 11, 12].map(seasonTone), ["winter", "winter", "spring", "spring", "summer", "summer", "autumn", "autumn", "winter"]);
});

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
const parts = walk(src)
  .filter((f) => /\.tsx$/.test(f))
  .map((f) => [path.relative(src, f), fs.readFileSync(f, "utf8")])
  .filter(([f]) => !f.startsWith("admin/") && !f.includes("(admin)"));

test("広い面に深い青を敷かない（濃く見えた原因。ボタン・印・選んだ札の bg-navy はよい）", () => {
  // 面として使うときの形：角丸のカードや section・nav の地にしたもの
  const bad = parts.filter(([, s]) => /<(section|nav|aside|header|footer|article)[^>]*className="[^"]*\bbg-navy(?![/\w-])/.test(s) || /overflow-hidden rounded-card[^"]*\bbg-navy(?![/\w-])/.test(s)).map(([f]) => f);
  assert.deepEqual(bad, []);
});

test("金と季節の線の色を、文字に使わない（白地で 3:1 に届かない。飾り・ロゴの下の文字・保存の星だけ）", () => {
  const allowed = new Set([
    "components/layout/SiteHeader.tsx", // ロゴの下の文字（ロゴの一部。aria-hidden）
    "components/layout/SiteFooter.tsx",
    "components/scores/WorkCard.tsx", // 保存の星（形でも分かる）
    "components/library/AmazonSearchBanner.tsx", // 飾りの音符（aria-hidden）
    "components/library/AmazonSearchWidget.tsx",
  ]);
  const used = parts.filter(([, s]) => /\btext-(gold|accent)\b/.test(s)).map(([f]) => f);
  assert.deepEqual(used.filter((f) => !allowed.has(f)), []);
});

test("個人向けの LP だけの色（lp-*）は、もう使わない（docs/decisions/0026 で全体の色にそろえた）", () => {
  const all = [...parts.map(([, s]) => s), globals].join("\n");
  assert.doesNotMatch(all, /\blp-(coral|glow|cream|underline)\b/);
});
