"use client";

type Props = {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
  /** lg: スマホで押しやすい大きさ（高さ 44px 以上）。フォームの中で使うときは、未選択の枠を 3:1 以上（border-muted）にする */
  size?: "md" | "lg";
};

// 選択チップ。選択状態は色だけでなく aria-pressed でも伝える。押した手応え（tactile）は globals.css
export default function Chip({ pressed, onClick, children, size = "md" }: Props) {
  if (size === "lg") {
    return (
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className={
          pressed
            ? "tactile inline-flex min-h-11 items-center rounded-full border border-navy bg-navy px-4 py-2 text-[14px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            : "tactile inline-flex min-h-11 items-center rounded-full border border-muted bg-card px-4 py-2 text-[14px] text-ink hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        }
      >
        {/* 選択中は色に加えて印でも示す（色だけで伝えない） */}
        {pressed && (
          <span aria-hidden="true" className="mr-1.5">
            ✓
          </span>
        )}
        {children}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={
        pressed
          ? "tactile rounded-full border border-navy bg-navy px-[13px] py-[9px] text-[13px] text-white"
          : "tactile rounded-full border border-line bg-card px-[13px] py-[9px] text-[13px] text-ink hover:brightness-95"
      }
    >
      {children}
    </button>
  );
}
