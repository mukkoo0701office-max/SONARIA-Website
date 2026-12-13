// 楽譜を探すページ（/scores/）の検索結果用の title と description（2026-12-14 claude-hub #101 の3「STRAURA の SEO」）
// SEO 監査（seo-audit-results 2026-12-11）で、このページの description が「作品名・作曲家・編成から探す」の 14 文字しかなく、
// title も「楽譜を探す」だけで「無料」「クラシック」「PDF」が入っていなかった。サイトの入口の一つなので、
// 検索結果で中身が伝わる文にする。画面の見出し・説明（辞書の scores.pageTitle・subtitle）は変えない。
// 作品数・作曲家数はカタログから数えて入れる（増えても文を直さなくてよい）
import type { Locale } from "@/lib/i18n";

export type ScoresMeta = { title: string; description: (works: number, composers: number) => string };

export const scoresMeta: Record<Locale, ScoresMeta> = {
  ja: {
    title: "無料のクラシック楽譜（PDF）を探す",
    description: (w, c) => `ヴァイオリン・チェロ・ピアノ・室内楽・弦楽合奏のクラシックの楽譜を、PDF で無料ダウンロード。${w} 作品・${c} 人の作曲家から、作品名・作曲家・編成で探せます。`,
  },
  en: {
    title: "Free classical sheet music (PDF)",
    description: (w, c) => `Download classical sheet music for violin, cello, piano, chamber music and string orchestra as free PDFs. Search ${w} works by ${c} composers by title, composer or instrumentation.`,
  },
  de: {
    title: "Kostenlose klassische Noten (PDF)",
    description: (w, c) => `Klassische Noten für Violine, Violoncello, Klavier, Kammermusik und Streichorchester als kostenlose PDFs. ${w} Werke von ${c} Komponisten, nach Titel, Komponist oder Besetzung durchsuchbar.`,
  },
  fr: {
    title: "Partitions classiques gratuites (PDF)",
    description: (w, c) => `Partitions classiques pour violon, violoncelle, piano, musique de chambre et orchestre à cordes en PDF gratuit. ${w} œuvres de ${c} compositeurs, à chercher par titre, compositeur ou effectif.`,
  },
  es: {
    title: "Partituras clásicas gratis (PDF)",
    description: (w, c) => `Partituras clásicas para violín, violonchelo, piano, música de cámara y orquesta de cuerda en PDF gratis. ${w} obras de ${c} compositores, para buscar por título, compositor o plantilla.`,
  },
  it: {
    title: "Spartiti classici gratuiti (PDF)",
    description: (w, c) => `Spartiti classici per violino, violoncello, pianoforte, musica da camera e orchestra d’archi in PDF gratuito. ${w} opere di ${c} compositori, da cercare per titolo, compositore o organico.`,
  },
};
