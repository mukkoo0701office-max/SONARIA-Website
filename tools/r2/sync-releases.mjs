// 楽譜 PDF を GitHub のリリースから Cloudflare R2 に複製する（2026-12-09 運営者の指示。docs/decisions/0011）。
//
// - 対象: frontend/src/data/scores/catalog.json の remote（.../releases/download/<タグ>/<ファイル名>）にある PDF すべて
// - R2 のキー: <タグ>/<ファイル名>（URL の形を GitHub と揃え、サイト側は前半を差し替えるだけにする）
// - 何度実行してもよい（済んだものは飛ばす）。済んだかどうかは R2 の _manifest.json（キー → sha256・サイズ）で判断する
// - 消さない: R2 からもリリースからも削除しない（カタログから外れたファイルも残す）
//
// 実行: node tools/r2/sync-releases.mjs [--limit N] [--time-budget 秒]
// 環境変数: CLOUDFLARE_API_TOKEN・CLOUDFLARE_ACCOUNT_ID（R2 の編集権限）、GITHUB_TOKEN、GITHUB_REPOSITORY、R2_BUCKET（既定 sonaria-scores）
import { readFileSync, appendFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const LIMIT = Number(opt("--limit", "0")) || Infinity;
const BUDGET_MS = (Number(opt("--time-budget", "0")) || 0) * 1000 || Infinity;
const CONCURRENCY = 6;

const { CLOUDFLARE_API_TOKEN: cfToken, CLOUDFLARE_ACCOUNT_ID: account, GITHUB_TOKEN: ghToken, GITHUB_REPOSITORY: repo } = process.env;
const bucket = process.env.R2_BUCKET || "sonaria-scores";
if (!cfToken || !account || !repo) throw new Error("CLOUDFLARE_API_TOKEN・CLOUDFLARE_ACCOUNT_ID・GITHUB_REPOSITORY が必要です");

const cf = `https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets`;
const cfHeaders = { Authorization: `Bearer ${cfToken}` };
const gh = (path, init = {}) =>
  fetch(`https://api.github.com/${path}`, { ...init, headers: { Accept: "application/vnd.github+json", ...(ghToken ? { Authorization: `Bearer ${ghToken}` } : {}), ...(init.headers ?? {}) } });

const started = Date.now();
const summary = (line) => {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + "\n");
};

