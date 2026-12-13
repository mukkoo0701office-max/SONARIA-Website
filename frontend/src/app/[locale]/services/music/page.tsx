import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/layout/PageHero";
import ButtonLink from "@/components/ui/ButtonLink";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { pageBanners, siteImages } from "@/data/images";
import { withBasePath } from "@/lib/paths";
import { musicServicesPath, pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { serviceLd } from "@/lib/structuredData";

type Props = { params: Promise<{ locale: string }> };

// 音楽サービスのまとめのページ（2026-12-13 claude-hub Issue #261。上部メニューの「音楽サービス」の見出しの行き先）。
// リンクを並べただけにせず、各サービスが誰の・何の役に立つかを説明する。料金は各ページと同じく、このページにも出さない
// 2026-12-14 運営者の指示「写真も充実させて」: 各サービスのカードに、そのサービスのページと同じ写真を載せる（人物の顔なし）
const items = [
  { key: "lessons", path: pagePaths.lessons, image: siteImages.lessons },
  { key: "bowing", path: pagePaths.bowing, image: siteImages.bowing },
  { key: "recording", path: pagePaths.recording, image: siteImages.recording },
  { key: "performance", path: pagePaths.performance, image: siteImages.performance },
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).musicServices;
  return pageMetadata({ locale, path: musicServicesPath, title: t.title, description: t.lead });
}

export default async function MusicServicesPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const dict = getDictionary(locale);
  const t = dict.musicServices;

  return (
    <>
      {/* 各サービスを Service として並べる（ページに表示している名前と説明だけ） */}
      <JsonLd data={items.map((it) => serviceLd(locale, it.path, t.items[it.key].heading, t.items[it.key].body))} />
      {/* 見出しの写真は、カードのどれとも重ならないホールの写真（チューナーのページと同じ） */}
      <PageHero image={pageBanners.tuner} alt="" title={t.title} lead={t.lead}>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {items.map((it) => {
            const copy = t.items[it.key];
            return (
              <li key={it.key} className="flex flex-col overflow-hidden rounded-card border border-line">
                {/* 写真は飾り（見出しで内容が分かる）。サービスごとに主役が残る位置で 3:2 に切り抜く */}
                {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
                <img
                  src={withBasePath(it.image.src)}
                  width={it.image.width}
                  height={it.image.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={it.image.focus ? { objectPosition: it.image.focus } : undefined}
                  className="aspect-[3/2] w-full object-cover"
                />
                <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-bold text-navy">{copy.heading}</h2>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed sm:text-[15px]">{copy.body}</p>
                <Link href={localizedPath(locale, it.path)} className="mt-4 inline-flex min-h-11 items-center gap-1 self-start text-[14px] font-semibold text-navy underline underline-offset-4">
                  {t.more(copy.heading)}
                  <span aria-hidden="true">›</span>
                </Link>
                </div>
              </li>
            );
          })}
        </ul>
        {/* どのサービスか決まっていない方の相談先（効く目標2: まとめのページから申込・相談へ） */}
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={localizedPath(locale, pagePaths.contact)}>{dict.contentCta.contact}</ButtonLink>
        </div>
      </PageHero>
    </>
  );
}
