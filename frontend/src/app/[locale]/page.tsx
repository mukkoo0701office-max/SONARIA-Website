import Container from "@/components/layout/Container";
import HeroCarousel from "@/components/home/HeroCarousel";
import PickupRow, { type PickupItem } from "@/components/home/PickupRow";
import TeacherQuickSearch from "@/components/home/TeacherQuickSearch";
import ScoreQuickSearch from "@/components/home/ScoreQuickSearch";
import SeasonalFriend from "@/components/layout/SeasonalFriend";
import HomeIntro from "@/components/home/HomeIntro";
import JsonLd from "@/components/seo/JsonLd";
import { composerLocales, composerOf, newestWorks, publishedComposers, suggestComposerList, workLocales, workSummaries, worksByComposer } from "@/data/scores/catalog";
import { pageBanners, pickupTeachersImage, siteImages } from "@/data/images";
import { navItemHref } from "@/data/navigation";
import { services } from "@/data/services";
import { pagePaths } from "@/data/site";
import { formations } from "@/data/works";
import { libraryPaths } from "@/data/scores/paths";
import { getDictionary } from "@/data/dictionaries";
import type { Metadata } from "next";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { isLocale, tr, localizedPath, type Locale } from "@/lib/i18n";
import { brand } from "@/data/brand";

type Props = { params: Promise<{ locale: string }> };

// トップページの title・canonical・hreflang（2026-12-11 SEO 監査: それまで title が「STRAURA」だけで、canonical と hreflang が無かった）
// title はテンプレート（「〇〇 | STRAURA」）を使わず「STRAURA｜何のサイトか」にする
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const meta = getDictionary(locale).meta;
  const title = `${meta.siteTitle}${locale === "ja" ? "｜" : " | "}${meta.homeTitle}`;
  const base = pageMetadata({ locale, path: pagePaths.home, title, description: meta.siteDescription });
  return { ...base, title: { absolute: title } };
}

