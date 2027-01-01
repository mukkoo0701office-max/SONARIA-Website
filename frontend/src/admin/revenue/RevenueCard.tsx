"use client";

// ホームの「月ごとの収益」（決定 0042）。開いてすぐ、今月から順に月ごとの額が見える。月を押すとその月の内訳へ
import Link from "next/link";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtMoney } from "../i18n";
import { adminRoutes, Card, LoadState } from "../ui";
import { revenueCopy } from "./copy";
import { revenueMonths } from "./months";

const SHOWN = 6;
export const monthName = (month: string, label: (y: number, m: number) => string) => label(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
/** ドル（セントで持つ）の表示 */
export const usdText = (cents: number, locale: "ja" | "en") => new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export default function RevenueCard() {
  const { locale } = useAdmin();
  const c = revenueCopy(locale);
  const data = useAdminData((r) => r.revenue.get());
  const d = data.data;
  const months = d ? revenueMonths(d.rows, d.today).slice(0, SHOWN) : [];
  const now = d?.today.slice(0, 7);
  return (
    <Card title={c.cardTitle} id="dash-revenue" actions={<Link href={adminRoutes.revenue} className="text-[13px] text-navy underline">{c.open}</Link>}>
      <LoadState status={data.status === "loading" && d ? "ready" : data.status} onRetry={data.reload}>
        <table className="w-full border-collapse text-[15px]">
          <thead className="border-b border-line text-[12px] text-muted">
            <tr>
              <th scope="col" className="pb-1.5 text-left font-semibold">{c.month}</th>
              <th scope="col" className="w-px whitespace-nowrap pb-1.5 text-right font-semibold">{c.total}</th>
              <th scope="col" className="w-px whitespace-nowrap pb-1.5 pl-3 text-right font-semibold sm:pl-8">{c.paid}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {months.map((m) => (
              <tr key={m.month}>
                <th scope="row" className="text-left font-normal">
                  <Link href={adminRoutes.revenueMonth(m.month)} className="inline-flex min-h-[44px] flex-wrap items-center gap-x-1.5 text-navy">
                    <span className="whitespace-nowrap underline">{monthName(m.month, c.monthLabel)}</span>
                    {m.month === now && <span className="text-[12px] text-muted">{c.current}</span>}
                  </Link>
                </th>
                <td className="whitespace-nowrap text-right text-[17px] font-bold">
                  {fmtMoney(m.total, locale)}
                  {m.usd > 0 && <span className="block text-[12px] font-normal text-muted">{c.usd(usdText(m.usd, locale))}</span>}
                </td>
                <td className="whitespace-nowrap pl-3 text-right text-muted sm:pl-8">{fmtMoney(m.paid, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!!d?.upcoming && <p className="mt-2 text-[12px] text-muted">{c.upcoming(d.upcoming)}</p>}
        {!!d?.waiting.length && (
          <p className="mt-2 text-[13px]">
            <Link href={adminRoutes.revenue} className="inline-flex min-h-[44px] items-center text-navy underline">{c.waitingTitle(d.waiting.length)}</Link>
          </p>
        )}
      </LoadState>
    </Card>
  );
}
