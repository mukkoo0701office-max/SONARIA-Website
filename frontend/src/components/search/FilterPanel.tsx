"use client";

import { Chevron } from "./Disclosure";
import { useSwipeToggle } from "./useSwipeToggle";

type Props = {
  id: string; // 中身の要素の id（aria-controls に使う）
  label: string; // 「絞り込み」
  activeLabel?: string | null; // 選択中の数（「2 件選択中」など）。無ければ出さない
  open: boolean;
  onToggle: () => void;
  showResultsLabel: string; // 「n 件を表示」
  onShowResults: () => void; // 畳んで結果の先頭へ移る処理（呼び出し側）
  children: React.ReactNode;
};

// 検索ページ共通の絞り込みパネル（楽譜検索・講師検索で同じ仕組み）。
// 2026-12-09 運営者の指示: 検索系の仕組みを統一し、余計なものは畳む。
// 以前はスマホだけ畳み PC（lg 以上）は常に表示していたが、画面幅にかかわらず既定で畳む。
// 開閉ボタンに選択中の数を出し、開いたときの最後に「n 件を表示」（押すと畳んで結果の先頭へ）を置く
export default function FilterPanel({ id, label, activeLabel, open, onToggle, showResultsLabel, onShowResults, children }: Props) {
  // 見出しの帯と、開いたときの一番下の帯を上下にスワイプして開け閉めできる（2026-12-13）
  const swipe = useSwipeToggle(open, (next) => {
    if (next !== open) onToggle();
  });
  return (
    <div className="mb-1">
      <button
        type="button"
        onTouchStart={swipe.onTouchStart}
        onTouchEnd={swipe.onTouchEnd}
        onClick={() => {
          if (!swipe.consumeClick()) onToggle();
        }}
        aria-expanded={open}
        aria-controls={id}
        className="tactile flex w-full items-center justify-between rounded-control border border-muted bg-card px-[13px] py-[11px] text-[14px] font-semibold text-ink"
      >
        <span>
          {label}
          {activeLabel && <span className="ml-1 font-normal text-muted">{activeLabel}</span>}
        </span>
        <Chevron open={open} />
      </button>
      <div id={id} hidden={!open} className="px-1">
        {children}
        <button type="button" onClick={onShowResults} className="tactile mt-2 w-full rounded-button border border-navy bg-navy px-5 py-3 text-[15px] font-bold text-white">
          {showResultsLabel}
        </button>
        {/* 閉じる帯：押すか上へスワイプで閉じる */}
        <button
          type="button"
          onTouchStart={swipe.onTouchStart}
          onTouchEnd={swipe.onTouchEnd}
          onClick={() => {
            if (!swipe.consumeClick()) onToggle();
          }}
          aria-controls={id}
          aria-expanded={open}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-control py-2 text-[13px] text-muted"
        >
          <Chevron open={open} />
          <span>{label}</span>
        </button>
      </div>
    </div>
  );
}
