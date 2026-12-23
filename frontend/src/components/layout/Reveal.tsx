"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// 下の区画のカードが、画面に入ったときに少しずつずれて浮かぶ（型: スタッガー。2026-12-23 docs/decisions/0026）。
// 使い方: 浮かばせたい要素に data-reveal="" を付けるだけ。見た目と時間は globals.css の [data-reveal]
// - 開いたときに画面の下にある物だけが対象。もう見えている物は動かさない（一度見えた物を消してから出すと、ちらつくため）
// - 1 回だけ。動きを減らす設定・スクリプトが動かないときは、最初から全部出ている
// - 描き足すのは属性だけで、並びや大きさは変えない（レイアウトはずれない）
const STAGGER_MS = 120;

export default function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const waiting = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    if (waiting.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        // 同時に入ってきた物を、並びの順に少しずつずらす
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          el.style.setProperty("--reveal-delay", `${i * STAGGER_MS}ms`);
          el.dataset.reveal = "in";
          i += 1;
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const el of waiting) {
      el.dataset.reveal = "wait";
      io.observe(el);
    }
    return () => {
      io.disconnect();
      for (const el of waiting) if (el.dataset.reveal === "wait") el.dataset.reveal = "";
    };
  }, [pathname]);

  return null;
}
