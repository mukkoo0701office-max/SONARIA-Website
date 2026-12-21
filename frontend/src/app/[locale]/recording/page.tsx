import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { serviceLd } from "@/lib/structuredData";
import JsonLd from "@/components/seo/JsonLd";
import ServiceOrderForm from "@/components/orders/ServiceOrderForm";
import ContentPage from "@/components/ContentPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { getDictionary } from "@/data/dictionaries";
import { curatorPath, pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.recording;
  return pageMetadata({ locale, path: pagePaths.recording, title: copy.title, description: copy.lead });
}

// 旧サイト（https://www.mukkoo0701music.jp/）の文章をもとにしたページ
export default async function RecordingPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);

  return (
    <>
      <JsonLd data={serviceLd(locale, pagePaths.recording, dict.contentPages.recording.title, dict.contentPages.recording.lead)} />
      <ContentPage locale={locale} copy={dict.contentPages.recording} image="recording" toc form={{ heading: dict.contentCta.apply, node: <ServiceOrderForm locale={locale} fixedService="recording" /> }}>
          <ButtonLink href="#order">{dict.contentCta.apply}</ButtonLink>
          <ButtonLink href={localizedPath(locale, pagePaths.contact)} variant="secondary">{dict.contentCta.contact}</ButtonLink>
          <ButtonLink href={localizedPath(locale, curatorPath)} variant="secondary">{dict.contentCta.profile}</ButtonLink>
      </ContentPage>
    </>
  );
}
