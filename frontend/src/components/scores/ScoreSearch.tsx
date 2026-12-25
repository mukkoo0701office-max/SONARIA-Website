"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import TopicBanners from "@/components/scores/TopicBanners";
import WorkCard from "@/components/scores/WorkCard";
import Pagination from "@/components/ui/Pagination";
import { getDictionary } from "@/data/dictionaries";
import { matchesTopic, topicIds, type TopicId } from "@/data/scores/topics";
import type { WorkSummary } from "@/data/works";
import { countBy, filtersFromSearch, filtersToSearch, formOf, hasConditions, hitCount, initialFilters, looseMode, matchesFilters, mergeSearch, sortValues, type ScoreFilters, type SortKey } from "@/lib/scores/filters";
import { facetLabelsOf } from "@/lib/scores/facetSuggest";
import { conditionsFrom, emptyValue, isEmptyValue, readWords, removedConditions, topicConditions, valueOf, type SuggestValue } from "@/lib/scores/searchBox";
import { jaOrEn, tr, type Locale } from "@/lib/i18n";
import ScoreSuggestInput, { saveRecent, type SuggestFocus } from "@/components/scores/ScoreSuggestInput";
import { didYouMean, type SuggestComposer } from "@/lib/scores/suggest";
import { LAST_SEARCH_KEY } from "@/components/library/BackToSearchLink";

// 楽譜検索。楽譜検索ページとトップページで同じ部品を使う（2026-12-24 運営者の指示「つまり同じもの」。docs/decisions/0032）。
// 承認済みプロトタイプ（prototypes/score-search-ui-v1.html）の検索 UI を部品化したもの。
// 振る舞いの基準: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md「Search page reference interaction contract」
//
// 探し方は検索欄とバナーの 2 つだけ（2026-12-24 運営者の指示。絞り込みの欄はやめた）:
// - バナーを押すと、その名前が検索欄に入り、すぐ結果が出る。同じ名前を手で打っても同じ結果になる（lib/scores/searchBox.ts の readWords）
// - 選んだ条件はすべて検索欄の中にチップで並ぶ。× で外すとすぐ結果に効く。足すときは「この条件で探す」か Enter（2026-12-01 運営者の確定仕様）
// - 条件が入っている間はバナーを見出しだけに畳み、検索欄のすぐ下に結果を出す。全部外すとバナーに戻る
// - 楽器・時代・演奏人数・譜面の種類なども、検索欄に打てば条件になる。前からある絞り込みつきのリンク（?inst=viola など）もそのまま開ける
// 件数は「現在 n 作品を表示中（全 N 作品）」と総数を併記し、絞り込みの結果を収録数の少なさと誤解させない。

const PER_PAGE = 10; // 2026-12-06: カードの縦幅を詰めたので 5 → 10 件

type Props = {
  locale: Locale;
  // works・isDemoData はページ（サーバー側）から受け取る。カタログ全体をブラウザに読み込ませないため
  works: readonly WorkSummary[];
  isDemoData?: boolean;
  suggestComposers?: (SuggestComposer & { href: string })[];
  /** home: トップページ。条件が無いあいだは一覧を出さず（ページが長くなるため）、見出しの段を 1 つ下げる。ほかは同じ */
  variant?: "page" | "home";
};

