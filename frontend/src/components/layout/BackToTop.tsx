"use client";

import { useEffect, useRef, useState } from "react";
import { coversClearArea } from "@/lib/floating";

// ページの先頭へ戻るボタン（2026-11-29 運営者の要望。楽譜一覧など長いページ向け・全ページ共通）。
// - 画面の高さの 1.5 倍ほどスクロールしたら右下に出す。押しやすい 48px、iPhone の下端の余白（safe-area）を避ける
// - ホーム画面から開いて下の操作バー（StandaloneNavBar）が出ているときは、その上へずらす（html[data-standalone-nav]）
// - 体験版の小窓に重なる間は隠す（lib/floating）
// - 動きを減らす設定ならスクロールを瞬時にする
export default function BackToTop({ label }: { label: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [show, setShow] = useState(false);
  const [covers, setCovers] = useState(false);
  // show が変わったとき（ボタンが出た直後）にも、重なりを 1 回確かめる
  useEffect(() => {
    const onScroll = () => {
      setShow(window.scrollY > window.innerHeight * 1.5);
      setCovers(coversClearArea(ref.current));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [show]);
  if (!show) return null;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        // キーボード操作の人のために、先頭（本文へ飛ぶリンク）へフォーカスを戻す
        document.querySelector<HTMLElement>("a[href='#main']")?.focus({ preventScroll: true });
      }}
      className={`${covers ? "invisible" : ""} fixed bottom-[max(1rem,env(safe-area-inset-bottom))] [html[data-standalone-nav]_&]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-navy bg-card text-navy shadow-md hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:right-6`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5" />
        <path d="M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}
