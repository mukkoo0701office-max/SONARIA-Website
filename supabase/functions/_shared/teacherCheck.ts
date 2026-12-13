// 講師の AI 確認（在籍・卒業・文面・写真）を順番待ちから取り出して行う。決定: docs/decisions/0014-teacher-auto-publish-20261210.md
// 呼ばれる場所: 受付関数 submit（申請の直後）・teacher-edit（変更の保存の直後）・teacher-check（毎時の定期処理・管理画面の写真の承認）
// - どの呼び出しも「データベースの状態が示す仕事」だけをする。何度呼ばれても結果は同じ（同じ講師を二重に処理しない）
// - Gemini は月の金額の上限（既定 5 ドル）に届いたら、その月は呼ばずに翌月へ延期する（申請の受付は止めない）。
//   混み合いの応答（429）は 1 時間後に回す。3 回続けて確認できなければ管理人の判断に回す
// - Gemini に送るのは公開予定の情報だけ。在籍・卒業の照合も表示名で行い、本名・メール・電話は送らない（2026-12-13 運営者の決定）
// - ページの本文・写真は保存しない（要約と根拠の引用だけを残す）
import { callGemini, buildContentRequest, buildPhotoRequest, buildVerifyRequest, costMicroUsd, geminiConfig, parseContentResponse, parsePhotoResponse, parseVerifyResponse, type GeminiConfig, type GeminiResult } from "./gemini.ts";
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

/** 1 回分の余裕（100 万分の 1 ドル単位）。この分を残して月の上限で止め、上限を超えないようにする */
const AI_MARGIN_MICRO = 20000;

async function aiTake(sql: Sql, cfg: GeminiConfig): Promise<boolean> {
  const r = (await sql`select private.ai_take(${cfg.monthlyCapMicro}::bigint, ${AI_MARGIN_MICRO}::bigint) as ok`)[0] as { ok: boolean } | undefined;
  return r?.ok === true;
}

/** 呼んだ分の金額を月の利用に足す（失敗した応答でも、トークンが数えられていれば足す） */
async function aiRecord(sql: Sql, cfg: GeminiConfig, r: GeminiResult<unknown>): Promise<void> {
  const cost = costMicroUsd(r.usage, cfg.price);
  if (cost > 0) await sql`select private.ai_record(${cost}::bigint)`;
}

/** 在籍・卒業の照合に渡す名前（公開する表示名だけ。本名は渡さない） */
export function verifyNames(target: Pick<TeacherPublic, "displayName">): string[] {
  return [target.displayName];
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
  const out: Outcome = { content: "skip", photo: "skip", summary: {} };
  // capHit: 月の上限に届いた（翌月まで止める）／busy: 混み合い（1 時間後に回す）
  let capHit = false;
  let busy = false;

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
      // AI の呼び出し（月の上限・混み合い・一時的な失敗を見分ける）。null なら out に延期か管理人行きを書いた
      const ask = async <T,>(cfg: GeminiConfig, req: unknown, parse: (b: unknown) => T | null, key: string): Promise<T | null> => {
        if (!(await aiTake(sql, cfg))) {
          out.content = "defer";
          out.summary[key] = { error: "monthly_cap" };
          capHit = true;
          return null;
        }
        const r: GeminiResult<T> = await callGemini(cfg, req, parse);
        await aiRecord(sql, cfg, r as GeminiResult<unknown>);
        if (r.ok) return r.value;
        out.summary[key] = { error: r.error };
        if (r.error === "rate_limited") {
          busy = true;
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
              const names = verifyNames(target);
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
          } else if (capHit || !(await aiTake(sql, cfg))) {
            out.photo = "defer";
            capHit = true;
          } else {
            const r = await callGemini(cfg, buildPhotoRequest(toBase64(img.bytes)), parsePhotoResponse);
            await aiRecord(sql, cfg, r);
            if (!r.ok) {
              if (r.error === "rate_limited") busy = true;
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

  if (capHit) out.defer_until = await nextReset(sql);
  else if (busy) out.defer_until = new Date(Date.now() + 3600e3).toISOString();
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
export async function runTeacherChecks(sql: Sql, opts: { id?: string | null; limit?: number; budgetMs?: number } = {}): Promise<{ processed: number; cleaned?: { public: number; uploads: number }; notified?: { sent: number; skipped: number }; listingReady?: boolean }> {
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
  // 定期処理（id なし）のときだけ、写真の掃除・掲載開始の知らせの送り直し・週のまとめ（月曜 9 時以降に週 1 回。管理人へのメールだけで、中身は返さない）をする
  // listingReady: 掲載を始めていない状態で、掲載待ちが目安（既定 20 人）に届いたか。定期処理（GitHub Actions）が Issue を 1 回だけ立てるために使う
  let cleaned: { public: number; uploads: number } | undefined;
  let notified: { sent: number; skipped: number } | undefined;
  let listingReady: boolean | undefined;
  if (!opts.id && Date.now() - started < budget) {
    try {
      cleaned = await cleanupPhotos(sql);
    } catch (e) {
      console.error("photo cleanup failed", e instanceof Error ? e.message : "unknown");
    }
    try {
      notified = await sendListingNotices(sql);
    } catch (e) {
      console.error("listing notice failed", e instanceof Error ? e.message : "unknown");
    }
    try {
      await weeklyDigest(sql);
    } catch (e) {
      console.error("weekly digest failed", e instanceof Error ? e.message : "unknown");
    }
    try {
      const r = (await sql`select private.teacher_listing_ready() as r`)[0] as { r: boolean } | undefined;
      listingReady = r?.r === true;
    } catch (e) {
      console.error("listing ready failed", e instanceof Error ? e.message : "unknown");
    }
  }
  return {
    processed,
    ...(cleaned ? { cleaned } : {}),
    ...(notified && (notified.sent || notified.skipped) ? { notified } : {}),
    ...(listingReady !== undefined ? { listingReady } : {}),
  };
}

// ── 掲載の開始の知らせと、週 1 回のまとめ（2026-12-13 運営者の決定） ─────────────────
const siteUrl = () => (env("PUBLIC_SITE_URL") || "https://straura.jp").replace(/\/$/, "");

/** 掲載を始めたときに、掲載待ちだった講師へ送るメール（名前は呼びかけだけ。登録内容は書かない） */
export function buildListingMail(displayName: string, base: string): { subject: string; text: string } {
  return {
    subject: "STRAURA 講師ページの掲載を始めました / Your teacher profile is now listed",
    text: [
      `${displayName} 様`,
      "",
      "STRAURA の講師検索で、ご登録いただいたプロフィールの掲載を始めました。",
      `講師検索: ${base}/ja/teachers/`,
      "",
      "内容の変更は、講師登録の変更ページから、ご登録のメールアドレスに届く確認コードで行えます。",
      `変更ページ: ${base}/ja/teachers/edit/`,
      "",
      "---",
      "Your profile is now listed in the STRAURA teacher directory.",
      `Directory: ${base}/en/teachers/`,
      `To edit your profile: ${base}/en/teachers/edit/`,
    ].join("\n"),
  };
}

/** 掲載のスイッチを入れたあと、掲載待ちだった講師に 1 回だけ知らせる。送れなかった講師は次の定期処理で送り直す */
export async function sendListingNotices(sql: Sql, limit = 20): Promise<{ sent: number; skipped: number }> {
  const resendKey = env("RESEND_API_KEY");
  const mailFrom = env("TEACHER_MAIL_FROM");
  const out = { sent: 0, skipped: 0 };
  const rows = (await sql`select * from private.teacher_listing_notify_targets(${limit}::int)`) as { id: string; email: string; display_name: string }[];
  if (!rows.length) return out;
  // 送信の設定が無いときは送らずに待つ（送ったことにしない）
  if (!resendKey || !mailFrom) {
    out.skipped = rows.length;
    return out;
  }
  for (const r of rows) {
    const mail = buildListingMail(r.display_name, siteUrl());
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `teacher-listed-${r.id}` },
        body: JSON.stringify({ from: mailFrom, to: [r.email], subject: mail.subject, text: mail.text }),
        signal: AbortSignal.timeout(8000),
      });
      await res.body?.cancel().catch(() => {});
      if (res.ok) {
        await sql`select private.teacher_listing_notified(${r.id}::uuid)`;
        out.sent++;
      } else {
        // 宛先はログに出さない
        console.error("teacher listing mail failed", res.status);
      }
    } catch (e) {
      console.error("teacher listing mail error", e instanceof Error ? e.message : "unknown");
    }
  }
  return out;
}

