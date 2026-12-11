import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { communityHeader } from "@/data/images";
import ContentPage from "@/components/ContentPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { getDictionary } from "@/data/dictionaries";
import { externalLinks, curatorPath, pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.community;
  return pageMetadata({ locale, path: pagePaths.community, title: copy.title, description: copy.lead });
}

// 旧サイト（https://www.mukkoo0701music.jp/）の文章をもとにしたページ
export default async function CommunityPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);

  return (
    <ContentPage locale={locale} copy={dict.contentPages.community} image="community" banner={{ image: communityHeader, alt: dict.images.communityHeader }}>
        <ButtonLink href={externalLinks.community} external>
          {dict.community.externalLinkLabel}
          <span className="text-[11px] opacity-80">· {dict.common.externalSite}</span>
        </ButtonLink>
        <ButtonLink href={localizedPath(locale, curatorPath)} variant="secondary">{dict.contentCta.profile}</ButtonLink>
    </ContentPage>
  );
}
