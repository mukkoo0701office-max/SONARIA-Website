import { getDictionary } from "@/data/dictionaries";
import type { Locale } from "@/lib/i18n";

// 講師検索の使い方（2026-12-03）。承認済み B案の導線
// 「検索結果 → SONARIA 内の簡易プロフィール → 講師本人の公式サイト／SNS」を 3 ステップで示す。
// SONARIA 経由の問い合わせフォームは未承認のため、連絡は講師本人のサイト・SNS で行うことを明記する。
export default function TeacherHowItWorks({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const t = getDictionary(locale).teachers.howItWorks;
  return (
    <section aria-label={t.heading} className={compact ? "mt-5" : "my-4 rounded-card border border-line bg-card p-[17px]"}>
      <p className="text-[13px] font-semibold">{t.heading}</p>
      <ol className="mt-2 grid gap-2 sm:grid-cols-3">
        {t.steps.map((step, i) => (
          <li key={step} className="flex gap-2 text-[13px] leading-relaxed">
            <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-[12px] font-bold text-white">
              {i + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
