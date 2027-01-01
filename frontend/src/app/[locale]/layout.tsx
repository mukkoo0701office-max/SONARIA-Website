import type { Metadata } from "next";
import { siteIcons } from "@/data/brandIcons";
import { notFound } from "next/navigation";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import TrackingGate from "@/components/analytics/TrackingGate";
import AdSenseLoader from "@/components/ads/AdSenseLoader";
import { adsenseEnv } from "@/data/ads";
import SiteFooter from "@/components/layout/SiteFooter";
import BackToTop from "@/components/layout/BackToTop";
import StandaloneNavBar from "@/components/layout/StandaloneNavBar";
import SiteHeader from "@/components/layout/SiteHeader";
import TranslationNotice from "@/components/layout/TranslationNotice";
import Seasonal from "@/components/layout/Seasonal";
import Reveal from "@/components/layout/Reveal";
import ShareButtons from "@/components/layout/ShareButtons";
import { composerLocales, publishedComposers } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { pagePaths } from "@/data/site";
import { toolPaths } from "@/data/tools";
import { partialLocalePaths } from "@/lib/localeAvailability";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, localeConfig, localizedPath, locales } from "@/lib/i18n";
import { isIndexable, siteUrl, siteVerification } from "@/lib/seo";
import "../globals.css";
import "../season-colors.css";

// 静的書き出しのため、/ja と /en だけを事前に生成し、それ以外の言語は 404 にする
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);


  return {
    title: { default: dict.meta.siteTitle, template: `%s | ${dict.meta.siteTitle}` },
    description: dict.meta.siteDescription,
    ...siteIcons,
    openGraph: {
      siteName: dict.meta.siteTitle,
      title: dict.meta.siteTitle,
      description: dict.meta.siteDescription,
      type: "website",
      locale: localeConfig(locale).ogLocale,
    },
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    // Search Console・Bing Webmaster Tools の所有確認（環境変数があるときだけ）
    ...(siteVerification() ? { verification: siteVerification() } : {}),
    // AdSense のサイトの確認（meta タグ方式。広告の配信とは別。ID が設定されたときだけ。lib/adsense.ts）
    ...(adsenseEnv.client ? { other: { "google-adsense-account": adsenseEnv.client } } : {}),
    // 検索エンジンへの掲載は NEXT_PUBLIC_INDEXABLE=1 の本番ビルドだけ（lib/seo.ts）。プレビューは常に noindex
    ...(isIndexable ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  // 一部の言語にしかないページ（言語の切り替えで、無いページへリンクしないため）
  const partial = partialLocalePaths();
  // 誕生日を出せる作曲家（作曲家データに年月日まであり、作品ページがあるものだけ）
  const birthdayComposers = publishedComposers
    .filter((c) => typeof c.born === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.born))
    .map((c) => {
      // 作曲家ページは紹介文がある言語にしか作らない。無い言語では日本語のページへ（2026-12-08 修正: シベリウスの誕生日に英語ほかで 404 になっていた）
      const lang = locale === "ja" ? "ja" : "en";
      return { id: c.id, born: c.born as string, name: c.short?.[lang] ?? c.name[lang], href: localizedPath(composerLocales(c).includes(locale) ? locale : "ja", libraryPaths.composer(c.id)) };
    });
  return (
    <html lang={localeConfig(locale).htmlLang}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-button focus:bg-card focus:px-4 focus:py-2"
        >
          {dict.common.skipToContent}
        </a>
        <SiteHeader locale={locale} partial={partial} />
        {/* 季節の差し色・土日と記念日のひとこと（2026-12-07 運営者の指示。背景の柄は 2027-01-01 に外した。docs/decisions/0045） */}
        <Seasonal
          copy={dict.seasonal}
          composers={birthdayComposers}
          links={{ scores: localizedPath(locale, pagePaths.scores), tuner: localizedPath(locale, toolPaths.tuner) }}
        />
        <TranslationNotice locale={locale} />
        {/* 各ページが自分で幅を決める（トップは広め、検索ページは承認済みの 780px） */}
        <main id="main" className="flex-1">
          {children}
        </main>
        {/* 各ページのシェアボタン（2026-12-07 運営者の指示） */}
        {/* 合言葉が URL に入るページ（事前の質問フォーム）では出さない（lib/noTracking.ts） */}
        <TrackingGate>
          <ShareButtons copy={dict.share} />
        </TrackingGate>
        <SiteFooter locale={locale} partial={partial} />
        {/* 下の区画のカードが、画面に入ったときに浮かぶ（2026-12-23） */}
        <Reveal />
        <BackToTop label={dict.common.backToTop} />
        {/* ホーム画面から開いたときだけ出す、戻る・アドレスバーの操作バー（2026-12-11 運営者の指示）。レッスン予約のページもこのレイアウトの中 */}
        <StandaloneNavBar copy={dict.standaloneNav} locale={locale} scoresPath={pagePaths.scores} />
        {/* 事前の質問フォームなど、合言葉が URL に入るページでは解析を読み込まない（lib/noTracking.ts） */}
        <TrackingGate>
          <GoogleAnalytics />
        </TrackingGate>
        <AdSenseLoader />
      </body>
    </html>
  );
}
