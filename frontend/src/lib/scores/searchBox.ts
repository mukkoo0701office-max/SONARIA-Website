// 楽譜検索の検索欄（components/scores/ScoreSuggestInput）の中身と、検索条件（filters.ts）の行き来。
// 2026-12-24 運営者の指示: 絞り込みの欄をやめ、選んだ条件はすべて検索欄の中に並べる。
// バナーを押しても、同じ言葉を手で打っても、同じ条件・同じ結果になる（docs/decisions/0032）。
// 画面に依存しない純粋な関数にしてテストする（tests/searchBox.test.mjs）

import type { WorkSummary } from "@/data/works";
import { topicIds, topicOfFormation, type TopicId } from "@/data/scores/topics";
import { facetKinds, facetValues, facetWords, matchesFacet, topicWords, type FacetKind, type FacetLabels, type FacetSel } from "./facetSuggest";
import { countResults, initialFilters, normTextOf, type ScoreFilters } from "./filters";
import { matchesTokens, searchNorm } from "./searchNorm";
import { sanitizeSelection, selectionForWork, type Selection } from "./stages";

/** 検索欄の中身: 選んだ条件（作曲家・曲種・作品）、編成・楽器などの条件（facets）、打っている文字 */
export type SuggestValue = { sel: Selection; q: string; facets?: FacetSel };

export const emptyValue: SuggestValue = { sel: { composer: "", form: "", work: "" }, q: "", facets: {} };

export const isEmptyValue = (v: SuggestValue): boolean => !v.q.trim() && !v.sel.composer && !v.sel.form && !v.sel.work && !facetKinds.some((k) => v.facets?.[k]);

/** 検索条件 → 検索欄の中身 */
export function valueOf(f: ScoreFilters): SuggestValue {
  const facets: Record<string, string> = {};
  for (const k of facetKinds) if (f[k] !== "all") facets[k] = f[k];
  return { sel: { composer: f.composer === "all" ? "" : f.composer, form: f.kind === "all" ? "" : f.kind, work: f.work }, q: f.q, facets: facets as FacetSel };
}

/** 検索欄の中身 → 検索条件（並びは base のまま、1 ページ目から）。収録作品で成り立たない作曲家・曲種・作品は外す */
export function conditionsFrom(works: readonly WorkSummary[], base: ScoreFilters, v: SuggestValue): ScoreFilters {
  // 作品だけのリンク（?work=…）から来たときは、作曲家・曲種を補う
  const raw = v.sel.work && !v.sel.composer ? (selectionForWork(works, v.sel.work) ?? v.sel) : v.sel;
  const sel = sanitizeSelection(works, raw);
  const facets = Object.fromEntries(facetKinds.map((k) => [k, v.facets?.[k] ?? "all"])) as Pick<ScoreFilters, FacetKind>;
  // 曲種だけのリンク（?kind=ballade）は作曲家が無くても残す
  return { ...initialFilters, sort: base.sort, q: v.q, composer: sel.composer || "all", kind: sel.form || (raw.composer ? "all" : raw.form || "all"), work: sel.work, ...facets };
}

/** 検索欄から消えた条件（× で外したもの・消した文字）を結果からも外すための変更。何も消えていなければ null。足した条件は「この条件で探す」まで反映しない */
export function removedConditions(f: ScoreFilters, v: SuggestValue): Partial<ScoreFilters> | null {
  const out: Partial<ScoreFilters> = {};
  if (f.composer !== "all" && !v.sel.composer) out.composer = "all";
  if (f.kind !== "all" && !v.sel.form) out.kind = "all";
  if (f.work && !v.sel.work) out.work = "";
  if (f.q.trim() && !v.q.trim()) out.q = "";
  for (const k of facetKinds) if (f[k] !== "all" && !v.facets?.[k]) Object.assign(out, { [k]: "all" });
  return Object.keys(out).length ? out : null;
}

type Name = { norm: string; kind: FacetKind; value: string };

// 並んだ語をつなぐと name になる場所（「ヴァイオリン 協奏曲」「弦楽 四重奏」のように空けて打っても当たる）
function findRun(norms: readonly string[], name: string): [number, number] | null {
  for (let i = 0; i < norms.length; i++) {
    let joined = "";
    for (let j = i; j < norms.length && joined.length < name.length; j++) {
      joined += norms[j];
      if (joined === name) return [i, j + 1];
    }
  }
  return null;
}
const byLength = (a: Name, b: Name) => b.norm.length - a.norm.length;

