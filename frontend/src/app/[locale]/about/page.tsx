import type { Metadata } from "next";
import { Fragment } from "react";
import { pageMetadata } from "@/lib/seo";
import { aboutLd, curatorPersonLd } from "@/lib/structuredData";
import JsonLd from "@/components/seo/JsonLd";
import Link from "next/link";
import BlogTeaser from "@/components/blog/BlogTeaser";
import PageHero from "@/components/layout/PageHero";
import CuratorChannels from "@/components/profile/CuratorChannels";
import InventionCarousel from "@/components/profile/InventionCarousel";
import ButtonLink from "@/components/ui/ButtonLink";
import { blogCopy, blogPaths, hasBlog } from "@/data/blog";
import { businessLocale, businessPaths } from "@/data/business";
import { getDictionary } from "@/data/dictionaries";
import { profileLedgerItems } from "@/data/achievements";
import { curatorPortrait, pageBanners } from "@/data/images";
import { pagePaths } from "@/data/site";
import { withBasePath } from "@/lib/paths";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).about;
  return pageMetadata({ locale, path: pagePaths.about, title: t.pageTitle, description: t.body });
}

// 「STRAURAについて」と「管理人について」を 1 ページにまとめる（2026-12-05 運営者の指示）。
// 主語は STRAURA のまま: 先に STRAURA の説明、そのあとに「管理人について」のセクション（#curator）。
// 旧 /profile/ はこのページの #curator へ転送する（.htaccess の 301 と、静的ページの meta refresh）
export default async function AboutPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const t = dict.about;
  const profile = dict.contentPages.profile;

  return (
    <>
      <JsonLd data={aboutLd(locale, pagePaths.about, t.body)} />
      <JsonLd data={curatorPersonLd(locale, pagePaths.about, profile.sections[0].heading, profile.sections[0].paragraphs?.[0] ?? profile.lead, curatorPortrait.src)} />
      <PageHero image={pageBanners.about} alt="" title={t.headline} lead={t.body} bleed>
        <section id="curator" aria-labelledby="curator-heading" className="mt-10 scroll-mt-32 border-t border-line pt-8">
          <h2 id="curator-heading" data-reveal="" className="heading-rule text-xl font-bold leading-snug text-navy sm:text-2xl">
            {dict.pages.profile}
          </h2>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{profile.lead}</p>
          {/* 2026-12-26 運営者の指示: 管理人のページからブログへ。下の新着まで長いので、ここにも入口を置く */}
          {hasBlog(locale) && (
            <Link href={localizedPath(locale, blogPaths.index)} className="mt-1 inline-flex min-h-11 items-center text-[14px] text-navy underline">
              {blogCopy.read}
            </Link>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img
            src={withBasePath(curatorPortrait.src)}
            width={curatorPortrait.width}
            height={curatorPortrait.height}
            alt={dict.images.curatorPortrait}
            decoding="async"
            loading="lazy"
            className="mt-6 w-full max-w-[280px] rounded-card border border-line object-cover sm:float-right sm:mb-4 sm:ml-6 sm:w-[240px]"
          />
          {profile.sections.map((section, i) => {
            // 経歴・所属・主な参加作品は、実績の台帳（data/achievements.json）から出す（2026-12-13）
            const items = section.ledger ? profileLedgerItems(section.ledger, locale) : section.items;
            return (
              <Fragment key={section.heading}>
                <section className="mt-8">
                  <h3 data-reveal="" className="heading-rule text-base font-bold leading-snug text-navy sm:text-lg">{section.heading}</h3>
                  {section.paragraphs?.map((p) => (
                    <p key={p} className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">
                      {p}
                    </p>
                  ))}
                  {items && items.length > 0 && (
                    <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[14px] leading-relaxed sm:text-[15px]">
                      {items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.note && <p className="mt-2 text-[13px] text-muted">{section.note}</p>}
                </section>
                {/* 発明品は、名前と肩書きのすぐ後に置く（2026-12-30 運営者の指示。docs/decisions/0039） */}
                {i === 0 && (
                  <section id="inventions" aria-labelledby="inventions-heading" className="clear-both scroll-mt-[11.5rem] pt-10 sm:scroll-mt-[8.5rem]">
                    <h3 id="inventions-heading" data-reveal="" className="heading-rule text-base font-bold leading-snug text-navy sm:text-lg">{dict.inventions.heading}</h3>
                    <p className="mt-3 text-[14px] leading-relaxed [text-wrap:pretty] [word-break:auto-phrase] sm:text-[15px]">{dict.inventions.lead}</p>
                    {/* 本文の幅（max-w-3xl）から、白いカードの横いっぱいまで広げる（PageHero の bleed）。cqw の無い古い端末では本文の幅のまま */}
                    <div className="mt-5 supports-[width:1cqw]:mx-[calc(50%-50cqw)]">
                      <InventionCarousel locale={locale} />
                    </div>
                  </section>
                )}
              </Fragment>
            );
          })}
          <div className="clear-both">
            <BlogTeaser locale={locale} />
            <CuratorChannels locale={locale} />
          </div>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={localizedPath(locale, pagePaths.lessons)}>{dict.pages.lessons}</ButtonLink>
          {/* 2026-12-03 運営者の指示: 管理人が主宰する向山弦楽コミュニティへの入口（トップの主要導線にはしない） */}
          <ButtonLink href={localizedPath(locale, pagePaths.community)} variant="secondary">{dict.pages.community}</ButtonLink>
          {/* 事業紹介（Web/DX）への入口。日本語・英語以外では英語のページへ */}
          <ButtonLink href={localizedPath(businessLocale(locale), businessPaths.index)} variant="secondary">{dict.footer.businessLink}</ButtonLink>
        </div>
      </PageHero>
    </>
  );
}
