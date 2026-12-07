"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/data/dictionaries/types";
import { trackEvent } from "@/lib/analytics";
import { LIST_MAX_ITEMS, loadList, sameFile, saveList } from "@/lib/shareList";

type Copy = Pick<Dictionary["shareList"], "add" | "added" | "viewList">;

// 作品ページの各パートに置く「リストに追加」。押すと端末の楽譜リストに入り、もう一度押すと外れる
export default function AddToListButton({ item, copy, listHref }: { item: { w: string; e: string; a: string }; copy: Copy; listHref: string }) {
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const sync = () => setAdded(loadList().items.some((x) => sameFile(x, item)));
    sync();
    window.addEventListener("sonaria-share-list", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("sonaria-share-list", sync);
      window.removeEventListener("storage", sync);
    };
  }, [item]);

  function toggle() {
    const list = loadList();
    if (added) saveList({ ...list, items: list.items.filter((x) => !sameFile(x, item)) });
    else if (list.items.length < LIST_MAX_ITEMS) {
      saveList({ ...list, items: [...list.items, item] });
      trackEvent("list_add", { item_id: item.w });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={added}
        className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
          added ? "border-navy bg-navy text-white" : "border-line bg-card text-navy hover:border-navy"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {added ? <path d="M3 8.5 6.5 12 13 4.5" /> : <path d="M8 3v10M3 8h10" />}
        </svg>
        {added ? copy.added : copy.add}
      </button>
      {added && (
        <Link href={listHref} className="inline-flex min-h-9 items-center text-xs font-semibold text-navy underline underline-offset-2 hover:no-underline">
          {copy.viewList}
        </Link>
      )}
    </>
  );
}
