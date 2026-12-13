import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import AdPaymentReturn from "@/components/orders/AdPaymentReturn";
import { advisoryAdReturnCopy } from "@/data/advisory";

// 広告枠のお支払いのあとの戻り先（日本語だけ）。表示だけで、支払いの判定はしない（判定は Webhook）
// 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: advisoryAdReturnCopy.meta.title, robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Container width="narrow" className="py-10 lg:py-14">
      <h1 className="text-[24px] font-bold text-navy">{advisoryAdReturnCopy.title}</h1>
      <div className="mt-6">
        <AdPaymentReturn />
      </div>
    </Container>
  );
}
