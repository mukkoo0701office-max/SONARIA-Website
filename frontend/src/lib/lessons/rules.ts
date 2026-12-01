// レッスン予約の入力の規則（画面側）。サーバー側は supabase/functions/_shared/lesson.ts（同じ値・同じ判定であることを単体テストで確かめる）
// テストから読めるように、相対 import を持たない

export const LESSON_RULES = {
  maxCandidates: 5,
  maxDaysAhead: 60, // 今日から何日先まで選べるか（[要決定] 運営者の確認待ち。仮に 60 日）
  // レッスン提供時間（2026-12-01 運営者の決定）: 選べる範囲も初期値も 10:00〜22:00
  defaultFrom: "10:00",
  defaultTo: "22:00",
  earliest: "10:00",
  latest: "22:00",
  stepMinutes: 30,
} as const;

export const INSTRUMENTS = ["violin", "viola", "cello", "bass", "piano", "other"] as const;
export type LessonInstrument = (typeof INSTRUMENTS)[number];

/** 照合用の氏名: 全角・半角をそろえ、空白（全角を含む）と中黒を除き、英字は小文字 */
export function nameKey(name: string): string {
  return name.normalize("NFKC").replace(/[\s　・･]/g, "").toLowerCase();
}

/** 照合用の電話番号: 数字だけ。+81（国番号）は先頭の 0 に置き換える。8〜15 桁でなければ null */
export function phoneDigits(phone: string): string | null {
  const s = phone.normalize("NFKC").trim();
  let d = s.replace(/\D/g, "");
  if (/^\+?81/.test(s.replace(/[\s-]/g, "")) && d.startsWith("81")) d = `0${d.slice(2)}`;
  return /^[0-9]{8,15}$/.test(d) ? d : null;
}

/** 電話番号の中 4 桁と一致するか（090-1234-5678 なら 1234。DB の private.phone_middle と同じ） */
export function phoneMatches(digits: string, four: string): boolean {
  return digits.length >= 8 && digits.slice(-8, -4) === four;
}

const TIME = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;
export function toMinutes(t: string): number {
  const m = TIME.exec(t);
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 時間帯の選択肢（10:00〜22:00 の 30 分刻み） */
export function timeOptions(): string[] {
  const out: string[] = [];
  for (let m = toMinutes(LESSON_RULES.earliest); m <= toMinutes(LESSON_RULES.latest); m += LESSON_RULES.stepMinutes) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

export type Candidate = { day: string; from: string; to: string };

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInTokyo(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 希望日時の検査。問題があれば理由のキー、なければ null */
export function checkCandidates(list: unknown, today: string): string | null {
  if (!Array.isArray(list) || list.length < 1) return "no_candidates";
  if (list.length > LESSON_RULES.maxCandidates) return "too_many";
  const last = addDays(today, LESSON_RULES.maxDaysAhead);
  const seen = new Set<string>();
  const step = LESSON_RULES.stepMinutes;
  for (const c of list) {
    if (typeof c !== "object" || c === null) return "invalid";
    const { day, from, to } = c as Record<string, unknown>;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) return "invalid_day";
    if (day < today || day > last) return "out_of_range";
    if (seen.has(day)) return "duplicate_day";
    seen.add(day);
    if (typeof from !== "string" || typeof to !== "string") return "invalid_time";
    const f = toMinutes(from);
    const t = toMinutes(to);
    if (Number.isNaN(f) || Number.isNaN(t) || f % step || t % step) return "invalid_time";
    if (f < toMinutes(LESSON_RULES.earliest) || t > toMinutes(LESSON_RULES.latest) || f >= t) return "invalid_time";
  }
  return null;
}

/** 管理人が選べる開始時刻: レッスン時間が希望時間帯に収まる時刻（15 分刻み） */
export function startOptions(from: string, to: string, minutes: number, stepMinutes = 15): string[] {
  const out: string[] = [];
  const f = toMinutes(from);
  const t = toMinutes(to);
  for (let m = Math.ceil(f / stepMinutes) * stepMinutes; m + minutes <= t; m += stepMinutes) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

