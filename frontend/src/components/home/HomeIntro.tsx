import Link from "next/link";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";

type Props = {
  locale: Locale;
  scoreCount: number;
  scoresAnchor: string; // 同じページ内の「楽譜を探す」セクション（例: #score-search）
  teachersAnchor: string; // 同じページ内の「講師を探す」セクション
};

// トップページの見える見出し（h1）と主要な入口（2026-12-03）。
// スライドは自動で切り替わるため、サイトが何かを伝える文はここで固定して出す。
// 入口の並び: 無料の柱（楽譜・講師）→ 管理人のレッスン（運営者の決定で有料サービスの最優先）
export default function HomeIntro({ locale, scoreCount, scoresAnchor, teachersAnchor }: Props) {
  const t = getDictionary(locale).homeIntro;
  const primary =
    "inline-flex min-h-11 items-center gap-1 rounded-full border border-navy bg-navy px-5 text-[13px] font-semibold text-white transition-[filter] hover:brightness-95";
  const secondary = "inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-card px-5 text-[13px] font-semibold text-navy hover:bg-paper";

  return (
    <div>
      <h1 className="max-w-4xl text-balance font-brand text-[26px] leading-tight text-navy sm:text-[34px] lg:text-[40px]">{t.title}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">{t.lead(scoreCount)}</p>
      <ul className="mt-5 flex flex-wrap gap-2">
        <li>
          <a href={scoresAnchor} className={primary}>
            {t.jumpScores}
            <span aria-hidden="true">↓</span>
          </a>
        </li>
        <li>
          <a href={teachersAnchor} className={secondary}>
            {t.jumpTeachers}
            <span aria-hidden="true">↓</span>
          </a>
        </li>
        <li>
          <Link href={localizedPath(locale, pagePaths.lessons)} className={secondary}>
            {t.jumpLessons}
            <span aria-hidden="true">→</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
