// 作曲家の一覧（/composers/）の検索結果用の title と description（2026-12-14 claude-hub #101 の3「STRAURA の SEO」）
// SEO 監査（seo-audit-results 2026-12-11）で description が「STRAURA に楽譜を収録している作曲家の一覧です。」（日本語27字）
// しかなく、検索結果で中身が伝わらなかった。画面の見出し・説明（辞書の library.composer.indexTitle・indexLead）は変えない。
// 作曲家の数と、収録作品の多い作曲家の名前（上位3人）はカタログから入れる（増えても文を直さなくてよい）
import type { Locale } from "@/lib/i18n";

// 名前は各言語の並べ方でつなぐ（en "A, B and C"・ja「A、B、C」）
const list = (locale: Locale, names: string[]) => new Intl.ListFormat(locale, { type: "conjunction" }).format(names);

export type ComposersMeta = { title: string; description: (count: number, top: string[]) => string };

export const composersMeta: Record<Locale, ComposersMeta> = {
  ja: {
    title: "作曲家から探す　無料のクラシック楽譜（PDF）",
    description: (n, top) => `${list("ja", top)}など ${n} 人の作曲家の一覧。作曲家ごとに、無料でダウンロードできるクラシックの楽譜（PDF）をまとめて探せます。`,
  },
  en: {
    title: "Browse free classical sheet music by composer",
    description: (n, top) => `${n} composers, including ${list("en", top)}. Find each composer’s free classical sheet music (PDF) in one place.`,
  },
  de: {
    title: "Kostenlose klassische Noten nach Komponist",
    description: (n, top) => `${n} Komponisten, darunter ${list("de", top)}. Kostenlose klassische Noten (PDF) jedes Komponisten auf einen Blick.`,
  },
  fr: {
    title: "Partitions classiques gratuites par compositeur",
    description: (n, top) => `${n} compositeurs, dont ${list("fr", top)}. Retrouvez les partitions classiques gratuites (PDF) de chaque compositeur au même endroit.`,
  },
  es: {
    title: "Partituras clásicas gratis por compositor",
    description: (n, top) => `${n} compositores, entre ellos ${list("es", top)}. Encuentra las partituras clásicas gratis (PDF) de cada compositor en un solo lugar.`,
  },
  it: {
    title: "Spartiti classici gratuiti per compositore",
    description: (n, top) => `${n} compositori, tra cui ${list("it", top)}. Trova in un unico posto gli spartiti classici gratuiti (PDF) di ogni compositore.`,
  },
};
