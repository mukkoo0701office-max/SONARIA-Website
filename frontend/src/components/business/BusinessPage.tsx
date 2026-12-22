import Link from "next/link";
import Container from "@/components/layout/Container";
import ButtonLink from "@/components/ui/ButtonLink";
import { businessCopy, businessProducts, isPurchasable, type BusinessUnit, type ProductId } from "@/data/business";
import { getDictionary } from "@/data/dictionaries";
import { pageBanners, type SiteImage } from "@/data/images";
import { curatorPath, pagePaths } from "@/data/site";
import { withBasePath } from "@/lib/paths";
import { localizedPath, type Locale } from "@/lib/i18n";

// Web 事業・業務DX 事業の紹介ページの共通レイアウト（docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md のカード・余白にそろえる）。
// 購入・申し込み・決済のリンクは置かない。相談はお問い合わせページへ案内するだけ（運営者の決定 2026-12-01）
// image：ページごとの見出し画像（data/images.ts の businessHeroImages）。無ければ共通の帯
export function BusinessShell({ locale, title, lead, image = pageBanners.business, children }: { locale: Locale; title: string; lead: string; image?: SiteImage; children: React.ReactNode }) {
  const dict = getDictionary(locale);
  const t = businessCopy(locale);
  return (
    <Container width="wide" className="py-8 lg:py-12">
      <article className="overflow-hidden rounded-card border border-line bg-card">
        {/* 2026-12-05: 他の下層ページと同じ写真のバナー（装飾。PC 6:1・スマホ 3:1） */}
        {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
        <img
          src={withBasePath(image.src)}
          width={image.width}
          height={image.height}
          alt=""
          decoding="async"
          style={image.focus ? { objectPosition: image.focus } : undefined}
          className="aspect-[3/1] w-full object-cover sm:aspect-[6/1]"
        />
        <div className="mx-auto max-w-3xl p-6 sm:p-10">
          <h1 className="text-[26px] leading-snug text-navy sm:text-[34px]">{title}</h1>
          <p className="mt-4 text-sm leading-relaxed sm:text-base">{lead}</p>
          {children}
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-[13px]">
            <Link href={localizedPath(locale, curatorPath)} className="text-navy underline">
              {t.backToProfile}
            </Link>
            <Link href={localizedPath(locale, "/")} className="text-navy underline">
              {dict.common.backToHome}
            </Link>
          </div>
        </div>
      </article>
    </Container>
  );
}

export function SectionHeading({ id, children }: { id?: string; children: React.ReactNode }) {
  // 日本語の見出しは「、」のあとでだけ折り返す（スマホで言葉の途中で切れたり、1字だけの行が残ったりしないように。iPhone の Safari は word-break: auto-phrase に未対応）
  const body = typeof children === "string" ? children.split(/(?<=、)/).map((part) => (
    <span key={part} className="inline-block">
      {part}
    </span>
  )) : children;
  return (
    <h2 id={id} data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy sm:text-xl">
      {body}
    </h2>
  );
}

/** 売り場ページ共通の条件バッジ（料金の数字は入れない。静的な条件だけを最初の画面で一望できるようにする） */
export function ConditionBadges({ items, className = "" }: { items: readonly string[]; className?: string }) {
  return (
    <span className={`flex flex-wrap gap-2 ${className}`}>
      {items.map((item) => (
        <span key={item} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-[12px] font-semibold leading-tight text-navy">
          <span aria-hidden="true" className="text-navy">✓</span>
          {item}
        </span>
      ))}
    </span>
  );
}

/** 事業の商品一覧（状態つき）。状態は文字で示す（色だけで伝えない） */
export function ProductList({ locale, unit, exclude = [] }: { locale: Locale; unit: BusinessUnit; exclude?: readonly ProductId[] }) {
  const t = businessCopy(locale);
  const products = businessProducts.filter((p) => p.unit === unit && !exclude.includes(p.id));
  if (products.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby={`products-${unit}`}>
      <SectionHeading id={`products-${unit}`}>{t.productsHeading}</SectionHeading>
      <ul className="mt-4 grid gap-4">
        {products.map((p) => {
          const demo = t.products[p.id].demo;
          return (
            <li key={p.id} className="rounded-card border border-line bg-paper p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-navy">{t.products[p.id].name}</h3>
                <span className="inline-flex items-center rounded-full border border-navy px-3 py-1 text-[12px] text-navy">
                  <span className="sr-only">{t.statusLabel}: </span>
                  {t.status[p.status]}
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed">{t.products[p.id].description}</p>
              {/* 体験版（2026-12-13 docs/decisions/0017）。試すためのリンクで、申し込み・購入の導線ではない */}
              {p.demoPath && demo && (
                <div className="mt-4">
                  <p className="text-[13px] leading-relaxed text-muted">{demo.note}</p>
                  <div className="mt-3">
                    <ButtonLink href={withBasePath(p.demoPath)} staticFile>
                      {demo.button}
                    </ButtonLink>
                  </div>
                </div>
              )}
              {!isPurchasable(p) && <p className="mt-3 text-[12px] text-muted">{t.notForSale}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 一般のご相談の案内（お問い合わせページへ。種類「Web 事業・業務DX 事業のご相談」を選んだ状態で開く）。申し込み・購入ではない */
export function ConsultSection({ locale }: { locale: Locale }) {
  const t = businessCopy(locale);
  return (
    <section className="mt-10" aria-labelledby="business-consult">
      <SectionHeading id="business-consult">{t.consult.heading}</SectionHeading>
      <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.consult.body}</p>
      <div className="mt-4">
        <ButtonLink href={`${localizedPath(locale, pagePaths.contact)}?topic=business`} variant="secondary">
          {t.consult.button}
        </ButtonLink>
      </div>
    </section>
  );
}
