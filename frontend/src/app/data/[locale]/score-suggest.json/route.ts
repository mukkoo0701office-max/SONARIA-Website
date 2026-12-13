import { suggestComposerList, workSummaries } from "@/data/scores/catalog";
import { locales, type Locale } from "@/lib/i18n";

export const dynamic = "force-static";
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// ヘッダーの楽譜検索（components/layout/HeaderScoreSearch.tsx）が使う、入力補完の材料（2026-12-13 claude-hub Issue #261）。
// どのページにも出る検索なので、作品の一覧をページに埋め込まず、検索欄を使い始めたときにだけこの JSON を読む。
// 中身はトップの簡易検索・楽譜検索ページに渡しているものと同じ（workSummaries・suggestComposerList）
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (locales as readonly string[]).includes(raw) ? (raw as Locale) : "ja";
  return Response.json({ works: workSummaries, composers: suggestComposerList(locale) });
}