// トップページ（トップページ改修指示書 v1.0）
// 構成: 見出し（h1・主要な入口） → メインビジュアル → 楽譜を探す → 講師を探す → ピックアップ（新着の楽譜・STRAURA Open・音楽サービス・Web・AI）。フッターは共通レイアウト
// 2026-12-07 運営者の指示: ピックアップをまとまりごとに複数並べる（ヘッダーのまとまりと同じ）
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

  // ---- ピックアップ（2026-12-07） ----
  const p = dict.homePickups;
  const newest: PickupItem[] = newestWorks(8).map((w) => ({
    key: w.id,
    href: localizedPath(workLocales(w).includes(locale) ? locale : "ja", libraryPaths.work(w.id)),
    title: tr(w.title, locale),
    body: tr(composerOf(w).short ?? composerOf(w).name, locale),
  }));
  const openItems: PickupItem[] = [
    { key: "scores", href: navItemHref("scores", locale), ...p.openItems.scores, image: siteImages.scores },
    { key: "teachers", href: navItemHref("teachers", locale), ...p.openItems.teachers, image: pickupTeachersImage },
    { key: "composers", href: navItemHref("composers", locale), ...p.openItems.composers, image: siteImages.profile },
    { key: "tuner", href: navItemHref("tuner", locale), ...p.openItems.tuner, image: pageBanners.tuner },
  ];
  // 音楽サービス（管理人の有料サービス。Web 事業は Web・AI の列へ）
  const musicItems: PickupItem[] = services
    .filter((sv) => sv.page !== "web")
    .map((sv) => ({ key: sv.key, href: localizedPath(locale, pagePaths[sv.page as Exclude<typeof sv.page, "web">]), ...dict.servicesPickup.items[sv.key], image: siteImages[sv.image] }));
  // Web・AI の列: ホームページ制作（個人向け・企業・事業者向け）と業務DX（2026-12-10 の整理）
  const webItems: PickupItem[] = (["personal", "company", "dx"] as const).map((k) => ({
    key: k,
    href: navItemHref(k, locale),
    ...p.webItems[k],
    ...(k === "personal" ? { image: siteImages.web } : {}),
  }));
  const rowLabels = { linkLabel: dict.common.learnMore, prevLabel: dict.servicesPickup.prev, nextLabel: dict.servicesPickup.next };

  // サイト全体の構造化データ（運営者は STRAURA という名称で表す。個人名は出さない）
  const ld = [
    { "@context": "https://schema.org", "@type": "WebSite", name: dict.meta.siteTitle, inLanguage: locale, ...(url ? { url } : {}) },
    { "@context": "https://schema.org", "@type": "Organization", name: brand.name, ...(absoluteUrl("/") ? { url: absoluteUrl("/") } : {}) },
  ];

  return (
    <>
      <JsonLd data={ld} />
      <Container width="wide" className="pt-6 lg:pt-10">
        <HomeIntro locale={locale} scoreCount={workSummaries.length} />
      </Container>

      {/* メインビジュアルは画面の端から端まで（2026-12-19 運営者の指示。左右の次の画像が端からのぞく形） */}
      {/* その上の縁に、季節のなかまが立つ。スマホは紹介文に重ならないよう専用の高さを取り、PC は紹介文の右の空きに立つ */}
      <Container width="wide" className="relative h-12 lg:h-8">
        <SeasonalFriend className="absolute bottom-0 right-4 h-12 lg:right-6 lg:h-28" />
      </Container>
      <div>
        <HeroCarousel locale={locale} />
      </div>

      {/* id はトップの見出しにある入口リンクの飛び先。固定ヘッダーに隠れないよう scroll-mt を付ける */}
      <section id="score-search" aria-labelledby="score-search-heading" className="mt-14 scroll-mt-32 lg:mt-20 ">
        <Container width="wide">
          <ScoreQuickSearch locale={locale} works={workSummaries} composers={topComposers} suggestComposers={suggestComposers} formations={formations.filter((f) => workSummaries.some((w) => (w.formations ?? [w.formation]).includes(f)))} />
        </Container>
      </section>

      <section id="teacher-search" aria-labelledby="teacher-search-heading" className="mt-10 scroll-mt-32 lg:mt-12 ">
        <Container width="wide">
          <TeacherQuickSearch locale={locale} />
        </Container>
      </section>

      {/* ピックアップ: まとまりごとの横スクロールの列。1 つおきに淡い面の帯に載せて、区切りを見えやすくする（2026-12-23 docs/decisions/0026） */}
      <section aria-labelledby="pickup-newest" className="mt-14 border-y border-line bg-paper py-10 lg:mt-20 lg:py-14">
        <Container width="wide">
          <PickupRow id="pickup-newest" heading={p.newest.heading} lead={p.newest.lead} items={newest} more={{ href: `${localizedPath(locale, pagePaths.scores)}#newest`, label: p.newest.more }} {...rowLabels} />
        </Container>
      </section>
      <section aria-labelledby="pickup-open" className="mt-10 lg:mt-14">
        <Container width="wide">
          <PickupRow id="pickup-open" heading={p.open.heading} lead={p.open.lead} items={openItems} {...rowLabels} />
        </Container>
      </section>
      <section aria-labelledby="pickup-music" className="mt-10 border-y border-line bg-paper py-10 lg:mt-14 lg:py-14">
        <Container width="wide">
          <PickupRow id="pickup-music" heading={p.music.heading} lead={p.music.lead} items={musicItems} note={dict.servicesPickup.note} {...rowLabels} />
        </Container>
      </section>
      <section aria-labelledby="pickup-web" className="mt-10 lg:mt-14">
        <Container width="wide">
          <PickupRow id="pickup-web" heading={p.web.heading} lead={p.web.lead} items={webItems} {...rowLabels} />
        </Container>
      </section>
    </>
  );
}
