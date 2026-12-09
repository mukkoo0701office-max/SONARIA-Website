import type { Metadata } from "next";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import LibraryBrowse from "@/components/library/LibraryBrowse";
import ScoreSearch from "@/components/scores/ScoreSearch";
import { getDictionary } from "@/data/dictionaries";
import { isSampleCatalog, suggestComposerList, workSummaries } from "@/data/scores/catalog";
import { works as demoWorks } from "@/data/works";
import { isLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { siteImages } from "@/data/images";
import PageHero from "@/components/layout/PageHero";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).scores;
  return pageMetadata({ locale, path: "/scores/", title: t.pageTitle, description: t.subtitle });
}

// 公開できる作品があればカタログ、まだ無いあいだはプレビューだけで説明用のデモデータ（画面に明記）。
// 実在しない楽譜を本番の検索結果に出さないため、本番でカタログが空なら結果も空にする
const isPreviewBuild = process.env.NEXT_PUBLIC_PREVIEW === "1";
const searchWorks = workSummaries.length > 0 ? workSummaries : isPreviewBuild ? demoWorks : [];
const isDemoData = workSummaries.length === 0 || isSampleCatalog;

export default async function ScoresPage({ params }: Props) {
  const { locale } = await params;
  const img = siteImages.scores;
  const dict = getDictionary(locale as Locale);
  const alt = dict.images.alt.scores;
  const t = dict.scores;
  return (
    <>
    {/* 見出し: トップのスライド「楽譜を探す」と同じ写真。寸法は他の下層ページと共通（PageHero） */}
    <PageHero image={img} alt={alt} title={t.headline} lead={t.subtitle}>
      <ScoreSearch locale={locale as Locale} works={searchWorks} isDemoData={isDemoData} suggestComposers={suggestComposerList(locale as Locale)} />
      <LibraryBrowse locale={locale as Locale} />
      {/* 広告は最下部に 1 枠（検索・ページ送りのボタンから離す。data/ads.ts の scores-search-bottom） */}
      <AdSenseSlot unit="scores-search-bottom" t={dict.library.adsense} />
    </PageHero>
    </>
  );
}