export type TeacherDigest = {
  since: string;
  autoPublished: number;
  needsAdmin: number;
  waiting: number;
  threshold: number;
  listingOpen: boolean;
  aiCostMicroUsd: number;
};

/** 週 1 回のまとめのメール（人数と金額だけ。個人情報は書かない） */
export function buildDigestMail(d: TeacherDigest, base: string): { subject: string; text: string } {
  const usd = (d.aiCostMicroUsd / 1_000_000).toFixed(2);
  const reached = !d.listingOpen && d.waiting >= d.threshold;
  return {
    subject: `[STRAURA] 講師登録の週のまとめ（AI で自動公開 ${d.autoPublished} 人${reached ? "・掲載待ちが目安に届きました" : ""}）`,
    text: [
      "講師登録の 1 週間のまとめです。",
      "",
      `・AI の確認で自動公開した講師: ${d.autoPublished} 人`,
      `・管理人の確認が要る講師: ${d.needsAdmin} 人`,
      d.listingOpen ? `・掲載中の講師: ${d.waiting} 人` : `・掲載待ちの講師: ${d.waiting} 人／目安 ${d.threshold} 人（掲載のスイッチは止めています）`,
      reached ? "  → 目安の人数に届きました。掲載を始めるかを決めてください（管理画面の講師の画面のスイッチ）" : null,
      `・今月の AI の利用額: ${usd} ドル`,
      "",
      "▼ 管理画面（講師）",
      `${base}/admin/teachers/`,
      "",
      "※ このメールには個人情報を載せていません。中身は管理画面で確認してください。",
    ]
      .filter((x) => x !== null)
      .join("\n"),
  };
}

/** 週 1 回のまとめを作り、管理人にメールする。6 日以内に送っていれば何もしない（何度呼ばれても週 1 回） */
export async function weeklyDigest(sql: Sql): Promise<{ digest: TeacherDigest | null; mailed: boolean }> {
  const row = (await sql`select private.teacher_weekly_digest() as d`)[0] as { d: TeacherDigest | null } | undefined;
  const d = row?.d ?? null;
  if (!d) return { digest: null, mailed: false };
  const resendKey = env("RESEND_API_KEY");
  const to = env("ADMIN_NOTIFY_EMAIL");
  const from = env("MAIL_FROM") || "STRAURA <onboarding@resend.dev>";
  if (!resendKey || !to) return { digest: d, mailed: false };
  const mail = buildDigestMail(d, siteUrl());
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(8000),
    });
    await res.body?.cancel().catch(() => {});
    return { digest: d, mailed: res.ok };
  } catch {
    return { digest: d, mailed: false };
  }
}
