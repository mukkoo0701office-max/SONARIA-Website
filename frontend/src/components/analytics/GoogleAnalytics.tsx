import Script from "next/script";
import { ga4MeasurementId } from "@/data/analytics";

// 同意モード（Consent Mode v2。2026-12-09）: 欧州経済領域・英国・スイスでは、同意を得るまで Cookie を使わない（denied）。
// 同意は Google の同意管理（AdSense の「プライバシーとメッセージ」。Google 認定 CMP）が更新する。それ以外の地域は従来どおり（granted）。
// Google の EU ユーザーの同意ポリシーに沿うための設定（法令上の判断とは別。docs/ads/ADSENSE_PLAN.md §5）
const consentRegions = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH"];

// GA4 のタグ。ページ遷移（クライアント側の画面切り替え）は GA4 の拡張計測機能が履歴の変化から自動で数える
// 本番ビルドだけで読み込む（data/analytics.ts）。管理画面は本番ビルドに含まれないため計測されない
export default function GoogleAnalytics() {
  const id = ga4MeasurementId();
  if (!id) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500,region:${JSON.stringify(consentRegions)}});gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});gtag('js',new Date());gtag('config','${id}');`}
      </Script>
    </>
  );
}
