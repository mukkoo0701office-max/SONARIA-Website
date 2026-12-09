"use client";

type Props = {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
};

// 選択チップ。選択状態は色だけでなく aria-pressed でも伝える。押した手応え（tactile）は globals.css
export default function Chip({ pressed, onClick, children }: Props) {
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
