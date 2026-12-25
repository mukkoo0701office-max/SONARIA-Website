"use client";

import { useEffect, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import type { Locale } from "@/lib/i18n";
import { askToWrite, loadFeedback, pressedHere, setHelpful, type ScoreFeedback } from "@/lib/scoreFeedback";

type Props = { workId: string; locale: Locale }; // 辞書に関数を含むため、文言はこのコンポーネント内で取得する

const link = "inline-flex min-h-11 items-center text-[14px] text-navy underline underline-offset-2 hover:no-underline";

// 型: 押した状態が残るピル型ボタン（トグルボタン）。作品ページの曲名のすぐ下に置く（決定 0033）
// - 数は、ページを開いたあとに読む。読めないときはボタンごと出さない。高さは先に確保し、出たときに下の内容が動かないようにする
// - 数が 0 のときは数字を出さない（「0」と見せない）
// - 押すとすぐ数が変わり、送れなかったときは元に戻して知らせる
export default function HelpfulBar({ workId, locale }: Props) {
  const t = getDictionary(locale).library.work.feedback;
  const [data, setData] = useState<ScoreFeedback | null>(null);
  const [helpful, setCount] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"limited" | "failed" | null>(null);

  useEffect(() => {
    let alive = true;
    void loadFeedback(workId).then((r) => {
      if (!alive || !r) return;
      setPressed(pressedHere(workId));
      setCount(r.helpful);
      setData(r);
    });
    return () => {
      alive = false;
    };
  }, [workId]);

  async function toggle() {
    if (busy) return;
    const on = !pressed;
    const before = helpful;
    setBusy(true);
    setError(null);
    setPressed(on);
    setCount(Math.max(0, before + (on ? 1 : -1)));
    const r = await setHelpful(workId, on);
    if (r.ok) setCount(r.helpful);
    else {
      setPressed(!on);
      setCount(before);
      setError(r.reason);
    }
    setBusy(false);
  }

  return (
    <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 print:hidden">
      {data && (
        <>
          <button
            type="button"
            onClick={toggle}
            aria-pressed={pressed}
            // 色はすぐ切り替える（面の色だけがゆっくり変わると、その間、白い文字が白い面に重なって消えて見える）
            className={`tactile inline-flex [transition:transform_.15s_ease-out,box-shadow_.15s_ease-out] min-h-11 items-center gap-2 rounded-full border border-navy px-4 text-[14px] font-semibold ${pressed ? "bg-navy text-white" : "bg-card text-navy hover:bg-subtle"}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-[18px] w-[18px] stroke-current ${pressed ? "fill-current" : "fill-none"}`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7.5 10.5 11 3.6c1.5 0 2.6 1.1 2.6 2.6v3.3h4.9a2 2 0 0 1 2 2.4l-1.3 6.8a2 2 0 0 1-2 1.7H7.5z" />
              <path d="M7.5 10.5H4.6a1 1 0 0 0-1 1v7.9a1 1 0 0 0 1 1h2.9" />
            </svg>
            {t.helpful}
            {helpful > 0 && (
              <span className="tabular-nums">
                <span aria-hidden="true">{new Intl.NumberFormat(locale).format(helpful)}</span>
                <span className="sr-only">{t.helpfulCount(helpful)}</span>
              </span>
            )}
          </button>
          {/* コメントがあれば、読みに行くリンク。無ければ、押したその場で下の書く欄を開くボタン（2026-12-26 運営者の指示） */}
          {data.comments > 0 ? (
            <a href="#comments" className={link}>
              {t.commentsLink(data.comments)}
            </a>
          ) : (
            data.mode !== "closed" && (
              <button type="button" onClick={askToWrite} className={link}>
                {t.write}
              </button>
            )
          )}
        </>
      )}
      <p role="status" className="text-[13px] text-error">
        {error === "limited" ? t.helpfulLimited : error ? t.helpfulFailed : ""}
      </p>
    </div>
  );
}
