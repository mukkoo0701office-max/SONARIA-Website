import type { NextConfig } from "next";

// プレビュー（GitHub Pages）は https://<user>.github.io/SONARIA-Website/ 配下で配信されるため、
// その時だけ NEXT_PUBLIC_BASE_PATH=/SONARIA-Website を指定する。本番（さくら）では空。
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// 静的書き出し（さくらのレンタルサーバで配信するため）。
// trailingSlash: /ja/scores/ を ja/scores/index.html として出力し、Apache でそのまま配信できるようにする。
// 管理画面（src/app/(admin)/admin/*.admin.tsx）をページとして生成するビルド:
// - SONARIA_ADMIN_PREVIEW=1 … 確認用。デモ閲覧（架空のデータ）つき
// - SONARIA_ADMIN=1        … 本番（straura.jp。2026-12-09 運営者の決定 docs/decisions/0010）。ログインだけ・デモなし
// どちらも無いビルドには管理画面を含めない（CI の「No admin console in production build」で検査）。
// 確認方法: SONARIA_ADMIN_PREVIEW=1 npm run dev → http://localhost:3000/admin/
const adminPreview = process.env.SONARIA_ADMIN_PREVIEW === "1";
const adminPages = adminPreview || process.env.SONARIA_ADMIN === "1";

const nextConfig: NextConfig = {
  output: "export",
  pageExtensions: adminPages ? ["admin.tsx", "tsx", "ts"] : ["tsx", "ts"],
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  // 未設定でも必ず値を持たせ、ビルド時に定数として埋め込む（本番ビルドでデモデータを除くため）
  env: {
    NEXT_PUBLIC_PREVIEW: process.env.NEXT_PUBLIC_PREVIEW ?? "0",
    // 管理画面のデモ閲覧（架空のデータ）を含めるか。確認用ビルドだけ "1"（src/admin/AdminContext.tsx で枝ごと捨てる）
    NEXT_PUBLIC_ADMIN_DEMO: adminPreview ? "1" : "0",
    // 検索エンジンへの掲載可否と公開 URL（lib/seo.ts）。正式公開の判断までは未設定のまま
    NEXT_PUBLIC_INDEXABLE: process.env.NEXT_PUBLIC_INDEXABLE ?? "0",
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? "",
    // 講師検索を検索エンジンに載せるか（lib/seo.ts の teachersIndexable。講師を掲載したら運営者が TEACHERS_INDEXABLE=1 を登録）
    NEXT_PUBLIC_TEACHERS_INDEXABLE: process.env.NEXT_PUBLIC_TEACHERS_INDEXABLE ?? "0",
    // 楽譜 PDF の配信元（Cloudflare R2 の公開 URL。未設定なら GitHub のリリース。src/data/scores/catalog.ts）
    NEXT_PUBLIC_SCORE_FILES_BASE: process.env.NEXT_PUBLIC_SCORE_FILES_BASE ?? "",
    // Google AdSense（lib/adsense.ts）。ID だけ → サイトの確認（meta・ads.txt）。MODE は審査に通るまで off
    NEXT_PUBLIC_ADSENSE_CLIENT: process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "",
    NEXT_PUBLIC_ADSENSE_MODE: process.env.NEXT_PUBLIC_ADSENSE_MODE ?? "off",
    NEXT_PUBLIC_ADSENSE_SLOTS: process.env.NEXT_PUBLIC_ADSENSE_SLOTS ?? "",
    // 申込フォームの送信先（Supabase の URL と公開キー）。未設定の間は「未接続」として扱う（lib/orders/submit.ts）
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  },
};

export default nextConfig;
