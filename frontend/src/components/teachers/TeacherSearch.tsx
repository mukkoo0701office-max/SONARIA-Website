"use client";

import Link from "next/link";
import TeacherHowItWorks from "@/components/teachers/TeacherHowItWorks";
import TeacherRegisterCta from "@/components/teachers/TeacherRegisterCta";
import { Fragment, useEffect, useMemo, useState } from "react";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import TeacherCard from "@/components/teachers/TeacherCard";
import TeacherSuggestInput from "@/components/teachers/TeacherSuggestInput";
import Chip from "@/components/ui/Chip";
import Disclosure from "@/components/search/Disclosure";
import FilterPanel from "@/components/search/FilterPanel";
import Pagination from "@/components/ui/Pagination";
import AreaPicker from "@/components/places/AreaPicker";
import { getDictionary } from "@/data/dictionaries";
import { findPrefecture } from "@/data/prefectures";
import { pagePaths } from "@/data/site";
import {
  audiences,
  instrumentCategories,
  instrumentCategoryOf,
  lessonFormats,
  showsDemoTeachers,
  type Audience,
  type Teacher,
  type LessonFormat,
} from "@/data/teachers";
import { localizedPath, type Locale } from "@/lib/i18n";
import { normalizeForSearch } from "@/lib/normalize";
import { useTeachers } from "@/lib/teachers/useTeachers";
import { sortByArea, type AreaTier } from "@/lib/places/areas";
import { usePlaces } from "@/lib/places/usePlaces";
import {
  buildTeacherQuery,
  initialTeacherFilters,
  teacherFiltersFromSearch,
  type GenderFilter,
  type TeacherFilters,
  type TeacherSort,
} from "@/lib/teacherQuery";

