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
  aside?: React.ReactNode; // 開閉ボタンの右に並べるもの（いまは使っている画面は無い）。無ければボタンが全幅
  children: React.ReactNode;
};

// 講師検索の絞り込みパネル（楽譜検索は 2026-12-24 に絞り込みの欄をやめた。docs/decisions/0032）。
// 2026-12-09 運営者の指示: 検索系の仕組みを統一し、余計なものは畳む。
// 以前はスマホだけ畳み PC（lg 以上）は常に表示していたが、画面幅にかかわらず既定で畳む。
// 開閉ボタンに選択中の数を出し、開いたときの最後に「n 件を表示」（押すと畳んで結果の先頭へ）を置く
export default function FilterPanel({ id, label, activeLabel, open, onToggle, showResultsLabel, onShowResults, aside, children }: Props) {
  // 開いたときの一番下の「閉じる」の帯を、上へスワイプするか押して閉じる（2026-12-13 運営者の指示「特に閉じるときにスワイプで」）。
  // 見出しには付けない（ページのスクロールで勝手に開け閉めしないように）。帯の上ではページをスクロールさせない（touch-action: none）
  const swipe = useSwipeToggle(open, (next) => {
    if (next !== open) onToggle();
  });
  return (
    <div className="mb-1">
      {/* 2026-12-19 運営者の指示: 絞り込みの畳みの近くに「条件をクリア」を置く（aside）。開閉ボタンと横に並べる */}
      {/* 横に並びきらない幅（長い言語・狭い画面）では、aside を次の行の右へ回す（文字を途中で割らない） */}
      <div className="flex flex-wrap items-stretch gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="tactile flex min-w-0 grow items-center justify-between gap-2 rounded-control border border-muted bg-card px-[13px] py-[11px] text-[14px] font-semibold text-ink"
        >
          <span className="whitespace-nowrap">
            {label}
            {activeLabel && <span className="ml-1 font-normal text-muted">{activeLabel}</span>}
          </span>
          <Chevron open={open} />
        </button>
        {aside && <div className="ml-auto flex">{aside}</div>}
      </div>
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
          className="mt-2 flex min-h-[44px] w-full touch-none items-center justify-center gap-2 rounded-control text-[13px] text-muted hover:bg-subtle"
        >
          <Chevron open={open} />
          <span>{label}</span>
        </button>
      </div>
    </div>
  );
}
