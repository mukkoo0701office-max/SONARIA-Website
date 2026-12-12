"use client";

import { useEffect, useState } from "react";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import { adsenseUnitReady, type AdSenseUnitId } from "@/data/ads";
import { countSponsoredClick, fetchSponsoredAd, type SponsoredAd } from "@/lib/sponsoredAds";

type Props = {
  unit: AdSenseUnitId;
  category: string | null; // 楽譜ライブラリの分野（data/scores/categories.ts の id）
  direct: boolean; // 直販の広告を出すページか（日本語のページだけ。広告主が国内の事業者のため）
  t: { label: string; previewNote: string };
};

// 楽譜ページの広告枠。顧問のオプションの直販広告が当たればそれを出し、当たらなければ AdSense を出す
// - 置く場所は今の AdSense の枠と同じ（出典の後。ダウンロードボタンの隣には置かない）。表記は「広告」
// - リンクは rel="sponsored noopener"。新しいウィンドウでは開かない。ダウンロードを広告の閲覧の条件にしない
// - 読み込み中は、AdSense が出る設定のときだけ高さを確保し、直販の広告も同じ高さの枠に入れる（入れ替わってもずれない）。
//   AdSense が出ない設定のときは確保しない（直販の広告が無いほとんどのページに空白を残さないため）。この枠はダウンロード・解説・動画・出典の後で、
//   ページを開いた直後の画面の外にあることが多く、広告が後から入っても見えている部分は動かない（docs/payments/ADVISORY_DESIGN.md）
// - 閲覧者の情報は送らない（送るのは分野とクリックした広告の ID だけ）
// 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」、docs/ads/ADSENSE_PLAN.md
export default function SponsoredSlot({ unit, category, direct, t }: Props) {
  const [ad, setAd] = useState<SponsoredAd | null | "loading">(direct && category ? "loading" : null);

  useEffect(() => {
    if (!direct || !category) return;
    const ac = new AbortController();
    fetchSponsoredAd(category, ac.signal).then((a) => {
      if (!ac.signal.aborted) setAd(a);
    });
    return () => ac.abort();
  }, [direct, category]);

  if (ad === "loading") {
    if (!adsenseUnitReady(unit)) return null;
    return <aside aria-label={t.label} aria-busy="true" className="my-10 min-h-[290px] border-y border-line py-4" />;
  }
  if (!ad) return <AdSenseSlot unit={unit} t={t} />;

  return (
    <aside aria-label={t.label} data-ad-slot-sponsored={unit} className={`my-10 border-y border-line py-4 ${adsenseUnitReady(unit) ? "min-h-[290px]" : ""}`}>
      <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted">{t.label}</p>
      <a
        href={ad.link}
        rel="sponsored noopener"
        onClick={() => countSponsoredClick(ad.id)}
        className="flex gap-4 rounded-card border border-line bg-card p-4 hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      >
        {ad.image && (
          // 静的書き出しのため next/image は使わない。大きさを先に決めてレイアウトのずれを防ぐ
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.image} alt="" width={120} height={120} loading="lazy" className="h-[120px] w-[120px] shrink-0 rounded-control object-cover" />
        )}
        <span className="min-w-0">
          <span className="block text-[16px] font-bold text-navy">{ad.title}</span>
          {ad.body && <span className="mt-1 block text-[14px] leading-relaxed text-ink">{ad.body}</span>}
          {ad.host && <span className="mt-2 block break-all text-[12px] text-muted">{ad.host}</span>}
        </span>
      </a>
    </aside>
  );
}
