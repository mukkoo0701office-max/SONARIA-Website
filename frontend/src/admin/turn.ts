// 案件の「誰の番か」。一覧のバッジはこれ 1 つにする（細かい状態は詳細画面で見せる）
// - mine: 管理人が動く番（新着・未読・未返信・日程調整・入金後の作業など）
// - waiting: 相手（お客さま）の番（見積もりの返事・支払い待ち・納品後の確認）
// - scheduled: 予定が決まっていて、その日を待つだけ（レッスン確定など）
// - done: 完了・取り消し
import type { CaseStatus, ReadState, ReplyState } from "./types";

export type Turn = "mine" | "waiting" | "scheduled" | "done";

export function turnOf(c: { caseStatus: CaseStatus; readState: ReadState; replyState: ReplyState }): Turn {
  if (c.caseStatus === "completed" || c.caseStatus === "cancelled") return "done";
  // 読んでいない・返信していない案件は、状態に関係なく管理人の番
  if (c.readState === "unread" || c.replyState === "unreplied") return "mine";
  if (c.caseStatus === "quoted" || c.caseStatus === "awaiting_payment" || c.caseStatus === "delivered") return "waiting";
  if (c.caseStatus === "booked") return "scheduled";
  // 新規のまま返信した案件は、相手の返事を待つ番（「あなたの番」に残さない。2026-12-21）
  if (c.caseStatus === "new") return "waiting";
  return "mine";
}

/** 並べ順: 管理人の番 → 予定 → 相手待ち → 完了 */
export const turnOrder: Record<Turn, number> = { mine: 0, scheduled: 1, waiting: 2, done: 3 };

/** 予約申請の番。確定して希望日がすべて過ぎたものは完了とみなす */
export function requestTurn(status: string, lastDay: string | null, today: string): Turn {
  if (status === "pending" || status === "unmatched") return "mine";
  if (status === "reschedule") return "waiting";
  if (status === "confirmed") return lastDay && lastDay < today ? "done" : "scheduled";
  return "done";
}
