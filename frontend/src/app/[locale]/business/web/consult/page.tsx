import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import { pageBanners } from "@/data/images";
import WebConsultForm from "@/components/forms/WebConsultForm";
import { businessLocales } from "@/data/business";
import { webConsultCopy } from "@/data/webConsult";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

// ホームページ制作の相談・見積もり依頼（docs/decisions/0007）。日本語・英語だけ作る。
// 受付はお問い合わせと同じ受付関数・管理画面の案件（topic = "web"）。購入・決済はここで確定しない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（フォーム部品は既存の FormParts を使う）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = webConsultCopy(locale).meta;
  // フォームのページは検索エンジンに載せない（お問い合わせ・申込のページと同じ扱い）
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = (raw as Locale) === "en" ? "en" : "ja";
  const t = webConsultCopy(locale);
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <WebConsultForm locale={locale} />
      </div>
    </PageHero>
  );
}
