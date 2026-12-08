// ブランド名の設定（2026-12-08）。サイト名・ロゴの文字・構造化データ・llms.txt はここから読む。
// 2026-12-09 運営者の指示: サイトの表記を SONARIA から STRAURA（ストラウラ）に変えた（docs/decisions/0009）。
// 商標の出願はまだ。リポジトリ名・Cookie 名などの内部の名前は SONARIA のまま（利用者には見えない）
// 注意: 各言語の文章（dictionaries）に入っているブランド名は文の一部なので、ここからは読まない（変えるときは文ごと見直す）
export const brand = {
  /** 表記（ロゴの文字・サイト名・構造化データの組織名） */
  name: "STRAURA",
  /** 日本語の読み */
  nameKana: "ストラウラ",
  /** 管理画面のタイトル */
  adminTitle: "STRAURA Admin",
} as const;
