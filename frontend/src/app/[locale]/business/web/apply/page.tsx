import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import WebOrderForm from "@/components/forms/WebOrderForm";
import { pageBanners } from "@/data/images";
import { webApplyCopy } from "@/data/webSales";

// ホームページ制作の申込フォーム（docs/web-business/10 §10.2）。日本語だけ（docs/decisions/0013 #6）。英語のページは作らない。
// 受付は既存の受付関数（kind = "web_order"）。枠の割り当てと価格の照合はサーバーが行う。ここでは決済しない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（フォーム部品は既存の FormParts を使う）
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = webApplyCopy().meta;
  // フォームのページは検索エンジンに載せない（ほかの申込フォームと同じ扱い）
  return { title: t.title, description: t.description, robots: { index: false, follow: true } };
}

export default function Page() {
  const t = webApplyCopy();
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <WebOrderForm />
      </div>
    </PageHero>
  );
}
