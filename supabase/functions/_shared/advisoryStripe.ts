// Web・AI 顧問と広告枠の Stripe 操作（advisory・advisory-admin・stripe-webhook から使う）
// 設計: docs/payments/ADVISORY_DESIGN.md
// - 鍵の扱い（本番の鍵は STRIPE_ALLOW_LIVE=true のときだけ）は _shared/checkout.ts の stripeState() に従う
import { siteUrl, stripe, stripeErrorText, stripeState } from "./checkout.ts";
import { AD_CHECKOUT_TTL_SECONDS, checkoutTermsMessage, subscriptionCheckoutParams, switchScheduleParams, type AdvisoryAction } from "./advisory.ts";

// deno-lint-ignore no-explicit-any
type Sql = any;

const PRODUCT_NAMES = {
  advisory: "STRAURA Web・AI 顧問",
  ad: "STRAURA 楽譜ページの広告枠（Web・AI 顧問のオプション）",
  support: "STRAURA ホームページの更新サポート",
  // 広告枠だけの申込（0019）。顧問のオプションの商品とは別に作る
  ad_only: "STRAURA 楽譜ページの広告枠",
} as const;

/** Stripe の商品を用意する（初回だけ作り、ID をデータベースに覚える。同じ操作の再送は Idempotency-Key で 1 回にまとめる） */
export async function ensureProduct(sql: Sql, kind: "advisory" | "ad" | "support" | "ad_only", known: string | null): Promise<string | null> {
  if (known && /^prod_[A-Za-z0-9]+$/.test(known)) return known;
  const params = new URLSearchParams({ name: PRODUCT_NAMES[kind], "metadata[kind]": kind });
  const r = await stripe("products", params, `straura-product-${kind}-v1`).catch(() => null);
  const id = r && r.ok && typeof r.data.id === "string" ? r.data.id : null;
  if (!id) {
    console.error("product create failed", r ? stripeErrorText(r.data, r.status) : "network");
    return null;
  }
  await sql`select private.advisory_set_product(${kind}, ${id})`;
  return id;
}

/** サブスクの決済画面を作る。作れなければ null（原因はログ） */
export async function createSubscriptionCheckout(i: {
  kind: "advisory" | "ad";
  service: "advisory" | "support" | "ad" | "ad_option"; // 決済画面に出す契約の要点の種類（利用規約のページも決まる）。ad = 広告枠だけ・ad_option = 顧問のオプション
  minUntil?: string | null; // 月払いの顧問の最初の契約期間の最後の日（YYYY-MM-DD）
  id: string;
  contractId: string;
  product: string;
  amount: number;
  months: number;
  customer: string | null;
  email: string | null;
  locale: string;
  backPath: string; // 戻り先（言語の後ろ）。例: "business/web/advisory/apply/"
  ref: string; // 戻り先に付ける番号（表示だけ。判定には使わない）
}): Promise<{ session: string; url: string } | null> {
  const back = (status: string) => `${siteUrl}/${i.locale}/${i.backPath}?status=${status}&r=${encodeURIComponent(i.ref)}`;
  // 利用規約は日本語だけ。顧問のオプションの広告枠は顧問と同じ規約、広告枠だけの申込は広告枠の規約（ページは次の PR）
  const termsUrl = `${siteUrl}/ja/legal/${i.service === "support" ? "support" : i.service === "ad" ? "ads" : "advisory"}/`;
  const params = subscriptionCheckoutParams({
    kind: i.kind, id: i.id, contractId: i.contractId, product: i.product, amount: i.amount, months: i.months,
    customer: i.customer, email: i.email, locale: i.locale, successUrl: back("success"), cancelUrl: back("cancel"),
    nowSeconds: Math.floor(Date.now() / 1000), service: i.service === "ad" ? "ad" : undefined,
    // 広告枠だけの申込は約 30 分（支払い前の申込が分野の枠を長くふさがないため）。顧問・更新サポート・顧問のオプションの枠は今のまま
    ttlSeconds: i.service === "ad" ? AD_CHECKOUT_TTL_SECONDS : undefined,
    termsMessage: checkoutTermsMessage({ service: i.service, amount: i.amount, months: i.months, minUntil: i.minUntil ?? null, termsUrl }),
  });
  const r = await stripe("checkout/sessions", params, `sub-checkout-${i.id}`).catch(() => null);
  const session = r && typeof r.data.id === "string" ? r.data.id : null;
  const url = r && typeof r.data.url === "string" ? r.data.url : null;
  if (!r || !r.ok || !session || !url) {
    console.error("subscription checkout failed", r ? stripeErrorText(r.data, r.status) : "network");
    return null;
  }
  return { session, url };
}

/**
 * データベースが返した操作を Stripe に対して行い、結果を待ち行列に記録する。1 つでも失敗したら false
 * （呼び出し側は 500 を返し、Stripe の再送のときに同じ操作をやり直す。8 回失敗したものは管理画面に「要対応」で残る）
 */
