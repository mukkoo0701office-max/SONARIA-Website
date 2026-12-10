"use client";

// ホームページ制作のキャンペーンの受付状況（実数だけ）。販売ページの最初の画面・受付状況・料金表で使う。
// 数字はデータベースの public.web_campaign_status() だけから出す。読み込み中・失敗のときは数字を出さない（docs/web-business/02 §2.3）。
// 文言は data/webSales.ts から読む（部品は文言を持たない。関数を含む文言はサーバーの部品から渡せないため、ここで読む）
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー・ゴールドは線だけ）
import Link from "next/link";
import { useEffect, useState } from "react";
import { webSalesCopy, yenJa, type CampaignStatusCopy } from "@/data/webSales";
import { campaignEnded, campaignTotals, fetchCampaignStatus, type CampaignStatus } from "@/lib/webCampaign";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; data: CampaignStatus };

// 同じページの複数の部品で 1 回だけ読む
let shared: Promise<CampaignStatus | null> | null = null;
function loadOnce(): Promise<CampaignStatus | null> {
  if (!shared) shared = fetchCampaignStatus().then((r) => {
    if (!r) shared = null; // 失敗したら次に開いたときに読み直す
    return r;
  });
  return shared;
}

export function useCampaignStatus(): Load {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  useEffect(() => {
    let alive = true;
    loadOnce().then((r) => alive && setLoad(r ? { state: "ready", data: r } : { state: "error" }));
    return () => {
      alive = false;
    };
  }, []);
  return load;
}

/** 最初の画面: いまの価格と申込ボタン。停止中・読み込めないときはボタンを控えめにし、理由を出す */
export function HeroPrice({ applyHref }: { applyHref: string }) {
  const status = useCampaignStatus();
  const c = webSalesCopy();
  const t = c.status;
  const yen = yenJa;
  const applyLabel = c.hero.apply;
  const pausedNote = c.hero.pausedNote;
  const open = status.state === "ready" && status.data.status === "open" && !!status.data.current;
  return (
    <div className="mt-6 grid gap-4 sm:flex sm:flex-wrap sm:items-center">
      <p className="min-h-[2.5rem] text-[15px]" aria-live="polite">
        {status.state === "loading" && <span className="text-muted">{t.loading}</span>}
        {status.state === "error" && <span>{t.error}</span>}
        {status.state === "ready" && status.data.current && status.data.status === "open" && (
          <>
            <span className="block text-[12px] font-semibold text-muted">{t.currentLabel}</span>
            <span className="font-brand text-[26px] text-navy">{t.tierLine(status.data.current.label, yen(status.data.current.priceJpy))}</span>
          </>
        )}
        {status.state === "ready" && status.data.status !== "open" && <span className="font-bold">{t.paused}</span>}
      </p>
      {open ? (
        <Link href={applyHref} className="inline-flex min-h-12 items-center justify-center rounded-button border border-navy bg-navy px-6 text-[15px] font-semibold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
          {applyLabel}
        </Link>
      ) : (
        status.state === "ready" && <p className="text-[13px] text-muted">{pausedNote}</p>
      )}
    </div>
  );
}

/** 受付状況（02 §2.3 の表示）。実数だけ */
export function CampaignStatusBlock() {
  const status = useCampaignStatus();
  const t = webSalesCopy().status;
  const yen = yenJa;
  return (
    <div className="mt-4 rounded-card border border-line bg-card p-5" aria-live="polite" aria-busy={status.state === "loading"}>
      <p className="text-[15px] font-bold text-navy">{t.campaignName}</p>
      {status.state === "loading" && <p className="mt-3 text-[14px] text-muted">{t.loading}</p>}
      {status.state === "error" && <p className="mt-3 text-[14px]">{t.error}</p>}
      {status.state === "ready" && <StatusBody t={t} s={status.data} yen={yen} />}
      <p className="mt-4 border-t border-line pt-3 text-[13px] leading-relaxed">{t.optional}</p>
    </div>
  );
}

function StatusBody({ t, s, yen }: { t: CampaignStatusCopy; s: CampaignStatus; yen: (n: number) => string }) {
  const limited = s.tiers.filter((x) => x.capacity != null);
  const totals = campaignTotals(s);
  const ended = campaignEnded(s);
  return (
    <div className="mt-3 grid gap-2 text-[14px]">
      {s.status !== "open" && <p className="font-bold">{t.paused}</p>}
      {ended && s.current ? (
        <p>{t.ended(yen(s.current.priceJpy))}</p>
      ) : (
        <>
          <ul className="grid gap-1.5">
            {limited.map((x) => (
              <li key={x.id} className="flex flex-wrap gap-x-3 gap-y-0.5">
                <span className="font-semibold">{t.tierLine(x.label, yen(x.priceJpy))}</span>
                <span className="tabular-nums">
                  {t.confirmed(x.confirmed, x.capacity ?? 0)}
                  {x.pending > 0 && t.pending(x.pending)}
                </span>
              </li>
            ))}
          </ul>
          {limited.length > 1 && <p className="tabular-nums text-muted">{t.total(totals.confirmed, totals.capacity)}</p>}
        </>
      )}
      {s.status === "open" && s.current && !ended && <p className="font-bold text-navy">{t.current(s.current.label, yen(s.current.priceJpy))}</p>}
    </div>
  );
}

/** 料金表。受付状況を読み込めたときだけ、データベースの段階で出していまの段階を強調する。
 *  読み込み中・失敗のときは文言だけを出し、価格・定員の数字を静的な HTML に出さない */
export function PriceTable() {
  const status = useCampaignStatus();
  const c = webSalesCopy();
  const t = c.pricing;
  const yen = yenJa;
  if (status.state !== "ready") {
    return (
      <p className="mt-4 text-[14px]" aria-live="polite">
        {status.state === "loading" ? <span className="text-muted">{c.status.loading}</span> : c.status.error}
      </p>
    );
  }
  const rows = status.data.tiers.map((x) => ({ tier: x.id, label: x.label, priceJpy: x.priceJpy, capacity: x.capacity }));
  const current = status.data.status === "open" ? status.data.current?.tier : undefined;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[20rem] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line text-[12px] text-muted">
            <th scope="col" className="py-2 pr-3 font-semibold">{t.tier}</th>
            <th scope="col" className="py-2 pr-3 font-semibold">{t.seats}</th>
            <th scope="col" className="py-2 text-right font-semibold">{t.price}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const now = r.tier === current;
            return (
              <tr key={r.tier} className={`border-b border-line ${now ? "bg-subtle" : ""}`} aria-current={now ? "true" : undefined}>
                <th scope="row" className="py-3 pr-3 font-semibold">
                  {r.label}
                  {now && <span className="ml-2 rounded-full border border-navy px-2 py-0.5 text-[11px] font-semibold text-navy">{t.now}</span>}
                </th>
                <td className="py-3 pr-3">{r.capacity != null ? t.capacity(r.capacity) : t.unlimited}</td>
                <td className="py-3 text-right font-brand text-[18px] tabular-nums text-navy">{yen(r.priceJpy)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
