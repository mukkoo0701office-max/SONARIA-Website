// 管理人からの日程変更の提案（2026-12-24 運営者の指示）で、候補の日時を選ぶときの計算。
// 並びがそのまま第1候補・第2候補…になる。画面は admin/lessons/OfferPicker.tsx、サーバーの検査は supabase/functions/_shared/lesson.ts の checkOfferOptions。
// 純粋な関数だけを置く（Node の単体テストから直接読む）
import { LESSON_RULES, startOptions, toMinutes } from "./rules";

export type OfferSlot = { day: string; start: string };
export type BusyTime = { startsAt: string; endsAt: string };
export type OfferContext = {
  /** レッスンの長さ（分）。今の予約のまま変えない */
  minutes: number;
  /** 今の予約の日時（同じ日時は候補にできない） */
  current: OfferSlot;
  /** ほかの確定レッスン（重なる時刻は候補にできない） */
  busy: BusyTime[];
  /** 今の時刻（過ぎた時刻は候補にできない） */
  now: number;
};

export const slotStart = (s: OfferSlot) => new Date(`${s.day}T${s.start}:00+09:00`).getTime();
const same = (a: OfferSlot, b: OfferSlot) => a.day === b.day && a.start === b.start;

/** その候補と重なる予定（無ければ空） */
export function clashes<T extends BusyTime>(s: OfferSlot, minutes: number, busy: T[]): T[] {
  const from = slotStart(s);
  const to = from + minutes * 60000;
  return busy.filter((b) => new Date(b.startsAt).getTime() < to && new Date(b.endsAt).getTime() > from);
}

/** その日に選べる開始時刻（15 分刻み。レッスン提供時間の中で、過ぎておらず、今の予約と同じでないもの） */
export function offerStarts(day: string, ctx: OfferContext): string[] {
  return startOptions(LESSON_RULES.earliest, LESSON_RULES.latest, ctx.minutes).filter((start) => slotStart({ day, start }) > ctx.now && !same({ day, start }, ctx.current));
}

/** 日を押したときの最初の時刻: 今のレッスンの開始時刻にいちばん近い、空いている時刻（同じ近さなら遅い方）。
 *  同じ日に候補や今の予約があれば、それと重ならない時刻を先に選ぶ。空きが無ければ null */
export function defaultStart(day: string, picked: OfferSlot[], ctx: OfferContext): string | null {
  const free = offerStarts(day, ctx).filter((start) => clashes({ day, start }, ctx.minutes, ctx.busy).length === 0 && !picked.some((p) => same(p, { day, start })));
  const mine = [...picked, ctx.current].filter((p) => p.day === day).map((p) => toMinutes(p.start));
  const apart = free.filter((start) => mine.every((m) => Math.abs(m - toMinutes(start)) >= ctx.minutes));
  const base = toMinutes(ctx.current.start);
  const dist = (start: string) => Math.abs(toMinutes(start) - base);
  return (apart.length ? apart : free).reduce<string | null>((best, start) => (best === null || dist(start) <= dist(best) ? start : best), null);
}

export type PickResult = { list: OfferSlot[]; notice: "added" | "removed" | "max" | "full" };

/** 候補を 1 つ足す（いちばん下の候補になる） */
export function addSlot(list: OfferSlot[], day: string, ctx: OfferContext): PickResult {
  if (list.length >= LESSON_RULES.maxCandidates) return { list, notice: "max" };
  const start = defaultStart(day, list, ctx);
  return start ? { list: [...list, { day, start }], notice: "added" } : { list, notice: "full" };
}

/** カレンダーの日を押す: 無ければ足し、あればその日の候補を外す（生徒が希望日を選ぶ画面と同じ動き） */
export function toggleDay(list: OfferSlot[], day: string, ctx: OfferContext): PickResult {
  return list.some((p) => p.day === day) ? { list: list.filter((p) => p.day !== day), notice: "removed" } : addSlot(list, day, ctx);
}

/** 順番を 1 つ動かす（-1 で上へ） */
export function moveSlot(list: OfferSlot[], index: number, by: -1 | 1): OfferSlot[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export type SlotProblem = "past" | "same" | "duplicate" | "clash" | null;
/** 送る前の確認: その候補の問題（無ければ null） */
export function slotProblem(list: OfferSlot[], index: number, ctx: OfferContext): SlotProblem {
  const s = list[index];
  if (slotStart(s) <= ctx.now) return "past";
  if (same(s, ctx.current)) return "same";
  if (list.some((p, i) => i !== index && same(p, s))) return "duplicate";
  return clashes(s, ctx.minutes, ctx.busy).length ? "clash" : null;
}

/** カレンダーの日に出す順番の印。1 マスが狭いので、3 件以上は「1〜3」か「1,3,5」の短い形にする */
export function rankMark(ranks: number[]): string {
  if (ranks.length < 3) return ranks.join("・");
  return ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1) ? `${ranks[0]}〜${ranks[ranks.length - 1]}` : ranks.join(",");
}
