// 検索欄の右端に置く虫眼鏡のボタン（2026-12-05 運営者の指示: 検索バーを見やすく）。
// 入力欄の枠の中に置くため、押してもフォーカスを奪わない（候補の一覧を閉じずに検索を実行する）。
// 読み上げはアイコンではなく label で伝える
export default function SearchIconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="-my-1 -mr-1.5 ml-auto flex h-10 w-10 flex-none items-center justify-center rounded-full bg-navy text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 5 5" />
      </svg>
    </button>
  );
}
