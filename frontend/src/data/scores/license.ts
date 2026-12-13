// 楽譜の版に付いたクリエイティブ・コモンズのライセンス名から、ライセンス本文の URL を作る。
// CC BY・CC BY-SA の版は、作成者名（版のラベル）・出どころ（IMSLP へのリンク）とあわせて、ライセンスへのリンクを示す必要がある
// 例: "CC BY-SA 3.0" → https://creativecommons.org/licenses/by-sa/3.0/、"CC0 1.0" → https://creativecommons.org/publicdomain/zero/1.0/
export function licenseUrl(license: string): string | null {
  const s = license.trim();
  const zero = /^CC0(?: (\d\.\d))?$/i.exec(s);
  if (zero) return `https://creativecommons.org/publicdomain/zero/${zero[1] ?? "1.0"}/`;
  const cc = /^CC (BY(?:-NC)?(?:-SA|-ND)?) (\d\.\d)$/i.exec(s);
  if (cc) return `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/`;
  return null;
}
