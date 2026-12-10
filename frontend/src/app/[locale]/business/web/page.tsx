import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import ButtonLink from "@/components/ui/ButtonLink";
import { SectionHeading } from "@/components/business/BusinessPage";
import { businessLocales, businessPaths } from "@/data/business";
import { pagePaths } from "@/data/site";
import { consultHref, webConsultPath } from "@/data/webConsult";
import { webPackageCopy, webPackageTiers } from "@/data/webPackage";
import { demoPath, previewImage, templateCopy, templateIds, templateSalesPath } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// ホームページ制作の販売ページ（docs/decisions/0013、docs/web-business/10-ui-structure.md §10.1）。日本語・英語だけ作る。
// 商品は「AI対応ホームページ制作パッケージ」1 つ。申込（枠の確保）と決済の画面（P0）ができるまで、申込の導線は相談フォームへ進める。
// 受付状況（残りの枠）は集計関数ができるまで数字を出さない。制作実績・お客様の声は、実際の掲載が始まるまで欄を作らない（03）。
// 広告は出さない（/business/ は data/ads.ts の autoAdsExcludedPaths）。
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md のカード・ボタン・色トークン（新しい色・角丸は足さない）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = webPackageCopy(locale).meta;
  return pageMetadata({ locale, path: businessPaths.web, title: t.title, description: t.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: t.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = webPackageCopy(locale);
  const designs = templateCopy(locale);
  const consult = localizedPath(locale, webConsultPath);
  const packageHref = consultHref(consult, undefined, "web", "package");
  const first = webPackageTiers[0];

  return (
    <Container width="wide" className="py-8 lg:py-12">
      {/* 1. 最初の画面: 商品名・1 行の説明・価格・申込（相談）ボタン */}
      <section aria-labelledby="wp-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10 sm:py-14">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        <h1 id="wp-title" className="mt-2 max-w-3xl text-balance font-brand text-[28px] leading-tight text-navy sm:text-[40px]">
          {t.hero.title}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed sm:text-base">{t.hero.lead}</p>
        <p className="mt-6">
          <span className="block text-[13px] font-semibold text-muted">{t.hero.priceLabel}</span>
          <span className="font-brand text-[32px] leading-tight text-navy sm:text-[40px]">{t.pricing.yen(first.priceJpy)}</span>
          <span className="mt-1 block text-[12px] text-muted">{t.hero.priceNote}</span>
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={packageHref}>{t.hero.primary}</ButtonLink>
          <a href="#designs" className="text-[14px] font-semibold text-navy underline">
            {t.hero.secondary}
          </a>
        </div>
        <p className="mt-6 rounded-control border border-line bg-paper px-4 py-3 text-[13px] leading-relaxed" role="note">
          {t.hero.status}
        </p>
      </section>

      <div className="mt-8 rounded-card border border-line bg-card px-6 py-8 sm:px-10">
        {/* 3. 含まれるもの */}
        <section aria-labelledby="wp-includes">
          <SectionHeading id="wp-includes">{t.includes.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.includes.lead}</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {t.includes.items.map((it) => (
              <li key={it.title} className="rounded-control border border-line bg-paper p-4">
                <h3 className="flex gap-2 text-[15px] font-bold">
                  <span aria-hidden="true" className="text-navy">✓</span>
                  {it.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed">{it.body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] leading-relaxed text-muted">{t.includes.note}</p>
        </section>

        {/* 公開後の更新（訴求の中心）。AI が自動で直すと誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="wp-ai" className="mt-12">
          <SectionHeading id="wp-ai">{t.ai.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.ai.lead}</p>
          <ol className="mt-5 grid gap-3 text-[14px] leading-relaxed">
            {t.ai.steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy text-[12px] font-bold text-navy">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <ul className="mt-5 grid gap-1.5 rounded-control border border-line bg-paper p-4 text-[13px] leading-relaxed">
            {t.ai.caution.map((c) => (
              <li key={c}>・{c}</li>
            ))}
          </ul>
        </section>

        {/* 4. 含まれないもの・別途の費用（申込の前に必ず目に入る位置） */}
        <section aria-labelledby="wp-excludes" className="mt-12">
          <SectionHeading id="wp-excludes">{t.excludes.heading}</SectionHeading>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.costsHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[13px] leading-relaxed">
                {t.excludes.costs.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.notIncludedHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[13px] leading-relaxed">
                {t.excludes.notIncluded.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* 5. 3 つのデザイン（体験版へのリンク。名前・特徴・向き不向きは比較ページと同じデータ） */}
      <section id="designs" aria-labelledby="wp-designs" className="mt-12 scroll-mt-32">
        <SectionHeading id="wp-designs">{t.designs.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.designs.lead}</p>
        <ul className="mt-6 grid gap-5 lg:grid-cols-3">
          {templateIds.map((id) => {
            const c = designs.templates[id];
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
                  <p className="mt-3 text-[13px] leading-relaxed">
                    <span className="block font-semibold text-muted">{t.designs.forLabel}</span>
                    {c.for}
                  </p>
                  <div className="mt-auto pt-5">
                    <a href={withBasePath(demoPath(id))} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
                      {t.designs.demo}
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4">
          <Link href={`${localizedPath(locale, templateSalesPath)}#templates`} className="text-[14px] text-navy underline">
            {t.designs.compare}
          </Link>
        </p>
      </section>

      <div className="mt-12 rounded-card border border-line bg-card px-6 py-8 sm:px-10">
        {/* 6. 流れ */}
        <section aria-labelledby="wp-flow">
          <SectionHeading id="wp-flow">{t.flow.heading}</SectionHeading>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {t.flow.steps.map((s, i) => (
              <li key={s.title} className="rounded-control border border-line bg-paper p-4">
                <p className="flex items-center gap-2 text-[14px] font-bold">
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

        {/* 7. 料金（2. 受付状況を含む）。残りの枠は集計関数ができるまで数字を出さない（02 §2.3） */}
        <section id="price" aria-labelledby="wp-price" className="mt-12 scroll-mt-32">
          <SectionHeading id="wp-price">{t.pricing.heading}</SectionHeading>
          <p className="mt-3 text-[14px] font-semibold">{t.pricing.campaign}</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {webPackageTiers.map((tier) => (
              <li key={tier.id} className="rounded-card border border-line bg-paper p-5">
                <p className="text-[15px] font-bold">
                  {t.pricing.tierNames[tier.id]}
                  <span className="ml-2 text-[13px] font-normal text-muted">{t.pricing.tierTargets[tier.id]}</span>
                </p>
                <p className="mt-2 font-brand text-[28px] text-navy">
                  {t.pricing.yen(tier.priceJpy)}
                  {tier.id === "regular" && <span className="ml-2 align-middle font-sans text-[12px] text-muted">{t.pricing.provisional}</span>}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted">{t.pricing.taxNote}</p>
          <ul className="mt-4 grid gap-1.5 text-[13px] leading-relaxed">
            {t.pricing.notes.map((n) => (
              <li key={n}>・{n}</li>
            ))}
          </ul>
          <p className="mt-4 rounded-control border border-line bg-paper px-4 py-3 text-[13px] leading-relaxed" role="note">
            {t.pricing.status}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed">{t.pricing.optional}</p>
        </section>

        {/* 8. 制作者（Web 制作のページに限り代表名を出してよい。0013） */}
        <section aria-labelledby="wp-maker" className="mt-12">
          <SectionHeading id="wp-maker">{t.maker.heading}</SectionHeading>
          <p className="mt-3 text-[15px] font-bold">{t.maker.name}</p>
          <p className="mt-2 text-[14px] leading-relaxed sm:text-[15px]">{t.maker.body}</p>
        </section>

        {/* 9・10. 制作実績・お客様の声: 実際に承諾を得た掲載が 1 件以上になるまで欄を作らない（03） */}

        {/* 11. よくある質問（ネイティブの details で開閉。キーボードで操作できる） */}
        <section aria-labelledby="wp-faq" className="mt-12">
          <SectionHeading id="wp-faq">{t.faq.heading}</SectionHeading>
          <div className="mt-4 grid gap-2">
            {t.faq.items.map((f) => (
              <details key={f.q} className="group rounded-control border border-line bg-paper">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 text-[14px] font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="shrink-0 text-navy transition-transform group-open:rotate-45 motion-reduce:transition-none">
                    ＋
                  </span>
                </summary>
                <p className="px-4 pb-4 text-[13px] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 追加のご相談（AI 活用支援・予約システム。10 §10.1 で短く残す） */}
        <section aria-labelledby="wp-extra" className="mt-12">
          <SectionHeading id="wp-extra">{t.extra.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed">{t.extra.lead}</p>
          <dl className="mt-4 grid gap-3">
            {t.extra.items.map((x) => (
              <div key={x.title}>
                <dt className="text-[14px] font-bold">{x.title}</dt>
                <dd className="mt-1 text-[13px] leading-relaxed">{x.body}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4">
            <ButtonLink href={`${localizedPath(locale, pagePaths.contact)}?topic=business`} variant="secondary">
              {t.extra.button}
            </ButtonLink>
          </div>
        </section>
      </div>

      {/* 12. 申込への案内 */}
      <section aria-labelledby="wp-cta" className="mt-8 rounded-card border border-navy bg-subtle px-6 py-8 sm:px-10">
        <h2 id="wp-cta" className="text-lg font-bold text-navy">
          {t.cta.heading}
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.cta.body}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={packageHref}>{t.cta.button}</ButtonLink>
          <Link href={consultHref(consult, undefined, "web", "custom")} className="text-[13px] text-navy underline">
            {t.cta.custom}
          </Link>
        </div>
      </section>
    </Container>
  );
}
