import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { serviceLd } from "@/lib/structuredData";
import JsonLd from "@/components/seo/JsonLd";
import ServiceOrderForm from "@/components/orders/ServiceOrderForm";
import ContentPage from "@/components/ContentPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { getDictionary } from "@/data/dictionaries";
import { curatorPath, pagePaths } from "@/data/site";
import { lessonCopy, lessonLocales } from "@/data/lessonBooking";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.lessons;
  return pageMetadata({ locale, path: pagePaths.lessons, title: copy.title, description: copy.lead });
}

// 旧サイト（https://www.mukkoo0701music.jp/）の文章をもとにしたページ
export default async function LessonsPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const bookingLocale: Locale = (lessonLocales as readonly string[]).includes(locale) ? locale : "en";
  const lc = lessonCopy(bookingLocale);

  return (
    <>
      <JsonLd data={serviceLd(locale, pagePaths.lessons, dict.contentPages.lessons.title, dict.contentPages.lessons.lead)} />
      <ContentPage locale={locale} copy={dict.contentPages.lessons} image="lessons" form={{ heading: dict.contentCta.trial, node: <ServiceOrderForm locale={locale} fixedService="lesson" /> }}>
          {/* 2026-11-29: 生徒登録・予約（日本語・英語のページ。ほかの言語は英語のページへ） */}
          <ButtonLink href={localizedPath(bookingLocale, `${pagePaths.lessons}book/`)}>{lc.book.title}</ButtonLink>
          <ButtonLink href={localizedPath(bookingLocale, `${pagePaths.lessons}register/`)} variant="secondary">{lc.register.title}</ButtonLink>
          {/* 2026-12-01: 申込フォームのレッスンは体験レッスンだけ（継続は予約フォーム） */}
          <ButtonLink href="#order" variant="secondary">{dict.contentCta.trial}</ButtonLink>
          <ButtonLink href={localizedPath(locale, pagePaths.contact)} variant="secondary">{dict.contentCta.contact}</ButtonLink>
          <ButtonLink href={localizedPath(locale, curatorPath)} variant="secondary">{dict.contentCta.profile}</ButtonLink>
          {/* 2026-12-03 運営者の指示: 向山弦楽コミュニティはトップの主要導線から外し、レッスンと管理人のページから案内する */}
          <ButtonLink href={localizedPath(locale, pagePaths.community)} variant="secondary">{dict.pages.community}</ButtonLink>
          <ButtonLink href={localizedPath(locale, pagePaths.teachers)} variant="secondary">{dict.contentCta.teachers}</ButtonLink>
      </ContentPage>
    </>
  );
}
