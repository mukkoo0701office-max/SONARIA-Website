"use client";

// 一覧のカードを左右に払って整理する（Gmail・iOS メールと同じ操作）。
// 指での操作だけに反応する。払うのは近道で、同じことは「選択」や詳細画面からもできる（キーボード・読み上げでも操作できる）
import { useRef, useState } from "react";

export type SwipeAction = { label: string; tone: "navy" | "danger"; run: () => void };

const TRIGGER = 96; // これ以上動かして離したら実行
const LOCK = 10; // 動き始めの向き（横か縦か）を決める距離

export default function SwipeRow({ left, right, children }: { left?: SwipeAction; right?: SwipeAction; children: React.ReactNode }) {
  // right: 右へ払ったとき（左側に出る）、left: 左へ払ったとき（右側に出る）
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | -1 | 1>(0);
  const st = useRef<{ x: number; y: number; id: number; axis: "x" | "y" | null; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  if (!left && !right) return <>{children}</>;

  const clamp = (v: number) => (v > 0 && !right ? 0 : v < 0 && !left ? 0 : v);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || leaving) return;
    st.current = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s || s.id !== e.pointerId) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (!s.axis) {
      if (Math.abs(mx) < LOCK && Math.abs(my) < LOCK) return;
      s.axis = Math.abs(mx) > Math.abs(my) ? "x" : "y";
      if (s.axis === "x") {
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          // 取れなくても動かせる（指が外れたら元に戻るだけ）
        }
      }
    }
    if (s.axis !== "x") return;
    s.moved = true;
    setDx(clamp(mx));
  };
  const onPointerUp = () => {
    const s = st.current;
    st.current = null;
    if (!s?.moved) return;
    suppressClick.current = true;
    const w = box.current?.offsetWidth ?? 320;
    if (dx >= TRIGGER && right) {
      setLeaving(1);
      setDx(w);
      window.setTimeout(() => right.run(), 180);
      window.setTimeout(reset, 2500);
    } else if (dx <= -TRIGGER && left) {
      setLeaving(-1);
      setDx(-w);
      window.setTimeout(() => left.run(), 180);
      window.setTimeout(reset, 2500);
    } else setDx(0);
  };
  // 処理できずに一覧に残ったとき（通信の失敗など）は元の位置に戻す
  const reset = () => {
    setLeaving(0);
    setDx(0);
  };
  const onPointerCancel = () => {
    st.current = null;
    setDx(0);
  };

  const act = dx > 0 ? right : dx < 0 ? left : undefined;
  const armed = Math.abs(dx) >= TRIGGER;
  const bg = act?.tone === "danger" ? "bg-[#b42318]" : "bg-navy";
  return (
    <div ref={box} className="relative overflow-hidden rounded-card">
      {act && (
        <div aria-hidden="true" className={`absolute inset-0 flex items-center px-5 text-[14px] font-bold text-white ${bg} ${dx > 0 ? "justify-start" : "justify-end"}`}>
          <span className={`transition-transform duration-150 ${armed ? "scale-110" : "opacity-80"}`}>{act.label}</span>
        </div>
      )}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClickCapture={(e) => {
          // 払った直後の「タップ」で詳細が開かないようにする
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: st.current ? "none" : "transform 0.18s ease-out", touchAction: "pan-y" }}
        className="relative"
      >
        {children}
      </div>
    </div>
  );
}
