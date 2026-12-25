"use client";

// 楽譜検索の入力欄と候補一覧（WAI-ARIA の combobox）。トップの簡易検索と楽譜検索ページで共通。
// 2026-12-01 運営者の確定仕様: 検索欄 1 つで「作曲家 → 曲種 → 作品番号」を続けて選ぶ（段階的な入力補完）。
//   - 選んだ条件は検索欄の中にチップ（ネイビー）で並べ、× で個別に外せる。空の欄で Backspace を押すと最後の条件を外す
//   - 候補を選んだだけでは検索しない・ページも移らない。検索は「この条件で探す」か、候補を選んでいないときの Enter（onSubmit）
//   - 途中の条件（作曲家だけ、作曲家＋曲種だけ）でも検索できる
//   - 候補は渡された収録作品（works）だけから作る（lib/scores/stages.ts）。作品は作品 ID で選ぶ
// 2026-12-24 運営者の指示: 絞り込みの欄をやめたので、編成のバナー・譜面の種類を含むすべての条件が、ここにチップで並ぶ（docs/decisions/0032）
// 入力欄が空のまま開くと、この端末での最近の検索と、収録作品の多い作曲家を出す（人気の数値は作らない）
import SearchIconButton from "@/components/ui/SearchIconButton";
import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import type { WorkSummary } from "@/data/works";
import { jaOrEn, tr, type Locale } from "@/lib/i18n";
import { formLabel } from "@/lib/scores/forms";
import { suggest, type SuggestComposer } from "@/lib/scores/suggest";
import { facetKinds, facetLabelsOf, facetSuggest, matchesFacets, type FacetKind, type FacetSel } from "@/lib/scores/facetSuggest";
import { isEmptyValue, type SuggestValue } from "@/lib/scores/searchBox";
import { formOptions, nicknameMatches, resolveTypedWork, selectionForWork, stageOf, workOptions, type Selection, type WorkOption } from "@/lib/scores/stages";

type Group = "facet" | "composer" | "form" | "work" | "number" | "other" | "recent" | "top" | "dym" | "clear";
type Option = { key: string; label: string; sub?: string; note?: string; group: Group; next: SuggestValue | "clearRecent" };

const MIN_LIST = 132; // スマホで候補の一覧に必ず残す高さ（px。約 3 件）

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
  /** how: "pick" は候補を選んで条件を足したとき（結果はまだ変えない）、"edit" は文字を打った・チップを外した・消したとき */
  onChange: (v: SuggestValue, how: "pick" | "edit") => void;
  /** 検索する（Enter・「この条件で探す」）。ページを移るか、その場で結果を出すかは使う側が決める */
  onSubmit: (v: SuggestValue) => void;
  works: readonly WorkSummary[];
  composers: readonly SuggestComposer[];
  placeholder: string;
  ariaLabel?: string; // 見えるラベルが無いとき
  /** 検索欄の枠（チップと入力欄を囲む）のクラス */
  className: string;
  /** 「この条件で探す」ボタンを検索欄の下に出すか（トップと楽譜検索ページは出す。上の帯の検索は虫眼鏡のボタンがあるので出さない） */
  showSubmit?: boolean;
  /** 「この条件で探す」の横に並べるもの（「条件をクリア」） */
  aside?: React.ReactNode;
  /** 使う側から、候補を開かずにカーソルだけ置くための口（バナーを押したとき） */
  focusRef?: React.Ref<SuggestFocus>;
};
export type SuggestFocus = { focusQuietly: () => void };

