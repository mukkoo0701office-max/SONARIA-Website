// 作品ページの演奏動画（YouTube）。データベースの public.work_video(作品 ID) を、ページを開いたときにブラウザから公開キーで読む
// （静的書き出しのため。webCampaign.ts と同じ形）。動画が無い・読み込めないときは null を返し、画面は欄ごと出さない。
// 選び方と毎日の更新: supabase/functions/_shared/youtube.ts・supabase/functions/work-videos-refresh（2026-12-12 運営者の承認）
import { supabaseRest } from "@/lib/orders/submit";

export type WorkVideo = { videoId: string; title: string | null; channelTitle: string | null };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** データベースの応答を検査する。形が違えば null（表示しない） */
export function parseWorkVideo(v: unknown): WorkVideo | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.video_id !== "string" || !VIDEO_ID.test(o.video_id)) return null;
  return { videoId: o.video_id, title: text(o.title, 300), channelTitle: text(o.channel_title, 200) };
}

// URL はここでだけ組み立てる（動画 ID は上の検査を通ったものだけ）。start は曲集の動画の中でその曲が始まる秒（data/scores/workVideoPicks.ts）
/** サムネイル（480×360。YouTube の画像配信） */
export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/** 埋め込み（Cookie を減らした youtube-nocookie.com。押したときだけ読み込むので自動再生にする） */
export const embedUrl = (id: string, start?: number) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${start ? `&start=${start}` : ""}`;
/** YouTube で見る */
export const watchUrl = (id: string, start?: number) => `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ""}`;

/** 作品の動画を読む。未接続・失敗・動画なしは null */
export async function fetchWorkVideo(workId: string, signal?: AbortSignal): Promise<WorkVideo | null> {
  const api = supabaseRest();
  if (!api) return null;
  try {
    const res = await fetch(`${api.url}/rpc/work_video`, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_work: workId }),
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return parseWorkVideo(await res.json());
  } catch {
    return null;
  }
}
