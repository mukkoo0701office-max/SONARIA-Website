// 「自己ベスト」の集計（画面から切り離してテストする。tests/trafficRecords.test.mjs）。
// 数字は GA4 の日ごとの実数（supabase/functions/analytics の totals の daily）だけを使う。足りない日を作らない。
// 注: node のテストから直接読み込むため、型以外の import は書かない

export type DailyTraffic = { date: string; pageviews: number; visitors: number };
export type DayValue = { date: string; value: number };

/** 記録を数え始める日。サイトの公開（2026-12-09）より前に置き、実際の数え始めは「最初に数字のある日」にする */
export const HISTORY_START = "2026-11-01";
/** 関数（analytics の totals）が1回に返す日ごとの行は 400 まで。1回の期間をこの日数までに分ける */
const CHUNK_DAYS = 365;
/** この日数がたまるまでは「新記録」と言わない（1日目は必ず最高になってしまうため） */
export const MIN_DAYS_FOR_NEW = 7;
/** GA4 が集計中の日数（今日と昨日）。この間に出た最高を「新記録」として祝う */
const SETTLING_DAYS = 2;

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const shiftDay = (day: string, n: number) => {
  const d = parse(day);
  return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

/** 数え始めから今日までを、関数の行数の上限に収まる期間に分ける（古い順） */
export function historyWindows(today: string, start: string = HISTORY_START): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (let from = start; from <= today; ) {
    const end = shiftDay(from, CHUNK_DAYS - 1);
    const to = end < today ? end : today;
    out.push({ from, to });
    from = shiftDay(to, 1);
  }
  return out;
}

/** 最初に数字のある日から今日までを、抜けた日を 0 で埋めて並べる（古い順）。数字が1日も無ければ空 */
export function fillDays(daily: readonly DailyTraffic[], today: string): DailyTraffic[] {
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const first = daily
    .filter((d) => d.date <= today && (d.pageviews > 0 || d.visitors > 0))
    .map((d) => d.date)
    .sort()[0];
  if (!first) return [];
  const out: DailyTraffic[] = [];
  for (let day = first; day <= today; day = shiftDay(day, 1)) out.push(byDate.get(day) ?? { date: day, pageviews: 0, visitors: 0 });
  return out;
}

/** いちばん大きい値。同じ値なら先に出した方（並んだだけでは新記録にしない） */
function best(values: readonly DayValue[]): DayValue | null {
  let b: DayValue | null = null;
  for (const v of values) if (v.value > 0 && (!b || v.value > b.value)) b = v;
  return b;
}

export type RecordResult = {
  best: DayValue;
  /** この記録の前の最高（最初の記録なら null） */
  before: DayValue | null;
  /** 今日・昨日に出た、7日分より後の最高 */
  isNew: boolean;
  /** いま（今日・今週）の値 */
  now: number;
  /** 記録まであといくつ（いまが最高なら 0） */
  gap: number;
};

/** 1日の最高記録。days は fillDays の結果（古い順・今日まで） */
export function dayRecord(days: readonly DailyTraffic[], metric: "pageviews" | "visitors"): RecordResult | null {
  const values = days.map((d) => ({ date: d.date, value: d[metric] }));
  const b = best(values);
  if (!b) return null;
  const at = values.findIndex((v) => v.date === b.date);
  const now = values[values.length - 1].value;
  return { best: b, before: best(values.slice(0, at)), isNew: at >= MIN_DAYS_FOR_NEW && at >= values.length - SETTLING_DAYS, now, gap: b.value - now };
}

/** 月曜から始まる週の月曜日 */
export function mondayOf(day: string): string {
  return shiftDay(day, -((parse(day).getDay() + 6) % 7));
}

/** 1週間（月〜日）の PV の最高記録。best.date はその週の月曜。訪問者は日をまたいで重なるので週では出さない */
export function weekRecord(days: readonly DailyTraffic[]): RecordResult | null {
  const sums = new Map<string, number>();
  for (const d of days) {
    const m = mondayOf(d.date);
    sums.set(m, (sums.get(m) ?? 0) + d.pageviews);
  }
  const weeks = [...sums].map(([date, value]) => ({ date, value }));
  const b = best(weeks);
  if (!b) return null;
  const at = weeks.findIndex((w) => w.date === b.date);
  const now = weeks[weeks.length - 1].value;
  // 新記録は今週だけ。最初の週は比べる週が無いので祝わない
  return { best: b, before: best(weeks.slice(0, at)), isNew: at >= 1 && at === weeks.length - 1 && days.length > MIN_DAYS_FOR_NEW, now, gap: b.value - now };
}

/**
 * 型：実績解除（強弱記号バッジ）。1日の訪問者の最高が段に届くと、pp から fff へ順に埋まる。
 * f＝500・ff＝1,000・fff＝3,000 は、運営者の訪問者数の目標（第1段階・第2段階・長期）に合わせた
 */
export const dynamicsLevels = [
  { mark: "pp", at: 10 },
  { mark: "p", at: 50 },
  { mark: "mp", at: 100 },
  { mark: "mf", at: 200 },
  { mark: "f", at: 500 },
  { mark: "ff", at: 1000 },
  { mark: "fff", at: 3000 },
] as const;

export type DynamicsStep = { mark: (typeof dynamicsLevels)[number]["mark"]; at: number; reachedOn: string | null };

/** 強弱記号の段の達成日・次の段・くさび（クレッシェンド）の埋まり具合（0〜1。段は等間隔に並べ、段の間は人数に比例） */
export function dynamicsProgress(days: readonly DailyTraffic[]): { steps: DynamicsStep[]; next: { mark: string; at: number; gap: number } | null; fill: number } {
  const top = days.reduce((a, d) => Math.max(a, d.visitors), 0);
  const steps = dynamicsLevels.map((l) => ({ mark: l.mark, at: l.at, reachedOn: days.find((d) => d.visitors >= l.at)?.date ?? null }));
  const n = dynamicsLevels.length;
  const i = dynamicsLevels.findIndex((l) => top < l.at);
  if (i === -1) return { steps, next: null, fill: 1 };
  const prev = i === 0 ? 0 : dynamicsLevels[i - 1].at;
  const next = dynamicsLevels[i];
  // 段の位置は各マスの中央。最初の段までは半マス分
  const start = i === 0 ? 0 : (i - 0.5) / n;
  const width = i === 0 ? 0.5 / n : 1 / n;
  return { steps, next: { mark: next.mark, at: next.at, gap: next.at - top }, fill: start + width * ((top - prev) / (next.at - prev)) };
}
