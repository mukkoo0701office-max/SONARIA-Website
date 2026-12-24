// 無料のツール（STRAURA Open）。2026-12-07 運営者の指示: iOS アプリ「AURA Tuner & Metronome」をブラウザで使えるようにする
export const toolPaths = {
  tuner: "/tools/tuner/",
  // 楽譜リスト（2026-12-08）。2026-12-24 運営者の指示で入口（メニュー・作品ページの「リストに追加」）を外した。
  // 前に送られたリンクと、端末に残っているリストが開けるよう、ページだけ残す（docs/decisions/0034）。
  // リンクの中身で表示が変わるため検索結果には出さない（noindex）
  list: "/list/",
} as const;
