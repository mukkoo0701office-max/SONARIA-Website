// 管理画面の配色（グラフ・状態）。色の値はここだけで管理する。
// グラフのカテゴリ色は 8 色の固定順（色覚の違いでも隣同士を見分けられることを検証済み。scripts は dataviz の validate_palette.js）。
// 白地とのコントラストが 3:1 に届かない色があるため、グラフには必ず凡例と「表で見る」を付ける。
// 文字色には使わない（文字は ink / muted）。サイトのゴールドは白地の文字に使わない（CLAUDE.md）

import type { CalendarEventKind, CaseStatus, RevenueCategory, TeacherApplicationStatus } from "./types";

export const chartPalette = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"] as const;

/** 1 系列のグラフはサイトの深い青（globals.css の --color-navy と同じ値） */
export const chartPrimary = "#1f4e79";
/** 「アクセス」の折れ線の 2 本目（PV）。主役の訪問者より一段薄い青。白地で 3.2:1 */
export const chartSoft = "#6e93b4";
export const chartSecondary = "#257de0";
export const chartGrid = "#e4eaf1";
export const chartAxis = "#4a5a6a";

export const revenueColor: Record<RevenueCategory, string> = {
  adsense: chartPalette[0],
  amazon: chartPalette[1],
  recording: chartPalette[2],
  performance: chartPalette[3],
  lesson: chartPalette[4],
  donation: chartPalette[5],
  digital: chartPalette[6],
  other: chartPalette[7],
};

// カレンダーの色は 4 つのまとまりだけにする（2026-12-01 運営者の要望で整理。以前は種類ごとに 7 色）。
// レッスン＝深い青（希望は点線の枠）／依頼の予定（演奏・録音）＝緑／締切（納品・支払い）＝橙／その他＝灰。期限切れは赤の背景で別に示す。
// どれも白地で 3:1 以上（線・印に使う。文字色には使わない）
export type CalendarGroup = "lesson" | "wish" | "work" | "deadline" | "other";
export const calendarGroups: readonly CalendarGroup[] = ["lesson", "wish", "work", "deadline"];
export const calendarGroupOf: Record<CalendarEventKind, CalendarGroup> = {
  lesson: "lesson",
  lesson_wish: "wish",
  performance: "work",
  recording: "work",
  delivery_due: "deadline",
  payment_due: "deadline",
  other: "other",
};
export const calendarGroupColor: Record<CalendarGroup, string> = {
  lesson: "#1f4e79",
  wish: "#1f4e79",
  work: "#0f766e",
  deadline: "#b45309",
  other: "#4a5a6a",
};
export const calendarColor: Record<CalendarEventKind, string> = Object.fromEntries(
  (Object.keys(calendarGroupOf) as CalendarEventKind[]).map((k) => [k, calendarGroupColor[calendarGroupOf[k]]]),
) as Record<CalendarEventKind, string>;

// 状態のバッジ（色だけでなく文字で状態を示す。Tailwind のクラスは直書き）
export type Tone = "neutral" | "info" | "good" | "warn" | "danger" | "navy";
export const toneClass: Record<Tone, string> = {
  neutral: "border-line bg-paper text-ink",
  info: "border-[#9dc8f7] bg-[#eef5fd] text-[#0e3d7e]",
  good: "border-[#9fd9a9] bg-[#eefaf0] text-[#0b5a18]",
  warn: "border-[#f5cf7a] bg-[#fff8e6] text-[#6b4a00]",
  danger: "border-[#f2a7a7] bg-[#fdeeee] text-[#8a1c1c]",
  navy: "border-navy bg-navy text-white",
};

export const caseTone: Record<CaseStatus, Tone> = {
  new: "info",
  scheduling: "warn",
  quoted: "warn",
  awaiting_payment: "warn",
  paid: "good",
  booked: "good",
  in_progress: "info",
  delivered: "good",
  completed: "neutral",
  cancelled: "neutral",
};

export const teacherTone: Record<TeacherApplicationStatus, Tone> = {
  submitted: "info",
  under_review: "warn",
  changes_requested: "warn",
  approved: "good",
  published: "navy",
  unpublished: "neutral",
  rejected: "danger",
};
