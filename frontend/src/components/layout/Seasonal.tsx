"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SeasonalBackdrop from "@/components/layout/SeasonalBackdrop";
import type { Dictionary } from "@/data/dictionaries/types";
import { previewDate, seasonColorsOn, seasonTone, seasonalState, type SeasonalState } from "@/lib/seasonal";

type Copy = Dictionary["seasonal"];
export type BirthdayComposer = { id: string; born: string; name: string; href: string };

const DISMISS_KEY = "sonaria-seasonal-dismissed";

// 月替わりの背景と、土日・記念日のひとこと（ヘッダーの下の細い帯）。
// 日付は見る日で変わるため、書き出した HTML には含めず、表示後にブラウザで判定して描く（静的サイト）。
// ひとことは × で閉じるとその日のあいだは出さない
export default function Seasonal({ copy, composers, links }: { copy: Copy; composers: readonly BirthdayComposer[]; links: { scores: string; tuner: string } }) {
  const [state, setState] = useState<SeasonalState | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const s = seasonalState(previewDate(window.location.search) ?? new Date(), composers);
    setState(s);
    // 季節のなかま（SeasonalFriend）に音符を付ける日。誕生日の判定に要る作曲家の一覧を、置く場所ごとに渡さずに済むよう、ここから知らせる
    document.documentElement.toggleAttribute("data-seasonal-note", s.weekend || s.special !== null);
    // 季節の差し色（細い線と淡い面の色味だけ。app/season-colors.css）。試し表示では URL の ?seasonal=off で、差し色なし（ふだんの金と淡い青灰）を見られる
    if (seasonColorsOn && !/[?&]seasonal=off\b/.test(window.location.search)) document.documentElement.dataset.seasonTone = seasonTone(s.month);
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === s.dateKey);
    } catch {
      setDismissed(false);
    }
  }, [composers]);

  if (!state) return null;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, state!.dateKey);
    } catch {
      // 保存できない環境（プライベートブラウズなど）では、この表示中だけ閉じる
    }
  }

  let message: React.ReactNode = null;
  const sp = state.special;
  if (sp?.kind === "birthday") {
    const c = composers.find((x) => x.id === sp.composerId);
    if (c)
      message = (
        <Link href={c.href} className="underline underline-offset-2 hover:no-underline">
          {copy.birthday.replace("{composer}", c.name).replace("{year}", String(sp.year))}
        </Link>
      );
  } else if (sp?.kind === "musicDay") {
    message = copy.musicDays[sp.key];
  } else if (state.weekend) {
    message = (
      <>
        {copy.weekend}{" "}
        <Link href={links.scores} className="underline underline-offset-2 hover:no-underline">{copy.weekendScores}</Link>
        {" / "}
        <Link href={links.tuner} className="underline underline-offset-2 hover:no-underline">{copy.weekendTuner}</Link>
      </>
    );
  }

  return (
    <>
      <SeasonalBackdrop state={state} />
      {message && !dismissed && (
        <div className="border-b border-line bg-card">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-1.5 text-[13px] text-navy">
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 fill-accent">
              <path d="M7 2v8.2A2.6 2.2 0 1 0 8.4 12V5.2c1.8.4 3.4 1.3 3.6 3 .5-2.6-1.6-4.8-5-6.2Z" />
            </svg>
            <p className="min-w-0 flex-1">{message}</p>
            <button
              type="button"
              onClick={dismiss}
              aria-label={copy.dismiss}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 stroke-current" strokeWidth="1.8" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
