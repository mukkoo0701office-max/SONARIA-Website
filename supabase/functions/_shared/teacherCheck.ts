// 講師の AI 確認（在籍・卒業・文面・写真）を順番待ちから取り出して行う。決定: docs/decisions/0014-teacher-auto-publish-20261210.md
// 呼ばれる場所: 受付関数 submit（申請の直後）・teacher-edit（変更の保存の直後）・teacher-check（毎時の定期処理・管理画面の写真の承認）
// - どの呼び出しも「データベースの状態が示す仕事」だけをする。何度呼ばれても結果は同じ（同じ講師を二重に処理しない）
// - Gemini の 1 日の上限に達したら、その日は呼ばずに延期する。3 回続けて確認できなければ管理人の判断に回す
// - ページの本文・写真は保存しない（要約と根拠の引用だけを残す）
import { callGemini, buildPhotoRequest, buildVerifyRequest, geminiConfig, parsePhotoResponse, parseVerifyResponse } from "./gemini.ts";
import { sanitizeJpeg } from "./jpeg.ts";
import { safeFetchText, type FetchedPage } from "./safeFetch.ts";
import { decideContent, evidenceHolds, PHOTO_PUBLIC_BUCKET, PHOTO_UPLOAD_BUCKET, PHOTO_UPLOAD_PATH, sensitiveChanged, type TeacherPublic } from "./teacher.ts";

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

/** 1 人分の確認 */
async function checkOne(sql: Sql, row: Claimed): Promise<Outcome> {
  const cfg = geminiConfig(env);
  const dailyMax = Math.max(1, Number(env("GEMINI_DAILY_LIMIT") || "200") || 200);
  const out: Outcome = { content: "skip", photo: "skip", summary: {} };
  let limitHit = false;

  // ── 内容（在籍・卒業と文面） ──
  if (row.content_review === "pending") {
    if (row.status === "rejected" || (row.status === "unpublished" && !row.pending)) {
      out.content = "drop";
    } else {
      const target = row.pending ?? row.current;
      const sensitive = row.pending ? sensitiveChanged(row.current, row.pending) : false;
      const needVerify = row.status === "pending" || sensitive;
      if (!cfg) {
        out.content = "needs_admin";
        out.content_reason = "ai_not_configured";
      } else {
        const pages: FetchedPage[] = [];
        if (needVerify) {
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
        }
        if (needVerify && pages.length === 0) {
          // 読めるページが無い（リンクなし・SNS が中身を返さない・読めない）: AI を使わずに管理人へ
          out.content = "needs_admin";
          out.content_reason = target.externalLinks.length ? "no_readable_pages" : "no_links";
        } else if (!(await aiTake(sql, dailyMax))) {
          out.content = "defer";
          limitHit = true;
        } else {
          const r = await callGemini(cfg, buildVerifyRequest({
            names: [target.displayName, row.legal_name],
            school: target.education.school,
            department: target.education.department,
            enrollment: target.education.enrollment,
            displayName: target.displayName,
            intro: target.intro,
            pages,
          }), parseVerifyResponse);
          if (!r.ok) {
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
            out.summary.ai = { error: r.error };
          } else {
            const a = r.value;
            const verified = needVerify && evidenceHolds(a, pages, [target.displayName, row.legal_name], target.education.school);
            const d = decideContent({ status: row.status, textOk: a.profileTextAppropriate, verified, sensitive });
            out.content = d.content;
            out.content_reason = d.reason;
            out.verified = d.verified;
            out.publish = d.publish;
            if (d.verified) out.evidence = { url: a.evidenceUrl, quote: a.evidenceQuote, model: cfg.model, checked_at: new Date().toISOString() };
            out.summary.ai = {
              model: cfg.model,
              affiliation: a.affiliationConfirmed,
              enrollment_consistent: a.enrollmentConsistent,
              evidence_matched: verified,
              text_ok: a.profileTextAppropriate,
              reason: a.reason,
              // 根拠が原文と合わなかったときも、管理人が確かめられるよう AI の示した URL と引用を残す
              ...(needVerify && a.affiliationConfirmed && !verified ? { claimed_url: a.evidenceUrl, claimed_quote: a.evidenceQuote } : {}),
            };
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
          // 付加情報を消した画像を、推測できない名前で公開バケットへ
          const path = `${row.id}/${crypto.randomUUID()}.jpg`;
          const ok = await st.put(PHOTO_PUBLIC_BUCKET, path, img.bytes);
          out.photo = "approved";
          out.photo_public_path = ok ? path : null;
        }
      }
    }
  }

  if (limitHit) out.defer_until = await nextReset(sql);
  return out;
}

/** 順番待ちの講師を処理する。id を渡すとその講師だけ（期限が来ていれば） */
export async function runTeacherChecks(sql: Sql, opts: { id?: string | null; limit?: number; budgetMs?: number } = {}): Promise<{ processed: number }> {
  const started = Date.now();
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 20);
  const budget = opts.budgetMs ?? 45000;
  let processed = 0;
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
    if (opts.id) break;
  }
  return { processed };
}
