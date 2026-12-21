// 楽譜検索の入力補完: 作曲家から入らなくても、編成・楽器・種類・時代・人数から絞れるようにする（2026-12-05 運営者の指示）。
// 検索欄に「弦楽四重奏」「ヴィオラ」「バロック」「トリオ」などと打つと、その条件を候補に出し、選ぶと検索欄の中にチップで並ぶ。
// 画面に依存しない純粋な関数にしてテストする。表示名は辞書（scores.*Options）から受け取り、よく使う別名をここで足す。
import { eras, formations, genres, instruments, type Era, type Formation, type Genre, type Instrument } from "@/data/works";
import { matchesPlayers, playerCounts, type PlayersFilter } from "./sheetType";
import { searchNorm, searchTokens } from "./searchNorm";

/** 検索欄で選んだ絞り込み（作曲家・曲種・作品以外） */
export type FacetSel = { fmt?: Formation; inst?: Instrument; genre?: Genre; era?: Era; players?: Exclude<PlayersFilter, "all"> };
export type FacetKind = keyof FacetSel;
export const facetKinds: readonly FacetKind[] = ["fmt", "inst", "genre", "era", "players"];

export type FacetWork = { formation: Formation; formations?: readonly Formation[]; instruments: readonly Instrument[]; genre: Genre; era: Era; players: number };

export type FacetLabels = {
  fmt: Record<Formation, string>;
  inst: Record<Instrument, string>;
  genre: Record<Genre, string>;
  era: Record<Era, string>;
  players: Record<Exclude<PlayersFilter, "all">, string>;
};

// よく使う別名（表示名のほかに当てる語）。表示名そのものは辞書から入る
const ALIASES: Partial<Record<string, string[]>> = {
  "fmt:solo-string": ["無伴奏", "ソロ", "solo", "unaccompanied"],
  "fmt:string-duo": ["弦楽デュオ", "duo"],
  "fmt:string-trio": ["弦楽トリオ", "弦トリ"],
  "fmt:piano-trio": ["ピアノトリオ"],
  "fmt:string-quartet": ["カルテット", "弦カル", "quartet", "sq"],
  "fmt:piano-quartet": ["ピアノカルテット"],
  "fmt:quintet": ["クインテット", "quintet"],
  "fmt:string-orchestra": ["弦楽合奏", "弦オケ", "ストリングオーケストラ", "string orchestra"],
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
};

export type FacetOption = { kind: FacetKind; value: string; label: string; count: number };

/** 作品がその絞り込みに当てはまるか */
export function matchesFacet(w: FacetWork, kind: FacetKind, value: string): boolean {
  if (kind === "fmt") return (w.formations ?? [w.formation]).includes(value as Formation);
  if (kind === "inst") return w.instruments.includes(value as Instrument);
  if (kind === "genre") return w.genre === value;
  if (kind === "era") return w.era === value;
  return matchesPlayers(w.players, value as PlayersFilter);
}
export function matchesFacets(w: FacetWork, sel: FacetSel): boolean {
  return facetKinds.every((k) => !sel[k] || matchesFacet(w, k, sel[k] as string));
}

function valuesOf(kind: FacetKind): readonly string[] {
  // 「その他」は検索の手がかりにならないので候補に出さない
  if (kind === "fmt") return formations.filter((v) => v !== "other");
  if (kind === "inst") return instruments;
  if (kind === "genre") return genres.filter((v) => v !== "other");
  if (kind === "era") return eras;
  return playerCounts;
}

/**
 * 打った文字に当てはまる絞り込みの候補。件数は、すでに選んだ絞り込みにも当てはまる作品の数（0 件は出さない）。
 * 同じ種類の条件をすでに選んでいれば、その種類は出さない
 */
export function facetSuggest(q: string, works: readonly FacetWork[], labels: FacetLabels, chosen: FacetSel = {}, limit = 4): FacetOption[] {
  const tokens = searchTokens(q);
  if (!tokens.length) return [];
  const base = works.filter((w) => matchesFacets(w, chosen));
  const out: (FacetOption & { score: number })[] = [];
  for (const kind of facetKinds) {
    if (chosen[kind]) continue;
    for (const value of valuesOf(kind)) {
      const label = (labels[kind] as Record<string, string>)[value] ?? value;
      const words = [label, ...(ALIASES[`${kind}:${value}`] ?? [])].map(searchNorm).filter(Boolean);
      // すべての語がどれかの名前に含まれる。先頭一致を前に
      if (!tokens.every((tk) => words.some((w) => w.includes(tk)))) continue;
      const count = base.filter((w) => matchesFacet(w, kind, value)).length;
      if (!count) continue;
      const score = words.some((w) => w.startsWith(tokens[0])) ? 0 : 1;
      out.push({ kind, value, label, count, score });
    }
  }
  return out
    .sort((a, b) => a.score - b.score || b.count - a.count)
    .slice(0, limit)
    .map(({ score: _s, ...o }) => o); // eslint-disable-line @typescript-eslint/no-unused-vars
}
