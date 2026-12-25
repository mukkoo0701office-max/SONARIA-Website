import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArchiveNav from "@/components/blog/ArchiveNav";
import PostList from "@/components/blog/PostList";
import SampleNote from "@/components/blog/SampleNote";
import PageHero from "@/components/layout/PageHero";
import { blogCopy, blogLocales, blogPaths, blogPosts, isSampleBlog, NONE } from "@/data/blog";
import { pageBanners } from "@/data/images";
import { pageMetadata } from "@/lib/seo";

// 管理人ブログの一覧（docs/decisions/0037）。新しい記事 5 本と、月ごとの記事。それより前の記事は月ごとの一覧から読む
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
const LATEST = 5;

export function generateStaticParams() {
  return blogLocales.length > 0 ? blogLocales.map((locale) => ({ locale })) : [{ locale: NONE }];
}

export function generateMetadata(): Metadata {
  if (blogPosts.length === 0) return {};
  return pageMetadata({ locale: "ja", path: blogPaths.index, title: blogCopy.title, description: blogCopy.lead, availableLocales: blogLocales });
}

export default function BlogPage() {
  if (blogPosts.length === 0) notFound();
  return (
    <PageHero image={pageBanners.blog} alt="" title={blogCopy.title} lead={blogCopy.lead} before={isSampleBlog ? <div className="pt-4"><SampleNote /></div> : undefined}>
      <section aria-labelledby="blog-latest" className="mt-8">
        <h2 id="blog-latest" data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy sm:text-xl">
          {blogCopy.latest}
        </h2>
        <PostList posts={blogPosts.slice(0, LATEST)} />
      </section>
      <ArchiveNav />
    </PageHero>
  );
}
