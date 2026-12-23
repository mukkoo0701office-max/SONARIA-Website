"use client";

import { withBasePath } from "@/lib/paths";
import { seasonalFriendSrc, type SeasonMonth, type SeasonalState } from "@/lib/seasonal";

// 月替わりの背景模様。ページの背景（白）の上に、ごく薄い季節の模様を敷く。
// - 配色は承認済みのトークン（深い青と、飾りの線の色 accent。ふだんは金）を薄くしたものだけ。文字の読みやすさに影響しない濃さにする
// - 土日は小さな音符が加わる。記念日はゴールドの音符が少し増える
// - 模様のすき間に、その月の「季節のなかま」（雪だるま・パラソルなど）をごく薄く混ぜる（2026-12-23 運営者の指示。docs/decisions/0025）
// - 装飾なので aria-hidden・クリックを通す。動きは付けない（prefers-reduced-motion の配慮が不要な静止画）
const TILE = 200;
const SPOTS = [
  { x: 36, y: 44, r: -12, s: 1 },
  { x: 140, y: 92, r: 18, s: 0.8 },
  { x: 70, y: 158, r: 40, s: 0.65 },
] as const;
const NOTE_SPOTS = [
  { x: 168, y: 24, r: 8 },
  { x: 100, y: 40, r: -10 },
] as const;

// 季節のなかまを置く場所。模様のタイル 2×2 枚ぶんの中に、はす向かいに 2 つ（並びすぎて壁紙のようにうるさくならない数）
const FRIEND_TILE = TILE * 2;
const FRIEND_SPOTS = [
  { x: 128, y: 138 },
  { x: 328, y: 338 },
] as const;
const FRIEND_OPACITY = 0.09; // もとの模様のネイビー（下の navy）と同じ薄さ。文字の後ろに来ても、今までの模様より濃くしない

const navy = "rgb(var(--rgb-navy) / 0.09)";
const gold = "rgb(var(--rgb-accent) / 0.16)";
const goldLine = "rgb(var(--rgb-accent) / 0.28)";

function Motif({ month }: { month: SeasonMonth }) {
  switch (month) {
    case 1: // 梅
      return (
        <g fill={gold} stroke={goldLine} strokeWidth="1">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 7} cy={Math.sin((a * Math.PI) / 180) * 7} r="6" />
          ))}
          <circle r="2.5" fill={goldLine} stroke="none" />
        </g>
      );
    case 2: // 粉雪
      return (
        <g fill={navy}>
          <circle r="3" />
          <circle cx="14" cy="9" r="2" />
          <circle cx="-11" cy="12" r="1.6" />
          <circle cx="6" cy="-13" r="1.4" />
        </g>
      );
    case 3: // 蝶
      return (
        <g fill={gold} stroke={goldLine} strokeWidth="1">
          <ellipse cx="-6" cy="-4" rx="6" ry="8" transform="rotate(-25 -6 -4)" />
          <ellipse cx="6" cy="-4" rx="6" ry="8" transform="rotate(25 6 -4)" />
          <ellipse cx="-4" cy="7" rx="4" ry="5" transform="rotate(20 -4 7)" />
          <ellipse cx="4" cy="7" rx="4" ry="5" transform="rotate(-20 4 7)" />
        </g>
      );
    case 4: // 桜（切れ込みのある花びら）
      return (
        <g fill={gold} stroke={goldLine} strokeWidth="1">
          {[0, 72, 144, 216, 288].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0 0 C-6 -4 -6 -12 -2 -15 L0 -12.5 L2 -15 C6 -12 6 -4 0 0Z" />
          ))}
        </g>
      );
    case 5: // 若葉
      return <path fill="none" stroke={navy} strokeWidth="1.6" d="M-12 10 C-10 -8 6 -14 14 -12 C12 -2 2 12 -12 10Z M-12 10 L6 -6" />;
    case 6: // 雨粒
      return (
        <g fill={navy}>
          <path d="M0 -10 C4 -3 6 1 6 4 A6 6 0 0 1 -6 4 C-6 1 -4 -3 0 -10Z" />
          <path transform="translate(16 12) scale(0.6)" d="M0 -10 C4 -3 6 1 6 4 A6 6 0 0 1 -6 4 C-6 1 -4 -3 0 -10Z" />
        </g>
      );
    case 7: // 青海波
      return (
        <g fill="none" stroke={navy} strokeWidth="1.5">
          <path d="M-18 6 A18 18 0 0 1 18 6" />
          <path d="M-12 6 A12 12 0 0 1 12 6" />
          <path d="M-6 6 A6 6 0 0 1 6 6" />
        </g>
      );
    case 8: // 花火
      return (
        <g stroke={goldLine} strokeWidth="1.4" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => i * 30).map((a) => (
            <line key={a} transform={`rotate(${a})`} x1="0" y1="-6" x2="0" y2="-15" />
          ))}
        </g>
      );
    case 9: // 月見
      return (
        <g>
          <circle r="11" fill={gold} />
          <circle cx="18" cy="-10" r="1.4" fill={goldLine} />
          <circle cx="-17" cy="9" r="1.1" fill={goldLine} />
        </g>
      );
    case 10: // 紅葉
      return <path fill={gold} stroke={goldLine} strokeWidth="1" d="M0 -15 L3 -6 L12 -9 L7 -1 L14 4 L4 5 L5 14 L0 8 L-5 14 L-4 5 L-14 4 L-7 -1 L-12 -9 L-3 -6Z" />;
    case 11: // 銀杏
      return <path fill={gold} stroke={goldLine} strokeWidth="1" d="M0 12 L-12 -6 A15 15 0 0 1 12 -6 Z M0 12 L0 18" />;
    case 12: // 雪の結晶
      return (
        <g stroke={navy} strokeWidth="1.5" strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <line x1="0" y1="-13" x2="0" y2="13" />
              <path fill="none" d="M-4 -12 L0 -8 L4 -12 M-4 12 L0 8 L4 12" />
            </g>
          ))}
        </g>
      );
  }
}

function Note({ fill }: { fill: string }) {
  // 八分音符
  return <path fill={fill} d="M2 -12 L2 4 A4.5 3.5 -20 1 1 0 1.5 L0 -14 C4 -12 8 -10 7 -4 C6 -7 4 -9 2 -9Z" />;
}

export default function SeasonalBackdrop({ state }: { state: SeasonalState }) {
  const { month, weekend, special } = state;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" data-season={month} data-weekend={weekend ? "1" : undefined}>
      <svg width="100%" height="100%">
        <defs>
          <pattern id="sonaria-season" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
            {SPOTS.map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.r}) scale(${p.s})`}>
                <Motif month={month} />
              </g>
            ))}
            {(weekend || special) &&
              NOTE_SPOTS.slice(0, special ? 2 : 1).map((p, i) => (
                <g key={`n${i}`} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`}>
                  <Note fill={special ? goldLine : navy} />
                </g>
              ))}
          </pattern>
          <pattern id="sonaria-season-friend" width={FRIEND_TILE} height={FRIEND_TILE} patternUnits="userSpaceOnUse">
            {FRIEND_SPOTS.map((p) => (
              <image key={p.x} href={withBasePath(seasonalFriendSrc(month))} x={p.x} y={p.y} width="66" height="47" opacity={FRIEND_OPACITY} />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#sonaria-season)" />
        <rect width="100%" height="100%" fill="url(#sonaria-season-friend)" />
      </svg>
    </div>
  );
}
