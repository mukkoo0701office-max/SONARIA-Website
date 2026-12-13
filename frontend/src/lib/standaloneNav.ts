// ホーム画面から開いたとき（ブラウザの画面が無い単独表示）の操作バーで使う、画面に依存しない処理。
// 2026-12-11 運営者の指示: iOS 26 ではホーム画面に追加したサイトが、manifest の display に関係なく
// 単独のアプリとして開き、戻るボタンもアドレスバーも無くなる。そのための戻る・アドレスバーの判定をここに置く。

export type AddressTarget =
  | { kind: "internal"; href: string } // サイト内。同じ画面のまま移動する
  | { kind: "external"; href: string } // ほかのサイト。window.open で既定のブラウザに渡す
  | { kind: "search"; href: string } // それ以外の文字。楽譜検索に渡す
  | { kind: "none" };

export type AddressContext = {
  origin: string; // 例: https://straura.jp
  basePath: string; // GitHub Pages のプレビューだけ /SONARIA-Website。本番は ""
  locale: string; // 検索ページの言語
  scoresPath: string; // 楽譜検索のパス（pagePaths.scores。例: /scores/）
};

// 「ドメインだけ」の入力を URL とみなす末尾（TLD）。
// 何でも URL 扱いにすると「J.S.Bach」などの検索語が https://j.s.bach になってしまうため、よく使うものに絞る
const KNOWN_TLDS = new Set([
  "jp", "com", "net", "org", "io", "dev", "app", "co", "info", "me", "tv", "fm", "ai",
  "uk", "us", "de", "fr", "es", "it", "eu", "at", "ch", "nl", "be", "ca", "au", "kr", "cn", "tw",
  "edu", "gov", "biz", "page", "site", "online", "music", "art",
]);

