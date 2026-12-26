import type { MetadataRoute } from "next";
import { blogLocales, blogPaths, blogPosts } from "@/data/blog";
import { businessLocales, businessPaths } from "@/data/business";
import { categories, categoryLocales, composerLocales, publishedComposers, workLocales, works } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { musicServicesPath, pagePaths, type PageKey } from "@/data/site";
import { toolPaths } from "@/data/tools";
import { alternateLanguages, locales, type Locale } from "@/lib/i18n";
import { absoluteUrl, isIndexable, teachersIndexable } from "@/lib/seo";

export const dynamic = "force-static";

// sitemap.xml。カタログから自動で作るため、作品の追加・削除で自動的に更新される。
// 登録するのは公開済みで内容のある URL だけ（準備中のページ・検索条件付きの URL・存在しない言語の URL は入れない）。
// 公開 URL（NEXT_PUBLIC_SITE_URL）が未設定、または掲載を許可していないビルドでは空にする。

// 内容のある固定ページ（準備中の performance・contact・privacy は除く）
const staticPages: PageKey[] = ["home", "scores", "bowing", "lessons", "recording", "community", "teachers", "about"];

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isIndexable || !absoluteUrl("/")) return [];
  const entries: MetadataRoute.Sitemap = [];

  function add(path: string, available: readonly Locale[], lastModified?: string) {
    const languages = alternateLanguages(path, available, absoluteUrl);
    for (const l of locales.filter((x) => available.includes(x))) {
      entries.push({
        url: absoluteUrl(`/${l}${path}`)!,
        ...(lastModified ? { lastModified } : {}),
        ...(Object.keys(languages).length > 0 ? { alternates: { languages } } : {}),
      });
    }
  }

  // 一覧のページの更新日 = そこに並ぶ作品の最新の更新日（2026-12-08: 作品の追加・更新を検索エンジンに伝える）
  const latest = (ws: readonly { updatedAt?: string }[]) => ws.reduce<string | undefined>((m, w) => (w.updatedAt && (!m || w.updatedAt > m) ? w.updatedAt : m), undefined);
  const allLatest = latest(works);

  // 講師を探すは、運営者が掲載を許可したときだけ（TEACHERS_INDEXABLE。teachers/page.tsx）。
  // 講師ごとのプロフィール（/teachers/profile/?id=…）は中身がブラウザで決まるため入れない（決定 0014）
  for (const key of staticPages.filter((k) => k !== "teachers" || teachersIndexable)) add(pagePaths[key], locales, key === "home" || key === "scores" ? allLatest : undefined);
  for (const w of works) add(libraryPaths.work(w.id), workLocales(w), w.updatedAt);
  if (publishedComposers.length > 0) add(libraryPaths.composers, locales, allLatest);
  for (const c of publishedComposers) add(libraryPaths.composer(c.id), composerLocales(c), latest(works.filter((w) => w.composerId === c.id)));
  for (const cat of categories) add(libraryPaths.category(cat.id), categoryLocales(cat.id), latest(cat.works));
  // 楽譜リスト（/list/）は noindex のため入れない
  add(toolPaths.tuner, locales);
  // 音楽サービスのまとめのページ（2026-12-13 claude-hub Issue #261）
  add(musicServicesPath, locales);
  // 管理人ブログ（日本語だけ）。月ごとの一覧は noindex なので入れない。記事が無いあいだはどれも入らない
  const postDate = (p: (typeof blogPosts)[number]) => p.updated ?? p.date;
  if (blogPosts.length > 0) add(blogPaths.index, blogLocales, blogPosts.map(postDate).sort().at(-1));
  for (const p of blogPosts) add(blogPaths.post(p.slug), blogLocales, postDate(p));
  // 事業紹介（日本語・英語だけ）
  for (const path of Object.values(businessPaths)) add(path, businessLocales);
  return entries;
}
