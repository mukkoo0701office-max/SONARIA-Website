"use client";

import { useEffect, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import type { Locale } from "@/lib/i18n";
import { embedUrl, fetchWorkVideo, thumbnailUrl, watchUrl, type WorkVideo as Video } from "@/lib/workVideo";

type Props = {
  workId: string;
  workTitle: string; // 動画の題名がまだ無いとき（固定した直後など）の読み上げ・代替テキストに使う
  locale: Locale; // 辞書に関数を含むため、文言はこのコンポーネント内で取得する
  pick?: { id: string; start?: number }; // 作品ごとに決めた動画。この動画が出ているときだけ、始まる秒を使う
};

// 作品ページの「演奏動画」（2026-12-12 運営者の承認）。
// - 動画はデータベースから読む（静的書き出しのため、ページを開いたときに読む）。動画が無い・読めないときは欄ごと出さない
// - 最初はサムネイル（i.ytimg.com）と再生ボタンだけを出し、押したときにだけ youtube-nocookie.com の埋め込みを読み込む
//   （押すまで YouTube の Cookie・スクリプトを読み込まない。プライバシーポリシーに記載）
// - 16:9 の枠を先に確保し、サムネイル → 埋め込みの切り替えでレイアウトがずれないようにする
// - 再生回数・高評価の数は出さない
export default function WorkVideo({ workId, workTitle, locale, pick }: Props) {
  const t = getDictionary(locale).library.work.performanceVideo;
  const [video, setVideo] = useState<Video | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    fetchWorkVideo(workId, ac.signal).then((v) => {
      if (!ac.signal.aborted) setVideo(v);
    });
    return () => ac.abort();
  }, [workId]);

  if (!video) return null;
  const label = video.title ?? workTitle;
  const start = pick?.id === video.videoId ? pick.start : undefined;

  return (
    <section aria-labelledby="performance-video" className="mt-8">
      <h2 id="performance-video" className="heading-rule text-lg font-bold leading-snug text-navy">
        {t.title}
      </h2>
      <div className="mt-3 max-w-[720px] overflow-hidden rounded-card border border-line bg-card">
        <div className="relative aspect-video w-full bg-ink">
          {playing ? (
            <iframe
              src={embedUrl(video.videoId, start)}
              title={t.iframeTitle(label)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={t.play(label)}
              className="group absolute inset-0 h-full w-full focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-navy focus-visible:after:absolute focus-visible:after:inset-1 focus-visible:after:border-2 focus-visible:after:border-card"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
              <img src={thumbnailUrl(video.videoId)} width={480} height={360} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              <span aria-hidden="true" className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-navy/90 text-white group-hover:bg-navy">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.5v13l10.5-6.5z" />
                </svg>
              </span>
            </button>
          )}
        </div>
        <div className="grid gap-1.5 p-[17px] text-[13px]">
          {video.title && <p className="font-semibold leading-snug">{video.title}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {video.channelTitle && (
              <span className="text-muted">
                {t.channel}: {video.channelTitle}
              </span>
            )}
            <a href={watchUrl(video.videoId, start)} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-navy underline">
              {t.watchOnYouTube}
            </a>
          </p>
          <p className="text-xs text-muted">{t.note}</p>
        </div>
      </div>
    </section>
  );
}
