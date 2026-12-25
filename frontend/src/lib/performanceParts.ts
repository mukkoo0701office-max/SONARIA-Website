import type { Work } from "@/data/scores/types";

// 作品ページの演奏動画（YouTube）で「全楽章を通した演奏」を優先するための、作品ごとの目安の長さ（2026-12-26 運営者の指示
// 「全楽章を弾いている動画を優先的に貼る」）。/data/work-videos.json に書き出し、選ぶ側（supabase/functions/_shared/youtube.ts の coverageOf）が読む。
// 画面には出さない。演奏時間そのものではなく「これより短ければ一部の楽章だけ」と見なす下限なので、実際の演奏時間より短めに置く。
//   minSec  全曲とみなす長さの下限
//   itemSec 曲集（6 つの四重奏曲・無伴奏チェロ組曲など）で、その中の 1 曲を通した演奏とみなす長さの下限
// null は、1 つの楽章・小品だけの作品と、通しの演奏がふつう無い教本。動画の長さや楽章の区別をしない

export type PerformanceWhole = { minSec: number; itemSec?: number };

type Input = Pick<Work, "id" | "composerId" | "genre" | "era" | "scoring" | "catalog"> & { title: { en: string } };

/** 1 つの楽章だけの作品（曲種は四重奏曲・協奏曲などだが、分かれた楽章が無い）と、通して弾かない教本 */
const SINGLE = new Set([
  "accolay-violin-concerto-1",
  "schubert-string-quartet-12", // 四重奏断章
  "schubert-string-trio-d471",
  "mendelssohn-string-symphony-10",
  "schradieck-school-of-violin-technics",
  "sevcik-violin-studies",
]);

/** 規則だけでは決まらない作品の下限（分）。[全曲] か [全曲, 曲集の中の 1 曲] */
const MINUTES: Record<string, [number] | [number, number]> = {
  // 1 つの楽章が長い・全曲が長い
  "bartok-violin-concerto-2": [28],
  "beethoven-cello-sonata-1": [20],
  "beethoven-cello-sonata-2": [20],
  "beethoven-cello-sonata-3": [18],
  "beethoven-serenade-op8": [18],
  "beethoven-string-quartet-13": [28],
  "beethoven-string-quartet-15": [30],
  "beethoven-violin-sonata-9": [25],
  "brahms-violin-concerto": [28],
  "chopin-cello-sonata-op65": [22],
  "dohnanyi-serenade-op10": [14],
  "dvorak-cello-concerto": [28],
  "dvorak-serenade-for-strings": [18],
  "haydn-seven-last-words-op51": [35],
  "mozart-divertimento-k563": [28],
  "mozart-piano-sonata-k330": [11],
  "mozart-piano-sonata-k331": [14],
  "mozart-piano-sonata-k332": [11],
  "paganini-violin-concerto-1": [24],
  "schubert-piano-trio-2": [30],
  "schubert-string-quartet-15": [30],
  "schubert-string-quintet": [35],
  "sibelius-violin-concerto": [24],
  "suk-serenade-for-strings": [18],
  "tchaikovsky-piano-trio": [30],
  "tchaikovsky-serenade-for-strings": [18],
  "tchaikovsky-string-quartet-3": [24],
  "tchaikovsky-violin-concerto": [25],
  "wieniawski-violin-concerto-1": [20],
  // 短い
  "haydn-string-quartet-op103": [8], // 2 つの楽章だけ
  "rieding-violin-concerto-op35": [5.5],
  "seitz-student-concerto-2": [6],
  "seitz-student-concerto-5": [6],
  "roussel-string-trio": [10],
  "schubert-string-trio-d581": [13],
  // 性格的な小品を組にした作品（曲種は「小品」「練習曲」）
  "bach-inventions-sinfonias-bwv772-801": [38],
  "brahms-intermezzi-op117": [12],
  "chopin-etudes-op10": [22],
  "chopin-etudes-op25": [24],
  "chopin-nocturnes-op9": [12],
  "chopin-preludes-op28": [30],
  "debussy-deux-arabesques": [6],
  "dont-24-etudes": [35],
  "dvorak-four-romantic-pieces": [10],
  "grieg-two-elegiac-melodies": [6.5],
  "kayser-36-etudes": [40],
  "kreutzer-42-etudes": [50],
  "paganini-24-caprices": [55],
  "rode-24-caprices": [50],
  "sarasate-carmen-fantasy": [8],
  "schubert-impromptus-op142": [25],
  "schubert-impromptus-op90": [20],
  "schubert-moments-musicaux-d780": [18],
  "schumann-carnaval-op9": [20],
  "schumann-kinderszenen-op15": [13],
  "schumann-marchenbilder": [11],
  "schumann-three-romances": [9],
  // 曲集
  "arensky-piano-trios": [40, 14],
  "bach-cello-suites": [94, 12],
  "bach-sonatas-and-partitas": [90, 10],
  "beethoven-duo-violin-cello": [20, 7],
  "faure-cello-sonatas": [34, 15],
  "goltermann-cello-concertos": [80, 12],
  "handel-concerti-grossi-op6": [100, 8],
  "mozart-12-duos-k487": [13],
  "mozart-duos-violin-viola": [26, 12],
  "mozart-preludes-and-fugues-k404a": [35, 5],
  "mozart-violin-duos-op70": [30, 8],
  "popper-cello-concertos": [70, 12],
  "respighi-ancient-airs-and-dances": [38, 13],
  "ysaye-six-sonatas": [50, 5.5],
};

