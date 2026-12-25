// 楽譜の作品ページの「役に立った」とコメント（2026-12-24 運営者の指示。docs/decisions/0033）。
// - 数とコメントは、ページを開いたあとにブラウザから公開キーで読む（静的書き出しのため。workVideo.ts と同じ形）
// - 書き込みは受け口（supabase/functions/score-feedback）へ送る。読めない・未接続のときは欄を出さない（作った数字を出さない）
// - 「役に立った」の印は、作品ごとに別々の乱数をこのブラウザに保存するだけ。名前・連絡先・ほかの作品とのつながりは持たない
// - 確認用ビルド（NEXT_PUBLIC_PREVIEW=1）では本番のデータに触らず、この画面の中だけの見本で動かす
import { supabaseRest } from "@/lib/orders/submit";
import type { Locale } from "@/lib/i18n";

export type CommentMode = "review" | "instant" | "closed";
export type ScoreFeedback = { helpful: number; comments: number; mode: CommentMode };
export type ScoreComment = { id: string; name: string | null; body: string; locale: string; createdAt: string };
export type CommentErrorCode = "empty" | "too_long" | "url" | "contact" | "name" | "rate_limited" | "closed" | "failed";
export type CommentResult = { status: "pending" | "published" } | { status: "error"; error: CommentErrorCode; field?: "name" }; // field: 直してほしい欄（書いていなければ本文）
/** limited: 同じ回線・サイト全体の回数の上限。failed: 通信など */
export type HelpfulResult = { ok: true; helpful: number } | { ok: false; reason: "limited" | "failed" };

// 受け口（supabase/functions/_shared/scoreFeedback.ts）と同じ値（tests/scoreFeedback.test.mjs で確かめる）
export const COMMENT_NAME_MAX = 30;
export const COMMENT_BODY_MAX = 500;
/** 1 回に読むコメントの数（データベースの score_comments_list と同じ） */
export const COMMENT_PAGE = 20;

/** 曲名の下の「コメントを書く」から、離れた所にあるコメント欄（ScoreComments）へ「書く欄を開いて」と伝える合図 */
export const WRITE_EVENT = "straura:write-comment";
export const askToWrite = () => void window.dispatchEvent(new Event(WRITE_EVENT));

const demo =
  process.env.NEXT_PUBLIC_PREVIEW === "1"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("../data/scoreFeedback.demo") as typeof import("../data/scoreFeedback.demo"))
    : null;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** データベースの応答を検査する。形が違えば null（表示しない） */
export function parseFeedback(v: unknown): ScoreFeedback | null {
  if (!isObj(v)) return null;
  const helpful = count(v.helpful);
  const comments = count(v.comments);
  if (helpful === null || comments === null || (v.mode !== "review" && v.mode !== "instant" && v.mode !== "closed")) return null;
  return { helpful, comments, mode: v.mode };
}

export function parseComments(v: unknown): ScoreComment[] | null {
  if (!Array.isArray(v)) return null;
  const out: ScoreComment[] = [];
  for (const c of v) {
    if (!isObj(c) || typeof c.id !== "string" || typeof c.body !== "string" || typeof c.created_at !== "string" || Number.isNaN(Date.parse(c.created_at))) return null;
    out.push({ id: c.id, name: typeof c.name === "string" && c.name ? c.name : null, body: c.body, locale: typeof c.locale === "string" ? c.locale : "", createdAt: c.created_at });
  }
  return out;
}

