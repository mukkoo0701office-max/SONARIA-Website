import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import TeacherSearch from "@/components/teachers/TeacherSearch";
import PageHero from "@/components/layout/PageHero";
import { homeCardPhotos } from "@/data/images";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).teachers;
  return { title: t.pageTitle, description: t.lead };
}

// 講師検索。本番では公開済みの講師だけ、プレビューでは表示確認用のデモデータも表示する（src/data/teachers.ts）
export default async function TeachersPage({ params }: Props) {
  const { locale } = await params;
  const dict = getDictionary(locale as Locale);
  const photo = homeCardPhotos.teachers;
  return (
    <>
      {/* 見出し: トップの「講師を探す」と同じレッスン室の写真。寸法は他の下層ページと共通（PageHero） */}
      <PageHero image={{ src: `${photo.base}.jpg`, width: photo.width, height: photo.height, focus: "50% 55%" }} alt={dict.images.homeCardTeachers} title={dict.teachers.headline} lead={dict.teachers.lead} />
      <Container className="pb-12">
        <TeacherSearch locale={locale as Locale} />
      </Container>
    </>
  );
}
