"use client";

import BannerCarousel from "@/components/ui/BannerCarousel";
import { getDictionary } from "@/data/dictionaries";
import { siteImages } from "@/data/images";
import { navGroupHref } from "@/data/navigation";
import { curatorPath, heroSlides, heroThumbSrc, pagePaths, type HeroSlideKey } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";

// スライドの遷移先。「ホームページ制作・AI導入」は、個人向け・企業向け・顧問を選べる入口のページへ（ヘッダーの「Web・AI」と同じ行き先）
const slideHref = (key: HeroSlideKey, locale: Locale) =>
  key === "web" ? navGroupHref("web", locale) : localizedPath(locale, key === "profile" ? curatorPath : pagePaths[key]);

// トップページのメインビジュアル。動きと見え方は components/ui/BannerCarousel（管理人のページの「発明品」と共通）。
// 辞書は関数を含むため、サーバー側から渡さずここで読む
export default function HeroCarousel({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.hero;
  const slides = heroSlides.map(({ key, image }) => ({
    ...t.slides[key],
    key,
    href: slideHref(key, locale),
    image: siteImages[image],
    alt: dict.images.alt[image],
    thumbSrc: heroThumbSrc(key),
    thumbName: t.thumbs[key] ?? t.slides[key].title,
  }));
  return <BannerCarousel slides={slides} label={t.label} labels={t} priority />;
}
