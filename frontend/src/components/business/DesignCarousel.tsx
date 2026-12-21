"use client";

import { useRef, useState } from "react";

// ホームページのデザインを選ぶ所（個人向けのページの #designs。2026-12-22 運営者の指示で、縦に並べたカードをやめた）。
// 型: センターモードのカルーセル（左右の次の画像が端からのぞく）＋ 画像が主役の小窓の列。見た目はトップの HeroCarousel にそろえる。
// - 動きはブラウザの横スクロール（scroll-snap）に任せる。3 枚だけなので、トップのような複製の組で終わりなく回す作りは要らない
// - 小窓・矢印・端からのぞくカードを押すと、そのデザインが真ん中に来る。真ん中のカードを押すと見本のホームページが開く
// - スクリプトが動かなくても、横にスクロールでき、どのカードからも見本を開ける
export type DesignSlide = {
  id: string;
  name: string;
  /** 小窓の 2 行目。どんな見本か（例: 楽器店・工房） */
  kind: string;
  tagline: string;
  /** 「向いている業種・用途」の中身 */
  suits: string;
  href: string;
  alt: string;
  desktop: { src: string; width: number; height: number };
  phone: { src: string; width: number; height: number };
  thumb: { src: string; width: number; height: number };
};

type Labels = { carousel: string; prev: string; next: string; demo: string; suits: string };

export default function DesignCarousel({ slides, labels }: { slides: readonly DesignSlide[]; labels: Labels }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const total = slides.length;

  // 真ん中にいちばん近いカードを「いま」にする
  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let nearest = 0;
    let distance = Infinity;
    Array.from(track.children).forEach((item, i) => {
      const el = item as HTMLElement;
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
      if (d < distance) {
        distance = d;
        nearest = i;
      }
    });
    setCurrent(nearest);
  }

  function goTo(index: number) {
    const track = trackRef.current;
    const el = track?.children[index] as HTMLElement | undefined;
    if (!track || !el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2, behavior: reduce ? "auto" : "smooth" });
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-card text-navy shadow-md hover:bg-paper focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-navy md:flex";

  return (
    // 紺の地では共通のフォーカスの印（紺の線）が見えないため、小窓にはゴールドの線を引く（紺の地で 5.11:1）
    <div role="group" aria-roledescription="carousel" aria-label={labels.carousel} className="mt-5 overflow-hidden rounded-card bg-navy py-4 md:py-6">
      <div className="relative">
        {/* --w はカードの幅、--g は間。両端の ::before / ::after は、最初と最後のカードも真ん中に来られるようにする余白 */}
        <ul
          ref={trackRef}
          onScroll={handleScroll}
          className="relative flex snap-x snap-mandatory gap-[var(--g)] overflow-x-auto overscroll-x-contain [--g:12px] [--w:min(70%,300px)] [scrollbar-width:none] before:w-[calc((100%-var(--w))/2-var(--g))] before:shrink-0 before:content-[''] after:w-[calc((100%-var(--w))/2-var(--g))] after:shrink-0 after:content-[''] md:[--g:20px] md:[--w:min(56%,600px)] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((s, i) => (
            <li key={s.id} className="w-[var(--w)] shrink-0 snap-center">
              <a
                href={s.href}
                onClick={(event) => {
                  // 端からのぞくカードを押したら、開く前にそのカードを真ん中へ持ってくる
                  if (i !== current) {
                    event.preventDefault();
                    goTo(i);
                  }
                }}
                className="group flex h-full flex-col overflow-hidden rounded-tag bg-card text-ink focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-gold"
              >
                {/* スマホではスマホの画面、パソコン幅ではパソコンの画面を見せる（どちらも見本を実際に撮ったもの） */}
                <picture>
                  <source media="(min-width: 768px)" srcSet={s.desktop.src} width={s.desktop.width} height={s.desktop.height} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                  <img src={s.phone.src} width={s.phone.width} height={s.phone.height} alt={s.alt} loading="lazy" decoding="async" draggable={false} className="aspect-[2/3] w-full object-cover object-top md:aspect-[16/10]" />
                </picture>
                <span className="flex flex-1 flex-col gap-3 border-t border-line p-4 md:flex-row md:items-center md:justify-between md:gap-6 md:px-6">
                  <span className="min-w-0">
                    <span className="block font-brand text-[20px] leading-tight text-navy md:text-[22px]">{s.name}</span>
                    <span className="mt-1 block text-[13px] font-semibold leading-snug md:text-[14px]">{s.tagline}</span>
                    <span className="mt-1 block text-[12px] leading-relaxed text-muted md:text-[13px]">
                      {labels.suits}: {s.suits}
                    </span>
                  </span>
                  <span className="mt-auto flex min-h-11 shrink-0 items-center justify-center rounded-button border border-navy bg-navy px-5 text-[14px] font-semibold text-white md:mt-0">
                    {labels.demo}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        {/* 左右の矢印（パソコン幅だけ。端に半分かかる白い丸。最後の次は最初へ戻る） */}
        <button type="button" onClick={() => goTo((current - 1 + total) % total)} aria-label={labels.prev} className={`${arrow} left-0 -translate-x-1/4`}>
          <svg aria-hidden="true" width="14" height="16" viewBox="0 0 16 18" fill="currentColor" className="ml-3">
            <path d="M1 9 15 1v16z" />
          </svg>
        </button>
        <button type="button" onClick={() => goTo((current + 1) % total)} aria-label={labels.next} className={`${arrow} right-0 translate-x-1/4`}>
          <svg aria-hidden="true" width="14" height="16" viewBox="0 0 16 18" fill="currentColor" className="mr-3">
            <path d="M15 9 1 1v16z" />
          </svg>
        </button>
      </div>

      {/* 小窓。3 つとも一度に見える */}
      <ul className="mx-auto mt-4 grid max-w-[560px] grid-cols-3 gap-2 px-3 md:gap-4">
        {slides.map((s, i) => {
          const active = i === current;
          return (
            <li key={s.id} className="min-w-0">
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={active ? "true" : undefined}
                className="group block w-full rounded-tag text-center focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                <img
                  src={s.thumb.src}
                  width={s.thumb.width}
                  height={s.thumb.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={`aspect-[4/3] w-full rounded-tag object-cover ring-card transition-shadow group-hover:ring-2 ${active ? "ring-[3px]" : ""}`}
                />
                <span className={`mt-1.5 block text-[12px] leading-tight text-white md:text-[13px] ${active ? "font-bold" : ""}`}>{s.name}</span>
                <span className="mt-0.5 block text-[11px] leading-tight text-white/85 md:text-[12px]">{s.kind}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* 切り替えたら、いまのデザインを読み上げる */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {slides[current].name} {current + 1}/{total}
      </p>
    </div>
  );
}
