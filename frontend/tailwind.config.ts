import type { Config } from "tailwindcss";

// 色の値は src/app/globals.css の CSS 変数が正本（docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md）。
// ここでは CSS 変数を Tailwind のクラス名に対応させるだけ。値を直書きしない。
// 透明度指定（bg-navy/80 など）が効くよう、RGB 値の変数（--rgb-*）を使う。
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "rgb(var(--rgb-navy) / <alpha-value>)",
        gold: "rgb(var(--rgb-gold) / <alpha-value>)",
        // ページの地（白）
        page: "rgb(var(--rgb-page) / <alpha-value>)",
        // 淡い面（最初の画面・カードの中の囲み・指を乗せたとき）
        paper: "rgb(var(--rgb-bg) / <alpha-value>)",
        // 細い飾りの線（ふだんは金。季節で変わる）
        accent: "rgb(var(--rgb-accent) / <alpha-value>)",
        card: "rgb(var(--rgb-card) / <alpha-value>)",
        muted: "rgb(var(--rgb-muted) / <alpha-value>)",
        line: "rgb(var(--rgb-border) / <alpha-value>)",
        subtle: "rgb(var(--rgb-subtle) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        "icon-muted": "rgb(var(--rgb-icon-muted) / <alpha-value>)",
        error: "rgb(var(--rgb-error) / <alpha-value>)",
        "error-bg": "rgb(var(--rgb-error-bg) / <alpha-value>)",
        // 数字が増えた印（管理画面）
        up: "rgb(var(--rgb-up) / <alpha-value>)",
      },
      // 入力欄などの枠（border-muted）は、文字の補助色より薄い専用の色にする（枠が重く見えないように。白地で 3.9:1）
      borderColor: {
        muted: "rgb(var(--rgb-field) / <alpha-value>)",
      },
      borderRadius: {
        card: "var(--radius-card)",
        banner: "var(--radius-banner)",
        control: "var(--radius-control)",
        button: "var(--radius-button)",
        tag: "var(--radius-tag)",
      },
      fontFamily: {
        sans: ["system-ui", "-apple-system", '"Noto Sans JP"', "sans-serif"],
        // 見出しと、ロゴ原本が来るまでのブランド表記用の明朝（中身は globals.css）
        brand: ["var(--font-brand)"],
      },
      maxWidth: {
        content: "780px",
        wide: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
