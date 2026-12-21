// アクセス解析（GA4）とシェアボタンを出さないページ（パスは言語の前置きを除いた形）。
// 事前の質問フォームは、URL のハッシュに「その人だけが開けるリンク」の合言葉が入るため、
// 解析のタグがページの URL（ハッシュを含む）を送らないよう、タグそのものを読み込まない（docs/web-business/12-questionnaire.md）。
// 広告は /business/ 以下をすでに出していない（data/ads.ts の autoAdsExcludedPaths）
// レッスンの予約の管理ページ（2026-12-21）も同じ。確定のメールのリンクの URL（?t=…）に予約ごとの合言葉が入る
export const noTrackingPaths: readonly string[] = ["/business/web/apply/questions/", "/lessons/manage/"];

/** このパスで解析を読み込まないか（/ja/… の言語の前置き・末尾のスラッシュの有無を吸収する） */
export function isNoTrackingPath(pathname: string, paths: readonly string[] = noTrackingPaths): boolean {
  const p = (pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/").replace(/\/?$/, "/");
  return paths.some((x) => p === x || p.startsWith(x));
}
