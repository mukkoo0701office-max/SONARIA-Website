"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import { siteImages } from "@/data/images";
import { navGroupHref } from "@/data/navigation";
import { curatorPath, heroSlides, pagePaths, type HeroSlideKey } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";

// トップページのメインビジュアル。
// 2026-12-19 運営者の指示で、3.5 秒ごとに切り替わるスライドをやめ、指でスワイプする形に作り直した。
// 型: センターモードのカルーセル（左右の次の画像が端からのぞく）＋無限ループ＋連動するサムネイル列。
// - スマホは正方形、パソコン幅（md 以上）は 16:9 の横長
// - 自動では進まない（自分でスワイプ・矢印・サムネイルで動かす）。自動で動かないので一時停止ボタンは要らない
// - 前後に複製の組を1つずつ並べ、端の組に来たら見えないうちに真ん中の組へ戻して、終わりなくループさせる
// - 下のサムネイル列も同じ位置で動き、今の画像のサムネイルが常に真ん中に来る。押すとその画像へ移る

const DRAG_START_PX = 8; // これより動いたら、横か縦かを決める
const SWIPE_RATIO = 0.15; // 画像の幅の 15% 以上動かしたら次へ
const FLICK_SPEED = 0.4; // 速く払ったら（px/ms）短くても次へ

// スライドの遷移先。「ホーム」のスライドはトップ自身ではなく「STRAURAについて」へ案内する
// 「ホームページ制作・AI導入」は、個人向け・企業向け・顧問を選べる入口のページへ（ヘッダーの「Web・AI」と同じ行き先）
const slideHref = (key: HeroSlideKey, locale: Locale) =>
  key === "web" ? navGroupHref("web", locale) : localizedPath(locale, key === "home" ? pagePaths.about : key === "profile" ? curatorPath : pagePaths[key]);

