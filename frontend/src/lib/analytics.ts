// アクセス解析（GA4）のイベント送信（2026-12-08）。
// GA4 のタグは本番ビルドだけで読み込む（data/analytics.ts）ため、プレビュー・開発ではここは何もしない。
// 個人を特定できる情報（氏名・連絡先・入力内容）は送らない。作品 ID・パート名・共有の方法など、件数を数えるための値だけ
type Params = Record<string, string | number | undefined>;

export function trackEvent(name: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag !== "function") return;
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
  try {
    gtag("event", name, clean);
  } catch {
    // 計測の失敗で画面の動作を止めない
  }
}
