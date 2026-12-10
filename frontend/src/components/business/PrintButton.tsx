"use client";

// 印刷ボタン（ブラウザの印刷画面を開くだけ。PDF への保存は印刷画面で選ぶ）。印刷した紙には出さない（print:hidden）
// 文言は呼び出し側から受け取る
export default function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="tactile inline-flex min-h-12 items-center justify-center rounded-button border border-navy bg-navy px-6 text-[15px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy print:hidden"
    >
      {label}
    </button>
  );
}
