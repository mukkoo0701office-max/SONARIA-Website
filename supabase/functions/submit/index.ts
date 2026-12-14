// 申し込み・依頼・講師登録・一般のお問い合わせ・ホームページ制作の申込の受付（公開エンドポイント）
// - サイトの Origin だけを受け付ける（ALLOWED_ORIGINS）
// - 入力を検証し、private.accept_submission で保存する（送信回数制限・二重送信防止はデータベース側）
// - データベースへはランタイムが自動で渡す SUPABASE_DB_URL で接続する（API キーをコードや GitHub に置かない）
import postgres from "npm:postgres@3.4.5";
import { dispatchAdminNotifications } from "../_shared/adminNotify.ts";
import { isAllowedOrigin, MAX_BODY_BYTES, UUID, validateSubmission, type Accepted } from "../_shared/validate.ts";
import { attachedFiles, FILE_BUCKET } from "../_shared/files.ts";
import { createIntent, readiness, retrieveIntent, type PreparedCard } from "../_shared/checkout.ts";
import { isTestRequest, TEST_MAX_PER_HOUR } from "../_shared/testToken.ts";
import { PHOTO_UPLOAD_BUCKET } from "../_shared/teacher.ts";
import { hashQuestionsToken, newQuestionsToken } from "../_shared/webQuestions.ts";
import { inBackground, runTeacherChecks, withTimeout } from "../_shared/teacherCheck.ts";
import { computeQuote, currencyOf, quoteInputFromPayload, regionFromPayload, type PriceRow, type Region } from "../_shared/pricing.ts";

// 既定の許可 Origin（プレビュー）。本番ドメインが決まったら Secrets の ALLOWED_ORIGINS で追加する
const DEFAULT_ORIGINS = ["https://mukkoo0701office-max.github.io"];
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
const origins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
const maxPerHour = Number(Deno.env.get("RATE_LIMIT_PER_HOUR") ?? "10") || 10;

// 管理画面のサイト（テスト送信の応答に管理画面のリンクを返す）。管理人への通知は _shared/adminNotify.ts
const adminSiteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");

const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;

