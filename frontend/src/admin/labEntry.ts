import type { Locale } from "./types";

// 管理画面と試作品の入口（/admin/start/）の設定と文言。ログインのあとはホームへ直行し、試作品はホームの下からも開ける（2026-12-21）。
// 試作品は別の非公開リポジトリ（ruby-calendar-lab）にあり、Cloudflare Pages で配信する。
// 入口制限（Cloudflare Access）で運営者のメールアドレスだけが開ける。STRAURA には試作品のコードを入れず、リンクだけを置く。
export const startRoute = "/admin/start/";

export const labApps = [
  {
    id: "ruby-calendar",
    url: "https://ruby-calendar-lab.pages.dev/",
    name: { ja: "ルビーカレンダー", en: "Ruby Calendar" },
    note: {
      ja: "カレンダーアプリの試作品。データはそのブラウザの中だけに残ります",
      en: "Calendar app prototype. Data stays in that browser only",
    },
  },
] as const;

export const startCopy: Record<
  Locale,
  {
    title: string;
    lead: string;
    adminTitle: string;
    adminNote: string;
    adminButton: string;
    labTitle: string;
    labNote: string;
    newTab: string;
  }
> = {
  ja: {
    title: "どこへ行きますか",
    lead: "管理画面と試作品は別のサイトです。試作品を開くと、メールに届く確認番号を聞かれます（一度入れば、しばらくはそのまま使えます）。",
    adminTitle: "管理画面",
    adminNote: "問い合わせ・レッスン・講師・料金などを管理します",
    adminButton: "管理画面を開く",
    labTitle: "試作品",
    labNote: "開発中のアプリを試します。STRAURA のデータには触れません",
    newTab: "（新しいタブで開きます）",
  },
  en: {
    title: "Where to?",
    lead: "The admin and the prototypes are separate sites. Opening a prototype asks for a code sent to your email (once in, it stays open for a while).",
    adminTitle: "Admin",
    adminNote: "Manage inquiries, lessons, teachers and prices",
    adminButton: "Open admin",
    labTitle: "Prototypes",
    labNote: "Try apps in development. They do not touch STRAURA data",
    newTab: "(opens in a new tab)",
  },
};
