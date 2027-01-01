"use client";

import BannerCarousel from "@/components/ui/BannerCarousel";
import { getDictionary } from "@/data/dictionaries";
import { inventions } from "@/data/inventions";
import { localizedPath, type Locale } from "@/lib/i18n";

// 管理人のページの「発明品」。トップのメインビジュアルと同じ、横に流れるバナー（2026-12-30 運営者の指示。docs/decisions/0039・0040・0043）。
// 辞書は関数を含むため、サーバー側から渡さずここで読む
export default function InventionCarousel({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.inventions;
  const slides = inventions.map(({ key, path, staticPage, image, thumbSrc }) => {
    const { title, catchCopy, cta, thumb, alt } = t.items[key];
    return { key, title, catchCopy, cta, alt, image, thumbSrc, thumbName: thumb, staticPage, href: staticPage ? `${path}?from=${locale}` : localizedPath(locale, path) };
  });
  return <BannerCarousel slides={slides} label={t.heading} labels={dict.hero} />;
}
