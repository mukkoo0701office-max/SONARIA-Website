import { SectionHeading } from "@/components/business/BusinessPage";
import { companyCopy, companyPriceLabel, priceRange } from "@/data/webCompany";
import type { Locale } from "@/lib/i18n";

// 企業・事業者向けの「対応できること・料金 → 事例 → 流れ」。企業向けのページとサービス資料（印刷用）で同じデータ（data/webCompany.ts）から作る。
// 文言は持たない（companyCopy から読む）。印刷のときの段組み・改ページは print: の指定で整える
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
/** 2 対応できること・料金 → 3 事例 → 4 流れ。企業向けのページとサービス資料（印刷用）で同じものを使う */
export default function CompanyOverview({ locale, className }: { locale: Locale; className: string }) {
  const t = companyCopy(locale);
  return (
    <div className={className}>
      <section aria-labelledby="wc-capabilities">
        <SectionHeading id="wc-capabilities">{t.capabilities.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.capabilities.lead}</p>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          {t.capabilities.items.map((it) => (
            <div key={it.title} className="rounded-control border border-line bg-paper p-4 print:break-inside-avoid">
              <dt className="text-[14px] font-bold">{it.title}</dt>
              <dd className="mt-1 text-[13px] leading-relaxed">{it.body}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[13px] leading-relaxed text-muted">{t.capabilities.note}</p>
      </section>

      <section aria-labelledby="wc-price" className="mt-12 print:break-inside-avoid">
        <SectionHeading id="wc-price">{t.price.heading}</SectionHeading>
        <p className="mt-4 text-[20px] font-bold text-navy">{companyPriceLabel(priceRange, locale)}</p>
        <p className="mt-2 text-[14px] leading-relaxed">{t.price.body}</p>
      </section>

      <section aria-labelledby="wc-works" className="mt-12 print:break-inside-avoid">
        <SectionHeading id="wc-works">{t.works.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed">{t.works.lead}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 print:grid-cols-2">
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

      <section aria-labelledby="wc-flow" className="mt-12 print:break-inside-avoid">
        <SectionHeading id="wc-flow">{t.flow.heading}</SectionHeading>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
          {t.flow.steps.map((s, i) => (
            <li key={s.title} className="rounded-control border border-line bg-paper p-4">
              <p className="flex items-center gap-2 text-[15px] font-bold">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] text-white print:border print:border-navy print:bg-card print:text-navy">
                  {i + 1}
                </span>
                {s.title}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
