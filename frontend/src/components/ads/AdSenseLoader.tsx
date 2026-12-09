"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { adsenseConfig, adsenseEnv } from "@/data/ads";
import { autoAdsOn, isAdExcludedPath } from "@/lib/adsense";

// AdSense の自動広告用の読み込み（NEXT_PUBLIC_ADSENSE_MODE が auto か both のときだけ。審査前は何もしない）。
// - 公式の広告コード（adsbygoogle.js）だけを使う。id を広告枠（AdSenseSlot）と同じにして、1 ページで 1 回しか読み込まない
// - 依頼フォーム・問い合わせ・法務・管理画面などでは読み込まない（data/ads.ts の autoAdsExcludedPaths）
// - ページの読み込みが終わってから読み込む（表示速度・操作を妨げない）。読み込めなくてもページは壊れない
// - ビネット・アンカーなどの形式は AdSense の管理画面で OFF のまま（docs/ads/ADSENSE_PLAN.md）
export default function AdSenseLoader() {
  const pathname = usePathname() ?? "/";
  if (!adsenseEnv.client || !autoAdsOn(adsenseEnv)) return null;
  if (isAdExcludedPath(pathname, adsenseConfig.autoAdsExcludedPaths)) return null;
  return (
    <Script
      id="adsbygoogle-js"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseEnv.client}`}
      strategy="lazyOnload"
      crossOrigin="anonymous"
    />
  );
}
