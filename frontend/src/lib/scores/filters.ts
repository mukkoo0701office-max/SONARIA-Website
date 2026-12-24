// 楽譜検索の条件（トップページと楽譜検索ページで共通）。検索欄の中身との行き来は lib/scores/searchBox.ts。
// URL のクエリ名: q / topic / players / inst / fmt / genre / kind / sheet / composer / work / era / sort / page
// work は作品 ID（slug）。入力補完で作品番号まで選んだときに付く（文字列の部分一致ではなく ID で 1 作品に絞る）
// kind は曲種（バラード・ヴァイオリン協奏曲など。lib/scores/forms.ts）。form は旧形式の genre の別名なので使わない

import { eras, formations, genres, instruments, type Era, type Formation, type Genre, type Instrument, type WorkSummary } from "@/data/works";
import { matchesTopic, topicIds, type TopicId } from "@/data/scores/topics";
import { detectForm, formIds, formSearchWords } from "@/lib/scores/forms";
import { matchesTokens, searchNorm, searchTokens } from "@/lib/scores/searchNorm";
import { matchesPlayers, matchesSheet, playersFilters, sheetFilters, type PlayersFilter, type SheetFilter } from "@/lib/scores/sheetType";

// 2026-12-19 運営者の指示: 「PDF数」の並びは使わないので外し、最初は作曲家順にする
export type SortKey = "composer" | "title";
export const sortValues: readonly SortKey[] = ["composer", "title"];

export type ScoreFilters = {
  q: string;
  topic: "all" | TopicId; // 編成から選ぶ入口（data/scores/topics.ts）
  players: PlayersFilter;
  inst: "all" | Instrument;
  fmt: "all" | Formation;
  genre: "all" | Genre;
  kind: string; // "all" または曲種 ID
  sheet: SheetFilter;
  composer: string; // "all" または作曲家 ID
  work: string; // "" または作品 ID（slug）
  era: "all" | Era;
  sort: SortKey;
  page: number;
};
export type FacetKey = "topic" | "players" | "inst" | "fmt" | "genre" | "kind" | "sheet" | "composer" | "era";

export const initialFilters: ScoreFilters = { q: "", topic: "all", players: "all", inst: "all", fmt: "all", genre: "all", kind: "all", sheet: "all", composer: "all", work: "", era: "all", sort: "composer", page: 1 };

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

