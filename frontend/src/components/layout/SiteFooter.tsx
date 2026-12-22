import Link from "next/link";
import { getDictionary } from "@/data/dictionaries";
import { businessLocale, businessPaths } from "@/data/business";
import { footerNav, pagePaths, socialLinks } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";
import SeasonalFriend from "./SeasonalFriend";
import LanguageSwitcher from "./LanguageSwitcher";
import type { PartialLocalePaths } from "@/lib/localeSwitch";
import { brand } from "@/data/brand";

// フッター（トップページ改修指示書 §6）。
// SNS は URL が未設定（null）のあいだリンクにせず「準備中」と表示する（不正なページへ移動させない）。
// 仮: 各 SNS の公式アイコンは、それぞれのブランドガイドラインに沿った素材が届いてから差し替える。
export default function SiteFooter({ locale, partial = {} }: { locale: Locale; partial?: PartialLocalePaths }) {
  const dict = getDictionary(locale);

  return (
    <footer className="mt-20 border-t border-line bg-card">
      {/* 季節のなかまが、フッターの線の上に立つ。高さは上の余白（mt-20 = 80px）に収め、本文やボタンに重ねない */}
      <div className="relative mx-auto max-w-wide">
        <SeasonalFriend className="absolute bottom-full right-4 h-16 sm:h-[74px] lg:right-6" />
      </div>
      <div className="mx-auto grid max-w-wide gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_2fr_1fr_1fr] lg:px-6">
        <div>
          <Link href={localizedPath(locale, "/")} aria-label={dict.header.homeLinkLabel} className="inline-block">
            <span className="block font-brand text-[26px] leading-none tracking-[0.06em] text-navy">{brand.name}</span>
            <span className="mt-1 block text-[10px] tracking-[0.2em] text-gold" aria-hidden="true">
              {dict.common.tagline}
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-muted">{dict.meta.siteDescription}</p>
        </div>

        <nav aria-labelledby="footer-site-links">
          <h2 id="footer-site-links" className="mb-3 text-[13px] font-semibold">
            {dict.footer.siteLinksHeading}
          </h2>
          <ul className="grid grid-cols-1 gap-y-2 text-[13px] min-[420px]:grid-cols-2">
            {footerNav.map((key) => (
              <li key={key}>
                <Link href={localizedPath(locale, pagePaths[key])} className="text-ink hover:underline">
                  {dict.pages[key]}
                </Link>
              </li>
            ))}
            {/* 事業紹介（Web/DX）への入口はフッターと管理人プロフィールだけ。メインナビには出さない（PR #93 §1）。
                例外: ホームページ制作・AI導入は、トップのスライドにも 1 枚載せる（docs/decisions/0023）。
                日本語・英語以外では英語のページへ案内する */}
            <li>
              <Link href={localizedPath(businessLocale(locale), businessPaths.index)} className="text-ink hover:underline">
                {dict.footer.businessLink}
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-support">
          <h2 id="footer-support" className="mb-3 text-[13px] font-semibold">
            {dict.footer.supportHeading}
          </h2>
          <ul className="grid gap-y-2 text-[13px]">
            <li>
              <Link href={localizedPath(locale, pagePaths.contact)} className="text-ink hover:underline">
                {dict.pages.contact}
              </Link>
            </li>
            <li>
              <Link href={localizedPath(locale, pagePaths.privacy)} className="text-ink hover:underline">
                {dict.pages.privacy}
              </Link>
            </li>
            <li>
              <Link href={localizedPath(locale, pagePaths.commerce)} className="text-ink hover:underline">
                {dict.pages.commerce}
              </Link>
            </li>
            <li>
              <Link href={localizedPath(locale, pagePaths.scoreTerms)} className="text-ink hover:underline">
                {dict.pages.scoreTerms}
              </Link>
            </li>
            <li>
              <Link href={localizedPath(locale, pagePaths.webTerms)} className="text-ink hover:underline">
                {dict.pages.webTerms}
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="mb-3 text-[13px] font-semibold">{dict.footer.snsHeading}</h2>
          <ul className="flex flex-wrap gap-2">
            {socialLinks.map((sns) => (
              <li key={sns.key}>
                {sns.url ? (
                  <a
                    href={sns.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center rounded-full border border-line bg-card px-4 text-[13px] text-navy hover:bg-paper"
                  >
                    {sns.label}
                  </a>
                ) : (
                  <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-[13px] text-muted">
                    {sns.label}
                    <span className="text-[11px]">· {dict.footer.snsPending}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-wide flex-wrap items-center justify-between gap-3 px-4 py-5 lg:px-6">
          <p className="text-xs text-muted">{dict.footer.copyright}</p>
          {/* ヘッダーと同じ切り替え（同じ Cookie を使うので状態は共有される） */}
          <LanguageSwitcher locale={locale} label={dict.common.languageLabel} size="regular" partial={partial} />
        </div>
      </div>
    </footer>
  );
}
