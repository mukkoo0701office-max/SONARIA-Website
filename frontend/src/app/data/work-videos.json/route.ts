import { composerOf, works } from "@/data/scores/catalog";
import { WORK_VIDEO_PICKS } from "@/data/scores/workVideoPicks";
import { performanceWhole } from "@/lib/performanceParts";

export const dynamic = "force-static";

// 作品ページの演奏動画（YouTube）を選ぶ定期処理が読む作品の一覧（2026-12-12 運営者の承認）。
// 読む側: supabase/functions/work-videos-refresh（PUBLIC_SITE_URL/data/work-videos.json を取得する）と、管理画面の「演奏動画」（作品名の表示）。
// 作品の正本は catalog.json（サイトの書き出し）なので、データベースに作品の一覧を二重に持たない。公開済みの作品だけが載る。
// 中身は検索・照合に要る項目だけ（作品 ID・作曲家の名前・曲名・作品番号・編成・全曲とみなす長さの目安・決めた動画の ID）。公開ページに出ている情報と同じで、個人情報は含まない
export function GET() {
  const list = works.map((w) => {
    const c = composerOf(w);
    return {
      id: w.id,
      composer: {
        en: c.name.en,
        short: c.short?.en,
        original: c.name.original,
        ja: c.name.ja,
        shortJa: c.short?.ja,
        aliases: c.aliases ?? [],
      },
      title: { en: w.title.en, ja: w.title.ja, original: w.title.original },
      catalog: w.catalog ?? [],
      scoring: w.scoring,
      whole: performanceWhole(w),
      pick: WORK_VIDEO_PICKS[w.id]?.id, // 作品ごとに決めた動画（自動の検索より先に付ける）
    };
  });
  return Response.json({ version: 1, works: list });
}
