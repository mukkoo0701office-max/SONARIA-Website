import type { Metadata } from "next";
import "../globals.css";
import { siteIcons } from "@/data/brandIcons";
import { siteVerification } from "@/lib/seo";
import { brand } from "@/data/brand";

// トップページ（/）専用のルートレイアウト。
// 言語別ページは src/app/[locale]/layout.tsx が別のルートレイアウトになる（Next.js の複数ルートレイアウト）。
export const metadata: Metadata = {
  title: brand.name,
  ...siteIcons,
  robots: { index: false },
  // 所有確認はトップ（/）で行われることが多いので、ここにも出す（環境変数があるときだけ）
  ...(siteVerification() ? { verification: siteVerification() } : {}),
};

export default function RootRedirectLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
