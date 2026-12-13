import type { Metadata } from "next";
import { alternateLanguages, localeConfig, locales, type Locale } from "@/lib/i18n";

// SEO の共通処理（canonical・hreflang・OGP・検索エンジンへの掲載可否）。
//
// - NEXT_PUBLIC_SITE_URL: 公開 URL（basePath を含む。例: https://example.jp）。
//   [要決定] 正式公開ドメインが決まるまで、本番の値は未設定。未設定のあいだ canonical・hreflang は出さない
// - NEXT_PUBLIC_INDEXABLE: "1" のときだけ検索エンジンへの掲載を許可する。
//   プレビュー（NEXT_PUBLIC_PREVIEW=1）は常に noindex。未指定のビルドも noindex（2026-12-09 から Cloudflare の本番ビルドは "1"。docs/decisions/0010）
//   （プレビューの設定が本番に引き継がれる事故と、未承認のまま本番が掲載される事故の両方を防ぐ）

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
export const isIndexable = process.env.NEXT_PUBLIC_INDEXABLE === "1" && process.env.NEXT_PUBLIC_PREVIEW !== "1";
// 講師検索（/teachers/）を検索エンジンに載せるか（決定 0014）。講師はページを開いたときに読むため、ビルドの時点では人数が分からない。
// 掲載中の講師ができたら、運営者がリポジトリ変数 TEACHERS_INDEXABLE=1 を登録する（それまでは中身の無い一覧として noindex のまま）
export const teachersIndexable = isIndexable && process.env.NEXT_PUBLIC_TEACHERS_INDEXABLE === "1";

/**
 * 検索エンジンの所有確認（Google Search Console・Bing Webmaster Tools）。
 * 確認コードは秘密情報ではないが、サイトごとに違うのでビルド時の環境変数で渡す（未設定なら何も出さない）。
 *   NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION … Search Console の「HTML タグ」の content の値
 *   NEXT_PUBLIC_BING_SITE_VERIFICATION   … Bing Webmaster Tools の「HTML メタタグ」（msvalidate.01）の content の値
 * 手順: docs/seo/SEARCH_CONSOLE.md
 */
export function siteVerification(): Metadata["verification"] | undefined {
  const google = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? "").trim();
  const bing = (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? "").trim();
  // 値は英数字と -_ だけを受け付ける（設定ミスでタグが壊れないように）
  const ok = (v: string) => /^[A-Za-z0-9_-]{8,100}$/.test(v);
  if (!ok(google) && !ok(bing)) return undefined;
  return { ...(ok(google) ? { google } : {}), ...(ok(bing) ? { other: { "msvalidate.01": bing } } : {}) };
}

/** basePath を含まないサイト内パス（/ja/scores/...）を絶対 URL にする。公開 URL が未設定なら null */
export function absoluteUrl(path: string): string | null {
  return siteUrl ? `${siteUrl}${path.startsWith("/") ? path : `/${path}`}` : null;
}

type PageMetaInput = {
  locale: Locale;
  path: string; // 言語を除いたパス（例: /scores/beethoven-violin-sonata-5/）
  title: string;
  description: string;
  availableLocales?: readonly Locale[]; // このページが存在する言語（存在しない言語の URL は出さない）
  image?: { url: string; width: number; height: number; alt: string } | null; // url は basePath を含まないパス
  type?: "website" | "article" | "profile";
  noindex?: boolean; // 未完成ページなど
};

export function pageMetadata({ locale, path, title, description, availableLocales = locales, image, type = "website", noindex }: PageMetaInput): Metadata {
  const url = absoluteUrl(`/${locale}${path}`);
  // hreflang（存在する言語どうしで相互参照。x-default は既定言語のページ）
  const languages = alternateLanguages(path, availableLocales, absoluteUrl);
  const imageUrl = image ? absoluteUrl(image.url) : null;

  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url, ...(Object.keys(languages).length > 0 ? { languages } : {}) } } : {}),
    openGraph: {
      title,
      description,
      type,
      locale: localeConfig(locale).ogLocale,
      ...(url ? { url } : {}),
      ...(imageUrl && image ? { images: [{ url: imageUrl, width: image.width, height: image.height, alt: image.alt }] } : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
    ...(noindex || !isIndexable ? { robots: { index: false, follow: true } } : {}),
  };
}
