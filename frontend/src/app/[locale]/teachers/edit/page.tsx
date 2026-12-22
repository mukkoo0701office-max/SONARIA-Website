import type { Metadata } from "next";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import Container from "@/components/layout/Container";
import TeacherEditForm from "@/components/teachers/TeacherEditForm";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).teacherEdit;
  // 本人だけが使うページ。検索エンジンには載せない
  return { title: t.pageTitle, description: t.lead, robots: { index: false, follow: false } };
}

// 講師の登録内容の変更（/teachers/edit/。決定 0014）。メールのワンタイムコードで本人を確かめる
export default async function TeacherEditPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const t = dict.teacherEdit;
  return (
    <Container className="pb-12">
      <Breadcrumbs
        label={dict.teacherProfile.breadcrumbLabel}
        items={[
          { label: dict.pages.home, href: localizedPath(locale, pagePaths.home) },
          { label: dict.pages.teachers, href: localizedPath(locale, pagePaths.teachers) },
          { label: t.pageTitle },
        ]}
      />
      <h1 className="mt-5 text-2xl leading-snug text-navy">{t.pageTitle}</h1>
      <p className="mb-6 mt-2 text-[14px] leading-relaxed text-muted">{t.lead}</p>
      <TeacherEditForm locale={locale} />
    </Container>
  );
}
