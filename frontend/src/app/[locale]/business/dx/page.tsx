import type { Metadata } from "next";
import { BusinessShell, ConsultSection, ProductList } from "@/components/business/BusinessPage";
import { businessCopy, businessLocales, businessPaths } from "@/data/business";
import { isLocale, type Locale } from "@/lib/i18n";
import { businessHeroImages } from "@/data/images";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 業務DX 事業の紹介。商品は状態の表示だけで、購入・申し込みの導線は作らない。日本語・英語のページだけ作る
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = businessCopy(locale).dx;
  return pageMetadata({ locale, path: businessPaths.dx, title: t.title, description: t.lead, availableLocales: businessLocales });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = businessCopy(locale).dx;

  return (
    <BusinessShell locale={locale} title={t.title} lead={t.lead} image={businessHeroImages.dx}>
      <ProductList locale={locale} unit="dx" />
      <ConsultSection locale={locale} />
    </BusinessShell>
  );
}
