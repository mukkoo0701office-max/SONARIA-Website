import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import StudentRegisterForm from "@/components/lessons/StudentRegisterForm";
import { getDictionary } from "@/data/dictionaries";
import { siteImages } from "@/data/images";
import { lessonCopy, lessonLocales } from "@/data/lessonBooking";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

// レッスン予約システム（docs/lessons/LESSON_BOOKING_DESIGN.md）。日本語・英語のページだけ作る
export function generateStaticParams() {
  return lessonLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = lessonCopy(locale).register;
  // 個人情報を入れるフォームなので検索エンジンには載せない
  return { title: t.title, description: t.lead, robots: { index: false, follow: true } };
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = lessonCopy(locale).register;
  return (
    <>
      <PageHero image={siteImages.lessons} alt={getDictionary(locale).images.alt.lessons} title={t.title} lead={t.lead} />
      <Container className="pb-12 pt-6">
        <StudentRegisterForm locale={locale} />
      </Container>
    </>
  );
}