async function rpc(fn: string, args: Obj): Promise<unknown> {
  const api = supabaseRest();
  if (!api) throw new Error("not_connected");
  const res = await fetch(`${api.url}/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: api.key, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`http_${res.status}`);
  return res.json();
}

// 同じページのボタンとコメント欄が、数を 1 回だけ読むようにまとめる
const loading = new Map<string, Promise<ScoreFeedback | null>>();
export function loadFeedback(work: string): Promise<ScoreFeedback | null> {
  let p = loading.get(work);
  if (!p) {
    p = demo
      ? Promise.resolve({ helpful: demo.demoHelpful + (pressedHere(work) ? 1 : 0), comments: demo.demoCommentsOf(work).length, mode: "review" as const })
      : rpc("score_feedback", { p_work: work }).then(parseFeedback, () => null);
    loading.set(work, p);
    // 読めなかったときは覚えておかない（次に開いたときに読み直す）
    void p.then((r) => r === null && loading.delete(work));
  }
  return p;
}
/** 押した・書いたあとは、次に開いたときに読み直す（サイトの中でページを移って戻ったときに、古い数を出さない） */
const forget = (work: string) => void loading.delete(work);

/** コメントを新しい順に 20 件ずつ読む。続きは最後の 1 件の ID を渡す。読めなければ null */
export async function loadComments(work: string, after?: string): Promise<ScoreComment[] | null> {
  if (demo) return after ? [] : demo.demoCommentsOf(work);
  try {
    return parseComments(await rpc("score_comments_list", { p_work: work, p_after: after ?? null }));
  } catch {
    return null;
  }
}

async function send(body: Obj): Promise<{ status: number; data: Obj }> {
  const api = supabaseRest();
  if (!api) throw new Error("not_connected");
  const res = await fetch(`${api.url.replace(/\/rest\/v1$/, "")}/functions/v1/score-feedback`, {
    method: "POST",
    headers: { apikey: api.key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data: unknown = await res.json().catch(() => null);
  return { status: res.status, data: isObj(data) ? data : {} };
}

// ── このブラウザで押した作品（{ 作品 ID: 乱数 }） ─────────────────
// 送る前に乱数を「?」付きで書いておき、受け取られたら「?」を外す。返事が途中で切れて押し直しても、同じ乱数なので 2 回数えない
const KEY = "straura_helpful";
let memory: Record<string, string> | null = null; // 保存できないブラウザでは、このページを開いている間だけここで覚える
function readTokens(): Record<string, string> {
  if (memory) return memory;
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    if (isObj(v)) return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string"));
  } catch {
    // 壊れた値・読めない環境は、押していないものとして扱う
  }
  return {};
}
function writeToken(work: string, value: string | null) {
  const t = { ...readTokens() };
  if (value) t[work] = value;
  else delete t[work];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(t));
    memory = null; // 保存できたら、控えは使わない（古い控えが残ると、取り消したのに押した状態に見える）
  } catch {
    memory = t; // 保存できなくても、押した数は送れるのでそのまま続ける
  }
}
export const pressedHere = (work: string): boolean => /^[^?]/.test(readTokens()[work] ?? "");

/** 「役に立った」を付ける・取り消す。受け取られなければ、画面は押す前の状態に戻す */
export async function setHelpful(work: string, on: boolean): Promise<HelpfulResult> {
  let token: string;
  try {
    token = readTokens()[work]?.replace("?", "") || crypto.randomUUID();
  } catch {
    return { ok: false, reason: "failed" }; // 乱数を作れない古いブラウザ
  }
  if (on) writeToken(work, `?${token}`);
  let helpful: number | null = null;
  let limited = false;
  if (demo) helpful = demo.demoHelpful + (on ? 1 : 0);
  else {
    try {
      const r = await send({ action: "helpful", work, token, on });
      if (r.status === 200) helpful = count(r.data.helpful);
      limited = r.status === 429;
    } catch {
      // 通信の失敗。下で failed を返す
    }
  }
  if (helpful === null) return { ok: false, reason: limited ? "limited" : "failed" };
  writeToken(work, on ? token : null);
  forget(work);
  return { ok: true, helpful };
}

const KNOWN: readonly CommentErrorCode[] = ["empty", "too_long", "url", "contact", "name", "rate_limited", "closed"];

export async function sendComment(input: { work: string; name: string; body: string; locale: Locale; website: string }): Promise<CommentResult> {
  // 見本では送らない。断るときの見え方も試せるように、リンクだけはここで断る（本物の検査は受け口がする）
  if (demo) return /https?:|www\./i.test(`${input.name} ${input.body}`) ? { status: "error", error: "url" } : { status: "pending" };
  try {
    const r = await send({ action: "comment", ...input });
    if (r.status === 200 && (r.data.status === "pending" || r.data.status === "published")) {
      forget(input.work);
      return { status: r.data.status };
    }
    return { status: "error", error: KNOWN.find((k) => k === r.data.error) ?? "failed", ...(r.data.field === "name" && { field: "name" as const }) };
  } catch {
    return { status: "error", error: "failed" };
  }
}
