"use client";

import { useEffect } from "react";

// 管理画面だけで、指での拡大縮小とダブルタップの拡大を止める（2026-12-13 運営者の指示「画面幅にぴったり固定し、縦のスクロールだけで使う」）。
// - iOS の Safari は viewport の user-scalable=no を無視するので、Safari 独自の gesture イベントと、2本指以上の touchmove を止める
// - ダブルタップの拡大は CSS の touch-action（globals.css の html.admin-root）で止める
// - PC のトラックパッドのピンチ（Chrome は Ctrl＋ホイールとして届く）も止める
// - iOS のアクセシビリティの「ズーム機能」（3本指）は OS の機能なので止められない（止めるべきでもない）
// 公開サイトはこの部品を使わないので、読みやすさのための拡大はできるまま
export default function NoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    document.addEventListener("gesturestart", stop, { passive: false });
    document.addEventListener("gesturechange", stop, { passive: false });
    document.addEventListener("gestureend", stop, { passive: false });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("gestureend", stop);
      document.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);
  return null;
}
