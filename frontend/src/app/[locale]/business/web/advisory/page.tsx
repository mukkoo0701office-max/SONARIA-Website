import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import Container from "@/components/layout/Container";
import SalesViewTracker from "@/components/analytics/SalesViewTracker";
import { ConditionBadges, SectionHeading } from "@/components/business/BusinessPage";
import { businessHeroImages } from "@/data/images";
import { withBasePath } from "@/lib/paths";
import AdvisoryOffer from "@/components/advisory/AdvisoryOffer";
import { advisoryTermsPath } from "@/data/advisory";
import { businessLocales } from "@/data/business";
import { pagePaths } from "@/data/site";
import { advisoryLpCopy, advisoryLpPath, adsLpPath } from "@/data/webAdvisory";
import { webIndexPath } from "@/data/webSales";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import PageToc from "@/components/layout/PageToc";
import { advisoryToc } from "@/data/pageToc";

type Props = { params: Promise<{ locale: string }> };

// Web・AI 顧問の販売ページ（LP。日本語・英語。2026-12-13 claude-hub Issue #177）
// - 最初の画面で「業者に頼まず、自分でサイトを直せるようになる」が分かるようにする
// - 料金は AdvisoryOffer がデータベースから読む。未設定のあいだは「料金は準備中」で、申込のボタンは出ない
// - 申込のページと支払いの仕組みは #175（docs/payments/ADVISORY_DESIGN.md）。このページは案内だけ
// - 回数・時間は利用規約（data/advisoryTerms.ts）と同じ。tests/webAdvisory.test.mjs で突き合わせる
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー・見出しの金の線）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = advisoryLpCopy(locale).meta;
  return pageMetadata({ locale, path: advisoryLpPath, title: m.title, description: m.description, availableLocales: businessLocales });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "ja" ? "ja" : "en";
  const t = advisoryLpCopy(locale);
  const card = "rounded-card border border-line bg-card px-6 py-6 sm:px-10 sm:py-8";
  const contact = localizedPath(locale, pagePaths.contact);

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <PageToc locale={locale} items={advisoryToc[locale === "ja" ? "ja" : "en"]} />
      <SalesViewTracker product="advisory" />
      {/* 1 最初の画面: 何の商品で、何が得られるか */}
      <section aria-labelledby="wa-title" className="overflow-hidden rounded-card border border-line bg-paper">
        <div className="grid lg:grid-cols-[1.2fr_1fr]">
          <div className="px-6 py-7 sm:px-10 sm:py-9">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        {/* 語の切れ目（titleParts）でだけ改行する。320px で単語の途中で切れないように */}
        <h1 id="wa-title" className="mt-2 text-balance font-brand text-[28px] leading-snug text-navy sm:text-[40px]">
          {t.hero.titleParts.map((part, i) => (
            <Fragment key={part}>
              {/* 英語は区切りのあいだに空白を入れる（日本語は詰めて並べる） */}
              {i > 0 && locale !== "ja" && " "}
              <span className="inline-block">{part}</span>
            </Fragment>
          ))}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed">{t.hero.lead}</p>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">{t.hero.forWhom}</p>
        <ConditionBadges items={t.hero.badges} className="mt-4" />
        <a
          href="#pricing"
          className="tactile mt-5 inline-flex min-h-12 items-center justify-center rounded-button border border-navy bg-navy px-6 text-[14px] font-semibold text-white hover:bg-navy/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          {t.hero.toPricing}
        </a>
          </div>
          {/* 見出し画像（2026-12-22 向山さんの依頼）。スマホは見出しの上に横長の帯（3:1）、PC は右の列いっぱい。装飾なので alt は空 */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img
            src={withBasePath(businessHeroImages.advisory.src)}
            width={businessHeroImages.advisory.width}
            height={businessHeroImages.advisory.height}
            alt=""
            decoding="async"
            style={businessHeroImages.advisory.focus ? { objectPosition: businessHeroImages.advisory.focus } : undefined}
            className="order-first aspect-[3/1] w-full object-cover lg:order-none lg:aspect-auto lg:h-full"
          />
        </div>
      </section>

      {/* 2 得られるもの */}
      <section aria-labelledby="wa-benefits" className={`mt-6 ${card}`}>
        <SectionHeading id="wa-benefits">{t.benefits.heading}</SectionHeading>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {t.benefits.items.map((it) => (
            <li key={it.title} data-reveal="" className="rounded-control border border-line bg-paper p-4">
              <h3 className="text-[15px] font-bold">{it.title}</h3>
              <p className="mt-1 text-[14px] leading-relaxed">{it.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 やること（最初の1か月・毎月・3か月に1つ）と、含まれないこと */}
      <div className={`mt-6 ${card}`}>
        <section aria-labelledby="wa-start">
          <SectionHeading id="wa-start">{t.start.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.start.lead}</p>
          <dl className="mt-5 grid gap-4 md:grid-cols-2">
            {t.start.items.map((it) => (
              <div key={it.title} className="rounded-control border border-line bg-paper p-4">
                <dt className="text-[15px] font-bold">{it.title}</dt>
                <dd className="mt-1 text-[14px] leading-relaxed">{it.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="wa-monthly" className="mt-8">
          <SectionHeading id="wa-monthly">{t.monthly.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.monthly.lead}</p>
          <dl className="mt-5 grid gap-4 md:grid-cols-2">
            {t.monthly.items.map((it) => (
              <div key={it.title} className="rounded-control border border-line bg-paper p-4">
                <dt className="text-[15px] font-bold">{it.title}</dt>
                <dd className="mt-1 text-[14px] leading-relaxed">{it.body}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 rounded-control border border-line p-5">
            <h3 className="text-[15px] font-bold">{t.monthly.build.title}</h3>
            <p className="mt-1 text-[14px] leading-relaxed">{t.monthly.build.body}</p>
            <ul className="mt-2 grid gap-1 text-[14px] leading-relaxed sm:grid-cols-2">
              {t.monthly.build.examples.map((x) => (
                <li key={x}>・{x}</li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{t.monthly.build.over}</p>
          </div>
        </section>

        {/* 含まれないこと・別にかかる費用（料金の前に必ず目に入る位置） */}
        <section aria-labelledby="wa-excludes" className="mt-8">
          <SectionHeading id="wa-excludes">{t.excludes.heading}</SectionHeading>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <ul className="grid content-start gap-1.5 rounded-control border border-line p-5 text-[14px] leading-relaxed">
              {t.excludes.items.map((x) => (
                <li key={x}>・{x}</li>
              ))}
            </ul>
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.costsHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
                {t.excludes.costs.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* 4 料金と払い方（数字はデータベースから。未設定なら「準備中」で申込のボタンなし） */}
      <section id="pricing" aria-labelledby="wa-pricing" className={`mt-6 scroll-mt-32 ${card}`}>
        <SectionHeading id="wa-pricing">{t.pricing.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.pricing.lead}</p>
        <div className="mt-5">
          <AdvisoryOffer locale={locale} />
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-muted">{t.pricing.refund}</p>
      </section>

      <div className={`mt-6 ${card}`}>
        {/* 5 お申し込みから始めるまで（乗り換えも同じ流れ） */}
        <section aria-labelledby="wa-flow">
          <SectionHeading id="wa-flow">{t.flow.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.flow.lead}</p>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.flow.steps.map((s, i) => (
              <li key={s.title} className="rounded-control border border-line bg-paper p-4">
                <p className="flex items-center gap-2 text-[15px] font-bold">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] text-white">
                    {i + 1}
                  </span>
                  {s.title}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 6 よくある質問 */}
        <section aria-labelledby="wa-faq" className="mt-8">
          <SectionHeading id="wa-faq">{t.faq.heading}</SectionHeading>
          <div className="mt-4 grid gap-2">
            {t.faq.items.map((f) => (
              <details key={f.q} className="rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
                <summary className="text-[14px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{f.q}</summary>
                <p className="mt-2 text-[14px] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-4 text-[13px]">
            <Link href={contact} className="text-navy underline">
              {t.faq.contact}
            </Link>
          </p>
        </section>

        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
          <Link href={advisoryTermsPath} className="text-navy underline" hrefLang="ja">
            {t.links.terms}
          </Link>
          <Link href={localizedPath(locale, pagePaths.commerce)} className="text-navy underline">
            {t.links.commerce}
          </Link>
          <Link href={localizedPath(locale, adsLpPath)} className="text-navy underline">
            {t.links.ads}
          </Link>
          <Link href={localizedPath(locale, webIndexPath)} className="text-navy underline">
            {t.links.entry}
          </Link>
        </p>
      </div>
    </Container>
  );
}
