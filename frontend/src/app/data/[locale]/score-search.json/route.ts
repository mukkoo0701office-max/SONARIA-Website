import { suggestComposerList, workSummaries } from "@/data/scores/catalog";
import { locales, type Locale } from "@/lib/i18n";

export const dynamic = "force-static";
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// ヘッダーの楽譜検索（2026-12-13 claude-hub #261）が、入力補完のために読む作品と作曲家の一覧。
// どのページにもカタログ全体を埋め込まないよう、言語ごとの JSON にして、検索欄を開いたときだけ読む（楽譜リストの索引と同じ方式）
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (locales as readonly string[]).includes(raw) ? (raw as Locale) : "ja";
  return Response.json({ works: workSummaries, composers: suggestComposerList(locale) });
}
