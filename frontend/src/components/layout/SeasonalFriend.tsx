"use client";

import { useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/paths";
import { previewDate, seasonalFriendSrc, seasonalState, type SeasonalState } from "@/lib/seasonal";

// 季節のなかま（2026-12-23 運営者の指示「もう少しだけ遊び心・少しかわいめ」。docs/decisions/0025）。
// 月替わりの小さな絵が、区切りの線の上にちょこんと立つ。冬は雪だるま、夏はパラソルなど。
// 型: マスクリビール（線の向こうから、ひょっこり顔を出す）。見えたときに 1 回だけ 600ms。動きを減らす設定では最初から出しておく
// - 置く側が高さと位置を決める（絵は 7:5）。文字やボタンのある所には置かない
// - 読み込むのはその月の 1 枚だけ（1KB 台〜3KB 台）
// - 土日・音楽の記念日・作曲家の誕生日は、絵の横に音符が 1 つ付く。判定は Seasonal が 1 か所で行い、html の data-seasonal-note で受け取る
// - 絵は線の上にだけ立てる。文字の後ろには敷かない（前は背景にも薄く並べていた。2027-01-01 に外した。docs/decisions/0045）
// - 装飾なので読み上げず、クリックも通す
export default function SeasonalFriend({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<SeasonalState | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = () => setState(seasonalState(previewDate(window.location.search) ?? new Date()));
    if (typeof IntersectionObserver === "undefined") {
      show();
      return;
    }
    // 6 割ほど見えてから出す（端が見えただけで始めると、見えないうちに動きが終わってしまう）
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        show();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none aspect-[7/5] select-none ${className}`}>
      {state && (
        <>
          <div className="h-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
            <img
              data-seasonal-friend={state.month}
              src={withBasePath(seasonalFriendSrc(state.month))}
              alt=""
              width={140}
              height={100}
              onLoad={() => setLoaded(true)}
              className={`h-full w-full transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${loaded ? "translate-y-0" : "translate-y-full"}`}
            />
          </div>
          {/* 音符は絵の左の外に置く（月によって、絵の左上に太陽や葉があるため） */}
          <svg viewBox="0 0 16 16" className="absolute right-full top-[12%] hidden h-[24%] fill-accent [html[data-seasonal-note]_&]:block">
            <path d="M7 2v8.2A2.6 2.2 0 1 0 8.4 12V5.2c1.8.4 3.4 1.3 3.6 3 .5-2.6-1.6-4.8-5-6.2Z" />
          </svg>
        </>
      )}
    </div>
  );
}
