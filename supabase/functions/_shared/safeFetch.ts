// 講師が入力したページを、在籍・卒業の確認のために読む（SSRF 対策つき）。
// - http / https だけ。ポートは既定（80・443）だけ。ユーザー名・パスワード付きの URL は読まない
// - 名前解決した IP がすべて公開のアドレスのときだけ読む（社内・ループバック・リンクローカル・メタデータのアドレスを読まない）
// - 転送（リダイレクト）は自分で追い、行き先も同じ検査をする（3 回まで）
// - 時間（既定 8 秒）と大きさ（既定 1 MB）に上限。HTML とテキストだけ
// 残る危険: 名前解決の結果が検査と接続のあいだで変わる（DNS rebinding）。Deno の fetch は接続先の IP を固定できないため、
//   検査は最善の努力。読んだ本文は AI に渡すだけで、利用者には返さない
// 純粋な関数（isPublicIp・checkUrlShape・htmlToText）は Node のテストからも使う

export type FetchedPage = { url: string; text: string };
export type FetchFailure = { url: string; error: string };

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".lan", ".intranet", ".corp"];

function ipv4ToInt(ip: string): number | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

const V4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];

function inV4(ip: number, base: string, bits: number): boolean {
  const b = ipv4ToInt(base)!;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return ((ip & mask) >>> 0) === ((b & mask) >>> 0);
}

/** IPv6 を 8 個の 16 ビットに展開する（:: と末尾の IPv4 表記に対応） */
function expandV6(ip: string): number[] | null {
  let s = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const zone = s.indexOf("%");
  if (zone >= 0) s = s.slice(0, zone);
  let tail: number[] = [];
  const v4 = s.match(/:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) {
    const n = ipv4ToInt(v4[1]);
    if (n === null) return null;
    tail = [n >>> 16, n & 0xffff];
    // 末尾の IPv4 を 16 ビット 2 つ分の仮の値にし、展開のあとで置き換える
    s = s.slice(0, s.length - v4[1].length) + "0:0";
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - left.length - right.length : 0;
  if (fill < 0 || (halves.length === 1 && left.length !== 8)) return null;
  const all = [...left, ...Array(fill).fill("0"), ...right];
  if (all.length !== 8 || all.some((h) => !/^[0-9a-f]{1,4}$/.test(h))) return null;
  const out = all.map((h) => parseInt(h, 16));
  if (v4) {
    out[6] = tail[0];
    out[7] = tail[1];
  }
  return out;
}

/** 公開（インターネット上で到達できる）のアドレスか。判断できないものは false */
export function isPublicIp(ip: string): boolean {
  const n4 = ipv4ToInt(ip);
  if (n4 !== null) return !V4_BLOCKED.some(([b, bits]) => inV4(n4, b, bits)) && n4 !== 0xffffffff;
  const h = expandV6(ip);
  if (!h) return false;
  // IPv4 射影（::ffff:a.b.c.d）・NAT64（64:ff9b::/96）は中の IPv4 で判断する
  const embedded = ((h[6] << 16) >>> 0) + h[7];
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0xffff) return isPublicIp(intToV4(embedded));
  if (h[0] === 0x64 && h[1] === 0xff9b && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) return isPublicIp(intToV4(embedded));
  // グローバルユニキャスト（2000::/3）だけを許し、その中の文書用・特殊用途を除く
  if ((h[0] & 0xe000) !== 0x2000) return false;
  if (h[0] === 0x2001 && h[1] === 0x0db8) return false; // 文書用
  if (h[0] === 0x2001 && h[1] < 0x0200) return false; // TEREDO・ベンチマークなどの特殊用途（2001::/23）
  if (h[0] === 0x2002) return false; // 6to4（中の IPv4 が私設のことがある）
  return true;
}

function intToV4(n: number): string {
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

/** URL の形の検査（名前解決の前にできるもの）。問題があれば理由を返す */
export function checkUrlShape(raw: string): { ok: true; url: URL } | { ok: false; error: string } {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, error: "invalid_url" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "protocol" };
  if (u.username || u.password) return { ok: false, error: "credentials" };
  if (u.port && !((u.protocol === "https:" && u.port === "443") || (u.protocol === "http:" && u.port === "80"))) return { ok: false, error: "port" };
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s)) || !host.includes(".") && !host.startsWith("[")) {
    return { ok: false, error: "host" };
  }
  // IP アドレスを直接書いた URL
  if (ipv4ToInt(host) !== null || host.startsWith("[") || host.includes(":")) {
    if (!isPublicIp(host)) return { ok: false, error: "private_ip" };
  }
  // 10 進・16 進の 1 語で書いた IPv4（例: http://2130706433/）
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return { ok: false, error: "host" };
  return { ok: true, url: u };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

