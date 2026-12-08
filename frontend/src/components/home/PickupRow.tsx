"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/paths";

export type PickupItem = {
  key: string;
  href: string;
  title: string;
  body: string;
  // 写真（装飾。内容は見出しと本文で伝えるため alt は空）。無い列は文字だけのカード
  image?: { src: string; width: number; height: number; focus?: string };
};

type Props = {
  id: string;
  heading: string;
  lead: string;
  items: readonly PickupItem[];
  linkLabel: string; // カードの下の「詳しく見る」など
  prevLabel: string;
  nextLabel: string;
  more?: { href: string; label: string }; // 見出しの横の「もっと見る」
  note?: string;
};

// トップページのピックアップ（横スクロールのカードの列）。
// 2026-12-07 運営者の指示で、まとまりごと（STRAURA Open・新着の楽譜・音楽サービス・Web・AI）に複数並べる汎用の部品にした。
// PC は 4 枚並び、スマホは 1〜2 枚ずつ見せてスワイプで移動する（scroll-snap）
export default function PickupRow({ id, heading, lead, items, linkLabel, prevLabel, nextLabel, more, note }: Props) {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateButtons();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateButtons, { passive: true });
    window.addEventListener("resize", updateButtons);
    return () => {
      el.removeEventListener("scroll", updateButtons);
      window.removeEventListener("resize", updateButtons);
    };
  }, [updateButtons]);

  function scrollByCard(direction: 1 | -1) {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth * 0.8;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: step * direction, behavior: reduce ? "auto" : "smooth" });
  }

  const arrowClass =
    "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-navy hover:bg-subtle disabled:cursor-default disabled:opacity-35";

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="font-brand text-2xl tracking-[0.04em] sm:text-3xl">
            {heading}
          </h2>
          <p className="mt-1 text-sm text-muted">{lead}</p>
        </div>
        <div className="flex flex-none items-center gap-2">
          {more && (
            <Link href={more.href} className="hidden text-[13px] font-semibold text-navy underline sm:inline">
              {more.label}
            </Link>
          )}
          {(canPrev || canNext) && (
            <>
              <button type="button" className={arrowClass} onClick={() => scrollByCard(-1)} disabled={!canPrev} aria-label={prevLabel}>
                <span aria-hidden="true">‹</span>
              </button>
              <button type="button" className={arrowClass} onClick={() => scrollByCard(1)} disabled={!canNext} aria-label={nextLabel}>
                <span aria-hidden="true">›</span>
              </button>
            </>
          )}
        </div>
      </div>

      <ul ref={scrollerRef} className="-mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-3 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {items.map((item) => (
          <li key={item.key} className="w-[78%] shrink-0 snap-start min-[560px]:w-[46%] lg:w-[calc((100%-48px)/4)]">
            <Link href={item.href} className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-card transition-shadow hover:border-navy hover:shadow-md">
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない
                <img
                  src={withBasePath(item.image.src)}
                  width={item.image.width}
                  height={item.image.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={item.image.focus ? { objectPosition: item.image.focus } : undefined}
                  className="aspect-[16/10] w-full object-cover"
                />
              )}
              <div className="flex flex-1 flex-col p-[17px]">
                <h3 className="text-base font-bold leading-snug">{item.title}</h3>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{item.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-navy group-hover:underline">
                  {linkLabel}
                  <span aria-hidden="true">→</span>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {more && (
        <p className="mt-1 sm:hidden">
          <Link href={more.href} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-navy underline">
            {more.label}
          </Link>
        </p>
      )}
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </div>
  );
}
