"use client";

// 楽譜検索の入力欄と候補一覧（WAI-ARIA の combobox）。トップの簡易検索と楽譜検索ページで共通。
// 2026-12-01 運営者の確定仕様: 検索欄 1 つで「作曲家 → 曲種 → 作品番号」を続けて選ぶ（段階的な入力補完）。
//   - 選んだ条件は検索欄の中にチップ（ネイビー）で並べ、× で個別に外せる。空の欄で Backspace を押すと最後の条件を外す
//   - 候補を選んだだけでは検索しない・ページも移らない。検索は「この条件で探す」か、候補を選んでいないときの Enter（onSubmit）
//   - 途中の条件（作曲家だけ、作曲家＋曲種だけ）でも検索できる
//   - 候補は渡された収録作品（works）だけから作る（lib/scores/stages.ts）。作品は作品 ID で選ぶ
// 入力欄が空のまま開くと、この端末での最近の検索と、収録作品の多い作曲家を出す（人気の数値は作らない）
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import type { WorkSummary } from "@/data/works";
import { jaOrEn, tr, type Locale } from "@/lib/i18n";
import { formLabel } from "@/lib/scores/forms";
import { suggest, type SuggestComposer } from "@/lib/scores/suggest";
import { formOptions, nicknameMatches, resolveTypedWork, selectionForWork, stageOf, workOptions, type Selection, type WorkOption } from "@/lib/scores/stages";

/** 検索欄の中身: 選んだ条件（構造化）と、打っている文字 */
export type SuggestValue = { sel: Selection; q: string };

type Group = "composer" | "form" | "work" | "number" | "other" | "recent" | "top" | "dym" | "clear";
type Option = { key: string; label: string; sub?: string; note?: string; group: Group; next: SuggestValue | "clearRecent" };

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
  value: SuggestValue;
  onChange: (v: SuggestValue) => void;
  /** 検索する（Enter・「この条件で探す」）。ページを移るか、その場で結果を出すかは使う側が決める */
  onSubmit: (v: SuggestValue) => void;
  works: readonly WorkSummary[];
  composers: readonly SuggestComposer[];
  placeholder: string;
  ariaLabel?: string; // 見えるラベルが無いとき
  /** 検索欄の枠（チップと入力欄を囲む）のクラス */
  className: string;
  /** 「この条件で探す」ボタンを検索欄の下に出すか（トップはフォームの送信ボタンがあるので出さない） */
  showSubmit?: boolean;
};

