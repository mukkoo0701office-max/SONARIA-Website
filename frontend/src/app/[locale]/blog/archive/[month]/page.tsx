import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArchiveNav from "@/components/blog/ArchiveNav";
import PostList from "@/components/blog/PostList";
import SampleNote from "@/components/blog/SampleNote";
import Container from "@/components/layout/Container";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import { getDictionary } from "@/data/dictionaries";
import { blogCopy, blogLocales, blogMonths, blogPaths, NONE } from "@/data/blog";
import { monthLabel } from "@/lib/blog";
import { localizedPath } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

// 月ごとの記事（/ja/blog/archive/2027-01/）。一覧と同じ記事が並ぶだけのページなので、検索エンジンには載せない（記事のページを載せる）
type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  const list = blogLocales.flatMap((locale) => blogMonths.map((m) => ({ locale: locale as string, month: m.id })));
  return list.length > 0 ? list : [{ locale: "ja", month: NONE }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month } = await params;
  const m = blogMonths.find((x) => x.id === month);
  if (!m) return {};
  return pageMetadata({
    locale: "ja",
    path: blogPaths.month(m.id),
    title: `${blogCopy.monthTitle(monthLabel(m))} | ${blogCopy.title}`,
    description: blogCopy.monthDescription(monthLabel(m), m.posts.length),
    availableLocales: blogLocales,
    noindex: true,
  });
}

export default async function BlogMonthPage({ params }: Props) {
  const { month } = await params;
  const m = blogMonths.find((x) => x.id === month);
  if (!m) notFound();
  const dict = getDictionary("ja");
  return (
    <Container width="wide" className="pb-8 lg:pb-12">
      <div className="mb-4">
        <Breadcrumbs
          label={dict.library.breadcrumb}
          items={[{ label: dict.pages.home, href: localizedPath("ja", "/") }, { label: blogCopy.title, href: localizedPath("ja", blogPaths.index) }, { label: monthLabel(m) }]}
        />
      </div>
      <SampleNote />
      <div className="rounded-card border border-line bg-card">
        <div className="mx-auto max-w-3xl p-6 sm:p-10">
          <h1 className="text-2xl leading-snug text-navy sm:text-[34px]">{blogCopy.monthTitle(monthLabel(m))}</h1>
          <PostList posts={m.posts} />
          <ArchiveNav current={m.id} />
        </div>
      </div>
    </Container>
  );
}