export default function ScoreSuggestInput({ id, locale, value, onChange, onSubmit, works, composers, placeholder, ariaLabel, className, showSubmit = false, aside, focusRef }: Props) {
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
  const facets: FacetSel = value.facets ?? {};
  const stage = stageOf(sel);
  // 2026-12-05: 作曲家から入らなくても、編成・楽器・種類・時代・人数で絞れるようにする。
  // 選んだ絞り込みに当てはまる作品だけで、作曲家・曲種・作品の候補を作る
  const fl = useMemo(() => facetLabelsOf(dict.scores), [dict]);
  const scoped: readonly WorkSummary[] = useMemo(() => (Object.keys(facets).length ? works.filter((w) => matchesFacets(w, facets)) : works), [works, facets]); // eslint-disable-line react-hooks/exhaustive-deps
  const facetPrefix: Record<FacetKind, string> = { topic: dict.scores.formation, sheet: dict.scores.sheet, fmt: dict.scores.formation, inst: dict.scores.instrument, genre: dict.scores.genre, era: dict.scores.era, players: dict.scores.players };

  // 作曲家の表示名（入力補完用のマスター → 無ければ作品データ）
  const composerName = useMemo(() => {
    const m = new Map<string, string>();
    for (const w of works) m.set(w.composerId, tr(w.composer, locale));
    for (const c of composers) m.set(c.id, c.name[lc]);
    return m;
  }, [works, composers, locale, lc]);
  const countOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of scoped) m.set(w.composerId, (m.get(w.composerId) ?? 0) + 1);
    return m;
  }, [scoped]);

  const workOption = (o: WorkOption, group: Group, base: Selection): Option => ({
    key: `${group}-${o.slug}`,
    label: o.label,
    sub: o.sub || undefined,
    group,
    next: { sel: { ...base, ...(selectionForWork(works, o.slug) ?? {}), work: o.slug }, q: "", facets },
  });

  const options: Option[] = useMemo(() => {
    const text = q.trim();
    if (stage === "composer") {
      // 入力欄が空: 最近の検索 → 作品の多い作曲家
      if (!text) {
        const top = [...countOf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        return [
          ...recent.map((r): Option => ({ key: `r-${r}`, label: r, group: "recent", next: { sel, q: r, facets } })),
          ...(recent.length ? [{ key: "clear", label: t.suggestClearRecent, group: "clear" as const, next: "clearRecent" as const }] : []),
          ...top.map(([cid, n]): Option => ({ key: `t-${cid}`, label: composerName.get(cid) ?? cid, sub: t.suggestComposerCount(n), group: "top", next: { sel: { composer: cid, form: "", work: "" }, q: "", facets } })),
        ];
      }
      const linkable = scoped.filter((w): w is WorkSummary & { slug: string } => !!w.slug);
      const r = suggest(text, linkable, composers, lc);
      // 編成・楽器・種類・時代・人数の候補（例: 「カルテット」→ 編成: 弦楽四重奏）
      const facetOpts = facetSuggest(text, works, fl, facets).map((f): Option => ({ key: `x-${f.kind}-${f.value}`, label: f.label, note: facetPrefix[f.kind], sub: t.suggestComposerCount(f.count), group: "facet", next: { sel, q: "", facets: { ...facets, [f.kind]: f.value } } }));
      if (!r.composers.length && !r.forms.length && !r.works.length) {
        if (facetOpts.length) return facetOpts;
        return r.didYouMean.map((c): Option => ({ key: `d-${c.id}`, label: c.name, group: "dym", next: { sel: { composer: c.id, form: "", work: "" }, q: "", facets } }));
      }
      const bySlug = new Map(linkable.map((w) => [w.slug, w]));
      const composerOpts = r.composers.map((c): Option => ({ key: `c-${c.id}`, label: c.name, sub: t.suggestComposerCount(c.count), group: "composer", next: { sel: { composer: c.id, form: "", work: "" }, q: "", facets } }));
      return [
        // バナーなどで条件を選んだ後は、その中の作曲家を先に出す（条件はもう選んであるため）
        ...(Object.keys(facets).length ? [...composerOpts, ...facetOpts] : [...facetOpts, ...composerOpts]),
        ...r.forms.map((f): Option => ({ key: `f-${f.composerId}-${f.form}`, label: `${f.composer} — ${f.label}`, sub: t.suggestComposerCount(f.count), group: "form", next: { sel: { composer: f.composerId, form: f.form, work: "" }, q: "", facets } })),
        ...r.works.map((w): Option => ({
          key: `w-${w.slug}`,
          // 曲名はその言語の訳題（無ければ英語）
          label: tr(bySlug.get(w.slug)?.title, locale) || w.title,
          sub: w.composer,
          group: "work",
          next: { sel: selectionForWork(works, w.slug) ?? sel, q: "", facets },
        })),
      ];
    }
    if (stage === "form") {
      // 曲種（件数つき）。打った文字が通称（春・クロイツェル）なら作品も出す。曲種を判定できない作品は「その他の作品」
      return [
        ...formOptions(scoped, sel.composer, lc, text).map((f): Option => ({ key: `f-${f.form}`, label: f.label, sub: t.suggestComposerCount(f.count), group: "form", next: { sel: { ...sel, form: f.form, work: "" }, q: "", facets } })),
        ...nicknameMatches(scoped, sel.composer, lc, text).map((o) => workOption(o, "work", sel)),
        ...workOptions(scoped, sel.composer, "", lc, text).map((o) => workOption(o, "other", sel)),
      ];
    }
    if (stage === "work") {
      return workOptions(scoped, sel.composer, sel.form, lc, text).map((o) => workOption(o, "number", sel));
    }
    return [];
  }, [q, stage, sel, works, scoped, facets, composers, locale, lc, t, recent, countOf, composerName]); // eslint-disable-line react-hooks/exhaustive-deps
  const showList = open && options.length > 0;

  // 文字を打つまでは候補を開かない（2026-12-25 運営者「予測検索が開くから、その分画面が強制的に隠れる」。docs/decisions/0035）。
  // チップだけで文字が無いときも「0 文字」と数える。何も入っていない欄を押したときだけは、最近の検索・作品の多い作曲家を出す（下に結果が無いため）
  const opensAt = (v: SuggestValue) => !!v.q.trim() || isEmptyValue(v);
  const quiet = useRef(false);
  useImperativeHandle(focusRef, () => ({
    // iPhone は、指で押した処理の中で focus() したときだけキーボードを出す。遅らせず、ここですぐ置く。
    // 画面の位置は使う側が決めるので、ブラウザには動かさせない
    focusQuietly() {
      quiet.current = true;
      inputRef.current?.focus({ preventScroll: true });
      quiet.current = false;
      setOpen(false);
      setActive(-1);
    },
  }));

  // スマホ: キーボードが出ると見える高さが半分ほどになる。候補の一覧（下端の「この条件で探す」まで）が、見えている範囲に収まる高さにする
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!showList) return;
    const vv = window.visualViewport;
    const fit = () => {
      const panel = panelRef.current;
      const list = listRef.current;
      if (!panel || !list) return;
      if (!window.matchMedia("(max-width: 639px)").matches) {
        list.style.maxHeight = ""; // パソコン・横向きは、一覧のクラスで決めた高さのまま
        return;
      }
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      const others = panel.offsetHeight - list.offsetHeight; // 「候補を閉じる」と「この条件で探す」
      const room = bottom - panel.getBoundingClientRect().top - others - 8;
      list.style.maxHeight = `${Math.max(MIN_LIST, Math.min(room, window.innerHeight * 0.5, 352))}px`;
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("scroll", fit, { passive: true });
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("scroll", fit);
    };
  }, [showList, options.length]);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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
    onChange(o.next, "pick");
    setActive(-1);
    setOpen(stageOf(o.next.sel) !== "done");
    focusInput();
  }

  // 選んだ条件を外す。作曲家を外すと曲種・作品も、曲種を外すと作品も外れる
  function remove(level: "composer" | "form" | "work" | FacetKind) {
    if ((facetKinds as readonly string[]).includes(level)) {
      const nf = { ...facets };
      delete nf[level as FacetKind];
      onChange({ sel, q, facets: nf }, "edit");
      setActive(-1);
      setOpen(!!q.trim());
      focusInput();
      return;
    }
    const next: Selection = level === "composer" ? { composer: "", form: "", work: "" } : level === "form" ? { ...sel, form: "", work: "" } : { ...sel, work: "" };
    onChange({ sel: next, q, facets }, "edit");
    setActive(-1);
    setOpen(!!q.trim());
    focusInput();
  }

  function submit() {
    // 作品番号の段階で番号だけ打って Enter: 1 作品に決まればその作品を選んで検索（「6」「Op.18-6」）
    const slug = resolveTypedWork(works, sel, q, lc);
    const v: SuggestValue = slug ? { sel: { ...sel, work: slug }, q: "", facets } : value;
    if (slug) onChange(v, "pick");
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
    } else if (event.key === "Backspace" && !q && event.currentTarget.selectionStart === 0 && (sel.composer || Object.keys(facets).length)) {
      event.preventDefault();
      // 最後に並んでいるチップを外す（作品 → 曲種 → 作曲家 → 絞り込み）
      const lastFacet = [...facetKinds].reverse().find((k) => facets[k]);
      remove(sel.work ? "work" : sel.form ? "form" : sel.composer ? "composer" : (lastFacet as FacetKind));
    }
  }

  const headingOf = (g: Group) =>
    g === "facet" ? t.suggestFacets : g === "composer" ? t.suggestComposers : g === "form" ? t.suggestForms : g === "work" ? t.suggestWorks : g === "number" ? t.suggestNumbers : g === "other" ? t.suggestOtherWorks : g === "recent" ? t.suggestRecent : g === "top" ? t.suggestTop : g === "dym" ? t.suggestDidYouMean : null;

  // 検索欄の中のチップ（作曲家 → 曲種 → 作品）
  const chosenWork = sel.work ? works.find((w) => w.slug === sel.work) : undefined;
  const workChip = chosenWork ? workOptions([chosenWork], chosenWork.composerId, sel.form, lc)[0] ?? workOptions([chosenWork], chosenWork.composerId, "", lc)[0] : undefined;
  const chips: { level: "composer" | "form" | "work" | FacetKind; label: string }[] = [];
  for (const k of facetKinds) {
    if (!facets[k]) continue;
    const label = (fl[k] as Record<string, string>)[facets[k] as string] ?? String(facets[k]);
    // 人数は日本語以外では数字だけなので、何の数か分かるように項目名を付ける
    chips.push({ level: k, label: k === "players" ? `${facetPrefix.players}: ${label}` : label });
  }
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
              if (opensAt(value)) setOpen(true);
            }
          }}
        >
          {chips.length > 0 && (
            <ul id={`${id}-chips`} className="contents" aria-label={dict.scores.active}>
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
          {/* 入力欄と「検索欄を消す」の × は離さない（チップが入ったスマホの幅で、× だけが次の行の左に落ちるのを防ぐ） */}
          <div className="flex flex-1 items-center gap-1.5">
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
                onChange({ sel, q: e.target.value, facets }, "edit");
                setOpen(!!e.target.value.trim()); // 1 文字目で開き、全部消したら閉じる
                setActive(-1);
              }}
              onFocus={() => {
                if (!quiet.current && opensAt(value)) setOpen(true);
              }}
              onClick={() => {
                if (opensAt(value)) setOpen(true);
              }}
              onBlur={() => setOpen(false)}
              onKeyDown={onKeyDown}
              placeholder={chips.length ? "" : placeholder}
              className="w-0 min-w-[5rem] flex-1 bg-transparent py-1 text-ink outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            {/* 2026-12-14: type="search" のため Chrome・Safari が自前の × を出し、下の「検索欄を消す」と × が2つ並んでいた。
                ブラウザの × は消し、こちらの × だけにする（楽譜検索ページ・トップ・ヘッダーの3か所に効く） */}
            {/* 2026-12-13 運営者の指示: 中身を消すボタンを、入力や条件があるあいだは常に見せる */}
            {(q.trim() || chips.length > 0) && (
              <button
                type="button"
                aria-label={t.suggestClear}
                // 入力欄のフォーカスを保ったまま消す（スマホでキーボードを閉じない）
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange({ sel: { composer: "", form: "", work: "" }, q: "", facets: {} }, "edit");
                  focusInput();
                  setOpen(false);
                  setActive(-1);
                }}
                // 押せる幅は 44px のまま、負のマージンで行の高さ（32px）を広げない（打ち始めに欄が伸びないように）
                className="-my-1.5 flex h-11 w-11 flex-none items-center justify-center rounded-full text-[20px] leading-none text-muted hover:bg-subtle"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
            {/* 2026-12-05: 検索欄の右端の虫眼鏡ボタン（「この条件で探す」と同じ動き）。
                2026-12-13 運営者の指示「虫眼鏡と『この条件で探す』は意味がかぶる」: 下に「この条件で探す」を出す画面（showSubmit）では虫眼鏡を出さない */}
            {!showSubmit && <SearchIconButton label={t.suggestSubmit} onClick={submit} />}
          </div>
        </div>
        <span id={hintId} className="sr-only">
          {t.suggestHint}
        </span>
        {/* 候補の一覧。開いているあいだは下の「この条件で探す」が隠れるので、一覧の下端にも同じボタンを置く */}
        <div
          ref={panelRef}
          hidden={!showList}
          className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-card border border-line bg-card shadow-lg"
          // 一覧をタップ・スクロールしても入力欄のフォーカスを外さない（外れると一覧が閉じる）
          onMouseDown={(e) => e.preventDefault()}
        >
        {/* 2026-12-13 運営者の指示「予測が邪魔なときに畳みたい」: 一覧の右上に「候補を閉じる」。入力欄のフォーカスは保つので、そのまま打ち続けられる。
            ほかにも、Esc キー・一覧の外をタップで閉じる（一般的なコンボボックスの作法） */}
        <div className="flex justify-end border-b border-line">
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onTouchEnd={(e) => {
              e.preventDefault();
              setOpen(false);
              setActive(-1);
            }}
            onClick={() => {
              setOpen(false);
              setActive(-1);
            }}
            className="flex min-h-11 items-center gap-1 px-4 text-[13px] text-muted hover:bg-subtle"
          >
            {t.suggestClose}
            <span aria-hidden="true" className="text-[16px] leading-none">×</span>
          </button>
        </div>
        <ul
          ref={listRef}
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
                // 2026-12-13 運営者の指示「予測検索をタッチしたあと文字カーソルが消え、続けて打てない」:
                // スマホでは指を離した時点で選び、既定の動き（入力欄のフォーカスが外れる）を止める。指が10px以上動いたらスクロールとみなし選ばない
                onTouchStart={(e) => {
                  touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                }}
                onTouchEnd={(e) => {
                  const st = touchStartRef.current;
                  touchStartRef.current = null;
                  if (!st) return;
                  const tc = e.changedTouches[0];
                  if (Math.abs(tc.clientX - st.x) > 10 || Math.abs(tc.clientY - st.y) > 10) return;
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
                {twoLine ? (
                  // 作品は 2 行（曲名／作品番号・作曲家）。スマホの狭い幅でも曲名を優先して見せる
                  <span className={`block px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                    <span className="block truncate text-[15px] text-ink">{o.label}</span>
                    {o.sub && <span className="block truncate text-[12px] text-muted">{o.sub}</span>}
                  </span>
                ) : (
                  <span className={`flex items-baseline justify-between gap-3 px-4 py-2 ${i === active ? "bg-subtle" : ""}`}>
                    <span className={`min-w-0 truncate ${o.group === "clear" ? "text-[14px] text-navy underline" : o.group === "recent" ? "text-[15px] text-ink before:mr-2 before:text-muted before:content-['↺']" : "text-[15px] text-ink"}`}>
                      {o.group === "facet" && o.note && <span className="mr-2 text-[12px] text-muted">{o.note}</span>}
                      {o.label}
                    </span>
                    {o.sub && <span className="flex-none text-[12px] text-muted">{o.sub}</span>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {(sel.composer || q.trim() || chips.length > 0) && (
          <div className="border-t border-line bg-card p-2">
            <button type="button" tabIndex={-1} onClick={submit} className="tactile w-full rounded-button border border-navy bg-navy px-4 py-[9px] text-[14px] font-semibold text-white">
              {t.suggestSubmit}
            </button>
          </div>
        )}
        </div>
      </div>
      {showSubmit && (
        // 横に並びきらない幅（長い言語・狭い画面）では、aside を次の行へ回す（文字を途中で割らない）
        <div className="flex flex-wrap items-stretch gap-2">
          <button type="button" onClick={submit} className="tactile rounded-button border border-navy bg-navy px-6 py-[11px] text-[15px] font-semibold text-white">
            {t.suggestSubmit}
          </button>
          {aside}
        </div>
      )}
    </div>
  );
}
