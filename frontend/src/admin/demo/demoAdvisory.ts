// 管理画面のデモ（プレビュー用のビルドだけ）の Web・AI 顧問と広告枠。架空の事業者・架空の金額で、本番には混ぜない
// 動きはデータベースの関数（supabase/migrations/20261213000028_advisory_ads.sql）に合わせた簡易版
import type { AdminRepository } from "../repository";
import type { AdPlacement, AdvisoryConfig, AdvisoryContract, AdvisoryPlan, AdvisoryPrice, SupportPrice } from "../types";

type AdvisoryPart = Pick<
  AdminRepository,
  | "getAdvisorySettings" | "addAdvisoryPrice" | "addSupportPrice" | "setAdvisoryConfig" | "listAdvisory" | "getAdvisory" | "switchAdvisoryPlan"
  | "createAdPlacement" | "adCheckoutAgain" | "updateAdPlacement" | "uploadAdImage" | "adStats"
>;

const wait = <T,>(v: T) => new Promise<T>((resolve) => setTimeout(() => resolve(structuredClone(v)), 120));
const MONTHS: Record<AdvisoryPlan, number> = { monthly: 1, semiannual: 6, annual: 12 };

export function createDemoAdvisory(today: Date): AdvisoryPart {
  const iso = (d: Date) => d.toISOString();
  const day = (n: number) => new Date(today.getTime() + n * 86400000);
  const config: AdvisoryConfig = { accepting: false, minMonths: 3, adUnitPerMille: 300, adMonthlyCap: 10000, supportAccepting: false, supportMinMonths: 0 };
  const prices: AdvisoryPrice[] = (["monthly", "semiannual", "annual"] as const).map((plan, i) => ({
    id: `demo-price-${i}`, plan, months: MONTHS[plan], amount: [22000, 118800, 211200][i], effectiveFrom: iso(day(-3)).slice(0, 10), createdAt: iso(day(-3)),
  }));
  const supportPrices: SupportPrice[] = [{ id: "demo-sprice-0", amount: 3300, effectiveFrom: iso(day(-3)).slice(0, 10), createdAt: iso(day(-3)) }];
  const contracts: AdvisoryContract[] = [
    { id: "demo-adv-1", contractNo: "AD-261201-A1B2", businessName: "（デモ）架空の弦楽器工房", contactName: "デモ 担当", email: "demo-a@example.com", service: "advisory", plan: "semiannual", months: 6, amount: 118800,
      status: "active", periodStart: iso(day(-12)), periodEnd: iso(day(170)), isTest: false, createdAt: iso(day(-12)), ads: 1, opsFailed: 0 },
    { id: "demo-adv-2", contractNo: "AD-261205-C3D4", businessName: "（デモ）架空の楽器店", contactName: "デモ 担当", email: "demo-b@example.com", service: "advisory", plan: "monthly", months: 1, amount: 22000,
      status: "payment_failed", minUntil: iso(day(82)).slice(0, 10), periodStart: iso(day(-8)), periodEnd: iso(day(22)), isTest: false, createdAt: iso(day(-8)), ads: 0, opsFailed: 0 },
    { id: "demo-adv-3", contractNo: "AD-261110-E5F6", businessName: "（デモ）架空の音楽教室", contactName: "デモ 担当", email: "demo-c@example.com", service: "advisory", plan: "annual", months: 12, amount: 211200,
      status: "cancelled", cancelReason: "customer", cancelledAt: iso(day(-2)), isTest: false, createdAt: iso(day(-33)), ads: 0, opsFailed: 0 },
    { id: "demo-sup-1", contractNo: "US-261210-A7B8", businessName: "（デモ）架空のピアノ教室", contactName: "デモ 担当", email: "demo-d@example.com", service: "support", plan: "monthly", months: 1, amount: 3300,
      status: "active", periodStart: iso(day(-3)), periodEnd: iso(day(27)), isTest: false, createdAt: iso(day(-3)), ads: 0, opsFailed: 0 },
  ];
  const ads: AdPlacement[] = [
    { id: "demo-ad-1", contractId: "demo-adv-1", category: "violin-solo", status: "active", monthlyCap: 10000, unitPerMille: 300, amount: 3000,
      title: "（デモ）弦楽器の調整・修理", body: "架空の工房の広告です。", linkUrl: "https://example.com/", activatedAt: iso(day(-10)), createdAt: iso(day(-11)) },
  ];
  const find = (id: string) => contracts.find((c) => c.id === id);
  return {
    getAdvisorySettings: () => wait({ config, prices, supportPrices }),
    async addSupportPrice(amount, effectiveFrom, note) {
      supportPrices.unshift({ id: `demo-sprice-${supportPrices.length}`, amount, effectiveFrom, note, createdAt: iso(today) });
      await wait(null);
    },
    async addAdvisoryPrice(plan, amount, effectiveFrom, note) {
      prices.unshift({ id: `demo-price-${prices.length}`, plan, months: MONTHS[plan], amount, effectiveFrom, note, createdAt: iso(today) });
      await wait(null);
    },
    async setAdvisoryConfig(patch) {
      Object.assign(config, patch);
      await wait(null);
    },
    listAdvisory: () => wait(contracts),
    async getAdvisory(id) {
      const c = find(id);
      if (!c) throw new Error("not_found");
      return wait({
        contract: c,
        invoices: c.status === "cancelled" ? [] : [{ id: `demo-in-${id}`, status: c.status === "payment_failed" ? ("failed" as const) : ("paid" as const), amount: c.amount, attemptCount: 1, periodStart: c.periodStart, periodEnd: c.periodEnd, paidAt: c.status === "active" ? c.periodStart : undefined, createdAt: c.createdAt }],
        events: [{ action: "applied", data: { plan: c.plan, amount: c.amount }, createdAt: c.createdAt }],
        ads: ads.filter((a) => a.contractId === id),
        stripeOps: [],
      });
    },
    async switchAdvisoryPlan(id, plan) {
      const c = find(id);
      if (c?.service !== "advisory") throw new Error("not_advisory");
      if (!c || c.status !== "active") throw new Error("invalid_state");
      if (c.plan === plan) throw new Error("same_plan");
      c.pendingPlan = plan;
      c.pendingAmount = prices.find((p) => p.plan === plan)?.amount;
      await wait(null);
    },
    async createAdPlacement(contractId, category) {
      const c = find(contractId);
      if (c && c.service !== "advisory") throw new Error("not_advisory");
      if (!c || c.status !== "active") throw new Error("advisory_not_active");
      if (ads.some((a) => a.category === category && a.status !== "stopped" && find(a.contractId)?.email === c.email)) throw new Error("ad_already_in_category");
      if (ads.filter((a) => a.category === category && a.status !== "stopped").length >= 3) throw new Error("category_full");
      const amount = Math.ceil(((config.adMonthlyCap ?? 0) * (config.adUnitPerMille ?? 0)) / 1000);
      const a: AdPlacement = { id: `demo-ad-${ads.length + 1}`, contractId, category, status: "pending", monthlyCap: config.adMonthlyCap ?? 0, unitPerMille: config.adUnitPerMille ?? 0, amount, createdAt: iso(today) };
      ads.push(a);
      return wait({ placementId: a.id, amount, url: "https://checkout.stripe.com/c/pay/demo" });
    },
    adCheckoutAgain: (placementId) => wait({ placementId, amount: ads.find((a) => a.id === placementId)?.amount ?? 0, url: "https://checkout.stripe.com/c/pay/demo" }),
    async updateAdPlacement(id, patch) {
      const a = ads.find((x) => x.id === id);
      if (!a) throw new Error("not_found");
      if (patch.title !== undefined) a.title = patch.title ?? undefined;
      if (patch.body !== undefined) a.body = patch.body ?? undefined;
      if (patch.link_url !== undefined) a.linkUrl = patch.link_url ?? undefined;
      if (patch.image_path !== undefined) a.imagePath = patch.image_path ?? undefined;
      if (patch.status) a.status = patch.status;
      await wait(null);
    },
    uploadAdImage: (placementId) => wait(`${placementId}/demo.png`),
    adStats: () => {
      const m = (n: number) => { const d = new Date(today.getFullYear(), today.getMonth() + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
      return wait({
        thisMonth: m(0), prevMonth: m(-1),
        categories: [{ month: m(0), category: "violin-solo", served: 420, direct: 140 }, { month: m(-1), category: "violin-solo", served: 1310, direct: 0 }, { month: m(-1), category: "string-quartet", served: 860, direct: 0 }],
        placements: [{ month: m(0), placementId: "demo-ad-1", impressions: 140, clicks: 3, businessName: "（デモ）架空の弦楽器工房", category: "violin-solo" }],
        adsenseConnected: false,
      });
    },
  };
}
