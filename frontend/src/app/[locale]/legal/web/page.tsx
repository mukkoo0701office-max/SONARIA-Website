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
  const copy = getDictionary(locale).contentPages.webTerms;
  // 本文は日本語だけなので、日本語版だけを検索に出す
  return pageMetadata({ locale, path: pagePaths.webTerms, title: copy.title, description: copy.lead, availableLocales: ["ja"], noindex: locale !== "ja" });
}

// ホームページ制作の利用規約（2026-12-10。docs/decisions/0013、キャンセル規定は docs/web-business/02 §2.7）。
// 料金・標準の範囲・キャンセル規定を変えたら、この内容と特定商取引法の表示（/legal/commerce/）も更新する。法律の専門家の確認は経ていない
export default async function LegalWebTermsPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  return <ContentPage locale={locale} copy={getDictionary(locale).contentPages.webTerms} />;
}
