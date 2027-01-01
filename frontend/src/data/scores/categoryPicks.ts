import type { Localized } from "./types";

// カテゴリページの上に出す「選び方の入口」（2027-01-01。docs/decisions/0047）。
// 一覧が長いカテゴリで、目的から曲を選べるようにする。作品は catalog.json の ID で指定し、収録していない ID はビルド前のテストで止める
// （tests/categoryPages.test.mjs）。
// - 見出しは、だれが見ても同じ答えになる事実（題名の愛称・バロック）か、広く知られた使われ方（レッスン・発表会）だけにする
// - 難易度・評価・順位は書かない（根拠のある難易度だけを作品ページに出す決まりのため）

export type CategoryPick = { id: string; heading: Localized; works: string[] };

export const categoryPicks: Record<string, CategoryPick[]> = {
  "violin-concerto": [
    {
      id: "lesson",
      heading: { ja: "レッスンでよく使われる協奏曲", en: "Concertos often used in lessons", de: "Häufig im Unterricht gespielte Konzerte", fr: "Concertos souvent travaillés en cours", es: "Conciertos habituales en clase", it: "Concerti spesso usati a lezione" },
      works: ["rieding-violin-concerto-op35", "seitz-student-concerto-2", "seitz-student-concerto-5", "vivaldi-violin-concerto-rv356", "accolay-violin-concerto-1"],
    },
    {
      id: "concert",
      heading: { ja: "演奏会で親しまれている協奏曲", en: "Concert-hall favourites", de: "Beliebte Konzerte im Konzertsaal", fr: "Grands classiques du concert", es: "Clásicos de la sala de conciertos", it: "Classici delle sale da concerto" },
      works: ["mendelssohn-violin-concerto", "tchaikovsky-violin-concerto", "brahms-violin-concerto", "bruch-violin-concerto-1", "sibelius-violin-concerto", "mozart-violin-concertos-3-5"],
    },
  ],
  "violin-pieces": [
    {
      id: "recital",
      heading: { ja: "発表会やアンコールで親しまれている曲", en: "Recital and encore favourites", de: "Beliebte Vortrags- und Zugabestücke", fr: "Favoris des auditions et des bis", es: "Favoritas de audiciones y bises", it: "Brani amati nei saggi e come bis" },
      works: ["elgar-salut-damour", "kreisler-liebesleid", "kreisler-liebesfreud", "kreisler-schon-rosmarin", "massenet-meditation-thais", "monti-csardas"],
    },
    {
      id: "virtuoso",
      heading: { ja: "技巧を聴かせる曲", en: "Virtuoso showpieces", de: "Virtuose Werke", fr: "Pages de virtuosité", es: "Obras virtuosísticas", it: "Pagine virtuosistiche" },
      works: ["sarasate-zigeunerweisen", "sarasate-carmen-fantasy", "saint-saens-introduction-and-rondo-capriccioso", "paganini-kreisler-la-campanella", "wieniawski-polonaise-1", "kreisler-praeludium-and-allegro"],
    },
  ],
  "string-orchestra": [
    {
      id: "serenades",
      heading: { ja: "弦楽合奏で親しまれているセレナーデと組曲", en: "Well-loved serenades and suites", de: "Beliebte Serenaden und Suiten", fr: "Sérénades et suites très appréciées", es: "Serenatas y suites muy queridas", it: "Serenate e suite molto amate" },
      works: ["tchaikovsky-serenade-for-strings", "dvorak-serenade-for-strings", "elgar-serenade-for-strings", "grieg-holberg-suite", "holst-st-pauls-suite", "respighi-ancient-airs-and-dances"],
    },
    {
      id: "baroque",
      heading: { ja: "バロックの合奏曲", en: "Baroque works", de: "Barockwerke", fr: "Œuvres baroques", es: "Obras barrocas", it: "Opere barocche" },
      works: ["corelli-christmas-concerto", "bach-brandenburg-concerto-3", "handel-concerti-grossi-op6"],
    },
  ],
  "string-quartet": [
    {
      id: "nicknames",
      heading: { ja: "愛称で知られる弦楽四重奏曲", en: "Quartets known by a nickname", de: "Quartette mit Beinamen", fr: "Quatuors connus sous un surnom", es: "Cuartetos con sobrenombre", it: "Quartetti noti con un soprannome" },
      works: ["haydn-string-quartet-emperor", "haydn-string-quartet-lark", "haydn-string-quartet-op33-2", "haydn-string-quartet-op33-3", "haydn-string-quartet-op74-3", "haydn-string-quartet-op76-2", "haydn-string-quartet-op76-4", "mozart-string-quartet-no17-k458", "mozart-string-quartet-dissonance", "beethoven-string-quartet-10", "beethoven-string-quartet-11", "schubert-string-quartet-14", "dvorak-string-quartet-12"],
    },
  ],
  cello: [
    {
      id: "core",
      heading: { ja: "演奏会で親しまれているチェロの曲", en: "Cello concert favourites", de: "Beliebte Konzertwerke für Violoncello", fr: "Grands classiques du violoncelle", es: "Clásicos del violonchelo", it: "Classici del violoncello" },
      works: ["bach-cello-suites", "dvorak-cello-concerto", "elgar-cello-concerto", "beethoven-cello-sonata-3", "brahms-cello-sonata-1", "faure-elegie"],
    },
  ],
  piano: [
    {
      id: "lesson",
      heading: { ja: "レッスンや発表会でよく使われる曲", en: "Often used in lessons and recitals", de: "Häufig in Unterricht und Vorspiel", fr: "Souvent joués en cours et en audition", es: "Habituales en clases y audiciones", it: "Spesso usati a lezione e nei saggi" },
      works: ["beethoven-fur-elise-woo59", "kuhlau-sonatina-op20-1", "kuhlau-sonatina-op55-1", "mozart-piano-sonata-k545", "bach-inventions-sinfonias-bwv772-801", "debussy-deux-arabesques"],
    },
    {
      id: "concert",
      heading: { ja: "演奏会で親しまれているピアノ曲", en: "Piano concert favourites", de: "Beliebte Konzertwerke für Klavier", fr: "Grands classiques du piano", es: "Clásicos del piano", it: "Classici del pianoforte" },
      works: ["beethoven-piano-sonata-14", "beethoven-piano-sonata-8", "chopin-fantaisie-impromptu-op66", "chopin-nocturnes-op9", "chopin-ballade-1", "schumann-kinderszenen-op15"],
    },
  ],
};
