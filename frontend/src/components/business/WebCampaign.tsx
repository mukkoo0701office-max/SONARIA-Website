"use client";

// ホームページ制作のキャンペーンの受付状況（実数だけ）。販売ページの最初の画面・受付状況・料金表で使う。
// 数字はデータベースの public.web_campaign_status() だけから出す。読み込み中・失敗のときは数字を出さない（docs/web-business/02 §2.3）。
// 文言は data/webSales.ts から読む（部品は文言を持たない。関数を含む文言はサーバーの部品から渡せないため、ここで読む）
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（カード・ネイビー・ゴールドは線だけ）
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { webSalesCopy, yenJa, type CampaignStatusCopy } from "@/data/webSales";
import { campaignEnded, campaignTotals, fetchCampaignStatus, priceView, type CampaignStatus } from "@/lib/webCampaign";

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

/**
 * 文の切れ目（「、」「。」「・」のあとと「（」の前）でだけ折り返す（「押／す」のような1字だけの行や、「アカ／ウント」のような言葉の途中の折れを出さない）。
 * spaces を付けると、半角スペース（英単語の前後）でも折り返す。数字の前後にスペースがある文（「修正 1 回」）には付けない
 */
export function Phrases({ text, spaces = false }: { text: string; spaces?: boolean }) {
  const words = spaces ? text.split(" ") : [text];
  return (
    <>
      {words.map((word, wi) => (
        <Fragment key={`${wi}-${word}`}>
          {wi > 0 && " "}
          {word.split(/(?<=[、。・])|(?=（)/).map((part, pi) => (
            <span key={`${pi}-${part}`} className="inline-block">
              {part}
            </span>
          ))}
        </Fragment>
      ))}
    </>
  );
}

/**
 * 値段の一かたまり（型：プライスアンカー。数字を見出し級に大きく、条件の小さい字を真下に）。
 * 主役は、いま申し込んだら払う値段（データベースの実数。lib/webCampaign の priceView）。先着の段階なら、枠が埋まったあとの通常価格を一行添える
 */
function PriceAnchor({ view, size }: { view: NonNullable<ReturnType<typeof priceView>>; size: "hero" | "card" }) {
  const t = webSalesCopy().status;
  return (
    <p>
      <span className="block text-[13px] font-bold text-navy">{t.priceLabel(view.label)}</span>
      <span className={size === "hero" ? "block font-brand text-[40px] leading-tight tabular-nums text-navy sm:text-[48px]" : "block font-brand text-[32px] leading-tight tabular-nums text-navy"}>{yenJa(view.priceJpy)}</span>
      <span className="block text-[13px] text-muted">
        {t.oneTimeNote.map((part) => (
          <span key={part} className="inline-block">
            {part}
          </span>
        ))}
      </span>
      {view.regularAfter != null && (
        <span className="mt-1 block text-[13px] font-semibold">
          {t.regularAfter(yenJa(view.regularAfter))
            .split(/(?<=、)/)
            .map((part) => (
              <span key={part} className="inline-block">
                {part}
              </span>
            ))}
        </span>
      )}
    </p>
  );
}

/** 最初の画面: いまの値段（買い切り）と申込ボタン。停止中・読み込めないときはボタンを控えめにし、理由を出す */
export function HeroPrice({ applyHref }: { applyHref: string }) {
  const status = useCampaignStatus();
  const c = webSalesCopy();
  const t = c.status;
  const open = status.state === "ready" && status.data.status === "open" && !!status.data.current;
  const view = status.state === "ready" ? priceView(status.data) : null;
  return (
    <div className="mt-6 grid gap-4 sm:flex sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-h-[2.5rem]" aria-live="polite">
        {status.state === "loading" && <p className="text-[15px] text-muted">{t.loading}</p>}
        {status.state === "error" && <p className="text-[15px]">{t.error}</p>}
        {view && <PriceAnchor view={view} size="hero" />}
        {view && (
          <p className="mt-1 max-w-[28rem] text-[13px] leading-relaxed">
            <Phrases text={t.oneTimeIncludes} />
          </p>
        )}
        {status.state === "ready" && status.data.status !== "open" && <p className="mt-2 text-[14px] font-bold">{t.paused}</p>}
      </div>
      {open ? (
        <Link href={applyHref} className="inline-flex min-h-12 items-center justify-center rounded-button border border-navy bg-navy px-6 text-[15px] font-semibold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
          {c.hero.apply}
        </Link>
      ) : (
        status.state === "ready" && <p className="text-[13px] text-muted sm:max-w-[18rem]">{c.hero.pausedNote}</p>
      )}
    </div>
  );
}

/** ひと目でわかる区画の「かかるお金」：いまの値段（データベースの実数）。読めないときは数字を出さない */
export function OneTimePrice() {
  const status = useCampaignStatus();
  const t = webSalesCopy().status;
  const view = status.state === "ready" ? priceView(status.data) : null;
  if (!view)
    return (
      <p className="text-[14px] text-muted">
        {/* 列の幅が狭いので、「。」「、」のあとでだけ折り返す（「くださ／い。」のような1字だけの行を出さない） */}
        {(status.state === "error" ? t.error : t.loading).split(/(?<=[、。])/).map((part) => (
          <span key={part} className="inline-block">
            {part}
          </span>
        ))}
      </p>
    );
  return <PriceAnchor view={view} size="card" />;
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
