// ホーム画面から開いたときの操作バー（戻る・アドレスバー）の判定
import { test } from "node:test";
import assert from "node:assert/strict";
import { compactAddress, isBackForwardLoad, isLocaleHome, isStandalonePreview, nextHistoryStack, nextScrollState, parseAddressInput, readHistoryStack, HISTORY_LIMIT, COLLAPSE_THRESHOLD } from "../src/lib/standaloneNav.ts";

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

test("スクロール: 下へ送ると縮み、上へ戻すと広がる（小さな揺れでは変えない）", () => {
  const free = { atBottom: false, locked: false };
  let s = { lastY: 0, acc: 0, collapsed: false };
  s = nextScrollState(s, 100, free); // 先頭から大きく下へ
  assert.equal(s.collapsed, true);
  s = nextScrollState(s, 100 - COLLAPSE_THRESHOLD + 2, free); // 少しだけ上へ
  assert.equal(s.collapsed, true);
  s = nextScrollState(s, 80, free); // 合わせて閾値を超えて上へ
  assert.equal(s.collapsed, false);
  // 向きが変わったら数え直す: 下へ 8 → 上へ 4 → 下へ 8 では縮まない
  s = nextScrollState(s, 88, free);
  s = nextScrollState(s, 84, free);
  s = nextScrollState(s, 92, free);
  assert.equal(s.collapsed, false);
  s = nextScrollState(s, 100, free);
  assert.equal(s.collapsed, true);
});

test("スクロール: 先頭・最後・入力中は広げる", () => {
  const collapsed = { lastY: 300, acc: 0, collapsed: true };
  assert.equal(nextScrollState(collapsed, 320, { atBottom: true, locked: false }).collapsed, false);
  assert.equal(nextScrollState(collapsed, 400, { atBottom: false, locked: true }).collapsed, false);
  assert.equal(nextScrollState(collapsed, -20, { atBottom: false, locked: false }).collapsed, false);
});

test("履歴: アドレスバーで読み直して移動したあと、戻るで読み直したページは戻る操作として数える", () => {
  // /ja/ → （アドレスバーで location.assign）/ja/scores/ → history.back() で /ja/ を読み直し
  let s = nextHistoryStack([], "/ja/", false);
  s = nextHistoryStack(s, "/ja/scores/", isBackForwardLoad("navigate"));
  assert.deepEqual(s, ["/ja/", "/ja/scores/"]);
  s = nextHistoryStack(s, "/ja/", isBackForwardLoad("back_forward"));
  assert.deepEqual(s, ["/ja/"]); // 戻れる履歴は無い（「戻る」は出さない）
  // 読み込み直し（reload）は変えない
  assert.deepEqual(nextHistoryStack(["/ja/", "/ja/scores/"], "/ja/scores/", isBackForwardLoad("reload")), ["/ja/", "/ja/scores/"]);
  // 進むで読み直したときは積む
  assert.deepEqual(nextHistoryStack(["/ja/"], "/ja/scores/", isBackForwardLoad("back_forward")), ["/ja/", "/ja/scores/"]);
  assert.equal(isBackForwardLoad(undefined), false);
});

test("撮影用の単独表示は確認用ビルドで ?standalone-preview=1 のときだけ", () => {
  assert.equal(isStandalonePreview(true, "?standalone-preview=1"), true);
  assert.equal(isStandalonePreview(true, "?q=bach&standalone-preview=1"), true);
  assert.equal(isStandalonePreview(true, "?standalone-preview=0"), false);
  assert.equal(isStandalonePreview(false, "?standalone-preview=1"), false); // 本番ビルドでは効かない
});
