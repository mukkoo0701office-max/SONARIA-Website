// 楽譜検索の「編成から選ぶ」入口（色つきの写真バナー。components/scores/TopicBanners）。
// 旧サイトの楽譜ライブラリの入口と同じ 9 つ・同じ並び（2026-12-24 運営者の指示。docs/decisions/0027）。
// 「編成」の絞り込み（fmt）とは別の条件にしている。チェロの入口で無伴奏の組曲・ピアノとのソナタ・協奏曲がまとめて出るように、
// 演奏する人が思う棚の単位で分けるため。
// 色は app/globals.css の .topic-<id>、名前は辞書の scores.topicOptions。

import type { WorkSummary } from "@/data/works";

export const topicIds = ["string-quartet", "string-trio", "string-duo", "violin-pieces", "string-orchestra", "violin-concerto", "viola", "cello", "piano"] as const;
export type TopicId = (typeof topicIds)[number];

/** バナーの写真。旧サイトの入口の画像から楽器だけを取り出した物（assets/photos/build_score_topics.py） */
export const topicPhotos = {
  violin: { src: "/images/site/score-topic-violin.webp", width: 104, height: 285 },
  cello: { src: "/images/site/score-topic-cello.webp", width: 252, height: 210 },
  piano: { src: "/images/site/score-topic-piano.webp", width: 262, height: 172 },
} as const;
export type TopicPhoto = keyof typeof topicPhotos;
export const topicPhotoOf = (id: TopicId): TopicPhoto => (id === "cello" || id === "piano" ? id : "violin");

type TopicWork = Pick<WorkSummary, "title" | "formation" | "formations" | "instruments" | "genre">;

/** form は曲種（lib/scores/forms.ts）。無伴奏の曲は「編成」では楽器が分からないので、楽器も見る */
export function matchesTopic(w: TopicWork, form: string | undefined, id: TopicId): boolean {
  const fmt = w.formations ?? [w.formation];
  const solo = (i: "violin" | "viola" | "cello") => fmt.includes("solo-string") && w.instruments.includes(i);
  switch (id) {
    case "string-quartet":
    case "string-trio":
    case "string-duo":
    case "string-orchestra":
      return fmt.includes(id);
    case "violin-pieces":
      // 練習曲・教本は、ソナタや小品を探す人の棚には入れない
      return (fmt.includes("violin-piano") || solo("violin")) && w.genre !== "etude";
    case "violin-concerto":
      return form === "violin-concerto";
    case "viola":
      return fmt.includes("viola-piano") || solo("viola") || (w.genre === "concerto" && /ヴィオラ協奏曲|ヴィオラのための協奏曲/.test(w.title.ja));
    case "cello":
      return fmt.includes("cello-piano") || solo("cello") || form === "cello-concerto";
    case "piano":
      return fmt.includes("piano");
  }
}
