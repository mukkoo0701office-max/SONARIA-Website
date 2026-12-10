import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { businessLocales } from "@/data/business";
import { webSalesPath } from "@/data/webSales";
import { templateCopy } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { absoluteUrl } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 旧「3つのデザインの比較ページ」。2026-12-10 の整理で個人向けのページの #designs に統合した。
// 本番（Cloudflare Pages）は _redirects の 301 で転送する（scripts/cloudflare.mjs）。_redirects が効かない確認用の環境のために、
// このページは検索結果に出さず（noindex・canonical は移転先）、すぐに移転先へ移る（app/[locale]/profile/page.tsx と同じ形）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

const target = (locale: Locale) => localizedPath(locale, webSalesPath);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const canonical = absoluteUrl(target(locale));
  return { title: templateCopy(locale).meta.title, robots: { index: false, follow: true }, ...(canonical ? { alternates: { canonical } } : {}) };
}

export default async function TemplatesRedirectPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "ja" ? "ja" : "en";
  const href = `${target(locale)}#designs`;
  return (
    <Container className="py-12">
      <meta httpEquiv="refresh" content={`0; url=${withBasePath(href)}`} />
      <p className="text-sm">
        <Link href={href} className="font-semibold text-navy underline">
          {templateCopy(locale).meta.title}
        </Link>
      </p>
    </Container>
  );
}
