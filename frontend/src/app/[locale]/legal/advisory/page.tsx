import type { Metadata } from "next";
import ContentPage from "@/components/ContentPage";
import { advisoryTermsCopy, advisoryTermsPagePath, advisoryTermsTitleParts } from "@/data/advisoryTerms";
import { pageMetadata } from "@/lib/seo";

// Web・AI 顧問の利用規約（日本語だけ。2026-12-13 claude-hub Issue #177）。楽譜ページの広告枠の規約は 2026-12-14（決定 0019）から /legal/ads/ に分けた
// 申込フォーム（/ja/business/web/advisory/apply/）の同意の文がこの URL を指す（data/advisory.ts の advisoryTermsPath）。
// 申込は日本語だけ（0013 #6）なので、ページも日本語だけを作る。法律の専門家の確認は経ていない文案
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ locale: "ja", path: advisoryTermsPagePath, title: advisoryTermsCopy.title, description: advisoryTermsCopy.lead, availableLocales: ["ja"] });
}

export default function Page() {
  return <ContentPage locale="ja" copy={advisoryTermsCopy} titleParts={advisoryTermsTitleParts} />;
}
