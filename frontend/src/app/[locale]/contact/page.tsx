import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { pagePaths } from "@/data/site";
import PageHero from "@/components/layout/PageHero";
import { pageBanners } from "@/data/images";
import ContactForm from "@/components/forms/ContactForm";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).contactForm;
  // フォームのページは検索エンジンに載せない（申込・演奏依頼のページと同じ扱い）
  return pageMetadata({ locale, path: pagePaths.contact, title: t.pageTitle, description: t.pageLead, noindex: true });
}

// 一般のお問い合わせ（運営者の決定 2026-12-01）。受付は申込と同じ受付関数・管理画面の「案件」に入る。
// 申し込み・購入・決済はここで受けない。広告・アフィリエイトは置かない
export default async function ContactPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = getDictionary(locale).contactForm;

  return (
    // 2026-12-05: 写真のバナー付きの共通の枠（PageHero）にそろえる
    <PageHero image={pageBanners.contact} alt="" title={t.pageTitle} lead={t.pageLead}>
      <section aria-labelledby="contact-heading" className="mt-8">
        <h2 id="contact-heading" className="mb-4 text-xl font-bold">
          {t.formHeading}
        </h2>
        <ContactForm locale={locale} />
      </section>
    </PageHero>
  );
}
