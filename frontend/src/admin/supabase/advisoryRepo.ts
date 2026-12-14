// Web・AI 顧問と広告枠の、管理画面のデータの窓口（Supabase）。画面は AdminRepository を通して使う
// - 読み取り: 表（RLS で管理人だけ）と管理人用の関数（admin_advisory_list・admin_advisory_detail・admin_ad_stats）
// - 書き込み: 管理人用の関数（料金・設定・広告の中身）と、Stripe を伴う操作（広告枠だけの申込の合格・不合格を含む）は Edge Function advisory-admin
//   （払い方の変更・広告枠だけの申込の不合格 ad_reject・月の終わりで止める ad_cancel_period_end。決定 0019）
// 設計: docs/payments/ADVISORY_DESIGN.md
import type { AdminRepository } from "../repository";
import type {
  AdPlacement, AdPrice, AdStats, AdvisoryCancelReason, AdvisoryConfig, AdvisoryContract, AdvisoryDetail, AdvisoryPlan, AdvisoryPrice, AdvisoryService, AdvisoryStatus, SupportPrice,
} from "../types";
import { callFunction, rest, SupabaseError, uploadPublicFile } from "./client";

type AdvisoryPart = Pick<
  AdminRepository,
  | "getAdvisorySettings" | "addAdvisoryPrice" | "addSupportPrice" | "addAdPrice" | "setAdvisoryConfig" | "listAdvisory" | "getAdvisory" | "switchAdvisoryPlan"
  | "createAdPlacement" | "approveAd" | "rejectAd" | "cancelAdAtPeriodEnd" | "adCheckoutAgain" | "updateAdPlacement" | "uploadAdImage" | "adStats"
>;

type ConfigRow = {
  accepting: boolean; min_months: number; portal_url: string | null; ad_unit_per_mille: number | null; ad_monthly_cap: number | null;
  support_accepting: boolean; support_min_months: number; ad_accepting?: boolean;
};
type AdPriceRow = { id: string; amount_jpy: number; monthly_cap: number; effective_from: string; note: string | null; created_at: string };
type SupportPriceRow = { id: string; amount_jpy: number; effective_from: string; note: string | null; created_at: string };
type PriceRow = { id: string; plan: AdvisoryPlan; months: number; amount_jpy: number; effective_from: string; note: string | null; created_at: string };
type ContractJson = {
  id: string; contractNo: string; service?: AdvisoryService; businessName: string; contactName: string; email: string; plan: AdvisoryPlan; months: number; amount: number;
  status: AdvisoryStatus; minUntil: string | null; periodStart: string | null; periodEnd: string | null; cancelAt: string | null; cancelledAt: string | null;
  cancelReason: AdvisoryCancelReason | null; pendingPlan: AdvisoryPlan | null; pendingAmount: number | null; isTest: boolean; createdAt: string; ads: number; adReview?: number; opsFailed?: number;
};
type ContractRow = {
  id: string; contract_no: string; service?: AdvisoryService; business_name: string; contact_name: string; email: string; plan: AdvisoryPlan; months: number; amount_jpy: number;
  status: AdvisoryStatus; min_until: string | null; current_period_start: string | null; current_period_end: string | null; cancel_at: string | null;
  cancelled_at: string | null; cancel_reason: AdvisoryCancelReason | null; pending_plan: AdvisoryPlan | null; pending_amount_jpy: number | null; is_test: boolean; created_at: string;
  stripe_customer?: string | null; stripe_subscription?: string | null;
};
type PlacementRow = {
  id: string; contract_id: string; category: string; status: AdPlacement["status"]; monthly_cap: number; unit_per_mille: number | null; amount_jpy: number;
  review_status?: AdPlacement["reviewStatus"] | null; draft_title?: string | null; draft_body?: string | null; draft_link_url?: string | null;
  reject_reason?: string | null; reviewed_at?: string | null;
  title: string | null; body: string | null; link_url: string | null; image_path: string | null; activated_at: string | null; stopped_at: string | null; created_at: string;
};
type DetailJson = {
  contract: ContractRow;
  invoices: { id: string; stripe_invoice?: string | null; placement_id: string | null; status: "paid" | "failed"; amount_jpy: number; attempt_count: number; period_start: string | null; period_end: string | null; paid_at: string | null; created_at: string }[];
  events: { action: string; data: Record<string, unknown> | null; created_at: string }[];
  ads: PlacementRow[];
  stripeOps?: { op: "set_cancel_at" | "cancel_now"; subscription: string; status: "pending" | "done" | "failed"; attempts: number; last_error: string | null; created_at: string }[];
};

