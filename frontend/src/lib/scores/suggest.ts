// 楽譜検索の入力補完（候補の選び方）。画面に依存しない純粋な関数にしてテストする。
// 一致の判定は楽譜検索ページ（lib/scores/filters.ts）と同じ: 空白で区切った語をすべて含むもの（AND）。
// ひらがな／カタカナ・ヴ／バ行・全角／半角・記号・作品番号の書き方の違いは lib/scores/searchNorm.ts でそろえる。
//
// 候補の並び（2026-12-01 運営者の要望）:
//   1. 作曲家（例: 「ショパン」）
//   2. その作曲家の曲種と件数（例: 「ショパン — バラード（4）」）。曲種の名前だけの入力（「バラード」）なら、その曲種がある作曲家
//   3. 作品
//   4. 「すべて表示」（画面側で足す）
// 何も当たらないときは、作曲家名の打ち間違いを「もしかして」で示す

import { detectForm, FORMS, formLabel, formSearchWords } from "./forms";
import { editDistance, matchesTokens, searchNorm, searchTokens } from "./searchNorm";

export type SuggestWork = {
  slug: string;
  title: { ja: string; en: string };
  composer: { ja: string; en: string };
  composerId: string;
  searchText?: string;
  hasEnglish?: boolean;
  form?: string;
};
export type SuggestComposer = { id: string; name: { ja: string; en: string }; aliases?: string[] };

export type SuggestForm = { composerId: string; composer: string; form: string; label: string; count: number };
export type Suggestions = {
  composers: { id: string; name: string; count: number }[];
  forms: SuggestForm[];
  works: { slug: string; title: string; composer: string; hasEnglish: boolean }[];
  /** 何も当たらなかったときの「もしかして」（作曲家） */
  didYouMean: { id: string; name: string }[];
};

const EMPTY: Suggestions = { composers: [], forms: [], works: [], didYouMean: [] };

/** 候補を出し始める長さ。英数字だけなら 2 文字から、日本語などは 1 文字から */
export function shouldSuggest(q: string): boolean {
  const t = q.trim();
  if (!t) return false;
  // eslint-disable-next-line no-control-regex
  return /^[\x00-\x7F]+$/.test(t) ? t.length >= 2 : t.length >= 1;
}

// 並び順: 先頭一致 0 → 途中 1（区切りを消して比べるので「単語の先頭」は区別しない）
function rank(text: string, token: string): number {
  const i = text.indexOf(token);
  return i < 0 ? -1 : i === 0 ? 0 : 1;
}

const formOfWork = (w: SuggestWork) => w.form ?? detectForm(w.title);

// 比べる文字列は一度だけ作る（入力のたびに全作品を見るため）
const textCache = new WeakMap<object, { all: string; title: string }>();
function textsOf(w: SuggestWork) {
  let v = textCache.get(w);
  if (!v) {
    const f = formOfWork(w);
    v = {
      all: searchNorm([w.title.ja, w.title.en, w.composer.ja, w.composer.en, w.searchText ?? "", f ? formSearchWords(f) : ""].join(" ")),
      title: searchNorm(`${w.title.ja} ${w.title.en}`),
    };
    textCache.set(w, v);
  }
  return v;
}
const namesCache = new WeakMap<object, string[]>();
function namesOf(c: SuggestComposer): string[] {
  let v = namesCache.get(c);
  if (!v) {
    // 英語名は姓だけでも当たるように（"Chopin" で Frédéric Chopin）
    const surname = c.name.en.split(/\s+/).pop() ?? "";
    v = [c.name.ja, c.name.en, surname, ...(c.aliases ?? [])].map(searchNorm).filter(Boolean);
    namesCache.set(c, v);
  }
  return v;
}
const formWordsNorm = new Map(FORMS.map((f) => [f.id, [f.ja, f.en, ...(f.aliases ?? [])].map(searchNorm)]));

