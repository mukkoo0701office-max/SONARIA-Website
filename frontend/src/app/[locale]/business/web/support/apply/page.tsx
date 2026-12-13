import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import SupportApplyForm from "@/components/forms/SupportApplyForm";
import { pageBanners } from "@/data/images";
import { supportApplyCopy } from "@/data/support";

// ホームページの更新サポート（月額）の内容・料金・申込（日本語だけ。ホームページ制作の申込と同じ: docs/decisions/0013 #6）
// 料金はデータベースから読み、ここには書かない。受付は停止のまま作る（開けるのは向山さんの YES のあと。claude-hub Issue #206）
// 設計: docs/payments/ADVISORY_DESIGN.md「9」、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = supportApplyCopy.meta;
  // 申込フォームは検索エンジンに載せない（ほかの申込フォームと同じ扱い）
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

export default function Page() {
  const t = supportApplyCopy;
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <SupportApplyForm />
      </div>
    </PageHero>
  );
}
