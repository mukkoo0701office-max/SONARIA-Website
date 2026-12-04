// 構造化データ（JSON-LD）の組み立て。ページに表示している内容と一致する項目だけを入れる（components/seo/JsonLd.tsx）。
// 生成 AI の検索に必須ではないが、通常の SEO の一部として使い続けるよう Google が勧めている（docs/seo/SEARCH_CONSOLE.md）
import { curatorChannels } from "@/data/site";
import type { Locale } from "@/lib/i18n";
import { localizedPath } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/seo";

const org = () => ({ "@type": "Organization", name: "SONARIA", ...(absoluteUrl("/") ? { url: absoluteUrl("/") } : {}) });

/** サービスのページ（レッスン・録音・演奏・ボウイング）。料金は掲載内容が変わりやすいので入れない */
export function serviceLd(locale: Locale, path: string, name: string, description: string) {
  const url = absoluteUrl(localizedPath(locale, path));
  return { "@context": "https://schema.org", "@type": "Service", name, description, inLanguage: locale, provider: org(), ...(url ? { url } : {}) };
}

/** 管理人のプロフィール（個人名を出してよいのはこのページだけ。CLAUDE.md） */
export function curatorLd(locale: Locale, path: string, name: string, description: string, image?: string) {
  const url = absoluteUrl(localizedPath(locale, path));
  const img = image ? absoluteUrl(image) : null;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    inLanguage: locale,
    ...(url ? { url } : {}),
    mainEntity: { "@type": "Person", name, description, sameAs: curatorChannels.map((c) => c.url), ...(img ? { image: img } : {}), affiliation: org() },
  };
}

/** SONARIA について */
export function aboutLd(locale: Locale, path: string, description: string) {
  const url = absoluteUrl(localizedPath(locale, path));
  return { "@context": "https://schema.org", "@type": "AboutPage", inLanguage: locale, ...(url ? { url } : {}), mainEntity: { ...org(), description } };
}