/** HTML を本文のテキストにする（スクリプト・スタイルを除き、タイトルと説明文を先頭に置く） */
export function htmlToText(html: string, max = 15000): string {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const metas = [...html.matchAll(/<meta\s[^>]*(?:name|property)=["'](?:description|og:description|og:title)["'][^>]*>/gi)]
    .map((m) => m[0].match(/content=["']([^"']*)["']/i)?.[1] ?? "")
    .filter(Boolean);
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|iframe)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const decode = (s: string) =>
    s
      .replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => safeChar(parseInt(h, 16)))
      .replace(/&#(\d{1,7});/g, (_, d) => safeChar(Number(d)))
      .replace(/&([a-z]+|#39);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
  const text = [title, ...metas, body].map(decode).join("\n").replace(/[ \t\r\f\v ]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return text.slice(0, max);
}

function safeChar(n: number): string {
  return Number.isFinite(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : " ";
}

/** Content-Type または <meta charset> から文字コードを決める（日本のサイトの Shift_JIS・EUC-JP に対応） */
export function detectCharset(contentType: string, head: Uint8Array): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const ascii = new TextDecoder("latin1").decode(head.slice(0, 4096));
  const fromMeta = ascii.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  const c = (fromHeader || fromMeta || "utf-8").toLowerCase();
  if (["shift_jis", "shift-jis", "sjis", "x-sjis", "windows-31j", "cp932"].includes(c)) return "shift_jis";
  if (["euc-jp", "x-euc-jp"].includes(c)) return "euc-jp";
  if (c === "iso-2022-jp") return "iso-2022-jp";
  return "utf-8";
}

type Resolver = (host: string, type: "A" | "AAAA") => Promise<string[]>;

/** 名前解決し、すべての IP が公開のアドレスか確かめる。解決できなければ読まない（安全側） */
async function hostIsPublic(host: string, resolve: Resolver): Promise<boolean> {
  if (ipv4ToInt(host) !== null || host.startsWith("[")) return isPublicIp(host);
  const results: string[] = [];
  for (const t of ["A", "AAAA"] as const) {
    try {
      results.push(...(await resolve(host, t)));
    } catch {
      // AAAA が無いのは普通。A も AAAA も無ければ下で読まない
    }
  }
  return results.length > 0 && results.every(isPublicIp);
}

export type SafeFetchOptions = { timeoutMs?: number; maxBytes?: number; maxRedirects?: number; resolve?: Resolver; fetchImpl?: typeof fetch };

/** 1 つの URL を安全に読み、本文のテキストを返す */
export async function safeFetchText(raw: string, opts: SafeFetchOptions = {}): Promise<FetchedPage | FetchFailure> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const maxBytes = opts.maxBytes ?? 1_000_000;
  const maxRedirects = opts.maxRedirects ?? 3;
  const doFetch = opts.fetchImpl ?? fetch;
  const resolve: Resolver | undefined =
    opts.resolve ?? ((globalThis as { Deno?: { resolveDns?: (h: string, t: string) => Promise<string[]> } }).Deno?.resolveDns as Resolver | undefined);
  if (!resolve) return { url: raw, error: "dns_unavailable" };
  const deadline = AbortSignal.timeout(timeoutMs);
  let current = raw;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const shape = checkUrlShape(current);
    if (!shape.ok) return { url: raw, error: shape.error };
    const host = shape.url.hostname.toLowerCase().replace(/\.$/, "");
    if (!(await hostIsPublic(host, resolve))) return { url: raw, error: "private_or_unresolved" };
    let res: Response;
    try {
      res = await doFetch(shape.url.toString(), {
        redirect: "manual",
        signal: deadline,
        headers: { Accept: "text/html,application/xhtml+xml,text/plain;q=0.8", "User-Agent": "Mozilla/5.0 (compatible; STRAURA-TeacherCheck/1.0)" },
      });
    } catch (e) {
      return { url: raw, error: e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network" };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      await res.body?.cancel().catch(() => {});
      if (!loc) return { url: raw, error: "redirect_without_location" };
      try {
        current = new URL(loc, shape.url).toString();
      } catch {
        return { url: raw, error: "bad_redirect" };
      }
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { url: raw, error: `http_${res.status}` };
    }
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!/text\/html|application\/xhtml\+xml|text\/plain/.test(type)) {
      await res.body?.cancel().catch(() => {});
      return { url: raw, error: "content_type" };
    }
    const declared = Number(res.headers.get("content-length") ?? "0");
    if (declared > maxBytes * 5) {
      await res.body?.cancel().catch(() => {});
      return { url: raw, error: "too_large" };
    }
    // 上限まで読んだら打ち切る（大きいページは先頭だけで判断する）
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      const reader = res.body?.getReader();
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          const room = maxBytes - total;
          chunks.push(value.length > room ? value.slice(0, room) : value);
          total += Math.min(value.length, room);
          if (total >= maxBytes) {
            await reader.cancel().catch(() => {});
            break;
          }
        }
      }
    } catch {
      return { url: raw, error: "read_failed" };
    }
    const bytes = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      bytes.set(c, off);
      off += c.length;
    }
    let decoded: string;
    try {
      decoded = new TextDecoder(detectCharset(type, bytes)).decode(bytes);
    } catch {
      decoded = new TextDecoder("utf-8").decode(bytes);
    }
    const text = type.includes("text/plain") ? decoded.slice(0, 15000) : htmlToText(decoded);
    return { url: raw, text };
  }
  return { url: raw, error: "too_many_redirects" };
}
