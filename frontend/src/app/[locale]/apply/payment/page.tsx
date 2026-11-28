import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PaymentResult from "@/components/orders/PaymentResult";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).paymentResult;
  return { title: t.pageTitle, robots: { index: false, follow: false } };
}

// カード決済（Stripe Checkout）のあとの戻り先。表示だけで、入金の判定はしない（入金は Webhook で記録する）
export default async function PaymentResultPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = getDictionary(locale).paymentResult;
  return (
    <Container width="narrow" className="py-10 lg:py-14">
      <PaymentResult t={t} homeHref={localizedPath(locale, pagePaths.home)} />
    </Container>
  );
}
