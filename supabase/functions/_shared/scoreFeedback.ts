// 楽譜の作品ページの「役に立った」とコメントの検査（決定 0032）。Edge Function（score-feedback）と Node のテストの両方から使う。
// Deno／Node 固有の API は使わない（Web Crypto だけ）。画面の側の検査は frontend/src/lib/scoreFeedback.ts（字数だけ）で、正しいのはこちら

export const SF_WORK = /^[a-z0-9][a-z0-9-]{1,80}$/;
export const SF_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const SF_LOCALES = ["ja", "en", "de", "fr", "es", "it"] as const;
export const SF_NAME_MAX = 30;
export const SF_BODY_MAX = 500;
/** 受け口の本文の上限（バイト）。500 字の日本語と名前が入る大きさ */
export const SF_MAX_BODY_BYTES = 6_000;

export type CommentError = "empty" | "too_long" | "url" | "contact" | "name" | "invalid";
export type CommentInput = { work: string; name: string | null; body: string; locale: (typeof SF_LOCALES)[number] };

/** 見えない文字（制御文字・幅の無い文字・文字の向きを変える文字）を除き、改行をそろえる */
export function cleanText(v: string, multiline: boolean): string {
  let s = v.normalize("NFC").replace(/\r\n?/g, "\n");
  // eslint-disable-next-line no-control-regex
  s = s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, (c) => (c === "\t" ? " " : ""));
  s = multiline ? s.replace(/[ \u3000]+\n/g, "\n").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return s.trim();
}

// URL は、https:// や www. のほか「example.com」のように書いたものも断る。
// 楽譜の言葉（Op.18、No.3、pizz.arco など）や、句点の後の空白を忘れた文（good.Me too など）を間違えて断らないよう、
// 末尾はよくあるドメインのうち、ふつうの文に出にくいものだけを見る（漏れた分は、載せる前に管理人が読んで止める）
const URL_LIKE = /https?:\/\/|\bwww\.|[a-z0-9-]\.(?:com|net|org|info|biz|jp|shop|xyz|site|online|click|store|ru|cn|gg|ly|tv)(?=$|[^a-z0-9])/i;
const EMAIL_LIKE = /[^\s@]+\s?@\s?[^\s@]+\.[a-z]{2,}/i;

/**
 * 電話番号らしい並び（数字 10〜15 桁が、区切りの - ( ) だけでつながっている）。「1770-1827」「10 11 12」は通す。
 * 楽譜の番号（ISMN・ISBN の 978／979 で始まる 13 桁）と、小節番号の並び（「100-104-108-112」のように 3 桁が増えていくもの）も通す
 */
function hasPhone(s: string): boolean {
  for (const m of s.matchAll(/\+?\d[\d()-]{8,}\d/g)) {
    const n = m[0].replace(/\D/g, "").length;
    const groups = m[0].split("-");
    const bookNumber = n === 13 && /^97[89]-/.test(m[0]);
    const bars = groups.every((g, i) => /^\d{3}$/.test(g) && (i === 0 || g > groups[i - 1]));
    if (n >= 10 && n <= 15 && !bookNumber && !bars) return true;
  }
  return false;
}

/** URL・メールアドレス・電話番号が入っているか（全角で書いたものも見つける） */
export function blockedContent(s: string): "url" | "contact" | null {
  const t = s.normalize("NFKC").replace(/[‐‑‒–—−ー](?=\d)/g, "-");
  if (EMAIL_LIKE.test(t) || hasPhone(t)) return "contact";
  if (URL_LIKE.test(t)) return "url";
  return null;
}

// 運営者になりすました名前は断る
const RESERVED_NAME = /straura|sonaria|ストラウラ|ソナリア|管理人|管理者|運営|admin/i;

/** 送られてきたコメントを検査し、保存する形にする。知らない項目は受け付けない。名前の欄が理由のときは field: "name" を付ける */
export function validateComment(o: Record<string, unknown>): { ok: true; value: CommentInput } | { ok: false; error: CommentError; field?: "name" } {
  for (const k of Object.keys(o)) if (!["action", "work", "name", "body", "locale", "website"].includes(k)) return { ok: false, error: "invalid" };
  if (typeof o.work !== "string" || !SF_WORK.test(o.work)) return { ok: false, error: "invalid" };
  const locale = SF_LOCALES.find((l) => l === o.locale);
  if (!locale || typeof o.body !== "string") return { ok: false, error: "invalid" };
  if (o.name !== undefined && o.name !== null && typeof o.name !== "string") return { ok: false, error: "invalid" };
  const body = cleanText(o.body, true);
  const name = cleanText((o.name as string | null | undefined) ?? "", false);
  // 文字の数は、データベース（char_length）と同じ数え方にする
  if ([...body].length === 0) return { ok: false, error: "empty" };
  if ([...body].length > SF_BODY_MAX || [...name].length > SF_NAME_MAX) return { ok: false, error: "too_long" };
  const bad = blockedContent(body);
  if (bad) return { ok: false, error: bad };
  const badName = blockedContent(name);
  if (badName) return { ok: false, error: badName, field: "name" };
  if (RESERVED_NAME.test(name.normalize("NFKC").replace(/\s/g, ""))) return { ok: false, error: "name", field: "name" };
  return { ok: true, value: { work: o.work, name: name || null, body, locale } };
}

/** 「役に立った」の印。作品 ID と合わせてハッシュにし、元の乱数は保存しない */
export async function helpfulHash(work: string, token: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${work}:${token}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
