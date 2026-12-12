// 作品番号（Op.・K.・BWV など）の表示。
// 注: node のテスト（tests/*.test.mjs）から直接読み込むため、別名（@/）の import を書かない

export type CatalogEntry = { type: string; value: string };

const prefix: Record<string, string> = { op: "Op.", bwv: "BWV ", k: "K.", rv: "RV ", hob: "Hob.", d: "D.", woo: "WoO ", other: "" };

/** 作品番号を「Op.18-5, Hob.III:42」の形に並べる（全部） */
export function catalogLabelOf(catalog: readonly CatalogEntry[] | undefined): string {
  return (catalog ?? []).map((c) => `${prefix[c.type] ?? ""}${c.value}`).join(", ");
}

/**
 * 題名のうしろに添える作品番号。題名にすでに入っている番号は除く（2026-12-13）。
 * 日本語の題名の多く（例「スラヴ舞曲 ホ短調 Op.46-2」）は番号を含むので、そのまま足すと
 * title・見出しが「Op.46-2 Op.46-2」と二重になる。比べるときは「BWV 1001」と「BWV1001」を同じに扱い、
 * 「Op.1」が「Op.12」「Op.1-2」に誤って一致しないよう、番号の前後が英数字・「.」「-」でないことを確かめる（countCatalog）。
 */
export function catalogSuffixOf(catalog: readonly CatalogEntry[] | undefined, title: string): string {
  return (catalog ?? [])
    .map((c) => `${prefix[c.type] ?? ""}${c.value}`)
    .filter((label) => label.trim() !== "" && countCatalog(title, label) === 0)
    .join(", ");
}

/** 題名の中に作品番号が何回出るか（空白の有無は問わない。前後が英数字・「.」「-」のものは別の番号として数えない） */
export function countCatalog(text: string, label: string): number {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = label
    .trim()
    .split(/\s+/)
    .map(escape)
    .join("\\s*");
  return (text.match(new RegExp(`(?<![A-Za-z0-9.\\-])${body}(?![A-Za-z0-9.\\-])`, "g")) ?? []).length;
}
