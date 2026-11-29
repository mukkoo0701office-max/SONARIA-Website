// ブランドのアイコン（運営者が承認した原本 assets/brand/*-original.png から assets/brand/build_icons.py で作る）
// - ファビコン: 公開サイト・管理画面の共通（「S」のマーク）
// - アプリのアイコン（ホーム画面に追加したとき）: 公開サイトはロゴ、管理画面は歯車つきの紺のロゴ
import type { Metadata } from "next";
import { withBasePath } from "@/lib/paths";

const favicons = [
  { url: withBasePath("/favicon.ico"), sizes: "48x48" },
  { url: withBasePath("/icons/favicon-32.png"), sizes: "32x32", type: "image/png" },
  { url: withBasePath("/icons/favicon-96.png"), sizes: "96x96", type: "image/png" },
];

export const siteIcons: Pick<Metadata, "icons" | "manifest"> = {
  icons: { icon: favicons, apple: [{ url: withBasePath("/icons/apple-touch-icon.png"), sizes: "180x180" }] },
  manifest: withBasePath("/manifest.webmanifest"),
};

export const adminIcons: Pick<Metadata, "icons" | "manifest"> = {
  icons: { icon: favicons, apple: [{ url: withBasePath("/icons/admin-apple-touch-icon.png"), sizes: "180x180" }] },
  manifest: withBasePath("/admin.webmanifest"),
};
