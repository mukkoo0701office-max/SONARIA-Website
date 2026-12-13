// 申込・依頼・講師登録の送信。送信先は Supabase の受付関数（supabase/functions/submit）。
// Supabase の URL と公開キーが設定されていない間は「未接続」を返し、送信できたように見せない。
// 静的書き出しのため API Routes は使わない。
// 注: NEXT_PUBLIC_* はビルド時に文字列へ置き換わるため、process.env.XXX と直接書く（動的に参照すると置き換わらない）
import { trackEvent } from "@/lib/analytics";
import { trackSales } from "@/lib/salesFunnel";

/** 申込の直後の支払い（サーバーが決める。none なら運営者が確認してから案内する） */
export type NextPayment =
  | { mode: "card"; checkoutUrl: string }
  | { mode: "card_intent"; clientSecret: string; amount: number; currency: "JPY" | "USD" }
  | { mode: "paid" }
  | { mode: "bank_transfer"; amount: number; currency: string; bank: string; payBy: string }
  | { mode: "none" };

export type SubmitResult =
  | { status: "sent"; receipt?: string; payment?: NextPayment }
  | { status: "not_connected" }
  | { status: "error"; message: string };

// https:// が抜けた設定でも動くように補う（GitHub Variables の入力ミス対策）
const RAW_SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const SUPABASE_URL = RAW_SUPABASE_URL && !/^https?:\/\//.test(RAW_SUPABASE_URL) ? `https://${RAW_SUPABASE_URL}` : RAW_SUPABASE_URL;
const PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();

/** Supabase の REST API（公開キーで読める範囲だけ）。未設定なら undefined */
export function supabaseRest(): { url: string; key: string } | undefined {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) return undefined;
  return { url: `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1`, key: PUBLISHABLE_KEY };
}

/** 受付関数の URL。未設定なら undefined（未接続） */
export function submitEndpoint(): string | undefined {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) return undefined;
  return `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/submit`;
}

// 二重送信防止: 同じ内容の再送（通信エラー後の再試行・連打）には同じ送信 ID を使い、サーバー側で 1 件にまとめる
const keys = new Map<string, string>();
function idempotencyKey(body: string): string {
  let key = keys.get(body);
  if (!key) {
    key = crypto.randomUUID();
    keys.set(body, key);
  }
  return key;
}

/** 受付関数の支払いの続きを検査する。移動先は Stripe の決済画面だけを許す（別のサイトへ飛ばさない） */
export function parsePayment(v: unknown): NextPayment {
  if (typeof v !== "object" || v === null) return { mode: "none" };
  const p = v as Record<string, unknown>;
  if (p.mode === "card" && typeof p.checkoutUrl === "string" && /^https:\/\/checkout\.stripe\.com\//.test(p.checkoutUrl)) {
    return { mode: "card", checkoutUrl: p.checkoutUrl };
  }
  // フォーム内のカード入力: Stripe の決済（PaymentIntent）の client_secret
  if (p.mode === "card_intent" && typeof p.clientSecret === "string" && /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(p.clientSecret)
      && Number.isInteger(p.amount) && (p.currency === "JPY" || p.currency === "USD")) {
    return { mode: "card_intent", clientSecret: p.clientSecret, amount: p.amount as number, currency: p.currency };
  }
  if (p.mode === "paid") return { mode: "paid" };
  if (p.mode === "bank_transfer" && typeof p.bank === "string" && p.bank.trim() && Number.isInteger(p.amount) && typeof p.currency === "string") {
    return { mode: "bank_transfer", amount: p.amount as number, currency: p.currency, bank: p.bank, payBy: typeof p.payBy === "string" ? p.payBy : "" };
  }
  return { mode: "none" };
}