export default function ScoreSuggestInput({ id, locale, value, onChange, onSubmit, works, composers, placeholder, ariaLabel, className, showSubmit = false }: Props) {
  const dict = getDictionary(locale);
  const t = dict.homeScoreSearch;
  const lc = jaOrEn(locale);
  const listId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(loadRecent()), [open]);

  const { sel, q } = value;
  const stage = stageOf(sel);

  // 作曲家の表示名（入力補完用のマスター → 無ければ作品データ）
  const composerName = useMemo(() => {
    const m = new Map<string, string>();
    for (const w of works) m.set(w.composerId, tr(w.composer, locale));
    for (const c of composers) m.set(c.id, c.name[lc]);
    return m;
  }, [works, composers, locale, lc]);
  const countOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of works) m.set(w.composerId, (m.get(w.composerId) ?? 0) + 1);
    return m;
  }, [works]);

  const workOption = (o: WorkOption, group: Group, base: Selection): Option => ({
    key: `${group}-${o.slug}`,
    label: o.label,
    sub: o.sub || undefined,
    group,
    next: { sel: { ...base, ...(selectionForWork(works, o.slug) ?? {}), work: o.slug }, q: "" },
  });

  const options: Option[] = useMemo(() => {
    const text = q.trim();
    if (stage === "composer") {
      // 入力欄が空: 最近の検索 → 作品の多い作曲家
      if (!text) {
        const top = [...countOf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        return [
          ...recent.map((r): Option => ({ key: `r-${r}`, label: r, group: "recent", next: { sel, q: r } })),
          ...(recent.length ? [{ key: "clear", label: t.suggestClearRecent, group: "clear" as const, next: "clearRecent" as const }] : []),
          ...top.map(([cid, n]): Option => ({ key: `t-${cid}`, label: composerName.get(cid) ?? cid, sub: t.suggestComposerCount(n), group: "top", next: { sel: { composer: cid, form: "", work: "" }, q: "" } })),
        ];
      }
      const linkable = works.filter((w): w is WorkSummary & { slug: string } => !!w.slug);
      const r = suggest(text, linkable, composers, lc);
      if (!r.composers.length && !r.forms.length && !r.works.length) {
        return r.didYouMean.map((c): Option => ({ key: `d-${c.id}`, label: c.name, group: "dym", next: { sel: { composer: c.id, form: "", work: "" }, q: "" } }));
      }
      const bySlug = new Map(linkable.map((w) => [w.slug, w]));
      return [
        ...r.composers.map((c): Option => ({ key: `c-${c.id}`, label: c.name, sub: t.suggestComposerCount(c.count), group: "composer", next: { sel: { composer: c.id, form: "", work: "" }, q: "" } })),
        ...r.forms.map((f): Option => ({ key: `f-${f.composerId}-${f.form}`, label: `${f.composer} — ${f.label}`, sub: t.suggestComposerCount(f.count), group: "form", next: { sel: { composer: f.composerId, form: f.form, work: "" }, q: "" } })),
        ...r.works.map((w): Option => ({
          key: `w-${w.slug}`,
          // 曲名はその言語の訳題（無ければ英語）
          label: tr(bySlug.get(w.slug)?.title, locale) || w.title,
          sub: w.composer,
          group: "work",
          next: { sel: selectionForWork(works, w.slug) ?? sel, q: "" },
        })),
      ];
    }
    if (stage === "form") {
      // 曲種（件数つき）。打った文字が通称（春・クロイツェル）なら作品も出す。曲種を判定できない作品は「その他の作品」
      return [
        ...formOptions(works, sel.composer, lc, text).map((f): Option => ({ key: `f-${f.form}`, label: f.label, sub: t.suggestComposerCount(f.count), group: "form", next: { sel: { ...sel, form: f.form, work: "" }, q: "" } })),
        ...nicknameMatches(works, sel.composer, lc, text).map((o) => workOption(o, "work", sel)),
        ...workOptions(works, sel.composer, "", lc, text).map((o) => workOption(o, "other", sel)),
      ];
    }
    if (stage === "work") {
      return workOptions(works, sel.composer, sel.form, lc, text).map((o) => workOption(o, "number", sel));
    }
    return [];
  }, [q, stage, sel, works, composers, locale, lc, t, recent, countOf, composerName]); // eslint-disable-line react-hooks/exhaustive-deps
  const showList = open && options.length > 0;

  function focusInput() {
    inputRef.current?.focus();
  }

  function choose(o: Option) {
    if (o.next === "clearRecent") {
      clearRecent();
      setRecent([]);
      setActive(-1);
      return;
    }
    // 選んだだけでは検索しない。次の段階の候補を続けて出す（作品まで選んだら閉じる）
    onChange(o.next);
    setActive(-1);
    setOpen(stageOf(o.next.sel) !== "done");
    focusInput();
  }

  // 選んだ条件を外す。作曲家を外すと曲種・作品も、曲種を外すと作品も外れる
  function remove(level: "composer" | "form" | "work") {
    const next: Selection = level === "composer" ? { composer: "", form: "", work: "" } : level === "form" ? { ...sel, form: "", work: "" } : { ...sel, work: "" };
    onChange({ sel: next, q });
    setActive(-1);
    setOpen(true);
    focusInput();
  }

  function submit() {
    // 作品番号の段階で番号だけ打って Enter: 1 作品に決まればその作品を選んで検索（「6」「Op.18-6」）
    const slug = resolveTypedWork(works, sel, q, lc);
    const v: SuggestValue = slug ? { sel: { ...sel, work: slug }, q: "" } : value;
    if (slug) onChange(v);
    setOpen(false);
    setActive(-1);
    saveRecent(v.q);
    onSubmit(v);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      setOpen(true);
      const n = options.length;
      setActive((i) => (event.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
    } else if (event.key === "Enter") {
      // 候補を選んでいれば条件に加えるだけ。選んでいなければ、入力内容を確定して検索（従来の Enter 検索）
      event.preventDefault();
      if (event.nativeEvent.isComposing) return; // 日本語の変換を確定する Enter では何もしない
      if (showList && active >= 0) choose(options[active]);
      else submit();
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Backspace" && !q && event.currentTarget.selectionStart === 0 && sel.composer) {
      event.preventDefault();
      remove(sel.work ? "work" : sel.form ? "form" : "composer");
    }
  }

  const headingOf = (g: Group) =>
    g === "composer" ? t.suggestComposers : g === "form" ? t.suggestForms : g === "work" ? t.suggestWorks : g === "number" ? t.suggestNumbers : g === "other" ? t.suggestOtherWorks : g === "recent" ? t.suggestRecent : g === "top" ? t.suggestTop : g === "dym" ? t.suggestDidYouMean : null;

  // 検索欄の中のチップ（作曲家 → 曲種 → 作品）
  const chosenWork = sel.work ? works.find((w) => w.slug === sel.work) : undefined;
  const workChip = chosenWork ? workOptions([chosenWork], chosenWork.composerId, sel.form, lc)[0] ?? workOptions([chosenWork], chosenWork.composerId, "", lc)[0] : undefined;
  const chips: { level: "composer" | "form" | "work"; label: string }[] = [];
  if (sel.composer) chips.push({ level: "composer", label: composerName.get(sel.composer) ?? sel.composer });
  if (sel.form) chips.push({ level: "form", label: formLabel(sel.form, locale) });
  if (sel.work) chips.push({ level: "work", label: workChip ? [workChip.label, workChip.sub].filter(Boolean).join(" ") : tr(chosenWork?.title, locale) || sel.work });

  return (
    <div className="grid gap-[7px]">
      <div className="relative">
        {/* 枠をタップしたら入力欄へ（チップの × は除く） */}
        <div
          className={`flex flex-wrap items-center gap-1.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy ${className}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              focusInput();
              setOpen(true);
            }
          }}
        >
          {chips.length > 0 && (
            <ul className="contents" aria-label={dict.scores.active}>
              {chips.map((c) => (
                <li key={c.level} className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-navy bg-navy py-[3px] pl-3 pr-1 text-[13px] text-white">
                  <span className="min-w-0 truncate">{c.label}</span>
                  <button
                    type="button"
                    aria-label={dict.scores.removeFilter(c.label)}
                    // 入力欄のフォーカスを保ったまま外す（スマホでキーボードを閉じない）
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => remove(c.level)}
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
            aria-describedby={hintId}
            aria-label={ariaLabel}
            autoComplete="off"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              onChange({ sel, q: e.target.value });
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={chips.length ? "" : placeholder}
            className="min-w-[8rem] flex-1 bg-transparent py-1 text-ink outline-none focus-visible:outline-none"
          />
        </div>
        <span id={hintId} className="sr-only">
          {t.suggestHint}
        </span>
        {/* 候補の一覧。開いているあいだは下の「この条件で探す」が隠れるので、一覧の下端にも同じボタンを置く */}
        <div
          hidden={!showList}
          className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-card border border-line bg-card shadow-lg"
          // 一覧をタップ・スクロールしても入力欄のフォーカスを外さない（外れると一覧が閉じる）
          onMouseDown={(e) => e.preventDefault()}
        >
        <ul
          id={listId}
          role="listbox"
          aria-label={t.suggestLabel}
          // スマホ: キーボードが出ても収まる高さにし、一覧の中だけを縦にスクロールする（ページは動かさない）
          className="max-h-[min(50vh,22rem)] touch-pan-y overflow-y-auto overscroll-contain py-1"
        >
          {options.map((o, i) => {
            // まとまりが変わる位置に小見出し（読み上げは各候補の aria-label で伝える）
            const heading = o.group !== options[i - 1]?.group ? headingOf(o.group) : null;
            const sep = o.group === "top" && i > 0;
            const twoLine = o.group === "work" || o.group === "number" || o.group === "other";
            return (
              <li
                key={o.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                aria-label={[o.group === "dym" ? `${t.suggestDidYouMean} ` : "", o.label, o.note ? ` ${o.note}` : "", o.sub ? (locale === "ja" ? `（${o.sub}）` : ` (${o.sub})`) : ""].join("")}
                // タップ（指を離したとき）で選ぶ。スクロールのための指の動きでは選ばない
                onClick={() => choose(o)}
                onMouseEnter={() => setActive(i)}
                className={`cursor-pointer ${sep ? "mt-1 border-t border-line" : ""}`}
              >
                {heading && (
                  <span aria-hidden="true" className="block px-4 pb-1 pt-2 text-[12px] font-semibold text-muted">
                    {heading}
                  </span>
                )}
                {twoLine ? (
                  // 作品は 2 行（曲名／作品番号・作曲家）。スマホの狭い幅でも曲名を優先して見せる
                  <span className={`block px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                    <span className="block truncate text-[15px] text-ink">{o.label}</span>
                    {o.sub && <span className="block truncate text-[12px] text-muted">{o.sub}</span>}
                  </span>
                ) : (
                  <span className={`flex items-baseline justify-between gap-3 px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                    <span className={`min-w-0 truncate ${o.group === "clear" ? "text-[14px] text-navy underline" : o.group === "recent" ? "text-[15px] text-ink before:mr-2 before:text-muted before:content-['↺']" : "text-[15px] text-ink"}`}>{o.label}</span>
                    {o.sub && <span className="flex-none text-[12px] text-muted">{o.sub}</span>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {(sel.composer || q.trim()) && (
          <div className="border-t border-line bg-card p-2">
            <button type="button" tabIndex={-1} onClick={submit} className="w-full rounded-button border border-navy bg-navy px-4 py-[9px] text-[14px] font-semibold text-white hover:brightness-95">
              {t.suggestSubmit}
            </button>
          </div>
        )}
        </div>
      </div>
      {showSubmit && (
        <div>
          <button type="button" onClick={submit} className="rounded-button border border-navy bg-navy px-6 py-[11px] text-[15px] font-semibold text-white hover:brightness-95">
            {t.suggestSubmit}
          </button>
        </div>
      )}
    </div>
  );
}
