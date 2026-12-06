"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import WorkCard from "@/components/scores/WorkCard";
import Chip from "@/components/ui/Chip";
import Pagination from "@/components/ui/Pagination";
import { getDictionary } from "@/data/dictionaries";
import { eras, formationGroups, genres, instruments, type Formation, type WorkSummary } from "@/data/works";
import { countBy, formOf, filtersFromSearch, filtersToSearch, initialFilters, matchesFilters, playersKey, sheetKeys, sortValues, type FacetKey, type ScoreFilters, type SortKey } from "@/lib/scores/filters";
import { playerCounts, sheetKinds } from "@/lib/scores/sheetType";
import { jaOrEn, tr, type Locale } from "@/lib/i18n";
import ScoreSuggestInput, { saveRecent, type SuggestValue } from "@/components/scores/ScoreSuggestInput";
import { sanitizeSelection } from "@/lib/scores/stages";
import { FORMS, formLabel } from "@/lib/scores/forms";
import { didYouMean, type SuggestComposer } from "@/lib/scores/suggest";

// 承認済みプロトタイプ（prototypes/score-search-ui-v1.html）の検索 UI を部品化したもの。
// 振る舞いの基準: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md「Search page reference interaction contract」
// 2026-11-27 改訂（運営者の要望）: 絞り込みを「楽器」「編成」「種類」「作曲家」「時代」に変更し、
// 各選択肢に件数を表示する（0 件になる選択肢は出さない）。チップの見た目・配色は基準のまま。
// 2026-11-29 改訂（運営者の要望）: 並びを「種類 → 演奏人数 → 編成 → 作曲家 → 楽器」、譜面の種類・時代は詳細検索へ。
// 編成は「弦楽器だけ／ピアノと／管弦楽・その他」にまとめて表示。件数は「現在 n 作品を表示中（全 N 作品）」と総数を併記し、
// 絞り込みの結果を収録数の少なさと誤解させない。選択肢の件数はほかの条件を適用した数なので、人数を選ぶと合う編成だけが残る（連動）。
// 見出し（h1）はページ側の PageHero が出す。

const PER_PAGE = 10; // 2026-12-06: カードの縦幅を詰めたので 5 → 10 件

// 結果に反映した条件 → 検索欄の中身
const draftOf = (f: ScoreFilters): SuggestValue => ({ sel: { composer: f.composer === "all" ? "" : f.composer, form: f.kind === "all" ? "" : f.kind, work: f.work }, q: f.q });

// 絞り込みの条件・判定は lib/scores/filters.ts（トップページの簡易検索と共通）
type Filters = ScoreFilters;

