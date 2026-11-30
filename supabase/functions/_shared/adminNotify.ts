// 管理人への通知メールの送り出し（docs/admin/ADMIN_UX_PLAN.md）
// - 送る中身は private.admin_notify_outbox（データベースのトリガーが「管理人の番に入った瞬間」だけ 1 行入れる）
// - 文言は private.next_action_rules（ホームの「やること」と同じ表）
// - メールに個人情報を載せない（受付番号・申請番号・リンク・やることだけ）
// - 送信サービスが未設定なら送らず「skipped」にする（送ったことにしない）

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

type Claimed = { id: string; code: string; ref: string | null; path: string; is_test: boolean; created_at: string; urgency: string; title_ja: string; steps_ja: string[] };

// Node の単体テストからも読めるように、Deno が無い環境では空にする
const env = (k: string) => (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k) ?? "";
const resendKey = env("RESEND_API_KEY");
const notifyTo = env("ADMIN_NOTIFY_EMAIL");
const mailFrom = env("MAIL_FROM") || "SONARIA <onboarding@resend.dev>";
const siteUrl = (env("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

/** 1 通分の件名・本文（テストしやすいように純粋な関数） */
export function buildAdminNotifyMail(c: Pick<Claimed, "ref" | "path" | "is_test" | "created_at" | "urgency" | "title_ja" | "steps_ja">, base: string): { subject: string; text: string } {
  const jst = new Date(new Date(c.created_at).getTime() + 9 * 3600e3).toISOString().replace("T", " ").slice(0, 16);
  const subject = `${c.is_test ? "【テスト】" : ""}[SONARIA] ${c.title_ja}${c.ref ? `（${c.ref}）` : ""}`;
  const text = [
    `${c.title_ja}。`,
    c.ref ? `番号: ${c.ref}` : null,
    `日時: ${jst}（日本時間）`,
    "",
    "▼ 開く（管理画面）",
    `${base}${c.path}`,
    "",
    "【やること】",
    ...c.steps_ja.map((s, i) => `${i + 1}. ${s}`),
    "",
    "※ このメールには個人情報を載せていません。内容は上の管理画面で確認してください。",
  ]
    .filter((x) => x !== null)
    .join("\n");
  return { subject, text };
}

/** 送り出し口にたまった通知を送る（受付・Webhook・ホームを開いたときに呼ぶ）。失敗しても呼び出し元の処理は止めない */
export async function dispatchAdminNotifications(sql: Sql, limit = 10): Promise<{ sent: number; failed: number; skipped: number }> {
  const out = { sent: 0, failed: 0, skipped: 0 };
  let rows: Claimed[] = [];
  try {
    rows = (await sql`select * from private.claim_admin_notify(${limit}::int)`) as Claimed[];
  } catch (e) {
    console.error("notify claim error", e instanceof Error ? e.message : "unknown");
    return out;
  }
  for (const r of rows) {
    if (!resendKey || !notifyTo) {
      await sql`select private.finish_admin_notify(${r.id}::uuid, 'skipped', 'not_configured')`;
      out.skipped++;
      continue;
    }
    const mail = buildAdminNotifyMail(r, siteUrl);
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `admin-notify-${r.id}` },
        body: JSON.stringify({ from: mailFrom, to: [notifyTo], subject: mail.subject, text: mail.text }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        await sql`select private.finish_admin_notify(${r.id}::uuid, 'sent', null)`;
        out.sent++;
      } else {
        await sql`select private.finish_admin_notify(${r.id}::uuid, 'failed', ${`http_${res.status}`})`;
        out.failed++;
      }
    } catch (e) {
      await sql`select private.finish_admin_notify(${r.id}::uuid, 'failed', ${e instanceof Error ? e.message : "unknown"})`;
      out.failed++;
    }
  }
  return out;
}
