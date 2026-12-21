"use client";

import CardImage from "./CardImage";
import { homeCardPhotos } from "@/data/images";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Chip from "@/components/ui/Chip";
import Disclosure from "@/components/search/Disclosure";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { formationGroups, genres, instruments, type Formation, type Genre, type Instrument, type WorkSummary } from "@/data/works";
import { localizedPath, type Locale } from "@/lib/i18n";
import { countBy, filtersToSearch, initialFilters, looseMode, matchesFilters, playersKey, sheetKeys, type ScoreFilters } from "@/lib/scores/filters";
import { playerCounts, sheetKinds, type PlayersFilter, type SheetFilter } from "@/lib/scores/sheetType";
import type { SuggestComposer } from "@/lib/scores/suggest";
import ScoreSuggestInput, { saveRecent, type SuggestValue } from "@/components/scores/ScoreSuggestInput";
import { sanitizeSelection } from "@/lib/scores/stages";

type Props = {
  locale: Locale;
  works: readonly WorkSummary[]; // 公開中の作品（楽譜検索ページと同じデータ。件数の表示に使う）
  composers: { id: string; name: string; href: string }[]; // 作品数の多い作曲家（ページ側で選ぶ）
  formations: readonly Formation[]; // 掲載作品がある編成だけ（ページ側でカタログから作る）
  suggestComposers?: (SuggestComposer & { href: string })[]; // 入力補完の作曲家候補（作品がある全員。ページ側で作る）
};

