"use client";

import { useEffect, useRef, useState } from "react";
import { useSwipeToggle } from "./useSwipeToggle";

// 検索系で共通の「畳める欄」（2026-12-09 運営者の指示: 検索系の仕組みを統一。使う頻度の低い条件・一覧は畳む）。
// ネイティブの <details> を使うため、JavaScript なしでも開閉でき、中身（リンク）も生成済みの HTML に残る（検索エンジンがたどれる）。
// - summary: 見出し（h2 などを渡してもよい）  - note: 選択中の条件など、見出しの横に出す補足
// - defaultOpen: 開いておく（選択中の条件があるときなど）。false → true に変わったら開く。
//   true → false に変わっても閉じない（「すべて」を押した途端に欄が閉じて見失わないように）。開閉は利用者の操作を優先する
export default function Disclosure({ summary, note, defaultOpen = false, className = "", children }: { summary: React.ReactNode; note?: React.ReactNode; defaultOpen?: boolean; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  // 最初の描画の値だけを属性にする（以後 React が open 属性を付け外ししないように）
  const [initialOpen] = useState(defaultOpen);
  useEffect(() => {
    if (defaultOpen && ref.current) ref.current.open = true;
  }, [defaultOpen]);
  // 見出しを上下にスワイプして開け閉めできる（2026-12-13 運営者の指示）。開いているかは <details> の実物から読む
  const swipe = useSwipeToggle(
    () => ref.current?.open ?? false,
    (next) => {
      if (ref.current) ref.current.open = next;
    },
  );
  return (
    <details ref={ref} open={initialOpen || undefined} className={`group border-t border-line ${className}`}>
      <summary
        onTouchStart={swipe.onTouchStart}
        onTouchEnd={swipe.onTouchEnd}
        onClick={(e) => {
          // スワイプで開け閉めした直後のタップは、details の既定の開閉を止める
          if (swipe.consumeClick()) e.preventDefault();
        }}
        className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 py-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          {summary}
          {note && <span className="ml-2 font-normal text-muted">{note}</span>}
        </span>
        <Chevron />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

// 開閉の矢印（開いていると上向き）。FilterPanel と共通
export function Chevron({ open }: { open?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none text-muted transition-transform ${open === undefined ? "group-open:rotate-180" : open ? "rotate-180" : ""}`}
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}
