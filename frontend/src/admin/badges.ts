// 画面のバッジ（未対応の件数）。ホームの「やること」と同じ一覧から数える（数え方を 1 か所に）
// バッジが無い状態 = 対応がたまっていない状態
import type { NextAction } from "./types";

export type BadgeCounts = { dashboard: number; inquiries: number; calendar: number; students: number; teachers: number; advisory: number; reactions: number; more: number; urgent: number };

// 案件の一覧で対応するもの（講師登録は「講師」の画面で）
const CASE_CODES = new Set(["submission_new", "submission_paid", "payment_disputed", "payment_overdue", "delivery_due_soon", "lesson_request_new", "lesson_request_unmatched", "student_new", "student_mail_manual", "lesson_offer_waiting", "web_questions_answered", "web_questions_reminder", "web_bank_notice", "web_start_work"]);

type Item = Pick<NextAction, "code" | "urgent"> & { ref?: string | null };
/** 1 行が何件分か。楽譜のコメントだけは、何件あっても 1 行にまとめて件数を ref に入れてくる（「楽譜の反応」の確認待ちの数と合わせる） */
const size = (a: Item) => (a.code === "score_comment_waiting" ? Number(a.ref) || 1 : 1);

export function countBadges(list: Item[]): BadgeCounts {
  const n = (f: (a: Item) => boolean) => list.filter(f).reduce((sum, a) => sum + size(a), 0);
  const students = n((a) => a.code === "student_new");
  const teachers = n((a) => a.code === "teacher_new");
  // 広告の確認待ち（顧問・広告枠の画面）。これまでどこにも数えておらず、ホームの合計とずれていた（2026-12-21）
  const advisory = n((a) => a.code === "ad_review_waiting");
  const reactions = n((a) => a.code === "score_comment_waiting");
  return {
    dashboard: n(() => true),
    inquiries: n((a) => CASE_CODES.has(a.code)),
    // カレンダーで確定できる【希望】（照合できた予約申請）
    calendar: n((a) => a.code === "lesson_request_new"),
    students,
    teachers,
    advisory,
    reactions,
    // 「その他」に入っている画面の合計（生徒はスマホの上のタブに出したので含めない。2026-12-21）
    more: teachers + advisory + reactions,
    urgent: list.filter((a) => a.urgent).length,
  };
}

export const badgeText = (n: number) => (n > 99 ? "99+" : String(n));
