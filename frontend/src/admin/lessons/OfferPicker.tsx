"use client";

// 日程変更の候補を選ぶ部品（2026-12-24 運営者の指示）: カレンダーの日を順に押すと、押した順に第1候補、第2候補…になる。
// カレンダーは生徒が希望日を選ぶ画面と同じ部品（DayCalendar）。時刻はサイト共通のホイールで変える。順番の入れ替え・同じ日の別の時間も選べる
// 計算（最初の時刻・重なり・順番）は lib/lessons/offers.ts
import { useEffect, useRef, useState } from "react";
import DayCalendar, { formatDay } from "@/components/lessons/DayCalendar";
import { addSlot, clashes, moveSlot, offerStarts, rankMark, slotProblem, toggleDay, type OfferContext, type OfferSlot, type PickResult } from "@/lib/lessons/offers";
import { LESSON_RULES, toMinutes } from "@/lib/lessons/rules";
import TimeWheel from "../TimeWheel";
import type { lessonAdminCopy } from "./copy";
import type { Booking, OfferedTime } from "./types";

type Copy = ReturnType<typeof lessonAdminCopy>["offer"];
const tokyoDay = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date(iso));
const tokyoHm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const plus = (hm: string, m: number) => {
  const x = toMinutes(hm) + m;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
const small = "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-line bg-card px-3 text-[14px] text-navy hover:bg-subtle disabled:opacity-30";

export default function OfferPicker({
  locale,
  t,
  list,
  onChange,
  ctx,
  others,
  offered,
}: {
  locale: "ja" | "en";
  t: Copy;
  list: OfferSlot[];
  onChange: (next: OfferSlot[]) => void;
  ctx: OfferContext;
  /** ほかの確定レッスン（ctx.busy と同じもの。名前を出すため） */
  others: (Booking & { studentName: string })[];
  /** ほかの生徒に提案中の時間（重なっても提案できるが、知らせる） */
  offered: OfferedTime[];
}) {
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  // 日を押して外した直後だけ、元の並びに戻せる（同じ日の候補はまとめて外れるため）
  const [undo, setUndo] = useState<OfferSlot[] | null>(null);
  // 順番を動かしたら、動かした候補の同じボタンにフォーカスを移す（続けて押せるように。端に着いたら反対のボタンへ）
  const listRef = useRef<HTMLOListElement>(null);
  const moving = useRef<{ to: number; by: -1 | 1 } | null>(null);
  useEffect(() => {
    const m = moving.current;
    if (!m) return;
    moving.current = null;
    const row = listRef.current?.querySelector(`li[data-rank="${m.to + 1}"]`);
    const button = (by: number) => row?.querySelector<HTMLButtonElement>(`button[data-move="${by}"]:not([disabled])`);
    (button(m.by) ?? button(-m.by))?.focus();
  }, [list]);
  const move = (i: number, by: -1 | 1) => {
    moving.current = { to: i + by, by };
    setEditing(null);
    setUndo(null);
    setNotice(t.moved(i + by + 1));
    onChange(moveSlot(list, i, by));
  };
  const busyDays = new Set(others.map((b) => tokyoDay(b.startsAt)));
  const apply = (r: PickResult) => {
    setNotice(t.notices[r.notice]);
    setUndo(r.notice === "removed" ? list : null);
    setEditing(null);
    onChange(r.list);
  };
  const ranksOf = (day: string) => list.flatMap((p, i) => (p.day === day ? [i + 1] : []));

  return (
    <div className="grid gap-4">
      <div>
        <p className="text-[14px] leading-relaxed">{t.lead}</p>
        <div className="mt-1 flex min-h-[44px] flex-wrap items-center gap-x-2 text-[14px] font-semibold tabular-nums">
          <p aria-live="polite">
            {t.selected(list.length, LESSON_RULES.maxCandidates)}
            {notice && <span className="ml-2">{notice}</span>}
          </p>
          {undo && (
            <button type="button" className={small} onClick={() => { onChange(undo); setUndo(null); setNotice(""); setEditing(null); }}>{t.undo}</button>
          )}
        </div>
        <div className="mt-2">
          <DayCalendar
            locale={locale}
            labels={t.calendar}
            startDay={ctx.current.day}
            isOn={(day) => list.some((p) => p.day === day)}
            onPick={(day) => apply(toggleDay(list, day, ctx))}
            mark={(day) => {
              const r = ranksOf(day);
              return { text: rankMark(r), label: r.map(t.rank).join("・") };
            }}
            note={(day) => (day === ctx.current.day ? { text: t.nowMark, label: t.nowLabel } : busyDays.has(day) ? { text: t.busyMark, label: t.busyLabel } : null)}
          />
        </div>
        <p className="mt-1.5 text-[12px] text-muted">{t.legend}</p>
      </div>

      {list.length > 0 && (
        <div>
          <p className="text-[14px] font-semibold">{t.listTitle}</p>
          <p className="mt-0.5 text-[12px] text-muted">{t.listHelp}</p>
          <ol ref={listRef} className="mt-2 grid gap-2">
            {list.map((p, i) => {
              const rank = t.rank(i + 1);
              const problem = slotProblem(list, i, ctx);
              const hit = clashes(p, ctx.minutes, others);
              const also = clashes(p, ctx.minutes, offered);
              const starts = offerStarts(p.day, ctx);
              return (
                <li key={i} data-rank={i + 1} className={`grid gap-2 rounded-control border p-3 ${problem ? "border-[#8a1c1c]" : "border-line"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="rounded-[6px] bg-navy px-2 py-0.5 text-[13px] font-bold text-white">{rank}</span>
                      <span className="text-[16px] font-semibold">{formatDay(p.day, locale)}</span>
                    </p>
                    <span className="flex flex-none gap-1">
                      <button type="button" className={small} disabled={i === 0} data-move="-1" aria-label={t.up(rank)} onClick={() => move(i, -1)}>↑</button>
                      <button type="button" className={small} disabled={i === list.length - 1} data-move="1" aria-label={t.down(rank)} onClick={() => move(i, 1)}>↓</button>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-expanded={editing === i}
                      aria-label={`${t.timeLabel(rank)}: ${p.start}〜${plus(p.start, ctx.minutes)}（${t.change}）`}
                      onClick={() => setEditing(editing === i ? null : i)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-muted bg-card px-3 text-[16px] font-semibold tabular-nums text-ink hover:border-navy"
                    >
                      {p.start}〜{plus(p.start, ctx.minutes)}
                      <span aria-hidden="true" className="text-[12px] font-normal text-navy underline">{t.change}</span>
                    </button>
                    <button type="button" className={small} onClick={() => { setEditing(null); setUndo(null); setNotice(""); onChange(list.filter((_, x) => x !== i)); }}>{t.remove}</button>
                  </div>
                  {editing === i && (
                    <div className="grid justify-items-center gap-2 border-t border-line pt-3">
                      <p id={`offer-start-label-${i}`} className="text-[12px] font-semibold text-muted">{t.timeLabel(rank)}</p>
                      <TimeWheel id={`offer-start-${i}`} labelledBy={`offer-start-label-${i}`} options={starts} value={p.start} onChange={(start) => { setUndo(null); onChange(list.map((x, k) => (k === i ? { ...x, start } : x))); }} />
                      <button type="button" className={small} onClick={() => setEditing(null)}>{t.closeTime}</button>
                    </div>
                  )}
                  {problem && (
                    <p role="alert" className="text-[13px] font-semibold text-[#8a1c1c]">
                      {problem === "clash" ? t.clash(hit.map((o) => `${o.studentName} ${tokyoHm(o.startsAt)}`).join("、")) : t.problems[problem]}
                    </p>
                  )}
                  {!problem && also.length > 0 && <p className="text-[13px] text-muted">{t.otherOffer([...new Set(also.map((o) => o.studentName))].join("、"))}</p>}
                  {list.length < LESSON_RULES.maxCandidates && (
                    <button type="button" className="inline-flex min-h-[44px] items-center justify-self-start text-[14px] text-navy underline" onClick={() => apply(addSlot(list, p.day, ctx))}>
                      {t.addSameDay}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
