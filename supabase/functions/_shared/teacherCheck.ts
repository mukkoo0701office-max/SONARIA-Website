// 講師の AI 確認（在籍・卒業・文面・写真）を順番待ちから取り出して行う。決定: docs/decisions/0014-teacher-auto-publish-20261210.md
// 呼ばれる場所: 受付関数 submit（申請の直後）・teacher-edit（変更の保存の直後）・teacher-check（毎時の定期処理・管理画面の写真の承認）
// - どの呼び出しも「データベースの状態が示す仕事」だけをする。何度呼ばれても結果は同じ（同じ講師を二重に処理しない）
// - Gemini の 1 日の上限に達したら、その日は呼ばずに延期する。3 回続けて確認できなければ管理人の判断に回す
// - ページの本文・写真は保存しない（要約と根拠の引用だけを残す）
import { callGemini, buildContentRequest, buildPhotoRequest, buildVerifyRequest, geminiConfig, parseContentResponse, parsePhotoResponse, parseVerifyResponse, type GeminiConfig, type GeminiResult } from "./gemini.ts";
import { MUSIC_SCHOOLS } from "./musicSchools.ts";
import { sanitizeJpeg } from "./jpeg.ts";
import { safeFetchText, type FetchedPage } from "./safeFetch.ts";
import { contentProfile, decideContent, evidenceHolds, matchMusicSchool, mechanicalTextFlags, PHOTO_PUBLIC_BUCKET, PHOTO_UPLOAD_BUCKET, PHOTO_UPLOAD_PATH, sensitiveChanged, type TeacherPublic } from "./teacher.ts";

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

type Claimed = {
  id: string;
  revision: number;
  status: "pending" | "published" | "unpublished" | "rejected";
  attempts: number;
  is_test: boolean;
  verification: string;
  content_review: "none" | "pending" | "needs_admin";
  legal_name: string;
  current: TeacherPublic;
  pending: TeacherPublic | null;
  photo_review: "none" | "pending" | "approved" | "rejected" | "needs_admin";
  photo_upload_path: string | null;
};

type Outcome = {
  content: "approve" | "needs_admin" | "defer" | "drop" | "skip";
  content_reason?: string | null;
  verified?: boolean;
  publish?: boolean;
  evidence?: Record<string, unknown> | null;
  photo: "approved" | "rejected" | "needs_admin" | "defer" | "skip";
  photo_reason?: string | null;
  photo_public_path?: string | null;
  defer_until?: string | null;
  summary: Record<string, unknown>;
};

const env = (k: string) => (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k) ?? "";

/** 処理を応答のあとも続ける（Supabase Edge Runtime の waitUntil。無い環境ではそのまま走らせる） */
export function inBackground(p: Promise<unknown>): void {
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  const safe = p.catch((e) => console.error("background error", e instanceof Error ? e.message : "unknown"));
  if (er?.waitUntil) er.waitUntil(safe);
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

function storage() {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  const headers = { Authorization: `Bearer ${key}`, apikey: key };
  return {
    async get(bucket: string, path: string): Promise<Uint8Array | null> {
      const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, { headers, signal: AbortSignal.timeout(10000) });
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        return null;
      }
      return new Uint8Array(await res.arrayBuffer());
    },
    /** まとめて削除（Storage API の一括削除）。失敗は false */
    async remove(bucket: string, paths: string[]): Promise<boolean> {
      if (!paths.length) return true;
      const res = await fetch(`${url}/storage/v1/object/${bucket}`, {
        method: "DELETE",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: paths }),
        signal: AbortSignal.timeout(10000),
      });
      await res.body?.cancel().catch(() => {});
      return res.ok;
    },
    async put(bucket: string, path: string, bytes: Uint8Array): Promise<boolean> {
      const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "image/jpeg", "x-upsert": "false", "cache-control": "max-age=31536000" },
        body: bytes as unknown as BodyInit,
        signal: AbortSignal.timeout(10000),
      });
      await res.body?.cancel().catch(() => {});
      return res.ok;
    },
  };
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function aiTake(sql: Sql, max: number): Promise<boolean> {
  const r = (await sql`select private.ai_take(${max}::int) as ok`)[0] as { ok: boolean } | undefined;
  return r?.ok === true;
}

async function nextReset(sql: Sql): Promise<string> {
  const r = (await sql`select private.ai_next_reset() as t`)[0] as { t: Date | string };
  return new Date(r.t).toISOString();
}

/**
 * 文面の AI 確認の依頼（公開する自由記述の欄だけ）。外部リンクの欄は送らない
 * （指示文で URL を不適切としているため、リンクの欄を送るとリンクのある講師が全員引っかかる）
 */
export function contentRequestFor(target: TeacherPublic) {
  return buildContentRequest(contentProfile(target));
}

