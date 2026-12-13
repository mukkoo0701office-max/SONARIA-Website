"use client";

// Web・AI 顧問の販売ページ（LP）の料金の表（日本語・英語）
// - 料金は申込ページと同じく、ページを開いてからデータベースの advisory_offer() を読む（lib/advisory.ts）。ここに数字を書かない
// - 料金が未設定（3つそろわない）ときは「料金は準備中」だけを出し、申込のボタンは出さない（claude-hub Issue #177）
// - 料金はあっても受付が止まっているときは、表だけを出し、申込のボタンは出さない
// - 申込フォームは日本語だけ（0013 #6）。英語のページのボタンも日本語の申込ページへ移る
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import { useEffect, useState } from "react";
import ButtonLink from "@/components/ui/ButtonLink";
import { advisoryApplyPath } from "@/data/advisory";
import { advisoryLpCopy, advisoryOfferCopy } from "@/data/webAdvisory";
import { localizedPath, type Locale } from "@/lib/i18n";
import { fetchOffer, type Offer } from "@/lib/advisory";

// 文言（関数を含む）は props で受け取らず、ここで言語から読む（サーバーからクライアントの部品へ関数は渡せない）
export default function AdvisoryOffer({ locale }: { locale: Locale }) {
  const t = advisoryOfferCopy(locale);
  const { minTerm, notes } = advisoryLpCopy(locale).pricing;
  const [offer, setOffer] = useState<Offer | null | "loading">("loading");

  useEffect(() => {
    const ac = new AbortController();
    fetchOffer(ac.signal).then(setOffer);
    return () => ac.abort();
  }, []);

  if (offer === "loading") return <p className="text-[14px] text-muted">{t.loading}</p>;
  if (offer === null) return <p className="text-[14px] font-bold">{t.loadFailed}</p>;
  // 料金が決まるまで（3つそろうまで）は数字もボタンも出さない
  if (offer.plans.length !== 3) return <p className="rounded-control border border-line bg-paper p-4 text-[15px] font-bold">{t.preparing}</p>;

  return (
    <div className="space-y-5">
      {/* スマホ: 払い方ごとのカード。PC: 表 */}
      <div>
        <h3 className="text-[15px] font-bold sm:hidden">{t.caption}</h3>
        <ul className="mt-3 grid gap-3 sm:hidden">
          {offer.plans.map((p) => (
            <li key={p.plan} className="rounded-control border border-line bg-paper p-4">
              <p className="text-[15px] font-bold">{t.names[p.plan]}</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[14px]">
                <div>
                  <dt className="text-[12px] text-muted">{t.perMonth}</dt>
                  <dd className="mt-0.5 text-[18px] font-bold text-navy">{t.yen(p.perMonth)}</dd>
                </div>
                <div>
                  {/* 「お支払いの総額（1回分）」を括弧の前で折り返す（括弧の中で切れないように） */}
                  <dt className="text-[12px] text-muted">
                    {t.total.split("（").map((part, i) => (
                      <span key={part} className="inline-block">
                        {i > 0 ? `（${part}` : part}
                      </span>
                    ))}
                  </dt>
                  <dd className="mt-0.5">
                    <span className="block font-semibold">{t.yen(p.amount)}</span>
                    <span className="block text-[12px] text-muted">{t.every[p.plan]}</span>
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[12px] text-muted">{t.saving}</dt>
                  <dd className="mt-0.5">{p.saving > 0 ? t.lessThanMonthly(t.yen(p.saving)) : t.none}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-control border border-line sm:block">
          <table className="w-full text-left text-[14px]">
            <caption className="border-b border-line bg-paper px-4 py-3 text-left text-[14px] font-bold">{t.caption}</caption>
            <thead>
              <tr className="border-b border-line text-[13px] text-muted">
                <th scope="col" className="px-4 py-3 font-normal">{t.plan}</th>
                <th scope="col" className="px-4 py-3 font-normal">{t.perMonth}</th>
                <th scope="col" className="px-4 py-3 font-normal">{t.total}</th>
                <th scope="col" className="px-4 py-3 font-normal">{t.saving}</th>
              </tr>
            </thead>
            <tbody>
              {offer.plans.map((p) => (
                <tr key={p.plan} className="border-b border-line last:border-b-0">
                  <th scope="row" className="px-4 py-3 font-bold">{t.names[p.plan]}</th>
                  <td className="px-4 py-3 text-[16px] font-bold text-navy">{t.yen(p.perMonth)}</td>
                  <td className="px-4 py-3">
                    {t.yen(p.amount)}
                    <span className="block text-[12px] text-muted">{t.every[p.plan]}</span>
                  </td>
                  <td className="px-4 py-3">{p.saving > 0 ? t.lessThanMonthly(t.yen(p.saving)) : t.none}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className="grid gap-1.5 text-[13px] leading-relaxed">
        {notes.map((n) => (
          <li key={n}>・{n}</li>
        ))}
        {offer.minMonths > 0 && <li>・{minTerm(offer.minMonths)}</li>}
      </ul>

      {offer.accepting ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ButtonLink href={localizedPath("ja", advisoryApplyPath)}>{t.apply}</ButtonLink>
          {t.applyJaNote && <span className="text-[13px] text-muted">{t.applyJaNote}</span>}
        </div>
      ) : (
        <p className="text-[15px] font-bold">{t.closed}</p>
      )}
    </div>
  );
}
