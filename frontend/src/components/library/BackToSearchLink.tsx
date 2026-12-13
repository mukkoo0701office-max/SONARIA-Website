"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// 作品ページの上の「楽譜検索に戻る」（2026-12-13 運営者の指示）。
// 楽譜検索（ScoreSearch）が最後に使った条件をこの端末のブラウザ（sessionStorage）に覚えておき、戻ると同じ条件の検索に戻る。
// 覚えていなければ条件の無い楽譜検索へ
export const LAST_SEARCH_KEY = "sonaria:score-last-search";

export default function BackToSearchLink({ href, label }: { href: string; label: string }) {
  const [to, setTo] = useState(href);
  useEffect(() => {
    try {
      const q = window.sessionStorage.getItem(LAST_SEARCH_KEY);
      if (q && q.startsWith("?")) setTo(`${href}${q}`);
    } catch {
      // 保存が使えない環境では条件なしのまま
    }
  }, [href]);
  return (
    <Link href={to} className="tactile mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
      <span aria-hidden="true">←</span>
      {label}
    </Link>
  );
}
