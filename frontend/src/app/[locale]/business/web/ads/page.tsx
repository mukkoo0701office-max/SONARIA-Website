import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import Container from "@/components/layout/Container";
import SalesViewTracker from "@/components/analytics/SalesViewTracker";
import ButtonLink from "@/components/ui/ButtonLink";
import { SectionHeading } from "@/components/business/BusinessPage";
import { advisoryTermsPath } from "@/data/advisory";
import { businessLocales } from "@/data/business";
import { pagePaths } from "@/data/site";
import { adsLpCopy, adsLpPath, advisoryLpPath } from "@/data/webAdvisory";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 広告の案内ページ（日本語・英語。2026-12-13 claude-hub Issue #177）
// 1. 楽譜ページの広告枠: Web・AI 顧問の契約者のオプション（仕組みは #175。docs/payments/ADVISORY_DESIGN.md「4. 広告枠」）。
//    単価・上限は料金の設定（データベース）にあり、公開の読み出し口が無いので、ここには数字を出さない（申込の前に個別に伝える）
// 2. 地域の広告枠: 仕組みがまだ無いので「準備中」とだけ書き、料金・申込の導線を出さない（できていない機能を、できているように書かない）
// 講師から広告料・掲載料を取らない。講師登録のページからこのページへはリンクしない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = adsLpCopy(locale).meta;
  return pageMetadata({ locale, path: adsLpPath, title: m.title, description: m.description, availableLocales: businessLocales });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "ja" ? "ja" : "en";
  const t = adsLpCopy(locale);
  const card = "rounded-card border border-line bg-card px-6 py-8 sm:px-10";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <SalesViewTracker product="ads" />
      <section aria-labelledby="ad-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10 sm:py-14">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        <h1 id="ad-title" className="mt-2 text-balance font-brand text-[28px] leading-tight text-navy sm:text-[36px]">
          {t.hero.titleParts.map((part, i) => (
            <Fragment key={part}>
              {/* 英語は区切りのあいだに空白を入れる（日本語は詰めて並べる） */}
              {i > 0 && locale !== "ja" && " "}
              <span className="inline-block">{part}</span>
            </Fragment>
          ))}
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed sm:text-base">{t.hero.lead}</p>
      </section>

      <section aria-labelledby="ad-score" className={`mt-8 ${card}`}>
        <SectionHeading id="ad-score">{t.score.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.score.lead}</p>
        <dl className="mt-5 grid gap-4 md:grid-cols-2">
          {t.score.facts.map((it) => (
            <div key={it.title} className="rounded-control border border-line bg-paper p-4">
              <dt className="text-[15px] font-bold">{it.title}</dt>
              <dd className="mt-1 text-[14px] leading-relaxed">{it.body}</dd>
            </div>
          ))}
        </dl>

        <h3 className="mt-8 text-[15px] font-bold">{t.score.priceHeading}</h3>
        <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
          {t.score.price.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>

        <h3 className="mt-8 text-[15px] font-bold">{t.score.howHeading}</h3>
        <ol className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
          {t.score.how.map((x, i) => (
            <li key={x} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-navy">
                {i + 1}.
              </span>
              {x}
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={localizedPath(locale, advisoryLpPath)}>{t.score.toAdvisory}</ButtonLink>
          <Link href={localizedPath(locale, pagePaths.contact)} className="text-[13px] text-navy underline">
            {t.score.contact}
          </Link>
        </div>
      </section>

      {/* 地域の広告枠（準備中）。料金と申込の導線は出さない */}
      <section aria-labelledby="ad-local" className={`mt-8 ${card}`}>
        <div className="flex flex-wrap items-center gap-3">
          <SectionHeading id="ad-local">{t.local.heading}</SectionHeading>
          <span className="rounded-full border border-line bg-paper px-3 py-0.5 text-[12px] font-semibold text-muted">{t.local.label}</span>
        </div>
        <div className="mt-3 grid gap-2 text-[14px] leading-relaxed">
          {t.local.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <Link href={advisoryTermsPath} className="text-navy underline" hrefLang="ja">
          {t.links.terms}
        </Link>
        <Link href={localizedPath(locale, pagePaths.privacy)} className="text-navy underline">
          {t.links.privacy}
        </Link>
      </p>
    </Container>
  );
}
