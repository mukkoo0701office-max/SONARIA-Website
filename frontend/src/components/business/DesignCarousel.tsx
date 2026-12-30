"use client";

import { useEffect, useRef, useState } from "react";

// ホームページのデザインを選ぶ所（個人向けのページの #designs。2026-12-22 運営者の指示で、縦に並べたカードをやめた）。
// 型: センターモードのカルーセル（左右の次の画像が端からのぞく）＋無限ループ ＋ 画像が主役の小窓の列。見た目はトップの HeroCarousel にそろえる。
// - 動きはブラウザの横スクロール（scroll-snap）に任せる。同じ並びを 3 組置き、止まったときに端の組にいたら、
//   見た目が同じ真ん中の組へ戻す（どこまでめくっても終わりが無く、左右にいつも次の画像がのぞく）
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

// カード k を真ん中に置くときの、横スクロールの位置
function leftOf(track: HTMLElement, k: number) {
  const el = track.children[k] as HTMLElement;
  return el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2;
}

// いま真ん中にいちばん近いカード
function nearest(track: HTMLElement) {
  let best = 0;
  for (let k = 1; k < track.children.length; k++) {
    if (Math.abs(leftOf(track, k) - track.scrollLeft) < Math.abs(leftOf(track, best) - track.scrollLeft)) best = k;
  }
  return best;
}

