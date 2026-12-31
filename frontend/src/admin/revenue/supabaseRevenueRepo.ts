// 月ごとの収益（本番の接続）。読み書きとも管理人用の関数（supabase/migrations/20270101000049_monthly_revenue.sql）を呼ぶ
import { rest } from "../supabase/client";
import type { RevenueData, RevenueRow } from "../types";
import type { RevenueRepo } from "./repo";

type RowDb = { source: RevenueRow["source"]; ref: string; day: string; category: RevenueRow["category"]; title: string; amount: number; currency: RevenueRow["currency"]; paid: boolean; paid_on: string | null; paid_by: RevenueRow["paidBy"]; note: RevenueRow["note"]; auto_amount: number | null; link_id: string | null };
type DataDb = { today: string; upcoming: number; rows: RowDb[]; waiting: { request_id: string; name: string; days: string[]; suggested: number | null; monthly: boolean }[] };

const call = <T,>(fn: string, body: Record<string, unknown> = {}) => rest<T>(`rpc/${fn}`, { method: "POST", body });

export function createSupabaseRevenueRepo(): RevenueRepo {
  return {
    async get(): Promise<RevenueData> {
      const d = await call<DataDb>("admin_revenue");
      return {
        today: d.today,
        upcoming: d.upcoming,
        rows: d.rows.map((r) => ({ source: r.source, ref: r.ref, day: r.day, category: r.category, title: r.title, amount: r.amount, currency: r.currency, paid: r.paid, paidOn: r.paid_on, paidBy: r.paid_by, note: r.note, autoAmount: r.auto_amount, linkId: r.link_id })),
        waiting: d.waiting.map((w) => ({ requestId: w.request_id, name: w.name, days: w.days, suggested: w.suggested, monthly: w.monthly })),
      };
    },
    async setLesson(bookingId, amount, paidOn) {
      await call("admin_revenue_set_lesson", { p_booking: bookingId, p_amount: amount, p_paid_on: paidOn });
    },
    async setMonthly(studentId, month, amount, paidOn) {
      await call("admin_revenue_set_monthly", { p_student: studentId, p_month: `${month}-01`, p_amount: amount, p_paid_on: paidOn });
    },
    async saveEntry(id, key, v) {
      await call("admin_revenue_save_entry", { p_id: id, p_key: key, p_day: v.day, p_category: v.category, p_title: v.title, p_amount: v.amount, p_paid_on: v.paidOn });
    },
    async deleteEntry(id) {
      await call("admin_revenue_delete_entry", { p_id: id });
    },
    async markMonthPaid(month) {
      await call("admin_revenue_mark_month_paid", { p_month: `${month}-01` });
    },
    async recordLesson(requestId, day, amount, paidOn) {
      await call("admin_revenue_record_lesson", { p_request: requestId, p_day: day, p_amount: amount, p_paid_on: paidOn });
    },
  };
}
