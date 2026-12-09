// 楽譜カタログの品質検査（scripts/lib/catalogCheck.mjs）のテスト
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { checkCatalog, changedWorkIds, formatReport } from "../scripts/lib/catalogCheck.mjs";

const sha = (c) => c.repeat(64);
const asset = (wid, id, part, extra = {}) => ({
  id,
  part,
  file: `/scores/${wid}/${id}.pdf`,
  remote: `https://github.com/o/r/releases/download/scores-v2/${wid}_${id}.pdf`,
  filename: `${wid}_${id}.pdf`,
  preview: { file: `/scores/${wid}/${id}-p1.jpg`, width: 600, height: 800 },
  sha256: sha(id[0] === "v" ? "a" : "b"),
  originalSha256: crypto.createHash("sha256").update(`${wid}/${id}`).digest("hex"),
  pages: 4,
  bytes: 1000,
  ...extra,
});
const quartet = (id, parts = ["violin1", "violin2", "viola", "cello"], extra = {}) => ({
  id,
  composerId: "haydn",
  title: { ja: `曲 ${id}`, en: `Work ${id}` },
  catalog: [{ type: "op", value: id }],
  scoring: "string-quartet",
  sources: [{ label: "IMSLP", url: "https://imslp.org/" }],
  editions: [
    {
      id: "e1",
      label: { ja: "版", en: "Edition" },
      source: { type: "imslp", url: "https://imslp.org/" },
      rights: { status: "pending", basis: "権利確認前", evidence: ["IMSLP"] },
      assets: parts.map((p) => asset(id, p, p)),
    },
  ],
  ...extra,
});
const ctx = (works, base, more = {}) => ({ catalog: { works }, base: base && { works: base }, composerIds: new Set(["haydn"]), fileExists: () => true, ...more });

test("そろった作品は合格する", () => {
  const r = checkCatalog(ctx([quartet("op1")]));
  assert.equal(r.errors.length, 0, JSON.stringify(r.errors));
});

test("追加された作品のパート譜の不足はエラー、以前からの作品の不足は注意", () => {
  const old = quartet("op2", ["violin1", "violin2", "viola"]);
  const added = quartet("op3", ["violin1", "viola", "cello"]);
  const r = checkCatalog(ctx([old, added], [old]));
  assert.deepEqual(r.errors.map((e) => [e.work, e.message]), [["op3", "パート譜が足りません: violin2"]]);
  assert.deepEqual(r.warnings.map((e) => e.work), ["op2"]);
});

test("プレビュー画像の対応・ファイルの有無・リンク先・PDF の中身を調べる", () => {
  const w = quartet("op4");
  w.editions[0].assets[0].preview.file = "/scores/op4/cello-p1.jpg"; // 別のファイルの画像
  const releaseAssets = new Map([["scores-v2", new Set(w.editions[0].assets.slice(1).map((a) => a.filename))]]);
  const pdfs = new Map([
    [w.editions[0].assets[1].filename, { pages: null, sha256: "" }],
    [w.editions[0].assets[2].filename, { pages: 9, sha256: w.editions[0].assets[2].sha256 }],
  ]);
  const r = checkCatalog(ctx([w], undefined, { releaseAssets, pdfs, fileExists: (f) => f !== "/scores/op4/cello-p1.jpg" }));
  const msgs = r.errors.map((e) => e.message).join("\n");
  assert.match(msgs, /プレビュー画像がこのファイルのものではありません/);
  assert.match(msgs, /プレビュー画像のファイルがありません/);
  assert.match(msgs, /PDF のリンク先がありません/);
  assert.match(msgs, /PDF を開けません/);
  assert.match(msgs, /PDF のページ数が記録と違います（実際 9・記録 4）/);
});

test("重複登録（同じ作品番号・曲名、同じ PDF）と出典・権利の記録の不備を検出する", () => {
  const a = quartet("op5");
  const b = quartet("op6", undefined, { catalog: [{ type: "op", value: "op5" }], title: { ja: "曲 op5", en: "Work op5" } });
  b.editions[0].assets[0].originalSha256 = a.editions[0].assets[0].originalSha256;
  b.editions[0].rights.evidence = [];
  b.sources = [];
  const msgs = checkCatalog(ctx([a, b])).errors.map((e) => e.message).join("\n");
  assert.match(msgs, /作品番号が同じ作品がほかにあります/);
  assert.match(msgs, /同じ PDF が別の作品にも登録されています: op5/);
  assert.match(msgs, /権利確認の記録（rights.evidence）がありません/);
  assert.match(msgs, /出典（sources）がありません/);
});

test("作品集の分冊（曲名が違う同じ作品番号）は重複にしない", () => {
  const a = quartet("x1", undefined, { catalog: [{ type: "op", value: "1" }], title: { ja: "第1〜3番", en: "Nos. 1–3" } });
  const b = quartet("x2", undefined, { catalog: [{ type: "op", value: "1" }], title: { ja: "第4〜6番", en: "Nos. 4–6" } });
  assert.equal(checkCatalog(ctx([a, b])).errors.filter((e) => /作品番号/.test(e.message)).length, 0);
});

test("変更の無い作品は「追加・更新」に数えない", () => {
  const w = quartet("op7");
  assert.deepEqual([...changedWorkIds({ works: [w] }, { works: [structuredClone(w)] })], []);
  assert.deepEqual([...changedWorkIds({ works: [w] }, { works: [] })], ["op7"]);
});

test("いまのカタログ: 追加・更新の基準を自分自身にすればエラーは出ない（既存データは注意だけ）", () => {
  const catalog = JSON.parse(fs.readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const composers = JSON.parse(fs.readFileSync(new URL("../src/data/scores/composers.json", import.meta.url), "utf8"));
  const r = checkCatalog({ catalog, base: catalog, composerIds: new Set(composers.map((c) => c.id)), fileExists: (f) => fs.existsSync(new URL(`../public${f}`, import.meta.url)) });
  assert.equal(r.errors.length, 0);
  assert.match(formatReport(r), /# 楽譜カタログの品質検査/);
});

test("基準に前からあった不足は、作品を直しても「注意」のまま（新しい不足だけがエラー）", async () => {
  const { checkCatalog } = await import("../scripts/lib/catalogCheck.mjs");
  const work = (id, extra = {}) => ({ id, composerId: "bach", title: { ja: "曲", en: "Piece" }, sources: [], editions: [], ...extra });
  const base = { works: [work("a")] };
  // 文言だけ直した作品 a: 出典が無いのは前から → 注意
  const edited = { works: [work("a", { title: { ja: "曲（改）", en: "Piece" } }), work("b")] };
  const r = checkCatalog({ catalog: edited, base, composerIds: new Set(["bach"]), fileExists: () => true });
  const src = (id) => r.findings.filter((f) => f.work === id && f.message.startsWith("出典"));
  assert.ok(src("a").length > 0 && src("a").every((f) => f.level === "warning"), "a は注意");
  // 新しく足した作品 b: 出典が無い → エラー
  assert.ok(src("b").some((f) => f.level === "error"), "b はエラー");
});
