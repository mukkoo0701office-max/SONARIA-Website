"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/data/dictionaries/types";
import { heroThumbSize } from "@/data/site";
import { withBasePath } from "@/lib/paths";

// 横に流れる大きなバナー。トップページのメインビジュアル（components/home/HeroCarousel）と、
// 管理人のページの「発明品」（components/profile/InventionCarousel。2026-12-30 運営者の指示「ホーム画面最初の横スクロールみたいなもの」）が同じ部品を使う。
// 並べる物（slides）と文言（labels）は呼ぶ側から受け取り、ここには動きと見え方だけを置く。
// 見本はホロライブの公式ショップ（shop.hololivepro.com）のトップ。
// 【運営者の指示】この動きと見え方を変えない（2026-12-22「この感じは無くすな」。docs/decisions/0023）。
// 特に、下の小窓は「1 列・指で横に流せる・今の 1 枚が真ん中・端が切れて続きがある」形を守る。2 段や固定の並びにしない。
// 型: センターモードのカルーセル（左右の次の画像が端からのぞく）＋無限ループ＋同じ動きで連動する小窓の列。
// - 大きな画像は、スマホ（md 未満）は正方形、md 以上は 16:9 の横長で幅 626px（見本と同じ）
// - パソコン（マウスやトラックパッドで使う、幅 768px 以上の画面）だけ、数秒ごとに次の画像へ進む（2026-12-24 運営者の指示。docs/decisions/0029）。
//   マウスを乗せている間・引いている間・キーボードで選んでいる間・画面の外やタブの裏にある間は止まり、止めるボタンも付ける。
//   スマホ・タブレットの指での動きは変えない（自動では進まない）
// - パソコンでは、マウスでつかんで引く・トラックパッドで横に送る・左右の画像を押す・矢印・小窓の、どれでもめくれる
// - 大きな画像も小窓も、指で流すとその列だけがついて動き、離すと 1 枚進んで、もう片方も一緒に動く
// - 前後に複製の組を並べ、真ん中の組から出たら見えないうちに真ん中の組へ戻して、終わりなくループさせる
// - 小窓は「どんなサービスがあるか」が一目で分かる入口。専用の切り抜きに短い名前を添える。
//   押すとその画像へ移り、大きな画像の説明とボタンから各ページへ進む（説明を読む前に飛ばさない）

const DRAG_START_PX = 8; // これより動いたら、横か縦かを決める
const SWIPE_RATIO = 0.15; // 大きな画像: 幅の 15% 以上動かしたら次へ
const THUMB_SWIPE_RATIO = 0.35; // 小窓: 1 つぶんの 35% 以上流したら次へ（小さいので、押したつもりの指のぶれで動かない広さにする）
const FLICK_SPEED = 0.4; // 速く払ったら（px/ms）短くても次へ

// 自動で進む間隔。説明は日本語で平均 33 字・いちばん長くて 45 字で、動き終わってから読める長さにした（読み切れないときはマウスを乗せれば止まる）。
// 前の版では 6 秒を運営者が 3.5 秒に縮めた（決定 0004）ので、それより遅くしすぎない
const AUTO_MS = 5000;
const AUTO_QUERY = "(min-width: 768px) and (hover: hover) and (pointer: fine)";

const WHEEL_STEP_PX = 30; // トラックパッドで横にこれだけ送ったら次へ
const WHEEL_IDLE_MS = 150; // これだけ知らせが途切れたら、1 回の送りが終わったとみなす
// 指を離した後の余韻（1 秒ほど続く）の間に、もう一度送ったかの見分け。めくってから 400ms より後に、
// いちばん弱まった量の 3 倍を超える知らせが 2 回続いたら、新しい送りとみなす（量の揺れや、まとめて届いた 1 回だけの大きな知らせでは進めない）
const WHEEL_REPUSH_MS = 400;
const WHEEL_REPUSH_RATIO = 3;
const WHEEL_REPUSH_COUNT = 2;