/** モーツァルトのケッヘル番号（ほかの作曲家は大きい数を返し、番号での場合分けに当たらない） */
const kochel = (w: Input): number =>
  w.composerId === "mozart" ? Number(/^\d+/.exec(w.catalog?.find((c) => c.type === "k")?.value ?? "")?.[0] ?? 999) : 999;

/** 1 つの作品（複数の楽章）の下限（分）。曲種・時代・作曲家ごとの、短い方の作品に合わせた値 */
function unitMinutes(w: Input): number | null {
  switch (w.genre) {
    case "symphony":
      return 7; // 収録は弦楽のための交響曲だけ
    case "concerto":
      return w.era === "baroque" ? (w.composerId === "vivaldi" ? 6 : 8) : 16;
    case "chamber":
      if (w.scoring.endsWith("duo")) return 8;
      if (kochel(w) < 180) return 6.5; // 少年時代の四重奏曲（K. 80・155–173）
      if (w.composerId === "mozart") return 15;
      if (w.era === "classical" && w.composerId !== "beethoven") return 10;
      return /^piano-qu/.test(w.scoring) ? 20 : 17;
    case "sonata":
      if (w.era === "baroque") return 5;
      if (/sonatina/i.test(w.title.en)) return 3.5;
      if (w.composerId === "mozart") return w.scoring === "piano" ? 7 : kochel(w) < 100 ? 4.5 : kochel(w) < 306 ? 8.5 : 12; // K. 6–31 は全曲でも 6〜10 分
      return w.era === "classical" || w.composerId === "beethoven" ? 12 : 16;
    case "suite":
      return w.composerId === "mozart" ? 7 : 8;
    default:
      return null; // 小品・変奏曲・練習曲は、上の表に挙げたものだけ
  }
}

const WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, twelve: 12 };

/** 曲名から分かる、曲集に入っている作品の数（「Violin Sonatas Nos. 1–3」→ 3、「12 Concerti Grossi」→ 12）。1 つの作品なら 1 */
export function collectionSize(title: string): number {
  if (!/\b(sonatas|quartets|quintets|trios|duos|concertos|concerti|suites|symphonies|partitas)\b/i.test(title)) return 1;
  const range = /Nos\.\s*(\d+)\s*[–-]\s*(\d+)/i.exec(title);
  if (range) return Math.max(1, Number(range[2]) - Number(range[1]) + 1);
  const list = /Nos\.\s*([\d,\s]+(?:and|&)?\s*\d+)/i.exec(title);
  if (list) return (list[1].match(/\d+/g) ?? []).length;
  const head = /^(\d+|two|three|four|five|six|eight|twelve)\b/i.exec(title)?.[1]?.toLowerCase();
  return head ? (WORDS[head] ?? Number(head)) : 3;
}

export function performanceWhole(w: Input): PerformanceWhole | null {
  if (SINGLE.has(w.id)) return null;
  const sec = (min: number) => Math.round(min * 60);
  const own = MINUTES[w.id];
  if (own) return own.length === 2 ? { minSec: sec(own[0]), itemSec: sec(own[1]) } : { minSec: sec(own[0]) };
  const unit = unitMinutes(w);
  if (unit == null) return null;
  const n = collectionSize(w.title.en);
  // 曲集の全曲は、いちばん長い 1 曲と取り違えないように、1 曲の下限 × 曲数より長めに取る
  return n > 1 ? { minSec: sec(unit * n * 1.3), itemSec: sec(unit) } : { minSec: sec(unit) };
}
