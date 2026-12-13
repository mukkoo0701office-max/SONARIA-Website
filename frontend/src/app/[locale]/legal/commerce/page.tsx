import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { pagePaths } from "@/data/site";
import ContentPage from "@/components/ContentPage";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).contentPages.commerce;
  return pageMetadata({ locale, path: pagePaths.commerce, title: copy.title, description: copy.lead });
}

// 特定商取引法に基づく表示（決済導入 Phase 6。docs/payments/PAYMENTS_DESIGN.md）。
// 運営者の決定（2026-11-29）: 住所・電話番号は「請求があれば遅滞なく開示」。販売事業者の名前は 2026-12-13（claude-hub #231）から表示する。法律の専門家の確認は経ていない。
// 料金・支払い方法・キャンセル規定を変えたら、この内容も更新する
export default async function LegalCommercePage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  return <ContentPage locale={locale} copy={getDictionary(locale).contentPages.commerce} />;
}
