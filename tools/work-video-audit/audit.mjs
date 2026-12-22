// 作品ページの点検（読むだけ）：公開中の作品ページ・PDF のリンク・演奏動画（YouTube）を全作品ぶん調べて JSON に書き出す。
// 動画は、作品ページが読むのと同じ公開の応答（public.work_video）を公開キーで読む。再生・埋め込みの可否は YouTube の oEmbed（鍵なし・無料）で確かめる。
// 使い方: URL=<Supabase の URL> KEY=<公開キー> node tools/work-video-audit/audit.mjs <出力先>
import { readFileSync, writeFileSync } from "node:fs";

const SITE = "https://straura.jp";
const out = process.argv[2] ?? "audit.json";
let base = process.env.URL ?? "";
const key = process.env.KEY ?? "";
if (base && !base.startsWith("http")) base = `https://${base}`;
base = base.replace(/\/$/, "");
const works = JSON.parse(readFileSync(new URL("../../frontend/src/data/scores/catalog.json", import.meta.url), "utf8")).works;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, init = {}, tries = 3) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(30000) });
      if ((r.status === 429 || r.status >= 500) && i < tries - 1) { await sleep(2000 * (i + 1)); continue; }
      return r;
    } catch (e) {
      if (i >= tries - 1) return { ok: false, status: 0, error: String(e), text: async () => "", json: async () => null, headers: new Headers() };
      await sleep(2000 * (i + 1));
    }
  }
}
async function pool(list, n, fn) {
  const q = [...list.entries()];
  await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift()); ) await fn(x[1], x[0]); }));
}

const rows = works.map((w) => ({ id: w.id, composerId: w.composerId, ja: w.title.ja, en: w.title.en, catalog: w.catalog, scoring: w.scoring, publishedAt: w.publishedAt }));
const listRes = await get(`${SITE}/data/work-videos.json`);
const live = listRes.ok ? (await listRes.json()).works.map((w) => w.id) : null;

await pool(rows, 6, async (r) => {
  // 作品ページ
  const p = await get(`${SITE}/ja/scores/${r.id}/`);
  const html = p.ok ? await p.text() : "";
  r.page = p.status;
  r.pdfLinks = [...new Set([...html.matchAll(/https:\/\/[^"'\\\s<>]+?\.pdf/g)].map((m) => m[0]))];
  // 動画
  const v = await get(`${base}/rest/v1/rpc/work_video`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ p_work: r.id }) });
  r.videoStatus = v.status;
  r.video = v.ok ? await v.json() : null;
});
const vids = rows.filter((r) => r.video?.video_id);
await pool(vids, 3, async (r) => {
  const o = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${r.video.video_id}`)}`);
  const j = o.ok ? await o.json().catch(() => null) : null;
  r.oembed = { status: o.status, title: j?.title ?? null, author: j?.author_name ?? null };
});
const links = [...new Set(rows.flatMap((r) => r.pdfLinks))];
const size = new Map();
await pool(links, 8, async (u) => {
  const h = await get(u, { method: "HEAD" });
  size.set(u, { status: h.status, bytes: Number(h.headers.get("content-length")) || null, type: h.headers.get("content-type") });
});
for (const r of rows) r.pdfs = r.pdfLinks.map((u) => ({ u, ...size.get(u) }));
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), live, rows }));
const c = (f) => rows.filter(f).length;
console.log(JSON.stringify({ works: rows.length, live: live?.length, page200: c((r) => r.page === 200), video: vids.length, noVideo: c((r) => !r.video), rpcError: c((r) => r.videoStatus !== 200), oembedNg: c((r) => r.oembed && r.oembed.status !== 200), pdfs: links.length, pdfNg: [...size.values()].filter((s) => s.status !== 200).length }));
// ログにも 1 作品 1 行で出す（添付ファイルを取り出せない環境から読むため）。公開ページに出ている情報だけ
for (const r of rows) console.log(["ROW", r.id, r.video?.video_id ?? "-", r.oembed?.title ?? r.video?.title ?? "-", r.oembed?.author ?? "-"].join("\t").replace(/[\r\n]+/g, " "));
for (const r of rows) for (const f of r.pdfs) console.log(["PDF", r.id, f.u, f.bytes, f.type].join("\t"));
