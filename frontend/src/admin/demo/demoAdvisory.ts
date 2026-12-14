// 管理画面のデモ（プレビュー用のビルドだけ）の Web・AI 顧問と広告枠。架空の事業者・架空の金額で、本番には混ぜない
// 動きはデータベースの関数（supabase/migrations/20261213000028_advisory_ads.sql・20261214000036_ad_standalone.sql）に合わせた簡易版
// 広告枠だけの契約（service = "ad"。決定 0019）の料金は決まっていない（claude-hub #50）ので、デモの料金は本番の値を思わせない仮の数字にする
import type { AdminRepository } from "../repository";
import type { AdPlacement, AdPrice, AdvisoryConfig, AdvisoryContract, AdvisoryEvent, AdvisoryPlan, AdvisoryPrice, SupportPrice } from "../types";

type AdvisoryPart = Pick<
  AdminRepository,
  | "getAdvisorySettings" | "addAdvisoryPrice" | "addSupportPrice" | "addAdPrice" | "setAdvisoryConfig" | "listAdvisory" | "getAdvisory" | "switchAdvisoryPlan"
  | "createAdPlacement" | "approveAd" | "rejectAd" | "cancelAdAtPeriodEnd" | "adCheckoutAgain" | "updateAdPlacement" | "uploadAdImage" | "adStats"
>;

const wait = <T,>(v: T) => new Promise<T>((resolve) => setTimeout(() => resolve(structuredClone(v)), 120));
const MONTHS: Record<AdvisoryPlan, number> = { monthly: 1, semiannual: 6, annual: 12 };