async function post(payload: unknown): Promise<SubmitResult> {
  const endpoint = submitEndpoint();
  if (!endpoint) return { status: "not_connected" };
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY, "Idempotency-Key": idempotencyKey(body) },
      body,
    });
    if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
    const data = (await res.json().catch(() => ({}))) as { receipt?: unknown; payment?: unknown };
    // 申込・問い合わせの件数（内容・連絡先は送らない。種類だけ）
    const kind = typeof payload === "object" && payload !== null ? (payload as { kind?: unknown; service?: unknown }).kind ?? (payload as { service?: unknown }).service : undefined;
    trackEvent("generate_lead", { form: typeof kind === "string" ? kind : "form" });
    return { status: "sent", receipt: typeof data.receipt === "string" ? data.receipt : undefined, payment: parsePayment(data.payment) };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "network" };
  }
}

/** 送信完了の本文に受付番号を添える（受付番号がなければ本文のまま） */
export function withReceipt(body: string, result: SubmitResult | null, note: string): string {
  if (result?.status !== "sent" || !result.receipt) return body;
  return `${body} ${note.replace("{receipt}", result.receipt)}`;
}

/** サービスの統合申込（レッスン／運指・運弓／録音） */
export function submitOrder(payload: unknown): Promise<SubmitResult> {
  return post(payload);
}

/** 演奏依頼の見積もり依頼 */
export function submitPerformanceQuote(payload: unknown): Promise<SubmitResult> {
  return post(payload);
}

/** 講師の登録申請（本人確認用の情報は管理人だけが読める） */
export function submitTeacherApplication(payload: unknown): Promise<SubmitResult> {
  return post(payload);
}

/** ホームページ制作の申込の結果。rejected は申込を作らなかった理由（価格の変更・停止中など。409 の応答） */
export type WebOrderSlot = { tier: string; label: string; priceJpy: number; heldUntil: string | null };
export type WebOrderResult =
  | { status: "sent"; receipt?: string; slot?: WebOrderSlot; questions?: { token: string } }
  | { status: "rejected"; reason: "price_changed" | "duplicate_email" | "paused" | "closed" | "rate_limited"; slot?: WebOrderSlot }
  | { status: "not_connected" }
  | { status: "error"; message: string };

function parseSlot(v: unknown): WebOrderSlot | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const s = v as Record<string, unknown>;
  if (typeof s.tier !== "string" || typeof s.label !== "string" || !Number.isInteger(s.priceJpy)) return undefined;
  return { tier: s.tier, label: s.label, priceJpy: s.priceJpy as number, heldUntil: typeof s.heldUntil === "string" ? s.heldUntil : null };
}

/**
 * ホームページ制作の申込（docs/web-business/02 §2.5）。案件の保存と枠の割り当てはサーバーの 1 つの処理で行う。
 * 画面で示した段階・価格とサーバーの段階・価格が違えば、申込は作られず rejected（price_changed・新しい段階と価格）が返る
 */
export async function submitWebOrder(payload: unknown): Promise<WebOrderResult> {
  const endpoint = submitEndpoint();
  if (!endpoint) return { status: "not_connected" };
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY, "Idempotency-Key": idempotencyKey(body) },
      body,
    });
    const data = (await res.json().catch(() => ({}))) as { receipt?: unknown; campaign?: unknown; error?: unknown; questions?: unknown };
    if (res.status === 409 || res.status === 429) {
      const reason = res.status === 429 ? "rate_limited" : data.error;
      if (reason === "price_changed" || reason === "duplicate_email" || reason === "paused" || reason === "closed" || reason === "rate_limited") {
        return { status: "rejected", reason, slot: parseSlot(data.campaign) };
      }
    }
    if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
    trackEvent("generate_lead", { form: "web_order" });
    trackSales("submit", "web");
    const questions = parseQuestions(data.questions);
    return { status: "sent", receipt: typeof data.receipt === "string" ? data.receipt : undefined, slot: parseSlot(data.campaign), ...(questions ? { questions } : {}) };
  } catch (e) {
    return { status: "error", message: e instanceof Error ? e.message : "network" };
  }
}

