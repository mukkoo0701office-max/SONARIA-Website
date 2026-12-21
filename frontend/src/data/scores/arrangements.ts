import type { Edition, Scoring, Work } from "./types";

// 楽器違いの版（Edition.arrangement）のまとめ方。2026-12-21 運営者の指示で、同じ曲の楽器違いの版を 1 つの作品ページに載せる。
// 作品の scoring が元の編成、arrangement のある版がほかの楽器の版。検索・カテゴリ・作品ページは、ここから全部の編成を数える。

/** 楽器の版を並べる順（元の編成を先に置き、残りはこの順） */
const scoringOrder: Scoring[] = ["violin", "violin-piano", "viola", "viola-piano", "cello", "cello-piano", "violin-duo", "string-duo", "piano"];

/** 編成から分かる楽器（楽器違いの版の分だけ足す。元の編成の楽器は作品の instruments のまま） */
const instrumentsOfScoring: Partial<Record<Scoring, string[]>> = {
  violin: ["violin"],
  viola: ["viola"],
  cello: ["cello"],
  piano: ["piano"],
  "violin-piano": ["violin", "piano"],
  "viola-piano": ["viola", "piano"],
  "cello-piano": ["cello", "piano"],
  "violin-duo": ["violin"],
};

export function editionScoring(w: Work, e: Edition): Scoring {
  return e.arrangement ?? w.scoring;
}

/** 作品の全部の編成（元の編成が先） */
export function workScorings(w: Work): Scoring[] {
  const rest = [...new Set(w.editions.map((e) => editionScoring(w, e)).filter((s) => s !== w.scoring))];
  rest.sort((a, b) => (scoringOrder.indexOf(a) + 1 || 99) - (scoringOrder.indexOf(b) + 1 || 99));
  return [w.scoring, ...rest];
}

export function hasScoring(w: Work, s: Scoring): boolean {
  return w.scoring === s || w.editions.some((e) => e.arrangement === s);
}

/** 作品の楽器（楽器違いの版の楽器も含む） */
export function workInstruments(w: Work): string[] {
  const extra = w.editions.flatMap((e) => (e.arrangement ? instrumentsOfScoring[e.arrangement] ?? [] : []));
  return [...new Set([...(w.instruments ?? []), ...extra])];
}

/** 作品ページの楽器ごとのまとまり。楽器違いの版が無い作品は 1 つだけ */
export function arrangementGroups(w: Work): { scoring: Scoring; editions: Edition[] }[] {
  return workScorings(w)
    .map((scoring) => ({ scoring, editions: w.editions.filter((e) => editionScoring(w, e) === scoring) }))
    .filter((g) => g.editions.length > 0);
}
