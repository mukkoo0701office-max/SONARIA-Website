// 作品の調（catalog.json の key は日本語と英語だけ）を、独・仏・西・伊でも各言語の書き方で出す（2026-12-14 claude-hub #8）
// 英語の「E-flat major」「C-sharp minor」の形を読み、言語ごとの決まりで組み立てる。読めない形は英語のまま返す
// - 独: 長調は大文字（Es-Dur）、短調は小文字（es-Moll）。B♭ は B、B は H、♭ は -es（E・A は -s）、♯ は -is
// - 仏・西・伊: 固定ド（do re mi fa sol la si）＋ 変化記号 ＋ 長短
import type { SupportedLocale } from "@/lib/i18n";

type Key = { ja: string; en: string };

const SOLFEGE: Record<string, { fr: string; es: string; it: string }> = {
  C: { fr: "do", es: "do", it: "do" },
  D: { fr: "ré", es: "re", it: "re" },
  E: { fr: "mi", es: "mi", it: "mi" },
  F: { fr: "fa", es: "fa", it: "fa" },
  G: { fr: "sol", es: "sol", it: "sol" },
  A: { fr: "la", es: "la", it: "la" },
  B: { fr: "si", es: "si", it: "si" },
};

const ACC = {
  fr: { flat: " bémol", sharp: " dièse", major: "majeur", minor: "mineur" },
  es: { flat: " bemol", sharp: " sostenido", major: "mayor", minor: "menor" },
  it: { flat: " bemolle", sharp: " diesis", major: "maggiore", minor: "minore" },
} as const;

function germanNote(letter: string, acc: "" | "flat" | "sharp"): string {
  if (letter === "B") return acc === "flat" ? "B" : acc === "sharp" ? "His" : "H";
  if (acc === "sharp") return `${letter}is`;
  if (acc === "flat") return letter === "E" || letter === "A" ? `${letter}s` : `${letter}es`;
  return letter;
}

/** 英語の調名を、その言語の書き方にする。日本語・英語はデータのまま */
export function musicalKeyName(key: Key, locale: SupportedLocale): string {
  if (locale === "ja") return key.ja;
  if (locale === "en") return key.en;
  const m = /^([A-G])(?:-(flat|sharp))? (major|minor)$/.exec(key.en.trim());
  if (!m) return key.en;
  const [, letter, accRaw, mode] = m;
  const acc = (accRaw ?? "") as "" | "flat" | "sharp";
  if (locale === "de") {
    const note = germanNote(letter, acc);
    return mode === "major" ? `${note}-Dur` : `${note.toLowerCase()}-Moll`;
  }
  const a = ACC[locale as "fr" | "es" | "it"];
  if (!a) return key.en;
  return `${SOLFEGE[letter][locale as "fr" | "es" | "it"]}${acc ? a[acc] : ""} ${a[mode as "major" | "minor"]}`;
}
