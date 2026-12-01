// 手続きの進み具合（入力 → 確認 → 完了）。日本の申込・予約サイトで定番の表示。動きはなく、いまの段階と残りが分かる
import { getDictionary } from "@/data/dictionaries";
import type { Locale } from "@/lib/i18n";

export type FormStep = "edit" | "confirm" | "done";
const ORDER: FormStep[] = ["edit", "confirm", "done"];

export default function Stepper({ locale, step }: { locale: Locale; step: FormStep }) {
  const t = getDictionary(locale).forms.steps;
  const at = ORDER.indexOf(step);
  return (
    <ol aria-label={t.label} className="mb-6 flex items-center gap-2 text-[13px]">
      {ORDER.map((s, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <li key={s} aria-current={current ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2">
            <span
              aria-hidden="true"
              className={`grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-[12px] font-bold tabular-nums ${current ? "border-navy bg-navy text-white" : done ? "border-navy bg-card text-navy" : "border-line bg-card text-muted"}`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`truncate ${current ? "font-bold text-ink" : done ? "text-navy" : "text-muted"}`}>
              {t[s]}
              {current && <span className="sr-only">{t.current}</span>}
            </span>
            {i < ORDER.length - 1 && <span aria-hidden="true" className={`h-0.5 min-w-[12px] flex-1 rounded-full ${done ? "bg-navy" : "bg-line"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
