"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ScoreSuggestInput, { saveRecent, type SuggestValue } from "@/components/scores/ScoreSuggestInput";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import type { WorkSummary } from "@/data/works";
import { localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { filtersToSearch, initialFilters, type ScoreFilters } from "@/lib/scores/filters";
import { emptySelection, sanitizeSelection } from "@/lib/scores/stages";
import type { SuggestComposer } from "@/lib/scores/suggest";

type Index = { works: WorkSummary[]; composers: SuggestComposer[] };

// 読み込んだ一覧はページを移っても使い回す（同じタブの中だけ）
let cache: Promise<Index> | null = null;
function loadIndex(locale: Locale): Promise<Index> {
  if (!cache) {
    cache = fetch(withBasePath(`/data/${locale}/score-search.json`))
      .then((r) => (r.ok ? (r.json() as Promise<Index>) : { works: [], composers: [] }))
      .catch(() => {
        cache = null; // 次に開いたときにもう一度読む
        return { works: [], composers: [] };
      });
  }
  return cache;
}

// ヘッダーの楽譜検索（2026-12-13 claude-hub #261・STRAURA 責任者の決定）。
// 楽譜検索のページと同じ入力補完（ScoreSuggestInput）を使い、送ると /scores/?… へ同じ条件で移る。
// 作品の一覧はページに埋め込まず、検索欄に触れたときに /data/{言語}/score-search.json を読む
export default function HeaderScoreSearch({ locale, id, autoFocus = false }: { locale: Locale; id: string; autoFocus?: boolean }) {
  const dict = getDictionary(locale);
  const t = dict.homeScoreSearch;
  const router = useRouter();
  const [value, setValue] = useState<SuggestValue>({ sel: emptySelection, q: "" });
  const [index, setIndex] = useState<Index>({ works: [], composers: [] });
  const wrapRef = useRef<HTMLDivElement>(null);
  const requested = useRef(false);

  function ensureIndex() {
    if (requested.current) return;
    requested.current = true;
    void loadIndex(locale).then(setIndex);
  }

  // スマホで検索欄を開いたときは、すぐ打てるように入力欄へカーソルを置く
  useEffect(() => {
    if (!autoFocus) return;
    ensureIndex();
    wrapRef.current?.querySelector("input")?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 開いたときに1回だけ
  }, [autoFocus]);

  function submit(v: SuggestValue) {
    saveRecent(v.q);
    const fx = v.facets ?? {};
    const sel = sanitizeSelection(index.works, v.sel);
    const f: ScoreFilters = {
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
    };
    router.push(`${localizedPath(locale, pagePaths.scores)}${filtersToSearch(f)}`);
  }

  return (
    <div ref={wrapRef} onFocus={ensureIndex} onPointerEnter={ensureIndex} className="w-full">
      <ScoreSuggestInput
        id={id}
        locale={locale}
        value={value}
        onChange={setValue}
        onSubmit={submit}
        works={index.works}
        composers={index.composers}
        placeholder={t.placeholder}
        ariaLabel={dict.header.search}
        className="w-full rounded-full border border-muted bg-card py-[5px] pl-4 pr-[7px] text-[16px] text-ink"
      />
    </div>
  );
}