// トップページの楽譜検索（PR #24 §3 で改修）。
// 1. 曲名・作曲家（日英・別名・作品番号を横断）  2. 編成・楽器・譜面の種類（セレクト）  3. 種類・演奏人数のチップ（畳む）  4. 作曲家から探す（畳む）
// 条件を変えるたびに該当件数を表示し、「この条件で探す」で楽譜検索ページへ同じ条件（URL のクエリ）を引き継ぐ。
// 判定は lib/scores/filters.ts を楽譜検索ページと共有するため、件数は検索ページと一致する
export default function ScoreQuickSearch({ locale, works, composers, formations, suggestComposers = [] }: Props) {
  const dict = getDictionary(locale);
  const t = dict.homeScoreSearch;
  const s = dict.scores;
  const router = useRouter();
  const [filters, setFilters] = useState<ScoreFilters>(initialFilters);

  const total = works.length;
  // 検索ページと同じ判定（すべての語に当たる作品が無ければ1語でも当たれば数える）で数え、件数をそろえる
  const loose = useMemo(() => looseMode(works, filters), [works, filters]);
  const count = useMemo(() => works.filter((w) => matchesFilters(w, filters, undefined, loose)).length, [works, filters, loose]);
  const counts = useMemo(
    () => ({
      players: countBy(works, filters, "players", playersKey, loose),
      sheet: countBy(works, filters, "sheet", sheetKeys, loose),
      inst: countBy(works, filters, "inst", (w) => w.instruments, loose),
      fmt: countBy(works, filters, "fmt", (w) => w.formations ?? [w.formation], loose),
      genre: countBy(works, filters, "genre", (w) => [w.genre], loose),
    }),
    [works, filters, loose],
  );
  const dirty = filtersToSearch(filters) !== "";
  const scoresPath = localizedPath(locale, pagePaths.scores);
  // 畳んだ「種類・演奏人数」の見出しと、選択中の条件（見出しの横に出す）
  const sep = locale === "ja" ? "・" : " / ";
  const genrePlayersLabel = `${s.genre}${sep}${s.players}`;
  const chipNote = [filters.genre !== "all" ? s.genreOptions[filters.genre] : "", filters.players !== "all" ? s.playersOptions[filters.players] : ""].filter(Boolean).join(sep);

  // 入力補完（components/scores/ScoreSuggestInput）。作曲家 → 曲種 → 作品番号を検索欄の中で選ぶ。
  // 候補を選んだだけではページを移らない（2026-12-01 運営者の確定仕様）。移るのは「この条件で探す」と Enter のときだけ
  // 編成・楽器・種類・時代・人数は、検索欄のチップとこのカードの絞り込みで同じ条件を共有する（2026-12-05）
  const suggestValue: SuggestValue = {
    sel: { composer: filters.composer === "all" ? "" : filters.composer, form: filters.kind === "all" ? "" : filters.kind, work: filters.work },
    q: filters.q,
    facets: {
      ...(filters.fmt !== "all" ? { fmt: filters.fmt } : {}),
      ...(filters.inst !== "all" ? { inst: filters.inst } : {}),
      ...(filters.genre !== "all" ? { genre: filters.genre } : {}),
      ...(filters.era !== "all" ? { era: filters.era } : {}),
      ...(filters.players !== "all" ? { players: filters.players } : {}),
    },
  };
  function onSuggestChange(v: SuggestValue) {
    const fx = v.facets ?? {};
    update({ composer: v.sel.composer || "all", kind: v.sel.form || "all", work: v.sel.work, q: v.q, fmt: fx.fmt ?? "all", inst: fx.inst ?? "all", genre: fx.genre ?? "all", era: fx.era ?? "all", players: fx.players ?? "all" });
  }
  function go(f: ScoreFilters) {
    const sel = sanitizeSelection(works, { composer: f.composer === "all" ? "" : f.composer, form: f.kind === "all" ? "" : f.kind, work: f.work });
    router.push(`${scoresPath}${filtersToSearch({ ...f, composer: sel.composer || "all", kind: sel.form || "all", work: sel.work })}`);
  }

  function update(patch: Partial<ScoreFilters>) {
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    saveRecent(filters.q);
    go(filters);
  }

  const selectClass = "w-full rounded-control border border-muted bg-card p-[11px] text-[14px] text-ink";
  // 件数 0 の選択肢は出さない（選択中なら残す）。件数はほかの条件を適用した数
  const withCount = (label: string, n: number | undefined) => (locale === "ja" ? `${label}（${n ?? 0}）` : `${label} (${n ?? 0})`);

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
      <CardImage photo={homeCardPhotos.scores} alt={dict.images.homeCardScores} />
      <div className="p-5 sm:p-8">
      <p className="text-[12px] font-semibold tracking-wide text-muted">{t.kicker}</p>
      <h2 id="score-search-heading" className="mt-1 text-xl font-bold sm:text-2xl">
        {t.heading}
      </h2>
      <p className="mt-1 text-sm text-muted">{total > 0 ? t.leadWithCount(total) : t.lead}</p>

      <form onSubmit={handleSubmit} className="mt-5 grid gap-4">
        {/* 1. 曲名・作曲家 */}
        <div className="grid gap-[7px]">
          <label htmlFor="quick-score-q" className="text-[13px] font-semibold">
            {t.keyword}
          </label>
          <ScoreSuggestInput
            id="quick-score-q"
            locale={locale}
            value={suggestValue}
            onChange={onSuggestChange}
            onSubmit={(v) => go({ ...filters, fmt: v.facets?.fmt ?? "all", inst: v.facets?.inst ?? "all", genre: v.facets?.genre ?? "all", era: v.facets?.era ?? "all", players: v.facets?.players ?? "all", composer: v.sel.composer || "all", kind: v.sel.form || "all", work: v.sel.work, q: v.q })}
            works={works}
            composers={suggestComposers}
            placeholder={t.placeholder}
            className="w-full rounded-control border border-muted bg-card px-[14px] py-[10px] text-[16px] text-ink"
          />
        </div>

        {/* 2. 編成（まとまりごとの選択肢）・楽器・譜面の種類（コンパクトに 1 行。スマホは 2 列） */}
        <fieldset className="min-w-0">
          <legend className="mb-[7px] text-[13px] font-semibold">{t.narrow}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <label htmlFor="quick-score-fmt" className="sr-only">
                {s.formation}
              </label>
              <select id="quick-score-fmt" value={filters.fmt} onChange={(e) => update({ fmt: e.target.value as "all" | Formation })} className={selectClass}>
                <option value="all">
                  {s.formation}: {s.all}
                </option>
                {formationGroups.map((g) => {
                  const items = g.items.filter((v) => formations.includes(v) && ((counts.fmt.get(v) ?? 0) > 0 || v === filters.fmt));
                  if (!items.length) return null;
                  return (
                    <optgroup key={g.key} label={s.formationGroups[g.key]}>
                      {items.map((v) => (
                        <option key={v} value={v}>
                          {withCount(s.formationOptions[v], counts.fmt.get(v))}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="quick-score-inst" className="sr-only">
                {s.instrument}
              </label>
              <select id="quick-score-inst" value={filters.inst} onChange={(e) => update({ inst: e.target.value as "all" | Instrument })} className={selectClass}>
                <option value="all">
                  {s.instrument}: {s.all}
                </option>
                {instruments
                  .filter((v) => (counts.inst.get(v) ?? 0) > 0 || v === filters.inst)
                  .map((v) => (
                    <option key={v} value={v}>
                      {withCount(s.instrumentOptions[v], counts.inst.get(v))}
                    </option>
                  ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="quick-score-sheet" className="sr-only">
                {s.sheet}
              </label>
              <select id="quick-score-sheet" value={filters.sheet} onChange={(e) => update({ sheet: e.target.value as SheetFilter })} className={selectClass}>
                <option value="all">
                  {s.sheet}: {s.all}
                </option>
                {sheetKinds
                  .filter((v) => (counts.sheet.get(v) ?? 0) > 0 || v === filters.sheet)
                  .map((v) => (
                    <option key={v} value={v}>
                      {withCount(s.sheetOptions[v], counts.sheet.get(v))}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </fieldset>

        {/* 3. 種類・演奏人数（2026-12-09 運営者の指示: 畳む。選択中は開いておき、選んだものを見出しに出す。components/search/Disclosure） */}
        {/* 「条件をクリア」は畳みの見出しの右に置く（2026-12-19 運営者の指示。楽譜検索ページの絞り込みと同じ） */}
        <Disclosure
          summary={genrePlayersLabel}
          note={chipNote || undefined}
          defaultOpen={chipNote !== ""}
          aside={
            dirty ? (
              <button type="button" onClick={() => setFilters(initialFilters)} className="tactile whitespace-nowrap rounded-control border border-navy bg-card px-3 py-[6px] text-[13px] font-semibold text-navy hover:bg-subtle">
                {t.clear}
              </button>
            ) : null
          }
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <ChipRow
              legend={s.genre}
              allLabel={s.all}
              value={filters.genre}
              options={genres.map((v) => ({ value: v, label: s.genreOptions[v], n: counts.genre.get(v) ?? 0 }))}
              onChange={(v) => update({ genre: v as "all" | Genre })}
            />
            <ChipRow
              legend={s.players}
              allLabel={s.all}
              value={filters.players}
              options={playerCounts.map((v) => ({ value: v, label: s.playersOptions[v], n: counts.players.get(v) ?? 0 }))}
              onChange={(v) => update({ players: v as PlayersFilter })}
            />
          </div>
        </Disclosure>

        {/* 件数と「この条件で探す」。「すべての楽譜を見る」は使わないので外した（2026-12-19 運営者の指示） */}
        <div className="grid gap-3 border-t border-line pt-4 sm:flex sm:flex-wrap sm:items-center">
          <p aria-live="polite" className="text-[14px] sm:mr-auto">
            {count === 0 ? <span className="font-bold">{t.noMatch}</span> : <span className="font-bold tabular-nums">{t.resultCount(count, total)}</span>}
          </p>
          <button
            type="submit"
            disabled={count === 0}
            className="tactile rounded-button border border-navy bg-navy px-6 py-[13px] text-[15px] font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.submitWithCount(count)}
          </button>
        </div>
      </form>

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

// チップの 1 行。スマホでは横にスクロールして縦幅を取りすぎないようにする
function ChipRow({ legend, allLabel, value, options, onChange }: { legend: string; allLabel: string; value: string; options: { value: string; label: string; n: number }[]; onChange: (v: string) => void }) {
  const visible = options.filter((o) => o.n > 0 || o.value === value);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-[7px] text-[13px] font-semibold">{legend}</legend>
      <div className="-mx-1 flex gap-[7px] overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        <div className="flex-none">
          <Chip pressed={value === "all"} onClick={() => onChange("all")}>
            {allLabel}
          </Chip>
        </div>
        {visible.map((o) => (
          <div key={o.value} className="flex-none">
            <Chip pressed={value === o.value} onClick={() => onChange(value === o.value ? "all" : o.value)}>
              {o.label}
              <span className="ml-1 text-[11px] opacity-70">{o.n}</span>
            </Chip>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
