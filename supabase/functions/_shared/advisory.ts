// Web・AI 顧問（サブスク）と広告枠の Stripe まわりの純粋関数（import なし。Edge Function と node のテストの両方から使う）
// 設計: docs/payments/ADVISORY_DESIGN.md
// - 金額はデータベースで決めた値だけを使う（画面から受け取らない）
// - 有効・失敗・解約は Webhook の通知だけで変える。通知から必要な値だけを取り出し、private.advisory_stripe に渡す

export type Plan = "monthly" | "semiannual" | "annual";
export const PLANS: readonly Plan[] = ["monthly", "semiannual", "annual"];
export const PLAN_MONTHS: Record<Plan, number> = { monthly: 1, semiannual: 6, annual: 12 };
export const LOCALES = ["ja", "en", "de", "fr", "es", "it"] as const;
export type Locale = (typeof LOCALES)[number];

/** 申込の入力の検査。通れば整えた値、だめなら誤りの一覧 */
// ad = 楽譜ページの広告枠だけの申込（2026-12-14 向山さんの決定。docs/decisions/0019）。月払いだけ・1 申込 = 1 分野
export type Service = "advisory" | "support" | "ad";
export const SERVICES: readonly Service[] = ["advisory", "support", "ad"];
/** 広告枠だけの申込の中身（表示用とは別の下書きとして保存し、管理人の承認で表示する。画像はフォームで受けない） */
export type AdDraft = { category: string; title: string; body: string | null; link: string };
export type ApplyInput = { service: Service; plan: Plan; amountShown: number; business: string; contact: string; email: string; locale: Locale; consent: true; ad?: AdDraft };
/**
 * 広告枠だけの申込で選べる分野。楽譜ライブラリの分野の一覧（frontend/src/data/scores/categories.ts の id）と同じ並び。
 * データベースの private.ad_categories() も同じ一覧で確かめる。食い違いは supabase/tests/advisory.test.mts が見つける
 */
export const AD_CATEGORIES = [
  "violin-solo", "violin-piano", "violin-duo", "string-trio", "string-quartet", "string-orchestra", "piano-chamber", "concerto", "viola", "cello", "etudes",
] as const;
/** 文字数（データベースの char_length と同じく、コードポイントで数える） */
const chars = (s: string) => [...s].length;
// 見出しは 1 行。本文は改行だけ許す（ほかの制御文字は断る）
const CTRL_TITLE = /[\u0000-\u001f\u007f]/;
const CTRL_BODY = /[\u0000-\u0009\u000b-\u001f\u007f]/;
/** リンク先: https だけ・500 文字まで・空白や引用符や山かっこを含まない（データベースの check と同じ） */
export function isAdLink(v: string): boolean {
  if (v.length > 500 || !/^https:\/\/[^\s"<>]+$/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password;
  } catch {
    return false;
  }
}
export function validateApply(v: unknown): { ok: true; value: ApplyInput } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (typeof v !== "object" || v === null || Array.isArray(v)) return { ok: false, errors: ["invalid"] };
  const o = v as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");
  // service が無いときは顧問（今までの申込ページとの互換）。更新サポートと広告枠は月払いだけ
  const service = o.service === undefined ? "advisory" : o.service;
  if (typeof service !== "string" || !SERVICES.includes(service as Service)) errors.push("service");
  // 広告枠は払い方を選ばない（送られてこなければ月払い）
  const plan = service === "ad" && o.plan === undefined ? "monthly" : o.plan;
  if (typeof plan !== "string" || !PLANS.includes(plan as Plan)) errors.push("plan");
  else if ((service === "support" || service === "ad") && plan !== "monthly") errors.push("plan");
  const amount = o.amountShown;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 50 || amount > 10_000_000) errors.push("amountShown");
  const business = str(o.business);
  if (business.length < 1 || business.length > 120) errors.push("business");
  const contact = str(o.contact);
  if (contact.length < 1 || contact.length > 80) errors.push("contact");
  const email = str(o.email);
  if (email.length < 3 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("email");
  const locale = typeof o.locale === "string" && (LOCALES as readonly string[]).includes(o.locale) ? (o.locale as Locale) : null;
  if (!locale) errors.push("locale");
  if (o.consent !== true) errors.push("consent");
  let ad: AdDraft | undefined;
  if (service === "ad") {
    const category = typeof o.category === "string" ? o.category : "";
    if (!(AD_CATEGORIES as readonly string[]).includes(category)) errors.push("category");
    const title = str(o.title);
    if (chars(title) < 1 || chars(title) > 60 || CTRL_TITLE.test(title)) errors.push("title");
    const body = str(o.body);
    if (chars(body) > 140 || CTRL_BODY.test(body)) errors.push("body");
    const link = str(o.link);
    if (!isAdLink(link)) errors.push("link");
    ad = { category, title, body: body || null, link };
  }
  if (errors.length) return { ok: false, errors };
  const value: ApplyInput = { service: service as Service, plan: plan as Plan, amountShown: amount as number, business, contact, email, locale: locale as Locale, consent: true };
  if (ad) value.ad = ad;
  return { ok: true, value };
}