export function createDemoAdvisory(today: Date): AdvisoryPart {
  const iso = (d: Date) => d.toISOString();
  const day = (n: number) => new Date(today.getTime() + n * 86400000);
  const config: AdvisoryConfig = { accepting: false, minMonths: 3, adUnitPerMille: 300, adMonthlyCap: 10000, supportAccepting: false, supportMinMonths: 0, adAccepting: false };
  const prices: AdvisoryPrice[] = (["monthly", "semiannual", "annual"] as const).map((plan, i) => ({
    id: `demo-price-${i}`, plan, months: MONTHS[plan], amount: [22000, 118800, 211200][i], effectiveFrom: iso(day(-3)).slice(0, 10), createdAt: iso(day(-3)),
  }));
  const supportPrices: SupportPrice[] = [{ id: "demo-sprice-0", amount: 3300, effectiveFrom: iso(day(-3)).slice(0, 10), createdAt: iso(day(-3)) }];
  const adPrices: AdPrice[] = [{ id: "demo-aprice-0", amount: 1000, monthlyCap: 1000, effectiveFrom: iso(day(-3)).slice(0, 10), note: "デモの仮の値", createdAt: iso(day(-3)) }];
  const events: Record<string, AdvisoryEvent[]> = {};
  const contracts: AdvisoryContract[] = [
    { id: "demo-adv-1", contractNo: "AD-261201-A1B2", businessName: "（デモ）架空の弦楽器工房", contactName: "デモ 担当", email: "demo-a@example.com", service: "advisory", plan: "semiannual", months: 6, amount: 118800,
      status: "active", periodStart: iso(day(-12)), periodEnd: iso(day(170)), isTest: false, createdAt: iso(day(-12)), ads: 1, adReview: 0, opsFailed: 0 },
    { id: "demo-adv-2", contractNo: "AD-261205-C3D4", businessName: "（デモ）架空の楽器店", contactName: "デモ 担当", email: "demo-b@example.com", service: "advisory", plan: "monthly", months: 1, amount: 22000,
      status: "payment_failed", minUntil: iso(day(82)).slice(0, 10), periodStart: iso(day(-8)), periodEnd: iso(day(22)), isTest: false, createdAt: iso(day(-8)), ads: 0, adReview: 0, opsFailed: 0 },
    { id: "demo-adv-3", contractNo: "AD-261110-E5F6", businessName: "（デモ）架空の音楽教室", contactName: "デモ 担当", email: "demo-c@example.com", service: "advisory", plan: "annual", months: 12, amount: 211200,
      status: "cancelled", cancelReason: "customer", cancelledAt: iso(day(-2)), isTest: false, createdAt: iso(day(-33)), ads: 0, adReview: 0, opsFailed: 0 },
    { id: "demo-sup-1", contractNo: "US-261210-A7B8", businessName: "（デモ）架空のピアノ教室", contactName: "デモ 担当", email: "demo-d@example.com", service: "support", plan: "monthly", months: 1, amount: 3300,
      status: "active", periodStart: iso(day(-3)), periodEnd: iso(day(27)), isTest: false, createdAt: iso(day(-3)), ads: 0, adReview: 0, opsFailed: 0 },
    // 広告枠だけの契約（決定 0019）: 支払い済みで審査待ち・掲載中
    { id: "demo-sa-1", contractNo: "SA-261214-C1D2", businessName: "（デモ）架空の楽譜店", contactName: "デモ 担当", email: "demo-e@example.com", service: "ad", plan: "monthly", months: 1, amount: 1000,
      status: "active", periodStart: iso(day(-1)), periodEnd: iso(day(29)), isTest: false, createdAt: iso(day(-1)), ads: 0, adReview: 1, opsFailed: 0 },
    { id: "demo-sa-2", contractNo: "SA-261210-E3F4", businessName: "（デモ）架空の弓の工房", contactName: "デモ 担当", email: "demo-f@example.com", service: "ad", plan: "monthly", months: 1, amount: 1000,
      status: "active", periodStart: iso(day(-4)), periodEnd: iso(day(26)), isTest: false, createdAt: iso(day(-4)), ads: 1, adReview: 0, opsFailed: 0 },
  ];
  const ads: AdPlacement[] = [
    { id: "demo-ad-1", contractId: "demo-adv-1", category: "violin-solo", status: "active", monthlyCap: 10000, unitPerMille: 300, amount: 3000,
      title: "（デモ）弦楽器の調整・修理", body: "架空の工房の広告です。", linkUrl: "https://example.com/", activatedAt: iso(day(-10)), createdAt: iso(day(-11)) },
    { id: "demo-ad-2", contractId: "demo-sa-1", category: "string-quartet", status: "pending", monthlyCap: 1000, amount: 1000, reviewStatus: "waiting",
      draftTitle: "（デモ）弦楽四重奏の楽譜をそろえています", draftBody: "架空の楽譜店の広告の下書きです。パート譜の取り寄せも承ります。", draftLinkUrl: "https://example.com/scores", createdAt: iso(day(-1)) },
    { id: "demo-ad-3", contractId: "demo-sa-2", category: "violin-piano", status: "active", monthlyCap: 1000, amount: 1000, reviewStatus: "approved", reviewedAt: iso(day(-3)),
      draftTitle: "（デモ）弓の毛替え", draftLinkUrl: "https://example.com/bow", title: "（デモ）弓の毛替え", linkUrl: "https://example.com/bow", activatedAt: iso(day(-3)), createdAt: iso(day(-4)) },
  ];
  const find = (id: string) => contracts.find((c) => c.id === id);
  const today10 = iso(today).slice(0, 10);
  const adPriceNow = () => [...adPrices].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).find((p) => p.effectiveFrom <= today10);
  // 一覧の数（admin_advisory_list と同じ数え方）
  const refresh = (c: AdvisoryContract) => {
    const mine = ads.filter((a) => a.contractId === c.id);
    c.ads = mine.filter((a) => a.status === "active" || a.status === "paused").length;
    c.adReview = ["active", "payment_failed"].includes(c.status) ? mine.filter((a) => a.status === "pending" && a.reviewStatus === "waiting").length : 0;
    return c;
  };
  const log = (id: string, action: string, data: Record<string, unknown>) => (events[id] ??= []).unshift({ action, data, createdAt: iso(new Date()) });
  return {
    getAdvisorySettings: () => wait({ config, prices, supportPrices, adPrices }),
    async addAdPrice(amount, monthlyCap, effectiveFrom, note) {
      if (effectiveFrom < today10) throw new Error("past_effective_date");
      adPrices.unshift({ id: `demo-aprice-${adPrices.length}`, amount, monthlyCap, effectiveFrom, note, createdAt: iso(today) });
      await wait(null);
    },
    async addSupportPrice(amount, effectiveFrom, note) {
      supportPrices.unshift({ id: `demo-sprice-${supportPrices.length}`, amount, effectiveFrom, note, createdAt: iso(today) });
      await wait(null);
    },
    async addAdvisoryPrice(plan, amount, effectiveFrom, note) {
      prices.unshift({ id: `demo-price-${prices.length}`, plan, months: MONTHS[plan], amount, effectiveFrom, note, createdAt: iso(today) });
      await wait(null);
    },
    async setAdvisoryConfig(patch) {
      if (patch.adAccepting === true && !adPriceNow()) throw new Error("ad_price_not_set");
      Object.assign(config, patch);
      await wait(null);
    },
    listAdvisory: () => wait(contracts.map(refresh)),
    async getAdvisory(id) {
      const c = find(id);
      if (!c) throw new Error("not_found");
      return wait({
        contract: refresh(c),
        invoices: c.status === "cancelled" && c.service !== "ad" ? [] : [{ id: `demo-in-${id}`, status: c.status === "payment_failed" ? ("failed" as const) : ("paid" as const), amount: c.amount, attemptCount: 1, periodStart: c.periodStart, periodEnd: c.periodEnd, paidAt: c.status !== "payment_failed" ? c.periodStart : undefined, createdAt: c.createdAt }],
        events: [...(events[id] ?? []), { action: "applied", data: { plan: c.plan, amount: c.amount }, createdAt: c.createdAt }],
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
      // 2026-12-14（決定 0019）から、顧問のオプションの広告枠は新しく作らない（データベースと同じく断る）
      if (contractId) throw new Error("ad_option_closed");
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
    async approveAd(placementId) {
      const a = ads.find((x) => x.id === placementId);
      const c = a && find(a.contractId);
      if (!a || !c) throw new Error("not_found");
      if (c.service !== "ad" || a.reviewStatus !== "waiting" || a.status !== "pending") throw new Error("invalid_state");
      if (c.status !== "active") throw new Error("not_paid");
      if (ads.filter((x) => x.category === a.category && (x.status === "active" || x.status === "paused") && x.id !== a.id).length >= 3) throw new Error("category_full");
      Object.assign(a, { title: a.draftTitle, body: a.draftBody, linkUrl: a.draftLinkUrl, status: "active", activatedAt: iso(new Date()), reviewStatus: "approved", reviewedAt: iso(new Date()) });
      log(c.id, "ad_approved", { category: a.category });
      await wait(null);
      return { stripe: "billing_moved" as const };
    },
    async rejectAd(placementId, reason) {
      const a = ads.find((x) => x.id === placementId);
      const c = a && find(a.contractId);
      if (!a || !c) throw new Error("not_found");
      if (c.service !== "ad" || a.reviewStatus !== "waiting" || a.status !== "pending") throw new Error("invalid_state");
      if (!["active", "payment_failed"].includes(c.status)) throw new Error("not_paid");
      Object.assign(a, { status: "stopped", stoppedAt: iso(new Date()), reviewStatus: "rejected", rejectReason: reason, reviewedAt: iso(new Date()) });
      // 即時解約（Stripe の通知で契約は「解約」になる。デモではその場で変える）。返金は向山さんが Stripe の画面で行う
      Object.assign(c, { status: "cancelled", cancelReason: "admin", cancelledAt: iso(new Date()) });
      log(c.id, "ad_rejected", { reason, refund: "manual_stripe", subscription: "sub_demo", customer: "cus_demo", invoices: [{ invoice: "in_demo", amount: c.amount, paidAt: c.periodStart }] });
      return wait({ stripe: "cancelled" as const });
    },
    async cancelAdAtPeriodEnd(contractId) {
      const c = find(contractId);
      if (!c) throw new Error("not_found");
      if (c.service !== "ad") throw new Error("not_ad");
      if (!["active", "payment_failed"].includes(c.status)) throw new Error("invalid_state");
      c.cancelAt = c.periodEnd;
      log(c.id, "ad_admin_cancel", { at: "period_end" });
      return wait({ cancelAt: c.periodEnd });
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