async function retry(fn, label, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries) throw new Error(`${label}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

// 1. バケット（無ければ作る。場所はアジア太平洋）
async function ensureBucket() {
  const r = await fetch(`${cf}/${bucket}`, { headers: cfHeaders });
  if (r.ok) return;
  if (r.status !== 404) throw new Error(`バケットの確認に失敗: ${r.status} ${await r.text()}`);
  const c = await fetch(cf, { method: "POST", headers: { ...cfHeaders, "Content-Type": "application/json" }, body: JSON.stringify({ name: bucket, locationHint: "apac" }) });
  if (!c.ok) throw new Error(`バケットの作成に失敗: ${c.status} ${await c.text()}`);
  summary(`- バケット ${bucket} を作成しました`);
}

const objectUrl = (key) => `${cf}/${bucket}/objects/${key.split("/").map(encodeURIComponent).join("/")}`;

async function getManifest() {
  const r = await fetch(objectUrl("_manifest.json"), { headers: cfHeaders });
  if (r.status === 404) return {};
  if (!r.ok) throw new Error(`_manifest.json の取得に失敗: ${r.status}`);
  return JSON.parse(await r.text());
}

async function putObject(key, body, contentType) {
  const r = await fetch(objectUrl(key), { method: "PUT", headers: { ...cfHeaders, "Content-Type": contentType }, body });
  if (!r.ok) throw new Error(`PUT ${key}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

// 2. カタログが参照している PDF（タグ・ファイル名・sha256）
const catalog = JSON.parse(readFileSync(new URL("../../frontend/src/data/scores/catalog.json", import.meta.url), "utf8"));
const RE = /\/releases\/download\/([^/]+)\/([^/?#]+)$/;
const wanted = new Map();
for (const w of catalog.works)
  for (const e of w.editions)
    for (const a of e.assets) {
      const m = String(a.remote ?? "").match(RE);
      if (m) wanted.set(`${m[1]}/${decodeURIComponent(m[2])}`, { tag: m[1], name: decodeURIComponent(m[2]), sha256: a.sha256 ?? null });
    }

// 3. リリースの添付ファイル（ID・サイズ）
async function releaseAssets(tag) {
  const rel = await (await gh(`repos/${repo}/releases/tags/${tag}`)).json();
  if (!rel.id) throw new Error(`リリース ${tag} が見つかりません`);
  const out = new Map();
  for (let page = 1; ; page++) {
    const list = await (await gh(`repos/${repo}/releases/${rel.id}/assets?per_page=100&page=${page}`)).json();
    for (const a of list) out.set(a.name, { id: a.id, size: a.size });
    if (list.length < 100) return out;
  }
}

await ensureBucket();
const manifest = await getManifest();
const tags = [...new Set([...wanted.values()].map((v) => v.tag))];
const assetsByTag = new Map();
for (const t of tags) assetsByTag.set(t, await releaseAssets(t));

const todo = [];
const missingInRelease = [];
for (const [key, v] of wanted) {
  const asset = assetsByTag.get(v.tag)?.get(v.name);
  if (!asset) {
    missingInRelease.push(key);
    continue;
  }
  const done = manifest[key];
  // 済み: サイズが同じで、sha256 が分かっていれば一致すること（同じ名前で差し替えたファイルは上げ直す）
  if (done && done.size === asset.size && (!v.sha256 || !done.sha256 || done.sha256 === v.sha256)) continue;
  todo.push({ key, ...v, ...asset });
}

summary(`### R2 への複製（${bucket}）`);
summary(`- カタログの PDF: ${wanted.size} / 済み: ${wanted.size - todo.length - missingInRelease.length} / 今回の対象: ${Math.min(todo.length, LIMIT)}`);
if (missingInRelease.length) summary(`- ::warning:: リリースに無いファイル ${missingInRelease.length} 件（例: ${missingInRelease.slice(0, 3).join(", ")}）`);

let uploaded = 0;
let bytes = 0;
let sinceSave = 0;
const failures = [];
const queue = todo.slice(0, LIMIT === Infinity ? undefined : LIMIT);

async function saveManifest() {
  await retry(() => putObject("_manifest.json", JSON.stringify(manifest), "application/json"), "_manifest.json の保存");
}

async function worker() {
  while (queue.length) {
    if (Date.now() - started > BUDGET_MS) return;
    const t = queue.shift();
    try {
      await retry(async () => {
        const r = await gh(`repos/${repo}/releases/assets/${t.id}`, { headers: { Accept: "application/octet-stream" } });
        if (!r.ok) throw new Error(`ダウンロード ${r.status}`);
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length !== t.size) throw new Error(`サイズ不一致 ${buf.length} ≠ ${t.size}`);
        const { createHash } = await import("node:crypto");
        const sha = createHash("sha256").update(buf).digest("hex");
        await putObject(t.key, buf, "application/pdf");
        manifest[t.key] = { size: t.size, sha256: sha };
        uploaded++;
        bytes += t.size;
      }, t.key);
      if (++sinceSave >= 50) {
        sinceSave = 0;
        await saveManifest();
      }
    } catch (e) {
      failures.push(`${t.key}: ${e.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
await saveManifest();

const remaining = queue.length;
summary(`- 今回アップロード: ${uploaded} 件（${(bytes / 1024 / 1024).toFixed(1)} MB）・失敗: ${failures.length} 件・時間切れで残り: ${remaining} 件`);
for (const f of failures.slice(0, 20)) summary(`  - ${f}`);
const complete = Object.keys(manifest).filter((k) => wanted.has(k)).length;
summary(`- R2 にあるカタログの PDF: ${complete} / ${wanted.size}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `complete=${complete === wanted.size - missingInRelease.length ? "1" : "0"}\n`);
if (failures.length) process.exit(1);