/** 決済画面（Checkout）の有効期限。Stripe の上限は 24 時間 */
export const SUB_CHECKOUT_TTL_SECONDS = 23 * 60 * 60;
/**
 * 広告枠だけの申込の決済画面の有効期限（約 30 分）。支払い前の申込が分野の枠を長くふさがないため（設計 §10.2）。
 * Stripe の下限は「作ってから 30 分」で、ちょうど 30 分だと時計のずれで断られることがあるので 1 分の余裕をとる。
 * データベースは支払い前の申込を作ってから 1 時間まで満枠に数える（private.ad_holds_slot）
 */
export const AD_CHECKOUT_TTL_SECONDS = 31 * 60;

export type SubscriptionCheckoutInput = {
  kind: "advisory" | "ad";
  id: string; // 契約 ID（advisory）または広告枠 ID（ad）
  contractId: string;
  product: string; // prod_…
  amount: number; // 1 期間の請求額（円）
  months: number; // 1・6・12
  customer: string | null; // 広告枠は顧問と同じ顧客にする
  email: string | null;
  locale: string;
  successUrl: string;
  cancelUrl: string;
  nowSeconds: number;
  /** 決済のボタンの近くに出す契約の要点（checkoutTermsMessage で作る）。特定商取引法 12条の6 の最終確認画面のため */
  termsMessage?: string;
  /** 印に足す商品の種類（広告枠だけの契約は "ad"。Stripe の画面で見分けるためだけ。通知の振り分けには使わない） */
  service?: "ad";
  /** 決済画面の有効期限（秒）。無ければ SUB_CHECKOUT_TTL_SECONDS */
  ttlSeconds?: number;
};

/**
 * 決済画面（Stripe Checkout）のボタンの近くに出す、定期契約の要点（日本語。申込は日本語だけ: 0013 #6）
 * 利用規約（frontend/src/data/advisoryTerms.ts・supportTerms.ts・adTerms.ts）と同じ条件を書く。広告枠の要点と規約は frontend/tests/adSlot.test.mjs で突き合わせる。Stripe の上限は 1,200 文字
 * - service: advisory（顧問）／support（更新サポート）／ad（広告枠だけの申込。0019）／ad_option（顧問のオプションの広告枠。新しくは作らない）
 * - minUntil: 最初の契約期間の最後の日（YYYY-MM-DD。月払いの顧問だけ。無ければ書かない）
 */