/**
 * 打った文字の中の、条件を指す言葉を条件として読む。
 * 1. バナーの名前（と同じ意味の言い方）: いつも、バナーを押したのと同じにする。
 *    ただし楽器の名前と同じもの（独語の Klavier・仏語の Alto など）は、それだけを打ったときに限る（「Klavier Trio」をピアノ独奏にしない）
 * 2. そのほかの条件の名前（バロック・2人・ヴァイオリンとピアノ・パート譜 など）: 曲名や作曲家名に 1 作品も当たらないときだけ
 * どちらも、読み替えると 0 件になり、文字のまま探せば（1 語でも当たる作品を含めて）見つかるときは、読み替えない
 * （「弦楽四重奏 楽譜」「ショパン 弦楽四重奏」など。2026-12-13 運営者の指示「引っかかる文字があればそれで検索できてほしい」）
 */
export function readWords(works: readonly WorkSummary[], f: ScoreFilters, labels: FacetLabels): ScoreFilters {
  let base = f;
  if (f.topic === "all" && f.fmt !== "all" && topicOfFormation[f.fmt]) base = { ...f, topic: topicOfFormation[f.fmt]!, fmt: "all" };
  let out = base;

  let words = f.q
    .normalize("NFKC")
    .split(/\s+/)
    .map((raw) => ({ raw, norm: searchNorm(raw) }))
    .filter((w) => w.norm);
  let changed = false;
  let typedTopic = false;
  const take = ([i, j]: [number, number]) => {
    words = [...words.slice(0, i), ...words.slice(j)];
    changed = true;
  };

  const instruments = new Set(Object.values(labels.inst).map(searchNorm));
  const topicNames: Name[] = topicIds.flatMap((id) => topicWords(id, labels).map((w) => ({ norm: searchNorm(w), kind: "topic" as const, value: id }))).sort(byLength);
  for (const n of topicNames) {
    const run = findRun(words.map((w) => w.norm), n.norm);
    if (!run || (instruments.has(n.norm) && run[1] - run[0] < words.length)) continue;
    take(run);
    // 編成は 1 つだけ。バナーを押し直したときと同じく、打った方に替える
    out = { ...out, topic: n.value as ScoreFilters["topic"], fmt: "all" };
    typedTopic = true;
    break;
  }

  if (words.length) {
    const names: Name[] = facetKinds.flatMap((kind) => facetValues(kind).flatMap((value) => facetWords(kind, value, labels).map((w) => ({ norm: searchNorm(w), kind, value })))).sort(byLength);
    for (const n of names) {
      if (!words.length) break;
      if (out[n.kind] !== "all" || (n.kind === "fmt" && typedTopic)) continue;
      const run = findRun(words.map((w) => w.norm), n.norm);
      if (!run) continue;
      const tokens = words.slice(...run).map((w) => w.norm);
      if (works.some((w) => matchesTokens(normTextOf(w), tokens)) || !works.some((w) => matchesFacet(w, n.kind, n.value))) continue;
      take(run);
      // 編成は 1 つだけ（バナーのチップがあっても、打った編成に替える）
      out = { ...out, ...(n.kind === "fmt" ? { topic: "all" as const } : n.kind === "topic" ? { fmt: "all" as const } : {}), [n.kind]: n.value };
    }
  }
  if (!changed) return base;
  const read = { ...out, q: words.map((w) => w.raw).join(" ") };
  return countResults(works, read) === 0 && countResults(works, base) > 0 ? base : read;
}

/**
 * 編成のバナーを押したときの検索条件。検索欄にいま入っている物（作曲家・打ちかけの文字など）と合わせて探す。
 * 前に選んだ編成・曲種・作品とは重ねない（重ねると 0 件になりやすい）。
 * まだ探していない物のせいで 0 件になるときは、次の順に外す（バナーに出ている件数と、押した後の結果を食い違わせない）
 * 1. 打ちかけの文字（「げんがく」や、条件として読まれる「2人」「バロック」）。すでに探した文字があれば、それに戻す 2. 候補から選んだだけのチップ
 */
export function topicConditions(works: readonly WorkSummary[], f: ScoreFilters, draft: SuggestValue, topic: TopicId, labels: FacetLabels): ScoreFilters {
  const withTopic = (v: SuggestValue): ScoreFilters => {
    const facets = { ...v.facets };
    delete facets.topic;
    delete facets.fmt;
    return { ...readWords(works, conditionsFrom(works, f, { ...v, sel: { composer: v.sel.composer, form: "", work: "" }, facets }), labels), topic, fmt: "all" };
  };
  const all = withTopic(draft);
  const tries = [all, ...(draft.q !== f.q ? [withTopic({ ...draft, q: f.q })] : []), withTopic(valueOf(f))];
  return tries.find((x) => countResults(works, x) > 0) ?? all;
}