export async function runActions(sql: Sql, actions: AdvisoryAction[]): Promise<boolean> {
  if (!actions.length) return true;
  // 鍵が無い・本番の鍵が未承認のときは Stripe を操作しない（待ち行列に残り、鍵がそろってからやり直す）
  if (stripeState() !== "ok") {
    console.error("advisory actions deferred: stripe", stripeState());
    for (const a of actions) await sql`select private.advisory_finish_op(${a.id}::uuid, false, ${"stripe_" + stripeState()})`;
    return true;
  }
  let allOk = true;
  for (const a of actions) {
    let r: { ok: boolean; status: number; data: Record<string, unknown> } | null = null;
    if (a.type === "set_cancel_at") {
      // 月払いの最低期間より前の解約は、最低期間の終わりに合わせる（それまでは請求が続く）
      r = await stripe(`subscriptions/${a.subscription}`, new URLSearchParams({ cancel_at: String(a.at), proration_behavior: "none" }), `min-term-${a.subscription}-${a.at}`).catch(() => null);
    } else if (a.type === "set_trial_end") {
      // 広告枠の承認: 次の請求日を「掲載を始めた日の1か月後」へ動かす。日割りの請求・返金はしない（すでに払った1か月分を、掲載を始めた日から数える）
      r = await stripe(`subscriptions/${a.subscription}`, new URLSearchParams({ trial_end: String(a.at), proration_behavior: "none" }), `ad-trial-end-${a.subscription}-${a.at}`).catch(() => null);
    } else {
      r = await stripe(`subscriptions/${a.subscription}`, undefined, undefined, "DELETE").catch(() => null);
      // すでに解約済み（Stripe が「見つからない・解約済み」と返す）は済んだものとして扱う
      if (r && !r.ok && (r.status === 404 || /canceled|No such subscription/i.test(stripeErrorText(r.data, r.status)))) r = { ...r, ok: true };
    }
    const ok = !!r && r.ok;
    const error = ok ? null : r ? stripeErrorText(r.data, r.status) : "network";
    if (!ok) {
      allOk = false;
      console.error("advisory action failed", a.type, error);
    }
    await sql`select private.advisory_finish_op(${a.id}::uuid, ${ok}, ${error})`;
  }
  return allOk;
}

/**
 * 広告枠だけの契約を「月の終わりで止める」（Stripe の cancel_at_period_end。返金も日割りもしない）。
 * 契約の状態は、このあと Stripe から届く customer.subscription.updated / deleted で変わる
 */
export async function cancelAtPeriodEnd(subscription: string): Promise<{ ok: true; cancelAt: number | null } | { error: string }> {
  if (!/^sub_[A-Za-z0-9_]+$/.test(subscription)) return { error: "invalid_subscription" };
  const r = await stripe(`subscriptions/${subscription}`, new URLSearchParams({ cancel_at_period_end: "true" }), `ad-period-end-${subscription}`).catch(() => null);
  if (!r || !r.ok) return { error: r ? stripeErrorText(r.data, r.status) : "network" };
  return { ok: true, cancelAt: typeof r.data.cancel_at === "number" ? r.data.cancel_at : null };
}

/** 払い方の変更を予約する（今の期間の終わりから）。成功すれば Subscription Schedule の ID */
export async function scheduleSwitch(i: { subscription: string; product: string; amount: number; months: number }): Promise<{ schedule: string } | { error: string }> {
  const sub = await stripe(`subscriptions/${i.subscription}`, undefined, undefined, "GET").catch(() => null);
  if (!sub || !sub.ok) return { error: sub ? stripeErrorText(sub.data, sub.status) : "network" };
  let scheduleId = typeof sub.data.schedule === "string" ? sub.data.schedule : null;
  if (!scheduleId) {
    const created = await stripe("subscription_schedules", new URLSearchParams({ from_subscription: i.subscription }), `schedule-${i.subscription}`).catch(() => null);
    if (!created || !created.ok || typeof created.data.id !== "string") return { error: created ? stripeErrorText(created.data, created.status) : "network" };
    scheduleId = created.data.id;
  }
  const sched = await stripe(`subscription_schedules/${scheduleId}`, undefined, undefined, "GET").catch(() => null);
  if (!sched || !sched.ok) return { error: sched ? stripeErrorText(sched.data, sched.status) : "network" };
  const cur = (sched.data.current_phase ?? {}) as Record<string, unknown>;
  const phases = Array.isArray(sched.data.phases) ? (sched.data.phases as Record<string, unknown>[]) : [];
  const now = Math.floor(Date.now() / 1000);
  const phase = phases.find((p) => typeof p.start_date === "number" && typeof p.end_date === "number" && (p.start_date as number) <= now && now < (p.end_date as number)) ?? phases[0];
  const items = phase && Array.isArray(phase.items) ? (phase.items as Record<string, unknown>[]) : [];
  const price = items[0] && typeof items[0].price === "string" ? (items[0].price as string) : null;
  const start = typeof cur.start_date === "number" ? cur.start_date : phase && typeof phase.start_date === "number" ? phase.start_date : null;
  const end = typeof cur.end_date === "number" ? cur.end_date : phase && typeof phase.end_date === "number" ? phase.end_date : null;
  if (!price || !start || !end) return { error: "schedule_phase_not_found" };
  const params = switchScheduleParams({ currentPrice: price, phaseStart: start, phaseEnd: end, product: i.product, amount: i.amount, months: i.months });
  const up = await stripe(`subscription_schedules/${scheduleId}`, params).catch(() => null);
  if (!up || !up.ok) return { error: up ? stripeErrorText(up.data, up.status) : "network" };
  return { schedule: scheduleId };
}
