import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import ButtonLink from "@/components/ui/ButtonLink";
import { SectionHeading } from "@/components/business/BusinessPage";
import { businessLocales, businessPaths } from "@/data/business";
import { consultHref, webConsultPath } from "@/data/webConsult";
import { demoPath, previewImage, templateCopy, templateIds, templatePricing, templateSalesPath } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// ホームページテンプレートの販売ページ（docs/decisions/0006）。日本語・英語だけ作る。
// 販売開始フラグ（templateSales.open）が false の間は、購入ボタンを置かない（カードは「体験版を見る」と「制作を相談」だけ）。
// 構造化データ（Product・Offer）は、実際に販売するまで出さない。
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md のカード・ボタン・色トークン
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = templateCopy(locale).meta;
  return pageMetadata({ locale, path: templateSalesPath, title: t.title, description: t.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: t.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = templateCopy(locale);
  const demoCta =
    "inline-flex min-h-12 items-center justify-center gap-1 rounded-button border border-navy bg-navy px-6 text-[15px] font-semibold text-white transition-[filter] hover:brightness-95";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      {/* ファーストビュー: 最も重要な「無料で体験する」を主ボタンにし、導入サポートは控えめなリンクにする */}
      <section aria-labelledby="tpl-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10 sm:py-14">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        <h1 id="tpl-title" className="mt-2 max-w-3xl text-balance font-brand text-[28px] leading-tight text-navy sm:text-[40px]">
          {t.hero.title}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed sm:text-base">{t.hero.lead}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href="#templates" className={demoCta}>
            {t.hero.primary}
            <span aria-hidden="true">↓</span>
          </a>
          <Link href={consultHref(localizedPath(locale, webConsultPath), undefined, "compare")} className="text-[14px] font-semibold text-navy underline">
            {t.hero.secondary}
          </Link>
        </div>
        <p className="mt-6 rounded-control border border-line bg-paper px-4 py-3 text-[13px]" role="note">
          {t.status}
        </p>
      </section>

      {/* 3 種類のテンプレート。カードは同じ項目・同じ順番にそろえて比べやすくする */}
      <section id="templates" aria-labelledby="tpl-list" className="mt-12 scroll-mt-28 xl:scroll-mt-40">
        <SectionHeading id="tpl-list">{t.templatesHeading}</SectionHeading>
        <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{t.templatesLead}</p>
        <ul className="mt-6 grid gap-5 lg:grid-cols-3">
          {templateIds.map((id) => {
            const c = t.templates[id];
            const img = previewImage(id);
            return (
              <li key={id} className="flex flex-col overflow-hidden rounded-card border border-line bg-card">
                <a href={withBasePath(demoPath(id))} className="block border-b border-line" aria-label={`${c.name}: ${t.labels.demo}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBasePath(img.src)} alt={c.previewAlt} width={img.width} height={img.height} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
                </a>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-brand text-[22px] text-navy">{c.name}</h3>
                  <p className="mt-1 text-[14px] font-semibold">{c.tagline}</p>
                  <dl className="mt-4 grid gap-3 text-[13px] leading-relaxed">
                    <div>
                      <dt className="font-semibold text-muted">{t.labels.for}</dt>
                      <dd>{c.for}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-muted">{t.labels.features}</dt>
                      <dd>
                        <ul className="list-disc pl-5">
                          {c.features.map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-muted">{t.labels.pages}</dt>
                      <dd>
                        <ul className="mt-1 flex flex-wrap gap-1.5">
                          {t.pages.map((p) => (
                            <li key={p} className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-[12px]">
                              {p}
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  </dl>
                  {/* 体験版（見るだけ・無料）と制作相談（見積もりの依頼）を、形と説明で区別する */}
                  <div className="mt-auto grid gap-3 pt-5">
                    <div>
                      <a href={withBasePath(demoPath(id))} className={`${demoCta} w-full`}>
                        {t.labels.demo}
                      </a>
                      <p className="mt-1 text-center text-[12px] text-muted">{t.labels.demoNote}</p>
                    </div>
                    <div>
                      <Link href={consultHref(localizedPath(locale, webConsultPath), id, "compare")} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
                        {t.labels.consult}
                      </Link>
                      <p className="mt-1 text-center text-[12px] text-muted">{t.labels.consultNote}</p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-12 rounded-card border border-line bg-card px-6 py-8 sm:px-10">
        {/* ご利用の流れ */}
        <section aria-labelledby="tpl-flow">
          <SectionHeading id="tpl-flow">{t.flow.heading}</SectionHeading>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.flow.steps.map((s, i) => (
              <li key={s.title} className="rounded-control border border-line bg-paper p-4">
                <p className="flex items-center gap-2 text-[15px] font-bold">
                  <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-[13px] text-white">
                    {i + 1}
                  </span>
                  {s.title}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* AI による更新。自動で公開まで終わると誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="tpl-ai" className="mt-12">
          <SectionHeading id="tpl-ai">{t.ai.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.ai.lead}</p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-control border border-line bg-paper p-5">
              <h3 className="text-[14px] font-bold">{t.ai.examplesHeading}</h3>
              <ul className="mt-3 grid gap-1.5 text-[14px]">
                {t.ai.examples.map((e) => (
                  <li key={e} className="flex gap-2">
                    <span aria-hidden="true" className="text-navy">✓</span>
                    {e}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-control border border-line bg-paper p-5">
              <ol className="grid gap-3 text-[14px] leading-relaxed">
                {t.ai.how.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy text-[12px] font-bold text-navy">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-[13px] leading-relaxed text-muted">{t.ai.caution}</p>
            </div>
          </div>
        </section>

        {/* 対面の導入サポート */}
        <section id="support" aria-labelledby="tpl-support" className="mt-12 scroll-mt-28 xl:scroll-mt-40">
          <SectionHeading id="tpl-support">{t.support.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.support.lead}</p>
          <ul className="mt-4 grid gap-2 text-[14px] sm:grid-cols-2">
            {t.support.items.map((s) => (
              <li key={s} className="flex gap-2">
                <span aria-hidden="true" className="text-navy">✓</span>
                {s}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">{t.support.note}</p>
        </section>

        {/* 予定価格と、別途かかる費用 */}
        <section aria-labelledby="tpl-pricing" className="mt-12">
          <SectionHeading id="tpl-pricing">{t.pricing.heading}</SectionHeading>
          <p className="mt-3 text-[13px] text-muted">{t.pricing.provisional}</p>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {t.pricing.plans.map((p) => (
              <li key={p.key} className="rounded-card border border-line bg-paper p-5">
                <h3 className="text-[15px] font-bold">{p.name}</h3>
                <p className="mt-2 font-brand text-[28px] text-navy">{t.pricing.yen(templatePricing[p.key])}</p>
                <p className="mt-1 text-[13px]">{p.body}</p>
                <ul className="mt-3 grid gap-1 text-[13px]">
                  {p.includes.map((x) => (
                    <li key={x} className="flex gap-2">
                      <span aria-hidden="true" className="text-navy">・</span>
                      {x}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="mt-5 rounded-control border border-line p-5">
            <h3 className="text-[14px] font-bold">{t.pricing.extraHeading}</h3>
            <ul className="mt-2 grid gap-1 text-[13px] leading-relaxed">
              {t.pricing.extras.map((x) => (
                <li key={x}>・{x}</li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-muted">{t.pricing.overseas}</p>
          </div>
        </section>

        {/* ご相談（お問い合わせページの「Web 事業・業務DX 事業のご相談」） */}
        <section aria-labelledby="tpl-consult" className="mt-12">
          <SectionHeading id="tpl-consult">{t.consult.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.consult.body}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href={consultHref(localizedPath(locale, webConsultPath), undefined, "compare")}>{t.consult.button}</ButtonLink>
            <Link href={localizedPath(locale, businessPaths.web)} className="text-[13px] text-navy underline">
              {t.backToWeb}
            </Link>
          </div>
        </section>
      </div>
    </Container>
  );
}
