// 楽譜検索の文字のそろえ方（入力補完・検索ページで共通）。
// ひらがな／カタカナ、ヴ／バ行、全角／半角、アクセント記号（é など）、区切り記号（・ . - 空白）、
// 作品番号の書き方（Op.23 / op 23 / OP23）の違いを吸収して「含むかどうか」で比べる

// 「ヴァ」→「バ」など。先に 2 文字の組を置き換える
const VU: [RegExp, string][] = [
  [/ヴァ/g, "バ"],
  [/ヴィ/g, "ビ"],
  [/ヴェ/g, "ベ"],
  [/ヴォ/g, "ボ"],
  [/ヴュ/g, "ビュ"],
  [/ヴ/g, "ブ"],
];

/** 比べるための文字列にする（空白も取り除く） */
export function searchNorm(s: string): string {
  let t = s.normalize("NFKC").toLocaleLowerCase();
  // アクセント記号を外す（Dvořák → dvorak、Élégie → elegie）
  t = t.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
  // ひらがな → カタカナ
  t = t.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  for (const [re, to] of VU) t = t.replace(re, to);
  // 区切り・括弧・引用符は無視する（「ヴァイオリン・ソナタ」と「バイオリンソナタ」を同じに）
  t = t.replace(/[\s・･.,，、。\-‐–—_/'’‘"“”《》「」『』（）()［］[\]【】:：!！?？]/g, "");
  return t;
}

/** 入力を語に分ける（空白区切り。どの語も含む作品だけを残す＝AND） */
export function searchTokens(q: string): string[] {
  return q
    .normalize("NFKC")
    .split(/\s+/)
    .map(searchNorm)
    .filter(Boolean);
}

/** すべての語を含むか */
export function matchesTokens(normText: string, tokens: readonly string[]): boolean {
  return tokens.every((tk) => normText.includes(tk));
}

/** 編集距離（「もしかして」用。短い名前どうしなので単純な表で十分） */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
