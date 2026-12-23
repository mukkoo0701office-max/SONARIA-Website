import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import PageHero from "@/components/layout/PageHero";
import { pageBanners } from "@/data/images";
import TeacherRegistrationForm from "@/components/teachers/TeacherRegistrationForm";
import TeacherRegisterIntro from "@/components/teachers/TeacherRegisterIntro";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).teacherRegister;
  // 送信機能が接続されるまでは検索エンジンに載せない
  return pageMetadata({ locale, path: pagePaths.teacherRegister, title: t.pageTitle, description: t.pageLead, noindex: true });
}

// 講師登録の申請ページ（PR #24 §2）。講師ごとのブログではなく、登録フォーム専用のページ。
// 申請は AI（在籍・卒業の確認）か管理人の確認を通った講師だけを掲載する（決定 0014）。掲載はデータベースから読み、ビルドは要らない
export default async function TeacherRegisterPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const t = dict.teacherRegister;

  return (
    <PageHero
      image={pageBanners.teacherRegister}
      alt=""
      title={t.pageTitle}
      lead={t.pageLead}
      before={<Breadcrumbs
        label={dict.teacherProfile.breadcrumbLabel}
        items={[
          { label: dict.pages.home, href: localizedPath(locale, pagePaths.home) },
          { label: dict.pages.teachers, href: localizedPath(locale, pagePaths.teachers) },
          { label: dict.pages.teacherRegister },
        ]}
      />}
    >
      <TeacherRegisterIntro t={t} />

      <div className="mb-6 mt-4 grid gap-4 sm:grid-cols-2">
        <section className="rounded-card border border-line bg-card p-5">
          <h2 data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy">{t.stepsHeading}</h2>
          <ol className="mt-3 grid list-decimal gap-1.5 pl-5 text-[14px] leading-relaxed">
            {t.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
        <section className="rounded-card border border-line bg-card p-5">
          <h2 data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy">{t.rulesHeading}</h2>
          <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[14px] leading-relaxed">
            {t.rules.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      </div>

      <TeacherRegistrationForm locale={locale} />
    </PageHero>
  );

}
