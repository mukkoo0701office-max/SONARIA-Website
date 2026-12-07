import type { Metadata } from "next";
import ContentPage from "@/components/ContentPage";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { isLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.scoreTerms;
  return pageMetadata({ locale, path: pagePaths.scoreTerms, title: copy.title, description: copy.lead });
}

// 楽譜の利用条件・権利者の方へ（2026-12-08）。権利確認前の版も公開する運営者の決定（docs/decisions/0004）の受け皿として、
// 利用条件と公開停止の依頼の窓口を示す。法律の専門家の確認は経ていない（docs/legal/LEGAL_DEFENSE_AUDIT_20261208.md）
export default async function LegalScoreTermsPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  return <ContentPage locale={locale} copy={getDictionary(locale).contentPages.scoreTerms} />;
}
