// 楽譜検索の入力補完: 作曲家から入らなくても、編成・楽器・種類・時代・人数から絞れるようにする（2026-12-05 運営者の指示）。
// 検索欄に「弦楽四重奏」「ヴィオラ」「バロック」「トリオ」などと打つと、その条件を候補に出し、選ぶと検索欄の中にチップで並ぶ。
// 画面に依存しない純粋な関数にしてテストする。表示名は辞書（scores.*Options）から受け取り、よく使う別名をここで足す。
// 2026-12-24: 編成から選ぶ入口（topic）と譜面の種類（sheet）も足した。下の絞り込みをやめ、選んだ条件はすべて検索欄に並ぶ（docs/decisions/0032）。
import { eras, formations, genres, instruments, type Era, type Formation, type Genre, type Instrument } from "@/data/works";
import type { Dictionary } from "@/data/dictionaries/types";
import { matchesTopic, plainTopicName, topicIds, topicOfFormation, topicSynonyms, type TopicId } from "@/data/scores/topics";
import { detectForm } from "./forms";
import { matchesPlayers, matchesSheet, playerCounts, sheetKinds, type PlayersFilter, type SheetFilter, type SheetType } from "./sheetType";
import { searchNorm, searchTokens } from "./searchNorm";
import { matchesOneLetter, oneLetterOf } from "./suggest";

/** 検索欄で選んだ絞り込み（作曲家・曲種・作品以外） */
export type FacetSel = { topic?: TopicId; fmt?: Formation; inst?: Instrument; genre?: Genre; era?: Era; players?: Exclude<PlayersFilter, "all">; sheet?: Exclude<SheetFilter, "all"> };
export type FacetKind = keyof FacetSel;
export const facetKinds: readonly FacetKind[] = ["topic", "fmt", "inst", "genre", "era", "players", "sheet"];

export type FacetWork = { formation: Formation; formations?: readonly Formation[]; instruments: readonly Instrument[]; genre: Genre; era: Era; players: number; title?: { ja: string; en: string }; form?: string; sheet?: SheetType | null };

export type FacetLabels = {
  topic: Record<TopicId, string>;
  fmt: Record<Formation, string>;
  inst: Record<Instrument, string>;
  genre: Record<Genre, string>;
  era: Record<Era, string>;
  players: Record<Exclude<PlayersFilter, "all">, string>;
  sheet: Record<Exclude<SheetFilter, "all">, string>;
};

/** 辞書から、条件ごとの表示名をまとめる */
export function facetLabelsOf(t: Dictionary["scores"]): FacetLabels {
  const topic = Object.fromEntries(topicIds.map((id) => [id, plainTopicName(t.topicOptions[id])])) as Record<TopicId, string>;
  return { topic, fmt: t.formationOptions, inst: t.instrumentOptions, genre: t.genreOptions, era: t.eraOptions, players: t.playersOptions, sheet: t.sheetOptions };
}

// よく使う別名（表示名のほかに当てる語）。表示名そのものは辞書から入る
const ALIASES: Partial<Record<string, string[]>> = {
  "fmt:solo-string": ["無伴奏", "ソロ", "solo", "unaccompanied"],
  "topic:string-duo": ["duo"],
  "fmt:piano-trio": ["ピアノトリオ"],
  "topic:string-quartet": ["カルテット", "quartet", "sq"],
  "fmt:piano-quartet": ["ピアノカルテット"],
  "fmt:quintet": ["クインテット", "quintet"],
  "fmt:solo-orchestra": ["協奏曲", "コンチェルト", "オーケストラ", "orchestra", "concerto"],
  "inst:violin": ["バイオリン", "vn", "vl", "fiddle"],
  "inst:viola": ["va", "vla"],
  "inst:cello": ["チェロ", "vc", "violoncello", "セロ"],
  "inst:bass": ["ベース", "コントラバス", "double bass", "cb", "kb"],
  "inst:piano": ["pf", "pno"],
  "genre:concerto": ["コンチェルト"],
  "genre:etude": ["エチュード"],
  "genre:piece": ["小品"],
  "era:baroque": ["バロック", "baroque"],
  "era:classical": ["古典", "classical"],
  "era:romantic": ["ロマン", "romantic"],
  "era:modern": ["近代", "現代", "20世紀", "modern"],
  "players:1": ["独奏", "ソロ", "1人", "solo"],
  "players:2": ["二重奏", "デュオ", "duo", "2人"],
  "players:3": ["三重奏", "トリオ", "trio", "3人"],
  "players:4": ["四重奏", "カルテット", "quartet", "4人"],
  "players:5": ["五重奏", "クインテット", "quintet", "5人"],
  "sheet:score": ["スコア", "総譜", "full score"],
  "sheet:parts": ["パート譜", "パート", "parts"],
  "sheet:both": ["スコアとパート譜"],
};

