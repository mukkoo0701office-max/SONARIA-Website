import type { Metadata } from "next";
import { BusinessShell, ConsultSection, ProductList, SectionHeading } from "@/components/business/BusinessPage";
import ButtonLink from "@/components/ui/ButtonLink";
import { businessCopy, businessLocales, businessPaths } from "@/data/business";
import { templateSalesPath } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// Web・AI 事業の紹介（docs/decisions/0006）。3 本柱のうちテンプレートだけ販売ページ（体験版）へ案内する。
// 購入・申し込みの導線は作らない（販売開始は運営者の承認後）。日本語・英語のページだけ作る
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = businessCopy(locale).web;
  return pageMetadata({ locale, path: businessPaths.web, title: t.title, description: t.lead, availableLocales: businessLocales });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = businessCopy(locale).web;

  return (
    <BusinessShell locale={locale} title={t.title} lead={t.lead}>
      <section className="mt-10" aria-labelledby="web-services">
        <SectionHeading id="web-services">{t.servicesHeading}</SectionHeading>
        <ul className="mt-4 grid gap-4">
          {t.services.map((s, i) => (
            <li key={s.id} className="rounded-card border border-line bg-paper p-5">
              <h3 className="text-[15px] font-bold text-navy">
                <span aria-hidden="true">{String.fromCharCode(65 + i)}. </span>
                {s.name}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed">{s.body}</p>
              {s.link && (
                <div className="mt-4">
                  <ButtonLink href={localizedPath(locale, templateSalesPath)}>{s.link}</ButtonLink>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      {/* テンプレートは上のサービスで案内するので、開発中の商品の一覧からは外す */}
      <ProductList locale={locale} unit="web" exclude={["homepage-template"]} />
      {/* 実績は運営者が確認したものだけ（2026-12-01: SONARIA 本体と iOS 音楽アプリ） */}
      <section className="mt-10" aria-labelledby="web-achievements">
        <SectionHeading id="web-achievements">{t.achievementsHeading}</SectionHeading>
        <dl className="mt-4 grid gap-4">
          {t.achievements.map((a) => (
            <div key={a.name}>
              <dt className="text-[14px] font-bold">{a.name}</dt>
              <dd className="mt-1 text-[14px] leading-relaxed">{a.body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <ConsultSection locale={locale} />
    </BusinessShell>
  );
}
