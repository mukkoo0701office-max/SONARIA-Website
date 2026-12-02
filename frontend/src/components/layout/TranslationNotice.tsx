"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getDictionary } from "@/data/dictionaries";
import { localizedPath, stripLocale, type Locale } from "@/lib/i18n";

// AI 翻訳で公開している言語（de・fr・es・it）のページ上部に出す注記（2026-12-03）。
// 訳が原文どおりでない可能性を伝え、同じページの英語版・日本語版へすぐ移れるようにする。
// 法務ページ（プライバシーポリシー・特定商取引法）も含め、食い違いがあれば日本語版が優先されることを明示する。
// 文言は辞書の common.translationNotice にあり、ja・en は持たないので表示されない。
export default function TranslationNotice({ locale }: { locale: Locale }) {
  const notice = getDictionary(locale).common.translationNotice;
  const pathname = usePathname();
  if (!notice) return null;
  const path = stripLocale(pathname);

  return (
    <div role="note" className="border-b border-line bg-paper">
      <p className="mx-auto max-w-wide px-4 py-2 text-[12px] leading-relaxed text-muted lg:px-6">
        {notice.text}{" "}
        <Link href={localizedPath("en", path)} hrefLang="en" lang="en" className="text-navy underline">
          {notice.english}
        </Link>
        {" · "}
        <Link href={localizedPath("ja", path)} hrefLang="ja" lang="ja" className="text-navy underline">
          {notice.japanese}
        </Link>
      </p>
    </div>
  );
}
