import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import ContactForm from "@/components/forms/ContactForm";
import { getDictionary } from "@/data/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).contactForm;
  // フォームのページは検索エンジンに載せない（申込・演奏依頼のページと同じ扱い）
  return { title: t.pageTitle, description: t.pageLead, robots: { index: false, follow: true } };
}

// 一般のお問い合わせ（運営者の決定 2026-12-01）。受付は申込と同じ受付関数・管理画面の「案件」に入る。
// 申し込み・購入・決済はここで受けない。広告・アフィリエイトは置かない
export default async function ContactPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = getDictionary(locale).contactForm;

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <div className="rounded-card border border-line bg-card p-6 sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.pageTitle}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed sm:text-base">{t.pageLead}</p>
      </div>
      <section aria-labelledby="contact-heading" className="mt-6">
        <h2 id="contact-heading" className="mb-4 text-xl font-bold">
          {t.formHeading}
        </h2>
        <ContactForm locale={locale} />
      </section>
    </Container>
  );
}