export type FacetOption = { kind: FacetKind; value: string; label: string; count: number };

/** その条件を指す言葉（表示名・別名）。入口は、中身が同じ編成の名前（「弦楽合奏」「ピアノ独奏」など）も含む */
export function facetWords(kind: FacetKind, value: string, labels: FacetLabels): string[] {
  const words = [(labels[kind] as Record<string, string>)[value] ?? value, ...(ALIASES[`${kind}:${value}`] ?? [])];
  return kind === "topic" ? [...topicWords(value as TopicId, labels), ...words.slice(1)] : words;
}
/** 入口の名前と、必ず同じ意味になる言い方 */
export function topicWords(id: TopicId, labels: FacetLabels): string[] {
  const same = (Object.keys(topicOfFormation) as Formation[]).filter((f) => topicOfFormation[f] === id).map((f) => labels.fmt[f]);
  return [labels.topic[id], ...same, ...(topicSynonyms[id] ?? [])];
}

/** 作品がその絞り込みに当てはまるか */
export function matchesFacet(w: FacetWork, kind: FacetKind, value: string): boolean {
  if (kind === "topic") {
    const title = w.title ?? { ja: "", en: "" };
    return matchesTopic({ ...w, title }, w.form ?? detectForm(title), value as TopicId);
  }
  if (kind === "sheet") return matchesSheet(w.sheet, value as SheetFilter);
  if (kind === "fmt") return (w.formations ?? [w.formation]).includes(value as Formation);
  if (kind === "inst") return w.instruments.includes(value as Instrument);
  if (kind === "genre") return w.genre === value;
  if (kind === "era") return w.era === value;
  return matchesPlayers(w.players, value as PlayersFilter);
}
export function matchesFacets(w: FacetWork, sel: FacetSel): boolean {
  return facetKinds.every((k) => !sel[k] || matchesFacet(w, k, sel[k] as string));
}

/** 検索欄から選べる値。「その他」は検索の手がかりにならないので出さない。入口と中身が同じ編成は、入口の方だけを出す */
export function facetValues(kind: FacetKind): readonly string[] {
  if (kind === "topic") return topicIds;
  if (kind === "sheet") return sheetKinds;
  if (kind === "fmt") return formations.filter((v) => v !== "other" && !topicOfFormation[v]);
  if (kind === "inst") return instruments;
  if (kind === "genre") return genres.filter((v) => v !== "other");
  if (kind === "era") return eras;
  return playerCounts;
}

/**
 * 打った文字に当てはまる絞り込みの候補。件数は、すでに選んだ絞り込みにも当てはまる作品の数（0 件は出さない）。
 * 同じ種類の条件をすでに選んでいれば、その種類は出さない。足しても結果が減らない条件（弦楽四重奏を選んだ後の「ヴァイオリン」など）も出さない。
 * 1 文字だけのときは、名前がその文字で始まるものだけ（2026-12-25）
 */
export function facetSuggest(q: string, works: readonly FacetWork[], labels: FacetLabels, chosen: FacetSel = {}, limit = 4): FacetOption[] {
  const tokens = searchTokens(q);
  if (!tokens.length) return [];
  const base = works.filter((w) => matchesFacets(w, chosen));
  const narrowed = Object.keys(chosen).length > 0;
  const letter = oneLetterOf(q);
  const out: (FacetOption & { score: number })[] = [];
  for (const kind of facetKinds) {
    // 編成は入口か「編成」のどちらか 1 つだけ選べる
    if (chosen[kind] || (kind === "fmt" && chosen.topic) || (kind === "topic" && chosen.fmt)) continue;
    for (const value of facetValues(kind)) {
      const label = (labels[kind] as Record<string, string>)[value] ?? value;
      const raw = facetWords(kind, value, labels);
      const words = raw.map(searchNorm).filter(Boolean);
      // すべての語がどれかの名前に含まれる。先頭一致を前に
      if (letter ? !raw.some((w) => matchesOneLetter(w, letter)) : !tokens.every((tk) => words.some((w) => w.includes(tk)))) continue;
      const count = base.filter((w) => matchesFacet(w, kind, value)).length;
      if (!count || (narrowed && count === base.length)) continue;
      const score = words.some((w) => w.startsWith(tokens[0])) ? 0 : 1;
      out.push({ kind, value, label, count, score });
    }
  }
  return out
    .sort((a, b) => a.score - b.score || b.count - a.count)
    .slice(0, limit)
    .map(({ score: _s, ...o }) => o); // eslint-disable-line @typescript-eslint/no-unused-vars
}
