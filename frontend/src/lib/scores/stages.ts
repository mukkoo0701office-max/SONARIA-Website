// 楽譜検索の段階的な入力補完（作曲家 → 曲種 → 作品番号）。画面に依存しない純粋な関数にしてテストする。
// 2026-12-01 運営者の確定仕様:
//   - 検索欄 1 つで「作曲家 → 曲種 → 作品」を続けて選ぶ。候補を選んだだけでは検索しない（「この条件で探す」か Enter で検索）
//   - 各段階の候補は収録済みの作品（渡された works）だけから作る。未収録の作品は出さない
//   - 作品は作品 ID（slug）で選ぶ。番号は曲名の「第6番」「No. 6」と作品番号（catalog の op 18-6 など）を数として比べ、
//     文字列の部分一致に頼らない（「6」で第16番や Op.60 を出さない）
//   - 「春」「クロイツェル」のような通称は曲名の《》“” から取り出して表示・検索に使う

import { detectForm, formById, FORMS, formLabel } from "./forms";
import { searchNorm } from "./searchNorm";

export type CatalogNo = { type: string; value: string };
export type StageWork = {
  slug?: string;
  title: { ja: string; en: string };
  composerId: string;
  form?: string;
  catalog?: readonly CatalogNo[];
};

/** 検索欄の中で選ばれている条件（構造化データ）。空文字は未選択 */
export type Selection = { composer: string; form: string; work: string };
export const emptySelection: Selection = { composer: "", form: "", work: "" };

export type Stage = "composer" | "form" | "work" | "done";
/** 次に選ぶ段階 */
export function stageOf(sel: Selection): Stage {
  if (!sel.composer) return "composer";
  if (sel.work) return "done";
  if (!sel.form) return "form";
  return "work";
}

const formOfWork = (w: StageWork) => w.form ?? detectForm(w.title);

// ---- 曲名から番号・通称を取り出す -----------------------------------------