// 講師検索。仕様: docs/SONARIA_TEACHER_DIRECTORY_UI_SPEC_v1.0.md（承認済み B案）
// 操作感は楽譜検索と同じ部品をそろえる。料金の項目・絞り込みは作らない。
const PER_PAGE = 9; // 2026-12-05: 広告を 3 人ごとに入れるため 9 人（広告はページ内に 2 枠。ページ送りの隣には置かない）
const AD_EVERY = 3; // 広告を入れる間隔（講師の人数）

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function TeacherSearch({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.teachers;
  // 掲載中の講師はページを開いたときにデータベースから読む（決定 0014。lib/teachers/useTeachers.ts）
  const { status, teachers, retry } = useTeachers();
  // 市区町村の位置（近い順の並べ替えに使う。読めなければ都道府県だけで並べる）
  const places = usePlaces();
  const [filters, setFilters] = useState<TeacherFilters>(initialTeacherFilters);
  const [ready, setReady] = useState(false);
  // スマホでは楽器・地域などの絞り込みを折りたたみ、検索欄のすぐ下に結果を出す（楽譜検索と同じ。2026-12-05）
  const [filtersOpen, setFiltersOpen] = useState(false);

  // 静的書き出しのため、クエリはマウント後にブラウザから読む（トップの簡易検索からの条件もここで受け取る）
  useEffect(() => {
    setFilters(teacherFiltersFromSearch(window.location.search));
    setReady(true);
    const onPopState = () => setFilters(teacherFiltersFromSearch(window.location.search));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const next = `${window.location.pathname}${buildTeacherQuery(filters)}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", next);
    }
  }, [filters, ready]);

  // ignoreQ: 入力補完の件数を数えるとき、打ちかけの文字（キーワード）は条件に含めない
  const filterTeachers = (ignoreQ: boolean) => {
    const q = ignoreQ ? "" : normalizeForSearch(filters.q.trim());
    return teachers
      .filter((teacher) => {
        if (q) {
          const pref = findPrefecture(teacher.prefectureCode);
          const haystack = normalizeForSearch(
            [
              teacher.displayName.ja,
              teacher.displayName.en,
              teacher.nameKana,
              teacher.nameRomaji,
              ...teacher.instruments.flatMap((i) => [dict.teachers.instruments[i], i]),
              pref?.ja ?? "",
              pref?.en ?? "",
              teacher.station?.ja ?? "",
              teacher.station?.en ?? "",
            ].join(" "),
          );
          if (!haystack.includes(q)) return false;
        }
        if (filters.category !== "all" && !teacher.instruments.some((i) => instrumentCategoryOf[i] === filters.category)) {
          return false;
        }
        // 個別の楽器（検索欄の入力補完で選んだとき）
        if (filters.inst !== "all" && !teacher.instruments.includes(filters.inst)) return false;
        // 地域では隠さない（下で近い順に並べる。2026-12-13 運営者の決定・claude-hub #232 段階2）
        if (!filters.formats.every((f) => teacher.formats.includes(f))) return false;
        // 「指定なし」は全員。性別を公開していない講師は性別の絞り込みに含めない（仕様 §9）
        if (filters.gender !== "any" && teacher.gender !== filters.gender) return false;
        if (!filters.audiences.every((a) => teacher.audiences.includes(a))) return false;
        return true;
      })
      .sort((a, b) => {
        if (filters.sort === "area") {
          return a.prefectureCode.localeCompare(b.prefectureCode) || (a.nameRomaji ?? a.displayName.en).localeCompare(b.nameRomaji ?? b.displayName.en);
        }
        return locale === "ja" ? a.nameKana.localeCompare(b.nameKana, "ja") : (a.nameRomaji ?? a.displayName.en).localeCompare(b.nameRomaji ?? b.displayName.en);
      });
  };
  // 地域を選んでいれば、同じ市区町村 → 同じ都道府県 → 近い → その他 の順に並べ替える（隠さない）。段の中は近い順、同じ距離なら上の並び順
  const ranked = useMemo(() => {
    const list = filterTeachers(false);
    if (filters.pref === "all") return { results: list, tiers: null as Map<string, AreaTier> | null };
    const origin = { pref: filters.pref, muni: filters.muni === "all" ? null : filters.muni };
    const sorted = sortByArea(list, places, origin, (t) => ({ pref: t.prefectureCode, muni: t.municipalityCode ?? null }));
    return { results: sorted.map((x) => x.item), tiers: new Map(sorted.map((x) => [x.item.id, x.tier])) };
  }, [filters, locale, dict, teachers, places]); // eslint-disable-line react-hooks/exhaustive-deps
  const results = ranked.results;
  const scoped: readonly Teacher[] = useMemo(() => filterTeachers(true), [filters.category, filters.inst, filters.formats, filters.gender, filters.audiences, locale, dict, teachers]); // eslint-disable-line react-hooks/exhaustive-deps
  // 読み込み中・読めなかったときは「0 人」と言い切らない
  const loading = status === "loading" && teachers.length === 0;
  const failed = status === "error" && teachers.length === 0;

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const page = Math.min(filters.page, totalPages);
  const pageItems = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function update(patch: Partial<Omit<TeacherFilters, "page">>) {
    setFilters((prev) => ({ ...prev, ...patch, page: 1 }));
  }

  const profileBase = localizedPath(locale, `${pagePaths.teachers}profile/`);
  // 絞り込み（キーワード以外）で選んでいる数。スマホの折りたたみボタンに出す
  const activeCount = (filters.category !== "all" || filters.inst !== "all" ? 1 : 0) + (filters.pref !== "all" ? 1 : 0) + filters.formats.length + (filters.gender !== "any" ? 1 : 0) + filters.audiences.length;

  // 結果の見出しへ移る（虫眼鏡ボタン・スマホの「結果を見る」）
  const scrollToResults = () =>
    requestAnimationFrame(() => document.getElementById("teacher-results")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));

  return (
    <div>
      {/* 見出し（h1）はページ側の PageHero が出す。講師登録の案内は検索のすぐ近くに置く（PR #24 §2） */}
      <div className="my-4">
        <TeacherRegisterCta locale={locale} compact />
      </div>

      {/* 2026-12-03: 使い方（検索 → 簡易プロフィール → 講師本人へ直接連絡）を検索の前に示す */}
      {teachers.length > 0 && <TeacherHowItWorks locale={locale} />}

      {showsDemoTeachers && (
        <p role="note" className="mb-4 rounded-button border border-dashed border-gold bg-card p-3 text-[13px] leading-relaxed">
          {t.demoNotice}
        </p>
      )}

      {/* 検索欄（楽譜検索と同じ入力補完）。地域・楽器・形態・対象・性別は候補から選ぶと条件になり、それ以外はキーワードで絞る */}
      <div className="my-4">
        <TeacherSuggestInput id="teacher-q" locale={locale} filters={filters} onChange={update} scoped={scoped} label={t.keyword} placeholder={t.keywordPlaceholder} onSubmit={scrollToResults} />
      </div>

      {/* 絞り込みは画面幅にかかわらず畳む（2026-12-09 運営者の指示: 楽譜検索と同じ仕組み。components/search/FilterPanel） */}
      <FilterPanel
        id="teacher-filters"
        label={dict.scores.filterToggle}
        activeLabel={activeCount > 0 ? dict.scores.filterActive(activeCount) : null}
        open={filtersOpen}
        onToggle={() => setFiltersOpen((v) => !v)}
        showResultsLabel={t.showResults(results.length)}
        onShowResults={() => {
          setFiltersOpen(false);
          scrollToResults();
        }}
      >
      <fieldset className="my-4">
        <legend className="mb-[7px] text-[13px] font-semibold">{t.category}</legend>
        <div className="flex flex-wrap gap-[7px]">
          <Chip pressed={filters.category === "all" && filters.inst === "all"} onClick={() => update({ category: "all", inst: "all" })}>
            {t.categoryAll}
          </Chip>
          {instrumentCategories.map((c) => (
            <Chip key={c} pressed={filters.category === c || (filters.inst !== "all" && instrumentCategoryOf[filters.inst] === c)} onClick={() => update({ category: c, inst: "all" })}>
              {t.categories[c]}
            </Chip>
          ))}
        </div>
      </fieldset>

      {/* 地域（講師登録・トップの簡易検索と同じ部品）。選ぶと近い順に並べ替える（隠さない） */}
      <div className="my-4">
        <AreaPicker
          locale={locale}
          idPrefix="teacher-area"
          value={{ pref: filters.pref === "all" ? "" : filters.pref, muni: filters.muni === "all" ? null : filters.muni }}
          onChange={(v) => update({ pref: v.pref || "all", muni: v.muni ?? "all" })}
          allLabel={t.prefectureAll}
        />
        {filters.pref !== "all" && <p className="mt-2 text-[12px] leading-relaxed text-muted">{dict.areaPicker.sortNote}</p>}
      </div>
      <div>
        <fieldset className="my-4">
          <legend className="mb-[7px] text-[13px] font-semibold">{t.format}</legend>
          <div className="flex flex-wrap gap-[7px]">
            {lessonFormats.map((f: LessonFormat) => (
              <Chip key={f} pressed={filters.formats.includes(f)} onClick={() => update({ formats: toggle(filters.formats, f) })}>
                {t.formats[f]}
              </Chip>
            ))}
          </div>
        </fieldset>
      </div>

      <fieldset className="my-4">
        <legend className="mb-[7px] text-[13px] font-semibold">{t.gender}</legend>
        <div className="flex flex-wrap gap-[7px]">
          {(["any", "female", "male"] as const).map((g: GenderFilter) => (
            <Chip key={g} pressed={filters.gender === g} onClick={() => update({ gender: g })}>
              {t.genderOptions[g]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <Disclosure summary={t.advanced} note={filters.audiences.length > 0 ? dict.scores.filterActive(filters.audiences.length) : undefined} defaultOpen={filters.audiences.length > 0}>
        <fieldset className="my-2">
          <legend className="mb-[7px] text-[13px] font-semibold">{t.audience}</legend>
          <div className="flex flex-wrap gap-[7px]">
            {audiences.map((a: Audience) => (
              <Chip key={a} pressed={filters.audiences.includes(a)} onClick={() => update({ audiences: toggle(filters.audiences, a) })}>
                {t.audiences[a]}
              </Chip>
            ))}
          </div>
        </fieldset>
      </Disclosure>
      </FilterPanel>

      <div id="teacher-results" className="mb-3.5 mt-6 flex scroll-mt-32 items-center justify-between gap-3">
        <div aria-live="polite" aria-busy={loading || undefined}>
          {loading ? (
            <span className="text-[13px] text-muted">{t.loading}</span>
          ) : (
            <>
              <span className="text-[23px] font-bold">{results.length}</span> <span className="text-xs text-muted">{t.count}</span>
            </>
          )}
        </div>
        <button type="button" onClick={() => setFilters(initialTeacherFilters)} className="text-navy underline">
          {t.reset}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="teacher-sort" className="text-xs text-muted">
          {t.sort}
        </label>
        <select
          id="teacher-sort"
          value={filters.sort}
          onChange={(e) => update({ sort: e.target.value as TeacherSort })}
          className="w-[180px] rounded-control border border-muted bg-card p-[13px] text-ink"
        >
          <option value="name">{t.sortOptions.name}</option>
          <option value="area">{t.sortOptions.area}</option>
        </select>
      </div>

      <section aria-label={t.resultsLabel}>
        {pageItems.map((teacher, i) => (
          <Fragment key={teacher.id}>
            {/* 地域を選んでいるときは、段が変わるところに見出しを出す（ページの先頭にも出す） */}
            {ranked.tiers && (i === 0 || ranked.tiers.get(pageItems[i - 1].id) !== ranked.tiers.get(teacher.id)) && (
              <h2 className="mb-2 mt-6 text-[14px] font-bold text-navy">{dict.areaPicker.tiers[ranked.tiers.get(teacher.id) ?? "other"]}</h2>
            )}
            <TeacherCard teacher={teacher} locale={locale} t={t} profileHref={`${profileBase}?id=${encodeURIComponent(teacher.id)}`} municipalityName={locale === "ja" && teacher.municipalityCode ? places?.byCode.get(teacher.municipalityCode)?.name ?? null : null} headingLevel={ranked.tiers ? 3 : 2} />
            {/* 2026-12-05 運営者の指示: 講師 3 人ごとに広告 1 枠（「広告」と表記・高さを確保。最後の講師の後には置かない）。
                並び順は広告と無関係（運営者による優先表示はしない） */}
            {(i + 1) % AD_EVERY === 0 && i < pageItems.length - 1 && <AdSenseSlot unit="teachers-in-list" t={dict.library.adsense} />}
          </Fragment>
        ))}
        {/* 2026-12-03: 0 件のときに「次に何をすればよいか」を示す（条件を緩める・管理人のレッスン） */}
        {loading ? (
          <div className="my-6 grid gap-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 rounded-card border border-line bg-card motion-safe:animate-pulse" />
            ))}
          </div>
        ) : failed ? (
          <div role="alert" className="my-6 rounded-card border border-line bg-card p-[17px] text-[13px] leading-relaxed">
            <p className="text-[15px] font-bold">{t.loadError}</p>
            <button type="button" onClick={retry} className="tactile mt-3 rounded-button border border-navy bg-card px-4 py-2 font-semibold text-navy hover:bg-subtle">
              {t.retry}
            </button>
          </div>
        ) : teachers.length === 0 ? (
          <div className="my-6 rounded-card border border-line bg-card p-[17px] text-[13px] leading-relaxed">
            <p>{t.noneYet}</p>
            <p className="mt-2">
              {t.lessonFallback.text}{" "}
              <Link href={localizedPath(locale, pagePaths.lessons)} className="font-semibold text-navy underline">
                {t.lessonFallback.link}
              </Link>
            </p>
          </div>
        ) : (
          results.length === 0 && (
            <div role="status" className="my-6 rounded-card border border-line bg-card p-[17px] text-[13px] leading-relaxed">
              <p className="text-[15px] font-bold">{t.empty}</p>
              <p className="mt-2 text-muted">{t.emptyHint}</p>
              <button type="button" onClick={() => setFilters(initialTeacherFilters)} className="tactile mt-3 rounded-button border border-navy bg-card px-4 py-2 font-semibold text-navy hover:bg-subtle">
                {t.reset}
              </button>
              <p className="mt-4">
                {t.lessonFallback.text}{" "}
                <Link href={localizedPath(locale, pagePaths.lessons)} className="font-semibold text-navy underline">
                  {t.lessonFallback.link}
                </Link>
              </p>
            </div>
          )
        )}
      </section>

      <Pagination
        page={page}
        totalPages={totalPages}
        prevLabel={t.pagePrev}
        nextLabel={t.pageNext}
        onChange={(next) => setFilters((prev) => ({ ...prev, page: next }))}
      />

      <ul className="mt-8 rounded-card border border-line bg-card p-[17px] text-[13px] leading-relaxed">
        {t.rules.map((rule) => (
          <li key={rule} className="ml-4 list-disc">
            {rule}
          </li>
        ))}
      </ul>
      {/* 国土数値情報（CC BY 4.0）の出典の表示 */}
      <p className="mt-3 text-[11px] leading-relaxed text-muted">{dict.areaPicker.credit}</p>
    </div>
  );
}
