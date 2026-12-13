"use client";

import { useRef } from "react";

// 畳める欄の見出しを上下にスワイプして開け閉めする（2026-12-13 運営者の指示「スワイプで開け閉めしたい。特に閉じるとき」）。
// ページのスクロールを妨げないよう、見出しなど小さな帯にだけ付ける。縦の動きが横より大きく、40px 以上動いたときだけ反応する。
// 上へのスワイプで閉じ、下へのスワイプで開く。タップの開閉はそのまま
export function useSwipeToggle(open: boolean | (() => boolean), setOpen: (next: boolean) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
      moved.current = false;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dy) < 40 || Math.abs(dy) < Math.abs(dx)) return;
      // 開いているかは、その時点の実物から読む（<details> はタップで React を通らずに開閉するため）
      const isOpen = typeof open === "function" ? open() : open;
      if (dy < 0 && isOpen) {
        moved.current = true;
        setOpen(false);
      } else if (dy > 0 && !isOpen) {
        moved.current = true;
        setOpen(true);
      }
    },
    // スワイプで開け閉めしたときは、続けて起きるタップ（クリック）で逆に戻さない
    consumeClick: () => {
      if (moved.current) {
        moved.current = false;
        return true;
      }
      return false;
    },
  };
}
