import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { absoluteUrl } from "@/lib/seo";
import { withBasePath } from "@/lib/paths";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

// 2026-12-05 運営者の指示: 「管理人について」は「STRAURAについて」のページ（#curator）に統合した。
// 本番（さくら）では .htaccess の 301 で転送する（scripts/htaccess.mjs）。確認用の GitHub Pages など .htaccess が効かない環境のために、
// このページは検索結果に出さず（noindex・canonical は統合先）、すぐに統合先へ移る
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  const target = absoluteUrl(localizedPath(locale, pagePaths.about));
  return { title: dict.pages.profile, robots: { index: false, follow: true }, ...(target ? { alternates: { canonical: target } } : {}) };
}

export default async function ProfileRedirectPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const href = `${localizedPath(locale, pagePaths.about)}#curator`;
  return (
    <Container className="py-12">
      <meta httpEquiv="refresh" content={`0; url=${withBasePath(href)}`} />
      <p className="text-sm">
        <Link href={href} className="font-semibold text-navy underline">
          {dict.pages.profile}
        </Link>
      </p>
    </Container>
  );
}