const u = <T>(v: T | null | undefined) => (v == null ? undefined : v);
const fromJson = (c: ContractJson): AdvisoryContract => ({
  id: c.id, contractNo: c.contractNo, service: c.service ?? "advisory", businessName: c.businessName, contactName: c.contactName, email: c.email, plan: c.plan, months: c.months, amount: c.amount,
  status: c.status, minUntil: u(c.minUntil), periodStart: u(c.periodStart), periodEnd: u(c.periodEnd), cancelAt: u(c.cancelAt), cancelledAt: u(c.cancelledAt),
  cancelReason: u(c.cancelReason), pendingPlan: u(c.pendingPlan), pendingAmount: u(c.pendingAmount), isTest: c.isTest, createdAt: c.createdAt, ads: c.ads, adReview: c.adReview ?? 0, opsFailed: c.opsFailed ?? 0,
});
const fromRow = (c: ContractRow, ads: number, adReview: number, opsFailed: number): AdvisoryContract => ({
  id: c.id, contractNo: c.contract_no, service: c.service ?? "advisory", businessName: c.business_name, contactName: c.contact_name, email: c.email, plan: c.plan, months: c.months, amount: c.amount_jpy,
  status: c.status, minUntil: u(c.min_until), periodStart: u(c.current_period_start), periodEnd: u(c.current_period_end), cancelAt: u(c.cancel_at),
  cancelledAt: u(c.cancelled_at), cancelReason: u(c.cancel_reason), pendingPlan: u(c.pending_plan), pendingAmount: u(c.pending_amount_jpy), isTest: c.is_test,
  createdAt: c.created_at, stripeCustomer: u(c.stripe_customer), stripeSubscription: u(c.stripe_subscription), ads, adReview, opsFailed,
});
export const toPlacement = (a: PlacementRow): AdPlacement => ({
  id: a.id, contractId: a.contract_id, category: a.category, status: a.status, monthlyCap: a.monthly_cap, unitPerMille: u(a.unit_per_mille), amount: a.amount_jpy,
  reviewStatus: u(a.review_status), draftTitle: u(a.draft_title), draftBody: u(a.draft_body), draftLinkUrl: u(a.draft_link_url), rejectReason: u(a.reject_reason), reviewedAt: u(a.reviewed_at),
  title: u(a.title), body: u(a.body), linkUrl: u(a.link_url), imagePath: u(a.image_path), activatedAt: u(a.activated_at), stoppedAt: u(a.stopped_at), createdAt: a.created_at,
});

/** データベースのエラー文から、画面に出す理由の名前を取り出す */
export function advisoryErrorCode(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  const known = ["not_admin", "prices_not_set", "past_effective_date", "effective_today_locked", "invalid_state", "same_plan", "advisory_not_active",
    "ad_price_not_set", "category_full", "ad_already_in_category", "stripe_error", "support_price_not_set", "not_advisory", "ad_option_closed", "not_paid", "not_ad", "invalid"];
  return known.find((k) => m.includes(k)) ?? "generic";
}