export function checkoutTermsMessage(i: { service: "advisory" | "support" | "ad" | "ad_option"; amount: number; months: number; minUntil?: string | null; termsUrl: string }): string {
  if (!Number.isInteger(i.amount) || i.amount < 1 || ![1, 6, 12].includes(i.months)) throw new Error("invalid_terms_input");
  const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
  const every = i.months === 1 ? "毎月" : `${i.months}か月ごと`;
  const now = i.months === 1 ? `今回 ${yen(i.amount)}` : `今回 ${yen(i.amount)}（${i.months}か月分を一括で前払い）`;
  const parts: string[] = [];
  if (i.service === "ad") {
    if (i.months !== 1) throw new Error("invalid_terms_input");
    // 0019: 申込と同時に支払い → STRAURA が中身を確かめる → 合格で掲載。不合格なら契約を止めて返金（返金は向山さんが Stripe で行う）
    parts.push(`楽譜ページの広告枠の、自動で更新する定期のご契約です（表示回数の上限を決めた固定の月額）。${now}、その後は掲載を始めた日の1か月後から、毎月同じ日に${yen(i.amount)}を請求します。上限は表示回数の最大で、最低の表示回数を保証するものではありません。`);
    // 2026-12-14 向山さんの答え: 結果はお支払いから3営業日以内にメールで知らせる。1か月の期間は掲載を始めた日から数える（確認の日数は含めない）
    parts.push("お支払いのあと、STRAURA が広告の中身を確かめ、お支払いから3営業日以内に結果をメールでお知らせします。問題がなければ掲載を始め、1か月の期間は掲載を始めた日から数えます（確認にかかった日数は含めません）。掲載できないと判断したときは契約を止め、お支払いいただいた料金をお返しします。");
    parts.push("やめるときは、次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから手続きできます。今の1か月の期間の最後の日で止めます。");
    parts.push("お客様のご都合でやめた場合、お支払いいただいた料金は返金しません（STRAURA の都合で広告を出せなかった日や、誤った請求の分を除きます）。");
  } else if (i.service === "ad_option") {
    parts.push(`楽譜ページの広告枠の、自動で更新する定期のご契約です（表示回数の上限を決めた固定の月額）。${now}、その後は1か月ごとに同じ日に${yen(i.amount)}を請求します。上限は表示回数の最大で、最低の表示回数を保証するものではありません。`);
    parts.push("広告枠だけをやめるときは、次の請求日の前日までにお問い合わせからご連絡ください。今の期間の最後の日で止めます。Web・AI 顧問の契約が終わったときは、その時点で広告も止めます。");
    parts.push("お支払いいただいた料金は返金しません（STRAURA の都合で広告を出せなかった日や、誤った請求の分を除きます）。");
  } else {
    parts.push(`自動で更新する定期のご契約です。${now}、その後は${every}、同じ日に${yen(i.amount)}を請求します。`);
    // min_until はその日の 0 時（日本時間）に解約になる日なので、使える最後の日はその前の日
    const m = i.minUntil && /^(\d{4})-(\d{2})-(\d{2})$/.exec(i.minUntil);
    if (m) {
      const last = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - 1));
      parts.push(`最初の契約期間は${last.getUTCFullYear()}年${last.getUTCMonth() + 1}月${last.getUTCDate()}日までです。途中で解約の手続きをしても、それまでの毎月の請求は続きます。`);
    }
    parts.push("解約は、次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから手続きできます。今の期間の最後の日まで使え、その日で終わります。");
    parts.push(`お客様のご都合で解約した場合、お支払いいただいた料金は返金しません${i.months > 1 ? "（前払いの残りの期間の分も同じです）" : ""}。`);
  }
  parts.push(`詳しくは利用規約（${i.termsUrl}）をご覧ください。`);
  const text = parts.join("");
  if (text.length > 1200) throw new Error("terms_message_too_long");
  return text;
}

/** サブスクの決済画面のパラメータ（application/x-www-form-urlencoded） */
export function subscriptionCheckoutParams(i: SubscriptionCheckoutInput): URLSearchParams {
  if (!Number.isInteger(i.amount) || i.amount < 50) throw new Error("invalid_amount");
  if (![1, 6, 12].includes(i.months)) throw new Error("invalid_months");
  if (!/^prod_[A-Za-z0-9]+$/.test(i.product)) throw new Error("invalid_product");
  const p = new URLSearchParams();
  p.set("mode", "subscription");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", "jpy");
  p.set("line_items[0][price_data][product]", i.product);
  p.set("line_items[0][price_data][unit_amount]", String(i.amount));
  p.set("line_items[0][price_data][recurring][interval]", "month");
  p.set("line_items[0][price_data][recurring][interval_count]", String(i.months));
  p.set("client_reference_id", i.id);
  p.set("success_url", i.successUrl);
  p.set("cancel_url", i.cancelUrl);
  const ttl = i.ttlSeconds ?? SUB_CHECKOUT_TTL_SECONDS;
  if (!Number.isInteger(ttl) || ttl < 30 * 60 || ttl > 24 * 60 * 60) throw new Error("invalid_ttl");
  p.set("expires_at", String(i.nowSeconds + ttl));
  p.set("allowed_payment_method_types[0]", "card");
  // 販売者は STRAURA（特定商取引法の表示）。Stripe が販売者になる Managed Payments は使わない
  p.set("managed_payments[enabled]", "false");
  p.set("locale", i.locale);
  if (i.termsMessage) p.set("custom_text[submit][message]", i.termsMessage);
  if (i.customer) p.set("customer", i.customer);
  else if (i.email) p.set("customer_email", i.email);
  const meta: Record<string, string> = { kind: i.kind, contract_id: i.contractId };
  if (i.kind === "ad") meta.placement_id = i.id;
  if (i.service === "ad") meta.service = "ad";
  for (const [k, v] of Object.entries(meta)) {
    p.set(`metadata[${k}]`, v);
    // どの通知（サブスク・請求書）からも契約・広告枠を見つけられるよう、サブスクにも同じ印を付ける
    p.set(`subscription_data[metadata][${k}]`, v);
  }
  return p;
}

