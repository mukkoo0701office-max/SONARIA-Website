"use client";

// 楽譜検索の入力欄と候補一覧（WAI-ARIA の combobox）。トップの簡易検索と楽譜検索ページで共通。
// 候補: 作曲家 → その作曲家の曲種（件数）→ 作品 → 「すべて表示」。何も当たらなければ「もしかして」。
// 入力欄が空のまま開くと、この端末での最近の検索と、収録作品の多い作曲家を出す（人気の数値は作らない）。
// 選んだときの動き（ページを移るか、その場で絞り込むか）は使う側が決める（onPick）
import { useEffect, useId, useMemo, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import { workPageLocale, type WorkSummary } from "@/data/works";
import { libraryPaths } from "@/data/scores/paths";
import { jaOrEn, localizedPath, tr, type Locale } from "@/lib/i18n";
import { suggest, type SuggestComposer } from "@/lib/scores/suggest";

export type SuggestPick =
  | { type: "composer"; id: string; href: string }
  | { type: "form"; composerId: string; form: string }
  | { type: "work"; href: string }
  | { type: "all"; q: string }
  | { type: "recent"; q: string }
  | { type: "clearRecent" };

type Option = { key: string; label: string; sub?: string; group: "composer" | "form" | "work" | "all" | "recent" | "top" | "dym" | "clear"; pick: SuggestPick };

// 最近の検索はこの端末のブラウザだけに保存する（サーバーには送らない）
const RECENT_KEY = "sonaria:score-recent";
const RECENT_MAX = 5;
export function loadRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
export function saveRecent(q: string) {
  const t = q.trim();
  if (!t) return;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...loadRecent().filter((x) => x !== t)].slice(0, RECENT_MAX)));
  } catch {
    // 保存できない環境（プライベートブラウズなど）では履歴を出さないだけ
  }
}
function clearRecent() {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch {
    // 何もしない
  }
}

type Props = {
  id: string;
  locale: Locale;
  value: string;
  onChange: (q: string) => void;
  onPick: (p: SuggestPick) => void;
  works: readonly WorkSummary[];
  composers: readonly (SuggestComposer & { href: string })[];
  placeholder: string;
  ariaLabel?: string; // 見えるラベルが無いとき
  className: string;
  /** 「すべて表示」を出すか（検索ページではその場で絞り込まれるので出さない） */
  showAll?: boolean;
};

