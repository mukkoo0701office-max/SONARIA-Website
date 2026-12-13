import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { SectionHeading } from "@/components/business/BusinessPage";
import { businessLocales, businessPaths } from "@/data/business";
import { webEstimateAnchor } from "@/data/webCompany";
import { webEntryCopy, webIndexPath } from "@/data/webSales";
import { previewImage } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// ホームページ制作の入口（2026-12-10 の整理、2026-12-13 claude-hub Issue #177 で商品を足した）。
// 「作る」（個人向け・企業・事業者向け）と「作ったあと」（Web・AI 顧問・広告）の 2 つのまとまりに、商品を 1 枚ずつのカードで並べる。
// 最初の画面で、商品の並びが一目で分かるようにする。料金・申込はそれぞれのページに任せる
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = webEntryCopy(locale).meta;
  return pageMetadata({ locale, path: webIndexPath, title: m.title, description: m.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: m.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale: Locale = raw === "ja" ? "ja" : "en";
  const t = webEntryCopy(locale);
  const groups = [
    {
      id: "make",
      heading: t.groups.make,
      items: [
        { key: "personal" as const, href: localizedPath(locale, businessPaths.personal) },
        { key: "company" as const, href: localizedPath(locale, businessPaths.company) },
      ],
    },
    {
      id: "grow",
      heading: t.groups.grow,
      items: [
        { key: "advisory" as const, href: localizedPath(locale, businessPaths.advisory) },
        { key: "ads" as const, href: localizedPath(locale, businessPaths.ads) },
      ],
    },
  ];
  return (
    <Container width="wide" className="py-8 lg:py-12">
      <section aria-labelledby="wi-title">
        <p className="text-[13px] font-semibold tracking-wide text-muted">{t.eyebrow}</p>
        <h1 id="wi-title" className="mt-2 font-brand text-[30px] leading-tight text-navy sm:text-[40px]">
          {t.title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed">{t.lead}</p>
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`wi-${g.id}`} className="mt-8">
            <SectionHeading id={`wi-${g.id}`}>{g.heading}</SectionHeading>
            {/* カード全体を 1 つのリンクにする（スマホで押しやすく、読み上げでは見出しと説明がひとまとまりで伝わる） */}
            <ul className="mt-4 grid gap-5 md:grid-cols-2">
              {g.items.map(({ key, href }) => {
                const c = t.choices[key];
                return (
                  <li key={key}>
                    <Link
                      href={href}
                      className="tactile flex h-full flex-col rounded-card border border-line bg-card p-6 hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:p-8"
                    >
                      <span className="text-[13px] font-semibold text-muted">{c.label}</span>
                      <span className="mt-1 text-[20px] font-bold leading-snug text-navy sm:text-[22px]">
                        {/* 「、」「・」のあとでだけ折り返す（320px で言葉の途中で切れないように） */}
                        {c.title.split(/(?<=[、・])/).map((part) => (
                          <span key={part} className="inline-block">
                            {part}
                          </span>
                        ))}
                      </span>
                      <span className="mt-3 text-[14px] leading-relaxed text-ink">{c.body}</span>
                      <span className="mt-auto pt-5 text-[14px] font-semibold text-navy underline">{c.link}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="mt-6 text-[13px] leading-relaxed">
          <Link href={`${localizedPath(locale, businessPaths.company)}#${webEstimateAnchor}`} className="text-navy underline">
            {t.note}
          </Link>
        </p>
      </section>
    </Container>
  );
}
