import { getDictionary } from "@/data/dictionaries";
import { composerOf, usesRemotePdf, workLocales, works } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import type { Work } from "@/data/scores/types";
import { localizedPath, locales, tr, type Locale } from "@/lib/i18n";
import type { ListIndex } from "@/lib/shareList";

export const dynamic = "force-static";
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// 楽譜リストの画面が、リンクの中の作品・版・ファイルの ID を名前と PDF の URL に直すための索引。
// カタログ全体を画面に読み込ませないよう、必要な項目だけを言語ごとの小さな JSON にして、リストを開いたときだけ読む
function partLabel(t: ReturnType<typeof getDictionary>["library"], locale: Locale, a: Work["editions"][number]["assets"][number]) {
  // 作品ページと同じ表記
  const base = a.part === "other" && a.label ? tr(a.label, locale) : t.parts[a.part];
  return a.part !== "other" && a.label ? `${base}（${tr(a.label, locale)}）` : base;
}

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (locales as readonly string[]).includes(raw) ? (raw as Locale) : "ja";
  const t = getDictionary(locale).library;
  const index: ListIndex = {};
  for (const w of works) {
    const c = composerOf(w);
    // 作品ページがその言語にないときは日本語のページへ
    const pageLocale = workLocales(w).includes(locale) ? locale : "ja";
    index[w.id] = {
      t: tr(w.title, locale),
      c: tr(c.short ?? c.name, locale),
      u: localizedPath(pageLocale, libraryPaths.work(w.id)),
      e: Object.fromEntries(
        w.editions.map((e) => [
          e.id,
          {
            l: tr(e.label, locale),
            a: Object.fromEntries(e.assets.map((a) => [a.id, [partLabel(t, locale, a), usesRemotePdf && a.remote ? a.remote : a.file, a.pages]])),
          },
        ]),
      ),
    };
  }
  return Response.json(index);
}