export default function ScoreSuggestInput({ id, locale, value, onChange, onPick, works, composers, placeholder, ariaLabel, className, showAll = true }: Props) {
  const t = getDictionary(locale).homeScoreSearch;
  const listId = useId();
  const hintId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(loadRecent()), [open]);

  const options: Option[] = useMemo(() => {
    const lc = jaOrEn(locale);
    const hrefOf = new Map(composers.map((c) => [c.id, c.href]));
    const q = value.trim();
    // 入力欄が空: 最近の検索 → 作品の多い作曲家
    if (!q) {
      const counts = new Map<string, number>();
      for (const w of works) counts.set(w.composerId, (counts.get(w.composerId) ?? 0) + 1);
      const top = composers
        .filter((c) => (counts.get(c.id) ?? 0) > 0)
        .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
        .slice(0, 5);
      return [
        ...recent.map((r) => ({ key: `r-${r}`, label: r, group: "recent" as const, pick: { type: "recent" as const, q: r } })),
        ...(recent.length ? [{ key: "clear", label: t.suggestClearRecent, group: "clear" as const, pick: { type: "clearRecent" as const } }] : []),
        ...top.map((c) => ({ key: `t-${c.id}`, label: c.name[lc], sub: t.suggestComposerCount(counts.get(c.id) ?? 0), group: "top" as const, pick: { type: "composer" as const, id: c.id, href: c.href } })),
      ];
    }
    const linkable = works.filter((w): w is WorkSummary & { slug: string } => !!w.slug);
    const r = suggest(q, linkable, composers, lc);
    const bySlug = new Map(linkable.map((w) => [w.slug, w]));
    if (!r.composers.length && !r.forms.length && !r.works.length) {
      return r.didYouMean.map((c) => ({ key: `d-${c.id}`, label: c.name, group: "dym" as const, pick: { type: "composer" as const, id: c.id, href: hrefOf.get(c.id) ?? "" } }));
    }
    return [
      ...r.composers.map((c) => ({ key: `c-${c.id}`, label: c.name, sub: t.suggestComposerCount(c.count), group: "composer" as const, pick: { type: "composer" as const, id: c.id, href: hrefOf.get(c.id) ?? "" } })),
      ...r.forms.map((f) => ({ key: `f-${f.composerId}-${f.form}`, label: `${f.composer} — ${f.label}`, sub: t.suggestComposerCount(f.count), group: "form" as const, pick: { type: "form" as const, composerId: f.composerId, form: f.form } })),
      ...r.works.map((w) => ({
        key: `w-${w.slug}`,
        // その言語の作品ページが無ければ英語 → 日本語のページへ。曲名はその言語の訳題（無ければ英語）
        label: tr(bySlug.get(w.slug)?.title, locale) || w.title,
        sub: w.composer,
        group: "work" as const,
        pick: { type: "work" as const, href: localizedPath(workPageLocale(bySlug.get(w.slug) ?? w, locale), libraryPaths.work(w.slug)) },
      })),
      ...(showAll ? [{ key: "all", label: t.suggestSearchAll(q), group: "all" as const, pick: { type: "all" as const, q } }] : []),
    ];
  }, [value, works, composers, locale, t, recent, showAll]);
  const showList = open && options.length > 0;

  function choose(o: Option) {
    if (o.pick.type === "clearRecent") {
      clearRecent();
      setRecent([]);
      setActive(-1);
      return;
    }
    setOpen(false);
    setActive(-1);
    if (o.pick.type !== "recent" && o.pick.type !== "work" && value.trim()) saveRecent(value);
    if (o.pick.type === "recent") saveRecent(o.pick.q);
    onPick(o.pick);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      setOpen(true);
      const n = options.length;
      setActive((i) => (event.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
    } else if (event.key === "Enter" && showList && active >= 0) {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Enter") {
      saveRecent(value);
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  const headingOf = (g: Option["group"]) =>
    g === "composer" ? t.suggestComposers : g === "form" ? t.suggestForms : g === "work" ? t.suggestWorks : g === "recent" ? t.suggestRecent : g === "top" ? t.suggestTop : g === "dym" ? t.suggestDidYouMean : null;

  return (
    <div className="relative">
      <input
        id={id}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={hintId}
        aria-label={ariaLabel}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className={className}
      />
      <span id={hintId} className="sr-only">
        {t.suggestHint}
      </span>
      <ul
        id={listId}
        role="listbox"
        aria-label={t.suggestLabel}
        hidden={!showList}
        className="absolute left-0 right-0 top-full z-20 mt-1 max-h-[60vh] overflow-y-auto rounded-card border border-line bg-card py-1 shadow-lg"
      >
        {options.map((o, i) => {
          // まとまりが変わる位置に小見出し（読み上げは各候補の aria-label で伝える）
          const heading = o.group !== options[i - 1]?.group ? headingOf(o.group) : null;
          const sep = (o.group === "all" || o.group === "top") && i > 0;
          return (
            <li
              key={o.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              aria-label={[o.group === "dym" ? t.suggestDidYouMean : "", o.label, o.sub ? (locale === "ja" ? `（${o.sub}）` : ` (${o.sub})`) : ""].join(o.group === "dym" ? " " : "")}
              // クリックで入力欄のフォーカスが外れて一覧が閉じる前に選ぶ
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer ${sep ? "mt-1 border-t border-line" : ""}`}
            >
              {heading && (
                <span aria-hidden="true" className="block px-4 pb-1 pt-2 text-[12px] font-semibold text-muted">
                  {heading}
                </span>
              )}
              {o.group === "work" ? (
                // 作品は 2 行（曲名／作曲家）。スマホの狭い幅でも曲名を優先して見せる
                <span className={`block px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                  <span className="block truncate text-[15px] text-ink">{o.label}</span>
                  {o.sub && <span className="block truncate text-[12px] text-muted">{o.sub}</span>}
                </span>
              ) : (
                <span className={`flex items-baseline justify-between gap-3 px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                  <span className={`min-w-0 truncate ${o.group === "all" || o.group === "clear" ? "text-[14px] text-navy underline" : o.group === "recent" ? "text-[15px] text-ink before:mr-2 before:text-muted before:content-['↺']" : "text-[15px] text-ink"}`}>{o.label}</span>
                  {o.sub && <span className="flex-none text-[12px] text-muted">{o.sub}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