/** 1 人分の確認 */
async function checkOne(sql: Sql, row: Claimed): Promise<Outcome> {
  const cfg = geminiConfig(env);
  const dailyMax = Math.max(1, Number(env("GEMINI_DAILY_LIMIT") || "200") || 200);
  const out: Outcome = { content: "skip", photo: "skip", summary: {} };
  let limitHit = false;

  // ── 内容（文面と在籍・卒業の記載） ──
  // 順番: 1) 機械的な検査（AI なし） 2) 文面の AI 確認（公開プロフィールの全項目だけ） 3) 在籍・卒業の記載の AI 確認（ページの本文だけ）
  if (row.content_review === "pending") {
    if (row.status === "rejected" || (row.status === "unpublished" && !row.pending)) {
      out.content = "drop";
    } else {
      const target = row.pending ?? row.current;
      const sensitive = row.pending ? sensitiveChanged(row.current, row.pending) : false;
      const needVerify = row.status === "pending" || sensitive;
      const ruleFlags = mechanicalTextFlags(target);
      const school = matchMusicSchool(target.education.school, MUSIC_SCHOOLS);
      out.summary.rules = ruleFlags;
      out.summary.listed_school = !!school;
      const decide = (textOk: boolean, verified: boolean) => {
        const d = decideContent({ status: row.status, ruleFlags, textOk, listedSchool: !!school, verified, sensitive });
        out.content = d.content;
        out.content_reason = d.reason;
        out.verified = d.verified;
        out.publish = d.publish;
        return d;
      };
      // AI の呼び出し（1 日の上限・上限の応答・一時的な失敗を見分ける）。null なら out に延期か管理人行きを書いた
      const ask = async <T,>(cfg: GeminiConfig, req: unknown, parse: (b: unknown) => T | null, key: string): Promise<T | null> => {
        if (!(await aiTake(sql, dailyMax))) {
          out.content = "defer";
          limitHit = true;
          return null;
        }
        const r: GeminiResult<T> = await callGemini(cfg, req, parse);
        if (r.ok) return r.value;
        out.summary[key] = { error: r.error };
        if (r.error === "rate_limited") {
          await sql`select private.ai_exhaust(${dailyMax}::int)`;
          limitHit = true;
          out.content = "defer";
        } else if (r.error === "bad_response") {
          out.content = "needs_admin";
          out.content_reason = "ai_bad_response";
        } else {
          out.content = "defer"; // 一時的な失敗（通信・サーバー）
        }
        return null;
      };

      if (ruleFlags.length) {
        // 料金・連絡先・URL: AI を使わずに管理人へ
        decide(true, false);
      } else if (!cfg) {
        out.content = "needs_admin";
        out.content_reason = "ai_not_configured";
      } else {
        const text = await ask(cfg, contentRequestFor(target), parseContentResponse, "content");
        if (text) {
          out.summary.content = { appropriate: text.appropriate, reason: text.reason, model: cfg.model };
          if (!text.appropriate || !needVerify) {
            decide(text.appropriate, false);
          } else if (!school) {
            // 候補に無い大学は、ページを読まずに管理人へ
            decide(true, false);
          } else {
            const pages: FetchedPage[] = [];
            const fetched: Record<string, string> = {};
            for (const url of target.externalLinks.slice(0, 3)) {
              const r = await safeFetchText(url);
              if ("text" in r && r.text.length >= 20) {
                pages.push(r);
                fetched[url] = "ok";
              } else {
                fetched[url] = "error" in r ? r.error : "empty";
              }
            }
            out.summary.fetch = fetched;
            if (pages.length === 0) {
              // 読めるページが無い（リンクなし・SNS が中身を返さない・読めない）: 管理人へ
              out.content = "needs_admin";
              out.content_reason = target.externalLinks.length ? "no_readable_pages" : "no_links";
            } else {
              const names = [target.displayName, row.legal_name];
              const a = await ask(cfg, buildVerifyRequest({ names, school: school.name, faculty: school.faculty, department: target.education.department, enrollment: target.education.enrollment, pages }), parseVerifyResponse, "ai");
              if (a) {
                const verified = evidenceHolds(a, pages, names, target.education.school, MUSIC_SCHOOLS);
                const d = decide(true, verified);
                if (d.verified) out.evidence = { url: a.evidenceUrl, quote: a.evidenceQuote, model: cfg.model, checked_at: new Date().toISOString() };
                out.summary.ai = {
                  model: cfg.model,
                  affiliation: a.affiliationConfirmed,
                  faculty: a.facultyConfirmed,
                  enrollment_consistent: a.enrollmentConsistent,
                  evidence_matched: verified,
                  reason: a.reason,
                  // 根拠が原文と合わなかったときも、管理人が確かめられるよう AI の示した URL と引用を残す
                  ...(a.affiliationConfirmed && !verified ? { claimed_url: a.evidenceUrl, claimed_quote: a.evidenceQuote } : {}),
                };
              }
            }
          }
        }
      }
    }
  }

  // ── 写真 ──
  if ((row.photo_review === "pending" || row.photo_review === "approved") && row.photo_upload_path && PHOTO_UPLOAD_PATH.test(row.photo_upload_path)) {
    const st = storage();
    const raw = st ? await st.get(PHOTO_UPLOAD_BUCKET, row.photo_upload_path) : null;
    if (!st || !raw) {
      out.photo = row.photo_review === "approved" ? "skip" : "defer";
      out.summary.photo = { error: st ? "download_failed" : "storage_not_configured" };
    } else {
      const img = sanitizeJpeg(raw);
      if (!img.ok) {
        out.photo = "rejected";
        out.photo_reason = `invalid_image:${img.error}`;
      } else {
        let approved = row.photo_review === "approved"; // 管理人が承認済み: 複製だけ
        if (!approved) {
          if (!cfg) {
            out.photo = "needs_admin";
            out.photo_reason = "ai_not_configured";
          } else if (limitHit || !(await aiTake(sql, dailyMax))) {
            out.photo = "defer";
            limitHit = true;
          } else {
            const r = await callGemini(cfg, buildPhotoRequest(toBase64(img.bytes)), parsePhotoResponse);
            if (!r.ok) {
              if (r.error === "rate_limited") {
                await sql`select private.ai_exhaust(${dailyMax}::int)`;
                limitHit = true;
              }
              out.photo = r.error === "bad_response" ? "needs_admin" : "defer";
              out.photo_reason = r.error === "bad_response" ? "ai_bad_response" : null;
              out.summary.photo = { error: r.error };
            } else if (r.value.appropriate) {
              approved = true;
              out.summary.photo = { appropriate: true, reason: r.value.reason, model: cfg.model };
            } else {
              out.photo = "rejected";
              out.photo_reason = r.value.reason || "inappropriate";
              out.summary.photo = { appropriate: false, reason: r.value.reason, model: cfg.model };
            }
          }
        }
        if (approved) {
          out.photo = "approved";
          // 公開中の講師だけ、付加情報を消した画像を推測できない名前で公開バケットへ。
          // 確認待ち・非公開・却下の講師は複製しない（公開されたときにトリガーが順番待ちに戻す）
          if (row.status === "published") {
            const path = `${row.id}/${crypto.randomUUID()}.jpg`;
            out.photo_public_path = (await st.put(PHOTO_PUBLIC_BUCKET, path, img.bytes)) ? path : null;
          }
        }
      }
    }
  }

  if (limitHit) out.defer_until = await nextReset(sql);
  return out;
}

