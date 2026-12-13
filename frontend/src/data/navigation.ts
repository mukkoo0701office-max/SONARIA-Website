import { businessLocale, businessPaths } from "@/data/business";
import { libraryPaths } from "@/data/scores/paths";
import { pagePaths } from "@/data/site";
import { toolPaths } from "@/data/tools";
import { localizedPath, type Locale } from "@/lib/i18n";

// ヘッダーのメニュー（2026-12-07 運営者の指示: スマホでも上部にアイコン付きのメニューを並べ、3 つのまとまりに分ける）
// - STRAURA Open: 誰でも無料で使える楽譜ライブラリ・講師検索・チューナー／メトロノーム
// - 音楽サービス: 管理人が提供する有料サービス（レッスン・運指／ボウイング・録音・演奏）
// - Web・AI: ホームページ制作・業務のデジタル化（日本語・英語のページだけ。ほかの言語では英語のページへ）
// 「STRAURAについて」「お問い合わせ」はまとまりにせず、直接のリンク
// 文言は dictionaries の header.groups・header.items
export type NavGroupKey = "open" | "music" | "web";
export type NavItemKey = "scores" | "teachers" | "composers" | "list" | "tuner" | "lessons" | "bowing" | "recording" | "performance" | "webIndex" | "personal" | "company" | "dx";

export const navGroups: readonly { key: NavGroupKey; items: readonly NavItemKey[] }[] = [
  // 2026-12-07 運営者の指示: 「作曲家から探す」はメニューに出さない（楽譜検索・作品ページから辿れる）
  { key: "open", items: ["scores", "teachers", "list", "tuner"] },
  // 管理人のレッスンは最優先（2026-12-03 運営者の決定）
  { key: "music", items: ["lessons", "bowing", "recording", "performance"] },
  // 2026-12-10 の整理: ホームページ制作は「個人向け」「企業・事業者向け」の 2 つに分けた（旧: テンプレート・制作の相談）
  { key: "web", items: ["webIndex", "personal", "company", "dx"] },
];

// 2026-12-13 向山さんの YES（claude-hub #261）: 見出しを押したら、そのまとまりのページへ移る。▼ は別のボタンで下のメニューを開閉する
// - STRAURA Open → ホーム（無料の楽譜・講師検索の入口を兼ねる）
// - 音楽サービス → まとめのページ（/services/music/。6 言語）
// - Web・AI → ホームページ制作の入口（/business/web/。作る・作ったあとの 4 つの商品の説明がある。日本語・英語だけ）
export const musicServicesPath = "/services/music/";

export function groupHref(key: NavGroupKey, locale: Locale): string {
  switch (key) {
    case "open":
      return localizedPath(locale, pagePaths.home);
    case "music":
      return localizedPath(locale, musicServicesPath);
    case "web":
      return localizedPath(businessLocale(locale), businessPaths.web);
  }
}

export function navItemHref(key: NavItemKey, locale: Locale): string {
  const b = businessLocale(locale);
  switch (key) {
    case "scores":
      return localizedPath(locale, pagePaths.scores);
    case "teachers":
      return localizedPath(locale, pagePaths.teachers);
    case "composers":
      return localizedPath(locale, libraryPaths.composers);
    case "tuner":
      return localizedPath(locale, toolPaths.tuner);
    case "list":
      return localizedPath(locale, toolPaths.list);
    case "lessons":
      return localizedPath(locale, pagePaths.lessons);
    case "bowing":
      return localizedPath(locale, pagePaths.bowing);
    case "recording":
      return localizedPath(locale, pagePaths.recording);
    case "performance":
      return localizedPath(locale, pagePaths.performance);
    case "webIndex":
      return localizedPath(b, businessPaths.index);
    case "personal":
      return localizedPath(b, businessPaths.personal);
    case "company":
      return localizedPath(b, businessPaths.company);
    case "dx":
      return localizedPath(b, businessPaths.dx);
  }
}

/** いま開いているページ（言語を除いたパス）がどのまとまりに属するか（ヘッダーのタブに印を付ける） */
export function currentGroup(path: string): NavGroupKey | null {
  if (path === "/") return "open";
  if (path.startsWith(musicServicesPath)) return "music";
  if (path.startsWith("/scores/") || path.startsWith("/composers/") || path.startsWith("/teachers/") || path.startsWith("/tools/") || path.startsWith("/list/")) return "open";
  if (["/lessons/", "/bowing/", "/recording/", "/performance/", "/apply/"].some((p) => path.startsWith(p))) return "music";
  if (path.startsWith("/business/")) return "web";
  return null;
}
