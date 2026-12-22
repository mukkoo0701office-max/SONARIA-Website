import type { Metadata } from "next";
import Link from "next/link";
import { BusinessShell, SectionHeading } from "@/components/business/BusinessPage";
import { businessCopy, businessLocales, businessPaths } from "@/data/business";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { businessHeroImages } from "@/data/images";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 事業紹介（音楽事業が中心。Web/DX は準備中）。日本語・英語のページだけ作る
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = businessCopy(locale).index;
  return pageMetadata({ locale, path: businessPaths.index, title: t.title, description: t.lead, availableLocales: businessLocales });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = businessCopy(locale).index;
  const units = [
    { key: "music", copy: t.music, href: localizedPath(locale, "/") },
    { key: "web", copy: t.web, href: localizedPath(locale, businessPaths.web) },
    { key: "dx", copy: t.dx, href: localizedPath(locale, businessPaths.dx) },
  ] as const;

  return (
    <BusinessShell locale={locale} title={t.title} lead={t.lead} image={businessHeroImages.hub}>
      {units.map((u) => (
        <section key={u.key} className="mt-8" aria-labelledby={`unit-${u.key}`}>
          <SectionHeading id={`unit-${u.key}`}>{u.copy.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{u.copy.body}</p>
          <Link href={u.href} className="mt-2 inline-block text-[13px] text-navy underline">
            {u.copy.link}
          </Link>
        </section>
      ))}
      <p className="mt-10 rounded-button bg-paper p-4 text-[13px] leading-relaxed text-muted">{t.notice}</p>
    </BusinessShell>
  );
}
