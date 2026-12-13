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
 * 題名の多く（例「スラヴ舞曲 ホ短調 Op.46-2」「Slavonic Dance in E minor, Op. 46 No. 2」）は番号を含むので、
 * そのまま足すと title・見出しが「Op.46-2 Op.46-2」と二重になる。
 * 題名の書き方の違いは同じ番号として扱う（hasCatalog）:
 *   「Op. 42」と「Op.42」（記号の「.」のあとの空白）、「BWV 1001」と「BWV1001」、「Op.33 No.5」と「Op.33-5」。
 * 値がまとめて書かれた番号（「1, 2, 3」）は、番号ごとに題名にあるかを見て、全部あれば添えない。
 */
export function catalogSuffixOf(catalog: readonly CatalogEntry[] | undefined, title: string): string {
  return (catalog ?? [])
    .filter((c) => {
      const p = prefix[c.type] ?? "";
      if (!`${p}${c.value}`.trim()) return false;
      const values = c.value.split(/\s*,\s*/).filter(Boolean);
      return !values.every((v) => hasCatalog(title, `${p}${v}`));
    })
    .map((c) => `${prefix[c.type] ?? ""}${c.value}`)
    .join(", ");
}

/**
 * 題名を比べやすい形にする。「Op. 42」→「Op.42」、「Op.33 No.5」→「Op.33-5」。
 * 独・仏・西・伊の訳題は作品番号を小文字で「op. 46 Nr. 2」「op. 46 n° 2」「op. 46 n.º 2」「op. 46 n. 2」と書くので、
 * 小文字の「op.」も「Op.」とそろえ、番号の印（No.・Nr.・n°・n.º・n.）をどれも同じに扱う（2026-12-14）。
 * そろえないと、title・見出しが「… op. 46 Nr. 2 Op.46-2」と二重になる。
 */
function normalizeTitle(text: string): { plain: string; numbered: string } {
  const plain = text
    .replace(/(?<![A-Za-z])op\.(?=\s*\d)/gi, "Op.")
    .replace(/([A-Za-z])\.\s+(?=[0-9IVXL])/g, "$1.");
  const numbered = plain.replace(/(Op\.\d+[a-z]?)\s*,?\s*(?:No\.|Nr\.|n\.º|n°|n\.)\s*(\d+)/g, "$1-$2");
  return { plain, numbered };
}

/** 題名の中に作品番号が何回出るか。前後が英数字・「.」「-」のものは別の番号として数えない（「Op.1」と「Op.12」「Op.1-2」を分ける） */
export function countCatalog(text: string, label: string): number {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = label
    .trim()
    .replace(/\.\s+/g, ".")
    .split(/\s+/)
    .map(escape)
    .join("\\s*");
  return (text.match(new RegExp(`(?<![A-Za-z0-9.\\-])${body}(?![A-Za-z0-9.\\-])`, "g")) ?? []).length;
}

/** 題名にその作品番号があるか（書き方の違いを吸収して比べる） */
export function hasCatalog(title: string, label: string): boolean {
  const { plain, numbered } = normalizeTitle(title);
  return countCatalog(plain, label) > 0 || countCatalog(numbered, label) > 0;
}
