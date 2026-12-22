import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { serviceLd } from "@/lib/structuredData";
import JsonLd from "@/components/seo/JsonLd";
import ServiceOrderForm from "@/components/orders/ServiceOrderForm";
import ContentPage from "@/components/ContentPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.bowing;
  return pageMetadata({ locale, path: pagePaths.bowing, title: copy.title, description: copy.lead });
}

// 旧サイト（https://www.mukkoo0701music.jp/）の文章をもとにしたページ
export default async function BowingPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);

  return (
    <>
      <JsonLd data={serviceLd(locale, pagePaths.bowing, dict.contentPages.bowing.title, dict.contentPages.bowing.lead)} />
      <ContentPage locale={locale} copy={dict.contentPages.bowing} image="bowing" toc form={{ heading: dict.contentCta.apply, node: <ServiceOrderForm locale={locale} fixedService="bowing" /> }}>
          <ButtonLink href="#order">{dict.contentCta.apply}</ButtonLink>
          <ButtonLink href={localizedPath(locale, pagePaths.contact)} variant="secondary">{dict.contentCta.contact}</ButtonLink>
          <ButtonLink href={localizedPath(locale, pagePaths.scores)} variant="secondary">{dict.pages.scores}</ButtonLink>
      </ContentPage>
    </>
  );
}
