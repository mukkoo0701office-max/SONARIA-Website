// ブランドのアイコン（運営者が承認した原本 assets/brand/*-original.png から assets/brand/build_icons.py で作る）
// 2026-12-09 運営者の指示で STRAURA のアイコンに差し替え（白地＝公開サイトとファビコン、紺地＝管理画面）
// - ファビコン: 公開サイト・管理画面の共通（白地の STRAURA。小さいサイズでは文字は読めず、白地に金の枠の形で見分ける）
// - アプリのアイコン（ホーム画面に追加したとき）: 公開サイトは白地、管理画面は紺地
// - ホーム画面から開いたとき: 公開サイトは Safari などのブラウザ（manifest.webmanifest の display: browser。2026-12-09 運営者の指示）、
//   管理画面はアプリのような専用画面（admin.webmanifest の display: standalone）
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

// レッスン予約（/lessons/book/）のページだけ、ホーム画面のアイコンを「Lesson Scheduler」にする（2026-12-10 運営者の指示。
// 原本 assets/brand/lesson-icon-original.png）。ホーム画面から開くと公開サイトと同じくブラウザで開く（lesson.webmanifest）
export const lessonIcons: Pick<Metadata, "icons" | "manifest"> = {
  icons: { icon: favicons, apple: [{ url: withBasePath("/icons/lesson-apple-touch-icon.png"), sizes: "180x180" }] },
  manifest: withBasePath("/lesson.webmanifest"),
};