// アクセス元の国（前段のプロキシが付ける場合だけ。付かなければ null）。VPN などで誤るので参考値として保存するだけ
// 要検証: Supabase の Edge Functions に国のヘッダーが付くかは公式に保証されていない（docs/payments/PAYMENTS_DESIGN.md）
function detectCountry(req: Request): string | null {
  for (const h of ["cf-ipcountry", "x-country-code", "x-vercel-ip-country", "x-geo-country"]) {
    const v = (req.headers.get(h) ?? "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(v) && v !== "XX" && v !== "T1") return v;
  }
  return null;
}

/** 日本時間の今日（料金マスタの有効開始日と比べる） */
function todayTokyo(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
}

// 受付時の金額をサーバーで計算して保存する（画面の概算は参考値）。運指・運弓と録音はこの計算で自動確定し、支払いへ進む（startPayment）。
// 失敗しても受付は成立している（保存済み）ので、エラーは記録だけにする
async function saveServerQuote(receipt: string, payload: unknown, detected: string | null): Promise<void> {
  if (!sql) return;
  try {
    // 注: postgres.js は「::jsonb」だけだと文字列を JSON の文字列値として保存するため、text を経由して変換する
    const input = quoteInputFromPayload(payload);
    // 地域は自動判定（2026-11-29 運営者決定: 利用者が選ぶ欄は置かない）。
    // サーバーで判定できたアクセス元の国を優先し、無ければ端末のタイムゾーンからの推定、どちらも無ければ未確定（通貨を決めない）。
    // どちらも誤りうる（VPN・旅行）。誤っていた場合は管理人が返金・再請求で対応する
    const region: Region | null = detected ? (detected === "JP" ? "jp" : "intl") : regionFromPayload(payload);
    const p = (typeof payload === "object" && payload !== null ? payload : {}) as Record<string, unknown>;
    // 銀行振込は日本のみ（日本以外はカードに寄せる）
    const method = p.paymentMethod === "bank_transfer" && region === "jp" ? "bank_transfer" : p.paymentMethod === "card" || p.paymentMethod === "bank_transfer" ? "card" : null;
    let quote: unknown = null;
    if (input && region) {
      const rows = (await sql`select service, item, mode, jpy, usd_cents, to_char(effective_from, 'YYYY-MM-DD') as effective_from, active from public.price_items where service = ${input.service}`) as unknown as PriceRow[];
      quote = { ...computeQuote(input, rows, region, todayTokyo()), computedAt: new Date().toISOString() };
    }
    await sql`
      update public.submissions set
        region = ${region}, region_detected = ${detected}, currency = ${region ? currencyOf(region) : null},
        payment_method = ${method}, server_quote = ${quote === null ? null : JSON.stringify(quote)}::text::jsonb
      where receipt_no = ${receipt} and server_quote is null and region is null`;
  } catch (e) {
    console.error("server quote failed", e instanceof Error ? e.message : "unknown");
  }
}

// 振込の期限（日数）。申込完了の画面とデータベースに同じ日付を出す
const BANK_PAY_DAYS = 7;

/** お客さんに返す支払いの続き。none なら従来どおり（管理人が確認して案内する） */
type NextPayment =
  | { mode: "card"; checkoutUrl: string } // 以前の流れで作った決済画面（再送のときだけ）
  | { mode: "card_intent"; clientSecret: string; amount: number; currency: string }
  | { mode: "paid" }
  | { mode: "bank_transfer"; amount: number; currency: string; bank: string; payBy: string }
  | { mode: "none" };

// 申込の直後の支払い（2026-11-29 運営者決定。docs/payments/PAYMENTS_DESIGN.md「10」「11」「12」）
// 金額が計算できた運指・運弓／録音だけ自動で確定する。
// - カード: 決済（PaymentIntent）を作り、フォームのカード入力欄（Stripe.js）がその場で確定する。別の画面へは移動しない
// - 銀行振込: 完了画面に振込先を出す
// どこかで失敗しても受付は成立している。お客さんの画面には「お支払いは未完了」と出し、原因は決済の記録に残す
async function startPayment(receipt: string): Promise<NextPayment> {
  if (!sql) return { mode: "none" };
  try {
    const m = (await sql`select payment_method from public.submissions where receipt_no = ${receipt}`)[0] as { payment_method: string | null } | undefined;
    const method = m?.payment_method ?? null;
    if (method !== "card" && method !== "bank_transfer") return { mode: "none" };
    // カードは鍵（秘密鍵・公開可能キー）がそろい、本番の鍵が承認なしに使われないときだけ（payment-config と同じ判定）
    if (method === "card" && !readiness().ok) return { mode: "none" };
    const p = ((await sql`select private.prepare_payment_at_submit(${receipt}, ${method}, ${BANK_PAY_DAYS}::int) as p`)[0] as { p: Record<string, unknown> }).p;
    if (p.mode === "bank_transfer") {
      return { mode: "bank_transfer", amount: Number(p.amount), currency: String(p.currency), bank: String(p.bank), payBy: String(p.pay_by) };
    }
    if (p.mode !== "card") return { mode: "none" };
    const card = p as unknown as PreparedCard;
    const it = await createIntent(card);
    if (!it.ok) {
      await sql`select private.cancel_auto_payment(${card.payment_id}::uuid, ${it.error})`.catch(() => {});
      return { mode: "none" };
    }
    await sql`select private.attach_intent(${card.payment_id}::uuid, ${it.intent})`;
    return { mode: "card_intent", clientSecret: it.clientSecret, amount: card.amount, currency: card.currency };
  } catch (e) {
    console.error("start payment failed", e instanceof Error ? e.message : "unknown");
    return { mode: "none" };
  }
}

/** 同じ申込の再送（通信の再試行）: 前回作った支払いの続きを返す */
async function existingPayment(receipt: string): Promise<NextPayment> {
  if (!sql) return { mode: "none" };
  try {
    const p = ((await sql`select private.payment_for_receipt(${receipt}) as p`)[0] as { p: Record<string, unknown> }).p;
    if (p.mode === "card" && typeof p.checkout_url === "string") return { mode: "card", checkoutUrl: p.checkout_url };
    if (p.mode === "paid") return { mode: "paid" };
    if (p.mode === "card_intent" && typeof p.intent === "string") {
      const it = await retrieveIntent(p.intent);
      if (it?.status === "succeeded" || it?.status === "processing") return { mode: "paid" };
      if (it && ["requires_payment_method", "requires_confirmation", "requires_action"].includes(it.status)) {
        return { mode: "card_intent", clientSecret: it.clientSecret, amount: Number(p.amount), currency: String(p.currency) };
      }
    }
    if (p.mode === "bank_transfer" && typeof p.bank === "string") {
      return { mode: "bank_transfer", amount: Number(p.amount), currency: String(p.currency), bank: p.bank, payBy: String(p.pay_by ?? "") };
    }
  } catch (e) {
    console.error("existing payment failed", e instanceof Error ? e.message : "unknown");
  }
  return { mode: "none" };
}

// ホームページ制作の申込（kind = "web_order"）: 案件の保存と枠の割り当てを 1 つのデータベース関数で行う
// （docs/web-business/02-pricing-campaign.md §2.5）。画面の段階・価格とサーバーの段階・価格が違えば申込を作らない。
// 支払いはヒアリングのあと（管理人が範囲を確認してから決済リンクを作る）。ここでは決済を始めない
type WebOrderResult = { result: string; receipt_no?: string; tier?: string; label_ja?: string; price_jpy?: number; held_until?: string | null };

// 事前の質問フォームの合言葉（docs/web-business/12-questionnaire.md・決定 0018）。
// 申込の完了画面と、管理人が送る最初の連絡メールに「その人だけが開けるリンク」として載せる。データベースにはハッシュだけを保存する。
// - accepted: 新しく作る
// - duplicate（同じ送信 ID の再送）: 申込から 1 時間以内なら作り直して返す（前の応答が届かなかった場合の救済）[提案]。
//   作り直しても直前の合言葉は使える（データベースが直前の 1 つまで残す）。1 時間を過ぎた再送には返さない（管理人が出し直す）
// 失敗しても申込は成立している。合言葉を返さないだけ（管理人が管理画面から出し直せる）
const QUESTIONS_REISSUE_WINDOW = "1 hour";

async function issueQuestions(receipt: string | undefined, fresh: boolean): Promise<{ token: string } | undefined> {
  if (!sql || !receipt) return undefined;
  try {
    const row = (await sql`
      select id, created_at > now() - ${QUESTIONS_REISSUE_WINDOW}::interval as recent
      from public.submissions where receipt_no = ${receipt} and kind = 'web_order'`)[0] as { id: string; recent: boolean } | undefined;
    if (!row || (!fresh && !row.recent)) return undefined;
    const token = newQuestionsToken();
    const hash = await hashQuestionsToken(token);
    const r = ((await sql`select private.web_questions_issue(${row.id}::uuid, ${hash}) as r`)[0] as { r: string }).r;
    return r === "issued" ? { token } : undefined;
  } catch (e) {
    // 合言葉はログに出さない
    console.error("web questions issue failed", e instanceof Error ? e.name : "unknown");
    return undefined;
  }
}

async function acceptWebOrder(
  ip: string, key: string, name: string, email: string, payload: Record<string, unknown>, campaign: { tier: string; priceJpy: number },
  testing: boolean, origin: string | null,
): Promise<Response> {
  if (!sql) return json(503, { error: "not_configured" }, origin);
  const rows = await sql`
    select private.accept_web_order(
      ${ip}, ${key}::uuid, ${name}, ${email}, ${JSON.stringify(payload)}::text::jsonb,
      ${testing ? TEST_MAX_PER_HOUR : maxPerHour}::int, ${campaign.tier}, ${campaign.priceJpy}::int, ${testing}::boolean
    ) as r`;
  const r = (rows[0] as { r: WebOrderResult } | undefined)?.r;
  if (!r) return json(500, { error: "server_error" }, origin);
  const slot = r.tier && r.price_jpy != null ? { tier: r.tier, label: r.label_ja ?? "", priceJpy: r.price_jpy, heldUntil: r.held_until ?? null } : undefined;
  switch (r.result) {
    case "accepted": {
      let test: Record<string, unknown> | undefined;
      if (testing) test = ((await sql`select private.mark_test(${key}::uuid) as t`)[0] as { t: Record<string, unknown> }).t;
      await dispatchAdminNotifications(sql as never);
      const sid = test && typeof test.submission_id === "string" ? test.submission_id : null;
      if (test && sid) test = { ...test, adminUrl: `${adminSiteUrl}/admin/inquiries/detail/?id=${sid}` };
      const questions = await issueQuestions(r.receipt_no, true);
      return json(200, { status: "accepted", receipt: r.receipt_no, campaign: slot, payment: { mode: "none" }, ...(questions ? { questions } : {}), ...(test ? { test } : {}) }, origin);
    }
    case "duplicate": {
      const questions = await issueQuestions(r.receipt_no, false);
      return json(200, { status: "duplicate", receipt: r.receipt_no, campaign: slot, payment: { mode: "none" }, ...(questions ? { questions } : {}) }, origin);
    }
    case "rate_limited":
      return json(429, { error: "rate_limited" }, origin);
    // 申込は作っていない（409）。画面は内容を見直してもらう
    case "price_changed":
      return json(409, { error: "price_changed", campaign: slot }, origin);
    case "paused":
    case "closed":
    case "duplicate_email":
      return json(409, { error: r.result }, origin);
    default:
      return json(500, { error: "server_error" }, origin);
  }
}

// 講師のデータを作り、AI の確認を応答のあとに始める（最長 50 秒。終わらなければ毎時の定期処理 teacher-check が続きを行う）
async function createTeacher(receipt: string, t: NonNullable<Accepted["teacher"]>): Promise<void> {
  if (!sql) return;
  try {
    const r = ((await sql`select private.teacher_from_submission(${receipt}, ${JSON.stringify(t.public)}::text::jsonb, ${t.phone}, ${t.photo}) as r`)[0] as { r: { result: string; id?: string } }).r;
    if (r.result === "created" && r.id) inBackground(withTimeout(runTeacherChecks(sql as never, { id: r.id, limit: 1, budgetMs: 45000 }), 50000));
  } catch (e) {
    // 申請の受付は成立している。講師のデータは管理画面から確認できるよう、ログだけ残す（入力内容は出さない）
    console.error("teacher create failed", e instanceof Error ? e.message : "unknown");
  }
}

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info, idempotency-key, x-sonaria-test",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (isAllowedOrigin(origin, origins)) h["Access-Control-Allow-Origin"] = origin as string;
  return h;
}

