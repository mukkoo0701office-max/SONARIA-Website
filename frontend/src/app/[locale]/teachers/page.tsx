import type { Metadata } from "next";
import { pageMetadata, teachersIndexable } from "@/lib/seo";
import { pagePaths } from "@/data/site";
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
  // 2026-12-09 審査対策: 掲載中の講師がいない間は、検索エンジンに載せない（中身の無い一覧ページを作らない）。
  // 2026-12-10（決定 0014）: 講師はページを開いたときに読むため、ビルドの時点では人数が分からない。
  // 講師が掲載されたら、運営者がリポジトリ変数 TEACHERS_INDEXABLE=1 を登録して載せる（lib/seo.ts の teachersIndexable）
  return pageMetadata({ locale, path: pagePaths.teachers, title: t.pageTitle, description: t.lead, noindex: !teachersIndexable });
}

// 講師検索。本番では掲載中の講師だけ（データベースから読む）、プレビューでは表示確認用のデモデータも表示する（src/lib/teachers/useTeachers.ts）
export default async function TeachersPage({ params }: Props) {
  const { locale } = await params;
  const dict = getDictionary(locale as Locale);
  const photo = homeCardPhotos.teachers;
  return (
    <>
      {/* 見出し: トップの「講師を探す」と同じレッスン室の写真。寸法は他の下層ページと共通（PageHero） */}
      <PageHero image={{ src: `${photo.base}.jpg`, width: photo.width, height: photo.height, focus: "50% 55%" }} alt={dict.images.homeCardTeachers} title={dict.teachers.headline} lead={dict.teachers.lead}>
        <TeacherSearch locale={locale as Locale} />
      </PageHero>
    </>
  );
}
