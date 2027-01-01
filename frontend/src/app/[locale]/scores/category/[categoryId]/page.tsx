import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import AffiliateSlot from "@/components/library/AffiliateSlot";
import WorkList, { workHref } from "@/components/library/WorkList";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { categories, categoryLocales, composerLocales, composerOf, getCategory, getWork, worksGroupedByComposer } from "@/data/scores/catalog";
import { categoryPicks } from "@/data/scores/categoryPicks";
import { libraryPaths } from "@/data/scores/paths";
import { pagePaths } from "@/data/site";
import { tr, isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

// 編成別・曲種別のカテゴリページ（catalog.ts の categories から自動生成）。
// 2027-01-01（docs/decisions/0043）: 作曲家ごとの見出し・選び方の入口・そろっているパート・ほかのカテゴリへのリンクを足した。
// 英語ページは、英語ページのある作品が MIN_CATEGORY_WORKS 件以上あるカテゴリだけ作る。

type Params = { locale: string; categoryId: string };
type Props = { params: Promise<Params> };

export const dynamicParams = false;
const NONE = "_none";

export function generateStaticParams({ params }: { params: { locale: string } }): { categoryId: string }[] {
  if (!isLocale(params.locale)) return [{ categoryId: NONE }];
  const locale = params.locale;
  const list = categories.filter((c) => categoryLocales(c.id).includes(locale)).map((c) => ({ categoryId: c.id }));
  return list.length > 0 ? list : [{ categoryId: NONE }];
}

function load(p: Params) {
  if (!isLocale(p.locale)) return null;
  const cat = getCategory(p.categoryId);
  if (!cat || !categoryLocales(cat.id).includes(p.locale)) return null;
  return { locale: p.locale, cat };
}


// 作曲家ごとの見出しに分けるのは、作品と作曲家がこの数以上のときだけ（少ないと見出しばかりになる）
const GROUP_MIN_WORKS = 12;
const GROUP_MIN_COMPOSERS = 3;

/** 説明文に入れる、収録作品の多い作曲家 3 人の名前（作曲家が 4 人以上のときだけ。「など」が正しくなるように） */
function topComposers(works: Parameters<typeof worksGroupedByComposer>[0], locale: Locale): string {
  const groups = worksGroupedByComposer(works);
  if (groups.length < 4) return "";
  const names = [...groups].sort((a, b) => b.works.length - a.works.length).slice(0, 3).map((g) => tr(g.composer.short ?? g.composer.name, locale));
  return locale === "ja" ? names.join("、") : names.join(", ");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = load(await params);
  if (!loaded) return {};
  const { locale, cat } = loaded;
  const t = getDictionary(locale).library.category;
  const name = tr(cat.pageName ?? cat.name, locale);
  return pageMetadata({
    locale,
    path: libraryPaths.category(cat.id),
    title: t.metaTitle(name),
    description: t.metaDescription(tr(cat.name, locale), cat.works.length, topComposers(cat.works, locale)),
    availableLocales: categoryLocales(cat.id),
  });
}

export default async function CategoryPage({ params }: Props) {
  const loaded = load(await params);
  if (!loaded) notFound();
  const { locale, cat } = loaded;
  const lib = getDictionary(locale).library;
  const t = lib.category;
  const groups = worksGroupedByComposer(cat.works);
  const grouped = cat.works.length >= GROUP_MIN_WORKS && groups.length >= GROUP_MIN_COMPOSERS;
  // 構造化データの並びは、画面の一覧の並びと同じにする
  const ordered = grouped ? groups.flatMap((g) => g.works) : cat.works;
  const picks = (categoryPicks[cat.id] ?? []).map((p) => ({ ...p, works: p.works.map(getWork).filter((w) => w !== undefined) })).filter((p) => p.works.length > 0);
  const chip = "inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 text-[13px] hover:border-navy";
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: t.heading(tr(cat.pageName ?? cat.name, locale)),
    numberOfItems: ordered.length,
    itemListElement: ordered.map((w, i) => {
      const url = absoluteUrl(workHref(w, locale));
      return { "@type": "ListItem", position: i + 1, name: tr(w.title, locale), ...(url ? { url } : {}) };
    }),
  };
  return (
    <Container className="pb-12">
      <Breadcrumbs
        label={lib.breadcrumb}
        items={[
          { label: lib.home, href: localizedPath(locale, "/") },
          { label: lib.scores, href: localizedPath(locale, pagePaths.scores) },
          { label: tr(cat.name, locale) },
        ]}
      />
      <h1 className="mt-5 text-2xl leading-snug text-navy sm:text-[32px]">{t.heading(tr(cat.pageName ?? cat.name, locale))}</h1>
      <p className="mt-2 max-w-[68ch] text-[15px] leading-[1.9]">{tr(cat.intro, locale)}</p>

      {picks.map((p) => (
        <section key={p.id} aria-labelledby={`pick-${p.id}`} className="mt-4 rounded-card border border-line bg-card px-[17px] pb-2 pt-4">
          <h2 id={`pick-${p.id}`} className="text-[15px] font-bold">
            {tr(p.heading, locale)}
          </h2>
          <ul className="mt-1 grid gap-x-6 text-[14px] sm:grid-cols-2">
            {p.works.map((w) => (
              <li key={w.id}>
                {/* スマホでも押しやすい高さ（44px 以上） */}
                <Link href={workHref(w, locale)} className="flex min-h-11 items-center text-navy underline">
                  {tr(composerOf(w).short ?? composerOf(w).name, locale)}
                  {locale === "ja" ? "：" : ": "}
                  {tr(w.title, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {/* Google AdSense（1 枠）。ページ下部の広告・アフィリエイト枠と並ばないよう、作品一覧の前に置く */}
      <AdSenseSlot unit="category-before-list" t={lib.adsense} />

      <section aria-labelledby="works" className="mt-8">
        <h2 id="works" className="heading-rule text-lg font-bold leading-snug text-navy">
          {grouped ? t.byComposer : tr(cat.name, locale)}
          <span className="ml-2 text-xs font-normal text-muted">{t.works(cat.works.length)}</span>
        </h2>
        {grouped ? (
          <>
            <nav aria-label={t.jump} className="mt-3">
              <ul className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <li key={g.composer.id}>
                    <a href={`#c-${g.composer.id}`} className={chip}>
                      {tr(g.composer.short ?? g.composer.name, locale)} <span className="ml-1 text-muted">({g.works.length})</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            {groups.map((g) => (
              <section key={g.composer.id} aria-labelledby={`c-${g.composer.id}`} className="mt-6">
                {/* 上に留まる帯に見出しが隠れないよう、飛んだときの余白をとる（作品ページの楽器ごとの見出しと同じ） */}
                <h3 id={`c-${g.composer.id}`} className="mb-1 scroll-mt-48 text-[15px] font-bold">
                  <Link href={localizedPath(composerLocales(g.composer).includes(locale) ? locale : "ja", libraryPaths.composer(g.composer.id))} className="inline-flex min-h-11 items-center text-navy underline">
                    {tr(g.composer.short ?? g.composer.name, locale)}
                  </Link>
                  {g.composer.born && g.composer.died && (
                    <span className="ml-2 text-xs font-normal text-muted">
                      {g.composer.born.slice(0, 4)}–{g.composer.died.slice(0, 4)}
                    </span>
                  )}
                </h3>
                <WorkList works={g.works} locale={locale} showComposer={false} showParts />
              </section>
            ))}
          </>
        ) : (
          <div className="mt-3">
            <WorkList works={cat.works} locale={locale} showParts />
          </div>
        )}
      </section>

      <nav aria-labelledby="other-categories" className="mt-10 rounded-card border border-line bg-card p-[17px]">
        <h2 id="other-categories" className="text-[15px] font-bold">
          {t.others}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {categories
            .filter((c) => c.id !== cat.id)
            .map((c) => (
              <li key={c.id}>
                <Link href={localizedPath(categoryLocales(c.id).includes(locale) ? locale : "ja", libraryPaths.category(c.id))} className={chip}>
                  {tr(c.name, locale)} <span className="ml-1 text-muted">({c.works.length})</span>
                </Link>
              </li>
            ))}
        </ul>
        <p className="mt-2 text-[14px]">
          <Link href={localizedPath(locale, pagePaths.scores)} className="inline-flex min-h-11 items-center text-navy underline">
            {lib.work.backToSearch}
          </Link>
        </p>
      </nav>
      <AffiliateSlot placement="category" t={lib.ad} />
      <JsonLd data={ld} />
    </Container>
  );
}