/**
 * 写真の掃除（決定 0014）。どの講師からも参照されていないファイルを消す（アプリの一時的なデータ。運営者の業務データではない）
 * - 公開バケット: 差し替え・削除・見送り・非公開・却下で参照が外れた写真（1 時間以上前のもの。複製の直後に消さないため）
 * - 非公開バケット: 申請・変更に使われなかった写真・差し替えで不要になった写真（7 日以上前のもの）
 */
export async function cleanupPhotos(sql: Sql): Promise<{ public: number; uploads: number }> {
  const st = storage();
  const out = { public: 0, uploads: 0 };
  if (!st) return out;
  for (const [bucket, age, key] of [[PHOTO_PUBLIC_BUCKET, "1 hour", "public"], [PHOTO_UPLOAD_BUCKET, "7 days", "uploads"]] as const) {
    const rows = (await sql`select private.teacher_photo_orphans(${bucket}, ${age}::interval, 100) as name`) as { name: string }[];
    const names = rows.map((r) => r.name).filter(Boolean);
    if (names.length && (await st.remove(bucket, names))) out[key] = names.length;
  }
  return out;
}

/** 順番待ちの講師を処理する。id を渡すとその講師だけ（期限が来ていれば。自動公開の直後の写真の複製のため 2 回まで） */
export async function runTeacherChecks(sql: Sql, opts: { id?: string | null; limit?: number; budgetMs?: number } = {}): Promise<{ processed: number; cleaned?: { public: number; uploads: number } }> {
  const started = Date.now();
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 20);
  const budget = opts.budgetMs ?? 45000;
  let processed = 0;
  let rounds = 0;
  while (processed < limit && Date.now() - started < budget) {
    const rows = (await sql`select c from private.teacher_claim(${opts.id ?? null}::uuid, 1) c`) as { c: Claimed }[];
    const row = rows[0]?.c;
    if (!row) break;
    let outcome: Outcome;
    try {
      outcome = await checkOne(sql, row);
    } catch (e) {
      console.error("teacher check failed", e instanceof Error ? e.message : "unknown");
      outcome = { content: row.content_review === "pending" ? "defer" : "skip", photo: row.photo_review === "pending" ? "defer" : "skip", summary: { error: "exception" } };
    }
    // 注: postgres.js は「文字列::jsonb」を JSON の文字列値として保存するため、text を経由して変換する
    await sql`select private.teacher_finish(${row.id}::uuid, ${row.revision}::int, ${JSON.stringify(outcome)}::text::jsonb)`;
    processed++;
    rounds++;
    if (opts.id && rounds >= 2) break;
  }
  // 定期処理（id なし）のときだけ写真の掃除をする
  let cleaned: { public: number; uploads: number } | undefined;
  if (!opts.id && Date.now() - started < budget) {
    try {
      cleaned = await cleanupPhotos(sql);
    } catch (e) {
      console.error("photo cleanup failed", e instanceof Error ? e.message : "unknown");
    }
  }
  return { processed, ...(cleaned ? { cleaned } : {}) };
}
