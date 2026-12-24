"use client";

import { useEffect, useRef, useState } from "react";

// 検索系で共通の「畳める欄」（2026-12-09 運営者の指示: 検索系の仕組みを統一。使う頻度の低い条件・一覧は畳む）。
// ネイティブの <details> を使うため、JavaScript なしでも開閉でき、中身（リンク）も生成済みの HTML に残る（検索エンジンがたどれる）。
// - summary: 見出し（h2 などを渡してもよい）  - note: 選択中の条件など、見出しの横に出す補足
// - defaultOpen: 開いておく（選択中の条件があるときなど）。false → true に変わったら開く。
//   true → false に変わっても閉じない（「すべて」を押した途端に欄が閉じて見失わないように）。開閉は利用者の操作を優先する
// - aside: 見出しの行の右（矢印の左）に置くボタンなど（2026-12-24 の時点では使っている画面は無い。もとはトップの楽譜検索の「条件をクリア」）。
//   <summary> の中に押せるボタンを入れると開閉とぶつかるので、外に置いて見出しの行に重ねる
export default function Disclosure({ summary, note, aside, defaultOpen = false, className = "", children }: { summary: React.ReactNode; note?: React.ReactNode; aside?: React.ReactNode; defaultOpen?: boolean; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  // 最初の描画の値だけを属性にする（以後 React が open 属性を付け外ししないように）
  const [initialOpen] = useState(defaultOpen);
  useEffect(() => {
    if (defaultOpen && ref.current) ref.current.open = true;
  }, [defaultOpen]);
  return (
    <div className={`relative ${className}`}>
      {/* 本物の aside は details より前に置き（Tab の順番を見た目に近づける）、見出しの行に重ねる。
          見出しの中には同じものを見えない形で置き、ちょうどその幅だけ空ける（文字と重ならず、余計に折り返さない） */}
      {aside && <div className="absolute right-7 top-2 z-[1] flex">{aside}</div>}
      <details ref={ref} open={initialOpen || undefined} className="group border-t border-line">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 py-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            {summary}
            {note && <span className="ml-2 whitespace-nowrap font-normal text-muted">{note}</span>}
          </span>
          {aside && (
            <span aria-hidden="true" className="invisible flex flex-none" inert>
              {aside}
            </span>
          )}
          <Chevron />
        </summary>
        <div className="pb-3">{children}</div>
      </details>
    </div>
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
