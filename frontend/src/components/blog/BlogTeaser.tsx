import { blogCopy, blogPaths, blogPosts, hasBlog } from "@/data/blog";
import PostList from "@/components/blog/PostList";
import ButtonLink from "@/components/ui/ButtonLink";
import { localizedPath, type Locale } from "@/lib/i18n";

// 管理人のページとレッスンのページに置く、ブログへの入口（新しい記事 2 本とボタン）。
// 記事が無いとき・ブログの無い言語では何も出さない
export default function BlogTeaser({ locale }: { locale: Locale }) {
  if (!hasBlog(locale)) return null;
  return (
    <section aria-labelledby="blog-teaser" className="mt-10 w-full">
      <h2 id="blog-teaser" data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy sm:text-xl">
        {blogCopy.title}
      </h2>
      <PostList posts={blogPosts.slice(0, 2)} compact />
      <div className="mt-4">
        <ButtonLink href={localizedPath(locale, blogPaths.index)} variant="secondary">
          {blogCopy.read}
        </ButtonLink>
      </div>
    </section>
  );
}
