// 管理人ブログ（docs/decisions/0037）。日本語だけ。
// 記事が 1 本も無いあいだ、本番にはブログのページも入口も出さない（中身の無いページを公開しないため）
import type { Locale } from "@/lib/i18n";
import { isPreview } from "@/lib/paths";
import { archiveOf, blogErrors, sortPosts, type BlogMonth, type BlogPost } from "@/lib/blog";
import raw from "./posts.json";
import { samplePosts } from "./samples";

const real = (raw as unknown as { posts: BlogPost[] }).posts;

/** 見本を出しているか（確認用のビルドで、本物の記事がまだ無いとき） */
export const isSampleBlog = isPreview && real.length === 0;

const source = isSampleBlog ? samplePosts : real;
const errors = blogErrors(source);
if (errors.length > 0) throw new Error(`ブログの記事のデータに誤りがあります:\n${errors.join("\n")}`);

export const blogPosts: BlogPost[] = sortPosts(source);
export const blogArchive = archiveOf(blogPosts);
export const blogMonths: BlogMonth[] = blogArchive.flatMap((y) => y.months);

/** ブログのページがある言語。記事が無ければ、どの言語にも無い */
export const blogLocales: readonly Locale[] = blogPosts.length > 0 ? ["ja"] : [];
export const hasBlog = (locale: Locale) => blogLocales.includes(locale);

export const blogPaths = {
  index: "/blog/",
  post: (slug: string) => `/blog/${slug}/`,
  archive: "/blog/archive/", // このページは無い。言語の切り替えで上の階層へ移すためだけに使う
  month: (id: string) => `/blog/archive/${id}/`,
};

/** 書き出すページが 0 件のときに返す仮の値。postbuild が消す（scripts/postbuild.mjs） */
export const NONE = "_none";

// 文言。ページが日本語だけなので、6 言語の辞書ではなくここに置く
export const blogCopy = {
  title: "管理人ブログ",
  lead: "STRAURA の管理人で、ヴァイオリン奏者の向山有輝が、演奏や練習、レッスンについて書くブログです。",
  latest: "新しい記事",
  archive: "月ごとの記事",
  monthTitle: (label: string) => `${label}の記事`,
  monthDescription: (label: string, n: number) => `管理人ブログの${label}の記事（${n}本）の一覧です。`,
  count: (n: number) => `${n}本`,
  updated: (label: string) => `${label} 更新`,
  works: "この記事に出てくる楽譜",
  authorHeading: "書いた人",
  authorName: "向山有輝",
  authorBody: "ヴァイオリン奏者。STRAURA の管理人です。",
  authorProfile: "管理人について",
  authorLessons: "レッスン",
  newer: "次の記事",
  older: "前の記事",
  pager: "前後の記事",
  all: "ブログの一覧へ",
  read: "ブログを読む",
  sample: "形を見るための見本です。記事はどれも仮の文で、本物の記事が入ると消えます。",
};
