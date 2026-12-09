import test from "node:test";
import assert from "node:assert/strict";
import { parseAdSenseEnv, buildAdsTxt, isAdExcludedPath, manualAdsOn, autoAdsOn } from "../src/lib/adsense.ts";

test("ID が無い・形式が違うときは広告を出さない（mode は off）", () => {
  assert.deepEqual(parseAdSenseEnv({}), { client: null, mode: "off", slots: {} });
  assert.equal(parseAdSenseEnv({ client: "ca-pub-123", mode: "manual" }).mode, "off");
  assert.equal(parseAdSenseEnv({ client: "pub-1234567890123456", mode: "auto" }).client, null);
});

test("ID だけ設定したときは確認用（広告は off）", () => {
  const e = parseAdSenseEnv({ client: "ca-pub-1234567890123456" });
  assert.equal(e.client, "ca-pub-1234567890123456");
  assert.equal(e.mode, "off");
  assert.equal(manualAdsOn(e) || autoAdsOn(e), false);
});

test("mode と広告ユニット ID の読み取り", () => {
  const e = parseAdSenseEnv({ client: "ca-pub-1234567890123456", mode: "Both", slots: "work-after-downloads=1234567890, bad=abc ,x=12" });
  assert.equal(e.mode, "both");
  assert.equal(manualAdsOn(e) && autoAdsOn(e), true);
  assert.deepEqual(e.slots, { "work-after-downloads": "1234567890" });
  assert.equal(parseAdSenseEnv({ client: "ca-pub-1234567890123456", mode: "always" }).mode, "off");
});

test("ads.txt は公式の形式。ID が無ければ作らない", () => {
  assert.equal(buildAdsTxt("ca-pub-1234567890123456"), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
  assert.equal(buildAdsTxt(null), null);
  assert.equal(buildAdsTxt("ca-pub-0"), null);
});

test("自動広告を出さないページ（言語の部分は無視）", () => {
  const ex = ["/contact/", "/legal/", "/admin/"];
  assert.equal(isAdExcludedPath("/ja/contact/", ex), true);
  assert.equal(isAdExcludedPath("/en/legal/privacy/", ex), true);
  assert.equal(isAdExcludedPath("/admin/inquiries/", ex), true);
  assert.equal(isAdExcludedPath("/ja/scores/bach/", ex), false);
  assert.equal(isAdExcludedPath("/ja/", ex), false);
});
