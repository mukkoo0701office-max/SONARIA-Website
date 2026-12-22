import type { Dictionary } from "@/data/dictionaries/types";

type Props = { t: Dictionary["teacherRegister"] };

// 講師登録ページの上部に置く、掲載のメリットと代表メッセージ（docs/decisions/0012）。
// 登録フォームの邪魔にならないよう、代表メッセージは最初の一段落だけを見せ、続きはネイティブの <details> で開く。
// 文言はすべて辞書から受け取る（このコンポーネントは文言を持たない）。
export default function TeacherRegisterIntro({ t }: Props) {
  const [first, ...rest] = t.message.paragraphs;
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[2fr_3fr]">
      <section className="rounded-card border border-line bg-card p-5">
        <h2 data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy">{t.meritsHeading}</h2>
        <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[14px] leading-relaxed">
          {t.merits.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-card border border-line bg-card p-5" aria-labelledby="teacher-register-message">
        <p className="text-[12px] text-muted">{t.message.label}</p>
        <h2 id="teacher-register-message" className="mt-1 text-base font-bold text-navy">
          {t.message.heading}
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed">{first}</p>
        {rest.length > 0 && (
          <details className="group mt-2">
            <summary className="cursor-pointer text-[14px] font-medium text-navy underline underline-offset-4 hover:text-navy/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy group-open:mb-3">
              {t.message.more}
            </summary>
            <div className="grid gap-3 text-[14px] leading-relaxed">
              {rest.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="text-right text-[13px] font-medium">{t.message.signature}</p>
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
