import type { Locale } from "@/lib/i18n";
import ledger from "./achievements.json";

// 管理人（向山有輝）の実績の台帳。正本は achievements.json（2026-12-13 運営者の YES で導入）。
// 決まりは JSON の rules に書いてある。要点：
// - show が true の行だけをサイトに出す。featured が true の行だけをプロフィールに出す
// - 経歴・所属は台帳の順のまま出す。参加作品は新しい順
// - 画面の言語の文が無いときは en、それも無いときは ja を出す
// 新しい実績は JSON に1行足すだけでプロフィールに出る（足す手順は claude-hub の deliverables/2026-12-13 の資料）

type Localized = Partial<Record<Locale, string>> & { ja: string };

export type Achievement = {
  id: string;
  date: string | null;
  category: "career" | "education" | "membership" | "performance" | "creator" | "work" | "engineering";
  title: Localized;
  display?: Localized;
  artist: string | null;
  source: string | null;
  verified: boolean;
  show: boolean;
  featured: boolean;
};

export type LedgerSection = "history" | "affiliations" | "works";

const items = (ledger as unknown as { items: Achievement[] }).items;

function pick(text: Localized, locale: Locale): string {
  return text[locale] ?? text.en ?? text.ja;
}

const historyCategories: readonly Achievement["category"][] = ["career", "education", "performance", "creator", "engineering"];

/** プロフィールの見出しごとの行（表示する文の配列） */
export function profileLedgerItems(section: LedgerSection, locale: Locale): string[] {
  const visible = items.filter((i) => i.show && i.featured && i.verified);
  if (section === "history") return visible.filter((i) => historyCategories.includes(i.category)).map((i) => pick(i.title, locale));
  if (section === "affiliations") return visible.filter((i) => i.category === "membership").map((i) => pick(i.title, locale));
  return visible
    .filter((i) => i.category === "work")
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .map((i) => pick(i.display ?? i.title, locale));
}

/** 台帳に入っている参加作品の数（出どころの作品一覧の件数） */
export const workCount = items.filter((i) => i.category === "work").length;
