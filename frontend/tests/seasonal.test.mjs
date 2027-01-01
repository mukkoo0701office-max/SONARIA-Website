// 季節の飾り・土日・記念日の判定
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { previewDate, seasonalFriendSrc, seasonalState } from "../src/lib/seasonal.ts";

test("月と土日を判定する", () => {
  const sat = seasonalState(new Date(2026, 11, 5)); // 2026-12-05 は土曜
  assert.equal(sat.month, 12);
  assert.equal(sat.weekend, true);
  assert.equal(seasonalState(new Date(2026, 11, 7)).weekend, false); // 月曜
  assert.equal(seasonalState(new Date(2026, 11, 6)).weekend, true); // 日曜
});

test("音楽の記念日（6/21・10/1）", () => {
  assert.deepEqual(seasonalState(new Date(2027, 5, 21)).special, { kind: "musicDay", key: "musicDay" });
  assert.deepEqual(seasonalState(new Date(2027, 9, 1)).special, { kind: "musicDay", key: "internationalMusicDay" });
  assert.equal(seasonalState(new Date(2027, 9, 2)).special, null);
});

test("誕生日は年月日まである作曲家だけ（年だけのデータは使わない）", () => {
  const cs = [{ id: "a", born: "1756" }, { id: "b", born: "1810-03-01" }];
  assert.deepEqual(seasonalState(new Date(2027, 2, 1), cs).special, { kind: "birthday", composerId: "b", year: 1810 });
  assert.equal(seasonalState(new Date(2027, 0, 27), cs).special, null);
});

test("確認用の ?seasonal=YYYY-MM-DD", () => {
  assert.equal(previewDate("?seasonal=2026-04-04")?.getMonth(), 3);
  assert.equal(previewDate("?seasonal=2026-02-31"), null);
  assert.equal(previewDate("?q=x"), null);
});

test("季節のなかま: 12 か月ぶんの絵があり、軽く、サイトの色だけを使う", () => {
  // SVG の中では CSS 変数が使えないため、globals.css のトークンの値と突き合わせる（LP だけの色は除く）
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const tokens = new Set([...css.matchAll(/--color-[a-z-]+: (#[0-9a-f]{6});/g)].map((m) => m[1]));
  // 絵の中の灰色（雪・雲の影）。前は管理画面だけの色として globals.css にあった値。絵は変えないので、ここで認める
  tokens.add("#9aa1ab");
  for (let month = 1; month <= 12; month++) {
    const svg = readFileSync(new URL(`../public${seasonalFriendSrc(month)}`, import.meta.url), "utf8");
    assert.ok(svg.length < 5000, `${month} 月の絵が重い（${svg.length} バイト）`);
    assert.match(svg, /viewBox="0 0 140 100"/);
    assert.doesNotMatch(svg, /<script|<text|<image|href=/);
    for (const [hex] of svg.matchAll(/#[0-9a-f]{3,8}/gi)) assert.ok(tokens.has(hex), `${month} 月の絵にトークンに無い色 ${hex}`);
  }
});

test("背景に、繰り返しの柄や画像を敷かない（docs/decisions/0045）", () => {
  const src = new URL("../src/", import.meta.url);
  const files = readdirSync(src, { recursive: true }).map(String).filter((f) => /\.(tsx|css)$/.test(f));
  assert.ok(files.length > 50);
  for (const f of files) {
    const s = readFileSync(new URL(f, src), "utf8");
    assert.doesNotMatch(s, /<pattern\b|patternUnits|background-repeat:\s*repeat|bg-repeat\b|backgroundImage|background(-image)?:[^;]*url\(|bg-\[[^\]]*url/, f);
  }
});
