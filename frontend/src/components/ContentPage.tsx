import Link from "next/link";
import Container from "@/components/layout/Container";
import PageToc from "@/components/layout/PageToc";
import { getDictionary } from "@/data/dictionaries";
import type { ContentCopy } from "@/data/dictionaries/types";
import { siteImages, type ImageKey, type SiteImage } from "@/data/images";
import { localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";

type Props = {
  locale: Locale;
  copy: ContentCopy;
  image?: ImageKey;
  children?: React.ReactNode; // ページ下部のボタン・リンク
  portrait?: { image: SiteImage; alt: string }; // 本文の最初に添える人物写真（管理人プロフィールだけ）
  after?: React.ReactNode; // 本文のセクションの後に続ける追加のセクション（ボタンより前）
  // 本文のカードの下に出す申込フォーム（2026-12-05 運営者の指示: 体験レッスン・各サービスのフォームを畳まずに出す）
  form?: { heading: string; node: React.ReactNode };
  banner?: { image: SiteImage; alt: string }; // 文字入りの見出し画像（切り抜かずに全体を出す。image より優先）
  toc?: boolean; // 縦に長いページだけ、見出しへ飛べる目次を付ける（基準は data/pageToc.ts）
  titleParts?: readonly string[]; // 見出しを語の切れ目でだけ改行するときの区切り（つなげると copy.title と同じ）
};

// サービス・紹介ページの共通レイアウト（見出しごとの段落・箇条書き）
export default function ContentPage({ locale, copy, image, children, portrait, after, banner, form, titleParts, toc = false }: Props) {
  const dict = getDictionary(locale);
  const img = image ? siteImages[image] : null;
  const sectionId = (index: number) => `section-${index + 1}`;
  const tocItems = [...copy.sections.map((s, i) => ({ id: sectionId(i), label: s.heading })), ...(form ? [{ id: "order-heading", label: form.heading }] : [])];

  return (
    <Container width="wide" className="py-8 lg:py-12">
      {toc && <PageToc locale={locale} items={tocItems} />}
      <article className="overflow-hidden rounded-card border border-line bg-card">
        {banner ? (
          // eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない
          <img src={withBasePath(banner.image.src)} width={banner.image.width} height={banner.image.height} alt={banner.alt} decoding="async" className="h-auto w-full" />
        ) : img && (
          // eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない
          <img
            src={withBasePath(img.src)}
            width={img.width}
            height={img.height}
            alt={image ? dict.images.alt[image] : ""}
            decoding="async"
            style={img.focus ? { objectPosition: img.focus } : undefined}
            // 下層ページの見出し画像は控えめな高さにする（運営者の指定: 以前の約半分。PC 6:1、スマホ 3:1）
            className="aspect-[3/1] w-full object-cover sm:aspect-[6/1]"
          />
        )}
        <div className="mx-auto max-w-3xl p-6 sm:p-10">
          <h1 className="text-2xl leading-snug text-navy sm:text-[34px]">
            {titleParts
              ? titleParts.map((part) => (
                  <span key={part} className="inline-block">
                    {part}
                  </span>
                ))
              : copy.title}
          </h1>
          <p className="mt-4 text-sm leading-relaxed sm:text-base">{copy.lead}</p>
          {portrait && (
            // eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない
            <img
              src={withBasePath(portrait.image.src)}
              width={portrait.image.width}
              height={portrait.image.height}
              alt={portrait.alt}
              decoding="async"
              className="mt-6 w-full max-w-[280px] rounded-card border border-line object-cover sm:float-right sm:mb-4 sm:ml-6 sm:mt-8 sm:w-[240px]"
            />
          )}

          {copy.sections.map((section, index) => (
            <section key={section.heading} className="mt-8">
              <h2 id={sectionId(index)} data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy sm:text-xl">{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">
                  {paragraph}
                </p>
              ))}
              {section.items &&
                (section.ordered ? (
                  <ol className="mt-3 grid list-decimal gap-1.5 pl-5 text-[14px] leading-relaxed sm:text-[15px]">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                ) : (
                  <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[14px] leading-relaxed sm:text-[15px]">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ))}
              {section.links && (
                <ul className="mt-3 grid gap-1.5 text-[14px] sm:text-[15px]">
                  {section.links.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} target="_blank" rel="noopener" className="text-navy underline">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {copy.footnote && <p className="mt-8 rounded-button bg-paper p-4 text-[13px] leading-relaxed text-muted">{copy.footnote}</p>}

          {after && <div className="clear-both">{after}</div>}

          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}

          <Link href={localizedPath(locale, "/")} className="mt-8 inline-block text-[13px] text-navy underline">
            {dict.common.backToHome}
          </Link>
        </div>
      </article>
      {form && (
        <section id="order" aria-labelledby="order-heading" className="mt-8 scroll-mt-32">
          <h2 id="order-heading" data-reveal="" className="heading-rule mb-4 text-xl font-bold leading-snug text-navy sm:text-2xl">
            {form.heading}
          </h2>
          {form.node}
        </section>
      )}
    </Container>
  );
}
