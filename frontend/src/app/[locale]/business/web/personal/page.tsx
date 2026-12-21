import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import Container from "@/components/layout/Container";
import SalesViewTracker from "@/components/analytics/SalesViewTracker";
import ButtonLink from "@/components/ui/ButtonLink";
import { ConditionBadges, SectionHeading } from "@/components/business/BusinessPage";
import { siteImages } from "@/data/images";
import ContentPicker from "@/components/business/ContentPicker";
import { CampaignStatusBlock, HeroPrice, PriceTable } from "@/components/business/WebCampaign";
import { businessLocales } from "@/data/business";
import { webCompanyPath, webEstimateAnchor } from "@/data/webCompany";
import { applyHref, webApplyPath, webSalesCopy, webSalesEnNotice, webSalesPath } from "@/data/webSales";
import { pagePaths } from "@/data/site";
import { demoPath, previewImage, templateCopy, templateIds } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 個人向けのホームページ制作（2026-12-10 の整理で /business/web/ の販売ページの中身をここへ移した。決定は docs/decisions/0013）。
// 並び: 1 メッセージ → 2 AI の使用例 → 3 制作内容 → 4 一律料金 → 5 公開後の更新のしかた → 6 事例 → 7 よくある質問 → 8 お申し込み
// - 申込ボタンは最初の画面と最後の 2 か所だけ（デザインのカードには体験版へのリンクだけを置く）
// - 受付状況・いまの価格はデータベースの実数だけ（部品 WebCampaign がページを開いたときに読む）。読み込めないときは数字を出さない
// - 申込フォーム（/business/web/apply/）は日本語だけ。英語のページは概要・3つのデザイン・日本語のページへの案内だけ
// - AI の訴求は「無料の ChatGPT・Claude に変更案を作ってもらい、ご自身が GitHub の画面で反映する」の範囲だけ（docs/web-business/11）
// - 事例は STRAURA 自身のサイトだけ（自社サイトの事例と明記）。お客様の声は 0 件のため出さない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー・ゴールドは見出しの線だけ）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = locale === "ja" ? webSalesCopy().meta : webSalesEnNotice().meta;
  return pageMetadata({ locale, path: webSalesPath, title: m.title, description: m.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: m.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  if (locale !== "ja") return <EnglishNotice locale={locale} />;

  const t = webSalesCopy();
  const tpl = templateCopy("ja");
  const apply = localizedPath("ja", webApplyPath);
  const company = localizedPath("ja", webCompanyPath);
  const estimate = `${company}#${webEstimateAnchor}`;
  const card = "rounded-card border border-line bg-card px-6 py-6 sm:px-10 sm:py-8";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <SalesViewTracker product="web" />
      {/* 1 メッセージ: 最初の画面に、いまの価格と申込ボタン（申込ボタン 1 か所目） */}
      <section aria-labelledby="ws-title" className="overflow-hidden rounded-card border border-line bg-card">
        <div className="grid lg:grid-cols-[1.2fr_1fr]">
          <div className="px-6 py-7 sm:px-10 sm:py-9">
        {/* 空白の位置でだけ改行する（幅320で「個人向／け」と1字だけ残らないように） */}
        <p className="text-[13px] font-semibold tracking-wide text-muted">
          {t.hero.eyebrow.split(" ").map((word, i) => (
            <Fragment key={`${word}-${i}`}>
              {i > 0 && " "}
              <span className="inline-block whitespace-nowrap">{word}</span>
            </Fragment>
          ))}
        </p>
        {/* 語の切れ目（titleParts）でだけ改行する。320px でも1つの区切りが1行に収まるよう、スマホは 28px */}
        <h1 id="ws-title" className="mt-2 text-balance font-brand text-[28px] leading-tight text-navy sm:text-[40px]">
          {t.hero.titleParts.map((part) => (
            <span key={part} className="inline-block">
              {part}
            </span>
          ))}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed">{t.hero.lead}</p>
        <ConditionBadges items={t.hero.badges} className="mt-4" />
        <HeroPrice applyHref={applyHref(apply, undefined, "sales")} />
          </div>
          {/* 写真は装飾（既存のサイト写真。新しい画像は claude-hub Issue #435 の頼み文で差し替え予定） */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img
            src={withBasePath(siteImages.web.src)}
            width={siteImages.web.width}
            height={siteImages.web.height}
            alt=""
            decoding="async"
            style={siteImages.web.focus ? { objectPosition: siteImages.web.focus } : undefined}
            className="hidden h-full w-full object-cover lg:block"
          />
        </div>
      </section>

      {/* 2 AI の使用例（架空の例と明示。動きは付けない） */}
      <section aria-labelledby="ws-ai" className={`mt-6 ${card}`}>
        <SectionHeading id="ws-ai">{t.aiExamples.heading}</SectionHeading>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{t.aiExamples.lead}</p>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {t.aiExamples.items.map((ex) => (
            <li key={ex.user} className="grid gap-2 rounded-control border border-line bg-paper p-4 text-[14px] leading-relaxed">
              <p className="ml-auto max-w-[90%] rounded-control bg-navy px-3 py-2 text-white">
                <span className="sr-only">{t.aiExamples.userLabel}: </span>
                {ex.user}
              </p>
              <p className="max-w-[90%] rounded-control border border-line bg-card px-3 py-2">
                <span className="block text-[12px] font-semibold text-muted">{t.aiExamples.aiLabel}</span>
                {ex.ai}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.aiExamples.note}</p>
      </section>

      {/* 3 制作内容: 含まれるもの・載せたい内容の選択・3つのデザイン・含まれないもの */}
      <div className={`mt-6 ${card}`}>
        <section aria-labelledby="ws-includes">
          <SectionHeading id="ws-includes">{t.includes.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.includes.lead}</p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {t.includes.items.map((it) => (
              <div key={it.title} className="rounded-control border border-line bg-paper p-4">
                <dt className="flex gap-2 text-[14px] font-bold">
                  <span aria-hidden="true" className="text-navy">
                    ✓
                  </span>
                  {it.title}
                </dt>
                <dd className="mt-1 text-[13px] leading-relaxed">{it.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="ws-contents" className="mt-8">
          <SectionHeading id="ws-contents">{t.contents.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.contents.lead}</p>
          <ContentPicker
            standardHeading={t.contents.standardHeading}
            standard={t.contents.standard}
            extraHeading={t.contents.extraHeading}
            extra={t.contents.extra}
            hint={t.contents.hint}
            allStandard={t.contents.allStandard}
            hasExtra={t.contents.hasExtra}
            extraLink={t.contents.extraLink}
            extraHref={estimate}
          />
        </section>

        {/* 含まれないもの・別途の費用（申込の前に必ず目に入る位置） */}
        <section aria-labelledby="ws-excludes" className="mt-8">
          <SectionHeading id="ws-excludes">{t.excludes.heading}</SectionHeading>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.notIncludedHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
                {t.excludes.notIncluded.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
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

      {/* 3つのデザイン（旧 /business/web/templates/ を統合。体験版の戻り先もここ） */}
      <DesignList
        locale="ja"
        heading={t.designs.heading}
        lead={t.designs.lead}
        demoLabel={t.designs.demo}
        forLabel={tpl.labels.for}
      />

      <div className={`mt-6 ${card}`}>
        {/* 4 一律料金（受付状況と料金表。数字はデータベースの実数だけ） */}
        <section id="pricing" aria-labelledby="ws-pricing" className="scroll-mt-32">
          <SectionHeading id="ws-pricing">{t.pricing.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.pricing.lead}</p>
          <div className="mt-5">
            <CampaignStatusBlock />
          </div>
          <PriceTable />
          <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.pricing.note}</p>
          <p className="mt-4 text-[14px] leading-relaxed">
            {t.pricing.custom}{" "}
            <Link href={company} className="font-semibold text-navy underline">
              {t.pricing.customLink}
            </Link>
          </p>
        </section>

        {/* 5 公開後の更新のしかた（AI対応の中身）。AI が自動で直すと誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="ws-update" className="mt-8">
          <SectionHeading id="ws-update">{t.update.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.update.lead}</p>
          <ol className="mt-5 grid gap-3 text-[14px] leading-relaxed">
            {t.update.steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy text-[12px] font-bold text-navy">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[14px] leading-relaxed">{t.update.recovery}</p>
          <ul className="mt-4 grid gap-1.5 rounded-control border border-line bg-paper p-4 text-[13px] leading-relaxed">
            {t.update.caution.map((c) => (
              <li key={c}>・{c}</li>
            ))}
          </ul>
        </section>

        {/* 6 事例（STRAURA 自身のサイト。代表名を出してよいのは /business/web/ 以下だけ。0013 #1） */}
        <section aria-labelledby="ws-works" className="mt-8">
          <SectionHeading id="ws-works">{t.works.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed">{t.works.lead}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-control border border-line bg-paper p-5">
              <h3 className="text-[15px] font-bold">{t.works.siteName}</h3>
              <p className="mt-2 text-[14px] leading-relaxed">{t.works.siteBody}</p>
            </div>
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[13px] font-semibold text-muted">{t.works.creatorHeading}</h3>
              <p className="mt-1 text-[15px] font-bold">
                {t.works.creatorName}
                <span className="ml-2 text-[13px] font-normal text-muted">{t.works.creatorRole}</span>
              </p>
              <p className="mt-2 text-[14px] leading-relaxed">{t.works.creatorBody}</p>
            </div>
          </div>
        </section>

        {/* 7 よくある質問 */}
        <section aria-labelledby="ws-faq" className="mt-8">
          <SectionHeading id="ws-faq">{t.faq.heading}</SectionHeading>
          <div className="mt-4 grid gap-2">
            {t.faq.items.map((f) => (
              <details key={f.q} className="rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
                <summary className="text-[14px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{f.q}</summary>
                <p className="mt-2 text-[14px] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 8 お申し込み: 流れと申込ボタン（申込ボタン 2 か所目） */}
        <section aria-labelledby="ws-flow" className="mt-8">
          <SectionHeading id="ws-flow">{t.flow.heading}</SectionHeading>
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

        <section aria-labelledby="ws-cta" className="mt-8 rounded-control border-2 border-navy bg-subtle p-5 sm:p-6">
          <h2 id="ws-cta" className="text-[16px] font-bold">
            {t.cta.heading}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed">{t.cta.body}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href={applyHref(apply, undefined, "sales")}>{t.cta.button}</ButtonLink>
            <Link href={company} className="text-[13px] font-semibold text-navy underline">
              {t.cta.custom}
            </Link>
          </div>
        </section>

        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
          <Link href={localizedPath("ja", pagePaths.webTerms)} className="text-navy underline">
            {t.legal.terms}
          </Link>
          <Link href={localizedPath("ja", pagePaths.commerce)} className="text-navy underline">
            {t.legal.commerce}
          </Link>
        </p>
      </div>
    </Container>
  );
}

// 3つのデザインのカード（日英で共通）。申込ボタンは最初の画面と最後の 2 か所だけにするため、ここには体験版へのリンクだけを置く
// 体験版は、そのデザインで作った対象別の見本サイト（/sample-site/<名前>/。data/webTemplates.ts の sampleSiteOf）
function DesignList({ locale, heading, lead, demoLabel, forLabel }: { locale: Locale; heading: string; lead: string; demoLabel: string; forLabel: string }) {
  const tpl = templateCopy(locale);
  return (
    <section id="designs" aria-labelledby="ws-designs" className="mt-8 scroll-mt-32">
      <SectionHeading id="ws-designs">{heading}</SectionHeading>
      <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{lead}</p>
      <ul className="mt-6 grid gap-5 lg:grid-cols-3">
        {templateIds.map((id) => {
          const c = tpl.templates[id];
          const img = previewImage(id);
          return (
            <li key={id} className="flex flex-col overflow-hidden rounded-card border border-line bg-card">
              <a href={withBasePath(demoPath(id))} className="block border-b border-line" aria-label={`${c.name}: ${demoLabel}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                <img src={withBasePath(img.src)} alt={c.previewAlt} width={img.width} height={img.height} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
              </a>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-brand text-[22px] text-navy">{c.name}</h3>
                <p className="mt-1 text-[14px] font-semibold">{c.tagline}</p>
                <p className="mt-2 text-[13px] leading-relaxed">
                  <span className="font-semibold text-muted">{forLabel}: </span>
                  {c.for}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{c.sample}</p>
                <div className="mt-auto pt-5">
                  <a href={withBasePath(demoPath(id))} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
                    {demoLabel}
                  </a>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// 英語のページ: 申込フォームは日本語だけ（0013 #6）。概要・3つのデザイン（体験版の戻り先）・日本語のページと企業向けの見積もりへの案内だけ
function EnglishNotice({ locale }: { locale: Locale }) {
  const t = webSalesEnNotice();
  const tpl = templateCopy(locale);
  return (
    <Container width="wide" className="py-8 lg:py-12">
      <section aria-labelledby="ws-en-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10">
        <h1 id="ws-en-title" className="font-brand text-[30px] leading-tight text-navy sm:text-[40px]">
          {t.title}
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed">{t.lead}</p>
        <div className="mt-4 grid max-w-2xl gap-2 text-[14px] leading-relaxed">
          {t.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={localizedPath("ja", webSalesPath)}>{t.japanese}</ButtonLink>
          <Link href={`${localizedPath(locale, webCompanyPath)}#${webEstimateAnchor}`} className="text-[13px] text-navy underline">
            {t.consult}
          </Link>
        </div>
      </section>
      <DesignList locale={locale} heading={t.designsHeading} lead={t.designsLead} demoLabel={t.demo} forLabel={tpl.labels.for} />
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <Link href={localizedPath(locale, pagePaths.webTerms)} className="text-navy underline">
          {t.terms}
        </Link>
        <Link href={localizedPath(locale, pagePaths.commerce)} className="text-navy underline">
          {t.commerce}
        </Link>
      </p>
    </Container>
  );
}