// 大きな画像に並べる組の数（真ん中の 1 組が本物で、ほかは複製）。必ず奇数にして、真ん中の組の左右を同じ枚数にする。
// 6 枚（2026-12-24 から。docs/decisions/0034）なら 5 組。幅 3840px の画面で離れた小窓を押したときに端が途切れない数で、
// 枚数が少ないとき（「発明品」は 2 枚から）も、同じ 30 枚ぶんを下回らないように組を増やす
const MIN_SETS = 5;
const MIN_ITEMS = 30;
const setsFor = (total: number) => Math.max(MIN_SETS, Math.ceil(MIN_ITEMS / total) | 1);
// 連打などで端から 4 枚以内に着きそうなときは、先に真ん中の側へ戻す（4 枚ぶん＝片側 2897px は、いつも外側に残る）
const EDGE_ITEMS = 4;

type Row = "main" | "thumbs";

export type BannerSlide = {
  key: string;
  href: string;
  /** public/ に置いた静的なページ（Next.js のページではないもの）へ行くとき true。next/link を使わず、ふつうのリンクで開く */
  staticPage?: boolean;
  image: { src: string; srcMobile?: string; width: number; height: number; focus?: string };
  alt: string;
  title: string;
  catchCopy: string;
  cta: string;
  /** 小窓の画像（heroThumbSize と同じ 4:3）と短い名前 */
  thumbSrc: string;
  thumbName: string;
};

type Props = {
  slides: readonly BannerSlide[];
  /** 帯の名前（読み上げ用） */
  label: string;
  /** 前へ・次へ・止めるなどの文言（トップと共通） */
  labels: Pick<Dictionary["hero"], "prev" | "next" | "pause" | "play" | "goTo" | "slideOf">;
  /** 開いてすぐ見える場所に置くとき true（最初の画像を先に読み込む） */
  priority?: boolean;
};

type SlideLinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; staticPage?: boolean };

// public/ に置いた静的なページは Next.js のページではなく、next/link では開けないので、ふつうのリンクにする
function SlideLink({ href, staticPage, ...rest }: SlideLinkProps) {
  return staticPage ? <a href={withBasePath(href)} {...rest} /> : <Link href={href} {...rest} />;
}