/** 払い方の変更（今の期間の終わりから新しい払い方）を予約する Subscription Schedule の更新パラメータ */
export function switchScheduleParams(i: {
  currentPrice: string; // price_…（今の期間の価格）
  phaseStart: number;
  phaseEnd: number; // 今の期間の終わり（ここから新しい払い方）
  product: string;
  amount: number;
  months: number;
}): URLSearchParams {
  if (!/^price_[A-Za-z0-9]+$/.test(i.currentPrice)) throw new Error("invalid_price");
  if (!/^prod_[A-Za-z0-9]+$/.test(i.product)) throw new Error("invalid_product");
  if (!Number.isInteger(i.amount) || i.amount < 50 || ![1, 6, 12].includes(i.months)) throw new Error("invalid_amount");
  if (!(i.phaseEnd > i.phaseStart)) throw new Error("invalid_phase");
  const p = new URLSearchParams();
  p.set("end_behavior", "release");
  p.set("proration_behavior", "none");
  p.set("phases[0][items][0][price]", i.currentPrice);
  p.set("phases[0][items][0][quantity]", "1");
  p.set("phases[0][start_date]", String(i.phaseStart));
  p.set("phases[0][end_date]", String(i.phaseEnd));
  p.set("phases[1][items][0][price_data][currency]", "jpy");
  p.set("phases[1][items][0][price_data][product]", i.product);
  p.set("phases[1][items][0][price_data][unit_amount]", String(i.amount));
  p.set("phases[1][items][0][price_data][recurring][interval]", "month");
  p.set("phases[1][items][0][price_data][recurring][interval_count]", String(i.months));
  p.set("phases[1][items][0][quantity]", "1");
  p.set("phases[1][duration][interval]", "month");
  p.set("phases[1][duration][interval_count]", String(i.months));
  p.set("phases[1][proration_behavior]", "none");
  return p;
}

/** 広告の月額 = 上限 / 1,000 × 単価（円未満は切り上げ）。データベースと同じ計算 */
export function adMonthlyAmount(cap: number, unitPerMille: number): number {
  return Math.ceil((cap * unitPerMille) / 1000);
}

/** 申込ページの表（データベースの advisory_offer と同じ計算。画面の検算用） */
export function planRow(plan: Plan, amount: number, monthlyAmount: number) {
  const months = PLAN_MONTHS[plan];
  return { plan, months, amount, perMonth: Math.round(amount / months), saving: monthlyAmount * months - amount };
}

/** 通知から取り出した値（private.advisory_stripe の p。数値は秒・円） */
export type AdvisoryChange = { type: string; p: Record<string, string | number | boolean | null> };

const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const isOurs = (meta: Record<string, unknown>) => meta.kind === "advisory" || meta.kind === "ad";

/** サブスクの期間（新しい API の版では items.data[0] に移った。古い形もあれば読む） */
function subscriptionPeriod(o: Record<string, unknown>) {
  const item = obj((Array.isArray(obj(o.items).data) ? (obj(o.items).data as unknown[]) : [])[0]);
  const price = obj(item.price);
  const rec = obj(price.recurring);
  const count = num(rec.interval_count) ?? 1;
  const months = rec.interval === "year" ? count * 12 : rec.interval === "month" ? count : null;
  return {
    start: num(item.current_period_start) ?? num(o.current_period_start),
    end: num(item.current_period_end) ?? num(o.current_period_end),
    months,
    unitAmount: num(price.unit_amount),
  };
}

