import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import CompanyOverview from "@/components/business/CompanyOverview";
import PrintButton from "@/components/business/PrintButton";
import { companyCopy, webCompanyPath, webEstimateAnchor } from "@/data/webCompany";
import { localizedPath } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/seo";

// 企業・事業者向けのサービス資料（印刷用。2026-12-10 の整理で新設）。日本語だけ・検索エンジンに載せない（noindex）。
// 中身は企業向けのページと同じデータ（data/webCompany.ts）から作る。別の資料ファイルは持たない（内容がずれないように）。
// 「印刷して PDF で保存」はブラウザの印刷画面を開くだけ。印刷のときはサイトのヘッダー・フッターなどを隠す（下の @media print）
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = companyCopy("ja").guide.meta;
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

// 印刷のときは main の中だけを出す（ヘッダー・フッター・シェアボタン・季節の飾りなどは body 直下の別の要素）
const printCss = `@media print {
  @page { size: A4; margin: 14mm; }
  body > *:not(main) { display: none !important; }
  body { background: var(--color-card) !important; }
  .print-guide a { text-decoration: none; }
}`;

export default function Page() {
  const t = companyCopy("ja");
  const estimatePath = `${localizedPath("ja", webCompanyPath)}#${webEstimateAnchor}`;
  // 紙では URL を文字で読めるようにする（公開 URL が未設定のビルドではパスだけ）
  const estimateUrl = absoluteUrl(estimatePath) ?? estimatePath;
  return (
    <Container width="wide" className="print-guide py-8 lg:py-12 print:max-w-none print:p-0">
      <style>{printCss}</style>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href={localizedPath("ja", webCompanyPath)} className="text-[13px] text-navy underline">
          {t.guide.back}
        </Link>
        <div className="grid justify-items-end gap-1">
          <PrintButton label={t.guide.print} />
          <p className="text-[12px] text-muted">{t.guide.printHelp}</p>
        </div>
      </div>

      <section aria-labelledby="wg-title" className="mt-6 rounded-card border border-line bg-card px-6 py-8 sm:px-10 print:mt-0 print:border-0 print:px-0 print:py-0">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.hero.eyebrow}</p>
        <h1 id="wg-title" className="mt-2 font-brand text-[28px] leading-tight text-navy sm:text-[34px]">
          {t.guide.title}
        </h1>
        <p className="mt-4 text-[18px] font-bold text-navy">{t.hero.title}</p>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed">{t.hero.lead}</p>
      </section>

      <CompanyOverview locale="ja" className="mt-6 rounded-card border border-line bg-card px-6 py-8 sm:px-10 print:mt-8 print:border-0 print:px-0 print:py-0" />

      <section aria-labelledby="wg-contact" className="mt-6 rounded-card border border-navy bg-subtle px-6 py-6 sm:px-10 print:mt-8 print:break-inside-avoid">
        <h2 id="wg-contact" className="text-[16px] font-bold">
          {t.guide.contactHeading}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed">{t.guide.contactBody}</p>
        <p className="mt-1 break-all text-[14px] font-semibold text-navy">
          <Link href={estimatePath} className="underline">
            {estimateUrl}
          </Link>
        </p>
      </section>
    </Container>
  );
}
