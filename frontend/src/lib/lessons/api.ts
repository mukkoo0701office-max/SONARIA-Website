// レッスンの公開窓口（Edge Function lesson）への送信。氏名・確認コードが登録と一致しなければ no_match（どちらが違うかは返らない）
import { trackEvent } from "@/lib/analytics";
import { submitEndpoint, supabaseRest } from "@/lib/orders/submit";
import type { ManagedLesson } from "./manage";

export type LessonSendResult = "sent" | "not_connected" | "rate_limited" | "invalid" | "no_dates" | "no_match" | "error";

// 同じ内容の再送（連打・通信エラー後の再試行）は同じ送信 ID にして、サーバー側で 1 件にまとめる
const keys = new Map<string, string>();
function keyFor(body: string): string {
  let k = keys.get(body);
  if (!k) {
    k = crypto.randomUUID();
    keys.set(body, k);
  }
  return k;
}

// 管理画面の「ツアー（体験）」: 公開のフォームを iframe（?tour=1）で開き、送信は親の管理画面に任せる。
// 親がログイン中の管理人の権限で【テスト】として送る（デモでは送らない）。公開のコードに管理画面の処理を持ち込まないための仕組み
export const TOUR_SEND = "sonaria-tour-send";
export const TOUR_RESULT = "sonaria-tour-result";

function inTour(): boolean {
  if (typeof window === "undefined" || window.parent === window) return false;
  // iframe の中でページを移っても（登録の完了 → 予約申請へ など）ツアーのまま。トップのページには効かない（親が自分自身）
  try {
    if (new URLSearchParams(window.location.search).get("tour") === "1") sessionStorage.setItem("sonaria-tour", "1");
    return sessionStorage.getItem("sonaria-tour") === "1";
  } catch {
    return new URLSearchParams(window.location.search).get("tour") === "1";
  }
}

function sendViaTour(payload: Record<string, unknown>): Promise<LessonSendResult> {
  return new Promise((resolve) => {
    const id = crypto.randomUUID();
    const timer = window.setTimeout(() => done("error"), 30_000);
    function done(r: LessonSendResult) {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(r);
    }
    function onMessage(e: MessageEvent) {
      // 同じサイトの親（管理画面）からの返事だけを受け取る
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const d = e.data as { type?: string; id?: string; result?: LessonSendResult };
      if (d?.type === TOUR_RESULT && d.id === id && d.result) done(d.result);
    }
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: TOUR_SEND, id, payload }, window.location.origin);
  });
}

export async function sendLesson(payload: Record<string, unknown>): Promise<LessonSendResult> {
  if (inTour()) return sendViaTour(payload);
  const submit = submitEndpoint();
  const rest = supabaseRest();
  if (!submit || !rest) return "not_connected";
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/lesson"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: rest.key, "Idempotency-Key": keyFor(body) },
      body,
    });
    if (res.ok) {
      // レッスンの登録・予約申請の件数（内容・連絡先は送らない）
      trackEvent("generate_lead", { form: `lesson_${typeof payload.action === "string" ? payload.action : "form"}` });
      return "sent";
    }
    if (res.status === 429) return "rate_limited";
    if (res.status === 400) {
      const j = (await res.json().catch(() => ({}))) as { error?: string; errors?: unknown };
      if (j.error === "no_match") return "no_match";
      // 希望日なしの登録は受付で断る（2026-12-22）。何が足りないかを画面に出すため分けて返す
      return Array.isArray(j.errors) && j.errors.includes("candidates:no_candidates") ? "no_dates" : "invalid";
    }
    return "error";
  } catch {
    return "error";
  }
}

// ── 予約の管理ページ（確定メールのリンク。2026-12-21）────────────────────
// 合言葉は本文で送る（URL に載せない）。解析のイベントは送らない（このページは解析を読み込まない）
export type ManageResult =
  | { kind: "ok"; lesson: ManagedLesson }
  // mailed: お知らせのメールがもう送られたか（送信元が未設定の間は false。古いサーバーは返さないので false として扱う）
  | { kind: "cancelled"; charged: boolean; mailed: boolean }
  | { kind: "already_cancelled"; charged: boolean }
  | { kind: "accepted" }
  | { kind: "moved"; startsAt: string; endsAt: string; mailed: boolean }
  | { kind: "not_found" | "rate_limited" | "invalid" | "error" | "not_connected" | "past" | "too_late" | "slot_taken" | "slot_past" | "offer_closed" };

export async function manageLesson(action: "manage_get" | "manage_cancel" | "manage_change" | "manage_accept", token: string, extra: Record<string, unknown> = {}): Promise<ManageResult> {
  const submit = submitEndpoint();
  const rest = supabaseRest();
  if (!submit || !rest) return { kind: "not_connected" };
  const body = JSON.stringify({ action, token, ...extra });
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/lesson"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: rest.key, "Idempotency-Key": keyFor(body) },
      body,
    });
    const j = (await res.json().catch(() => ({}))) as { status?: string; error?: string; charged?: boolean; lesson?: ManagedLesson; startsAt?: string; endsAt?: string; mailed?: boolean };
    if (res.ok) {
      if (action === "manage_get" && j.lesson) return { kind: "ok", lesson: j.lesson };
      if (j.status === "cancelled") return { kind: "cancelled", charged: j.charged === true, mailed: j.mailed === true };
      if (j.status === "already_cancelled") return { kind: "already_cancelled", charged: j.charged === true };
      if (j.status === "accepted") return { kind: "accepted" };
      if (j.status === "moved" && j.startsAt && j.endsAt) return { kind: "moved", startsAt: j.startsAt, endsAt: j.endsAt, mailed: j.mailed === true };
      return { kind: "error" };
    }
    if (res.status === 404) return { kind: "not_found" };
    if (res.status === 429) return { kind: "rate_limited" };
    if (res.status === 409 && (j.error === "past" || j.error === "too_late" || j.error === "slot_taken" || j.error === "slot_past" || j.error === "offer_closed")) return { kind: j.error };
    if (res.status === 409 && j.error === "already_cancelled") return { kind: "already_cancelled", charged: false };
    if (res.status === 400) return { kind: "invalid" };
    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}
