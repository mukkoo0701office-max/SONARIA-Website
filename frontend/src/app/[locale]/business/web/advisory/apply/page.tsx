import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import AdvisoryApplyForm from "@/components/forms/AdvisoryApplyForm";
import { pageBanners } from "@/data/images";
import { advisoryApplyCopy } from "@/data/advisory";

// Web・AI 顧問の申込（料金の表とフォーム）。日本語だけ（ホームページ制作の申込と同じ: docs/decisions/0013 #6）
// 販売ページ（LP）と利用規約は別の作業（claude-hub Issue #177）。料金はデータベースから読み、ここには書かない
// 設計: docs/payments/ADVISORY_DESIGN.md、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = advisoryApplyCopy.meta;
  // 申込フォームは検索エンジンに載せない（ほかの申込フォームと同じ扱い）
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

export default function Page() {
  const t = advisoryApplyCopy;
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <AdvisoryApplyForm />
      </div>
    </PageHero>
  );
}
