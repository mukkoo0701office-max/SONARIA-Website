import type { Metadata } from "next";
import { BusinessShell, ConsultSection, ProductList, SectionHeading } from "@/components/business/BusinessPage";
import { businessCopy, businessLocales, businessPaths } from "@/data/business";
import { isLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// Web 事業の紹介。商品は状態の表示だけで、購入・申し込みの導線は作らない。日本語・英語のページだけ作る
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
      <ProductList locale={locale} unit="web" />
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
