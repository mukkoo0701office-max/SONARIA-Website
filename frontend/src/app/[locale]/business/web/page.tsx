import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { ConditionBadges, SectionHeading } from "@/components/business/BusinessPage";
import { businessHeroImages, siteImages } from "@/data/images";
import { withBasePath } from "@/lib/paths";
import { businessLocales, businessPaths } from "@/data/business";
import { webEstimateAnchor } from "@/data/webCompany";
import { webEntryCopy, webIndexPath } from "@/data/webSales";
import { previewImage } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// ホームページ制作の入口（2026-12-10 の整理、2026-12-13 claude-hub Issue #177 で商品を足した）。
// 「作る」（個人向け・企業・事業者向け）と「作ったあと」（Web・AI 顧問・広告）の 2 つのまとまりに、商品を 1 枚ずつのカードで並べる。
// 最初の画面で、商品の並びと料金の決まり方（条件バッジ）が一目で分かるようにする。料金の数字・申込はそれぞれのページに任せる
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
  // カードの写真は、行き先のページの見出し画像と同じ（装飾。スマホでは縦に伸びないよう出さない。弦楽器本体・顔・文字なし）
  const groups = [
    {
      id: "make",
      heading: t.groups.make,
      items: [
        { key: "personal" as const, href: localizedPath(locale, businessPaths.personal), image: businessHeroImages.personal },
        { key: "company" as const, href: localizedPath(locale, businessPaths.company), image: businessHeroImages.company },
      ],
    },
    {
      id: "grow",
      heading: t.groups.grow,
      items: [
        { key: "advisory" as const, href: localizedPath(locale, businessPaths.advisory), image: businessHeroImages.advisory },
        { key: "ads" as const, href: localizedPath(locale, businessPaths.ads), image: siteImages.home },
      ],
    },
  ];
  return (
    <Container width="wide" className="py-6 lg:py-10">
      <section aria-labelledby="wi-title">
        <div className="overflow-hidden rounded-card border border-line bg-paper">
          <div className="grid lg:grid-cols-[1.15fr_1fr]">
            <div className="px-6 py-7 sm:px-10 sm:py-9">
              <p className="text-[13px] font-semibold tracking-wide text-muted">{t.eyebrow}</p>
              <h1 id="wi-title" className="mt-2 font-brand text-[28px] leading-snug text-navy sm:text-[36px]">
                {/* 「、」のあとでだけ折り返す（言葉の途中で切れないように） */}
                {t.title.split(/(?<=、)/).map((part) => (
                  <span key={part} className="inline-block">
                    {part}
                  </span>
                ))}
              </h1>
              <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink sm:text-[15px]">{t.lead}</p>
            </div>
            {/* 見出し画像（2026-12-22 向山さんの依頼）。スマホは見出しの上に横長の帯（3:1）、PC は右の列いっぱい。装飾なので alt は空 */}
            {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
            <img
              src={withBasePath(businessHeroImages.entry.src)}
              width={businessHeroImages.entry.width}
              height={businessHeroImages.entry.height}
              alt=""
              decoding="async"
              style={businessHeroImages.entry.focus ? { objectPosition: businessHeroImages.entry.focus } : undefined}
              className="order-first aspect-[3/1] w-full object-cover lg:order-none lg:aspect-auto lg:h-full"
            />
          </div>
        </div>
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`wi-${g.id}`} className="mt-7">
            <SectionHeading id={`wi-${g.id}`}>{g.heading}</SectionHeading>
            {/* カード全体を 1 つのリンクにする（スマホで押しやすく、読み上げでは見出しと説明がひとまとまりで伝わる） */}
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {g.items.map(({ key, href, image }) => {
                const c = t.choices[key];
                return (
                  <li key={key} data-reveal="">
                    <Link
                      href={href}
                      className="card-lift group flex h-full flex-col overflow-hidden rounded-card border border-line bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
                    >
                      <span className="hidden overflow-hidden sm:block">
                        {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                        <img
                          src={withBasePath(image.src)}
                          width={image.width}
                          height={image.height}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          style={image.focus ? { objectPosition: image.focus } : undefined}
                          className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-32"
                        />
                      </span>
                      <span className="flex flex-1 flex-col p-5 sm:p-6">
                      <span className="text-[12px] font-bold tracking-wide text-muted">{c.label}</span>
                      <span className="mt-1 font-brand text-[20px] font-bold leading-snug text-navy sm:text-[21px]">
                        {/* 「、」「・」のあとでだけ折り返す（320px で言葉の途中で切れないように） */}
                        {c.title.split(/(?<=[、・])/).map((part) => (
                          <span key={part} className="inline-block">
                            {part}
                          </span>
                        ))}
                      </span>
                      <span className="mt-2 text-[14px] leading-relaxed text-ink">{c.body}</span>
                      <ConditionBadges items={c.badges} className="mt-3" />
                      <span className="mt-auto pt-4 text-[14px] font-bold text-navy">
                        {c.link} <span aria-hidden="true">→</span>
                      </span>
                      </span>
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