// URL のクエリから検索条件を復元する（共有・戻る操作のため）。不正な値は初期値に戻す。
// 旧形式のリンク（ensemble / form）も、対応する新しい条件に読み替える
export function filtersFromSearch(search: string): ScoreFilters {
  const params = new URLSearchParams(search);
  const page = Number(params.get("page"));
  const legacyFmt: Record<string, Formation> = { piano: "piano", orchestra: "solo-orchestra" };
  return {
    q: params.get("q") ?? "",
    topic: pick<"all" | TopicId>(params.get("topic"), ["all", ...topicIds], "all"),
    players: pick<PlayersFilter>(params.get("players"), playersFilters, "all"),
    inst: pick<"all" | Instrument>(params.get("inst"), ["all", ...instruments], "all"),
    fmt: pick<"all" | Formation>(params.get("fmt") ?? legacyFmt[params.get("ensemble") ?? ""] ?? null, ["all", ...formations], "all"),
    genre: pick<"all" | Genre>(params.get("genre") ?? params.get("form"), ["all", ...genres], "all"),
    kind: pick<string>(params.get("kind"), ["all", ...formIds], "all"),
    sheet: pick<SheetFilter>(params.get("sheet"), sheetFilters, "all"),
    composer: /^[a-z0-9-]{1,60}$/.test(params.get("composer") ?? "") ? (params.get("composer") as string) : "all",
    work: /^[a-z0-9-]{1,100}$/.test(params.get("work") ?? "") ? (params.get("work") as string) : "",
    era: pick<"all" | Era>(params.get("era"), ["all", ...eras], "all"),
    sort: pick<SortKey>(params.get("sort"), sortValues, "composer"),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

// 初期値と同じ項目はクエリに書かない（URL を短く保つ）
export function filtersToSearch(filters: Partial<ScoreFilters>): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(initialFilters) as (keyof ScoreFilters)[]) {
    const v = filters[key];
    if (v === undefined) continue;
    if (key === "q" ? String(v).trim() !== "" : v !== initialFilters[key]) params.set(key, key === "q" ? String(v).trim() : String(v));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** いまの URL のクエリに検索条件を書き込む。検索と関係ない項目（トップに付く計測用の utm_… など）はそのまま残す */
export function mergeSearch(current: string, f: ScoreFilters): string {
  const params = new URLSearchParams(current);
  // ensemble・form は旧形式の名前。読み替えた後は新しい名前で書く
  for (const key of [...Object.keys(initialFilters), "ensemble", "form"]) params.delete(key);
  new URLSearchParams(filtersToSearch(f)).forEach((v, k) => params.set(k, v));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** 条件が 1 つでもあるか（並び・ページは条件に数えない） */
export const hasConditions = (f: ScoreFilters): boolean => filtersToSearch({ ...f, sort: initialFilters.sort, page: 1 }) !== "";

/** キーワードと各絞り込みの AND 条件。skip に指定した絞り込みは無視する（選択肢ごとの件数を数えるため） */
export function matchesFilters(w: WorkSummary, f: ScoreFilters, skip?: FacetKey, loose = false): boolean {
  // キーワードは空白で区切った語をすべて含むもの（AND）。ひらがな・ヴ・記号・作品番号の書き方の違いはそろえて比べる。
  // loose のときは、どれか1語でも含めば当たりにする（looseMode が決める。2026-12-13 運営者の指示）
  const tokens = searchTokens(f.q);
  if (tokens.length) {
    const text = normTextOf(w);
    if (loose ? !tokens.some((tk) => text.includes(tk)) : !matchesTokens(text, tokens)) return false;
  }
  if (skip !== "topic" && f.topic !== "all" && !matchesTopic(w, formOf(w), f.topic)) return false;
  if (skip !== "players" && !matchesPlayers(w.players, f.players)) return false;
  if (skip !== "inst" && f.inst !== "all" && !w.instruments.includes(f.inst)) return false;
  if (skip !== "fmt" && f.fmt !== "all" && !(w.formations ?? [w.formation]).includes(f.fmt)) return false;
  if (skip !== "genre" && f.genre !== "all" && w.genre !== f.genre) return false;
  if (skip !== "kind" && f.kind !== "all" && formOf(w) !== f.kind) return false;
  if (skip !== "sheet" && !matchesSheet(w.sheet, f.sheet)) return false;
  if (skip !== "composer" && f.composer !== "all" && w.composerId !== f.composer) return false;
  if (f.work && w.slug !== f.work) return false;
  if (skip !== "era" && f.era !== "all" && w.era !== f.era) return false;
  return true;
}

/** 作品の曲種（データに無ければ曲名から判定） */
export const formOf = (w: Pick<WorkSummary, "form" | "title">): string | undefined => w.form ?? detectForm(w.title);

// 比べる文字列は作品ごとに一度だけ作る（件数の計算で何度も呼ばれるため）
const normCache = new WeakMap<object, string>();
export function normTextOf(w: Pick<WorkSummary, "title" | "composer" | "searchText" | "form">): string {
  let v = normCache.get(w);
  if (v === undefined) {
    const f = formOf(w);
    const formWords = f ? formSearchWords(f) : "";
    v = searchNorm([w.title.ja, w.title.en, w.composer.ja, w.composer.en, w.searchText ?? "", formWords].join(" "));
    normCache.set(w, v);
  }
  return v;
}

/** ある絞り込みの各選択肢の件数（その絞り込み以外の条件をすべて適用した件数） */
/** すべての語に当たる作品が1つも無く、2語以上打っているときは「1語でも当たれば」で探す（トップと検索ページで共通。件数がずれないように） */
export function looseMode(works: readonly WorkSummary[], f: ScoreFilters): boolean {
  if (searchTokens(f.q).length < 2) return false;
  return !works.some((w) => matchesFilters(w, f));
}

/** 当たった語の数（loose のときの並べ替え用） */
export function hitCount(w: WorkSummary, q: string): number {
  const text = normTextOf(w);
  return searchTokens(q).filter((tk) => text.includes(tk)).length;
}

export function countBy(works: readonly WorkSummary[], f: ScoreFilters, facet: FacetKey, keyOf: (w: WorkSummary) => readonly string[], loose = false): Map<string, number> {
  const out = new Map<string, number>();
  for (const w of works) {
    if (!matchesFilters(w, f, facet, loose)) continue;
    for (const k of keyOf(w)) out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

/** 演奏人数の選択肢のキー（5 人以上は "5"） */
export const playersKey = (w: WorkSummary): readonly string[] => [String(Math.min(w.players, 5))];

/** 譜面の種類の選択肢のキー（両方ある作品はスコア・パート譜・両方ありのすべてに数える） */
export const sheetKeys = (w: WorkSummary): readonly string[] => (w.sheet === "both" ? ["score", "parts", "both"] : w.sheet ? [w.sheet] : []);
