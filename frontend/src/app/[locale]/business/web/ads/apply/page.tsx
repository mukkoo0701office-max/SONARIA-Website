import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import AdApplyForm from "@/components/forms/AdApplyForm";
import { pageBanners } from "@/data/images";
import { adApplyCopy } from "@/data/adApply";
import { adCategoryDefs } from "@/data/scores/categories";

// 楽譜ページの広告枠（広告枠だけの申込）の料金・流れ・申込（日本語だけ。ホームページ制作の申込と同じ: docs/decisions/0013 #6）
// 2026-12-14 向山さんの決定（docs/decisions/0019）: 顧問とは別の商品。申込と同時に支払い、STRAURA が中身を確かめて合格なら掲載
// 料金はデータベースから読み、ここには書かない。受付は停止のまま作る（始めるのは料金が決まり、向山さんの YES のあと）
// 分野は楽譜ライブラリの 11 分野（categories.ts の adCategoryDefs）。サーバーの AD_CATEGORIES（_shared/advisory.ts）・データベースの
// private.ad_categories() と同じ一覧（tests/adSlot.test.mjs で突き合わせる）。満枠の分野は ad_offer の full で選べなくする
// 設計: docs/payments/ADVISORY_DESIGN.md「10」、デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = adApplyCopy.meta;
  // 申込フォームは検索エンジンに載せない（ほかの申込フォームと同じ扱い）
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

export default function Page() {
  const t = adApplyCopy;
  const options = adCategoryDefs.map((c) => ({ id: c.id, name: c.name.ja }));
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <AdApplyForm categories={options} />
      </div>
    </PageHero>
  );
}
