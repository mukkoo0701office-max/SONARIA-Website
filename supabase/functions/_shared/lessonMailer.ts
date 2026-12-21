// 生徒へのレッスンのメールの送信（管理人の操作 lesson-admin と、生徒がリンクから取り消したとき lesson の両方で使う。2026-12-21）
// - 記録（public.email_notifications）を先に作り、その行の ID で送る。同じ行は送り直さない（Resend の Idempotency-Key）
// - 生徒へのメールは、認証済みのドメインの送信元（LESSON_MAIL_FROM）が必要。未設定なら送らずに「メールアプリで送る分」（manual）にする
// - 鍵は環境変数から読む（ファイルに書かない）
import type { LessonMailTemplate, LessonTemplateKind } from "./lesson.ts";

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

const env = (k: string) => (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k) ?? "";
const resendKey = env("RESEND_API_KEY");
const lessonFrom = env("LESSON_MAIL_FROM");
const resendApi = (env("RESEND_API_BASE") || "https://api.resend.com").replace(/\/$/, "");

/** 生徒へのメールを送れる状態か（送信元と鍵がそろっている） */
export const lessonMailReady = Boolean(resendKey && lessonFrom);

export type DeliverResult = { id: string; status: "sent" | "manual" | "failed"; error?: string };

/** 記録済みのメール（email_notifications の行）を送る */
export async function deliverLessonMail(sql: Sql, id: string, to: string, mail: { subject: string; body: string }): Promise<DeliverResult> {
  // 送信元（独自ドメイン）が用意できるまでは、管理人がメールアプリで送る（status = manual。送ったことにしない）
  if (!resendKey || !lessonFrom) {
    await sql`select private.lesson_mail_manual(${id}::uuid)`;
    return { id, status: "manual" };
  }
  try {
    const res = await fetch(`${resendApi}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `lesson-mail-${id}` },
      body: JSON.stringify({ from: lessonFrom, to: [to], subject: mail.subject, text: mail.body }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      const error = `Resend ${res.status}${data.message ? `: ${data.message}` : ""}`;
      await sql`select private.lesson_mail_result(${id}::uuid, false, null, ${error})`;
      return { id, status: "failed", error };
    }
    await sql`select private.lesson_mail_result(${id}::uuid, true, ${data.id ?? ""}, ${""})`;
    return { id, status: "sent" };
  } catch {
    const error = "network";
    await sql`select private.lesson_mail_result(${id}::uuid, false, null, ${error})`;
    return { id, status: "failed", error };
  }
}

/** メールの設定（署名・保存した文例・自宅のレッスン場所）。どれも管理画面で入れ、リポジトリには置かない */
export async function lessonMailSettings(sql: Sql): Promise<{ signature: string; templates: Partial<Record<LessonTemplateKind, LessonMailTemplate>>; home: string }> {
  const rows = (await sql`select key, value from private.settings where key in ('mail_signature', 'lesson_mail_templates', 'lesson_home_place')`) as { key: string; value: string }[];
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
  let templates: Partial<Record<LessonTemplateKind, LessonMailTemplate>> = {};
  try {
    templates = JSON.parse(get("lesson_mail_templates") || "{}");
  } catch {
    templates = {};
  }
  return { signature: get("mail_signature") || "STRAURA", templates, home: get("lesson_home_place").trim() };
}
