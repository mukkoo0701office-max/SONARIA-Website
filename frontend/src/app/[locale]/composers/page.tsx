import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/layout/PageHero";
import { pageBanners } from "@/data/images";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { composerLocales, publishedComposers, worksByComposer } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { tr, isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { composersMeta } from "@/data/seo/composersMeta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  // 検索結果に出る title・description は画面の見出しとは別に持つ（data/seo/composersMeta.ts）。収録作品の多い3人の名前を入れる
  const m = composersMeta[locale];
  const top = [...publishedComposers]
    .sort((a, b) => worksByComposer(b.id).length - worksByComposer(a.id).length || a.name.en.localeCompare(b.name.en))
    .slice(0, 3)
    .map((c) => tr(c.short ?? c.name, locale));
  const img = pageBanners.composers;
  // 収録作品が無いあいだは中身の無いページなので検索エンジンに載せない
  return pageMetadata({
    locale,
    path: libraryPaths.composers,
    title: m.title,
    description: m.description(publishedComposers.length, top),
    image: { url: img.src, width: img.width, height: img.height, alt: m.title },
    noindex: publishedComposers.length === 0,
  });
}

// 作曲家の一覧（収録作品がある作曲家だけ）
export default async function ComposersPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const lib = getDictionary(locale).library;
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: lib.composer.indexTitle,
    itemListElement: publishedComposers.map((c, i) => {
      const url = absoluteUrl(localizedPath(composerLocales(c).includes(locale) ? locale : "ja", libraryPaths.composer(c.id)));
      return { "@type": "ListItem", position: i + 1, name: tr(c.name, locale), ...(url ? { url } : {}) };
    }),
  };
  return (
    <PageHero
      image={pageBanners.composers}
      alt=""
      title={lib.composer.indexTitle}
      lead={lib.composer.indexLead}
      before={<Breadcrumbs label={lib.breadcrumb} items={[{ label: lib.home, href: localizedPath(locale, "/") }, { label: lib.composers }]} />}
    >
      <ul className="mt-8 grid gap-2.5 min-[421px]:grid-cols-2">
        {publishedComposers.map((c) => (
          <li key={c.id}>
            <Link
              href={localizedPath(composerLocales(c).includes(locale) ? locale : "ja", libraryPaths.composer(c.id))}
              className="block rounded-card border border-line bg-card p-[13px] hover:border-navy"
            >
              <span className="block font-bold">{tr(c.name, locale)}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {[c.born?.slice(0, 4), c.died?.slice(0, 4)].filter(Boolean).join("–")} ・ {lib.category.works(worksByComposer(c.id).length)}
                {!composerLocales(c).includes(locale) && <> ・ {lib.onlyJapanese}</>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {publishedComposers.length > 0 && <JsonLd data={ld} />}
    </PageHero>
  );
}
