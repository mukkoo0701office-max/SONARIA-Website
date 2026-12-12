import type { Metadata, Viewport } from "next";
import { AdminProvider } from "@/admin/AdminContext";
import NoZoom from "@/admin/NoZoom";
import { adminIcons } from "@/data/brandIcons";
import "../../globals.css";
import { brand } from "@/data/brand";

// 管理画面のルートレイアウト（公開サイトのヘッダー・フッターを出さない）。
// 【重要】このディレクトリのファイルは拡張子が .admin.tsx で、SONARIA_ADMIN_PREVIEW=1 のビルドでだけページになる
// （next.config.ts の pageExtensions）。本番・Pages のビルドには管理画面もデモデータも含まれない（CI で検査）。
// 本番で使えるようにするのは、サーバー側の認証（docs/admin/ADMIN_SYSTEM_DESIGN.md）を実装し、運営者が承認してから
export const metadata: Metadata = {
  title: brand.adminTitle,
  ...adminIcons,
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

// 画面の幅は端末の幅に合わせ、入力欄に触れたときの自動拡大を止める（2026-12-12 運営者の指示「デバイスのサイズに対してピタッと」）。
// iOS の Safari はピンチの禁止を無視するので、ピンチとダブルタップは NoZoom（JS）と globals.css の touch-action で止める。
// 管理画面は運営者だけが使う画面なので、公開サイトとは分けてこの設定にする（公開サイトは拡大できるまま）
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className="admin-root">
      <body className="min-h-dvh bg-paper text-ink">
        <NoZoom />
        <AdminProvider>{children}</AdminProvider>
      </body>
    </html>
  );
}
