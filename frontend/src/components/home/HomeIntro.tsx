import { getDictionary } from "@/data/dictionaries";
import { type Locale } from "@/lib/i18n";

type Props = {
  locale: Locale;
  scoreCount: number;
};

// トップページの見える見出し（h1）と紹介文（2026-12-03）。
// スライドは自動で切り替わるため、サイトが何かを伝える文はここで固定して出す。
// 2026-12-10 運営者の指示: 見出しの下の入口ボタン（楽譜を探す↓・講師を探す↓・レッスンを受ける→）は削除した。
// 楽譜・講師の検索はこのすぐ下のセクション、レッスンはスライドとナビから入れる。
export default function HomeIntro({ locale, scoreCount }: Props) {
  const t = getDictionary(locale).homeIntro;

  return (
    <div>
      {/* 日本語の見出しは語の切れ目（辞書の \u200b と読点）でだけ折り返す。入りきらないときだけ途中で折る */}
      <h1 className="max-w-4xl text-balance [overflow-wrap:anywhere] [word-break:keep-all] font-brand text-[26px] leading-tight text-navy sm:text-[34px] lg:text-[40px]">{t.title}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">{t.lead(scoreCount)}</p>
    </div>
  );
}
