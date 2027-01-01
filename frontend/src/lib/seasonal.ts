// 月替わり・週末・記念日の「遊び心」（2026-12-07 運営者の指示: Google の遊び心のように、月ごとに見た目が少し変わり、土日はさらに少し違う）
// - 月ごとに変わるのは、線の上に立つ絵（SeasonalFriend）と差し色。背景の柄は 2027-01-01 に外した（docs/decisions/0045）
// - 日付は見ている人の端末の日付（静的サイトのため、ブラウザで判定する）
// - 記念日は確かな日付だけ: 音楽の記念日（固定日）と、作曲家データに年月日まである誕生日（推測で補わない）

export type SeasonMonth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** 音楽の記念日（毎年同じ日） */
export const musicDays = [
  // フランス発祥の「音楽の日」（Fête de la Musique）。夏至の 6 月 21 日
  { key: "musicDay", month: 6, day: 21 },
  // 国際音楽の日（国際音楽評議会・1975 年制定）
  { key: "internationalMusicDay", month: 10, day: 1 },
] as const;
export type MusicDayKey = (typeof musicDays)[number]["key"];

export type Special =
  | { kind: "musicDay"; key: MusicDayKey }
  | { kind: "birthday"; composerId: string; year: number };

export type SeasonalState = { month: SeasonMonth; weekend: boolean; special: Special | null; dateKey: string };

type BornComposer = { id: string; born?: string | null };

export function seasonalState(date: Date, composers: readonly BornComposer[] = []): SeasonalState {
  const month = (date.getMonth() + 1) as SeasonMonth;
  const day = date.getDate();
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  let special: Special | null = null;
  const md = musicDays.find((d) => d.month === month && d.day === day);
  if (md) special = { kind: "musicDay", key: md.key };
  // 作曲家の誕生日（"1756-01-27" のように年月日まであるものだけ。年だけのデータは使わない）
  const born = composers.find((c) => typeof c.born === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.born) && c.born.slice(5) === `${mm}-${dd}`);
  if (born) special = { kind: "birthday", composerId: born.id, year: Number(born.born!.slice(0, 4)) };
  return { month, weekend, special, dateKey: `${date.getFullYear()}-${mm}-${dd}` };
}

/**
 * 季節の差し色（app/season-colors.css。docs/decisions/0026）。月ごとの飾りと同じ日付で決める。
 * 区切り：春 3〜5 月・夏 6〜8 月・秋 9〜11 月・冬 12〜2 月
 */
export type SeasonTone = "spring" | "summer" | "autumn" | "winter";
export function seasonTone(month: SeasonMonth): SeasonTone {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

/**
 * 季節の差し色を付けるか。2026-12-24 運営者の「はい、季節の色を付ける」で、本番でも付ける（docs/decisions/0026）。
 * 一時的に外すときは、この 1 行を false にする（ふだんの金と淡い青灰に戻る）。
 */
export const seasonColorsOn: boolean = true;

/** その月の「季節のなかま」の絵（public/images/seasonal/01.svg〜12.svg） */
export function seasonalFriendSrc(month: SeasonMonth): string {
  return `/images/seasonal/${String(month).padStart(2, "0")}.svg`;
}

/** 確認用: URL の ?seasonal=2026-04-04 でその日の表示にする（運営者が各月の見た目を確かめるため） */
export function previewDate(search: string): Date | null {
  const m = /[?&]seasonal=(\d{4})-(\d{2})-(\d{2})/.exec(search);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) || d.getMonth() !== Number(m[2]) - 1 ? null : d;
}
