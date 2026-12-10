// 楽譜カタログ（src/data/scores/catalog.json）の品質検査。scripts/check-catalog.mjs と tests/catalogCheck.test.mjs から使う。
//
// 方針（2026-12-05）:
// - 追加・更新された作品（基準のカタログと比べて新しい、または内容が変わった作品）の不備は「エラー」。CI を失敗させ、
//   不完全なカタログが公開（main への取り込み・プレビューの配信）に進まないようにする
// - 以前から公開中の作品の不備は「注意」として管理者向けレポートに記録するだけ。既存の公開データは自動で削除・非公開にしない
// - 確認できない情報を推測で埋めない（足りないものは足りないと報告する）

export const PARTS = ["score", "solo", "violin", "violin1", "violin2", "viola", "cello", "bass", "piano", "other"];
const VISIBLE = new Set(["approved", "pending"]);
const RIGHTS = new Set(["approved", "pending", "needs_review", "rejected"]);
const SOURCE_TYPES = new Set(["imslp", "own", "other"]);
const ID_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;
const SHA_RE = /^[0-9a-f]{64}$/;

// 編成ごとに必要なパート譜。どれか 1 つの候補があればよい（["violin", "solo"] は「violin か solo」）。
// 総譜だけの作品は演奏に使うパートが無いため「パート譜なし」として報告する。
// 掲載していない編成（other・piano・独奏）は数を決められないため調べない
export const REQUIRED_PARTS = {
  "string-quartet": [["violin1"], ["violin2"], ["viola"], ["cello"]],
  "string-trio": [["violin", "violin1"], ["viola"], ["cello"]],
  "string-orchestra": [["violin1"], ["violin2"], ["viola"], ["cello"]],
  "piano-trio": [["violin", "violin1"], ["cello"], ["piano"]],
  "piano-quartet": [["violin", "violin1"], ["viola"], ["cello"], ["piano"]],
  // 五重奏は第2ヴィオラ・第2チェロ・コントラバスのどれが入るかが曲ごとに違うため、共通の 4 パートだけを必須にする（5 人目は受け入れ時に目視で確認）
  "string-quintet": [["violin1"], ["violin2"], ["viola"], ["cello"]],
  // 「ます」のようにヴァイオリン 1 本＋コントラバスの編成もあるため、ヴァイオリン 1 本・ヴィオラ・チェロ・ピアノを必須にする
  "piano-quintet": [["violin", "violin1"], ["viola"], ["cello"], ["piano"]],
  "violin-piano": [["violin", "solo"], ["piano", "score"]],
  "viola-piano": [["viola", "solo"], ["piano", "score"]],
  "cello-piano": [["cello", "solo"], ["piano", "score"]],
  "violin-duo": [["violin1", "violin"], ["violin2", "violin"]],
  "solo-orchestra": [["solo", "violin", "viola", "cello"]],
};

const visibleEditions = (w) => (w.editions ?? []).filter((e) => VISIBLE.has(e?.rights?.status) && (e.assets ?? []).length > 0);

/** 基準のカタログと比べて、追加・更新された作品 ID */
export function changedWorkIds(catalog, base) {
  if (!base) return new Set(catalog.works.map((w) => w.id));
  const before = new Map(base.works.map((w) => [w.id, JSON.stringify(w)]));
  return new Set(catalog.works.filter((w) => before.get(w.id) !== JSON.stringify(w)).map((w) => w.id));
}

/**
 * @param {object} o
 * @param {{works: any[]}} o.catalog
 * @param {{works: any[]}} [o.base] 基準のカタログ（無ければすべての作品を「追加・更新」として扱う）
 * @param {Set<string>} o.composerIds
 * @param {(file: string) => boolean} o.fileExists public/ 以下のファイルの有無（"/scores/x/y.jpg"）
 * @param {Map<string, Set<string>>} [o.releaseAssets] リリースのタグ → 添付ファイル名（渡したときだけリンク先を調べる）
 * @param {Map<string, {pages: number|null, sha256: string}>} [o.pdfs] 取得した PDF（ファイル名 → 実際のページ数・SHA-256）
 */