export default function HeroCarousel({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.hero;
  const total = heroSlides.length;
  // 複製の組・本物の組・複製の組の 3 組を並べる。本物の組は total〜2*total-1
  const loop = [...heroSlides, ...heroSlides, ...heroSlides];
  const last = loop.length - 1;

  const [pos, setPos] = useState(total);
  const [animate, setAnimate] = useState(true);
  const [dragX, setDragX] = useState(0);
  const [thumbRatio, setThumbRatio] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const thumbTrackRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; t: number; axis: "x" | "y" | null } | null>(null);
  const suppressClick = useRef(false);

  const current = ((pos % total) + total) % total;

  // キーボードで動かしたとき、フォーカスを新しい今の画像（またはそのサムネイル）へ移す。
  // 隠れた画像やサムネイルにフォーカスが残らないようにするため
  useEffect(() => {
    const focused = document.activeElement;
    if (!focused || focused === document.body) return;
    if (trackRef.current?.contains(focused)) {
      const link = trackRef.current.children[pos]?.querySelector("a");
      if (link && link !== focused) link.focus({ preventScroll: true });
    } else if (thumbTrackRef.current?.contains(focused)) {
      const button = thumbTrackRef.current.children[total + current]?.querySelector("button");
      if (button && button !== focused) button.focus({ preventScroll: true });
    }
  }, [pos, current, total]);

  // 「動きを減らす」設定なら、動きのアニメーションを付けない
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // 見えないまま位置を移す（アニメーションを切って移し、次の描画で戻す）
  const jumpTo = useCallback((next: number) => {
    setAnimate(false);
    setPos(next);
    requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
  }, []);

  const goTo = useCallback(
    (target: number) => {
      if (reduceMotion) {
        // アニメーションが無いので、本物の組の中の同じ画像へそのまま移す
        setPos(total + (((target % total) + total) % total));
        return;
      }
      if (target < 0 || target > last) {
        // 連打で端を越えそうなときは、先に真ん中の組へ戻してから動かす
        const shift = target < 0 ? total : -total;
        setAnimate(false);
        setPos(pos + shift);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            setAnimate(true);
            setPos(target + shift);
          }),
        );
        return;
      }
      setAnimate(true);
      setPos(target);
    },
    [last, pos, reduceMotion, total],
  );

  // 動き終わって複製の組にいたら、真ん中の組の同じ画像へ見えないまま戻す
  function handleTransitionEnd(event: React.TransitionEvent) {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (pos < total) jumpTo(pos + total);
    else if (pos >= total * 2) jumpTo(pos - total);
  }

  // 1 枚ぶんの移動量（px）。スワイプの判定とサムネイルの連動に使う
  function measureStep(track: HTMLElement | null) {
    const items = track?.children;
    if (!items || items.length < 2) return 0;
    return (items[1] as HTMLElement).offsetLeft - (items[0] as HTMLElement).offsetLeft;
  }

  function handlePointerDown(event: React.PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), axis: null };
    suppressClick.current = false;
  }

  function handlePointerMove(event: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.axis) {
      if (Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
      // 縦に動かしたときはページのスクロールに任せる
      d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (d.axis === "y") {
        drag.current = null;
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      const mainStep = measureStep(trackRef.current);
      setThumbRatio(mainStep ? measureStep(thumbTrackRef.current) / mainStep : 0);
      setAnimate(false);
      suppressClick.current = true;
    }
    setDragX(dx);
  }

  function finishDrag(event: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== event.pointerId || d.axis !== "x") return;
    const dx = event.clientX - d.x;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - d.t);
    const step = measureStep(trackRef.current) || 1;
    const slideWidth = (trackRef.current?.children[0] as HTMLElement | undefined)?.offsetWidth ?? step;
    let moved = 0;
    if (Math.abs(dx) > slideWidth * SWIPE_RATIO || (speed > FLICK_SPEED && Math.abs(dx) > 20)) {
      moved = Math.max(1, Math.min(2, Math.round(Math.abs(dx) / step)));
      moved *= dx < 0 ? 1 : -1;
    }
    setDragX(0);
    goTo(pos + moved);
    // クリックが起きなかったときに、次のキーボード操作を止めないよう戻しておく
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }

  // スワイプの直後のクリックでリンクに飛ばないようにする
  function handleClickCapture(event: React.MouseEvent) {
    if (suppressClick.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    }
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(pos - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(pos + 1);
    }
  }

  const moving = animate && !reduceMotion;
  // --w は画像の幅、--g は画像の間。% は列の幅（＝画面の幅）に対する割合
  const trackStyle = {
    transform: `translateX(calc(50% - var(--w) / 2 - ${pos} * (var(--w) + var(--g)) + ${dragX}px))`,
  };
  const thumbStyle = {
    transform: `translateX(calc(50% - var(--tw) / 2 - ${pos} * (var(--tw) + var(--tg)) + ${dragX * thumbRatio}px))`,
  };

  return (
    // 紺の地では共通のフォーカスの印（紺の線）が見えないため、この中の部品は内側にゴールドの線を引く（紺の地で 5.11:1）
    <section aria-roledescription="carousel" aria-label={t.label} className="relative bg-navy py-5 md:py-8" onKeyDown={handleKeyDown}>
      <div className="relative overflow-clip">
        <div
          ref={trackRef}
          className={`flex touch-pan-y select-none gap-[var(--g)] [--g:10px] [--w:min(68.5%,420px)] md:[--g:20px] md:[--w:min(49%,720px)] ${
            moving ? "transition-transform duration-500 ease-out" : ""
          }`}
          style={trackStyle}
          onTransitionEnd={handleTransitionEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClickCapture={handleClickCapture}
        >
          {loop.map((slide, k) => {
            const i = k % total;
            const copy = t.slides[slide.key];
            const image = siteImages[slide.image];
            const active = k === pos;
            const real = k >= total && k < total * 2;
            return (
              <div
                key={k}
                role={real ? "group" : undefined}
                aria-roledescription={real ? "slide" : undefined}
                aria-label={real ? t.slideOf(i + 1, total) : undefined}
                aria-hidden={active ? undefined : true}
                className="relative w-[var(--w)] shrink-0"
              >
                <Link
                  href={slideHref(slide.key, locale)}
                  draggable={false}
                  tabIndex={active ? undefined : -1}
                  onClick={(event) => {
                    // 端からのぞく画像を押したら、その画像を真ん中へ持ってくる
                    if (!active) {
                      event.preventDefault();
                      goTo(k);
                    }
                  }}
                  className="group relative block overflow-hidden rounded-tag bg-navy focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-gold"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                  <img
                    src={withBasePath(image.src)}
                    width={image.width}
                    height={image.height}
                    alt={real ? dict.images.alt[slide.image] : ""}
                    draggable={false}
                    loading={k >= total - 1 && k <= total + 1 ? "eager" : "lazy"}
                    fetchPriority={k === total ? "high" : "auto"}
                    decoding="async"
                    style={image.focus ? { objectPosition: image.focus } : undefined}
                    className="aspect-square w-full object-cover md:aspect-video"
                  />
                  {/* 文字を読みやすくするための暗いグラデーション。スマホは見出しが3行になることがあるので画像の上まで伸ばし、パソコンは下側だけ */}
                  <div className="absolute inset-x-0 bottom-0 h-full bg-gradient-to-t from-navy/90 via-navy/60 to-transparent md:h-2/3 md:via-navy/45" aria-hidden="true" />
                  <div className="absolute inset-x-0 bottom-0 px-4 pb-4 text-white md:px-7 md:pb-6">
                    <p className="text-balance [overflow-wrap:anywhere] [word-break:keep-all] font-brand text-[21px] leading-tight md:text-[30px]">{copy.title}</p>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-white/90 md:text-sm">{copy.catchCopy}</p>
                    <span className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-card px-4 py-2 text-[12px] font-semibold text-navy transition-colors group-hover:bg-paper md:mt-4 md:px-5 md:text-[13px]">
                      {copy.cta}
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>

        {/* 左右の矢印（パソコン幅だけ。画面の端に半分かかる白い丸） */}
        <button
          type="button"
          onClick={() => goTo(pos - 1)}
          aria-label={t.prev}
          className="absolute left-0 top-1/2 hidden h-16 w-16 -translate-x-1/4 -translate-y-1/2 items-center justify-center rounded-full bg-card text-navy shadow-md hover:bg-paper focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-navy md:flex"
        >
          <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor" className="ml-3">
            <path d="M1 9 15 1v16z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => goTo(pos + 1)}
          aria-label={t.next}
          className="absolute right-0 top-1/2 hidden h-16 w-16 -translate-y-1/2 translate-x-1/4 items-center justify-center rounded-full bg-card text-navy shadow-md hover:bg-paper focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-navy md:flex"
        >
          <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor" className="mr-3">
            <path d="M15 9 1 1v16z" />
          </svg>
        </button>
      </div>

      {/* 下のサムネイル列。メインと同じ位置で動き、今の画像が常に真ん中に来る */}
      <div className="mt-1.5 overflow-clip py-1 md:mt-6">
        <ul
          ref={thumbTrackRef}
          className={`flex gap-[var(--tg)] [--tg:10px] [--tw:75px] md:[--tg:20px] md:[--tw:176px] ${moving ? "transition-transform duration-500 ease-out" : ""}`}
          style={thumbStyle}
        >
          {loop.map((slide, k) => {
            const i = k % total;
            const image = siteImages[slide.image];
            const real = k >= total && k < total * 2;
            const active = k === pos;
            return (
              <li key={k} className="w-[var(--tw)] shrink-0" aria-hidden={real ? undefined : true}>
                <button
                  type="button"
                  // Tab で止まるのは今の画像のサムネイルだけ（画面の外のサムネイルにフォーカスが行かないように）。
                  // ほかへは左右の矢印キーで移る
                  tabIndex={real && i === current ? 0 : -1}
                  onClick={() => goTo(real ? total + i + (pos - total - current) : k)}
                  aria-label={t.goTo(i + 1, t.slides[slide.key].title)}
                  aria-current={real && i === current ? "true" : undefined}
                  className={`block w-full overflow-hidden rounded-tag transition-opacity focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-gold ${active ? "ring-2 ring-card" : "opacity-80 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                  <img
                    src={withBasePath(image.src)}
                    width={image.width}
                    height={image.height}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    decoding="async"
                    style={image.focus ? { objectPosition: image.focus } : undefined}
                    className="aspect-square w-full object-cover md:aspect-video"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 切り替えたら、今の画像を読み上げる */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {t.slideOf(current + 1, total)}: {t.slides[heroSlides[current].key].title}
      </p>
    </section>
  );
}
