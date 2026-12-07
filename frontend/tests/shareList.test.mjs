// 楽譜リストのリンクの作り方・読み方
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanName, decodeList, encodeList, LIST_MAX_ITEMS, NAME_MAX } from "../src/lib/shareList.ts";

test("リンクにして読み戻すと同じリストになる", () => {
  const list = { items: [{ w: "haydn-string-quartet-op33-2", e: "imslp-1", a: "violin-1", who: "田中" }, { w: "haydn-string-quartet-op33-2", e: "imslp-1", a: "cello" }], bpm: 84, ref: 442 };
  const q = encodeList(list);
  assert.deepEqual(decodeList(`?${q}`), list);
});

test("おかしな ID・長すぎる名前・範囲外のテンポは直すか捨てる", () => {
  const got = decodeList("?i=../etc~x~y&i=a~b~c~" + "あ".repeat(50) + "&bpm=999&ref=500");
  assert.equal(got.items.length, 1);
  assert.equal(got.items[0].who.length, NAME_MAX);
  assert.equal(got.bpm, 300);
  assert.equal(got.ref, undefined);
  assert.equal(cleanName("  a\n\tb  "), "a b");
});

test("項目数の上限と重複の除去", () => {
  const items = Array.from({ length: 60 }, (_, i) => ({ w: `w${i}`, e: "e", a: "a" }));
  assert.equal(decodeList(`?${encodeList({ items: [...items, items[0]] })}`).items.length, LIST_MAX_ITEMS);
  assert.equal(decodeList(""), null);
});