export default function BannerCarousel({ slides, label, labels: t, priority = false }: Props) {
  const total = slides.length;
  const sets = setsFor(total);
  // 本物の組は base〜base+total-1
  const base = total * Math.floor(sets / 2);
  const loop = Array.from({ length: sets }, () => slides).flat();
  const last = loop.length - 1;
  // 小窓は小さく、広い画面では左右に何個も見えるので、さらに外側へ 1 組ずつ足す（どの位置でも端が途切れない）。
  // 小窓 k は、大きな画像の k - total と同じ位置
  const thumbLoop = [...slides, ...loop, ...slides];

  const [pos, setPos] = useState(base);
  const [animate, setAnimate] = useState(true);
  const [dragged, setDragged] = useState<{ row: Row; x: number } | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  // 自動で進めるか：パソコンか・止めるボタンが押されたか・マウスが乗っているか・キーボードで選んでいるか・見えているか
  const [autoDevice, setAutoDevice] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [keyboardInside, setKeyboardInside] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  // 自動で進んだときは、手で動かしたときよりゆっくり流す
  const [slow, setSlow] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ row: Row; id: number; x: number; y: number; t: number; axis: "x" | null } | null>(null);
  const suppressClick = useRef(false);

  const current = ((pos % total) + total) % total;
  const thumbPos = pos + total;

  // キーボードで動かしたとき、フォーカスを新しい今の画像（またはその小窓）へ移す。
  // 隠れた画像にフォーカスが残らないようにするため
  useEffect(() => {
    const focused = document.activeElement;
    if (!focused || focused === document.body) return;
    if (trackRef.current?.contains(focused)) {
      const link = trackRef.current.children[pos]?.querySelector("a");
      if (link && link !== focused) link.focus({ preventScroll: true });
    } else if (thumbsRef.current?.contains(focused)) {
      const button = thumbsRef.current.children[total + base + current]?.querySelector("button");
      if (button && button !== focused) button.focus({ preventScroll: true });
    }
  }, [pos, current, total, base]);

  // 「動きを減らす」設定なら、動きのアニメーションを付けない
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // 自動で進めてよい端末か、スライドが見えているか
  useEffect(() => {
    const query = window.matchMedia(AUTO_QUERY);
    const onDevice = () => setAutoDevice(query.matches);
    const onVisibility = () => setTabHidden(document.hidden);
    onDevice();
    onVisibility();
    query.addEventListener("change", onDevice);
    document.addEventListener("visibilitychange", onVisibility);
    // 窓の低いノートパソコンでも、開いてすぐ動くよう、4 分の 1 見えていればよい
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1].isIntersecting), { threshold: 0.25 });
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => {
      query.removeEventListener("change", onDevice);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
  }, []);

  // 見えないまま位置を移す（アニメーションを切って移し、次の描画で戻す）
  const jumpTo = useCallback((next: number) => {
    setAnimate(false);
    setPos(next);
    requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
  }, []);

  const goTo = useCallback(
    (target: number, auto = false) => {
      setSlow(auto);
      if (reduceMotion) {
        // アニメーションが無いので、本物の組の中の同じ画像へそのまま移す
        setPos(base + (((target % total) + total) % total));
        return;
      }
      if (target < EDGE_ITEMS || target > last - EDGE_ITEMS) {
        // 連打で端に近づいたときは、先に真ん中の側へ 1 組ぶん戻してから動かす（端では、広い画面で隣にのぞく画像が足りなくなるため）
        const shift = target < EDGE_ITEMS ? total : -total;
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
    [base, last, pos, reduceMotion, total],
  );

  // 自動で次へ。手で動かすと pos が変わるので、数え直しになる（動かした直後にすぐ進まない）
  const canAuto = autoDevice && !reduceMotion;
  const playing = canAuto && !stopped;
  const running = playing && !hovered && !keyboardInside && onScreen && !tabHidden && !dragged;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => goTo(pos + 1, true), AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [goTo, pos, running]);

  // トラックパッドの横送り（2 本指）でも、スマホのスワイプと同じように 1 回で 1 枚めくる。
  // 横の動きだけを受け取り（ブラウザの「前のページに戻る」も止める）、縦の動きはページのスクロールに任せる
  const stepBy = useRef<(moved: number) => void>(() => {});
  useEffect(() => {
    stepBy.current = (moved) => goTo(pos + moved);
  }, [goTo, pos]);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let sum = 0; // 今の送りで横に動いた量
    let done = 0; // 今の送りで、もうめくった向き（0 はまだ）
    let doneAt = 0;
    let lastAt = 0;
    let weakest = Infinity; // めくって 400ms たってから、いちばん弱まったときの量
    let stronger = 0; // それより、はっきり強い知らせが続いた回数
    const onWheel = (event: WheelEvent) => {
      // ctrlKey はピンチでの拡大
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const dx = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaX : event.deltaX * WHEEL_STEP_PX;
      const size = Math.abs(dx);
      const now = event.timeStamp;
      const fresh = now - lastAt > WHEEL_IDLE_MS;
      const turned = sum !== 0 && Math.sign(dx) !== Math.sign(sum);
      if (done !== 0 && now - doneAt > WHEEL_REPUSH_MS) {
        stronger = size > Math.max(weakest, 3) * WHEEL_REPUSH_RATIO ? stronger + 1 : 0;
        weakest = Math.min(weakest, size);
      }
      if (fresh || turned || stronger >= WHEEL_REPUSH_COUNT) {
        sum = 0;
        done = 0;
        weakest = Infinity;
        stronger = 0;
      }
      sum += dx;
      lastAt = now;
      if (done === 0 && Math.abs(sum) >= WHEEL_STEP_PX) {
        done = Math.sign(sum);
        doneAt = now;
        stepBy.current(done);
      }
    };
    section.addEventListener("wheel", onWheel, { passive: false });
    return () => section.removeEventListener("wheel", onWheel);
  }, []);

  // 動き終わって複製の組にいたら、真ん中の組の同じ画像へ見えないまま戻す
  function handleTransitionEnd(event: React.TransitionEvent) {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (pos < base || pos >= base + total) jumpTo(base + current);
  }

  // 1 枚ぶんの移動量（px）。スワイプの判定に使う
  function measureStep(track: HTMLElement | null) {
    const items = track?.children;
    if (!items || items.length < 2) return 0;
    return (items[1] as HTMLElement).offsetLeft - (items[0] as HTMLElement).offsetLeft;
  }

  function handlePointerDown(event: React.PointerEvent, row: Row) {
    // 2 本目の指は無視する（流している途中で触れても、1 本目の動きを最後まで続ける）
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    // 前の「離した」が届いていなければ、先に元の 1 枚へ戻す
    cancelDrag();
    drag.current = { row, id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), axis: null };
    suppressClick.current = false;
  }

  function handlePointerMove(event: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    if (event.pointerType !== "touch" && event.buttons === 0) {
      // 「離した」が届かないまま、マウスのボタンやペンが離れていた（列の外で離した・右クリックのメニューが開いたなど）
      cancelDrag();
      return;
    }
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.axis) {
      if (Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
      // 縦に動かしたときはページのスクロールに任せる
      if (Math.abs(dy) >= Math.abs(dx)) {
        drag.current = null;
        return;
      }
      d.axis = "x";
      event.currentTarget.setPointerCapture(event.pointerId);
      setAnimate(false);
      suppressClick.current = true;
    }
    setDragged({ row: d.row, x: dx });
  }

  // 流すのをやめて、元の 1 枚を真ん中に戻す（どこでやめても、列がずれたまま止まらないようにする）
  function cancelDrag() {
    const d = drag.current;
    drag.current = null;
    if (d?.axis !== "x") return;
    settle(0);
  }

  // 指の分のずれを消し、moved 枚だけ動かす
  function settle(moved: number) {
    setDragged(null);
    goTo(pos + moved);
    // クリックが起きなかったときに、次のキーボード操作を止めないよう戻しておく
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }

  // 端末の都合で途中で取り消されたとき。流し始めに中の画像から列へ受け持ちを移したときの知らせは、列自身のものではないので数えない
  function handleInterrupted(event: React.PointerEvent) {
    if (event.type === "lostpointercapture" && event.target !== event.currentTarget) return;
    if (drag.current?.id === event.pointerId) cancelDrag();
  }

  function finishDrag(event: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (d.axis !== "x") return;
    const dx = event.clientX - d.x;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - d.t);
    // どれだけ流しても、1 回で進むのは 1 枚（見本と同じ）
    const far = d.row === "main" ? measureStep(trackRef.current) * SWIPE_RATIO : measureStep(thumbsRef.current) * THUMB_SWIPE_RATIO;
    const swiped = Math.abs(dx) > far || (speed > FLICK_SPEED && Math.abs(dx) > 20);
    settle(swiped ? (dx < 0 ? 1 : -1) : 0);
  }

  // スワイプの直後のクリックで、リンクに飛んだり小窓を押したことになったりしないようにする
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
  // --w は 1 枚の幅、--g は間。% は列の幅（＝画面の幅）に対する割合。k 番目を真ん中に置く
  const rowStyle = (row: Row, k: number) => ({
    transform: `translateX(calc(50% - var(--w) / 2 - ${k} * (var(--w) + var(--g)) + ${dragged?.row === row ? dragged.x : 0}px))`,
  });
  const rowHandlers = (row: Row) => ({
    onPointerDown: (event: React.PointerEvent) => handlePointerDown(event, row),
    onPointerMove: handlePointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: handleInterrupted,
    onLostPointerCapture: handleInterrupted,
    onClickCapture: handleClickCapture,
  });
  const rowMotion = !moving ? "" : slow ? "transition-transform duration-[800ms] ease-[cubic-bezier(0.77,0,0.175,1)]" : "transition-transform duration-500 ease-out";
  // 自動で進むのを止める場所（画像・小窓・矢印）。止めるボタンには付けない（マウスでもキーボードでも、押したあと動き出したことがその場で分かるように）
  const holdHandlers = {
    onPointerEnter: () => setHovered(true),
    onPointerLeave: () => setHovered(false),
    onFocus: (event: React.FocusEvent) => setKeyboardInside(event.target.matches(":focus-visible")),
    onBlur: () => setKeyboardInside(false),
  };
  // 深い青に変わるのは、マウスを乗せたときだけ（指で押したあとに色が残らないように）
  const arrowClass =
    "absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-card text-navy shadow-md transition-colors [@media(hover:hover)]:hover:bg-navy [@media(hover:hover)]:hover:text-card focus-visible:outline-[3px] focus-visible:-outline-offset-[6px] focus-visible:outline-current md:flex";

  return (
    // 地は淡い面（2026-12-23 紺の帯をやめた。docs/decisions/0026。並びと動きは変えていない）。画像の上のフォーカスの印は、明るい写真でも暗い写真でも見えるよう、深い青と白の二重の線にする
    <section ref={sectionRef} aria-roledescription="carousel" aria-label={label} className="relative border-y border-line bg-paper py-5 md:py-8" onKeyDown={handleKeyDown}>
      <div className="relative overflow-clip">
        {/* 自動で進むのを止める・始める（真ん中の画像の右上。自動で進む端末だけ） */}
        {canAuto && (
          <button
            type="button"
            onClick={() => setStopped(!stopped)}
            // このボタンの上では、左右の矢印キーでめくらない（自動で進んでいる間は読み上げを黙らせているので、めくっても伝わらないため）
            onKeyDown={(event) => event.stopPropagation()}
            aria-label={stopped ? t.play : t.pause}
            title={stopped ? t.play : t.pause}
            className="absolute left-[calc(50%+257px)] top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-card text-navy shadow-md transition-colors hover:bg-navy hover:text-card focus-visible:outline-[3px] focus-visible:-outline-offset-[6px] focus-visible:outline-current"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
              {stopped ? <path d="M3 1v12l10-6z" /> : <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" />}
            </svg>
          </button>
        )}
        <div
          ref={trackRef}
          className={`flex touch-pan-y select-none gap-[var(--g)] [--g:10px] [--w:min(68.5%,333px)] md:[--g:20px] md:[--w:626px] ${dragged ? "cursor-grabbing" : ""} ${rowMotion}`}
          style={rowStyle("main", pos)}
          onTransitionEnd={handleTransitionEnd}
          {...rowHandlers("main")}
          {...holdHandlers}
        >
          {loop.map((slide, k) => {
            const i = k % total;
            const image = slide.image;
            const active = k === pos;
            const real = k >= base && k < base + total;
            return (
              <div
                key={k}
                role={real ? "group" : undefined}
                aria-roledescription={real ? "slide" : undefined}
                aria-label={real ? t.slideOf(i + 1, total) : undefined}
                aria-hidden={active ? undefined : true}
                className="relative w-[var(--w)] shrink-0"
              >
                <SlideLink
                  href={slide.href}
                  staticPage={slide.staticPage}
                  draggable={false}
                  tabIndex={active ? undefined : -1}
                  onClick={(event) => {
                    // 端からのぞく画像を押したら、その画像を真ん中へ持ってくる
                    if (!active) {
                      event.preventDefault();
                      goTo(k);
                    }
                  }}
                  // 真ん中の画像は、つかんで引けることをマウスの形で伝える（ボタンの上と、押すと真ん中に来る左右の画像は、押せる形のまま）
                  className={`${active ? "cursor-grab active:cursor-grabbing" : ""} group relative block overflow-hidden rounded-tag bg-ink focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-navy focus-visible:after:absolute focus-visible:after:inset-1 focus-visible:after:rounded-sm focus-visible:after:border-2 focus-visible:after:border-card`}
                >
                  <picture>
                    {image.srcMobile && <source media="(max-width: 767px)" srcSet={withBasePath(image.srcMobile)} />}
                    {/* 静的書き出しのため next/image の最適化は使えない */}
                    <img
                      src={withBasePath(image.src)}
                      width={image.width}
                      height={image.height}
                      alt={real ? slide.alt : ""}
                      draggable={false}
                      loading={priority && k >= base - 1 && k <= base + 1 ? "eager" : "lazy"}
                      fetchPriority={priority && k === base ? "high" : "auto"}
                      decoding="async"
                      style={image.focus ? { objectPosition: image.focus } : undefined}
                      className="aspect-square w-full object-cover md:aspect-video"
                    />
                  </picture>
                  {/* 文字を読みやすくするための暗いグラデーション。スマホは見出しが3行になることがあるので画像の上まで伸ばし、パソコンは下側だけ */}
                  <div className="absolute inset-x-0 bottom-0 h-full bg-gradient-to-t from-ink/90 via-ink/60 to-transparent md:h-2/3 md:via-ink/45" aria-hidden="true" />
                  <div className="absolute inset-x-0 bottom-0 px-4 pb-4 text-white md:px-7 md:pb-6">
                    <p className="text-balance [overflow-wrap:anywhere] [word-break:keep-all] font-brand text-[21px] leading-tight md:text-[30px]">{slide.title}</p>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-white/90 md:text-sm">{slide.catchCopy}</p>
                    <span className="mt-3 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-card px-4 py-2 text-[12px] font-semibold text-navy transition-colors group-hover:bg-paper md:mt-4 md:px-5 md:text-[13px]">
                      {slide.cta}
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </SlideLink>
              </div>
            );
          })}
        </div>

        {/* 左右の矢印（パソコン幅だけ）。画面の端ではなく、真ん中の画像の左右のふちに置く（広い画面でも、見ている画像のすぐ横で押せる） */}
        <button
          type="button"
          onClick={() => goTo(pos - 1)}
          aria-label={t.prev}
          {...holdHandlers}
          className={`${arrowClass} left-[calc(50%-351px)]`}
        >
          <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor" className="-ml-0.5">
            <path d="M1 9 15 1v16z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => goTo(pos + 1)}
          aria-label={t.next}
          {...holdHandlers}
          className={`${arrowClass} left-[calc(50%+295px)]`}
        >
          <svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18" fill="currentColor" className="ml-0.5">
            <path d="M15 9 1 1v16z" />
          </svg>
        </button>
      </div>

      {/* サービスの小窓。大きな画像と同じ動きで流れ、今の 1 枚がいつも真ん中に来る（1 列。端は切れて続きが見える） */}
      <div className="mt-2.5 overflow-clip md:mt-7">
        <ul
          ref={thumbsRef}
          className={`flex touch-pan-y select-none gap-[var(--g)] [--g:10px] [--w:75px] md:[--g:20px] md:[--w:176px] ${dragged ? "cursor-grabbing" : ""} ${rowMotion}`}
          style={rowStyle("thumbs", thumbPos)}
          {...rowHandlers("thumbs")}
          {...holdHandlers}
        >
          {thumbLoop.map((slide, k) => {
            const i = k % total;
            const real = k >= base + total && k < base + total * 2;
            const name = slide.thumbName;
            return (
              <li key={k} className="w-[var(--w)] shrink-0" aria-hidden={real ? undefined : true}>
                <button
                  type="button"
                  // Tab で止まるのは今の 1 枚だけ（画面の外の小窓にフォーカスが行かないように）。ほかへは左右の矢印キーで移る
                  tabIndex={real && i === current ? 0 : -1}
                  onClick={() => goTo(k - total)}
                  aria-label={`${name} ${t.goTo(i + 1, slide.title)}`}
                  aria-current={real && i === current ? "true" : undefined}
                  className="group block w-full rounded-tag pb-1.5 text-center focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-navy"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                  <img
                    src={withBasePath(slide.thumbSrc)}
                    width={heroThumbSize.width}
                    height={heroThumbSize.height}
                    alt=""
                    draggable={false}
                    decoding="async"
                    className="aspect-square w-full rounded-tag object-cover transition-opacity group-hover:opacity-85 md:aspect-video"
                  />
                  {/* 長い言語の名前は、小窓より左右に 4px ずつはみ出してよい（間は 10px） */}
                  <span className={`-mx-1 mt-1.5 block whitespace-nowrap text-[11px] leading-tight md:text-[13px] ${k === thumbPos ? "font-bold text-navy" : "text-muted"}`}>{name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 切り替えたら、今の画像を読み上げる（自動で進んでいる間は、数秒ごとに割り込まないよう黙る） */}
      <p className="sr-only" aria-live={running ? "off" : "polite"} aria-atomic="true">
        {t.slideOf(current + 1, total)}: {slides[current].title}
      </p>
    </section>
  );
}
