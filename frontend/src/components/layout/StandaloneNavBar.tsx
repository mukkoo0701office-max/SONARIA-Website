"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/data/dictionaries/types";
import { withBasePath } from "@/lib/paths";
import { compactAddress, isLocaleHome, nextHistoryStack, parseAddressInput, readHistoryStack } from "@/lib/standaloneNav";

type Copy = Dictionary["standaloneNav"];

// 履歴の保存キー（利用者に見えない内部の名前なので SONARIA のまま）
const STACK_KEY = "sonaria_nav_stack";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// ホーム画面から開いたときだけ出す、下の操作バー（2026-12-11 運営者の指示）。
// iOS 26 では、ホーム画面に追加したサイトが manifest の display: browser に関係なく単独のアプリとして開き、
// 戻るボタンもアドレスバーも無くなる。その代わりに、iOS 26 の Safari のような浮いた丸いバーを出す。
// - 単独表示かどうかは表示後に判定する。通常のブラウザ・静的書き出し・通常の撮影では何も出さない（HTML にも出ない）
// - 色は既存のトークンだけ。ガラスの質感は card・line・subtle を半透明にし、背景をぼかして出す（新しい色は足さない）
// - アップルのアイコンは使わず、線の図形を自前で描く
// - 管理画面には出さない（管理画面は別のレイアウトで、自前の移動手段がある）
export default function StandaloneNavBar({ copy, locale, scoresPath }: { copy: Copy; locale: string; scoresPath: string }) {
  const pathname = usePathname();
  const [standalone, setStandalone] = useState(false);
  const [address, setAddress] = useState("");
  const [canGoBack, setCanGoBack] = useState(false);
  const [atHome, setAtHome] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const poppedRef = useRef(false);

  // 単独表示の判定（表示後だけ。サーバーでの書き出し時は常に false）
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const check = () => setStandalone(mq.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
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

  // ページが変わるたびに、表示するアドレスと「戻れるか」を更新する
  useEffect(() => {
    if (!standalone) return;
    const url = window.location.pathname;
    let stack: string[] = [];
    try {
      // 起動し直したばかりでブラウザの履歴が1件なら、前回の記録は使わない
      const saved = window.history.length > 1 ? readHistoryStack(window.sessionStorage.getItem(STACK_KEY)) : [];
      stack = nextHistoryStack(saved, url, poppedRef.current);
      window.sessionStorage.setItem(STACK_KEY, JSON.stringify(stack));
    } catch {
      // sessionStorage が使えない（プライベートモードなど）: 戻れるかは分からないので、トップへの移動だけにする
      stack = [url];
    }
    poppedRef.current = false;
    setCanGoBack(stack.length > 1 && window.history.length > 1);
    setAtHome(isLocaleHome(url, basePath, locale));
    setAddress(compactAddress(window.location.href));
  }, [pathname, standalone, locale]);

  if (!standalone) return null;

  const homeHref = withBasePath(`/${locale}/`);
  const backDisabled = !canGoBack && atHome;

  function goBack() {
    if (canGoBack) window.history.back();
    else if (!atHome) window.location.assign(homeHref);
  }

  function onFocus() {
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

  return (
    <>
      {/* バーの高さ分の余白（表示するときだけ。本文の最後がバーに隠れないように） */}
      <div aria-hidden="true" className="h-[calc(5rem+env(safe-area-inset-bottom))] shrink-0" />
      <nav
        aria-label={copy.label}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="pointer-events-auto relative flex w-full max-w-content items-center gap-1 rounded-full border border-line/70 bg-card/80 p-1.5 shadow-[0_8px_28px_rgb(var(--rgb-navy)/0.16),0_1px_3px_rgb(var(--rgb-navy)/0.1)] backdrop-blur-xl backdrop-saturate-150">
          <button
            type="button"
            onClick={goBack}
            disabled={backDisabled}
            aria-label={canGoBack ? copy.back : copy.home}
            title={canGoBack ? copy.back : copy.home}
            className={iconBtn}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 5.5L8 12l6.5 6.5" />
            </svg>
          </button>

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
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === "Escape") inputRef.current?.blur();
              }}
              className={`h-11 w-full truncate rounded-full bg-subtle/80 px-4 text-base text-ink placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-navy ${editing ? "text-left" : "text-center"}`}
            />
          </form>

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
      </nav>
    </>
  );
}
