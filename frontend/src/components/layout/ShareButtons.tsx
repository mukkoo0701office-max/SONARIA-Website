"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/data/dictionaries/types";
import { trackEvent } from "@/lib/analytics";

type Copy = Dictionary["share"];

// 各ページのシェアボタン（2026-12-07 運営者の指示）。
// SNS の埋め込みスクリプトは読み込まず、共有用の URL を開くだけにする（表示が重くならず、訪問者の情報を SNS に渡さない）。
// SNS のロゴは使わず、文字で示す。端末の共有シート（navigator.share）が使えるときは、それを先頭に出す
export default function ShareButtons({ copy }: { copy: Copy }) {
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  // 押したときのページの URL（ページ内の # は除く。楽譜検索の絞り込みなどのクエリは残す）
  const current = () => {
    const u = new URL(window.location.href);
    u.hash = "";
    return { url: u.toString(), title: document.title };
  };

  function open(method: string, build: (url: string, title: string) => string) {
    const { url, title } = current();
    trackEvent("share", { method, content_type: "page" });
    window.open(build(encodeURIComponent(url), encodeURIComponent(title)), "_blank", "noopener,noreferrer");
  }

  async function nativeShare() {
    const { url, title } = current();
    trackEvent("share", { method: "native", content_type: "page" });
    try {
      await navigator.share({ title, url });
    } catch {
      // 共有シートを閉じただけのときも例外になるため、何もしない
    }
  }

  async function copyLink() {
    const { url } = current();
    trackEvent("share", { method: "copy", content_type: "page" });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // クリップボードが使えない環境: 選択して手でコピーしてもらう
      window.prompt(copy.copy, url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const btn =
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-semibold text-navy hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

  return (
    <section aria-labelledby="share-heading" className="mx-auto w-full max-w-wide px-4 pb-8 pt-4 lg:px-6">
      <div className="border-t border-line pt-6">
        <h2 id="share-heading" className="text-sm font-semibold text-muted">
          {copy.heading}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {canShare && (
            <button type="button" onClick={nativeShare} className={btn}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
              </svg>
              {copy.native}
            </button>
          )}
          <button type="button" onClick={() => open("x", (u, t) => `https://x.com/intent/post?url=${u}&text=${t}`)} className={btn}>
            {copy.x}
          </button>
          <button type="button" onClick={() => open("line", (u) => `https://social-plugins.line.me/lineit/share?url=${u}`)} className={btn}>
            {copy.line}
          </button>
          <button type="button" onClick={() => open("facebook", (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`)} className={btn}>
            {copy.facebook}
          </button>
          <button type="button" onClick={copyLink} className={btn}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
            </svg>
            <span aria-live="polite">{copied ? copy.copied : copy.copy}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
