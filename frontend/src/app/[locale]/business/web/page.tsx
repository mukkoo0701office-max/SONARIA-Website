import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import ButtonLink from "@/components/ui/ButtonLink";
import { SectionHeading } from "@/components/business/BusinessPage";
import { CampaignStatusBlock, HeroPrice, PriceTable } from "@/components/business/WebCampaign";
import { businessLocales } from "@/data/business";
import { consultHref, webConsultPath } from "@/data/webConsult";
import { applyHref, webApplyPath, webSalesCopy, webSalesEnNotice, webSalesPath } from "@/data/webSales";
import { pagePaths } from "@/data/site";
import { demoPath, previewImage, templateCopy, templateIds, templateSalesPath } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// ホームページ制作の販売ページ（docs/decisions/0013 #8 で /business/web/ を置き換え。画面構成は docs/web-business/10 §10.1）。
// - 受付状況・いまの価格はデータベースの実数だけ（部品 WebCampaign がページを開いたときに読む）。読み込めないときは数字を出さない
// - 申込フォーム（/business/web/apply/）は日本語だけ。英語のページは概要と日本語のページへの案内だけ
// - 制作実績・お客様の声（10 §10.1 の 9・10）は 1 件以上あるときだけ出す。仕組み（docs/web-business/03）は P2 のため、いまは出さない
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
  const consult = consultHref(localizedPath("ja", webConsultPath), undefined, "web");
  const card = "rounded-card border border-line bg-card px-6 py-8 sm:px-10";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      {/* 1 最初の画面: いまの価格と申込ボタン（スマホでも最初の画面に入る） */}
      <section aria-labelledby="ws-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10 sm:py-14">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        {/* 語の切れ目（titleParts）でだけ改行する。390px で「ホームペー／ジ」のように切れないように */}
        <h1 id="ws-title" className="mt-2 text-balance font-brand text-[30px] leading-tight text-navy sm:text-[40px]">
          {t.hero.titleParts.map((part) => (
            <span key={part} className="inline-block">
              {part}
            </span>
          ))}
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed sm:text-base">{t.hero.lead}</p>
        <HeroPrice applyHref={applyHref(apply, undefined, "sales")} />
      </section>

      {/* 2 キャンペーンの受付状況（実数だけ） */}
      <section aria-labelledby="ws-status" className={`mt-8 ${card}`}>
        <SectionHeading id="ws-status">{t.status.heading}</SectionHeading>
        <CampaignStatusBlock />
      </section>

      <div className={`mt-8 ${card}`}>
        {/* 3 含まれるもの */}
        <section aria-labelledby="ws-includes">
          <SectionHeading id="ws-includes">{t.includes.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.includes.lead}</p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {t.includes.items.map((it) => (
              <div key={it.title} className="rounded-control border border-line bg-paper p-4">
                <dt className="flex gap-2 text-[14px] font-bold">
                  <span aria-hidden="true" className="text-navy">✓</span>
                  {it.title}
                </dt>
                <dd className="mt-1 text-[13px] leading-relaxed">{it.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 公開後の更新のしかた（AI対応の中身）。AI が自動で直すと誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="ws-update" className="mt-12">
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

        {/* 4 含まれないもの・別途の費用（申込の前に必ず目に入る位置） */}
        <section aria-labelledby="ws-excludes" className="mt-12">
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

      {/* 5 3 つのデザイン（体験版へのリンクは既存） */}
      <section id="designs" aria-labelledby="ws-designs" className="mt-12 scroll-mt-32">
        <SectionHeading id="ws-designs">{t.designs.heading}</SectionHeading>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{t.designs.lead}</p>
        <ul className="mt-6 grid gap-5 lg:grid-cols-3">
          {templateIds.map((id) => {
            const c = tpl.templates[id];
            const img = previewImage(id);
            return (
              <li key={id} className="flex flex-col overflow-hidden rounded-card border border-line bg-card">
                <a href={withBasePath(demoPath(id))} className="block border-b border-line" aria-label={`${c.name}: ${t.designs.demo}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                  <img src={withBasePath(img.src)} alt={c.previewAlt} width={img.width} height={img.height} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
                </a>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-brand text-[22px] text-navy">{c.name}</h3>
                  <p className="mt-1 text-[14px] font-semibold">{c.tagline}</p>
                  <p className="mt-2 text-[13px] leading-relaxed">
                    <span className="font-semibold text-muted">{tpl.labels.for}: </span>
                    {c.for}
                  </p>
                  <div className="mt-auto grid gap-2 pt-5">
                    <a href={withBasePath(demoPath(id))} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
                      {t.designs.demo}
                    </a>
                    <Link href={applyHref(apply, id, "sales")} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-navy px-4 text-[14px] font-semibold text-white hover:brightness-110">
                      {t.designs.apply}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4">
          <Link href={localizedPath("ja", templateSalesPath)} className="text-[13px] text-navy underline">
            {t.designs.compare}
          </Link>
        </p>
      </section>

      <div className={`mt-12 ${card}`}>
        {/* 6 流れ */}
        <section aria-labelledby="ws-flow">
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

        {/* 7 料金（いまの段階を強調。オーダーメイドは見積もり） */}
        <section id="pricing" aria-labelledby="ws-pricing" className="mt-12 scroll-mt-32">
          <SectionHeading id="ws-pricing">{t.pricing.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.pricing.lead}</p>
          <PriceTable />
          <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.pricing.note}</p>
          <p className="mt-4 text-[14px] leading-relaxed">
            {t.pricing.custom}{" "}
            <Link href={consult} className="font-semibold text-navy underline">
              {t.pricing.customLink}
            </Link>
          </p>
        </section>

        {/* 8 制作者（代表名を出してよいのはこのページ以下だけ。0013 #1） */}
        <section aria-labelledby="ws-creator" className="mt-12">
          <SectionHeading id="ws-creator">{t.creator.heading}</SectionHeading>
          <p className="mt-4 text-[15px] font-bold">
            {t.creator.name}
            <span className="ml-2 text-[13px] font-normal text-muted">{t.creator.role}</span>
          </p>
          <div className="mt-2 grid gap-2 text-[14px] leading-relaxed">
            {t.creator.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>

        {/* 11 よくある質問 */}
        <section aria-labelledby="ws-faq" className="mt-12">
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

        {/* 追加のご相談（AI の活用支援・予約システム。0013 #8 で短く残す） */}
        <section aria-labelledby="ws-extra" className="mt-12">
          <SectionHeading id="ws-extra">{t.extra.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed">{t.extra.lead}</p>
          <dl className="mt-3 grid gap-3 text-[14px] sm:grid-cols-2">
            {t.extra.items.map((it) => (
              <div key={it.title}>
                <dt className="font-bold">{it.title}</dt>
                <dd className="mt-1 leading-relaxed">{it.body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3">
            <Link href={consult} className="text-[13px] text-navy underline">
              {t.extra.link}
            </Link>
          </p>
        </section>

        {/* 12 申込への案内 */}
        <section aria-labelledby="ws-cta" className="mt-12 rounded-control border border-navy bg-subtle p-5">
          <h2 id="ws-cta" className="text-[16px] font-bold">{t.cta.heading}</h2>
          <p className="mt-2 text-[14px] leading-relaxed">{t.cta.body}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href={applyHref(apply, undefined, "sales")}>{t.cta.button}</ButtonLink>
            <Link href={consult} className="text-[13px] text-navy underline">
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

// 英語のページ: 申込フォームは日本語だけ（0013 #6）。概要と日本語のページ・相談フォームへの案内だけ
function EnglishNotice({ locale }: { locale: Locale }) {
  const t = webSalesEnNotice();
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
          <Link href={consultHref(localizedPath(locale, webConsultPath), undefined, "web")} className="text-[13px] text-navy underline">
            {t.consult}
          </Link>
        </div>
        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
          <Link href={localizedPath(locale, pagePaths.webTerms)} className="text-navy underline">
            {t.terms}
          </Link>
          <Link href={localizedPath(locale, pagePaths.commerce)} className="text-navy underline">
            {t.commerce}
          </Link>
        </p>
      </section>
    </Container>
  );
}