function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) },
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin, origins)) return json(403, { error: "origin_not_allowed" }, origin);
  if (!sql) return json(503, { error: "not_configured" }, origin);

  const key = req.headers.get("idempotency-key") ?? "";
  // テストの送信（合言葉が一致したときだけ）
  const testing = isTestRequest(req);
  if (!UUID.test(key)) return json(400, { error: "invalid", errors: ["idempotency-key: uuid required"] }, origin);

  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return json(413, { error: "too_large" }, origin);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "invalid", errors: ["body: json required"] }, origin);
  }

  const v = validateSubmission(body);
  if (!v.ok) return json(400, { error: "invalid", errors: v.errors }, origin);

  // 送信元 IP（Supabase のゲートウェイが付ける）。保存するのはソルト付きハッシュだけ
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";

  // 添付の楽譜 PDF（運指・運弓）: 形を検査し、実際にアップロード済みであることをデータベースで確かめる
  const attached = attachedFiles(v.payload);
  if (!attached.ok) return json(400, { error: "invalid", errors: [attached.error] }, origin);

  try {
    if (v.kind === "web_order") {
      if (!v.campaign) return json(400, { error: "invalid", errors: ["campaign: required"] }, origin);
      return await acceptWebOrder(ip, key, v.name, v.email, v.payload, v.campaign, testing, origin);
    }
    // 講師登録（決定 0014）: 写真が実際にアップロード済みか確かめ、電話番号は申請の記録（payload）に残さず講師のデータだけに入れる
    if (v.kind === "teacher_application" && v.teacher) {
      if (v.teacher.photo) {
        const found = await sql`select 1 from storage.objects where bucket_id = ${PHOTO_UPLOAD_BUCKET} and name = ${v.teacher.photo}`;
        if (found.length !== 1) return json(400, { error: "invalid", errors: ["photo: not uploaded"] }, origin);
      }
      const priv = v.payload.private as Record<string, unknown>;
      v.payload.private = { legalName: priv.legalName, email: priv.email };
      v.payload.public = v.teacher.public;
    }
    if (attached.files.length) {
      const paths = attached.files.map((f) => f.path);
      const found = await sql`select name from storage.objects where bucket_id = ${FILE_BUCKET} and name = any(${sql.array(paths)})`;
      if (found.length !== paths.length) return json(400, { error: "invalid", errors: ["files: not uploaded"] }, origin);
      // 検査した形に置き換えて保存する（名前・大きさの長さをそろえる）
      (v.payload.bowing as Record<string, unknown>).files = attached.files;
    }
    // 注: postgres.js は「文字列::jsonb」を JSON の文字列値として保存してしまうため、text を経由して変換する（server_quote と同じ）
    const rows = await sql`
      select result, receipt_no from private.accept_submission(
        ${ip}, ${key}::uuid, ${v.kind}, ${v.locale}, ${v.name}, ${v.email},
        ${JSON.stringify(v.payload)}::text::jsonb, ${v.estimate}::int, ${testing ? TEST_MAX_PER_HOUR : maxPerHour}::int
      )`;
    const r = rows[0] as { result: string; receipt_no: string | null } | undefined;
    if (!r) return json(500, { error: "server_error" }, origin);
    if (r.result === "rate_limited") return json(429, { error: "rate_limited" }, origin);
    // 新規の受付だけ通知する（同じ送信の再送＝duplicate では送らない）
    let payment: NextPayment = { mode: "none" };
    let test: Record<string, unknown> | undefined;
    if (r.result === "accepted" && r.receipt_no) {
      // テストの送信: 先に印を付ける（通知・支払いの記録もテストの案件として残る）
      if (testing) test = ((await sql`select private.mark_test(${key}::uuid) as t`)[0] as { t: Record<string, unknown> }).t;
      if (v.kind === "teacher_application" && v.teacher) await createTeacher(r.receipt_no, v.teacher);
      // 一般のお問い合わせ・講師登録は申し込みではないので、金額の計算・地域の判定・支払いをしない
      if (v.kind !== "contact" && v.kind !== "teacher_application") {
        await saveServerQuote(r.receipt_no, v.payload, detectCountry(req));
        payment = await startPayment(r.receipt_no);
      }
      const sid = ((await sql`select id from public.submissions where receipt_no = ${r.receipt_no}`)[0] as { id: string } | undefined)?.id ?? null;
      // 管理人への通知（データベースのトリガーが送り出し口に入れた分を送る。テストの印は mark_test のあとに写る）
      await dispatchAdminNotifications(sql as never);
      if (test && sid) test = { ...test, adminUrl: `${adminSiteUrl}/admin/inquiries/detail/?id=${sid}` };
    } else if (r.result === "duplicate" && r.receipt_no) {
      // 講師登録の再送: 前回の送信で講師のデータを作れていなければ作る（作れていれば何もしない）
      if (v.kind === "teacher_application" && v.teacher) await createTeacher(r.receipt_no, v.teacher);
      payment = await existingPayment(r.receipt_no);
    }
    // テストの送信にだけ、管理画面のリンクを返す（一般の送信には返さない）
    return json(200, { status: r.result, receipt: r.receipt_no, payment, ...(test ? { test } : {}) }, origin);
  } catch (e) {
    // 入力内容（個人情報）はログに出さない
    console.error("accept_submission failed", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "server_error" }, origin);
  }
});
