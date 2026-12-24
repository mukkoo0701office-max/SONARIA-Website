import CardImage from "./CardImage";
import Link from "next/link";
import ScoreSearch from "@/components/scores/ScoreSearch";
import Disclosure from "@/components/search/Disclosure";
import { getDictionary } from "@/data/dictionaries";
import { homeCardPhotos } from "@/data/images";
import type { WorkSummary } from "@/data/works";
import type { Locale } from "@/lib/i18n";
import type { SuggestComposer } from "@/lib/scores/suggest";

type Props = {
  locale: Locale;
  works: readonly WorkSummary[]; // 公開中の作品（楽譜検索ページと同じデータ）
  composers: { id: string; name: string; href: string }[]; // 作品数の多い作曲家（ページ側で選ぶ）
  suggestComposers: (SuggestComposer & { href: string })[]; // 入力補完の作曲家候補（作品がある全員）
};

// トップページの楽譜検索。
// 2026-12-24 運営者の指示「ホーム画面の楽譜検索も同じ楽譜検索のページと同じ検索システムに。つまり同じもの」:
// 検索欄・バナー・結果は、楽譜検索ページと同じ部品（components/scores/ScoreSearch）をそのまま置く。写しは作らない（docs/decisions/0032）。
// ここが持つのは、トップのほかのカードとそろえた枠（写真・見出し）と、作曲家ページへのリンクだけ
export default function HomeScoreSearch({ locale, works, composers, suggestComposers }: Props) {
  const dict = getDictionary(locale);
  const t = dict.homeScoreSearch;
  return (
    // 結果が出てカードが縦に伸びても写真を引き伸ばさないよう、パソコンでは高さの上限を決め、送る間は見える所に留める。
    // 留める（sticky）ため、角の切り抜きは overflow-hidden ではなく overflow-clip にする
    <div className="overflow-clip rounded-card border border-line bg-card lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
      <div className="lg:sticky lg:top-[7.5rem] lg:h-full lg:max-h-[46rem]">
        <CardImage photo={homeCardPhotos.scores} alt={dict.images.homeCardScores} />
      </div>
      <div className="min-w-0 p-5 sm:p-8">
        <p className="text-[12px] font-semibold tracking-wide text-muted">{t.kicker}</p>
        <h2 id="score-search-heading" className="mt-1 text-xl font-bold sm:text-2xl">
          {t.heading}
        </h2>
        <p className="mt-1 text-sm text-muted">{works.length > 0 ? t.leadWithCount(works.length) : t.lead}</p>

        <ScoreSearch locale={locale} works={works} suggestComposers={suggestComposers} variant="home" />

        {/* 作曲家から探す（2026-12-09 運営者の指示: 畳む） */}
        {composers.length > 0 && (
          <Disclosure summary={t.byComposer} className="mt-5">
            <ul className="-mx-1 flex flex-wrap gap-2 px-1">
              {composers.map((c) => (
                <li key={c.id} className="flex-none">
                  <Link href={c.href} className="inline-block rounded-full border border-line bg-card px-3 py-1.5 text-[13px] hover:border-navy">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </Disclosure>
        )}
        <p className="mt-4 text-xs text-muted">{t.freeNote}</p>
      </div>
    </div>
  );
}