/** 応答の質問フォームの合言葉（43 字の base64url だけを受け取る。無い応答＝バックエンドが古いときは undefined） */
export function parseQuestions(v: unknown): { token: string } | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const t = (v as Record<string, unknown>).token;
  return typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t) ? { token: t } : undefined;
}

// ── 事前の質問フォーム（supabase/functions/web-questions。docs/web-business/12-questionnaire.md） ──
// 合言葉と回答はログ・解析に送らない（trackEvent を呼ばない）
export type WebQuestionsLoaded = {
  receipt: string;
  answered: boolean;
  answers: Record<string, unknown> | null;
  editable: boolean;
  answeredAt: string | null;
  updatedAt: string | null;
  version: number;
};
export type WebQuestionsError = { status: "invalid_token" | "closed" | "locked" | "rate_limited" | "not_connected" | "error" } | { status: "invalid"; errors: string[] };
export type WebQuestionsLoadResult = ({ status: "ok" } & WebQuestionsLoaded) | WebQuestionsError;
export type WebQuestionsSaveResult = { status: "saved"; answeredAt: string | null; updatedAt: string | null; version: number } | WebQuestionsError;

/** 質問フォームの受け口の URL。未設定なら undefined（未接続） */
export function webQuestionsEndpoint(): string | undefined {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) return undefined;
  return `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/web-questions`;
}

async function callWebQuestions(body: Record<string, unknown>): Promise<{ res: Response; data: Record<string, unknown> } | WebQuestionsError> {
  const endpoint = webQuestionsEndpoint();
  if (!endpoint) return { status: "not_connected" };
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY },
      body: JSON.stringify(body),
      // 合言葉を含む応答をキャッシュに残さない・リファラーを送らない
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    // 受け口がまだ無い（バックエンドを反映する前）ときは「未接続」として扱う
    if (res.status === 404) return { status: "not_connected" };
    if (res.status === 401) return { status: "invalid_token" };
    if (res.status === 410) return { status: "closed" };
    if (res.status === 409) return { status: "locked" };
    if (res.status === 429) return { status: "rate_limited" };
    if (res.status === 400 && data.error === "invalid") return { status: "invalid", errors: Array.isArray(data.errors) ? data.errors.filter((x): x is string => typeof x === "string") : [] };
    if (!res.ok) return { status: "error" };
    return { res, data };
  } catch {
    return { status: "error" };
  }
}

const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);

/** 質問フォームを読む */
export async function loadWebQuestions(token: string): Promise<WebQuestionsLoadResult> {
  const r = await callWebQuestions({ action: "load", token });
  if ("status" in r) return r;
  const d = r.data;
  return {
    status: "ok",
    receipt: typeof d.receipt === "string" ? d.receipt : "",
    answered: d.answered === true,
    answers: typeof d.answers === "object" && d.answers !== null && !Array.isArray(d.answers) ? (d.answers as Record<string, unknown>) : null,
    editable: d.editable === true,
    answeredAt: strOrNull(d.answeredAt),
    updatedAt: strOrNull(d.updatedAt),
    version: typeof d.version === "number" ? d.version : 0,
  };
}

/** 質問フォームを保存する（直すときも同じ） */
export async function saveWebQuestions(token: string, answers: unknown): Promise<WebQuestionsSaveResult> {
  const r = await callWebQuestions({ action: "save", token, answers });
  if ("status" in r) return r;
  const d = r.data;
  return { status: "saved", answeredAt: strOrNull(d.answeredAt), updatedAt: strOrNull(d.updatedAt), version: typeof d.version === "number" ? d.version : 0 };
}

/** 一般のお問い合わせ（申し込み・購入ではない。料金・支払いの処理は行わない） */
export function submitContact(payload: unknown): Promise<SubmitResult> {
  return post(payload);
}
