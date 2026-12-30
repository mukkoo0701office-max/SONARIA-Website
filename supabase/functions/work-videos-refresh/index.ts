// 作品ページの演奏動画（YouTube）を 1 日分だけ選び直す（2026-12-12 運営者の承認）。
// 呼ぶ側: .github/workflows/work-videos-refresh.yml（毎日 1 回。公開キーだけで呼ぶ）
// - YouTube Data API v3 の鍵は Supabase の secrets（YOUTUBE_API_KEY）だけに置く。未登録なら何もせず skipped を返す
// - 作品の一覧はサイトの書き出し（PUBLIC_SITE_URL/data/work-videos.json）を読む。データベースに作品を二重に持たない
//     選んだ理由: カタログの正本は catalog.json（リポジトリ）で、サイトに公開済みの作品だけが載る。GitHub Actions から一覧を
//     送らせると、誰でも任意の作品 ID を送れてしまう。サイトの JSON なら、関数が自分で信頼できる場所から取りにいける
// - 作品ごとに search.list 1 回（100 単位）→ videos.list 1 回（1 単位）→ channels.list 1 回（1 単位）。候補は 1 回の検索で 50 本（本数を増やしても単位は同じ）
// - 楽章が複数ある作品は全曲の演奏を優先する（2026-12-26 運営者の指示）。1 回目の検索に全曲が無ければ、語を変えてもう 1 回だけ検索する（この分も 1 日の回数に数える）
// - 1 日の検索回数はデータベースで数える（private.work_videos_take_search）。何度呼ばれても上限（既定 90 回）を超えない。
//   同時に 2 つ動かさない（private.work_videos_begin）。上限超過（quotaExceeded）が返ったら、その日はもう呼ばない
// - 保存するのは表示に要る最小限（動画 ID・題名・チャンネル名・点数・出どころの印・予備 2 本）。再生回数・高評価の数は保存しない
// - 30 日を過ぎた API のデータは消す（YouTube API サービスの規約。private.work_videos_expire）
import postgres from "npm:postgres@3.4.5";
import { buildSearchQuery, buildWholeSearch, type Candidate, parseDuration, parseWorkList, pickDue, pickForDuration, rankCandidates, scoreCandidate, type StoredState, toCandidate, type WorkQuery } from "../_shared/youtube.ts";

const apiKey = Deno.env.get("YOUTUBE_API_KEY") ?? "";
const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") ?? "https://straura.jp").replace(/\/$/, "");
// 1 日の検索回数の上限（YouTube の無料枠は 1 日 1 万単位 = 検索 100 回。videos・channels の分と余裕を残して 90 回）
const dailySearches = Math.min(95, Math.max(2, Number(Deno.env.get("WORK_VIDEOS_DAILY_SEARCHES") ?? 90) || 90));
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const YT = "https://www.googleapis.com/youtube/v3";
// 関数の実行時間の上限（Supabase の Edge Functions は既定で 150 秒前後）に収めるための打ち切り
const TIME_BUDGET_MS = 110_000;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

class QuotaError extends Error {}

