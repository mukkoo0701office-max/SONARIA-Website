import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import SalesViewTracker from "@/components/analytics/SalesViewTracker";
import ButtonLink from "@/components/ui/ButtonLink";
import { ConditionBadges, SectionHeading } from "@/components/business/BusinessPage";
import { businessHeroImages } from "@/data/images";
import { withBasePath } from "@/lib/paths";
import CompanyOverview from "@/components/business/CompanyOverview";
import WebConsultForm from "@/components/forms/WebConsultForm";
import { businessLocales } from "@/data/business";
import { companyCopy, webCompanyGuidePath, webCompanyPath, webEstimateAnchor } from "@/data/webCompany";
import { pagePaths } from "@/data/site";
import { previewImage } from "@/data/webTemplates";
import { isLocale, localizedPath } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import PageToc from "@/components/layout/PageToc";
import { companyToc } from "@/data/pageToc";

type Props = { params: Promise<{ locale: string }> };

// 企業・事業者向けのホームページ制作（2026-12-10 の整理で新設。旧 /business/web/consult/ の見積もりフォームを #estimate に統合）。日本語・英語とも全体を出す。
// 並び: 1 価値提案 → 2 対応できること（＋料金）→ 3 事例 → 4 流れ → 5 見積もりフォーム（機能のチップはフォームの中）と資料へのリンク
// - 料金は priceRange が null の間は「個別お見積もり」だけ（data/webCompany.ts）
// - 「対応できること」は STRAURA で実際に動いている仕組みだけ。事例は STRAURA 自身のサイトだけ（自社サイトの事例と明記）
// - 見積もりフォームは受付関数を変えない（WebConsultForm の variant="company"）
// - サービス資料（/company/guide/）は日本語だけのため、英語のページからはリンクしない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー・ゴールドは見出しの線だけ）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = companyCopy(locale).meta;
  return pageMetadata({ locale, path: webCompanyPath, title: m.title, description: m.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: m.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale: "ja" | "en" = raw === "ja" ? "ja" : "en";
  const t = companyCopy(locale);
  const guide = locale === "ja" ? localizedPath("ja", webCompanyGuidePath) : null;
  const card = "rounded-card border border-line bg-card px-6 py-6 sm:px-10 sm:py-8";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <PageToc locale={locale} items={companyToc[locale]} />
      <SalesViewTracker product="web" />
      {/* 1 価値提案 */}
      <section aria-labelledby="wc-title" className="overflow-hidden rounded-card border border-line bg-paper">
        <div className="grid lg:grid-cols-[1.2fr_1fr]">
          <div className="px-6 py-7 sm:px-10 sm:py-9">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        <h1 id="wc-title" className="mt-2 text-balance font-brand text-[30px] leading-snug text-navy sm:text-[40px]">
          {t.hero.titleParts.map((part) => (
            <span key={part} className="inline-block">
              {part}
            </span>
          ))}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed">{t.hero.lead}</p>
        <ConditionBadges items={t.hero.badges} className="mt-4" />
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={`#${webEstimateAnchor}`}>{t.hero.estimate}</ButtonLink>
          {guide && (
            <Link href={guide} className="text-[13px] text-navy underline">
              {t.hero.guide}
            </Link>
          )}
        </div>
          </div>
          {/* 見出し画像（2026-12-22 向山さんの依頼）。スマホは見出しの上に横長の帯（3:1）、PC は右の列いっぱい。装飾なので alt は空 */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img
            src={withBasePath(businessHeroImages.company.src)}
            width={businessHeroImages.company.width}
            height={businessHeroImages.company.height}
            alt=""
            decoding="async"
            style={businessHeroImages.company.focus ? { objectPosition: businessHeroImages.company.focus } : undefined}
            className="order-first aspect-[3/1] w-full object-cover lg:order-none lg:aspect-auto lg:h-full"
          />
        </div>
      </section>

      <CompanyOverview locale={locale} className={`mt-6 ${card}`} />

      {/* 5 見積もりフォーム（旧 /business/web/consult/。受付は同じ受付関数・管理画面の案件） */}
      <section id={webEstimateAnchor} aria-labelledby="wc-estimate" className="mt-8 scroll-mt-32">
        <SectionHeading id="wc-estimate">{t.estimate.heading}</SectionHeading>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{t.estimate.lead}</p>
        {guide && (
          <p className="mt-2">
            <Link href={guide} className="text-[13px] text-navy underline">
              {t.estimate.guideLink}
            </Link>
          </p>
        )}
        <div className="mt-6">
          <WebConsultForm locale={locale} variant="company" />
        </div>
      </section>

      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <Link href={localizedPath(locale, pagePaths.webTerms)} className="text-navy underline">
          {t.legal.terms}
        </Link>
        <Link href={localizedPath(locale, pagePaths.commerce)} className="text-navy underline">
          {t.legal.commerce}
        </Link>
      </p>
    </Container>
  );
}
