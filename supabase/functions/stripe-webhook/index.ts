// Stripe の Webhook の受け口（Stripe からだけ呼ばれる公開エンドポイント）
// - 署名（Stripe-Signature）を STRIPE_WEBHOOK_SECRET で検証してから処理する。検証できない通知は 400
// - 同じ通知の再送は通知 ID で 1 回だけ反映する（private.stripe_apply）
// - 入金済みの判定はここだけで行う（支払い後の戻り先ページでは判定しない）
// 設計: docs/payments/PAYMENTS_DESIGN.md「9. カード決済（Stripe）」
import postgres from "npm:postgres@3.4.5";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { changeFromEvent, verifySignature } from "../_shared/stripe.ts";
import { advisoryChangeFromEvent, parseActions } from "../_shared/advisory.ts";
import { runActions } from "../_shared/advisoryStripe.ts";

const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!secret || !sql) return json(503, { error: "not_configured" });

  const body = await req.text();
  if (body.length > 512_000) return json(413, { error: "too_large" });
  const ok = await verifySignature(req.headers.get("stripe-signature"), body, secret, Math.floor(Date.now() / 1000));
  if (!ok) return json(400, { error: "invalid_signature" });

  let event: { id?: string; type?: string };
  try {
    event = JSON.parse(body);
  } catch {
    return json(400, { error: "invalid_json" });
  }
  if (typeof event.id !== "string" || typeof event.type !== "string") return json(400, { error: "invalid_event" });

  // Web・AI 顧問と広告枠（サブスク）の通知。従来の決済（申込ごとの支払い）より先に見る
  // 設計: docs/payments/ADVISORY_DESIGN.md
  const adv = advisoryChangeFromEvent(event);
  if (adv) {
    try {
      const rows = await sql`select private.advisory_stripe(${event.id}, ${event.type}, ${sql.json(adv.p)}) as r`;
      const r = (rows[0] as { r: { result: string; actions: unknown } } | undefined)?.r;
      if (r?.result === "unknown") console.error("stripe webhook: no matching advisory contract", event.type);
      // 最低期間の適用・未払いの解約・顧問の解約に連動した広告の解約（Stripe への操作）。
      // 失敗したら 500 を返し、Stripe の再送のときにやり直す（通知そのものは重複として扱われ、操作だけが渡される）
      const ok = await runActions(sql, parseActions(r?.actions));
      if (!ok) return json(500, { error: "stripe_action_failed" });
      return json(200, { received: true, result: r?.result ?? "unknown" });
    } catch (e) {
      console.error("stripe webhook (advisory) failed", e instanceof Error ? e.message : "unknown");
      return json(500, { error: "server_error" });
    }
  }

  const c = changeFromEvent(event);
  if (!c) return json(200, { received: true, result: "ignored" });

  try {
    const rows = await sql`
      select private.stripe_apply(
        ${event.id}, ${event.type}, ${c.kind},
        ${"session" in c ? c.session : null}, ${"intent" in c ? c.intent ?? null : null},
        ${"amount" in c ? c.amount : null}::int, ${"currency" in c ? c.currency : null},
        ${c.kind === "refund" ? c.refunded : null}::int, ${c.kind === "dispute" ? c.status : null}
      ) as result`;
    const result = (rows[0] as { result: string } | undefined)?.result ?? "unknown";
    if (result === "unknown") console.error("stripe webhook: no matching payment", event.type);
    // 入金・異議申し立てで「管理人の番」に入ったら通知（データベースのトリガーが送り出し口に入れた分）
    await dispatchAdminNotifications(sql as never);
    return json(200, { received: true, result });
  } catch (e) {
    // 500 を返すと Stripe が再送する（一時的な障害に備える）
    console.error("stripe webhook failed", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" });
  }
});
