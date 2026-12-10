import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import TeacherProfile from "@/components/teachers/TeacherProfile";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  // 講師の内容はページを開いたときに読む（決定 0014）。静的な HTML はどの講師でも同じで、canonical も 1 つになるため、検索エンジンには載せない
  return isLocale(locale) ? { title: getDictionary(locale).teacherProfile.pageTitle, robots: { index: false, follow: true } } : {};
}

// 講師の簡易プロフィール（/teachers/profile/?id=...）
export default async function TeacherProfilePage({ params }: Props) {
  const { locale } = await params;
  return (
    <Container className="pb-12">
      <TeacherProfile locale={locale as Locale} />
    </Container>
  );
}
