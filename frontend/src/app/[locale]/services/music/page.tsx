import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { musicServicesPath } from "@/data/navigation";
import { pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// 音楽サービスのまとめのページ（2026-12-13 向山さんの YES・claude-hub #261）。
// ヘッダーの見出し「音楽サービス」の行き先。各サービスが誰の・何の役に立つかを2〜3文ずつ書き、詳しい内容と申込は各ページへ。
// 料金は各ページの出し方に任せ、ここには書かない（食い違いを作らない）。広告は置かない
const keys = ["lessons", "bowing", "recording", "performance"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).musicServices;
  // サイト名は layout の title の template が付ける
  return pageMetadata({ locale, path: musicServicesPath, title: t.metaTitle, description: t.metaDescription });
}

export default async function MusicServicesPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = getDictionary(locale).musicServices;
  const url = absoluteUrl(`/${locale}${musicServicesPath}`);

  // 構造化データ: ページに出しているサービスの一覧だけ（料金・評価は書かない）
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: t.heading,
    description: t.metaDescription,
    ...(url ? { url } : {}),
    inLanguage: locale,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: keys.map((k, i) => {
        const itemUrl = absoluteUrl(localizedPath(locale, pagePaths[k]));
        return { "@type": "ListItem", position: i + 1, name: t.items[k].title, ...(itemUrl ? { url: itemUrl } : {}) };
      }),
    },
  };

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <JsonLd data={ld} />
      <h1 className="text-2xl font-bold sm:text-3xl">{t.heading}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed sm:text-base">{t.lead}</p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {keys.map((k) => {
          const item = t.items[k];
          return (
            <li key={k} className="flex flex-col rounded-card border border-line bg-card p-5 sm:p-6">
              <h2 className="text-lg font-bold">{item.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed">{item.body}</p>
              <p className="mt-4">
                <Link href={localizedPath(locale, pagePaths[k])} className="tactile inline-flex min-h-11 items-center rounded-button border border-navy px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
                  {item.cta}
                  <span aria-hidden="true" className="ml-2">
                    ›
                  </span>
                </Link>
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-[13px] text-muted">{t.priceNote}</p>
    </Container>
  );
}
