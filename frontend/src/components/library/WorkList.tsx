import Link from "next/link";
import { getDictionary } from "@/data/dictionaries";
import { workScorings } from "@/data/scores/arrangements";
import { catalogSuffix, composerOf, partOrder, workLocales } from "@/data/scores/catalog";
import type { Work } from "@/data/scores/types";
import { tr, localizedPath, type Locale } from "@/lib/i18n";

/** 作品ページの URL。英語ページが無い作品は日本語ページへ（存在しない URL を作らない） */
export function workHref(w: Work, locale: Locale): string {
  return localizedPath(workLocales(w).includes(locale) ? locale : "ja", `/scores/${w.id}/`);
}

// 作品の一覧（作曲家・カテゴリ・関連楽譜・新着で共通）。リンク先は実在する作品ページだけ。
// showParts: どのパートの PDF があるかを名前で出す（カテゴリページ。作品ページを開く前に、伴奏譜や必要なパートがあるか分かるように）
export default function WorkList({ works, locale, showComposer = true, showParts = false }: { works: Work[]; locale: Locale; showComposer?: boolean; showParts?: boolean }) {
  const t = getDictionary(locale).library;
  return (
    <ul className="grid gap-2.5">
      {works.map((w) => {
        const c = composerOf(w);
        const files = w.editions.reduce((n, e) => n + e.assets.length, 0);
        const parts = showParts ? [...new Set(w.editions.flatMap((e) => e.assets.map((a) => a.part)))].sort((a, b) => partOrder.indexOf(a) - partOrder.indexOf(b)).filter((p) => p !== "other") : [];
        const jaOnly = locale !== "ja" && !workLocales(w).includes(locale);
        return (
          <li key={w.id}>
            <Link href={workHref(w, locale)} className="block rounded-card border border-line bg-card p-[13px] hover:border-navy">
              <span className="block text-[15px] font-bold leading-snug">{tr(w.title, locale)}</span>
              <span className="mt-1 block text-xs text-muted">
                {showComposer && <>{tr(c.short ?? c.name, locale)} ・ </>}
                {workScorings(w).map((s) => t.scoring[s]).join(locale === "ja" ? "・" : " / ")}
                {catalogSuffix(w, tr(w.title, locale)) && <> ・ {catalogSuffix(w, tr(w.title, locale))}</>} ・ PDF {files}
                {parts.length > 0 && <>{locale === "ja" ? `（${parts.map((p) => t.parts[p]).join("・")}）` : ` (${parts.map((p) => t.parts[p]).join(", ")})`}</>}
                {jaOnly && <> ・ {t.onlyJapanese}</>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
