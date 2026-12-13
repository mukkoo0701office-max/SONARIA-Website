// 作品の調（例 "B-flat major"）を各言語の書き方にする。
// 楽譜のデータ（catalog.json の key）は日本語と英語だけを持つので、ドイツ語・フランス語・スペイン語・イタリア語は英語の形から作る
// （2026-12-13 作業台8 の指摘：仏語などで調が英語のまま出ていた）。読めない形のときは今までどおり tr() の結果（英語）を出す。
import { tr } from "@/lib/i18n";
import type { SupportedLocale } from "@/lib/i18n";

type Key = { ja: string; en: string } & Partial<Record<string, string>>;

const KEY_RE = /^([A-G])(?:[-\s]?(flat|sharp|♭|♯))?\s+(major|minor)$/i;

// ドイツ語の音名（B は H、B-flat は B、E-flat は Es、A-flat は As）
function deNote(letter: string, acc: "" | "flat" | "sharp"): string {
  if (acc === "sharp") return `${letter === "B" ? "H" : letter}is`;
  if (acc === "flat") {
    if (letter === "B") return "B";
    if (letter === "E") return "Es";
    if (letter === "A") return "As";
    return `${letter}es`;
  }
  return letter === "B" ? "H" : letter;
}

const SOLFEGE: Record<string, Record<string, string>> = {
  fr: { C: "do", D: "ré", E: "mi", F: "fa", G: "sol", A: "la", B: "si" },
  es: { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" },
  it: { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" },
};
const ACC: Record<string, { flat: string; sharp: string }> = {
  fr: { flat: "bémol", sharp: "dièse" },
  es: { flat: "bemol", sharp: "sostenido" },
  it: { flat: "bemolle", sharp: "diesis" },
};
const MODE: Record<string, { major: string; minor: string }> = {
  fr: { major: "majeur", minor: "mineur" },
  es: { major: "mayor", minor: "menor" },
  it: { major: "maggiore", minor: "minore" },
};

/** 英語の調名を、指定の言語の書き方にする。読めなければ null */
export function translateKey(en: string, locale: string): string | null {
  const m = KEY_RE.exec(en.trim());
  if (!m) return null;
  const letter = m[1].toUpperCase();
  const accRaw = (m[2] ?? "").toLowerCase();
  const acc: "" | "flat" | "sharp" = accRaw === "flat" || accRaw === "♭" ? "flat" : accRaw === "sharp" || accRaw === "♯" ? "sharp" : "";
  const mode = m[3].toLowerCase() as "major" | "minor";
  if (locale === "de") {
    const note = deNote(letter, acc);
    return mode === "major" ? `${note}-Dur` : `${note.toLowerCase()}-Moll`;
  }
  const sol = SOLFEGE[locale];
  if (!sol) return null;
  const parts = [sol[letter]];
  if (acc) parts.push(ACC[locale][acc]);
  parts.push(MODE[locale][mode]);
  return parts.join(" ");
}

/** 表示用の調。その言語の訳がデータにあればそれ、無ければ英語の形から作る、それも無理なら tr() の結果 */
export function keyLabel(key: Key | null | undefined, locale: SupportedLocale): string {
  if (!key) return "";
  const own = key[locale];
  if (typeof own === "string" && own.trim()) return own;
  if (locale !== "ja" && locale !== "en" && key.en) {
    const t = translateKey(key.en, locale);
    if (t) return t;
  }
  return tr(key, locale);
}
