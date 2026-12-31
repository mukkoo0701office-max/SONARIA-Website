// 月ごとの収益（決定 0042）の読み書きの窓口。数え方はデータベース（private.revenue_rows）が正本で、画面では足し算だけをする
import type { RevenueData, RevenueEntryInput } from "../types";

export interface RevenueRepo {
  get(): Promise<RevenueData>;
  /** レッスンの収益の額（null で自動に戻す）と入金日（null で記録なし） */
  setLesson(bookingId: string, amount: number | null, paidOn: string | null): Promise<void>;
  /** 月謝の額（null で契約の額に戻す）と入金日。month は YYYY-MM */
  setMonthly(studentId: string, month: string, amount: number | null, paidOn: string | null): Promise<void>;
  /** 手で足す（id が null）・直す。key は二重に足さないための送信 ID */
  saveEntry(id: string | null, key: string, input: RevenueEntryInput): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  /** その月（YYYY-MM）の未記録をまとめて入金済みにする */
  markMonthPaid(month: string): Promise<void>;
  /** 日が決まらないまま過ぎた申請を、実施済みのレッスンとして記録する（生徒へのメールは送らない） */
  recordLesson(requestId: string, day: string, amount: number, paidOn: string | null): Promise<void>;
}