// works・isDemoData はページ（サーバー側）から受け取る。カタログ全体をブラウザに読み込ませないため
export default function ScoreSearch({ locale, works, isDemoData, suggestComposers = [] }: { locale: Locale; works: readonly WorkSummary[]; isDemoData: boolean; suggestComposers?: (SuggestComposer & { href: string })[] }) {
  const dict = getDictionary(locale);
  const t = dict.scores;
  const [filters, setFilters] = useState<Filters>(initialFilters);
  // 検索欄の中身（選んだ条件と打っている文字）。「この条件で探す」か Enter を押すまで結果には反映しない（2026-12-01 運営者の確定仕様）
  const [draft, setDraft] = useState<SuggestValue>(() => draftOf(initialFilters));
  const [ready, setReady] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<ReadonlySet<number>>(new Set());
  const resultsRef = useRef<HTMLDivElement>(null);
  // スマホでは絞り込みを折りたたみ、検索欄のすぐ下に件数と結果を出す（2026-12-05 運営者の指示: 結果までが長すぎる）。PC（lg 以上）は常に表示
  const [filtersOpen, setFiltersOpen] = useState(false);

  // 静的書き出しのため、クエリはマウント後にブラウザから読む
  useEffect(() => {
    setFilters(filtersFromSearch(window.location.search));
    setReady(true);
    const onPopState = () => setFilters(filtersFromSearch(window.location.search));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // 結果に反映した条件が変わったら（URL の読み込み・戻る・下の絞り込み・条件を外す）、検索欄の中身もそれに合わせる
  useEffect(() => {
    setDraft(draftOf(filters));
  }, [filters.composer, filters.kind, filters.work, filters.q, filters.fmt, filters.inst, filters.genre, filters.era, filters.players]); // eslint-disable-line react-hooks/exhaustive-deps

  // 条件が変わったら URL を更新する（履歴は増やさない）
  useEffect(() => {
    if (!ready) return;
    const next = `${window.location.pathname}${filtersToSearch(filters)}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", next);
    }
  }, [filters, ready]);

  const results = useMemo(
    () =>
      works
        .filter((w) => matchesFilters(w, filters))
        .sort((a, b) => {
          if (filters.sort === "pdfCount") return b.pdfCount - a.pdfCount;
          if (filters.sort === "composer") return tr(a.composer, locale).localeCompare(tr(b.composer, locale), locale) || tr(a.title, locale).localeCompare(tr(b.title, locale), locale);
          return tr(a.title, locale).localeCompare(tr(b.title, locale), locale);
        }),
    [filters, locale, works],
  );

  const counts = useMemo(
    () => ({
      players: countBy(works, filters, "players", playersKey),
      sheet: countBy(works, filters, "sheet", sheetKeys),
      inst: countBy(works, filters, "inst", (w) => w.instruments),
      fmt: countBy(works, filters, "fmt", (w) => [w.formation]),
      genre: countBy(works, filters, "genre", (w) => [w.genre]),
      kind: countBy(works, filters, "kind", (w) => {
        const f = formOf(w);
        return f ? [f] : [];
      }),
      composer: countBy(works, filters, "composer", (w) => [w.composerId]),
      era: countBy(works, filters, "era", (w) => [w.era]),
    }),
    [filters, works],
  );

  // 作曲家の選択肢（作品数の多い順。表示名は作品データから）
  const composerOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const w of works) names.set(w.composerId, tr(w.composer, locale));
    return [...names.entries()]
      .map(([id, name]) => ({ id, name, n: counts.composer.get(id) ?? 0 }))
      .filter((c) => c.n > 0 || c.id === filters.composer)
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, locale));
  }, [works, counts.composer, filters.composer, locale]);

  // 曲種の選択肢（曲名から自動判定。件数の多い順、同数なら一覧の順）
  const kindOptions = useMemo(() => {
    const order = new Map(FORMS.map((f, i) => [f.id, i]));
    return FORMS.map((f) => ({ id: f.id, name: formLabel(f.id, locale), n: counts.kind.get(f.id) ?? 0 }))
      .filter((k) => k.n > 0 || k.id === filters.kind)
      .sort((a, b) => b.n - a.n || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [counts.kind, filters.kind, locale]);

  // 0 件のとき: 作曲家名の打ち間違いを「もしかして」で示す
  const suggestions = useMemo(() => (filters.q.trim() ? didYouMean(filters.q, suggestComposers, null, jaOrEn(locale)) : []), [filters.q, suggestComposers, locale]);

  // 検索欄で「この条件で探す」・Enter: 選んだ条件（作曲家・曲種・作品）と文字を結果に反映する（URL に残る）。
  // 候補を選んだだけではここを通らない
  function onSubmit(v: SuggestValue) {
    const sel = sanitizeSelection(works, v.sel);
    // 検索欄で選んだ編成・楽器などの絞り込みも結果に反映する（下の絞り込みと同じ条件）
    const fx = v.facets ?? {};
    update({ composer: sel.composer || "all", kind: sel.form || "all", work: sel.work, q: v.q, ...(fx.fmt ? { fmt: fx.fmt } : {}), ...(fx.inst ? { inst: fx.inst } : {}), ...(fx.genre ? { genre: fx.genre } : {}), ...(fx.era ? { era: fx.era } : {}), ...(fx.players ? { players: fx.players } : {}) });
    setFiltersOpen(false);
    // スマホでは検索したら結果の先頭へ（PC は絞り込みが折り返して短く収まるので動かさない）
    if (window.matchMedia("(max-width: 1023px)").matches) showResultsTop();
  }

  // 結果の先頭（件数の枠）へ移動する。動きを減らす設定ではアニメーションしない
  function showResultsTop() {
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
  }

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const page = Math.min(filters.page, totalPages);
  const pageItems = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // 条件を変えたら 1 ページ目に戻す。作曲家・曲種を変えたら、選んでいた作品は外す（別の作曲家の作品が残らないように）
  function update(patch: Partial<Omit<Filters, "page">>) {
    setFilters((prev) => {
      const changed = ("composer" in patch && patch.composer !== prev.composer) || ("kind" in patch && patch.kind !== prev.kind);
      return { ...prev, ...(changed && !("work" in patch) ? { work: "" } : {}), ...patch, page: 1 };
    });
  }

  function toggleFavorite(id: number) {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // 選択中の条件（外すボタン付きで一覧にする）。キーワードも 1 つの条件として出す
  const active: { key: FacetKey | "q" | "work"; label: string }[] = [];
  if (filters.q.trim()) active.push({ key: "q", label: t.keywordChip(filters.q.trim()) });
  if (filters.genre !== "all") active.push({ key: "genre", label: t.genreOptions[filters.genre] });
  if (filters.kind !== "all") active.push({ key: "kind", label: `${t.kind}: ${formLabel(filters.kind, locale)}` });
  if (filters.players !== "all") active.push({ key: "players", label: `${t.players}: ${t.playersOptions[filters.players]}` });
  if (filters.fmt !== "all") active.push({ key: "fmt", label: t.formationOptions[filters.fmt] });
  if (filters.composer !== "all") active.push({ key: "composer", label: composerOptions.find((c) => c.id === filters.composer)?.name ?? filters.composer });
  const chosenWork = filters.work ? works.find((w) => w.slug === filters.work) : undefined;
  if (filters.work) active.push({ key: "work", label: tr(chosenWork?.title, locale) || filters.work });
  if (filters.inst !== "all") active.push({ key: "inst", label: t.instrumentOptions[filters.inst] });
  if (filters.era !== "all") active.push({ key: "era", label: t.eraOptions[filters.era] });
  if (filters.sheet !== "all") active.push({ key: "sheet", label: t.sheetOptions[filters.sheet] });
  const filtered = active.length > 0;
  const advancedCount = (filters.sheet !== "all" ? 1 : 0) + (filters.era !== "all" ? 1 : 0);
  // 絞り込み（検索欄以外）で選んでいる数。スマホの折りたたみボタンに出す
  const facetActive = (filters.genre !== "all" ? 1 : 0) + (filters.players !== "all" ? 1 : 0) + (filters.fmt !== "all" ? 1 : 0) + (filters.composer !== "all" ? 1 : 0) + (filters.kind !== "all" ? 1 : 0) + (filters.inst !== "all" ? 1 : 0) + advancedCount;

  function clearAll() {
    setFilters({ ...initialFilters, sort: filters.sort });
    setOpenId(null);
  }

  return (
    <div>
      <div className="my-4 grid gap-[7px]">
        <ScoreSuggestInput
          id="score-q"
          locale={locale}
          value={draft}
          onChange={setDraft}
          onSubmit={onSubmit}
          works={works}
          composers={suggestComposers}
          placeholder={t.placeholder}
          ariaLabel={t.searchLabel}
          showSubmit
          className="w-full rounded-control border border-muted bg-card px-[13px] py-[9px] text-ink"
        />
      </div>

      {/* スマホ: 絞り込みは折りたたみ（選んだ数をボタンに出す）。PC: 常に表示 */}
      <button
        type="button"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
        aria-controls="score-filters"
        className="mb-1 flex w-full items-center justify-between rounded-control border border-muted bg-card px-[13px] py-[11px] text-[14px] font-semibold text-ink lg:hidden"
      >
        <span>
          {t.filterToggle}
          {facetActive > 0 && <span className="ml-1 font-normal text-muted">{t.filterActive(facetActive)}</span>}
        </span>
        <span aria-hidden="true">{filtersOpen ? "▲" : "▼"}</span>
      </button>
      <div id="score-filters" className={filtersOpen ? "block" : "hidden lg:block"}>
        <FacetChips
          legend={t.genre}
          allLabel={t.all}
          value={filters.genre}
          options={genres.map((v) => ({ value: v, label: t.genreOptions[v], n: counts.genre.get(v) ?? 0 }))}
          onChange={(v) => update({ genre: v })}
        />
        <FacetChips
          legend={t.players}
          allLabel={t.all}
          value={filters.players}
          options={playerCounts.map((v) => ({ value: v, label: t.playersOptions[v], n: counts.players.get(v) ?? 0 }))}
          onChange={(v) => update({ players: v })}
        />
        <FormationChips
          legend={t.formation}
          allLabel={t.all}
          value={filters.fmt}
          groups={formationGroups.map((g) => ({ label: t.formationGroups[g.key], options: g.items.map((v) => ({ value: v, label: t.formationOptions[v], n: counts.fmt.get(v) ?? 0 })) }))}
          onChange={(v) => update({ fmt: v })}
        />

        <div className="my-3 grid gap-[7px]">
          <label htmlFor="composer" className="text-[13px] font-semibold">
            {t.composer}
          </label>
          <select
            id="composer"
            value={filters.composer}
            onChange={(event) => update({ composer: event.target.value })}
            className="w-full rounded-control border border-muted bg-card p-[13px] text-ink"
          >
            <option value="all">{t.composerAll}</option>
            {composerOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}（{c.n}）
              </option>
            ))}
          </select>
        </div>

        {/* 曲種（バラード・ヴァイオリン協奏曲など。曲名から自動判定し、判定できない曲は「すべて」にだけ数える） */}
        {kindOptions.length > 0 && (
          <div className="my-3 grid gap-[7px]">
            <label htmlFor="score-kind" className="text-[13px] font-semibold">
              {t.kind}
            </label>
            <select id="score-kind" value={filters.kind} onChange={(event) => update({ kind: event.target.value })} className="w-full rounded-control border border-muted bg-card p-[13px] text-ink">
              <option value="all">
                {t.kind}: {t.all}
              </option>
              {kindOptions.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}（{k.n}）
                </option>
              ))}
            </select>
          </div>
        )}

        <FacetChips
          legend={t.instrument}
          help={t.instrumentHelp}
          allLabel={t.all}
          value={filters.inst}
          options={instruments.map((v) => ({ value: v, label: t.instrumentOptions[v], n: counts.inst.get(v) ?? 0 }))}
          onChange={(v) => update({ inst: v })}
        />

        {/* 譜面の種類・時代は使う頻度が低いので折りたたむ（選択中は開いておき、選択数を見出しに出す） */}
        <details open={advancedCount > 0 || undefined}>
          <summary className="cursor-pointer py-3 text-[13px] font-semibold">
            {t.advanced}
            {advancedCount > 0 && <span className="ml-2 font-normal text-muted">{t.advancedActive(advancedCount)}</span>}
          </summary>
          <FacetChips
            legend={t.sheet}
            help={t.sheetHelp}
            allLabel={t.all}
            value={filters.sheet}
            options={sheetKinds.map((v) => ({ value: v, label: t.sheetOptions[v], n: counts.sheet.get(v) ?? 0 }))}
            onChange={(v) => update({ sheet: v })}
          />
          <FacetChips
            legend={t.era}
            allLabel={t.all}
            value={filters.era}
            options={eras.map((v) => ({ value: v, label: t.eraOptions[v], n: counts.era.get(v) ?? 0 }))}
            onChange={(v) => update({ era: v })}
          />
        </details>
        <button
          type="button"
          onClick={() => {
            setFiltersOpen(false);
            showResultsTop();
          }}
          className="mt-2 w-full rounded-button bg-navy px-5 py-3 text-[15px] font-bold text-white hover:brightness-110 lg:hidden"
        >
          {t.showResults(results.length)}
        </button>
      </div>

      {/* 件数と選択中の条件。総数を併記し、絞り込みの結果だと分かるようにする */}
      <div ref={resultsRef} className="mb-3.5 mt-5 scroll-mt-24 rounded-card border border-line bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="score-result-count" aria-live="polite" className="text-[15px]">
            <span className="font-bold tabular-nums">{filtered ? t.showing(results.length, works.length) : t.allCount(works.length)}</span>
          </p>
          {filtered && (
            <button type="button" onClick={clearAll} className="rounded-full border border-navy bg-card px-4 py-2 text-[13px] font-semibold text-navy hover:bg-subtle">
              {t.reset}
            </button>
          )}
        </div>
        {filtered && (
          <div className="mt-3 flex flex-wrap items-center gap-[7px]" role="group" aria-label={t.active}>
            <span className="text-xs text-muted">{t.active}:</span>
            {active.map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={() => update(a.key === "q" ? { q: "" } : a.key === "work" ? { work: "" } : ({ [a.key]: "all" } as Partial<Filters>))}
                aria-label={t.removeFilter(a.label)}
                className="rounded-full border border-navy bg-card px-[11px] py-[5px] text-[13px] text-navy hover:bg-subtle"
              >
                {a.label} <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="sort" className="text-xs text-muted">
          {t.sort}
        </label>
        <select
          id="sort"
          value={filters.sort}
          onChange={(event) => update({ sort: event.target.value as SortKey })}
          className="w-[180px] rounded-control border border-muted bg-card p-[13px] text-ink"
        >
          {sortValues.map((value) => (
            <option key={value} value={value}>
              {t.sortOptions[value]}
            </option>
          ))}
        </select>
      </div>

      <section aria-label={t.resultsLabel}>
        {pageItems.map((work) => (
          <WorkCard
            key={work.id}
            work={work}
            locale={locale}
            t={t}
            open={openId === work.id}
            favorite={favorites.has(work.id)}
            onToggleOpen={() => setOpenId((prev) => (prev === work.id ? null : work.id))}
            onToggleFavorite={() => toggleFavorite(work.id)}
          />
        ))}
        {results.length === 0 && (
          <div role="status" className="my-6 rounded-card border border-line bg-card p-6 text-center">
            <p className="font-bold">{t.emptyTitle}</p>
            <p className="mt-1 text-sm text-muted">{t.emptyBody}</p>
            {suggestions.length > 0 && (
              <p className="mt-3 text-[14px]">
                {dict.homeScoreSearch.suggestDidYouMean}:{" "}
                {suggestions.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && (locale === "ja" ? "、" : ", ")}
                    <button type="button" onClick={() => { saveRecent(filters.q); update({ composer: c.id, q: "" }); }} className="font-semibold text-navy underline">
                      {c.name}
                    </button>
                  </span>
                ))}
              </p>
            )}
            <button type="button" onClick={clearAll} className="mt-4 rounded-button bg-navy px-5 py-3 text-[15px] font-bold text-white hover:brightness-110">
              {t.showAll}
            </button>
          </div>
        )}
      </section>

      <Pagination
        page={page}
        totalPages={totalPages}
        prevLabel={t.pagePrev}
        nextLabel={t.pageNext}
        onChange={(next) => {
          setFilters((prev) => ({ ...prev, page: next }));
          setOpenId(null);
          // ページを送ったら件数の位置（結果の先頭）へ戻す
          resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        }}
      />

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-[15px] text-xs text-muted">
        <span>{isDemoData ? t.demo : null}</span>
        <span>
          {t.saved}: {favorites.size}
        </span>
      </div>
    </div>
  );
}

type FacetOption<T extends string> = { value: T; label: string; n: number };

// 絞り込みのチップ列。件数 0 の選択肢は出さない（選択中なら残す）。
// スマホでは 1 行で横にスクロールし、縦幅を取りすぎないようにする。幅に余裕があれば折り返す
function FacetChips<T extends string>({ legend, help, allLabel, value, options, onChange }: { legend: string; help?: string; allLabel: string; value: "all" | T; options: FacetOption<T>[]; onChange: (v: "all" | T) => void }) {
  const visible = options.filter((o) => o.n > 0 || o.value === value);
  if (visible.length === 0) return null;
  return (
    <fieldset className="my-3 min-w-0">
      <legend className="mb-[7px] text-[13px] font-semibold">
        {legend}
        {help && <span className="ml-2 text-xs font-normal text-muted">{help}</span>}
      </legend>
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

// 編成のチップ。「弦楽器だけ／ピアノと／管弦楽・その他」のまとまりごとに小見出しを付ける。件数 0 の選択肢・まとまりは出さない
function FormationChips({ legend, allLabel, value, groups, onChange }: { legend: string; allLabel: string; value: "all" | Formation; groups: { label: string; options: FacetOption<Formation>[] }[]; onChange: (v: "all" | Formation) => void }) {
  const visible = groups.map((g) => ({ ...g, options: g.options.filter((o) => o.n > 0 || o.value === value) })).filter((g) => g.options.length > 0);
  if (visible.length === 0) return null;
  return (
    <fieldset className="my-3 min-w-0">
      <legend className="mb-[7px] text-[13px] font-semibold">{legend}</legend>
      <div className="mb-[7px]">
        <Chip pressed={value === "all"} onClick={() => onChange("all")}>
          {allLabel}
        </Chip>
      </div>
      <div className="grid gap-2">
        {visible.map((g) => (
          <div key={g.label} className="min-w-0 sm:flex sm:items-start sm:gap-3">
            <p className="mb-1 text-xs text-muted sm:mb-0 sm:w-28 sm:flex-none sm:pt-[9px]">{g.label}</p>
            <div className="-mx-1 flex gap-[7px] overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
              {g.options.map((o) => (
                <div key={o.value} className="flex-none">
                  <Chip pressed={value === o.value} onClick={() => onChange(value === o.value ? "all" : o.value)}>
                    {o.label}
                    <span className="ml-1 text-[11px] opacity-70">{o.n}</span>
                  </Chip>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
