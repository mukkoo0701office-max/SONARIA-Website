import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import ButtonLink from "@/components/ui/ButtonLink";
import { SectionHeading } from "@/components/business/BusinessPage";
import { businessLocales } from "@/data/business";
import { consultHref, webConsultPath } from "@/data/webConsult";
import { applyHref, webApplyPath, webSalesPath } from "@/data/webSales";
import { demoPath, previewImage, templateCopy, templateIds, templateSalesPath, type TemplateId } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 3 つのデザインの比較ページ（docs/decisions/0006 → 0013 で「比較ページとして残す」。docs/web-business/10 §10.1）。日本語・英語だけ作る。
// 料金・申込はホームページ制作の販売ページ（/business/web/）に任せ、ここには価格を出さない（旧プランは 0013 で廃止）。
// 申込フォームは日本語だけ: 日本語のページは申込フォームへ、英語のページはオーダーメイドの相談フォームへ案内する。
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
  // 日本語は申込フォーム（デザインを選んだ状態）、英語はオーダーメイドの相談フォーム
  const applyLink = (id?: TemplateId) =>
    locale === "ja" ? applyHref(localizedPath("ja", webApplyPath), id, "compare") : consultHref(localizedPath(locale, webConsultPath), id, "compare");
  const demoCta =
    "inline-flex min-h-12 items-center justify-center gap-1 rounded-button border border-navy bg-navy px-6 text-[15px] font-semibold text-white transition-[filter] hover:brightness-95";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      {/* ファーストビュー: 体験版の比較を主ボタンにし、料金とお申し込み（販売ページ）は控えめなリンクにする */}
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
          <Link href={localizedPath(locale, webSalesPath)} className="text-[14px] font-semibold text-navy underline">
            {t.hero.secondary}
          </Link>
        </div>
        <p className="mt-6 rounded-control border border-line bg-paper px-4 py-3 text-[13px]" role="note">
          {t.note}
        </p>
      </section>

      {/* 3 種類のテンプレート。カードは同じ項目・同じ順番にそろえて比べやすくする */}
      <section id="templates" aria-labelledby="tpl-list" className="mt-12 scroll-mt-32">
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
                  {/* 体験版（見るだけ・無料）と申込（日本語）／相談（英語）を、形と説明で区別する */}
                  <div className="mt-auto grid gap-3 pt-5">
                    <div>
                      <a href={withBasePath(demoPath(id))} className={`${demoCta} w-full`}>
                        {t.labels.demo}
                      </a>
                      <p className="mt-1 text-center text-[12px] text-muted">{t.labels.demoNote}</p>
                    </div>
                    <div>
                      <Link href={applyLink(id)} className="flex min-h-12 w-full items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
                        {t.labels.apply}
                      </Link>
                      <p className="mt-1 text-center text-[12px] text-muted">{t.labels.applyNote}</p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-12 rounded-card border border-line bg-card px-6 py-8 sm:px-10">
        {/* AI による更新。自動で公開まで終わると誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="tpl-ai">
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

        {/* 料金とお申し込みは販売ページへ（旧プランの価格は出さない） */}
        <section aria-labelledby="tpl-sales" className="mt-12">
          <SectionHeading id="tpl-sales">{t.sales.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.sales.body}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink href={localizedPath(locale, webSalesPath)}>{t.sales.button}</ButtonLink>
          </div>
        </section>
      </div>
    </Container>
  );
}
