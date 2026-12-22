"use client";

// 「自己ベスト」の動き。動かすのは数字の表示・transform・opacity だけ。動きを減らす設定のときは最初から最後の姿を出す

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 型：カウントアップ（数字が駆け上がる。900ms・終わりへ向けて緩む）。初回は 0 から、値が変わったら今の表示から動かす。
 * 読み上げには最後の値だけを渡す。動いている間は data-counting が付く（撮影で待つため）
 */
export function CountUp({ value, format, ms = 900 }: { value: number; format: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState<number | null>(null);
  const at = useRef(0);
  useLayoutEffect(() => {
    const from = at.current;
    if (from === value) return;
    if (reducedMotion()) {
      at.current = value;
      return;
    }
    setShown(from);
    let raf = 0;
    let t0: number | null = null;
    const tick = (now: number) => {
      t0 ??= now;
      const p = Math.min(1, (now - t0) / ms);
      if (p >= 1) {
        at.current = value;
        setShown(null);
        return;
      }
      at.current = from + (value - from) * (1 - Math.pow(1 - p, 4));
      setShown(at.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <>
      <span aria-hidden="true" data-counting={shown === null ? undefined : ""} className="tabular-nums">
        {format(shown ?? value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

// 音符2種と紙片。並びは番号から決める（開くたびに同じ。乱数を使わない）
const PIECES = Array.from({ length: 48 }, (_, i) => {
  const k = (i * 37) % 48;
  return {
    left: (k / 48) * 100 + ((i * 7) % 3),
    delay: (i * 53) % 700,
    ms: 1700 + ((i * 97) % 800),
    dx: ((i * 41) % 90) - 45,
    turn: ((i * 67) % 2 ? 1 : -1) * (180 + ((i * 59) % 300)),
    shape: i % 3,
    color: ["text-gold", "text-white", "text-[#9dc8f7]"][(i * 7 + Math.floor(i / 3)) % 3],
  };
});
const CONFETTI_MS = 3200;

/** 型：紙吹雪（音符の紙吹雪）。記録の板の中だけに1回降らせ、終わったら消す。run が変わるたびに降る（0 は降らせない） */
export function NoteConfetti({ run }: { run: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!run || reducedMotion()) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), CONFETTI_MS);
    return () => clearTimeout(t);
  }, [run]);
  if (!on) return null;
  return (
    <div key={run} aria-hidden="true" data-note-confetti className="pointer-events-none absolute inset-0 overflow-hidden">
      {PIECES.map((p, i) => (
        <svg
          key={i}
          viewBox="0 0 16 20"
          width={p.shape === 2 ? 9 : 15}
          height={p.shape === 2 ? 12 : 19}
          fill="currentColor"
          className={`note-confetti absolute top-0 ${p.color}`}
          style={{ left: `${p.left}%`, animationDuration: `${p.ms}ms`, animationDelay: `${p.delay}ms`, "--dx": `${p.dx}px`, "--turn": `${p.turn}deg` } as React.CSSProperties}
        >
          {p.shape === 0 && <path d="M9 1h1.6c.3 2.6 4.4 3.6 3.6 8.4-.6-2-2-3-3.6-3.4v9.6c0 2-2 3.6-4.4 3.6S2.4 18 2.4 16.5s1.8-3.4 4.2-3.4c.9 0 1.7.2 2.4.5z" />}
          {p.shape === 1 && <path d="M9 1h1.6v14.6c0 2-2 3.6-4.4 3.6s-3.8-1.2-3.8-2.7 1.8-3.4 4.2-3.4c.9 0 1.7.2 2.4.5z" />}
          {p.shape === 2 && <rect x="2" y="3" width="12" height="14" />}
        </svg>
      ))}
    </div>
  );
}