/**
 * 顧問・広告枠の通知なら取り出した値を返す（ほかの通知は null。従来の決済の処理に回す）
 * - checkout.session.completed / expired: mode = subscription かつ metadata.kind が advisory / ad
 * - customer.subscription.updated / deleted: サブスクの metadata.kind
 * - invoice.paid / invoice.payment_failed: 請求書の親（サブスク）の metadata.kind
 */
export function advisoryChangeFromEvent(event: unknown): AdvisoryChange | null {
  const e = obj(event);
  const type = str(e.type);
  const o = obj(obj(e.data).object);
  if (!type) return null;
  switch (type) {
    case "checkout.session.completed":
    case "checkout.session.expired": {
      const meta = obj(o.metadata);
      if (o.mode !== "subscription" || !isOurs(meta)) return null;
      return {
        type,
        p: {
          kind: type === "checkout.session.completed" ? "checkout_completed" : "checkout_expired",
          contract_id: str(meta.contract_id),
          placement_id: str(meta.placement_id),
          customer: str(o.customer),
          subscription: str(o.subscription),
          session: str(o.id),
          paid: o.payment_status === "paid",
        },
      };
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const meta = obj(o.metadata);
      if (!isOurs(meta)) return null;
      const per = subscriptionPeriod(o);
      return {
        type,
        p: {
          kind: type === "customer.subscription.updated" ? "subscription_updated" : "subscription_deleted",
          contract_id: str(meta.contract_id),
          placement_id: str(meta.placement_id),
          subscription: str(o.id),
          customer: str(o.customer),
          status: str(o.status),
          cancel_at: num(o.cancel_at),
          cancel_at_period_end: o.cancel_at_period_end === true,
          period_start: per.start,
          period_end: per.end,
          interval_months: per.months,
          unit_amount: per.unitAmount,
          reason: str(obj(o.cancellation_details).reason),
        },
      };
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const details = obj(obj(o.parent).subscription_details);
      const meta = Object.keys(obj(details.metadata)).length ? obj(details.metadata) : obj(obj(o.subscription_details).metadata);
      if (!isOurs(meta)) return null;
      const subscription = str(details.subscription) ?? str(o.subscription);
      const line = obj((Array.isArray(obj(o.lines).data) ? (obj(o.lines).data as unknown[]) : [])[0]);
      const period = obj(line.period);
      return {
        type,
        p: {
          kind: type === "invoice.paid" ? "invoice_paid" : "invoice_failed",
          contract_id: str(meta.contract_id),
          placement_id: str(meta.placement_id),
          subscription,
          customer: str(o.customer),
          invoice: str(o.id),
          amount: type === "invoice.paid" ? num(o.amount_paid) : num(o.amount_due),
          attempt_count: num(o.attempt_count) ?? 0,
          period_start: num(period.start) ?? num(o.period_start),
          period_end: num(period.end) ?? num(o.period_end),
        },
      };
    }
    default:
      return null;
  }
}

/** データベースが返す、Stripe に対して行う操作 */
// id は待ち行列（public.advisory_stripe_ops）の行。済んだか失敗したかを返して記録する
export type AdvisoryAction =
  | { id: string; type: "set_cancel_at"; subscription: string; at: number }
  | { id: string; type: "set_trial_end"; subscription: string; at: number }
  | { id: string; type: "cancel_now"; subscription: string };
const OP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseActions(v: unknown): AdvisoryAction[] {
  if (!Array.isArray(v)) return [];
  const out: AdvisoryAction[] = [];
  for (const a of v) {
    const o = obj(a);
    const sub = str(o.subscription);
    const id = str(o.id);
    if (!sub || !/^sub_[A-Za-z0-9_]+$/.test(sub) || !id || !OP_ID.test(id)) continue;
    if (o.type === "set_cancel_at" && typeof o.at === "number" && Number.isInteger(o.at)) out.push({ id, type: "set_cancel_at", subscription: sub, at: o.at });
    if (o.type === "set_trial_end" && typeof o.at === "number" && Number.isInteger(o.at)) out.push({ id, type: "set_trial_end", subscription: sub, at: o.at });
    if (o.type === "cancel_now") out.push({ id, type: "cancel_now", subscription: sub });
  }
  return out;
}

/** 楽譜ページの分野の ID（データベースの check と同じ形） */
export const CATEGORY = /^[a-z0-9-]{1,40}$/;
