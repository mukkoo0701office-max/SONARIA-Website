"use client";

// 講師検索の入力欄と候補一覧（WAI-ARIA の combobox）。楽譜検索の検索欄（components/scores/ScoreSuggestInput）と同じ操作感:
//   - 「東京」「ヴィオラ」「オンライン」「子ども」などを打つと、条件の候補（件数つき）を出す
//   - 候補を選ぶと、その条件が検索欄の中にチップ（ネイビー）で並ぶ。× で外せる。空の欄で Backspace を押すと最後の条件を外す
//   - 候補を選ばずに打った文字は、名前・最寄り駅などのキーワードとして、そのまま結果を絞る（講師検索は打つたびに絞り込む）
// 料金・年齢の条件は作らない（講師ディレクトリの確定ルール）
import SearchIconButton from "@/components/ui/SearchIconButton";
import { useId, useMemo, useRef, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import { findPrefecture } from "@/data/prefectures";
import type { Audience, LessonFormat, Teacher } from "@/data/teachers";
import { tr, type Locale } from "@/lib/i18n";
import type { TeacherFilters } from "@/lib/teacherQuery";
import { teacherSuggest, type TeacherLabels, type TeacherSuggestKind } from "@/lib/teacherSuggest";

type Props = {
  id: string;
  locale: Locale;
  filters: TeacherFilters;
  /** キーワードと条件の変更（ページ側の update にそのまま渡す） */
  onChange: (patch: Partial<Omit<TeacherFilters, "page">>) => void;
  /** 今の条件で絞った講師（候補の件数を数える） */
  scoped: readonly Teacher[];
  placeholder: string;
  label: string;
  /** 虫眼鏡ボタンを押したとき（結果の位置へ移るなど） */
  onSubmit?: () => void;
};

type ChipKey = { kind: TeacherSuggestKind; value: string; label: string };

export default function TeacherSuggestInput({ id, locale, filters, onChange, scoped, placeholder, label, onSubmit }: Props) {
  const dict = getDictionary(locale);
  const t = dict.teachers;
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const labels: TeacherLabels = { instruments: t.instruments, categories: t.categories, formats: t.formats, audiences: t.audiences, gender: { female: t.genderOptions.female, male: t.genderOptions.male }, locale: locale === "ja" ? "ja" : "en" };
  const prefix: Record<TeacherSuggestKind, string> = { pref: t.prefecture, inst: t.category, category: t.category, format: t.format, audience: t.audience, gender: t.gender };
  const options = useMemo(() => teacherSuggest(filters.q, scoped, filters, labels), [filters, scoped, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const showList = open && options.length > 0;

  // 検索欄の中のチップ（選んでいる条件）
  const chips: ChipKey[] = [];
  if (filters.pref !== "all") chips.push({ kind: "pref", value: filters.pref, label: tr(findPrefecture(filters.pref) ?? { ja: filters.pref, en: filters.pref }, locale) });
  if (filters.inst !== "all") chips.push({ kind: "inst", value: filters.inst, label: t.instruments[filters.inst] });
  else if (filters.category !== "all") chips.push({ kind: "category", value: filters.category, label: t.categories[filters.category] });
  for (const f of filters.formats) chips.push({ kind: "format", value: f, label: t.formats[f] });
  for (const a of filters.audiences) chips.push({ kind: "audience", value: a, label: t.audiences[a] });
  if (filters.gender !== "any") chips.push({ kind: "gender", value: filters.gender, label: t.genderOptions[filters.gender] });

  function add(kind: TeacherSuggestKind, value: string) {
    // 条件を加えたら、打っていた文字は消す（キーワードとしては使わない）
    if (kind === "pref") onChange({ pref: value, muni: "all", q: "" });
    else if (kind === "inst") onChange({ inst: value as TeacherFilters["inst"], category: "all", q: "" });
    else if (kind === "category") onChange({ category: value as TeacherFilters["category"], inst: "all", q: "" });
    else if (kind === "format") onChange({ formats: [...filters.formats, value as LessonFormat], q: "" });
    else if (kind === "audience") onChange({ audiences: [...filters.audiences, value as Audience], q: "" });
    else onChange({ gender: value as TeacherFilters["gender"], q: "" });
    setActive(-1);
    inputRef.current?.focus();
  }
  function remove(c: ChipKey) {
    if (c.kind === "pref") onChange({ pref: "all", muni: "all" });
    else if (c.kind === "inst") onChange({ inst: "all" });
    else if (c.kind === "category") onChange({ category: "all" });
    else if (c.kind === "format") onChange({ formats: filters.formats.filter((f) => f !== c.value) });
    else if (c.kind === "audience") onChange({ audiences: filters.audiences.filter((a) => a !== c.value) });
    else onChange({ gender: "any" });
    inputRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      setOpen(true);
      const n = options.length;
      setActive((i) => (event.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.nativeEvent.isComposing) return; // 日本語の変換を確定する Enter では何もしない
      if (showList && active >= 0) add(options[active].kind, options[active].value);
      else setOpen(false);
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Backspace" && !filters.q && event.currentTarget.selectionStart === 0 && chips.length) {
      event.preventDefault();
      remove(chips[chips.length - 1]);
    }
  }

  return (
    <div className="grid gap-[7px]">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      <div className="relative">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-control border border-muted bg-card px-[13px] py-[9px] text-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              inputRef.current?.focus();
              setOpen(true);
            }
          }}
        >
          {chips.length > 0 && (
            <ul className="contents" aria-label={dict.scores.active}>
              {chips.map((c) => (
                <li key={`${c.kind}-${c.value}`} className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-navy bg-navy py-[3px] pl-3 pr-1 text-[13px] text-white">
                  <span className="min-w-0 truncate">{c.label}</span>
                  <button
                    type="button"
                    aria-label={dict.scores.removeFilter(c.label)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => remove(c)}
                    className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-[15px] leading-none hover:bg-white/15 focus-visible:outline-white"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            ref={inputRef}
            id={id}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            value={filters.q}
            onChange={(e) => {
              onChange({ q: e.target.value });
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={chips.length ? "" : placeholder}
            className="min-w-[8rem] flex-1 bg-transparent py-1 text-ink outline-none focus-visible:outline-none"
          />
          {/* 2026-12-05: 検索欄の右端の虫眼鏡ボタン。結果は入力のたびに絞り込まれるので、一覧を閉じて結果へ移る */}
          <SearchIconButton
            label={dict.homeScoreSearch.suggestSubmit}
            onClick={() => {
              setOpen(false);
              setActive(-1);
              onSubmit?.();
            }}
          />
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          hidden={!showList}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 top-full z-20 mt-1 max-h-[min(50vh,22rem)] overflow-y-auto overscroll-contain rounded-card border border-line bg-card py-1 shadow-lg"
        >
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.value}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              aria-label={`${prefix[o.kind]} ${o.label}（${o.count}）`}
              onClick={() => add(o.kind, o.value)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2 ${i === active ? "bg-subtle" : ""}`}
            >
              <span className="min-w-0 truncate text-[15px]">
                <span className="mr-2 text-[12px] text-muted">{prefix[o.kind]}</span>
                {o.label}
              </span>
              <span className="flex-none text-[12px] tabular-nums text-muted">{o.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
