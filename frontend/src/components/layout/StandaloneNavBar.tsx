"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/data/dictionaries/types";
import { withBasePath } from "@/lib/paths";
import {
  compactAddress,
  isBackForwardLoad,
  isLocaleHome,
  isStandalonePreview,
  nextHistoryStack,
  nextScrollState,
  parseAddressInput,
  readHistoryStack,
  type ScrollTrack,
} from "@/lib/standaloneNav";

type Copy = Dictionary["standaloneNav"];

// 履歴の保存キー（利用者に見えない内部の名前なので SONARIA のまま）
const STACK_KEY = "sonaria_nav_stack";
const PREVIEW_KEY = "sonaria_standalone_preview";
// 確認用ビルドだけ true。本番ビルドでは定数 false になり、撮影用の切り替えはバンドルから消える
const previewBuild = process.env.NEXT_PUBLIC_PREVIEW === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// ホーム画面から開いたときだけ出す、下の操作バー（2026-12-11 運営者の指示）。
// iOS 26 では、ホーム画面に追加したサイトが manifest の display: browser に関係なく単独のアプリとして開き、
// 戻るボタンもアドレスバーも無くなる。その代わりに、iOS 26 の Safari のような浮いた丸いバーを出す。
// - 単独表示かどうかは表示後に判定する。通常のブラウザ・静的書き出し・通常の撮影では何も出さない（HTML にも出ない）
// - 色は既存のトークンだけ。ガラスの質感は card・line・subtle を半透明にし、背景をぼかして出す（新しい色は足さない）
// - アップルのアイコンは使わず、線の図形を自前で描く
// - 運営者が送った iOS 26 の Safari の録画に合わせる: 左に丸い「戻る」、その右に住所と共有の横長の丸。
//   下へスクロールすると住所だけの小さな丸に縮み、上へ戻す・ページの最後まで来る・押すと広がる。
//   マイク・タブの相当品は無いので置かない。動きを減らす設定では、動かさずに切り替える
//   縮むときは、広いバーが下の中央へ向かって縮みながら消え、同じ位置から小さな丸が現れる（iOS の動きの曲線に近い cubic-bezier）
// - iPad・横向きは中央に 600px まで。左右と下の safe-area を避ける。320px の画面でも住所は … で省略する
// - Android は manifest が display: browser なので、ホーム画面から開いても Chrome の画面が付き、このバーは出ない
// - 管理画面にも同じバーを出す（AdminShell から home を渡す。2026-12-12 運営者の指示）
// 管理画面でも同じバーを使う（2026-12-12 運営者の指示「アドレスバーは本ホームページと同じようなのを下部に」）。
// 管理画面のトップは /admin/dashboard/ なので、戻る先のトップは home で差し替えられるようにする
export default function StandaloneNavBar({
  copy,
  locale,
  scoresPath,
  home,
}: {
  copy: Copy;
  locale: string;
  scoresPath: string;
  home?: { href: string; isHome: (pathname: string) => boolean };
}) {
  const pathname = usePathname();
  const [standalone, setStandalone] = useState(false);
  const [address, setAddress] = useState("");
  const [canGoBack, setCanGoBack] = useState(false);
  const [atHome, setAtHome] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expandedRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const firstSyncRef = useRef(true);
  const poppedRef = useRef(false);
  const editingRef = useRef(false);
  const scrollRef = useRef<ScrollTrack>({ lastY: 0, acc: 0, collapsed: false });

  // 単独表示の判定（表示後だけ。サーバーでの書き出し時は常に false）
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    // 撮影用（確認用ビルドで ?standalone-preview=1）。一度付けたら、同じタブの中の移動でも出し続ける
    let preview = false;
    if (previewBuild) {
      try {
        if (isStandalonePreview(previewBuild, window.location.search)) window.sessionStorage.setItem(PREVIEW_KEY, "1");
        preview = window.sessionStorage.getItem(PREVIEW_KEY) === "1";
      } catch {
        preview = isStandalonePreview(previewBuild, window.location.search);
      }
    }
    const check = () => setStandalone(preview || mq.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    check();
    mq.addEventListener?.("change", check);
    return () => mq.removeEventListener?.("change", check);
  }, []);

  // 右下の「先頭へ戻る」ボタンをバーの上へ逃がす目印（BackToTop が html[data-standalone-nav] を見る）
  useEffect(() => {
    if (!standalone) return;
    document.documentElement.setAttribute("data-standalone-nav", "");
    return () => document.documentElement.removeAttribute("data-standalone-nav");
  }, [standalone]);

  // 戻る操作かどうかを、ページが変わる前に覚えておく
  useEffect(() => {
    const onPop = () => {
      poppedRef.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // 下へスクロールすると縮め、上へ戻すと広げる（入力中・バーにフォーカスがあるときは縮めない）
  useEffect(() => {
    if (!standalone) return;
    scrollRef.current = { lastY: window.scrollY, acc: 0, collapsed: false };
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const doc = document.documentElement;
        const atBottom = y + window.innerHeight >= doc.scrollHeight - 4;
        // 縮めないのは、入力中か、広がった側（アドレス欄・戻る・共有）にキーボードのフォーカスがあるときだけ。
        // 縮んだ丸にフォーカスがあるときは数えない（数えると広がって丸が隠れ、フォーカスが行き場を失う）。
        // 指で押したボタンに残ったフォーカス（:focus-visible でないもの）では縮める動きを止めない
        const a = document.activeElement as HTMLElement | null;
        const locked = editingRef.current || (!!a && !!expandedRef.current?.contains(a) && matchesFocusVisible(a));
        const prev = scrollRef.current;
        const next = nextScrollState(prev, y, { atBottom, locked });
        scrollRef.current = next;
        if (prev.collapsed && !next.collapsed && a && a === pillRef.current) {
          // 縮んだ丸にフォーカスがあるまま広がるときは、先に広げてからアドレス欄へフォーカスを移す
          flushSync(() => setCollapsed(false));
          inputRef.current?.focus({ preventScroll: true });
        } else {
          setCollapsed(next.collapsed);
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [standalone]);

  // 履歴を数え直し、表示するアドレスと「戻れるか」を更新する
  const syncHistory = useCallback(
    (popped: boolean) => {
      const url = window.location.pathname;
      let stack: string[] = [];
      try {
        // 起動し直したばかりでブラウザの履歴が1件なら、前回の記録は使わない
        const saved = window.history.length > 1 ? readHistoryStack(window.sessionStorage.getItem(STACK_KEY)) : [];
        stack = nextHistoryStack(saved, url, popped);
        window.sessionStorage.setItem(STACK_KEY, JSON.stringify(stack));
      } catch {
        // sessionStorage が使えない（プライベートモードなど）: 戻れるかは分からないので、トップへの移動だけにする
        stack = [url];
      }
      scrollRef.current = { lastY: window.scrollY, acc: 0, collapsed: false };
      setCollapsed(false);
      setCanGoBack(stack.length > 1 && window.history.length > 1);
      setAtHome(home ? home.isHome(url) : isLocaleHome(url, basePath, locale));
      setAddress(compactAddress(window.location.href));
    },
    [locale, home],
  );

  // ページが変わるたびに数え直す。
  // 最初の1回は、読み込み自体が「戻る／進む」によるものかを performance から見る（読み直したページでは popstate が起きないため）
  useEffect(() => {
    if (!standalone) return;
    let popped = poppedRef.current;
    if (firstSyncRef.current) {
      firstSyncRef.current = false;
      const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
      popped = popped || isBackForwardLoad(nav?.type);
    }
    poppedRef.current = false;
    syncHistory(popped);
  }, [pathname, standalone, syncHistory]);

  // 戻る／進むで、ブラウザが保存していたページをそのまま出したとき（bfcache）は、保存した履歴を読み直して合わせる
  useEffect(() => {
    if (!standalone) return;
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) syncHistory(true);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [standalone, syncHistory]);

  if (!standalone) return null;

  const homeHref = home ? home.href : withBasePath(`/${locale}/`);
  const backDisabled = !canGoBack && atHome;

  function goBack() {
    if (canGoBack) window.history.back();
    else if (!atHome) window.location.assign(homeHref);
  }

  // 縮んだ丸を押したら広げ、押したボタンが隠れるのでフォーカスを広がった側へ移す（e.detail に関係なく。VoiceOver のダブルタップも含む）。
  // 移し先: 丸にキーボードのフォーカスがあったときはアドレス欄。指で押したときは、アドレス欄に移すと
  // キーボードが開いて URL の編集が始まってしまうため、戻る（押せないときは共有）のボタンへ移す
  function expand() {
    const pill = pillRef.current;
    const keyboard = !!pill && document.activeElement === pill && matchesFocusVisible(pill);
    scrollRef.current = { lastY: window.scrollY, acc: 0, collapsed: false };
    flushSync(() => setCollapsed(false));
    if (keyboard) {
      inputRef.current?.focus({ preventScroll: true });
      return;
    }
    const buttons = expandedRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
    buttons?.[0]?.focus({ preventScroll: true });
  }

  function onFocus() {
    editingRef.current = true;
    setCollapsed(false);
    setEditing(true);
    setDraft(window.location.href);
    // 値を差し替えたあとで全体を選ぶ（iOS は select() より setSelectionRange が確実）
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) el.setSelectionRange(0, el.value.length);
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const target = parseAddressInput(draft, { origin: window.location.origin, basePath, locale, scoresPath });
    inputRef.current?.blur();
    if (target.kind === "none") return;
    // ほかのサイトは別の窓で開く（iOS の単独表示では既定のブラウザに渡る）
    if (target.kind === "external") window.open(target.href, "_blank", "noopener,noreferrer");
    // サイト内・検索は同じ画面で読み込む（楽譜検索は読み込み時に ?q= を読むため）
    else window.location.assign(target.href);
  }

  async function share() {
    const u = new URL(window.location.href);
    u.hash = "";
    const url = u.toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url, title: document.title });
      } catch {
        // 共有シートを閉じただけのときも例外になるため、何もしない
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(copy.share, url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const iconBtn =
    "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy transition-colors hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:text-icon-muted disabled:hover:bg-transparent motion-reduce:transition-none";
  // ガラスの質感（トークンの card・line・navy を半透明にし、背景をぼかす）
  const glass =
    "border border-line/70 bg-card/80 shadow-[0_8px_28px_rgb(var(--rgb-navy)/0.16),0_1px_3px_rgb(var(--rgb-navy)/0.1)] backdrop-blur-xl backdrop-saturate-150";

  return (
    <>
      {/* バーの高さ分の余白（表示するときだけ。本文の最後がバーに隠れないように。縮んでも変えず、ずれを起こさない） */}
      <div aria-hidden="true" className="h-[calc(5.25rem+env(safe-area-inset-bottom))] shrink-0" />
      <nav
        aria-label={copy.label}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      >
        {/* iPad・横向きでも端まで伸ばさず、Safari と同じく中央に 600px まで（320px の画面でもはみ出さない） */}
        <div className="relative mx-auto w-full max-w-[37.5rem]">
          {/* 広がった状態: 左の丸い「戻る」と、住所・共有の横長の丸 */}
          <div
            ref={expandedRef}
            inert={collapsed}
            aria-hidden={collapsed || undefined}
            className={`flex origin-bottom items-center gap-2 transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${collapsed ? "invisible translate-y-2 scale-x-[0.5] scale-y-[0.7] opacity-0" : "visible translate-y-0 scale-100 opacity-100"}`}
          >
            <button
              type="button"
              onClick={goBack}
              disabled={backDisabled}
              aria-label={canGoBack ? copy.back : copy.home}
              title={canGoBack ? copy.back : copy.home}
              className={`pointer-events-auto h-12 w-12 ${glass} ${iconBtn}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 5.5L8 12l6.5 6.5" />
              </svg>
            </button>

            <div className={`pointer-events-auto relative flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full py-0.5 pl-1 pr-0.5 ${glass}`}>
              <form onSubmit={onSubmit} className="min-w-0 flex-1" role="search">
                <label htmlFor="standalone-address" className="sr-only">
                  {copy.address}
                </label>
                {/* 文字は 16px（iOS は 16px 未満の入力欄に触れると画面を拡大してしまう） */}
                <input
                  ref={inputRef}
                  id="standalone-address"
                  type="text"
                  enterKeyHint="go"
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  value={editing ? draft : address}
                  placeholder={copy.placeholder}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={onFocus}
                  onBlur={() => {
                    editingRef.current = false;
                    setEditing(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") inputRef.current?.blur();
                  }}
                  className={`h-10 w-full truncate rounded-full bg-transparent px-3 text-base text-ink placeholder:text-muted focus:bg-subtle/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-navy ${editing ? "text-left" : "text-center"}`}
                />
              </form>

              {/* 更新（2026-12-12 運営者の指示。ホーム画面から開くと Safari の更新ボタンが無いため） */}
              <button type="button" onClick={() => window.location.reload()} aria-label={copy.reload} title={copy.reload} className={iconBtn}>
                {/* 更新: 丸い矢印（自前で描いたもの） */}
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
                  <path d="M19.5 4.5v4h-4" />
                </svg>
              </button>

              <button type="button" onClick={share} aria-label={copy.share} title={copy.share} className={iconBtn}>
                {/* 共有: 3つの点を線で結んだ図形（自前で描いたもの） */}
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5.5" r="2.5" />
                  <circle cx="6" cy="12" r="2.5" />
                  <circle cx="18" cy="18.5" r="2.5" />
                  <path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" />
                </svg>
              </button>

              {/* コピーしたことを知らせる（読み上げにも伝える） */}
              <p
                aria-live="polite"
                className={`pointer-events-none absolute -top-11 right-2 rounded-full bg-navy px-3 py-1.5 text-sm text-card shadow-md ${copied ? "" : "sr-only"}`}
              >
                {copied ? copy.copied : ""}
              </p>
            </div>
          </div>

          {/* 縮んだ状態: 住所だけの小さな丸。押すと広がる */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
            <button
              ref={pillRef}
              type="button"
              inert={!collapsed}
              aria-hidden={!collapsed || undefined}
              aria-label={copy.expand}
              title={copy.expand}
              onClick={expand}
              className={`pointer-events-auto relative inline-flex h-9 min-h-9 max-w-[70%] items-center justify-center rounded-full px-4 text-xs font-medium text-ink origin-bottom transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy motion-reduce:transition-none ${glass} ${collapsed ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-x-[1.8] scale-y-[1.3] opacity-0"}`}
            >
              {/* 押せる範囲は前後に広げて 44px を確保する */}
              <span aria-hidden="true" className="absolute -inset-y-1 inset-x-0" />
              <span aria-hidden="true" className="truncate">
                {address}
              </span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}

// :focus-visible に当たるか（キーボードで移したフォーカスか）。古いブラウザで使えないときは当たるものとして扱う
function matchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}
