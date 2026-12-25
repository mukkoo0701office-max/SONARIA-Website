// 管理人ブログの並べ替え・月ごとのまとめ・日付の書き方（docs/decisions/0037）。
// 注: Node のテストからも読むため、値の import をしない
export type BlogSection = { heading?: string; paragraphs: string[] };

export type BlogPost = {
  slug: string; // URL の最後（/ja/blog/<slug>/）。英小文字・数字・ハイフンだけ。公開した後は変えない
  date: string; // 出した日（日本時間。YYYY-MM-DD）。月ごとのまとめもこの日付で決まる
  updated?: string; // 中身を書き直した日（YYYY-MM-DD）
  title: string;
  summary: string; // 一覧と検索結果に出す 1〜2 文
  body: BlogSection[];
  works?: string[]; // 記事に出てくる楽譜（楽譜ライブラリの作品 ID）
};

export type BlogMonth = { id: string; year: number; month: number; posts: BlogPost[] }; // id は "2027-01"
export type BlogYear = { year: number; count: number; months: BlogMonth[] };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// /blog/archive/ は月ごとのまとめが使う
const RESERVED_SLUGS: ReadonlySet<string> = new Set(["archive"]);

function isRealDate(v: string): boolean {
  const m = v.match(DATE_RE);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** 記事のデータの誤り。1 つでもあればビルドを止める（壊れた URL・日付の無い記事を出さない） */
export function blogErrors(posts: readonly BlogPost[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const p of posts) {
    const at = `記事 ${p.slug || "（slug なし）"}`;
    if (!SLUG_RE.test(p.slug) || RESERVED_SLUGS.has(p.slug)) errors.push(`${at}: slug が不正です`);
    if (seen.has(p.slug)) errors.push(`${at}: slug が重複しています`);
    seen.add(p.slug);
    if (!isRealDate(p.date)) errors.push(`${at}: date が不正です: ${p.date}`);
    if (p.updated !== undefined && (!isRealDate(p.updated) || p.updated < p.date)) errors.push(`${at}: updated が不正です: ${p.updated}`);
    if (!p.title?.trim() || !p.summary?.trim()) errors.push(`${at}: title か summary が空です`);
    if (!p.body?.length || p.body.some((s) => !s.paragraphs?.length || s.paragraphs.some((x) => !x.trim()))) errors.push(`${at}: 本文に空の所があります`);
  }
  return errors;
}

/** 新しい順（同じ日なら slug の順で、いつも同じ並びにする） */
export function sortPosts(posts: readonly BlogPost[]): BlogPost[] {
  return [...posts].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/** 年 → 月のまとめ。どちらも新しい順で、記事のある月だけ */
export function archiveOf(posts: readonly BlogPost[]): BlogYear[] {
  const years: BlogYear[] = [];
  for (const p of sortPosts(posts)) {
    const id = p.date.slice(0, 7);
    const year = Number(id.slice(0, 4));
    let y = years.at(-1);
    if (y?.year !== year) years.push((y = { year, count: 0, months: [] }));
    let m = y.months.at(-1);
    if (m?.id !== id) y.months.push((m = { id, year, month: Number(id.slice(5)), posts: [] }));
    m.posts.push(p);
    y.count++;
  }
  return years;
}

export const monthLabel = (m: Pick<BlogMonth, "year" | "month">) => `${m.year}年${m.month}月`;

export function dateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}
