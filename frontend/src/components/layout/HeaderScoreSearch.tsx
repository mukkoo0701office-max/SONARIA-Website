"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ScoreSuggestInput, { saveRecent, type SuggestValue } from "@/components/scores/ScoreSuggestInput";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import type { WorkSummary } from "@/data/works";
import { localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { filtersToSearch, initialFilters } from "@/lib/scores/filters";
import { sanitizeSelection } from "@/lib/scores/stages";
import type { SuggestComposer } from "@/lib/scores/suggest";

type SuggestData = { works: WorkSummary[]; composers: (SuggestComposer & { href: string })[] };

const emptyValue: SuggestValue = { sel: { composer: "", form: "", work: "" }, q: "", facets: {} };

// ヘッダーの楽譜検索（2026-12-13 claude-hub Issue #261。楽譜検索の要望①「どの画面からも検索できる」）。
// - 欄はトップ・楽譜検索ページと同じ ScoreSuggestInput（候補が出る部品）。送ると /scores/?… に移る
// - 候補の材料（作品の一覧）は、欄を使い始めたときに /data/{言語}/score-suggest.json から読む（全ページに埋め込まない）
// - 読み込む前・読み込めないときも、打った言葉での検索はできる（候補が出ないだけ）
export default function HeaderScoreSearch({ locale, id, autoFocus = false, onDone }: { locale: Locale; id: string; autoFocus?: boolean; onDone?: () => void }) {
  const t = getDictionary(locale).header;
  const router = useRouter();
  const [value, setValue] = useState<SuggestValue>(emptyValue);
  const [data, setData] = useState<SuggestData | null>(null);
  const requested = useRef(false);

  function load() {
    if (requested.current) return;
    requested.current = true;
    fetch(withBasePath(`/data/${locale}/score-suggest.json`))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: SuggestData) => setData(d))
      .catch(() => {
        // 読めなかったら次に欄を使ったときにもう一度試す
        requested.current = false;
      });
  }

  // スマホで虫眼鏡を押して開いたときは、すぐ打てるように欄にカーソルを置く
  useEffect(() => {
    if (!autoFocus) return;
    load();
    document.getElementById(id)?.focus();
  }, [autoFocus, id]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(v: SuggestValue) {
    const works = data?.works ?? [];
    const fx = v.facets ?? {};
    const sel = sanitizeSelection(works, v.sel);
    saveRecent(v.q);
    const search = filtersToSearch({
      ...initialFilters,
      q: v.q,
      composer: sel.composer || "all",
      kind: sel.form || "all",
      work: sel.work,
      fmt: fx.fmt ?? "all",
      inst: fx.inst ?? "all",
      genre: fx.genre ?? "all",
      era: fx.era ?? "all",
      players: fx.players ?? "all",
    });
    setValue(emptyValue);
    onDone?.();
    router.push(`${localizedPath(locale, pagePaths.scores)}${search}`);
  }

  return (
    <div role="search" aria-label={t.searchLabel} onFocusCapture={load} onPointerEnter={load}>
      <ScoreSuggestInput
        id={id}
        locale={locale}
        value={value}
        onChange={setValue}
        onSubmit={submit}
        works={data?.works ?? []}
        composers={data?.composers ?? []}
        placeholder={t.searchPlaceholder}
        ariaLabel={t.searchLabel}
        className="w-full rounded-control border border-muted bg-card px-3 py-[5px] text-[16px] text-ink"
      />
    </div>
  );
}