export function suggest(
  q: string,
  works: readonly SuggestWork[],
  composers: readonly SuggestComposer[],
  locale: "ja" | "en",
  limits = { composers: 3, works: 6, forms: 6 },
): Suggestions {
  if (!shouldSuggest(q)) return EMPTY;
  const tokens = searchTokens(q);
  if (!tokens.length) return EMPTY;
  const formLimit = limits.forms ?? 6;

  const worksBy = new Map<string, SuggestWork[]>();
  for (const w of works) worksBy.set(w.composerId, [...(worksBy.get(w.composerId) ?? []), w]);
  const nameOf = new Map(composers.map((c) => [c.id, c.name[locale]]));

  // 1. 作曲家: 語のどれかが名前に含まれる。残りの語は、その作曲家の作品に含まれていること（「ショパン バラ」）
  const composerHits = composers
    .map((c) => {
      const names = namesOf(c);
      const own = tokens.filter((tk) => names.some((n) => n.includes(tk)));
      const rest = tokens.filter((tk) => !own.includes(tk));
      const list = worksBy.get(c.id) ?? [];
      const matching = rest.length ? list.filter((w) => matchesTokens(textsOf(w).all, rest)) : list;
      const best = Math.min(...own.map((tk) => Math.min(...names.map((n) => (rank(n, tk) < 0 ? 99 : rank(n, tk))))));
      return { c, own, rest, matching, best, count: list.length };
    })
    .filter((x) => x.own.length > 0 && x.count > 0 && x.matching.length > 0)
    .sort((a, b) => b.own.length - a.own.length || a.best - b.best || b.count - a.count);

  // 2. 曲種
  const forms: SuggestForm[] = [];
  const group = (composerId: string, list: readonly SuggestWork[]) => {
    const counts = new Map<string, number>();
    for (const w of list) {
      const f = formOfWork(w);
      if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
    }
    // 件数の多い順、同数なら FORMS の順
    const order = new Map(FORMS.map((f, i) => [f.id, i]));
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))
      .map(([form, count]) => ({ composerId, composer: nameOf.get(composerId) ?? composerId, form, label: formLabel(form, locale), count }));
  };
  if (composerHits.length) {
    // いちばん当てはまる作曲家の曲種（作曲家名だけなら全曲種、続きの語があればそれを含む作品の曲種）
    for (const h of composerHits.slice(0, 2)) {
      if (forms.length >= formLimit) break;
      forms.push(...group(h.c.id, h.matching).slice(0, formLimit - forms.length));
    }
  } else {
    // 曲種の名前だけ（「バラード」「ヴァイオリン協奏曲」）: その曲種がある作曲家を並べる
    const hitForms = FORMS.filter((f) => tokens.every((tk) => (formWordsNorm.get(f.id) ?? []).some((n) => n.includes(tk))));
    if (hitForms.length) {
      const ids = new Set(hitForms.map((f) => f.id));
      const per = new Map<string, Map<string, number>>();
      for (const w of works) {
        const f = formOfWork(w);
        if (!f || !ids.has(f)) continue;
        const m = per.get(w.composerId) ?? new Map<string, number>();
        m.set(f, (m.get(f) ?? 0) + 1);
        per.set(w.composerId, m);
      }
      const all: SuggestForm[] = [];
      for (const [cid, m] of per) for (const [form, count] of m) all.push({ composerId: cid, composer: nameOf.get(cid) ?? works.find((w) => w.composerId === cid)?.composer[locale] ?? cid, form, label: formLabel(form, locale), count });
      all.sort((a, b) => b.count - a.count || a.composer.localeCompare(b.composer, locale));
      forms.push(...all.slice(0, formLimit));
    }
  }

  // 3. 作品: すべての語を含む。曲名で当たったものを前に（先頭一致 → 途中）、作曲家名・作品番号だけで当たったものは後ろ
  const workHits = works
    .map((w) => {
      const t = textsOf(w);
      if (!matchesTokens(t.all, tokens)) return null;
      const inTitle = tokens.filter((tk) => t.title.includes(tk));
      const r = inTitle.length === tokens.length ? Math.min(...tokens.map((tk) => rank(t.title, tk))) : inTitle.length ? 5 : 10;
      return { w, r };
    })
    .filter((x): x is { w: SuggestWork; r: number } => x !== null)
    .sort((a, b) => a.r - b.r || a.w.title[locale].localeCompare(b.w.title[locale], locale, { numeric: true }))
    // 作曲家名だけの入力では曲種の候補で絞れるので、作品は少なめに出す
    .slice(0, composerHits[0] && composerHits[0].rest.length === 0 ? Math.min(3, limits.works) : limits.works)
    .map(({ w }) => ({ slug: w.slug, title: w.title[locale], composer: w.composer[locale], hasEnglish: w.hasEnglish ?? false }));

  const out: Suggestions = {
    composers: composerHits.slice(0, limits.composers).map((h) => ({ id: h.c.id, name: h.c.name[locale], count: h.count })),
    forms,
    works: workHits,
    didYouMean: [],
  };
  if (!out.composers.length && !out.forms.length && !out.works.length) out.didYouMean = didYouMean(q, composers, worksBy, locale);
  return out;
}

/**
 * 「もしかして」: 作曲家名との編集距離が近いもの（例: 「ショパソ」→ ショパン、"Shopin" → Chopin）。
 * 長さの 3 分の 1 まで（最低 1 文字）の違いを許す。作品のない作曲家は出さない
 */
export function didYouMean(q: string, composers: readonly SuggestComposer[], worksBy: Map<string, readonly SuggestWork[]> | null, locale: "ja" | "en", limit = 2): { id: string; name: string }[] {
  const nq = searchNorm(q);
  if (nq.length < 2) return [];
  const allow = Math.max(1, Math.floor(nq.length / 3));
  return composers
    .filter((c) => !worksBy || (worksBy.get(c.id)?.length ?? 0) > 0)
    .map((c) => ({ c, d: Math.min(...namesOf(c).map((n) => editDistance(nq, n))) }))
    .filter((x) => x.d > 0 && x.d <= allow)
    .sort((a, b) => a.d - b.d)
    .slice(0, limit)
    .map(({ c }) => ({ id: c.id, name: c.name[locale] }));
}
