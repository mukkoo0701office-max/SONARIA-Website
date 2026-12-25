import type { ScoreComment } from "@/lib/scoreFeedback";

// 表示確認用の見本（架空のコメント）。確認用ビルド（NEXT_PUBLIC_PREVIEW=1）でだけ読み込み、本番のビルドには含まれない（src/lib/scoreFeedback.ts）。
// 本番に混ざっていないことは、「見本のコメント」という言葉で確かめる（.github/workflows/ci.yml・cloudflare-pages.yml）
export const demoHelpful = 12;
const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const demoComments: ScoreComment[] = [
  { id: "demo-1", name: "見本 A", body: "（見本のコメント）譜めくりの位置がちょうどよく、カルテットの練習でそのまま使えました。", locale: "ja", createdAt: day(1) },
  { id: "demo-2", name: null, body: "（見本のコメント）ヴィオラのパート譜、印刷しても文字がつぶれず読みやすかったです。\n\n第3楽章の強弱記号だけ、総譜と少し違うようです。", locale: "ja", createdAt: day(6) },
  { id: "demo-3", name: "Sample B", body: "(Sample comment) Clean scan, easy to read on a tablet.", locale: "en", createdAt: day(20) },
];
/** コメントがまだ無いページの見え方も確かめられるように、この作品だけは 0 件にする */
const EMPTY_WORK = "bruch-kol-nidrei";
export const demoCommentsOf = (work: string): ScoreComment[] => (work === EMPTY_WORK ? [] : demoComments);
