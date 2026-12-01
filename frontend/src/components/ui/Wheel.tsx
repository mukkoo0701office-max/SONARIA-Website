"use client";

// 縦ホイール（SONARIA 共通。2026-12-01 運営者の指示で、管理画面の確定・日時の変更・ツアーと、公開の予約フォームの時間帯で同じ部品を使う）。
// 見た目・操作は 1 か所で決める: 行の高さ 44px（iPhone の指で押しやすい高さ）・見える行 5・真ん中に紺の帯・選んだ行は太字の紺。
// - 指・マウスのホイール・トラックパッドでスクロールし、真ん中に止まった時刻が選ばれる（scroll-snap）
// - 時刻を押しても選べる。キーボードは ↑↓・PageUp/PageDown・Home/End
// - 支援技術には listbox / option として伝える（aria-activedescendant）
// - 値が候補に無いときは先頭を選ぶ（日付を変えたときなど）
import { useCallback, useEffect, useRef, useState } from "react";

const ITEM = 44; // 1 行の高さ(px)
const VISIBLE = 5; // 見える行数（奇数）
const PAD = ((VISIBLE - 1) / 2) * ITEM;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function Wheel({
  id,
  options,
  value,
  onChange,
  labelledBy,
  disabled = false,
  className = "w-36",
}: {
  id: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  labelledBy: string;
  disabled?: boolean;
  /** 幅（既定は w-36。シートの中で 2 つ並べるときは flex-1 など） */
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const settle = useRef<number | undefined>(undefined);
  const frame = useRef<number | undefined>(undefined);
  const index = Math.max(0, options.indexOf(value));
  // 押した・キーで選んだ直後のなめらかなスクロール中は、途中の位置で選び直さない（連打で戻るのを防ぐ）
  const target = useRef<number | null>(null);
  const targetTimer = useRef<number | undefined>(undefined);
  const valueRef = useRef(value);
  valueRef.current = value;

  // 値が候補に無ければ先頭を選ぶ
  useEffect(() => {
    if (options.length && !options.includes(value)) onChange(options[0]);
  }, [options, value, onChange]);

  // 値が外から変わったら、その時刻を真ん中へ（スクロール中の位置と同じなら動かさない）。
  // シート（dialog）の中では、開く前は高さが 0 でスクロールできないので、表示されるまで次のフレームで試し直す
  useEffect(() => {
    let raf = 0;
    let tries = 0;
    const apply = () => {
      const el = ref.current;
      if (!el) return;
      if (el.clientHeight === 0 && tries++ < 30) {
        raf = requestAnimationFrame(apply);
        return;
      }
      if (Math.round(el.scrollTop / ITEM) !== index) el.scrollTo({ top: index * ITEM, behavior: "auto" });
      setTop(index * ITEM);
    };
    apply();
    return () => cancelAnimationFrame(raf);
  }, [index, options.length]);

  // smooth: 押したときはなめらかに。キーボードは即座に（連打しても位置と値がずれない）
  const select = useCallback(
    (i: number, smooth = false) => {
      const n = Math.max(0, Math.min(options.length - 1, i));
      if (!options.length) return;
      target.current = n;
      window.clearTimeout(targetTimer.current);
      targetTimer.current = window.setTimeout(() => (target.current = null), 700);
      if (options[n] !== value) onChange(options[n]);
      ref.current?.scrollTo({ top: n * ITEM, behavior: smooth && !reducedMotion() ? "smooth" : "auto" });
    },
    [options, value, onChange],
  );

  function onScroll() {
    const el = ref.current;
    if (!el) return;
    if (frame.current === undefined) {
      frame.current = requestAnimationFrame(() => {
        frame.current = undefined;
        setTop(el.scrollTop);
      });
    }
    // 止まったところで選ぶ
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const i = Math.max(0, Math.min(options.length - 1, Math.round(el.scrollTop / ITEM)));
      // 押した・キーで選んだ直後は、スクロールの途中の位置で選び直さない
      if (target.current !== null) return;
      if (options[i] !== undefined && options[i] !== valueRef.current) onChange(options[i]);
    }, 120);
  }

  useEffect(
    () => () => {
      window.clearTimeout(settle.current);
      window.clearTimeout(targetTimer.current);
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    },
    [],
  );

  function onKeyDown(e: React.KeyboardEvent) {
    const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: VISIBLE - 1, PageUp: -(VISIBLE - 1) };
    if (e.key in step) select(index + step[e.key]);
    else if (e.key === "Home") select(0);
    else if (e.key === "End") select(options.length - 1);
    else return;
    e.preventDefault();
  }

  return (
    <div className={`relative select-none ${className} ${disabled ? "pointer-events-none opacity-50" : ""}`} style={{ height: ITEM * VISIBLE }}>
      {/* 真ん中の選択の帯 */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 rounded-control border-y-2 border-navy bg-subtle" style={{ top: PAD, height: ITEM }} />
      <div
        ref={ref}
        id={id}
        role="listbox"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={labelledBy}
        aria-activedescendant={options.length ? `${id}-opt-${index}` : undefined}
        aria-disabled={disabled || undefined}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        // 回してもページ全体は動かさない（overscroll-contain・縦の指の動きだけ受ける）
        className="relative h-full touch-pan-y snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ paddingTop: PAD, paddingBottom: PAD, perspective: "400px" }}
      >
        {options.map((o, i) => {
          // 真ん中からの距離で、ドラムのように傾けて薄くする
          const d = (i * ITEM - top) / ITEM;
          const a = Math.min(Math.abs(d), 2.5);
          return (
            <div
              key={o}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === index}
              onClick={() => select(i, true)}
              className={`flex snap-center items-center justify-center tabular-nums transition-colors ${i === index ? "text-[20px] font-bold text-navy" : "text-[17px] text-muted"}`}
              style={{ height: ITEM, transform: `rotateX(${Math.max(-60, Math.min(60, -d * 20))}deg)`, opacity: 1 - a * 0.28 }}
            >
              {o}
            </div>
          );
        })}
      </div>
      {/* 上下を背景に溶かす */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-card to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card to-transparent" />
    </div>
  );
}