async function yt(path: string, params: Record<string, string>): Promise<Record<string, unknown>> {
  const u = new URL(`${YT}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("key", apiKey);
  const res = await fetch(u, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // 鍵の値を記録に出さない（応答の本文には鍵は含まれないが、URL は出さない）
    if (res.status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(body)) throw new QuotaError("quota_exceeded");
    throw new Error(`youtube_${path}_${res.status}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

// deno-lint-ignore no-explicit-any
const itemsOf = (r: Record<string, unknown>): any[] => (Array.isArray(r.items) ? r.items : []);

/** 検索 1 回分の候補を集める（search 1 回・videos 1 回・channels 1 回 = 102 単位）。いま出している動画（current）も候補に入れ、検索から漏れただけで外れないようにする */
async function candidatesFor(query: { q: string; videoDuration?: string }, current?: string | null): Promise<{ cands: Candidate[]; units: number }> {
  const search = await yt("search", {
    part: "id",
    type: "video",
    videoEmbeddable: "true",
    maxResults: "50",
    safeSearch: "moderate",
    ...query,
  });
  const ids = [...new Set([current, ...itemsOf(search).map((i) => i?.id?.videoId)])].filter((x): x is string => typeof x === "string").slice(0, 50);
  if (ids.length === 0) return { cands: [], units: 0 };
  const videos = await yt("videos", { part: "snippet,contentDetails,statistics,status", id: ids.join(","), maxResults: "50" });
  const items = itemsOf(videos);
  const channelIds = [...new Set(items.map((i) => i?.snippet?.channelId).filter((x): x is string => typeof x === "string"))];
  const descById = new Map<string, string>();
  let units = 1;
  if (channelIds.length) {
    const ch = await yt("channels", { part: "snippet", id: channelIds.slice(0, 50).join(","), maxResults: "50" });
    units += 1;
    for (const c of itemsOf(ch)) if (typeof c?.id === "string") descById.set(c.id, String(c?.snippet?.description ?? ""));
  }
  const cands = items.map((i) => toCandidate(i, descById.get(i?.snippet?.channelId) ?? "")).filter((c): c is Candidate => c !== null);
  return { cands, units };
}

/** 検索 1 回分の許可を取る（データベースで数える。1 日の上限なら false） */
async function takeSearch(): Promise<boolean> {
  const [{ work_videos_take_search: ok }] = await sql!`select private.work_videos_take_search(${dailySearches})`;
  return ok === true;
}

/** 動画の長さ（秒）を調べる（50 本ずつ 1 単位）。消えた動画は入らない。長さが無くても題名だけで選び直せるので、失敗してもその日の検索は止めない（上限超過だけは止める） */
async function durationsOf(ids: string[]): Promise<{ units: number; sec: Map<string, number> }> {
  const sec = new Map<string, number>();
  let units = 0;
  for (let i = 0; i < ids.length; i += 50) {
    units += 1;
    let r: Record<string, unknown>;
    try {
      r = await yt("videos", { part: "contentDetails", id: ids.slice(i, i + 50).join(","), maxResults: "50" });
    } catch (e) {
      if (e instanceof QuotaError) throw e;
      continue;
    }
    for (const it of itemsOf(r)) {
      const d = parseDuration(String(it?.contentDetails?.duration ?? ""));
      if (typeof it?.id === "string" && d > 0) sec.set(it.id, d);
    }
  }
  return { units, sec };
}

/** 固定した動画の題名・チャンネル名を取り直す（50 本ずつ 1 単位）。埋め込めない・非公開になった動画は null */
async function refreshPinned(list: { work: WorkQuery; videoId: string }[]): Promise<{ units: number; done: number }> {
  let units = 0;
  let done = 0;
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    const r = await yt("videos", { part: "snippet,contentDetails,status", id: chunk.map((p) => p.videoId).join(","), maxResults: "50" });
    units += 1;
    const byId = new Map(itemsOf(r).map((it) => [it.id as string, toCandidate(it)]));
    for (const p of chunk) {
      const c = byId.get(p.videoId);
      const ok = c && c.embeddable && c.public && !c.ageRestricted && !c.live;
      await sql!`select private.work_videos_save_pinned(${p.work.id}, ${p.videoId}, ${ok ? c.title : null}, ${ok ? c.channelTitle : null})`;
      done += 1;
    }
  }
  return { units, done };
}

/** 作品ごとに決めた動画を付ける（50 本ずつ 1 単位。検索はしない）。付けた作品の ID を返す。消えた・埋め込めない・管理画面で止めた動画は付けない */
async function savePicked(list: { work: WorkQuery; videoId: string }[], blockedById: Map<string, string[]>): Promise<{ units: number; done: Set<string> }> {
  let units = 0;
  const done = new Set<string>();
  const usable = list.filter((p) => !(blockedById.get(p.work.id) ?? []).includes(p.videoId));
  for (let i = 0; i < usable.length; i += 50) {
    const chunk = usable.slice(i, i + 50);
    const r = await yt("videos", { part: "snippet,contentDetails,statistics,status", id: [...new Set(chunk.map((p) => p.videoId))].join(","), maxResults: "50" });
    units += 1;
    const byId = new Map(itemsOf(r).map((it) => [it.id as string, toCandidate(it)]));
    for (const p of chunk) {
      const c = byId.get(p.videoId);
      if (!c || !c.embeddable || !c.public || c.ageRestricted || c.live) continue;
      const s = scoreCandidate(p.work, c);
      const payload = [{ video_id: c.videoId, title: c.title, channel_title: c.channelTitle, score: s.score, flags: s.flags }];
      await sql!`select private.work_videos_save(${p.work.id}, ${sql!.json(payload)})`;
      done.add(p.work.id);
    }
  }
  return { units, done };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!sql) return json(503, { error: "not_configured" });
  // 鍵が未登録でも、古いデータの削除だけは行う（規約の 30 日）
  const [{ work_videos_expire: expired }] = await sql`select private.work_videos_expire()`;
  if (!apiKey) return json(200, { skipped: "youtube_api_key_not_set", expired });

  let works: WorkQuery[];
  try {
    const res = await fetch(`${siteUrl}/data/work-videos.json`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return json(200, { skipped: `work_list_${res.status}`, expired });
    works = parseWorkList(await res.json());
  } catch {
    return json(200, { skipped: "work_list_unavailable", expired });
  }
  if (works.length === 0) return json(200, { skipped: "no_works", expired });

  const [{ work_videos_begin: started }] = await sql`select private.work_videos_begin()`;
  if (!started) return json(200, { skipped: "busy_or_quota_exhausted", expired });

  const t0 = Date.now();
  let units = 0;
  let checked = 0;
  let searched = 0;
  // 楽章が複数ある作品のうち、全曲（曲集の 1 曲を通したものは item）を選べた数と、一部の楽章のままの数
  const coverage = { whole: 0, item: 0, part: 0, none: 0 };
  let picked = 0; // 作品ごとに決めた動画を付けた数
  let quotaExceeded = false;
  let lastError: string | null = null;
  try {
    const rows = (await sql`select work_id, checked_at, admin_blocked, admin_pinned_video_id, pinned_checked_at, title, channel_title, video_id from public.work_videos`) as unknown as StoredState[];
    const norm = rows.map((r) => ({
      ...r,
      checked_at: r.checked_at ? new Date(r.checked_at).toISOString() : null,
      pinned_checked_at: r.pinned_checked_at ? new Date(r.pinned_checked_at).toISOString() : null,
    }));
    const blockedById = new Map<string, string[]>(
      ((await sql`select work_id, blocked_video_ids from public.work_videos where cardinality(blocked_video_ids) > 0`) as unknown as { work_id: string; blocked_video_ids: string[] }[]).map((r) => [r.work_id, r.blocked_video_ids]),
    );
    const currentById = new Map(norm.map((r) => [r.work_id, r.video_id]));
    const lengths = await durationsOf(pickForDuration(works, norm));
    units += lengths.units;
    const due = pickDue(works, norm, new Date(), dailySearches, lengths.sec);

    if (due.pinned.length) {
      const p = await refreshPinned(due.pinned);
      units += p.units;
      checked += p.done;
    }

    let pickedIds = new Set<string>();
    if (due.picked.length) {
      try {
        const p = await savePicked(due.picked, blockedById);
        units += p.units;
        checked += p.done.size;
        picked = p.done.size;
        pickedIds = p.done;
      } catch (e) {
        if (e instanceof QuotaError) throw e;
        // 一時の失敗で、ほかの作品の検索は止めない。決めた動画のある作品は次の日に回す（自動の動画に置き換えない）
        lastError = e instanceof Error ? e.message.slice(0, 200) : "error";
        pickedIds = new Set(due.picked.map((p) => p.work.id));
      }
    }

    for (const w of due.search) {
      if (pickedIds.has(w.id)) continue;
      if (Date.now() - t0 > TIME_BUDGET_MS) break;
      if (!(await takeSearch())) break;
      searched += 1;
      try {
        const blocked = blockedById.get(w.id) ?? [];
        const first = await candidatesFor({ q: buildSearchQuery(w) }, currentById.get(w.id));
        units += first.units;
        let ranked = rankCandidates(w, first.cands, blocked);
        if (w.whole && ranked[0]?.coverage !== "whole") {
          // 回数が残っていなければ保存せずに終わり、次の日に最初から調べる（一部の楽章のまま「確認済み」にしない）
          if (!(await takeSearch())) break;
          searched += 1;
          const second = await candidatesFor(buildWholeSearch(w));
          units += second.units;
          ranked = rankCandidates(w, [...first.cands, ...second.cands], blocked);
        }
        if (w.whole) coverage[ranked[0]?.coverage ?? "none"] += 1;
        const payload = ranked.map((r) => ({ video_id: r.videoId, title: r.title, channel_title: r.channelTitle, score: r.score, flags: r.flags }));
        await sql`select private.work_videos_save(${w.id}, ${sql.json(payload)})`;
        checked += 1;
      } catch (e) {
        if (e instanceof QuotaError) {
          quotaExceeded = true;
          break;
        }
        // 1 件の失敗で全体を止めない（次の日にまた対象になる）
        lastError = e instanceof Error ? e.message.slice(0, 200) : "error";
      }
    }
  } catch (e) {
    if (e instanceof QuotaError) quotaExceeded = true;
    else lastError = e instanceof Error ? e.message.slice(0, 200) : "error";
  } finally {
    await sql`select private.work_videos_finish(${units}, ${checked}, ${quotaExceeded}, ${lastError})`;
  }
  return json(200, { searched, checked, picked, units: units + searched * 100, quotaExceeded, error: lastError, expired, coverage });
});
