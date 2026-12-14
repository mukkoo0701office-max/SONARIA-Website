import type { Metadata } from "next";
import ContentPage from "@/components/ContentPage";
import { adTermsCopy, adTermsPagePath, adTermsTitleParts } from "@/data/adTerms";
import { pageMetadata } from "@/lib/seo";

// 楽譜ページの広告枠の利用規約（日本語だけ。2026-12-14 決定 docs/decisions/0019）
// 申込フォーム（/ja/business/web/ads/apply/）の同意の文と、Stripe の決済画面の要点（_shared/advisoryStripe.ts の termsUrl）がこの URL を指す。
// 申込は日本語だけ（0013 #6）なので、ページも日本語だけを作る。法律の専門家の確認は経ていない文案
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ locale: "ja", path: adTermsPagePath, title: adTermsCopy.title, description: adTermsCopy.lead, availableLocales: ["ja"] });
}

export default function Page() {
  return <ContentPage locale="ja" copy={adTermsCopy} titleParts={adTermsTitleParts} />;
}
