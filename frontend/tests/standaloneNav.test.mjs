// ホーム画面から開いたときの操作バー（戻る・アドレスバー）の判定
import { test } from "node:test";
import assert from "node:assert/strict";
import { compactAddress, isLocaleHome, nextHistoryStack, parseAddressInput, readHistoryStack, HISTORY_LIMIT } from "../src/lib/standaloneNav.ts";

const ctx = { origin: "https://straura.jp", basePath: "", locale: "ja", scoresPath: "/scores/" };
const preview = { origin: "https://example.github.io", basePath: "/SONARIA-Website", locale: "en", scoresPath: "/scores/" };

test("空の入力は何もしない", () => {
  assert.deepEqual(parseAddressInput("   ", ctx), { kind: "none" });
});

test("「/」で始まるパスはサイト内", () => {
  assert.deepEqual(parseAddressInput("/ja/scores/", ctx), { kind: "internal", href: "https://straura.jp/ja/scores/" });
  // プレビューでは basePath を補う（付いていれば二重にしない）
  assert.deepEqual(parseAddressInput("/en/", preview), { kind: "internal", href: "https://example.github.io/SONARIA-Website/en/" });
  assert.deepEqual(parseAddressInput("/SONARIA-Website/en/", preview), { kind: "internal", href: "https://example.github.io/SONARIA-Website/en/" });
});

test("同じサイトの URL はサイト内（http でも今のページに合わせる）", () => {
  assert.deepEqual(parseAddressInput("https://straura.jp/ja/about/", ctx), { kind: "internal", href: "https://straura.jp/ja/about/" });
  assert.deepEqual(parseAddressInput("http://straura.jp/en/?a=1#x", ctx), { kind: "internal", href: "https://straura.jp/en/?a=1#x" });
  assert.deepEqual(parseAddressInput("straura.jp/ja/scores/", ctx), { kind: "internal", href: "https://straura.jp/ja/scores/" });
});

test("ほかのサイトは外部（既定のブラウザ）", () => {
  assert.deepEqual(parseAddressInput("https://imslp.org/wiki/Main_Page", ctx), { kind: "external", href: "https://imslp.org/wiki/Main_Page" });
  assert.deepEqual(parseAddressInput("example.com", ctx), { kind: "external", href: "https://example.com/" });
  assert.deepEqual(parseAddressInput("www.youtube.com/watch?v=abc", ctx), { kind: "external", href: "https://www.youtube.com/watch?v=abc" });
  // 「//」で始まるものはサイト内のパスにしない
  assert.equal(parseAddressInput("//evil.example.com/", ctx).kind, "search");
});

test("それ以外の文字は楽譜検索へ", () => {
  assert.deepEqual(parseAddressInput("ベートーヴェン 春", ctx), {
    kind: "search",
    href: "https://straura.jp/ja/scores/?q=%E3%83%99%E3%83%BC%E3%83%88%E3%83%BC%E3%83%B4%E3%82%A7%E3%83%B3+%E6%98%A5",
  });
  // 作曲家名の略記を URL にしない
  assert.equal(parseAddressInput("J.S.Bach", ctx).kind, "search");
  assert.equal(parseAddressInput("op.18", ctx).kind, "search");
  // javascript: などは検索語として扱う（実行しない）
  assert.equal(parseAddressInput("javascript:alert(1)", ctx).kind, "search");
  assert.equal(parseAddressInput("Mozart", preview).href, "https://example.github.io/SONARIA-Website/en/scores/?q=Mozart");
});

test("閉じているときの表示はホスト＋パス", () => {
  assert.equal(compactAddress("https://straura.jp/ja/scores/?q=bach#top"), "straura.jp/ja/scores/");
  assert.equal(compactAddress("https://straura.jp/ja/%E6%A5%BD%E8%AD%9C/"), "straura.jp/ja/楽譜/");
});

test("言語のトップページの判定", () => {
  assert.equal(isLocaleHome("/ja/", "", "ja"), true);
  assert.equal(isLocaleHome("/ja", "", "ja"), true);
  assert.equal(isLocaleHome("/ja/scores/", "", "ja"), false);
  assert.equal(isLocaleHome("/SONARIA-Website/en/", "/SONARIA-Website", "en"), true);
});

test("履歴: 進むと積み、戻ると外し、読み込み直しは変えない", () => {
  let s = nextHistoryStack([], "/ja/", false);
  assert.deepEqual(s, ["/ja/"]);
  s = nextHistoryStack(s, "/ja/scores/", false);
  s = nextHistoryStack(s, "/ja/scores/", false);
  assert.deepEqual(s, ["/ja/", "/ja/scores/"]);
  assert.deepEqual(nextHistoryStack(s, "/ja/", true), ["/ja/"]);
  // リンクでひとつ前と同じページへ移ったときは積む
  assert.deepEqual(nextHistoryStack(s, "/ja/", false), ["/ja/", "/ja/scores/", "/ja/"]);
  const long = Array.from({ length: HISTORY_LIMIT }, (_, i) => `/p${i}/`);
  assert.equal(nextHistoryStack(long, "/new/", false).length, HISTORY_LIMIT);
});

test("履歴: 壊れた保存値は空として読む", () => {
  assert.deepEqual(readHistoryStack(null), []);
  assert.deepEqual(readHistoryStack("{"), []);
  assert.deepEqual(readHistoryStack('{"a":1}'), []);
  assert.deepEqual(readHistoryStack('["/ja/", 3]'), ["/ja/"]);
});
