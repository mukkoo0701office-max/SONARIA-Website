import Link from "next/link";
import WorkList from "@/components/library/WorkList";
import Disclosure from "@/components/search/Disclosure";
import { getDictionary } from "@/data/dictionaries";
import { categories, categoryLocales, composerLocales, featuredWorks, newestWorks, publishedComposers, worksByComposer } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { tr, localizedPath, type Locale } from "@/lib/i18n";

// 楽譜検索ページの下に出す「作曲家から探す」「編成・曲種から探す」「おすすめ」「新着」。
// 2026-12-09 運営者の指示: 検索の邪魔にならないよう、どれも畳む（components/search/Disclosure。中身のリンクは HTML に残る）。
// 生成済み HTML にリンクが含まれるよう、サーバー側で描画する（検索エンジンが作品ページへたどれる）
export default function LibraryBrowse({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).library;
  if (publishedComposers.length === 0) return null;
  const chip = "inline-block rounded-full border border-line bg-card px-3 py-1.5 text-[13px] hover:border-navy";
  return (
    <div className="mt-10 border-b border-line">
      {featuredWorks.length > 0 && (
        <Disclosure summary={<h2 id="featured" className="inline text-[15px] font-bold">{t.browse.featured}</h2>}>
          <WorkList works={featuredWorks.slice(0, 6)} locale={locale} />
        </Disclosure>
      )}
      <Disclosure summary={<h2 id="newest" className="inline text-[15px] font-bold">{t.browse.newest}</h2>}>
        <WorkList works={newestWorks(6)} locale={locale} />
      </Disclosure>
      {/* 見出しのリンク（作曲家の一覧ページ）は、開閉と取り合わないよう中身の最後に置く */}
      <Disclosure summary={<h2 id="by-composer" className="inline text-[15px] font-bold">{t.browse.byComposer}</h2>}>
        <ul className="flex flex-wrap gap-2">
          {publishedComposers.map((c) => (
            <li key={c.id}>
              <Link href={localizedPath(composerLocales(c).includes(locale) ? locale : "ja", libraryPaths.composer(c.id))} className={chip}>
                {tr(c.short ?? c.name, locale)} <span className="text-muted">({worksByComposer(c.id).length})</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px]">
          <Link href={localizedPath(locale, libraryPaths.composers)} className="font-semibold text-navy underline">
            {t.composers}
          </Link>
        </p>
      </Disclosure>
      {categories.length > 0 && (
        <Disclosure summary={<h2 id="by-category" className="inline text-[15px] font-bold">{t.browse.byCategory}</h2>}>
          <ul className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={localizedPath(categoryLocales(c.id).includes(locale) ? locale : "ja", libraryPaths.category(c.id))} className={chip}>
                  {tr(c.name, locale)} <span className="text-muted">({c.works.length})</span>
                </Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </div>
  );
}