export default function DesignCarousel({ slides, labels }: { slides: readonly DesignSlide[]; labels: Labels }) {
  const total = slides.length;
  // 本物の組は真ん中（total〜2*total-1）。前後の組は見た目だけの複製（読み上げず、Tab でも止まらない）
  const loop = [...slides, ...slides, ...slides];
  const trackRef = useRef<HTMLUListElement>(null);
  const thumbsRef = useRef<HTMLUListElement>(null);
  const idle = useRef<number | undefined>(undefined);
  // 動いている途中の行き先（続けて押したとき、いま見えている位置ではなく行き先から数える）
  const goal = useRef<number | null>(null);
  // 最後に止まったカード（真ん中の組の番号）。大きさが変わったときに戻る先
  const home = useRef(total);
  const [pos, setPos] = useState(total);
  const current = pos % total;

  // 端の組にいたら、見えないうちに真ん中の組の同じカードへ移す
  function recenter(track: HTMLElement) {
    const k = nearest(track);
    const same = total + (k % total);
    if (k !== same) {
      track.scrollLeft += leftOf(track, same) - leftOf(track, k);
      // 複製のカードにフォーカスがあったら、同じ見た目の本物へ移す
      if (track.children[k].contains(document.activeElement)) track.children[same].querySelector("a")?.focus({ preventScroll: true });
    }
    home.current = same;
    setPos(same);
  }

  // 最初は真ん中の組の 1 枚目から。画面の大きさが変わったら（回転・印刷・窓の変更）、最後に止まったカードを動きなしで真ん中へ置き直す
  // （幅が一瞬ゼロになると、ブラウザが横の位置を縮めてしまい、放っておくと隣のカードにずれたまま残る）
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let width = 0;
    const place = () => {
      if (!track.clientWidth) return;
      window.clearTimeout(idle.current);
      idle.current = undefined;
      goal.current = null;
      track.scrollLeft = leftOf(track, home.current);
      setPos(home.current);
    };
    // 高さだけの変化（スマホのアドレスバーの出入り）では、めくっている途中なら邪魔をしない
    const onResize = () => {
      if (idle.current === undefined) place();
    };
    const observer = new ResizeObserver(() => {
      if (track.clientWidth === width) return;
      width = track.clientWidth;
      place();
    });
    place();
    observer.observe(track);
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(idle.current);
    };
  }, []);

  function handleScroll() {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    setPos(nearest(track));
    // スクロールが止まってから真ん中の組へ戻す
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => {
      idle.current = undefined;
      goal.current = null;
      recenter(track);
    }, 150);
  }

  // 選んでいる小窓を、小窓の列の真ん中へ（列だけを横に動かす。ページは動かさない）
  useEffect(() => {
    const row = thumbsRef.current;
    const el = row?.children[current] as HTMLElement | undefined;
    if (!row || !el || row.scrollWidth <= row.clientWidth) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - row.clientWidth / 2, behavior: reduce ? "auto" : "smooth" });
  }, [current]);

  // カード k を真ん中へ動かす
  function goTo(k: number) {
    const track = trackRef.current;
    if (!track) return;
    let next = k;
    if (k < 1 || k > loop.length - 2) {
      // 端を越えそうなときは、1 組ぶん戻してから動かす
      const shift = k < 1 ? total : -total;
      track.scrollLeft += leftOf(track, total) - leftOf(track, total - shift);
      next = k + shift;
    }
    goal.current = next;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: leftOf(track, next), behavior: reduce ? "auto" : "smooth" });
  }

  // いまの（動いている途中なら行き先の）カードから step 枚ぶん動かす（負は左）
  function move(step: number) {
    if (step !== 0) goTo((goal.current ?? pos) + step);
  }

  // 小窓を押したとき。左右の近い方から回る
  function select(i: number) {
    let step = (i - ((goal.current ?? pos) % total) + total) % total;
    if (step > total / 2) step -= total;
    move(step);
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-card text-navy shadow-md hover:bg-paper focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-navy md:flex";

  return (
    // 地は淡い面（2026-12-23 紺の面をやめた。docs/decisions/0026。並びと動きは変えていない）
    <div role="group" aria-roledescription="carousel" aria-label={labels.carousel} className="mt-5 overflow-hidden rounded-card border border-line bg-paper py-4 md:py-6">
      <div className="relative">
        {/* --w はカードの幅、--g は間 */}
        <ul
          ref={trackRef}
          onScroll={handleScroll}
          // 指やホイールで割り込んだら、ボタンで決めた行き先は忘れる
          onPointerDown={() => (goal.current = null)}
          onWheel={() => (goal.current = null)}
          className="relative flex snap-x snap-mandatory gap-[var(--g)] overflow-x-auto overscroll-x-contain [--g:12px] [--w:min(68%,300px)] [scrollbar-width:none] md:[--g:20px] md:[--w:min(50%,540px)] [&::-webkit-scrollbar]:hidden"
        >
          {loop.map((s, k) => {
            const real = k >= total && k < total * 2;
            return (
              <li key={k} aria-hidden={real ? undefined : true} className="w-[var(--w)] shrink-0 snap-center">
                <a
                  href={s.href}
                  tabIndex={real ? undefined : -1}
                  onClick={(event) => {
                    // 端からのぞくカードを押したら、開く前にそのカードを真ん中へ持ってくる
                    if (k !== pos) {
                      event.preventDefault();
                      goTo(k);
                    }
                  }}
                  onFocus={(event) => {
                    // キーボードで隣のカードへ移ったら、そのカードを真ん中へ（指やマウスで押したときは onClick に任せる）
                    if (k !== pos && event.currentTarget.matches(":focus-visible")) goTo(k);
                  }}
                  className="group flex h-full flex-col overflow-hidden rounded-tag border border-line bg-card text-ink focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-navy"
                >
                  {/* スマホではスマホの画面、パソコン幅ではパソコンの画面を見せる（どちらも見本を実際に撮ったもの） */}
                  <picture>
                    <source media="(min-width: 768px)" srcSet={s.desktop.src} width={s.desktop.width} height={s.desktop.height} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                    <img src={s.phone.src} width={s.phone.width} height={s.phone.height} alt={real ? s.alt : ""} loading="lazy" decoding="async" draggable={false} className="aspect-[5/7] w-full object-cover object-top md:aspect-[16/10]" />
                  </picture>
                  <div className="flex flex-1 flex-col gap-2.5 border-t border-line p-3 md:flex-row md:items-center md:justify-between md:gap-6 md:px-6 md:py-4">
                    <div className="min-w-0">
                      <h3 className="font-brand text-[20px] leading-tight text-navy md:text-[22px]">{s.name}</h3>
                      <p className="mt-1 text-[12px] font-semibold leading-snug md:text-[14px]">{s.tagline}</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted md:text-[13px]">
                        {labels.suits}: {s.suits}
                      </p>
                    </div>
                    <span className="mt-auto flex min-h-11 shrink-0 items-center justify-center rounded-button border border-navy bg-navy px-5 text-[14px] font-semibold text-white md:mt-0">
                      {labels.demo}
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>

        {/* 左右の矢印（パソコン幅だけ。端に半分かかる白い丸） */}
        <button type="button" onClick={() => move(-1)} aria-label={labels.prev} className={`${arrow} left-0 -translate-x-1/4`}>
          <svg aria-hidden="true" width="14" height="16" viewBox="0 0 16 18" fill="currentColor" className="ml-3">
            <path d="M1 9 15 1v16z" />
          </svg>
        </button>
        <button type="button" onClick={() => move(1)} aria-label={labels.next} className={`${arrow} right-0 translate-x-1/4`}>
          <svg aria-hidden="true" width="14" height="16" viewBox="0 0 16 18" fill="currentColor" className="mr-3">
            <path d="M15 9 1 1v16z" />
          </svg>
        </button>
      </div>

      {/* 小窓。横 1 列で、入りきらない分は横に流れる（2 段にしない。2026-12-22 向山さんの指示）。重なる間は、画面の隅に浮かぶボタンが隠れる（lib/floating） */}
      <ul ref={thumbsRef} data-float-clear className="relative mt-3 flex gap-2 overflow-x-auto overscroll-x-contain px-3 pb-2 pt-1 [scrollbar-width:thin] md:gap-3 md:px-6">
        {slides.map((s, i) => {
          const active = i === current;
          return (
            <li key={s.id} className="w-[31%] max-w-[124px] shrink-0 first:ml-auto last:mr-auto md:w-[124px]">
              <button
                type="button"
                onClick={() => select(i)}
                aria-current={active ? "true" : undefined}
                className="group block w-full rounded-tag text-center focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-navy"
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
                  className={`aspect-[4/3] w-full rounded-tag border border-line object-cover ring-navy transition-shadow group-hover:ring-1 ${active ? "ring-2" : ""}`}
                />
                <span className={`mt-1.5 block text-[12px] leading-tight md:text-[13px] ${active ? "font-bold text-navy" : "text-ink"}`}>{s.name}</span>
                <span className="mt-0.5 block text-[11px] leading-tight text-muted md:text-[12px]">{s.kind}</span>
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
