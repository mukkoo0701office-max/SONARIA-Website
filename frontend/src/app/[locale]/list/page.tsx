import type { Metadata } from "next";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import Container from "@/components/layout/Container";
import ShareListView from "@/components/tools/ShareListView";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { toolPaths } from "@/data/tools";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).shareList;
  // リンクの中身で表示が変わるページなので、検索結果には出さない
  return pageMetadata({ locale, path: toolPaths.list, title: t.pageTitle, description: t.lead, noindex: true });
}

// 楽譜リスト（2026-12-08）。作成中のリストは端末に、共有するリストはリンク（URL のクエリ）にだけ入る
export default async function ListPage({ params }: Props) {
  const { locale } = await params;
  const dict = getDictionary(locale as Locale);
  const t = dict.shareList;
  return (
    <Container className="py-8 sm:py-12">
      <ShareListView
        copy={t}
        locale={locale as Locale}
        links={{ scores: localizedPath(locale as Locale, pagePaths.scores) }}
        ad={<AdSenseSlot unit="tools-list-bottom" t={dict.library.adsense} />}
      />
    </Container>
  );
}
