import type { BlogPost } from "@/lib/blog";

// 形を見るための見本の記事。確認用のビルド（NEXT_PUBLIC_PREVIEW=1）で、本物の記事が 1 本も無いときだけ出す（index.ts）。本番には出ない。
// 本人が書いたと誤解されないよう、題名は「見本」で始め、本文も仮の文と分かる文だけにする
const filler = "この段落は、文字の大きさと行の間を見るための仮の文です。本物の記事では、管理人が話した内容を、本人の言葉のまま読みやすく整えた文がここに入ります。";
const short = "短い段落が続くときの見え方です。";

function sample(slug: string, date: string, title: string, works?: string[]): BlogPost {
  return {
    slug,
    date,
    title,
    summary: "一覧に出る短い説明の見本です。記事の中身が分かる文が、ここに1〜2文で入ります。",
    body: [
      { paragraphs: [`見本の記事です。${filler}`, short] },
      { heading: "見本の見出し：ひとつめの話", paragraphs: [filler, filler, short] },
      { heading: "見本の見出し：ふたつめの話", paragraphs: [filler, short, filler] },
    ],
    ...(works ? { works } : {}),
  };
}

export const samplePosts: BlogPost[] = [
  sample("sample-6", "2027-03-21", "見本：ここに記事の題名が入ります", ["bruch-kol-nidrei"]),
  sample("sample-5", "2027-03-06", "見本：題名が長いときは、このように2行になっても読めるかを確かめます"),
  sample("sample-4", "2027-02-14", "見本：2月の記事"),
  sample("sample-3", "2027-01-24", "見本：1月の記事 その2"),
  sample("sample-2", "2027-01-10", "見本：1月の記事 その1"),
  sample("sample-1", "2026-12-28", "見本：前の年の記事"),
];