const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export function createAdvisoryRepo(): AdvisoryPart {
  return {
    async getAdvisorySettings() {
      const [cfg] = await rest<ConfigRow[]>("advisory_config?select=accepting,min_months,portal_url,ad_unit_per_mille,ad_monthly_cap,support_accepting,support_min_months,ad_accepting&id=eq.1");
      const prices = await rest<PriceRow[]>("advisory_prices?select=*&order=effective_from.desc,created_at.desc");
      const support = await rest<SupportPriceRow[]>("support_prices?select=*&order=effective_from.desc,created_at.desc");
      const ad = await rest<AdPriceRow[]>("ad_prices?select=*&order=effective_from.desc,created_at.desc");
      return {
        config: {
          accepting: cfg?.accepting ?? false, minMonths: cfg?.min_months ?? 3, portalUrl: u(cfg?.portal_url), adUnitPerMille: u(cfg?.ad_unit_per_mille), adMonthlyCap: u(cfg?.ad_monthly_cap),
          supportAccepting: cfg?.support_accepting ?? false, supportMinMonths: cfg?.support_min_months ?? 0, adAccepting: cfg?.ad_accepting ?? false,
        },
        prices: prices.map((p): AdvisoryPrice => ({ id: p.id, plan: p.plan, months: p.months, amount: p.amount_jpy, effectiveFrom: p.effective_from, note: u(p.note), createdAt: p.created_at })),
        supportPrices: support.map((p): SupportPrice => ({ id: p.id, amount: p.amount_jpy, effectiveFrom: p.effective_from, note: u(p.note), createdAt: p.created_at })),
        adPrices: ad.map((p): AdPrice => ({ id: p.id, amount: p.amount_jpy, monthlyCap: p.monthly_cap, effectiveFrom: p.effective_from, note: u(p.note), createdAt: p.created_at })),
      };
    },
    async addAdvisoryPrice(plan, amount, effectiveFrom, note) {
      await rest("rpc/admin_advisory_add_price", { method: "POST", body: { p_plan: plan, p_amount: amount, p_effective_from: effectiveFrom, p_note: note ?? null } });
    },
    async addSupportPrice(amount, effectiveFrom, note) {
      await rest("rpc/admin_support_add_price", { method: "POST", body: { p_amount: amount, p_effective_from: effectiveFrom, p_note: note ?? null } });
    },
    async addAdPrice(amount, monthlyCap, effectiveFrom, note) {
      await rest("rpc/admin_ad_add_price", { method: "POST", body: { p_amount: amount, p_cap: monthlyCap, p_effective_from: effectiveFrom, p_note: note ?? null } });
    },
    async setAdvisoryConfig(patch) {
      const body: Record<string, unknown> = {};
      if (patch.accepting !== undefined) body.accepting = patch.accepting;
      if (patch.minMonths !== undefined) body.min_months = patch.minMonths;
      if (patch.portalUrl !== undefined) body.portal_url = patch.portalUrl;
      if (patch.adUnitPerMille !== undefined) body.ad_unit_per_mille = patch.adUnitPerMille;
      if (patch.adMonthlyCap !== undefined) body.ad_monthly_cap = patch.adMonthlyCap;
      if (patch.supportAccepting !== undefined) body.support_accepting = patch.supportAccepting;
      if (patch.supportMinMonths !== undefined) body.support_min_months = patch.supportMinMonths;
      if (patch.adAccepting !== undefined) body.ad_accepting = patch.adAccepting;
      await rest("rpc/admin_advisory_set_config", { method: "POST", body: { p_patch: body } });
    },
    async listAdvisory() {
      return (await rest<ContractJson[]>("rpc/admin_advisory_list", { method: "POST", body: {} })).map(fromJson);
    },
    async getAdvisory(id) {
      const d = await rest<DetailJson>("rpc/admin_advisory_detail", { method: "POST", body: { p_id: id } });
      const ops = d.stripeOps ?? [];
      const detail: AdvisoryDetail = {
        contract: fromRow(
          d.contract,
          d.ads.filter((a) => a.status === "active" || a.status === "paused").length,
          // 一覧（admin_advisory_list の adReview）と同じ数え方: 支払い済み（有効・支払いの失敗中）で審査待ちの枠
          ["active", "payment_failed"].includes(d.contract.status) ? d.ads.filter((a) => a.status === "pending" && a.review_status === "waiting").length : 0,
          ops.filter((o) => o.status === "failed").length,
        ),
        invoices: d.invoices.map((i) => ({ id: i.id, stripeInvoice: u(i.stripe_invoice), placementId: u(i.placement_id), status: i.status, amount: i.amount_jpy, attemptCount: i.attempt_count, periodStart: u(i.period_start), periodEnd: u(i.period_end), paidAt: u(i.paid_at), createdAt: i.created_at })),
        events: d.events.map((e) => ({ action: e.action, data: e.data ?? {}, createdAt: e.created_at })),
        ads: d.ads.map(toPlacement),
        stripeOps: ops.map((o) => ({ op: o.op, subscription: o.subscription, status: o.status, attempts: o.attempts, lastError: u(o.last_error), createdAt: o.created_at })),
      };
      return detail;
    },
    async switchAdvisoryPlan(id, plan) {
      await callFunction("advisory-admin", { action: "switch_plan", contractId: id, plan });
    },
    createAdPlacement: (contractId, category) => callFunction("advisory-admin", { action: "ad_create", contractId, category }),
    async approveAd(placementId) {
      const r = await callFunction<{ stripe?: string }>("advisory-admin", { action: "ad_approve", placementId });
      return { stripe: r.stripe === "billing_moved" ? "billing_moved" : "retry" };
    },
    async rejectAd(placementId, reason) {
      const r = await callFunction<{ stripe?: string }>("advisory-admin", { action: "ad_reject", placementId, reason });
      return { stripe: r.stripe === "cancelled" ? "cancelled" : "retry" };
    },
    async cancelAdAtPeriodEnd(contractId) {
      const r = await callFunction<{ cancelAt?: number | null }>("advisory-admin", { action: "ad_cancel_period_end", contractId });
      return { cancelAt: typeof r.cancelAt === "number" ? new Date(r.cancelAt * 1000).toISOString() : undefined };
    },
    adCheckoutAgain: (placementId) => callFunction("advisory-admin", { action: "ad_checkout", placementId }),
    async updateAdPlacement(id, patch) {
      await rest("rpc/admin_ad_update", { method: "POST", body: { p_id: id, p_patch: patch } });
    },
    async uploadAdImage(placementId, file) {
      const ext = IMAGE_TYPES[file.type];
      if (!ext || file.size > 1024 * 1024) throw new SupabaseError(400, "image");
      // 置き場所は「広告枠の ID/ランダムな名前.拡張子」（データベースの check と同じ形）。利用者のファイル名は使わない
      const path = `${placementId}/${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}.${ext}`;
      await uploadPublicFile("ad-creatives", path, file, file.type);
      return path;
    },
    async adStats() {
      const r = await rest<{ thisMonth: string; prevMonth: string; categories: AdStats["categories"]; placements: AdStats["placements"]; adsense: { connected: boolean } }>(
        "rpc/admin_ad_stats", { method: "POST", body: {} });
      return { thisMonth: r.thisMonth, prevMonth: r.prevMonth, categories: r.categories, placements: r.placements, adsenseConnected: r.adsense?.connected === true };
    },
  };
}
