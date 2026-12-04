import Container from "@/components/layout/Container";
import HeroCarousel from "@/components/home/HeroCarousel";
import ServicePickup from "@/components/home/ServicePickup";
import TeacherQuickSearch from "@/components/home/TeacherQuickSearch";
import ScoreQuickSearch from "@/components/home/ScoreQuickSearch";
import HomeIntro from "@/components/home/HomeIntro";
import JsonLd from "@/components/seo/JsonLd";
import { homeWebEntry, templateSalesPath } from "@/data/webTemplates";
import { composerLocales, publishedComposers, suggestComposerList, workSummaries, worksByComposer } from "@/data/scores/catalog";
import { formations } from "@/data/works";
import { libraryPaths } from "@/data/scores/paths";
import { getDictionary } from "@/data/dictionaries";
import { absoluteUrl } from "@/lib/seo";
import { tr, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

// トップページ（トップページ改修指示書 v1.0）
// 構成: 見出し（h1・主要な入口） → メインビジュアル → 楽譜を探す → 講師を探す → ピックアップ（有料サービス）。フッターは共通レイアウト
// 2026-12-03: h1 を読み上げ専用から画面に見える見出しに変更（自動で切り替わるスライドだけでは、サイトが何かが固定されないため）
export default async function HomePage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);

  const url = absoluteUrl(`/${locale}/`);
  // 作品数の多い作曲家（最大 8 人）。リンク先は実在する作曲家ページだけ
  const topComposers = [...publishedComposers]
    .sort((a, b) => worksByComposer(b.id).length - worksByComposer(a.id).length || a.name.en.localeCompare(b.name.en))
    .slice(0, 8)
    .map((c) => ({ id: c.id, name: tr(c.short ?? c.name, locale), href: localizedPath(composerLocales(c).includes(locale) ? locale : "ja", libraryPaths.composer(c.id)) }));
  // 入力補完の候補に使う作曲家（作品がある全員）。リンク先は実在するページだけ
  const suggestComposers = suggestComposerList(locale);

  // サイト全体の構造化データ（運営者は SONARIA という名称で表す。個人名は出さない）
  const ld = [
    { "@context": "https://schema.org", "@type": "WebSite", name: dict.meta.siteTitle, inLanguage: locale, ...(url ? { url } : {}) },
    { "@context": "https://schema.org", "@type": "Organization", name: "SONARIA", ...(absoluteUrl("/") ? { url: absoluteUrl("/") } : {}) },
  ];

  return (
    <>
      <JsonLd data={ld} />
      <Container width="wide" className="pt-6 lg:pt-10">
        <HomeIntro locale={locale} scoreCount={workSummaries.length} scoresAnchor="#score-search" teachersAnchor="#teacher-search" />
      </Container>

      <Container width="wide" className="mt-6 lg:mt-8">
        <HeroCarousel locale={locale} />
      </Container>

      {/* id はトップの見出しにある入口リンクの飛び先。固定ヘッダーに隠れないよう scroll-mt を付ける */}
      <section id="score-search" aria-labelledby="score-search-heading" className="mt-14 scroll-mt-28 lg:mt-20 xl:scroll-mt-40">
        <Container width="wide">
          <ScoreQuickSearch locale={locale} works={workSummaries} composers={topComposers} suggestComposers={suggestComposers} formations={formations.filter((f) => workSummaries.some((w) => w.formation === f))} />
        </Container>
      </section>

      <section id="teacher-search" aria-labelledby="teacher-search-heading" className="mt-10 scroll-mt-28 lg:mt-12 xl:scroll-mt-40">
        <Container width="wide">
          <TeacherQuickSearch locale={locale} />
        </Container>
      </section>

      <section aria-labelledby="pickup-heading" className="mt-14 lg:mt-20">
        <Container width="wide">
          <ServicePickup locale={locale} />
        </Container>
      </section>

      {/* Web 制作への入口（docs/decisions/0007）。音楽事業より目立たせないよう、最後に小さな帯で置く。日英のページだけ */}
      {(locale === "ja" || locale === "en") && (
        <Container width="wide" className="mt-10 lg:mt-14">
          <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-card border border-line bg-card px-5 py-4 text-[13px]">
            <span>{homeWebEntry[locale].text}</span>
            <a href={`${localizedPath(locale, templateSalesPath)}#templates`} className="font-semibold text-navy underline">
              {homeWebEntry[locale].button}
            </a>
          </p>
        </Container>
      )}
    </>
  );
}
