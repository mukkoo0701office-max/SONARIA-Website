import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SampleNote from "@/components/blog/SampleNote";
import Container from "@/components/layout/Container";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { blogCopy, blogLocales, blogMonths, blogPaths, blogPosts, NONE } from "@/data/blog";
import { composerOf, getWork } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { curatorPath, pagePaths } from "@/data/site";
import { dateLabel, monthLabel } from "@/lib/blog";
import { localizedPath, tr } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { blogPostingLd } from "@/lib/structuredData";

// 管理人ブログの記事（docs/decisions/0038）。読ませるページなので飾りを置かず、本文は 16px・行間 1.9・1 行 43 字まで
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  const list = blogLocales.flatMap((locale) => blogPosts.map((p) => ({ locale: locale as string, slug: p.slug })));
  return list.length > 0 ? list : [{ locale: "ja", slug: NONE }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);
  if (!post) return {};
  return pageMetadata({ locale: "ja", path: blogPaths.post(post.slug), title: `${post.title} | ${blogCopy.title}`, description: post.summary, availableLocales: blogLocales, type: "article" });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const index = blogPosts.findIndex((p) => p.slug === slug);
  if (index < 0) notFound();
  const post = blogPosts[index];
  const month = blogMonths.find((m) => post.date.startsWith(m.id))!;
  const newer = blogPosts[index - 1];
  const older = blogPosts[index + 1];
  // 楽譜ライブラリから外れた作品は出さない（リンク切れを作らない）
  const works = (post.works ?? []).flatMap((id) => getWork(id) ?? []);
  const dict = getDictionary("ja");
  const link = "inline-flex min-h-11 items-center text-navy underline";

  return (
    <Container width="wide" className="pb-8 lg:pb-12">
      <JsonLd data={blogPostingLd(blogPaths.post(post.slug), post, { name: blogCopy.authorName, path: curatorPath })} />
      <div className="mb-4">
        <Breadcrumbs
          label={dict.library.breadcrumb}
          items={[
            { label: dict.pages.home, href: localizedPath("ja", "/") },
            { label: blogCopy.title, href: localizedPath("ja", blogPaths.index) },
            { label: monthLabel(month), href: localizedPath("ja", blogPaths.month(month.id)) },
            { label: post.title },
          ]}
        />
      </div>
      <SampleNote />
      <article className="rounded-card border border-line bg-card">
        <div className="mx-auto max-w-3xl p-6 sm:p-10">
          <p className="text-[13px] tabular-nums text-muted">
            <time dateTime={post.date}>{dateLabel(post.date)}</time>
            {post.updated && (
              <>
                {"　"}
                <time dateTime={post.updated}>{blogCopy.updated(dateLabel(post.updated))}</time>
              </>
            )}
          </p>
          <h1 className="mt-2 text-2xl leading-snug text-navy sm:text-[30px]">{post.title}</h1>

          {post.body.map((section, i) => (
            <section key={i} className={i === 0 ? "mt-6" : "mt-10"}>
              {section.heading && (
                <h2 data-reveal="" className="heading-rule text-[19px] font-bold leading-snug text-navy sm:text-[21px]">
                  {section.heading}
                </h2>
              )}
              {section.paragraphs.map((p, j) => (
                <p key={j} className="mt-4 text-[16px] leading-[1.9]">
                  {p}
                </p>
              ))}
            </section>
          ))}

          {works.length > 0 && (
            <section aria-labelledby="post-works" className="mt-10 rounded-card border border-line bg-paper p-5">
              <h2 id="post-works" className="text-[15px] font-bold text-navy">
                {blogCopy.works}
              </h2>
              <ul className="mt-1 text-[14px]">
                {works.map((w) => (
                  <li key={w.id}>
                    <Link href={localizedPath("ja", libraryPaths.work(w.id))} className={link}>
                      {composerOf(w).name.ja}「{tr(w.title, "ja")}」
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="post-author" className="mt-10 border-t border-line pt-6">
            <h2 id="post-author" className="text-[13px] font-bold text-muted">
              {blogCopy.authorHeading}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed">
              <span className="font-bold">{blogCopy.authorName}</span>
              {"　"}
              {blogCopy.authorBody}
            </p>
            <ul className="flex flex-wrap gap-x-5 text-[14px]">
              <li>
                <Link href={localizedPath("ja", curatorPath)} className={link}>
                  {blogCopy.authorProfile}
                </Link>
              </li>
              <li>
                <Link href={localizedPath("ja", pagePaths.lessons)} className={link}>
                  {blogCopy.authorLessons}
                </Link>
              </li>
            </ul>
          </section>

          <nav aria-label={blogCopy.pager} className="mt-6 border-t border-line pt-4">
            {(older || newer) && (
              <ul className="grid gap-x-6 sm:grid-cols-2">
                {[
                  { post: older, label: blogCopy.older, side: "" },
                  { post: newer, label: blogCopy.newer, side: "sm:col-start-2 sm:text-right" },
                ].map(
                  (n) =>
                    n.post && (
                      <li key={n.label} className={n.side}>
                        <Link href={localizedPath("ja", blogPaths.post(n.post.slug))} className="group block rounded-button py-2">
                          <span className="block text-[12px] text-muted">{n.label}</span>
                          <span className="mt-0.5 block text-[14px] leading-snug text-navy underline">{n.post.title}</span>
                        </Link>
                      </li>
                    ),
                )}
              </ul>
            )}
            <Link href={localizedPath("ja", blogPaths.index)} className={`${link} mt-2 text-[14px]`}>
              {blogCopy.all}
            </Link>
          </nav>
        </div>
      </article>
    </Container>
  );
}
