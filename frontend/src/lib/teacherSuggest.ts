// 講師検索の入力補完（楽譜検索と同じ考え方。2026-12-05 運営者の指示: 地域や楽器を打ち込んだら絞れていく）。
// 検索欄に「東京」「ヴィオラ」「オンライン」「子ども」などと打つと、その条件を候補に出し、選ぶと絞り込みに加わる。
// 画面に依存しない純粋な関数にしてテストする。表示名は辞書（teachers.*）から受け取り、よく使う別名をここで足す。
// 料金・年齢の条件は作らない（講師ディレクトリの確定ルール）
import { prefectures } from "@/data/prefectures";
import { audiences, instrumentCategories, instrumentCategoryOf, lessonFormats, type Audience, type Instrument, type InstrumentCategory, type LessonFormat, type Teacher } from "@/data/teachers";
import { normalizeForSearch } from "@/lib/normalize";
import type { TeacherFilters } from "@/lib/teacherQuery";

export type TeacherSuggestKind = "pref" | "inst" | "category" | "format" | "audience" | "gender";
export type TeacherSuggestOption = { kind: TeacherSuggestKind; value: string; label: string; count: number };

export type TeacherLabels = {
  instruments: Record<Instrument, string>;
  categories: Record<InstrumentCategory, string>;
  formats: Record<LessonFormat, string>;
  audiences: Record<Audience, string>;
  gender: { female: string; male: string };
  locale: "ja" | "en";
};

const ALIASES: Partial<Record<string, string[]>> = {
  "inst:violin": ["バイオリン", "vn", "fiddle"],
  "inst:viola": ["va"],
  "inst:cello": ["チェロ", "vc", "violoncello"],
  "inst:doublebass": ["コントラバス", "ベース", "double bass", "bass", "cb"],
  "inst:piano": ["pf"],
  "category:strings": ["弦", "弦楽器", "strings"],
  "category:woodwind": ["木管", "woodwind"],
  "category:brass": ["金管", "brass"],
  "format:in_person": ["対面", "教室", "in person", "studio"],
  "format:visiting": ["出張", "自宅", "home visit", "visit"],
  "format:online": ["オンライン", "zoom", "リモート", "online"],
  "audience:beginner": ["初心者", "はじめて", "beginner"],
  "audience:exam": ["受験", "音大", "exam"],
  "audience:adult": ["大人", "趣味", "adult"],
  "audience:children": ["子ども", "子供", "こども", "キッズ", "children", "kids"],
  "gender:female": ["女性", "女の先生", "female", "woman"],
  "gender:male": ["男性", "男の先生", "male", "man"],
};

// 都道府県は「東京」「大阪」のように「都・府・県」を付けなくても当たるようにする
const prefWords = new Map(prefectures.map((p) => [p.code, [p.ja, p.ja.replace(/[都府県]$/, ""), p.en].map(normalizeForSearch).filter(Boolean)]));

type Candidate = { kind: TeacherSuggestKind; value: string; label: string; words: string[] };

function candidates(labels: TeacherLabels): Candidate[] {
  const out: Candidate[] = [];
  const add = (kind: TeacherSuggestKind, value: string, label: string, extra: string[] = []) =>
    out.push({ kind, value, label, words: [label, ...extra, ...(ALIASES[`${kind}:${value}`] ?? [])].map(normalizeForSearch).filter(Boolean) });
  for (const p of prefectures) out.push({ kind: "pref", value: p.code, label: labels.locale === "ja" ? p.ja : p.en, words: prefWords.get(p.code) ?? [] });
  for (const i of Object.keys(labels.instruments) as Instrument[]) add("inst", i, labels.instruments[i], [i]);
  for (const c of instrumentCategories) add("category", c, labels.categories[c]);
  for (const f of lessonFormats) add("format", f, labels.formats[f]);
  for (const a of audiences) add("audience", a, labels.audiences[a]);
  add("gender", "female", labels.gender.female);
  add("gender", "male", labels.gender.male);
  return out;
}

/** その条件を加えたときに当てはまるか（講師検索ページと同じ判定） */
export function matchesTeacherOption(t: Teacher, kind: TeacherSuggestKind, value: string): boolean {
  if (kind === "pref") return t.prefectureCode === value || (t.formats.length === 1 && t.formats[0] === "online"); // オンライン専用は地域を問わない（仕様 §3-3）
  if (kind === "inst") return t.instruments.includes(value as Instrument);
  if (kind === "category") return t.instruments.some((i) => instrumentCategoryOf[i] === value);
  if (kind === "format") return t.formats.includes(value as LessonFormat);
  if (kind === "audience") return t.audiences.includes(value as Audience);
  return t.gender === value;
}

/** すでに選んだ条件と重なる種類（都道府県・楽器・性別は 1 つだけ。形態・対象は複数） */
function alreadyChosen(f: TeacherFilters, c: Candidate): boolean {
  if (c.kind === "pref") return f.pref !== "all";
  if (c.kind === "inst") return f.inst !== "all";
  if (c.kind === "category") return f.category !== "all" || f.inst !== "all";
  if (c.kind === "format") return f.formats.includes(c.value as LessonFormat);
  if (c.kind === "audience") return f.audiences.includes(c.value as Audience);
  return f.gender !== "any";
}

/**
 * 打った文字に当てはまる条件の候補。件数は「今の条件に、その条件を加えたとき」の講師の数。
 * 掲載を始めたばかりで 0 人の地域も、探せることを示すために出す（件数の多い順に並べる）
 */
export function teacherSuggest(q: string, scoped: readonly Teacher[], filters: TeacherFilters, labels: TeacherLabels, limit = 6): TeacherSuggestOption[] {
  const nq = normalizeForSearch(q.trim());
  if (!nq) return [];
  return candidates(labels)
    .filter((c) => !alreadyChosen(filters, c) && c.words.some((w) => w.includes(nq)))
    .map((c) => ({ kind: c.kind, value: c.value, label: c.label, count: scoped.filter((t) => matchesTeacherOption(t, c.kind, c.value)).length, head: c.words.some((w) => w.startsWith(nq)) ? 0 : 1 }))
    .sort((a, b) => a.head - b.head || b.count - a.count)
    .slice(0, limit)
    .map(({ head: _h, ...o }) => o); // eslint-disable-line @typescript-eslint/no-unused-vars
}
