import type { Work } from "@/data/scores/types";

// 楽譜の作品ページに「運指・運弓（ボウイング）付けの依頼」の案内を出すかどうか。
// 受付はいまヴァイオリンだけ（contentPages.bowing の「対応楽器」）なので、ヴァイオリンを弾く人が使う楽譜があるときだけ出す。
// チェロ・ヴィオラだけの作品やピアノ独奏に出すと、受けられない依頼を招くため出さない（2026-12-13 claude-hub #205）。
// 判定（どれか1つに当たれば出す）:
// 1. 作品の楽器（instruments）にヴァイオリンがある（協奏曲の独奏パートが solo・other の名前で入っている作品のため）
// 2. 編成にヴァイオリンが必ず入る（総譜だけの作品のため）。string-duo はヴァイオリン二重奏以外の弦楽二重奏で、
//    今の楽譜ライブラリではヴァイオリンとヴィオラの組だけなので含める（ヴィオラとチェロの二重奏が入ったら見直す）
// 3. ヴァイオリンのパート譜がある（管弦楽の伴奏パートを含む）
// 4. 題名にヴァイオリンが入る（楽器の項目が空の協奏曲のため。楽譜のデータは直さず、ここで拾う）
const VIOLIN_PARTS = new Set(["violin", "violin1", "violin2"]);
const VIOLIN_SCORINGS = new Set([
  "violin",
  "violin-piano",
  "violin-duo",
  "string-duo",
  "string-trio",
  "piano-trio",
  "string-quartet",
  "piano-quartet",
  "string-quintet",
  "piano-quintet",
  "string-orchestra",
]);

// 作品（Work）そのものも、テスト用の小さな形も渡せるよう、使う項目だけを受け取る
type BowingInput = {
  scoring: Work["scoring"];
  editions: Work["editions"];
  instruments?: readonly string[];
  title?: Work["title"] | string;
};

export function offersBowing(work: BowingInput): boolean {
  if ((work.instruments ?? []).includes("violin")) return true;
  if (VIOLIN_SCORINGS.has(work.scoring)) return true;
  if (work.editions.some((e) => e.assets.some((a) => VIOLIN_PARTS.has(a.part)))) return true;
  const titles = typeof work.title === "string" ? [work.title] : Object.values(work.title ?? {});
  return titles.some((t: unknown) => typeof t === "string" && /ヴァイオリン|violin/i.test(t));
}
