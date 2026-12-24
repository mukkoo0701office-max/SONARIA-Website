// 予約の管理ページ（/lessons/manage/?t=<合言葉>。2026-12-21）の、合言葉の読み取りと確認用の見本。
// 純粋な関数とデータだけを置く（Node の単体テストから直接読む）

/** 合言葉の形（UUID）。サーバー（supabase/functions/_shared/lesson.ts の MANAGE_TOKEN）と同じ */
export const manageTokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** URL のクエリ（?t=…）から合言葉を読む。無ければ null、形が違えば "bad" */
export function readManageToken(search: string): string | "bad" | null {
  const raw = new URLSearchParams(search.startsWith("?") ? search : `?${search}`).get("t");
  if (raw === null) return null;
  return manageTokenPattern.test(raw) ? raw.toLowerCase() : "bad";
}

/** レッスンの状態（サーバーの private.lesson_manage_get と同じ） */
export type ManageState = "booked" | "cancelled" | "past" | "replaced";
/** 管理人からの日程変更の提案の候補（2026-12-24）。state: open＝選べる／taken＝ほかの予定が入った／past＝時刻を過ぎた */
export type OfferedOption = { id: string; rank: number; startsAt: string; endsAt: string; state: "open" | "taken" | "past" };
export type ManagedLesson = {
  state: ManageState;
  startsAt: string;
  endsAt: string;
  minutes: number;
  name: string;
  instrument: string;
  locale: "ja" | "en";
  /** 日本時間でレッスンの日になっている（当日。変更はできず、取り消しはキャンセル料あり） */
  lessonDay: boolean;
  charged: boolean;
  /** 日程の変更の依頼が回答待ち */
  changePending: boolean;
  /** 返事待ちの日程変更の提案（候補は第1候補から順）。無ければ null。
   *  下の 3 つは、画面が先に公開されてサーバーがまだ古い間は届かないので、無いものとして扱う */
  offer?: { message: string; options: OfferedOption[] } | null;
  /** 提案が取り下げられた */
  offerWithdrawn?: boolean;
  /** 管理人からの提案が効いている間は、当日でも取り消しは料金なし・希望日の出し直しもできる */
  cancelFree?: boolean;
};

/** 確認用ビルドの見本（?t=demo など）。本番のビルドでは使わない */
export const manageDemoKeys = ["demo", "demo-today", "demo-pending", "demo-cancelled", "demo-past", "demo-replaced", "demo-offer", "demo-withdrawn"] as const;
export type ManageDemoKey = (typeof manageDemoKeys)[number];
export function readManageDemoKey(search: string): ManageDemoKey | null {
  const raw = new URLSearchParams(search.startsWith("?") ? search : `?${search}`).get("t");
  return raw && (manageDemoKeys as readonly string[]).includes(raw) ? (raw as ManageDemoKey) : null;
}

/** 見本のレッスン（架空の生徒。日時は今日から数えた日の 15:00〜16:00 日本時間） */
export function manageDemoLesson(key: ManageDemoKey, now: Date = new Date()): ManagedLesson {
  const days = key === "demo-today" ? 0 : key === "demo-past" ? -3 : 5;
  const day = new Date(now.getTime() + 9 * 3600e3 + days * 86400e3).toISOString().slice(0, 10);
  const startsAt = new Date(`${day}T15:00:00+09:00`).toISOString();
  const endsAt = new Date(`${day}T16:00:00+09:00`).toISOString();
  const state: ManageState = key === "demo-cancelled" ? "cancelled" : key === "demo-past" ? "past" : key === "demo-replaced" ? "replaced" : "booked";
  const option = (rank: number, n: number, hm: string, st: OfferedOption["state"] = "open"): OfferedOption => {
    const d = new Date(now.getTime() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
    const s = new Date(`${d}T${hm}:00+09:00`);
    return { id: `demo-option-${rank}`, rank, startsAt: s.toISOString(), endsAt: new Date(s.getTime() + 3600e3).toISOString(), state: st };
  };
  const offer = key === "demo-offer" ? { message: "急な本番が入ってしまいました。ご都合はいかがでしょうか。", options: [option(1, 6, "15:00"), option(2, 6, "18:00"), option(3, 8, "14:00", "taken"), option(4, 9, "11:00")] } : null;
  return { state, startsAt, endsAt, minutes: 60, name: "デモ 花子", instrument: "violin", locale: "ja", lessonDay: key === "demo-today", charged: false, changePending: key === "demo-pending", offer, offerWithdrawn: key === "demo-withdrawn", cancelFree: !!offer };
}