export function checkCatalog({ catalog, base, composerIds, fileExists, releaseAssets, pdfs, _isBase = false }) {
  const changed = changedWorkIds(catalog, base);
  // 基準のカタログに前からあった指摘は「注意」に留める（2026-12-09）。
  // 作品の文言を少し直しただけで、その作品の昔からの不足（出典の記録が無い など）が全部「エラー」になり、公開が止まっていたため。
  // 新しく生じた不足だけを「エラー（公開を止める）」にする。リンク先・PDF の点検（releaseAssets・pdfs）は基準では行わないので、従来どおり厳しく扱う
  const key = (work, message) => `${work}\u0000${message}`;
  const before = base && !_isBase ? new Set(checkCatalog({ catalog: base, base, composerIds, fileExists, _isBase: true }).findings.map((f) => key(f.work, f.message))) : new Set();
  const findings = []; // { level: "error" | "warning", work, message }
  const report = (w, message, strict = true) => findings.push({ level: strict && changed.has(w.id) && !before.has(key(w.id, message)) ? "error" : "warning", work: w.id, message, changed: changed.has(w.id) });

  const ids = new Map();
  const bySha = new Map(); // 元の PDF の SHA-256 → 作品 ID
  const byCatalog = new Map(); // 作曲家＋作品番号 → 作品 ID

  for (const w of catalog.works) {
    if (!ID_RE.test(w.id ?? "")) report(w, `作品 ID が不正です: ${w.id}`);
    if (ids.has(w.id)) report(w, "作品 ID が重複しています");
    ids.set(w.id, true);
    if (!composerIds.has(w.composerId)) report(w, `作曲家マスターに無い作曲家です: ${w.composerId}`);
    if (!w.title?.ja || !w.title?.en) report(w, "曲名（日本語・英語）がありません");
    if (!(w.sources ?? []).length) report(w, "出典（sources）がありません");

    const eds = visibleEditions(w);
    if (eds.length === 0) report(w, "公開できる版（権利の記録とファイルのある版）がありません", false);

    // 作曲家＋作品番号が同じ別作品（重複登録の疑い）
    // 作品集の分冊（Op.1 第1〜3番と第4〜6番）や編曲違い（チェロ版とヴィオラ版）は別の作品として扱うため、曲名と編成も比べる
    const cat = (w.catalog ?? []).filter((c) => c.type !== "other").map((c) => `${c.type}:${String(c.value).replace(/\s+/g, "")}`).sort().join("|");
    if (cat) {
      const key = `${w.composerId}|${cat}|${w.scoring}|${String(w.title?.en ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
      if (byCatalog.has(key)) report(w, `作品番号が同じ作品がほかにあります（重複登録の疑い）: ${byCatalog.get(key)}`);
      else byCatalog.set(key, w.id);
    }

    const parts = new Set();
    for (const e of w.editions ?? []) {
      const r = e.rights ?? {};
      if (!RIGHTS.has(r.status)) report(w, `版 ${e.id}: 権利の状態が不正です: ${r.status}`);
      if (!VISIBLE.has(r.status)) continue;
      if (!String(r.basis ?? "").trim()) report(w, `版 ${e.id}: 権利の判断の根拠（rights.basis）がありません`);
      if (!(r.evidence ?? []).length) report(w, `版 ${e.id}: 権利確認の記録（rights.evidence）がありません`);
      if (!SOURCE_TYPES.has(e.source?.type)) report(w, `版 ${e.id}: 出典の種類が不正です: ${e.source?.type}`);
      if (!e.source?.url && !e.source?.note) report(w, `版 ${e.id}: 出典の URL・メモがありません`);
      if (!e.label?.ja) report(w, `版 ${e.id}: 版の名前（label）がありません`);

      const assetIds = new Set();
      for (const a of e.assets ?? []) {
        const at = `版 ${e.id} / ${a.id}`;
        if (assetIds.has(a.id)) report(w, `${at}: ファイル ID が重複しています`);
        assetIds.add(a.id);
        if (!PARTS.includes(a.part)) report(w, `${at}: パートが不正です: ${a.part}`);
        else parts.add(a.part);
        if (!(Number.isInteger(a.pages) && a.pages > 0)) report(w, `${at}: ページ数が不正です: ${a.pages}`);
        if (!(Number.isInteger(a.bytes) && a.bytes > 0)) report(w, `${at}: ファイルの大きさが不正です: ${a.bytes}`);
        if (!SHA_RE.test(a.sha256 ?? "")) report(w, `${at}: SHA-256 がありません`);
        if (!String(a.filename ?? "").endsWith(".pdf")) report(w, `${at}: ファイル名が PDF ではありません: ${a.filename}`);
        if (!String(a.file ?? "").startsWith(`/scores/${w.id}/`)) report(w, `${at}: PDF の置き場所が作品と合いません: ${a.file}`);
        // プレビュー画像とファイルの対応（/scores/<作品ID>/<ファイルID>-p1.jpg）
        if (!a.preview?.file) report(w, `${at}: 1 ページ目のプレビュー画像がありません`);
        else {
          if (a.preview.file !== `/scores/${w.id}/${a.id}-p1.jpg`) report(w, `${at}: プレビュー画像がこのファイルのものではありません: ${a.preview.file}`);
          if (!fileExists(a.preview.file)) report(w, `${at}: プレビュー画像のファイルがありません: ${a.preview.file}`);
        }
        // PDF のリンク先（GitHub のリリースの添付ファイル）
        const m = String(a.remote ?? "").match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\/([^/]+)\/([^/]+)$/);
        if (!m) report(w, `${at}: PDF のリンク先がリリースの添付ファイルではありません: ${a.remote}`);
        else {
          if (decodeURIComponent(m[2]) !== a.filename) report(w, `${at}: PDF のリンク先とファイル名が合いません`);
          if (releaseAssets) {
            const names = releaseAssets.get(m[1]);
            if (!names) report(w, `${at}: リリース ${m[1]} がありません`);
            else if (!names.has(decodeURIComponent(m[2]))) report(w, `${at}: PDF のリンク先がありません（リリース ${m[1]} に ${m[2]} が無い）`);
          }
        }
        // 取得した PDF（追加・更新された分だけ）: 開けるか・ページ数・内容が記録と同じか
        const pdf = pdfs?.get(a.filename);
        if (pdf) {
          if (pdf.pages == null) report(w, `${at}: PDF を開けません（壊れている）`);
          else if (pdf.pages !== a.pages) report(w, `${at}: PDF のページ数が記録と違います（実際 ${pdf.pages}・記録 ${a.pages}）`);
          if (pdf.sha256 && a.sha256 && pdf.sha256 !== a.sha256) report(w, `${at}: PDF の内容が記録（SHA-256）と違います`);
        }
        // 同じ PDF を別の作品に重複登録していないか
        const sha = a.originalSha256 ?? a.sha256;
        if (sha) {
          const prev = bySha.get(sha);
          if (prev && prev !== w.id) report(w, `${at}: 同じ PDF が別の作品にも登録されています: ${prev}`);
          else bySha.set(sha, w.id);
        }
      }
    }

    // パート譜がそろっているか（公開できる版をあわせて）
    const req = REQUIRED_PARTS[w.scoring];
    if (req && eds.length > 0) {
      const missing = req.filter((alts) => !alts.some((p) => parts.has(p))).map((alts) => alts[0]);
      const onlyScore = [...parts].every((p) => p === "score");
      if (onlyScore) report(w, "パート譜がありません（総譜のみ）", false);
      else if (missing.length) report(w, `パート譜が足りません: ${missing.join(", ")}`);
    }
  }

  const errors = findings.filter((f) => f.level === "error");
  return { findings, errors, warnings: findings.filter((f) => f.level === "warning"), changed: [...changed], works: catalog.works.length };
}

/** 管理者向けレポート（Markdown。GitHub Actions のジョブの概要と添付ファイルに出す） */
export function formatReport(result, title = "楽譜カタログの品質検査") {
  const lines = [`# ${title}`, "", `- 作品数: ${result.works}`, `- 追加・更新された作品: ${result.changed.length}`, `- エラー（公開を止める）: ${result.errors.length}`, `- 注意（既存データ。自動では削除しない）: ${result.warnings.length}`, ""];
  const section = (name, list) => {
    if (!list.length) return;
    lines.push(`## ${name}`, "", "| 作品 | 内容 |", "|---|---|");
    for (const f of list) lines.push(`| \`${f.work}\` | ${f.message.replace(/\|/g, "\\|")} |`);
    lines.push("");
  };
  section("エラー", result.errors);
  section("注意", result.warnings);
  if (!result.errors.length && !result.warnings.length) lines.push("不備は見つかりませんでした。");
  return lines.join("\n") + "\n";
}

