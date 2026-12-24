"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/paths";

export type WorkName = { title: string; composer: string };

/** 作品 ID から曲名と作曲者を引く。サイトが書き出す /data/work-videos.json を読む（カタログ全体を管理画面に読み込ませない）。読めなければ ID のまま出す */
export function useWorks(locale: "ja" | "en"): Map<string, WorkName> | null {
  const [works, setWorks] = useState<Map<string, WorkName> | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    fetch(withBasePath("/data/work-videos.json"), { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { works?: { id: string; title?: { ja?: string; en?: string }; composer?: { shortJa?: string; short?: string; en?: string } }[] }) =>
        setWorks(
          new Map(
            (j.works ?? []).map((w): [string, WorkName] => [
              w.id,
              { title: (locale === "ja" ? w.title?.ja : w.title?.en) ?? w.title?.en ?? w.id, composer: (locale === "ja" ? w.composer?.shortJa : w.composer?.short) ?? w.composer?.en ?? "" },
            ]),
          ),
        ),
      )
      .catch(() => undefined);
    return () => ac.abort();
  }, [locale]);
  return works;
}