// 通称の括弧（《春》 “Spring”）。番号を探す前に取り除く（「第7番《ラズモフスキー第1番》」を 1 番にしない）
const NICK_JA = /《([^》]+)》/;
const NICK_EN = /[“"]([^”"]+)[”"]/;

/** 曲名の番号（「第6番」「No. 6」）。無ければ undefined */
export function workNumber(title: { ja: string; en: string }): number | undefined {
  const ja = title.ja.replace(/《[^》]*》/g, " ");
  const m = ja.match(/第\s*(\d+)\s*番/);
  if (m) return Number(m[1]);
  const en = title.en.replace(/[“"][^”"]*[”"]/g, " ");
  const e = en.match(/\bNo\.?\s*(\d+)\b/i);
  return e ? Number(e[1]) : undefined;
}

/** 通称（《春》→ 春、“Spring” → Spring）。作品集の題名（《四季》より「春」）は通称として扱わない */
export function workNickname(title: { ja: string; en: string }): { ja?: string; en?: string } {
  const ja = title.ja.match(NICK_JA);
  const en = title.en.match(NICK_EN);
  const jaOk = ja && !/より/.test(title.ja.slice(title.ja.indexOf("》")));
  return { ja: jaOk ? ja[1] : undefined, en: en && jaOk ? en[1] : undefined };
}

// ---- 作品番号 ------------------------------------------------------------

const TYPE_ALIASES: Record<string, string> = { op: "op", opus: "op", bwv: "bwv", k: "k", kv: "k", rv: "rv", hob: "hob", d: "d", woo: "woo" };
const TYPE_PREFIX: Record<string, string> = { op: "Op.", bwv: "BWV ", k: "K.", rv: "RV ", hob: "Hob.", d: "D.", woo: "WoO ", other: "" };

/** 作品番号の表示（Op.18-6） */
export function catalogText(c: readonly CatalogNo[] | undefined): string {
  return (c ?? []).map((x) => `${TYPE_PREFIX[x.type] ?? ""}${x.value}`).join(", ");
}

/** 作品番号の値を数の組にする（"18-6" → [18, 6]、"32, 73" → [[32], [73]]） */
function parseCatalogValue(v: string): number[][] {
  return v
    .split(/\s*,\s*/)
    .map((p) => p.split(/[-\s/]|no\.?/i).filter(Boolean).map(Number))
    .filter((a) => a.length > 0 && a.every((n) => Number.isInteger(n)));
}

export type NumberQuery =
  | { kind: "no"; n: number } // 第6番・No.6・6
  | { kind: "catalog"; type: string; nums: number[] } // Op.18-6・op18 no6・K.525・18-6（op と見なす）
  | { kind: "text"; text: string };

/** 作品番号の段階で打った文字を解釈する */
export function parseNumberQuery(q: string): NumberQuery | null {
  const t = q.normalize("NFKC").trim().toLowerCase();
  if (!t) return null;
  let m = t.match(/^(?:第\s*)?(\d+)\s*(?:番)?$/) ?? t.match(/^no\.?\s*(\d+)$/);
  if (m) return { kind: "no", n: Number(m[1]) };
  m = t.match(/^(op(?:us)?|bwv|kv|k|rv|hob|woo|d)\.?\s*(\d+)(?:\s*(?:[-/]|no\.?|,)\s*(\d+))?$/);
  if (m) return { kind: "catalog", type: TYPE_ALIASES[m[1]] ?? m[1], nums: m[3] ? [Number(m[2]), Number(m[3])] : [Number(m[2])] };
  m = t.match(/^(\d+)\s*[-/]\s*(\d+)$/);
  if (m) return { kind: "catalog", type: "op", nums: [Number(m[1]), Number(m[2])] };
  return { kind: "text", text: searchNorm(t) };
}

/** 作品がその番号に当たるか（数として比べる） */
export function matchesNumber(w: StageWork, q: NumberQuery): boolean {
  if (q.kind === "no") return workNumber(w.title) === q.n;
  if (q.kind === "catalog") {
    return (w.catalog ?? []).some((c) => c.type === q.type && parseCatalogValue(c.value).some((nums) => q.nums.every((n, i) => nums[i] === n)));
  }
  const nick = workNickname(w.title);
  return searchNorm([w.title.ja, w.title.en, nick.ja ?? "", nick.en ?? "", catalogText(w.catalog)].join(" ")).includes(q.text);
}

// ---- 段階ごとの候補 ------------------------------------------------------

export type FormOption = { form: string; label: string; count: number };
export type WorkOption = { slug: string; label: string; sub: string; nickname?: string; number?: number };

/** 作曲家の曲種（収録作品の件数の多い順、同数なら FORMS の順）。text があればその名前を含む曲種だけ */
export function formOptions(works: readonly StageWork[], composer: string, locale: "ja" | "en", text = ""): FormOption[] {
  const counts = new Map<string, number>();
  for (const w of works) {
    if (w.composerId !== composer) continue;
    const f = formOfWork(w);
    if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  const order = new Map(FORMS.map((f, i) => [f.id, i]));
  const tn = searchNorm(text);
  return [...counts.entries()]
    .filter(([id]) => {
      if (!tn) return true;
      const f = formById(id);
      return !!f && [f.ja, f.en, ...(f.aliases ?? [])].some((n) => searchNorm(n).includes(tn));
    })
    .sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))
    .map(([form, count]) => ({ form, label: formLabel(form, locale), count }));
}

// 候補の表示名: 曲名の先頭の曲種名を外す（「弦楽四重奏曲第6番 変ロ長調」→「第6番 変ロ長調」）。外せなければ曲名のまま
function shortTitle(w: StageWork, locale: "ja" | "en"): string {
  const title = w.title[locale] || w.title.en;
  const f = formOfWork(w);
  const def = f ? formById(f) : undefined;
  const re = locale === "ja" ? def?.reJa : def?.reEn;
  if (re) {
    const m = title.match(re);
    if (m && m.index === 0) {
      const rest = title.slice(m[0].length).replace(/^[\s・,:]+/, "");
      if (rest) return rest;
    }
  }
  return title;
}

function toOption(w: StageWork & { slug: string }, locale: "ja" | "en"): WorkOption {
  const nick = workNickname(w.title);
  return { slug: w.slug, label: shortTitle(w, locale), sub: catalogText(w.catalog), nickname: (locale === "ja" ? nick.ja : nick.en) ?? nick.ja, number: workNumber(w.title) };
}

const byNumber = (locale: "ja" | "en") => (a: WorkOption, b: WorkOption) =>
  (a.number ?? 1e9) - (b.number ?? 1e9) || a.label.localeCompare(b.label, locale, { numeric: true });

/** 作曲家・曲種の作品（番号の順）。text があれば番号・作品番号・通称で絞る。form が "" のときは曲種を判定できない作品 */
export function workOptions(works: readonly StageWork[], composer: string, form: string, locale: "ja" | "en", text = ""): WorkOption[] {
  const q = parseNumberQuery(text);
  return works
    .filter((w): w is StageWork & { slug: string } => !!w.slug && w.composerId === composer && (form ? formOfWork(w) === form : !formOfWork(w)))
    .filter((w) => !q || matchesNumber(w, q))
    .map((w) => toOption(w, locale))
    .sort(byNumber(locale));
}

/** 作曲家の作品のうち通称・曲名で当たるもの（曲種の段階で「春」「クロイツェル」と打ったとき） */
export function nicknameMatches(works: readonly StageWork[], composer: string, locale: "ja" | "en", text: string): WorkOption[] {
  const tn = searchNorm(text);
  if (!tn) return [];
  return works
    .filter((w): w is StageWork & { slug: string } => !!w.slug && w.composerId === composer)
    .filter((w) => {
      const nick = workNickname(w.title);
      return [nick.ja, nick.en].some((n) => n && searchNorm(n).includes(tn));
    })
    .map((w) => toOption(w, locale))
    .sort(byNumber(locale));
}

/** 作品を選んだときの条件（作曲家・曲種も作品に合わせる）。収録されていない作品 ID なら null */
export function selectionForWork(works: readonly StageWork[], slug: string): Selection | null {
  const w = works.find((x) => x.slug === slug);
  if (!w) return null;
  return { composer: w.composerId, form: formOfWork(w) ?? "", work: slug };
}

/** 渡された条件のうち、収録作品で成り立たないもの（存在しない作品・作曲家違い）を外す */
export function sanitizeSelection(works: readonly StageWork[], sel: Selection): Selection {
  const hasComposer = !!sel.composer && works.some((w) => w.composerId === sel.composer);
  if (!hasComposer) return emptySelection;
  const hasForm = !!sel.form && works.some((w) => w.composerId === sel.composer && formOfWork(w) === sel.form);
  const w = sel.work ? works.find((x) => x.slug === sel.work) : undefined;
  const workOk = !!w && w.composerId === sel.composer && (!hasForm || formOfWork(w) === sel.form);
  return { composer: sel.composer, form: hasForm ? sel.form : "", work: workOk ? sel.work : "" };
}

/** Enter を押したとき、作品番号の段階で打った番号が 1 作品だけに当たればその作品を選ぶ */
export function resolveTypedWork(works: readonly StageWork[], sel: Selection, text: string, locale: "ja" | "en"): string | null {
  if (stageOf(sel) !== "work" || !text.trim()) return null;
  const q = parseNumberQuery(text);
  if (!q || q.kind === "text") return null;
  const hits = workOptions(works, sel.composer, sel.form, locale, text);
  return hits.length === 1 ? hits[0].slug : null;
}
