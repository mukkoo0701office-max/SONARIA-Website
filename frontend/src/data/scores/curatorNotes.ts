// 作品ページの「監修メモ」（curatorNotes.json）。管理人の実体験にもとづく一次情報で、AI が作文しない。
// ありふれた解説ではなく、独自の視点・一次体験の内容を載せる（Google の生成 AI 検索ガイドの推奨。docs/seo/SEARCH_CONSOLE.md）
import type { Locale } from "@/lib/i18n";
import raw from "./curatorNotes.json";

export type CuratorNote = Partial<Record<Locale, string>> & { updatedAt: string };

const notes = (raw as { notes: Record<string, CuratorNote> }).notes;

/** その言語のメモがあるときだけ返す（ほかの言語の文章を勝手に出さない） */
export function curatorNoteFor(workId: string, locale: Locale): { text: string; updatedAt: string } | null {
  const n = notes[workId];
  const text = n?.[locale];
  return n && typeof text === "string" && text.trim() ? { text: text.trim(), updatedAt: n.updatedAt } : null;
}

export function curatorNoteWorkIds(): string[] {
  return Object.keys(notes);
}
