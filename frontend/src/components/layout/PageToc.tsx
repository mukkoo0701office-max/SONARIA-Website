"use client";

import { useEffect, useRef, useState } from "react";
import { pageTocCopy, type TocItem } from "@/data/pageToc";
import { coversClearArea } from "@/lib/floating";
import type { Locale } from "@/lib/i18n";

// 縦に長い案内ページの目次（2026-12-22 運営者の指示）。
// 型: 浮かぶ目次ボタン ＋ ボトムシート（スマホは下から、sm 以上は左下の小さな箱）＋ スクロールスパイ（今いる所に印）。
// - 本文の中に場所を取らないので、目次のせいでページが長くならない。どこまで読み進めても、左下からいつでも開ける
//   （右下は「先頭へ戻る」（BackToTop）の場所。ホーム画面から開いたときは、同じように下の操作バーの上へずらす）
// - 項目はふつうのページ内リンク（#id）。戻る操作やリンクの共有もそのまま効く
// - 飛んだ先の見出しが上の帯に隠れない余白は、globals.css の h2[id] の scroll-margin-top で決める
export default function PageToc({ locale, items }: { locale: Locale; items: readonly TocItem[] }) {
  const t = pageTocCopy(locale);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [hidden, setHidden] = useState(false);

  // 隠す所: ページのいちばん下（フッターの著作権表示に重なる）と、体験版の小窓に重なる間（lib/floating）
  useEffect(() => {
    const update = () => {
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 100;
      setHidden(atEnd || coversClearArea(buttonRef.current));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function open() {
    // 今いる所: 上の帯のすぐ下（飛んだときに止まる位置）を過ぎた見出しのうち、いちばん後のもの
    let here: string | null = null;
    for (const { id } of items) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).scrollMarginTop) + 8) here = id;
    }
    setCurrent(here);
    dialogRef.current?.showModal();
  }

  // 閉じると、フォーカスが目次のボタンへ戻る。キーボードと読み上げの人が続きから読めるよう、飛んだ先の見出しへ移す
  // （画面の移動はリンクの動きに任せる）
  function jump(id: string) {
    dialogRef.current?.close();
    const el = document.getElementById(id);
    if (!el) return;
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        onClick={open}
        className={`${hidden ? "invisible" : ""} fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 inline-flex h-12 items-center gap-2 rounded-full border border-navy bg-card px-4 text-[13px] font-semibold text-navy shadow-md hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy print:hidden sm:left-6 [html[data-standalone-nav]_&]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
        </svg>
        {t.button}
      </button>

      <dialog
        ref={dialogRef}
        aria-label={t.heading}
        // 箱の外（暗い所）を押したら閉じる
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[75dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-card border border-line bg-card p-0 text-ink shadow-lg backdrop:bg-navy/40 sm:bottom-4 sm:left-6 sm:right-auto sm:w-80 sm:rounded-card"
      >
        <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] font-bold">{t.heading}</p>
            <button
              type="button"
              aria-label={t.close}
              onClick={() => dialogRef.current?.close()}
              className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-button text-navy hover:bg-subtle"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <ol className="border-t border-line pt-1">
            {items.map(({ id, label }) => {
              const here = id === current;
              return (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={here ? "location" : undefined}
                    onClick={() => jump(id)}
                    className={`flex min-h-11 items-center rounded-button px-3 py-1.5 text-[15px] leading-snug ${here ? "bg-subtle font-bold text-navy" : "text-ink hover:bg-subtle"}`}
                  >
                    {label}
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      </dialog>
    </>
  );
}