// ホスト名（＋ポート・パス）だけの入力。例: straura.jp/ja/  example.com:8080  localhost:3000/ja/
const HOST_LIKE = /^(localhost|(?:[a-z0-9-]+\.)+([a-z]{2,24}))(:\d{1,5})?([/?#][^\s]*)?$/i;

/**
 * アドレスバーに入力された文字の行き先を決める。
 * - 「/」で始まるパス・同じサイトの URL → サイト内
 * - http(s) の URL・よく使う末尾のドメイン → ほかのサイト（既定のブラウザ）
 * - それ以外 → 楽譜検索（?q=）。javascript: などの URL はここに入り、検索語として扱う
 */
export function parseAddressInput(raw: string, ctx: AddressContext): AddressTarget {
  const input = raw.trim();
  if (!input) return { kind: "none" };

  // サイト内のパス（「//」で始まるものはプロトコル省略の外部 URL になり得るので除く）
  if (input.startsWith("/") && !input.startsWith("//") && !/\s/.test(input)) {
    const path = ctx.basePath && (input === ctx.basePath || input.startsWith(`${ctx.basePath}/`)) ? input : `${ctx.basePath}${input}`;
    const url = safeUrl(path, ctx.origin);
    if (url && url.origin === ctx.origin) return { kind: "internal", href: url.toString() };
  }

  let candidate: URL | null = null;
  if (/^https?:\/\//i.test(input) && !/\s/.test(input)) {
    candidate = safeUrl(input);
  } else {
    const m = HOST_LIKE.exec(input);
    if (m && (m[1].toLowerCase() === "localhost" || KNOWN_TLDS.has((m[2] ?? "").toLowerCase()))) {
      candidate = safeUrl(`https://${input}`);
    }
  }
  if (candidate) {
    // 同じサイトなら、http／https の違いは今のページに合わせる
    const same = sameSite(candidate, ctx.origin);
    if (same) return { kind: "internal", href: same };
    return { kind: "external", href: candidate.toString() };
  }

  const params = new URLSearchParams({ q: input });
  return { kind: "search", href: `${ctx.origin}${ctx.basePath}/${ctx.locale}${ctx.scoresPath}?${params.toString()}` };
}

/** 閉じているときのアドレスバーの表示。ホスト＋パスだけ（例: straura.jp/ja/scores/）。日本語のパスは読める形に戻す */
export function compactAddress(href: string): string {
  const url = safeUrl(href);
  if (!url) return href;
  let path = url.pathname;
  try {
    path = decodeURI(path);
  } catch {
    // 壊れたエンコードはそのまま出す
  }
  return `${url.host}${path}`;
}

/** 言語のトップページ（/ja/ など）にいるか。戻る履歴が無いときの「トップへ」を出すかの判定に使う */
export function isLocaleHome(pathname: string, basePath: string, locale: string): boolean {
  const rest = basePath && pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  return rest === `/${locale}` || rest === `/${locale}/`;
}

export const HISTORY_LIMIT = 50;

/**
 * サイト内の移動の履歴（sessionStorage に置く）を更新する。
 * ブラウザは「戻れるか」を教えてくれないため、自分で数える。
 * - 戻る操作（popstate）で、ひとつ前の URL に来たら末尾を外す
 * - 同じ URL の読み込み直しは何もしない
 * - それ以外は末尾に積む（古いものから捨て、最大 HISTORY_LIMIT 件）
 */
export function nextHistoryStack(stack: readonly string[], url: string, popped: boolean): string[] {
  const list = stack.filter((s) => typeof s === "string");
  if (list.length === 0) return [url];
  if (list[list.length - 1] === url) return list;
  if (popped && list.length >= 2 && list[list.length - 2] === url) return list.slice(0, -1);
  return [...list, url].slice(-HISTORY_LIMIT);
}

/** sessionStorage の中身を読む。壊れていたら空にする */
export function readHistoryStack(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(-HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

function sameSite(url: URL, origin: string): string | null {
  const base = safeUrl(origin);
  if (!base) return null;
  if (url.host !== base.host) return null;
  return `${base.origin}${url.pathname}${url.search}${url.hash}`;
}

function safeUrl(input: string, base?: string): URL | null {
  try {
    return new URL(input, base);
  } catch {
    return null;
  }
}

// スクロールでバーを小さくする判定（iOS 26 の Safari と同じく、下へ送ると住所だけの小さな丸に縮み、上へ戻すと広がる）
export const COLLAPSE_THRESHOLD = 12; // 同じ向きにこれだけ動いたら切り替える（指の小さな揺れでは変えない）

export type ScrollTrack = { lastY: number; acc: number; collapsed: boolean };

/**
 * スクロール位置から、バーを縮めるかを決める。
 * - 下へ COLLAPSE_THRESHOLD を超えて動いたら縮める。上へ超えて動いたら広げる
 * - 向きが変わったら、動いた量を数え直す
 * - ページの先頭（iOS の引っぱりで負になる場合を含む）と最後では広げる
 * - locked（入力中・バーにフォーカスがある）のときは縮めない
 */
export function nextScrollState(s: ScrollTrack, y: number, opts: { atBottom: boolean; locked: boolean }): ScrollTrack {
  const delta = y - s.lastY;
  const base = delta !== 0 && s.acc !== 0 && Math.sign(delta) !== Math.sign(s.acc) ? 0 : s.acc;
  let acc = base + delta;
  let collapsed = s.collapsed;
  if (opts.locked || opts.atBottom || y <= 0) {
    collapsed = false;
    acc = 0;
  } else if (acc > COLLAPSE_THRESHOLD) {
    collapsed = true;
    acc = 0;
  } else if (acc < -COLLAPSE_THRESHOLD) {
    collapsed = false;
    acc = 0;
  }
  return { lastY: y, acc, collapsed };
}

/**
 * 読み込みが「戻る／進む」によるものか（performance の navigation の type）。
 * アドレスバーはページを読み直して移動するため、そこから history.back() で戻ると、新しいページでは popstate が起きない。
 * その読み込みを戻る操作として数えないと、履歴が [/ja/, /ja/scores/, /ja/] と増え、押しても動かない「戻る」が出てしまう
 */
export function isBackForwardLoad(navigationType: string | undefined): boolean {
  return navigationType === "back_forward";
}

/**
 * 撮影用に、通常のブラウザでも単独表示のバーを出すか。
 * 確認用ビルド（NEXT_PUBLIC_PREVIEW=1）で ?standalone-preview=1 が付いているときだけ。本番ビルドでは常に false
 */
export function isStandalonePreview(previewBuild: boolean, search: string): boolean {
  if (!previewBuild) return false;
  return new URLSearchParams(search).get("standalone-preview") === "1";
}
