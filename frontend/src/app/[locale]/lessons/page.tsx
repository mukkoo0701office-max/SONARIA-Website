import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { serviceLd } from "@/lib/structuredData";
import JsonLd from "@/components/seo/JsonLd";
import BlogTeaser from "@/components/blog/BlogTeaser";
import ContentPage from "@/components/ContentPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { getDictionary } from "@/data/dictionaries";
import { curatorPath, pagePaths } from "@/data/site";
import { curatorPortrait } from "@/data/images";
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
      {/* 2026-12-13 運営者の決定: 例外として、個人レッスンのページに管理人の写真と名前を出してよい（docs/decisions/0016-lessons-curator-photo-20261213.md）。写真は /about/#curator と同じもの */}
      <ContentPage locale={locale} copy={dict.contentPages.lessons} image="lessons" portrait={{ image: curatorPortrait, alt: dict.images.curatorPortrait }}>
          {/* 2026-12-19 運営者の指示: 体験レッスンの入り口をなくし「生徒登録 → 予約システム」だけにする。
              大きなボタンは生徒登録の1つだけ。登録済みの生徒の予約・管理人のプロフィール・向山弦楽コミュニティ
              （2026-12-03 の決定で、レッスンと管理人のページから案内する）は小さな文字のリンクにまとめる（2026-12-13 の整理整頓のまま） */}
          <div className="w-full">
            <ButtonLink href={localizedPath(bookingLocale, `${pagePaths.lessons}register/`)}>{dict.contentCta.register}</ButtonLink>
            <ul className="mt-3 flex flex-wrap gap-x-5 text-[14px]">
              <li>
                <Link href={localizedPath(bookingLocale, `${pagePaths.lessons}book/`)} className="inline-flex min-h-[44px] items-center text-navy underline">
                  {lc.book.title}
                </Link>
              </li>
              <li>
                <Link href={localizedPath(locale, curatorPath)} className="inline-flex min-h-[44px] items-center text-navy underline">
                  {dict.contentCta.profile}
                </Link>
              </li>
              <li>
                <Link href={localizedPath(locale, pagePaths.community)} className="inline-flex min-h-[44px] items-center text-navy underline">
                  {dict.pages.community}
                </Link>
              </li>
            </ul>
            {/* 2026-12-26 運営者の指示: レッスンのページからブログへ（docs/decisions/0037）。申込のボタンより下に置く */}
            <BlogTeaser locale={locale} />
          </div>
      </ContentPage>
    </>
  );
}
