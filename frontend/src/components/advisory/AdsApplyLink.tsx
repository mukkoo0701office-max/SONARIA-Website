"use client";

// 広告の案内ページ（/business/web/ads/）の申込のボタン（日本語・英語）
// - 受付中か（料金があり、管理画面で受付を始めたか）は、ページを開いてからデータベースの ad_offer() を読む（lib/adSlot.ts）
// - 受付中のときだけ申込ページへのボタンを出す。止まっている間・読めないときは「準備中」だけを出す（決定 0019。料金は claude-hub #50）
// - 申込フォームは日本語だけ（0013 #6）。英語のページのボタンも日本語の申込ページへ移る
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md
import { useEffect, useState } from "react";
import ButtonLink from "@/components/ui/ButtonLink";
import { adApplyPath } from "@/data/adApply";
import { adsLpCopy } from "@/data/webAdvisory";
import { localizedPath, type Locale } from "@/lib/i18n";
import { fetchAdOffer, type AdOffer } from "@/lib/adSlot";

export default function AdsApplyLink({ locale }: { locale: Locale }) {
  const t = adsLpCopy(locale).apply;
  const [offer, setOffer] = useState<AdOffer | null | "loading">("loading");

  useEffect(() => {
    const ac = new AbortController();
    fetchAdOffer(ac.signal).then(setOffer);
    return () => ac.abort();
  }, []);

  // 読み込み中は何も出さない（ボタンが出てから消える、を避ける）。高さは確保してずれを防ぐ
  if (offer === "loading") return <div className="min-h-[44px]" aria-hidden="true" />;
  if (offer === null || !offer.accepting) return <p className="text-[14px] font-bold">{t.preparing}</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ButtonLink href={localizedPath("ja", adApplyPath)}>{t.label}</ButtonLink>
      {t.jaNote && <span className="text-[13px] text-muted">{t.jaNote}</span>}
    </div>
  );
}