export default function ScoreSearch({ locale, works, isDemoData = false, suggestComposers = [], variant = "page" }: Props) {
  const dict = getDictionary(locale);
  const t = dict.scores;
  const home = variant === "home";
  const headingLevel = home ? 3 : 2;
  const labels = useMemo(() => facetLabelsOf(t), [t]);
  const [filters, setFilters] = useState<ScoreFilters>(initialFilters);
  // 検索欄の中身（選んだ条件と打っている文字）。足した分は「この条件で探す」か Enter を押すまで結果には反映しない（2026-12-01 運営者の確定仕様）
  const [draft, setDraft] = useState<SuggestValue>(emptyValue);
  // 結果の条件が変わった後も、検索欄に残しておく中身（× で 1 つ外したとき、まだ探していない文字を消さないため）
  const keepDraft = useRef<SuggestValue | null>(null);
  const [ready, setReady] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<ReadonlySet<number>>(new Set());
  const topRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const remembered = useRef(false);
  const boxRef = useRef<SuggestFocus>(null);
  const stopWatching = useRef<(() => void) | null>(null);
  const leftWindow = useRef(false);

  const readUrl = () => readWords(works, filtersFromSearch(window.location.search), labels);

  // 静的書き出しのため、クエリはマウント後にブラウザから読む
  useEffect(() => {
    const first = readUrl();
    setFilters(first);
    setReady(true);
    // 条件つきで開いたとき（上の帯の検索・「楽譜検索に戻る」・共有された URL）は、検索欄とその下の結果から見せる。
    // 戻る操作などで、もう途中まで送られているときは動かさない
    if (hasConditions(first)) {
      requestAnimationFrame(() => {
        if (window.scrollY < 5) topRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 開いた後に URL の方が変わったとき（戻る・進む、同じページへのリンク＝トップのロゴや「楽譜を探す」）は、検索も URL に合わせる
  function onUrlChange() {
    if (!ready) return;
    const next = readUrl();
    if (filtersToSearch(next) !== filtersToSearch(filters)) setFilters(next);
  }

  // 結果に反映した条件が変わったら（URL の読み込み・戻る・条件を外す）、検索欄の中身もそれに合わせる
  useEffect(() => {
    setDraft(keepDraft.current ?? valueOf(filters));
    keepDraft.current = null;
  }, [filters.composer, filters.kind, filters.work, filters.q, filters.fmt, filters.inst, filters.genre, filters.era, filters.players, filters.topic, filters.sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  // 条件が変わったら URL を更新する（履歴は増やさない）。トップでは、検索と関係ないクエリ（utm_… など）と # を残す
  useEffect(() => {
    if (!ready) return;
    // 作品ページの「楽譜検索に戻る」が同じ条件に戻れるよう、最後の条件をこの端末に覚えておく（2026-12-13）。
    // トップを開いただけ（まだ何も探していない）では、前の条件を消さない
    const query = filtersToSearch(filters);
    if (!home || query || remembered.current) {
      remembered.current = true;
      try {
        window.sessionStorage.setItem(LAST_SEARCH_KEY, query);
      } catch {
        // 保存が使えない環境では覚えない
      }
    }
    const next = mergeSearch(window.location.search, filters);
    if (next !== window.location.search) {
      window.history.replaceState(null, "", `${window.location.pathname}${next}${window.location.hash}`);
    }
  }, [filters, ready, home]);

  // キーワードの語が全部そろう作品が無いときは、どれか1語でも当たる作品を、当たった語の多い順に出す（2026-12-13 運営者の指示
  // 「検索ワードに引っかかる文字があればそれで検索できてほしい」。lib/scores/filters.ts）
  const loose = useMemo(() => looseMode(works, filters), [works, filters]);

  const results = useMemo(
    () =>
      works
        .filter((w) => matchesFilters(w, filters, undefined, loose))
        .sort((a, b) => {
          if (loose) {
            const d = hitCount(b, filters.q) - hitCount(a, filters.q);
            if (d) return d;
          }
          if (filters.sort === "composer") return tr(a.composer, locale).localeCompare(tr(b.composer, locale), locale) || tr(a.title, locale).localeCompare(tr(b.title, locale), locale);
          return tr(a.title, locale).localeCompare(tr(b.title, locale), locale);
        }),
    [filters, locale, works, loose],
  );

  // 編成から選ぶ入口の件数。入口を選ぶと編成・曲種の条件は外れるので、その 2 つを外して数える（押した後の件数と合わせる）
  const topicCounts = useMemo(() => {
    const f: ScoreFilters = { ...filters, fmt: "all", kind: "all", work: "" };
    return countBy(works, f, "topic", (w) => topicIds.filter((id) => matchesTopic(w, formOf(w), id)), looseMode(works, { ...f, topic: "all" }));
  }, [filters, works]);

  // 0 件のとき: 作曲家名の打ち間違いを「もしかして」で示す
  const suggestions = useMemo(() => (filters.q.trim() ? didYouMean(filters.q, suggestComposers, null, jaOrEn(locale)) : []), [filters.q, suggestComposers, locale]);

  const filtered = hasConditions(filters);
  const showResults = !home || filtered;

  const scrollBehavior = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  // 検索欄を画面の上へ送る（すぐ下に結果が並ぶ）。動きを減らす設定ではアニメーションしない
  function showSearchTop() {
    requestAnimationFrame(() => {
      if (document.activeElement?.id !== "score-q") endTyping();
      topRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    });
  }

  // スマホ: キーボードが出ると、上の帯（約 170px）と検索欄だけで画面が埋まり、結果も候補も見えない。
  // 検索欄にカーソルがある間だけ帯を画面に留めるのをやめ（SiteHeader の data-score-typing）、検索欄を画面のいちばん上へ送る（docs/decisions/0035）
  function startTyping() {
    // 画面にキーボードが出る、指で使う端末だけ。マウスでは、押した瞬間に欄が動いて押し損ねる
    if (!window.matchMedia("(max-width: 639px) and (pointer: coarse)").matches) return;
    stopWatching.current?.();
    document.documentElement.dataset.scoreTyping = "";
    showSearchTop();
    // 帯を戻すのは、検索欄が画面の上へ送られて見えなくなったときか、カーソルが外れた後に画面を送ったとき。
    // カーソルが外れた瞬間には戻さない（押そうとした結果の上に帯が重なるため）
    let seen = false;
    let leftAt: number | null = null;
    const onScroll = () => {
      const visible = (topRef.current?.getBoundingClientRect().bottom ?? 0) > 0;
      seen ||= visible;
      if (document.activeElement?.id === "score-q") leftAt = null;
      else leftAt ??= window.scrollY;
      if ((seen && !visible) || (leftAt !== null && Math.abs(window.scrollY - leftAt) > 40)) endTyping();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    stopWatching.current = () => window.removeEventListener("scroll", onScroll);
  }
  function endTyping() {
    stopWatching.current?.();
    stopWatching.current = null;
    delete document.documentElement.dataset.scoreTyping;
  }
  useEffect(() => endTyping, []); // eslint-disable-line react-hooks/exhaustive-deps

  function apply(next: ScoreFilters) {
    setFilters(next);
    setDraft(valueOf(next));
    setTopicsOpen(false);
    setOpenId(null);
    showSearchTop();
  }

  // 検索欄で「この条件で探す」・Enter: 選んだ条件と文字を結果に反映する（URL に残る）。候補を選んだだけではここを通らない
  function onSubmit(v: SuggestValue) {
    if (home && isEmptyValue(v)) {
      // トップで何も入れずに押したとき: 出す結果が無いので、検索欄を開いて候補を見せる
      document.getElementById("score-q")?.focus();
      return;
    }
    apply(readWords(works, conditionsFrom(works, filters, v), labels));
  }

  // 条件を変えたら 1 ページ目に戻す。作曲家・曲種を変えたら、選んでいた作品は外す（別の作曲家の作品が残らないように）
  function update(patch: Partial<Omit<ScoreFilters, "page">>) {
    setFilters((prev) => {
      const changed = ("composer" in patch && patch.composer !== prev.composer) || ("kind" in patch && patch.kind !== prev.kind);
      return { ...prev, ...(changed && !("work" in patch) ? { work: "" } : {}), ...patch, page: 1 };
    });
  }

  function onDraftChange(v: SuggestValue, how: "pick" | "edit") {
    if (how === "pick") {
      setDraft(v);
      return;
    }
    // 結果を見に画面を送った（帯が戻った）後で、続きを打ち始めたとき
    if (document.activeElement?.id === "score-q" && document.documentElement.dataset.scoreTyping === undefined) startTyping();
    if (isEmptyValue(v)) {
      // × で中身を全部消した（または文字を全部消した）ら、結果も全件に戻す
      clearAll();
      return;
    }
    setDraft(v);
    // チップを × で外した・文字を全部消したら、すぐ結果からも外す。打ちかけの文字は検索欄に残す
    const patch = removedConditions(filters, v);
    if (patch) {
      keepDraft.current = v;
      update(patch);
    }
  }

  // 編成から選ぶ入口を押したとき（組み合わせ方は lib/scores/searchBox.ts の topicConditions）。選んでいる入口をもう一度押すと、それだけ外す
  function selectTopic(topic: "all" | TopicId) {
    if (topic === "all") {
      const facets = { ...draft.facets };
      delete facets.topic;
      onDraftChange({ ...draft, facets }, "edit");
      return;
    }
    apply(topicConditions(works, filters, draft, topic, labels));
    // 入った名前のすぐ後ろにカーソルを置き、そのまま続きを打てるようにする（2026-12-25 運営者の指示）。
    // 候補は 1 文字打つまで開かない（開くと、出たばかりの結果が隠れるため）
    boxRef.current?.focusQuietly();
  }

  function toggleFavorite(id: number) {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearAll() {
    setFilters({ ...initialFilters, sort: filters.sort });
    setDraft(emptyValue);
    setTopicsOpen(false);
    setOpenId(null);
  }

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const page = Math.min(filters.page, totalPages);
  const pageItems = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div>
      {/* useSearchParams は静的書き出しではブラウザでしか読めないので、ここだけを Suspense で分ける（検索の画面は生成済みの HTML に残る） */}
      <Suspense fallback={null}>
        <UrlWatcher onChange={onUrlChange} />
      </Suspense>
      {/* 上の帯（スマホ 156〜170px・パソコン 117px）に隠れない余白をあける */}
      <div
        ref={topRef}
        // ほかのアプリやタブから戻ったときも、カーソルが残っていればブラウザは focus を出す。見ていた場所から動かさないよう、そのときは何もしない
        onBlur={() => (leftWindow.current = !document.hasFocus())}
        onFocus={(e) => {
          const returned = leftWindow.current;
          leftWindow.current = false;
          if (e.target.id === "score-q" && !returned) startTyping();
        }}
        className="my-4 scroll-mt-[11.5rem] sm:scroll-mt-[8.5rem] max-sm:[html[data-score-typing]_&]:scroll-mt-3"
      >
        <ScoreSuggestInput
          id="score-q"
          focusRef={boxRef}
          locale={locale}
          value={draft}
          onChange={onDraftChange}
          onSubmit={onSubmit}
          works={works}
          composers={suggestComposers}
          placeholder={t.placeholder}
          ariaLabel={t.searchLabel}
          showSubmit
          aside={
            // 「条件をクリア」（2026-12-19 運営者の指示で絞り込みの横に置いた物。絞り込みをやめたので、ここへ移した）
            filtered || !isEmptyValue(draft) ? (
              <button type="button" onClick={clearAll} className="tactile min-h-[44px] whitespace-nowrap rounded-control border border-navy bg-card px-3 text-[13px] font-semibold text-navy hover:bg-subtle">
                {t.reset}
              </button>
            ) : null
          }
          className="w-full rounded-control border border-muted bg-card px-[13px] py-[9px] text-[16px] text-ink"
        />
      </div>

      <TopicBanners t={t} value={filters.topic} counts={topicCounts} selectedCount={results.length} onSelect={selectTopic} folded={filtered} open={topicsOpen} onToggle={() => setTopicsOpen((v) => !v)} headingLevel={headingLevel} />

      {/* 件数。総数を併記し、絞り込みの結果だと分かるようにする。選んだ条件は検索欄に並ぶので、ここでは重ねて出さない（2026-12-13 運営者の指示「タグの役割がぶつかっている」）。
          入口を選んでいる間は、件数の枠がその入口の色になる。トップで条件が無いあいだは、読み上げ用にだけ残す */}
      <div
        ref={resultsRef}
        className={showResults ? `mb-3.5 mt-3 scroll-mt-[11.5rem] rounded-card border p-4 sm:scroll-mt-[8.5rem] ${filters.topic === "all" ? "border-line bg-card" : `topic-${filters.topic} topic-tint`}` : "sr-only"}
      >
        <p id="score-result-count" aria-live="polite" className="text-[15px]">
          <span className="font-bold tabular-nums">{filtered ? t.showing(results.length, works.length) : t.allCount(works.length)}</span>
        </p>
        {loose && <p className="mt-1 text-[13px] text-muted">{dict.homeScoreSearch.looseNote}</p>}
      </div>

      {showResults && (
        <>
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
                headingLevel={headingLevel}
                open={openId === work.id}
                favorite={favorites.has(work.id)}
                onToggleOpen={() => setOpenId((prev) => (prev === work.id ? null : work.id))}
                onToggleFavorite={() => toggleFavorite(work.id)}
              />
            ))}
            {results.length === 0 && (
              <div role="status" className="my-6 rounded-card border border-line bg-card p-6 text-center">
                <p className="font-bold">{t.emptyTitle}</p>
                {/* 案内の文は「すべての楽譜を表示」のボタンと組。トップは一覧を出さないので、「条件をクリア」のボタンだけにする */}
                {!home && <p className="mt-1 text-sm text-muted">{t.emptyBody}</p>}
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
                <button type="button" onClick={clearAll} className="tactile mt-4 rounded-button bg-navy px-5 py-3 text-[15px] font-bold text-white">
                  {home ? t.reset : t.showAll}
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
              resultsRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
            }}
          />

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-[15px] text-xs text-muted">
            <span>{isDemoData ? t.demo : null}</span>
            <span>
              {t.saved}: {favorites.size}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// URL のクエリが変わったら知らせるだけの部品（画面には何も出さない）
function UrlWatcher({ onChange }: { onChange: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => {
    onChange();
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
