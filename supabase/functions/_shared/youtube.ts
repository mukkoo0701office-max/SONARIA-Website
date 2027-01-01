// 作品ページの演奏動画（YouTube）の候補の選び方。外部とは通信しない純粋な関数だけを置く（単体テスト: frontend/tests/workVideos.test.mjs）
// 運営者の承認（2026-12-12）: 作品ごとに YouTube の演奏動画を 1 本、自動で選んで作品ページに添える。
// 使う側: supabase/functions/work-videos-refresh/index.ts（YouTube Data API v3 を呼び、結果をデータベースに保存する）
//
// 点数の考え方（数字が大きいほど良い）:
//   人気   log10(再生回数 + 1)。1 万回で 4、100 万回で 6。対数なので再生回数だけで決まらない
//   評価   高評価の割合（高評価 ÷ 再生回数）。4% で満点の 3。再生回数が少ない（100 回未満）・高評価が非公開のときは中立の値
//   公式   「- Topic」チャンネル（レーベルが配信する公式の音源）+2.5、YouTube が権利つきと判定した動画（licensedContent）+1、
//          オーケストラ・レーベル・演奏団体らしいチャンネル +1.5
//   不一致 題名に作曲家が無い -3（説明文にだけある -1）、90 秒未満 -8、3 時間超 -2、
//          カバー・弾いてみた・解説・カラオケ・ゲーム・MIDI などの語 -10（人気と評価の項の最大より大きく、事実上は選ばれない）
//   下限 2 点に届かない動画は予備にも入れない
// 2026-12-13 運営者の指示「譜面ページに貼る YouTube は純粋な音楽動画だけ。喋り・トークはいらん」:
//   話す動画（トーク・解説・講座・インタビュー・レビューなど）は題名の語と YouTube の分類（ハウツー・ニュース・科学と技術）で候補から外す（isTalkVideo）。
//   分類が「教育」（27）は -4 点、「音楽」（10）以外は -1.5 点（演奏の動画は「音楽」が多いため、同点なら音楽を選ぶ）
// 2026-12-26 運営者の指示「できれば全楽章を弾いている動画を優先的に貼る」:
//   楽章が複数ある作品は、点数より先に「全曲 → 曲集の中の 1 曲 → 一部の楽章」の順に並べる（coverageOf）。全曲が見つからなければ、今までどおり一部の楽章の動画を出す
// 除外: 埋め込み不可・年齢制限・ライブ配信（予定・配信中）・非公開・処理中・管理人が止めた動画・題名に作品が無い動画・作曲家が題名にも説明文にも無い動画（作品番号が合うときを除く）・別の楽器だけの編曲・
//       別の作品と分かる動画（同じ種類の別の作品番号、枝番や「No. N／第N番」の食い違い。catalogStatus・compareWork）

/** 作品の検索に使う項目（サイトが /data/work-videos.json に書き出す。frontend/src/app/data/work-videos.json/route.ts） */
export type WorkQuery = {
  id: string;
  composer: { en: string; short?: string; original?: string; ja?: string; shortJa?: string; aliases?: string[] };
  title: { en: string; ja?: string; original?: string };
  catalog: { type: string; value: string }[];
  /** 楽譜の編成（violin-piano など）。別の楽器のための編曲の動画を外すのに使う。古い一覧には無い */
  scoring?: string;
  /** 楽章が複数ある作品の、全曲とみなす長さの下限（秒）。1 つの楽章・小品だけの作品と、古い一覧には無い（frontend/src/lib/performanceParts.ts） */
  whole?: { minSec: number; itemSec?: number };
  /** 同じ作曲家に、曲種も調も同じ別の作品がある（parseWorkList が一覧から決める）。調が合うだけでは、どちらの曲か分からない */
  twin?: boolean;
  /** 作品ごとに決めた動画の ID（frontend/src/data/scores/workVideoPicks.ts）。自動の検索より先に付ける */
  pick?: string;
};

/** YouTube の動画 1 本（videos.list と channels.list の応答から、点数付けに使う項目だけ） */
export type Candidate = {
  videoId: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  channelDescription: string;
  durationSec: number;
  views: number;
  likes: number | null; // 高評価が非公開なら null
  licensedContent: boolean;
  embeddable: boolean;
  ageRestricted: boolean;
  live: boolean; // liveBroadcastContent が none 以外（配信中・予定）
  public: boolean; // privacyStatus = public かつ uploadStatus = processed
  categoryId: string; // YouTube の分類（10 = 音楽、27 = 教育、26 = ハウツー など）。分からなければ ""
};

export type SourceFlag = "topic" | "licensed" | "official_channel";
export type Ranked = { videoId: string; title: string; channelTitle: string; score: number; flags: SourceFlag[]; coverage: Coverage };

// ── 文字の正規化 ──────────────────────────────────────────
/** 小文字・ラテン文字のアクセント記号を外す・記号を空白に（日本語の文字はそのまま） */
export function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    // かなの濁点・半濁点は分けたままだと記号として消えるので、組み直す（ブ を フ にしない）
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
/** 空白も外した形（作品番号の照合・日本語の照合に使う） */
export const compact = (s: string): string => normalize(s).replace(/\s+/g, "");

// ── 作品番号 ──────────────────────────────────────────
// サイトの表記（catalogLabel）と同じ接頭辞。検索語には「Op. 18 No. 1」の形で入れる
const PREFIX: Record<string, string> = { op: "Op.", bwv: "BWV", k: "K.", rv: "RV", hob: "Hob.", d: "D.", woo: "WoO", other: "" };
// 照合に使う接頭辞（空白・点を外した小文字）。K はケッヘル番号の KV も認める
const MATCH_PREFIX: Record<string, string[]> = { op: ["op", "opus"], bwv: ["bwv"], k: ["kv", "k"], rv: ["rv"], hob: ["hob"], d: ["d"], woo: ["woo"] };

/** 検索語の作品番号（例 op/"18-1" → "Op. 18 No. 1"、bwv/"1007–1012" → "BWV 1007"） */
export function catalogText(c: { type: string; value: string }): string {
  const prefix = PREFIX[c.type] ?? "";
  const first = c.value.split(/[,，]/)[0].trim().split(/[–—~〜]/)[0].trim();
  const m = /^(\d+[a-z]?)-(\d+)$/i.exec(first);
  const value = m ? `${m[1]} No. ${m[2]}` : first;
  return prefix ? `${prefix} ${value}` : value;
}

// 作品番号の照合（検品の指摘 2026-12-12: Op.18-1 の作品に Op.18 No.4 や Op.131 の動画を選ばない）
// 方針: 同じ種類の作品番号が題名にあって、作品の番号と違えば「別の作品」として候補から外す（迷うときは外す側に倒す）
//   - 番号の範囲（BWV 1007–1012）・複数の番号（Op. 32, 73）は、範囲・一覧の中のどれかなら一致
//   - 枝番（Op.18-1 の 1）がある作品は、題名に枝番（No. 1・Nr. 1・n. 1・第1番・1番・「Op. 18/1」）か、
//     作品そのものの番号（「弦楽四重奏曲第7番」の 7）が出ていなければ一致としない（Op.18 だけでは 6 曲のどれか分からないため）
//   - Hob. は群（III など）と番号の組で照合する
type CatalogItem = { type: string; lo: number; hi: number; sub: number | null; group: string | null };
const NUM_AFTER = "\\s*0*(\\d+)([a-z])?(?![\\p{L}\\p{N}])";

/** 作品番号を照合用に分ける（"18-1" → 18 の枝番 1、"1007–1012" → 範囲、"32, 73" → 2 件、"III:37" → 群 iii の 37） */
export function parseCatalog(catalog: WorkQuery["catalog"]): CatalogItem[] {
  const out: CatalogItem[] = [];
  for (const c of catalog) {
    if (!MATCH_PREFIX[c.type]) continue;
    for (const part of c.value.split(/[,，]/).map((x) => x.trim()).filter(Boolean)) {
      const hob = /^([ivx]+[a-z]?)\s*:\s*(\d+)/i.exec(part);
      if (hob) {
        out.push({ type: c.type, lo: Number(hob[2]), hi: Number(hob[2]), sub: null, group: hob[1].toLowerCase() });
        continue;
      }
      const range = /^(\d+)[a-z]?\s*[–—~〜]\s*(\d+)/i.exec(part);
      if (range) {
        out.push({ type: c.type, lo: Number(range[1]), hi: Number(range[2]), sub: null, group: null });
        continue;
      }
      const sub = /^(\d+)[a-z]?-(\d+)$/i.exec(part);
      if (sub) {
        out.push({ type: c.type, lo: Number(sub[1]), hi: Number(sub[1]), sub: Number(sub[2]), group: null });
        continue;
      }
      const one = /^(\d+)/.exec(part);
      if (one) out.push({ type: c.type, lo: Number(one[1]), hi: Number(one[1]), sub: null, group: null });
    }
  }
  return out;
}

/** 題名にある「No. N」「Nr. N」「n. N」「第N番」「N番」の N */
export function numbersIn(titleNorm: string): number[] {
  const out: number[] = [];
  // 曲集の「Nos. 1, 2, 3 and 5」「Nos. 1–6」（normalize で記号は空白になる。2 つだけ並ぶときは範囲とみる）
  for (const m of titleNorm.matchAll(/(?:^| )nos (\d{1,2}(?: (?:and |und |et )?\d{1,2})+)(?!\d)/gu)) {
    const list = [...m[1].matchAll(/\d+/g)].map((x) => Number(x[0]));
    if (list.length === 2 && !/[a-z]/.test(m[1]) && list[0] < list[1]) for (let i = list[0]; i <= list[1]; i++) out.push(i);
    else out.push(...list);
  }
  // ドイツ語の「1. Violinkonzert」「3. Sinfonie」
  for (const m of titleNorm.matchAll(/(?:^| )(\d{1,2}) (?=(?:violin|cello|klavier|oboen|klarinetten|viola|bratschen)?(?:konzert|sonate|sinfonie|symphonie)(?![\p{L}])|streich(?:quartett|quintett|trio)(?![\p{L}]))/gu)) out.push(Number(m[1]));
  for (const m of titleNorm.matchAll(/(?:^|[^\p{L}\p{N}])(?:nos?|n\s*o|nr|n|number|num)\s*0*(\d+)(?!\d)/gu)) out.push(Number(m[1]));
  for (const m of titleNorm.matchAll(/(\d+)\s*番/gu)) out.push(Number(m[1]));
  return [...new Set(out)];
}

/** 作品そのものの番号（曲名の No. N・第N番）。照合の手がかりになる数字 */
export function workNumbers(w: WorkQuery): number[] {
  return [...new Set([w.title.en, w.title.ja, w.title.original].flatMap((t) => (t ? numbersIn(normalize(t)) : [])))];
}

/** 題名（normalize 済み）の調が、作品の調と合うか */
function keyMatches(titleNorm: string, w: WorkQuery): boolean {
  const own = [w.title.en, w.title.ja, w.title.original].flatMap((t) => (t ? keysIn(t) : []));
  return keysIn(titleNorm).some((k) => own.includes(k));
}

export type CatalogStatus = "match" | "mismatch" | "none";

/**
 * 題名の作品番号の照合（normalize した題名で）。
 * match: 作品番号（と必要なら枝番）が一致 / mismatch: 同じ種類の別の番号がある・枝番が無い・違う / none: 作品番号が題名に無い
 */
export function catalogStatus(titleNorm: string, w: WorkQuery): CatalogStatus {
  const items = parseCatalog(w.catalog);
  if (items.length === 0) return "none";
  const shown = numbersIn(titleNorm);
  const own = workNumbers(w);
  let matched = false;
  let foreign = false;
  for (const type of new Set(items.map((i) => i.type))) {
    const mine = items.filter((i) => i.type === type);
    for (const p of MATCH_PREFIX[type]) {
      const re = type === "hob"
        ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${p}\\s*([ivx]+[a-z]?)\\s*0*(\\d+)(?!\\d)`, "gu")
        : new RegExp(`(?:^|[^\\p{L}\\p{N}])${p}${NUM_AFTER}(?:\\s+(?:no|nr|n)?\\s*0*(\\d+)(?![\\p{L}\\p{N}]))?`, "gu");
      for (const m of titleNorm.matchAll(re)) {
        const num = Number(m[2] && type === "hob" ? m[2] : m[1]);
        const group = type === "hob" ? m[1] : null;
        const hit = mine.find((i) => (type === "hob" ? i.group === group && i.lo === num : num >= i.lo && num <= i.hi));
        if (!hit) {
          foreign = true;
          continue;
        }
        if (hit.sub == null) {
          matched = true;
          continue;
        }
        // 枝番: 「Op. 18/1」のように番号の直後にある・No. 1 などで出ている・作品そのものの番号が出ている
        const adjacent = type !== "hob" && m[3] != null ? Number(m[3]) : null;
        // 番号のすぐ後ろに別の枝番が書いてあれば、別の作品（「Sonatine no.4 in C-Dur Op.55-1」の 4 は、ソナチネ・アルバムの中の番号。2026-12-29）
        if (adjacent != null && adjacent !== hit.sub && adjacent <= 12) {
          foreign = true;
          continue;
        }
        // 「Quartet no. 3 op. 44」は、四重奏曲第3番（Op.44-1）か Op.44 の 3 曲目（第5番）か分からない。調が合うときだけ同じ作品とみる
        if (adjacent == null && !shown.includes(hit.sub) && shown.length > 0 && shown.every((n) => n <= 3) && !keyMatches(titleNorm, w)) {
          foreign = true;
          continue;
        }
        if (adjacent === hit.sub || shown.includes(hit.sub) || shown.some((n) => own.includes(n))) matched = true;
        else foreign = true;
      }
    }
  }
  if (foreign) return "mismatch";
  return matched ? "match" : "none";
}

/** 題名に作品番号が出ているか（検索語に作品番号を重ねるかの判定。枝番は見ない） */
export function hasCatalog(titleNorm: string, catalog: WorkQuery["catalog"]): boolean {
  return parseCatalog(catalog).some((i) =>
    MATCH_PREFIX[i.type].some((p) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${p}\\s*0*${i.lo}(?!\\d)`, "u").test(titleNorm)),
  );
}

// ── 調 ──────────────────────────────────────────────
// 2026-12-22: 「弦楽四重奏曲第4番 ホ短調」に題名が「イ短調」の動画、「K.7 ニ長調」に番号も調も無い別のソナタの動画が付いていた
const SEMITONE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const GERMAN: Record<string, number> = {
  c: 0, cis: 1, des: 1, d: 2, dis: 3, es: 3, e: 4, f: 5, fis: 6, ges: 6, g: 7, gis: 8, as: 8, a: 9, ais: 10, b: 10, h: 11,
};
const JA_NOTE: Record<string, number> = { ハ: 0, ニ: 2, ホ: 4, ヘ: 5, ト: 7, イ: 9, ロ: 11 };

/** 題名にある調（"9m" = イ短調、"3M" = 変ホ長調。英語・ドイツ語・日本語） */
export function keysIn(title: string): string[] {
  const n = normalize(title.replace(/♭/g, " flat ").replace(/[♯#](?!\d)/g, " sharp "));
  const out = new Set<string>();
  for (const m of n.matchAll(/(?:^| )([a-g])(?: (flat|sharp))? (major|minor)(?= |$)/g)) {
    out.add(`${(SEMITONE[m[1]] + (m[2] === "flat" ? 11 : m[2] === "sharp" ? 1 : 0)) % 12}${m[3] === "major" ? "M" : "m"}`);
  }
  for (const m of n.matchAll(/(?:^| )(cis|des|dis|es|fis|ges|gis|as|ais|[a-h]) (dur|moll)(?= |$)/g)) out.add(`${GERMAN[m[1]]}${m[2] === "dur" ? "M" : "m"}`);
  for (const m of title.matchAll(/(変|嬰)?([ハニホヘトイロ])(長調|短調)/g)) {
    out.add(`${(JA_NOTE[m[2]] + (m[1] === "変" ? 11 : m[1] === "嬰" ? 1 : 0)) % 12}${m[3] === "長調" ? "M" : "m"}`);
  }
  return [...out];
}

// ── 曲名・作曲家の照合 ─────────────────────────────────────
// 曲名の語のうち、照合に使わない語（調性・番号の語など。どの曲にも出てくる）
const STOP = new Set([
  "in", "no", "nr", "op", "for", "and", "the", "of", "a", "an", "major", "minor", "flat", "sharp", "dur", "moll", "with", "from", "on",
  "b", "c", "d", "e", "f", "g", "h", "bwv", "k", "kv", "rv", "hob", "woo", "wab", "fwv", "mwv", "de", "la", "le", "et", "pour", "und", "fur",
]);

/** 曲の種類と楽器の語（どの作曲家にもある名前）。曲名がこれだけでできた作品は、番号か調まで合わないと別の作品かもしれない */
const FORM = new Set([
  "sonata", "concerto", "quartet", "quintet", "trio", "duo", "duet", "symphony", "string", "piano", "violin", "viola", "cello", "clarinet", "oboe",
  "orchestra", "solo",
]);
/** 人数・曲数の語（「2 Violins」と「Two Violins」のように書き方が分かれるので、あるかどうかを求めない） */
const COUNT = new Set(["two", "three", "four", "nos"]);
// ほかの言い方をそろえる（複数形・ドイツ語）
const SAME: Record<string, string> = {
  sonatas: "sonata", concertos: "concerto", concerti: "concerto", quartets: "quartet", quintets: "quintet", trios: "trio", duos: "duo", duets: "duo", duet: "duo",
  symphonies: "symphony", strings: "string", streicher: "string", violins: "violin", violas: "viola", cellos: "cello", violine: "violin", violon: "violin", violoncello: "cello", sonate: "sonata", sinfonie: "symphony", symphonie: "symphony", konzert: "concerto",
  violinkonzert: "violin concerto", cellokonzert: "cello concerto", klavierkonzert: "piano concerto", klarinettenkonzert: "clarinet concerto", oboenkonzert: "oboe concerto",
  violinsonate: "violin sonata", cellosonate: "cello sonata", streichquartett: "string quartet", streichquintett: "string quintet", streichtrio: "string trio",
  klaviertrio: "piano trio", klavierquartett: "piano quartet", klavierquintett: "piano quintet",
};
const unify = (words: string[]): string[] => words.flatMap((w) => (SAME[w] ?? w).split(" "));

/** 曲名の手がかりになる語（3 文字以上の語と、番号の数字。番号は作品を見分けるのに要るので残す） */
export function titleTokens(title: string): string[] {
  return [...new Set(normalize(title).split(" ").filter((w) => (/^\d+$/.test(w) ? true : w.length >= 3 && !STOP.has(w))))];
}

const SEASONS: [string, RegExp][] = [
  ["spring", /(?:^| )(spring|primavera|printemps|fruhling)(?= |$)|[「『《]春|春[」』》]|(?:四季|seasons).*春/i],
  ["summer", /(?:^| )(summer|estate|ete|sommer)(?= |$)|[「『《]夏|夏[」』》]|(?:四季|seasons).*夏/i],
  ["autumn", /(?:^| )(autumn|fall|autunno|automne|herbst)(?= |$)|[「『《]秋|秋[」』》]|(?:四季|seasons).*秋/i],
  ["winter", /(?:^| )(winter|inverno|hiver)(?= |$)|[「『《]冬|冬[」』》]|(?:四季|seasons).*冬/i],
];
/** 題名にある季節の名前 */
function seasonsIn(title: string): string[] {
  const n = normalize(title);
  return SEASONS.filter(([, re]) => re.test(n) || re.test(title)).map(([k]) => k);
}

export type WorkMatch = { match: boolean; conflict: boolean };

/**
 * 題名と作品の照合。
 * conflict（別の作品）: 同じ種類の別の作品番号・枝番の食い違い、または題名の番号（No. N・第N番）が作品の番号・枝番のどれとも違う
 *   題名の調（イ短調・A minor・a-Moll）が作品の調と違うものも別の作品とみる
 * match: 作品番号が一致、または曲名（英語・原語の語の 6 割以上、日本語の曲名）が一致。
 *   曲名が「ヴァイオリン・ソナタ」のように種類と楽器の語だけの作品は、その語が全部あり、番号か調も合うときだけ一致（番号も調も持たない作品は、動画の題名に番号か調があるときだけ）
 */
export function compareWork(videoTitle: string, w: WorkQuery): WorkMatch {
  const n = normalize(videoTitle);
  const c = n.replace(/\s+/g, "");
  const cat = catalogStatus(n, w);
  const acceptable = new Set([...workNumbers(w), ...parseCatalog(w.catalog).flatMap((i) => (i.sub == null ? [] : [i.sub]))]);
  const shown = numbersIn(n);
  const numberConflict = acceptable.size > 0 && shown.length > 0 && !shown.some((x) => acceptable.has(x));
  if (cat === "mismatch" || numberConflict) return { match: false, conflict: true };
  if (cat === "match") return { match: true, conflict: false };
  const ownKeys = [...new Set([w.title.en, w.title.ja, w.title.original].flatMap((t) => (t ? keysIn(t) : [])))];
  const shownKeys = keysIn(videoTitle);
  const keyHit = shownKeys.some((k) => ownKeys.includes(k));
  if (ownKeys.length > 0 && shownKeys.length > 0 && !keyHit) return { match: false, conflict: true };
  const numberHit = shown.some((x) => acceptable.has(x));
  // 《四季》の別の季節だけの動画（全曲の動画は、季節の名前が無いか全部あるので外れない）
  const ownSeasons = seasonsIn([w.title.en, w.title.ja ?? "", w.title.original ?? ""].join(" "));
  const shownSeasons = seasonsIn(videoTitle);
  if (ownSeasons.length > 0 && shownSeasons.length > 0 && !shownSeasons.some((x) => ownSeasons.includes(x))) return { match: false, conflict: true };
  // 見分ける手がかり（番号か調）を作品が持つなら、動画の題名にもどれかが要る。どちらも持たない作品は語だけで決める
  // 同じ調の兄弟の曲がある作品（メンデルスゾーンの四重奏曲第1番と第5番はどちらも変ホ長調）は、調だけでは決めない。「(arr. Popper)」の編曲者の名前が題名にあれば決められる
  const arranger = /\((?:arr|ed)\. ([^)]+)\)/i.exec(w.title.en)?.[1];
  const arrangerHit = !!arranger && normalize(arranger).split(" ").some((x) => x.length >= 4 && n.split(" ").includes(x));
  // 日本語の愛称は、括弧つきで出ているときだけ手がかりにする（「鳥」「夢」のように短いものがある）
  const nickname = /[《「]([^》」]+)[》」]/.exec(w.title.ja ?? "")?.[1];
  const nicknameHit = !!nickname && [...videoTitle.normalize("NFKC").matchAll(/[《「『“"]([^》」』”"]+)[》」』”"]/g)].some((m) => m[1].trim() === nickname);
  const identified = numberHit || (keyHit && (!w.twin || arrangerHit || nicknameHit)) || (acceptable.size === 0 && ownKeys.length === 0);
  const words = new Set(unify(n.split(" ")));
  for (const t of [w.title.en, w.title.original]) {
    if (!t) continue;
    // 「(arr. …)」「(ed. …)」は曲を見分ける手がかりにしない。番号の数字は identified で見る
    const tokens = [...new Set(unify(titleTokens(t.replace(/\((?:arr|ed)\.[^)]*\)/gi, " "))))];
    if (tokens.length === 0) continue;
    const names = tokens.filter((x) => !/^\d+$/.test(x) && !COUNT.has(x));
    const own = names.filter((x) => !FORM.has(x)); // 「Emperor」「Seasons」のように、その曲を見分ける語
    if (names.length > 0 && own.length === 0) {
      // 番号も調も持たない作品は、動画の題名に番号か調があるときだけ（「Violin & Cello Duet - Rage Over a Lost Penny」は別の小品の編曲。2026-12-22）
      if (acceptable.size === 0 && ownKeys.length === 0 && shown.length === 0 && shownKeys.length === 0) continue;
      // 番号と調の両方が合えば、楽器の語が抜けていてもよい（「Bériot Concerto No. 9 in A minor」）
      if (identified && (names.every((x) => words.has(x)) || (numberHit && keyHit && names.some((x) => words.has(x))))) return { match: true, conflict: false };
      continue;
    }
    // 愛称などの見分ける語が 1 つも出ていなければ、番号が合うときだけ（「String Quartet in C major」だけでは《皇帝》と決められない）
    if (own.length > 0 && !own.some((x) => words.has(x)) && !numberHit) continue;
    const hit = tokens.filter((x) => words.has(x)).length;
    if (hit / tokens.length >= 0.6) return { match: true, conflict: false };
  }
  // 日本語の曲名は「調」より前の部分で照合する（「ヴァイオリン協奏曲第1番 イ短調」→「ヴァイオリン協奏曲第1番」）
  const ja = w.title.ja ? compact(w.title.ja.split(/[\s　]/)[0]) : "";
  if (ja.length < 2 || !c.includes(ja)) return { match: false, conflict: false };
  return { match: identified || !/^(ヴァイオリン|ヴィオラ|チェロ|ピアノ|弦楽)?(ソナタ|協奏曲|四重奏曲|五重奏曲|三重奏曲|二重奏曲)$/.test(ja), conflict: false };
}

// ── 別の楽器のための編曲 ───────────────────────────────────────
// 楽譜の編成と違う楽器だけの演奏（ヴァイオリンの曲のピアノ独奏・電気ギターなど）は、楽譜を見に来た人の役に立たないので外す。
// 原曲や伴奏の編成の違い（管弦楽の伴奏・弦楽合奏への編曲・歌の原曲・「ヴァイオリンとギター」など、弦楽器と組で書かれたもの）は外さない
const FOREIGN_RE = /(?:^| )(electric guitar|guitars?|sax|saxophones?|ukulele|marimba|accordion|harmonica|music box|organ|theremin|handpan|kalimba)(?= |$)/;
/** 弦楽器が別の楽器と組で書かれている題名（「Violin and Guitar」「guitar & cello」「ヴァイオリンとギター」） */
const STRING_NAME = "(?:violins?|violas?|cellos?|strings?|violoncello|violine|violon|ヴァイオリン|バイオリン|ヴィオラ|ビオラ|チェロ|弦楽合奏|弦楽)";
const OTHER_NAME = "(?:(?:electric |classical )?guitar|sax|saxophone|marimba|accordion|harmonica|organ|ギター|サックス|サクソフォン|オルガン|アコーディオン|マリンバ|ハーモニカ)";
const JOIN = "\\s*(?:\\band\\b|&|\\+|\\bwith\\b|\\bund\\b|\\bet\\b|と|・|＆|×|、)\\s*";
const FOREIGN_JA = /ギター|サックス|サクソフォン|サキソフォン|オルガン|アコーディオン|マリンバ|ウクレレ|ハーモニカ|オルゴール/;
const PAIR_RE = new RegExp(`${STRING_NAME}${JOIN}${OTHER_NAME}|${OTHER_NAME}${JOIN}${STRING_NAME}`, "i");
const PIANO_SOLO_RE = /(?:^| )(piano solo|solo piano|piano transcription|piano version|for piano solo)(?= |$)|ピアノソロ|ピアノ独奏/;
/** 「Transcr. Hess for Piano」のように、ピアノのための編曲と書かれた題名（「for Violin and Piano」「for Piano Trio」は当たらない） */
const PIANO_ARR_RE = /(?:^| )(?:arr|arranged|transcr|transcribed|transcription)(?: [^ ]+){0,3} for (?:solo )?piano(?! (?:trio|quartet|quintet|and|with|four|violin|cello|viola))(?= |$)/;
/** ピアノ独奏の編曲だけを載せるチャンネル（題名に「ピアノ」と書かれないことがある） */
const PIANO_CHANNELS = new Set(["rousseau", "kassia", "chris breemer"]);

/** 室内楽の管弦楽版（2026-12-26。ブラームスのピアノ四重奏曲第1番に、シェーンベルクの管弦楽版が付いた）。
 * 曲名が四重奏曲・三重奏曲などの作品だけを見る。独奏とピアノの曲（ツィゴイネルワイゼンなど）は独奏者が管弦楽の伴奏で弾く版があり、
 * 「G線上のアリア」「アイネ・クライネ・ナハトムジーク」は楽譜が弦楽四重奏でも、もともと合奏の曲。弦楽合奏への編曲も外さない */
const CHAMBER_NAME = /(?:^| )(?:trio|quartet|quintet|sextet|septet|octet)(?= |$)/;
const ORCHESTRATED_RE = /(?:^| )(?:(?:for|fur|pour|per) (?:(?:full|large|symphony|grosses|grand|grande) )?(?:orchestra|orchester|orchestre)|orchestrated|orchestration|orchestral version|orchester ?fassung)(?= |$)/;
const ORCHESTRATED_JA = /(?:(?<!弦楽)オーケストラ|(?<!室内)管弦楽)(?:版|編曲)/;
/** 管楽器のための版（2026-12-26。ヴァイオリン・ソナタに「for Flute and Piano」、ヴィオラ・ソナタに「Clarinet Sonata」が付いた）。
 * horn は人の姓（Ulrich Horn）と重なるので、「for Horn」とすぐ続くときだけ見る */
const WIND = "flutes?|flote|floten|clarinets?|klarinetten?|clarinettes?|oboes?|hautbois|bassoons?|fagott|recorders?|trumpets?|trompeten?|trombones?|tuba|euphonium|piccolo";
const WIND_RE = new RegExp(`(?:^| )(?:${WIND})(?= |$)`);
const FOR = "(?:for|fur|pour|per|para)";
/** 「for Flute and Piano」「for Clarinet, Cello and Piano」。「for Violin and …」のように弦楽器が先に来るものは当てない */
const FOR_WIND_RE = new RegExp(`(?:^| )${FOR} (?:(?:solo|two|three|\\d|a|b flat|bb|alto) )*(?:${WIND}|(?:basset |french |natural )?horns?)(?! or )(?= |$)`);
/** 「12 Horn Duos」「(flute version)」「フルート版」 */
const WIND_VERSION_RE = new RegExp(`(?:^| )(?:(?:${WIND}|horn) version|(?:basset |french |natural )?horn (?:duos?|duets?|trios?))(?= |$)|(?:フルート|クラリネット|オーボエ|ファゴット|リコーダー|トランペット|ホルン)版`);
/** 「for Clarinet (Viola) and Piano」。独奏とピアノの曲で、管楽器のすぐ後ろに弦楽器が並ぶのは「どちらでも」の意味（三重奏の「for Clarinet, Cello and Piano」とは違う） */
const WIND_OR_STRING_RE = new RegExp(`(?:^| )${FOR} (?:${WIND}|horn) (?:violin|viola|cello)(?= |$)`);
const WIND_JA = /フルート|クラリネット|オーボエ|ファゴット|リコーダー|トランペット|トロンボーン|(?<!ユー)チューバ|ホルン|ユーフォニアム/;
const STRING_WORD_RE = new RegExp(STRING_NAME, "i");
/** 弦楽器で弾いていると分かる書き方（「for Viola and Piano」「arr. for Violin」「Violin version」「ヴィオラ版」） */
const FOR_STRING_RE = new RegExp(`(?:^| )(?:${FOR} (?:(?:solo|two|three|\\d) )*(?:violins?|violas?|cellos?|violoncello|violine|violon|bratsche|alto and|alto et)|(?:violin|viola|cello) version|or (?:violin|viola|cello))(?= |$)|(?:ヴァイオリン|バイオリン|ヴィオラ|ビオラ|チェロ)版`);

function isWindVersion(videoTitle: string, w: WorkQuery): boolean {
  // もともと管楽器の入る作品（クラリネット協奏曲など）は見ない
  const own = [w.title.en, w.title.original ?? ""].map(normalize).join(" ");
  if (WIND_RE.test(own) || /(?:^| )horn(?= |$)/.test(own) || WIND_JA.test(w.title.ja ?? "")) return false;
  // 「originally for clarinet」は原曲の説明。「violoncello piccolo」は弦楽器
  const n = normalize(videoTitle).replace(/(^| )original(?:ly)?(?: (?:written|composed))? for [a-z]+/g, " ").replace(/(violoncello|cello|violino) piccolo/g, "$1");
  if (FOR_STRING_RE.test(n)) return false;
  if (/^(?:violin|viola|cello)-piano$/.test(w.scoring ?? "") && WIND_OR_STRING_RE.test(n)) return false;
  if (FOR_WIND_RE.test(n) || WIND_VERSION_RE.test(n)) return true;
  // 弦楽器の名前がどこにも無く、管楽器の名前だけがある
  return (WIND_RE.test(n) || WIND_JA.test(videoTitle)) && !STRING_WORD_RE.test(videoTitle);
}

/**
 * 題名に弦楽器の名前が無いときに、チャンネル名と作品名で見分けるもの（2026-12-30）
 *   - 管楽器のチャンネル（「Trombone Ensemble」のシューマンのロマンス）
 *   - もともと別の楽器の曲を弦楽器のために直した楽譜（「12 Duos (version for violin and viola)」）。原曲の奏者（ホルン）の動画は楽器名が書かれないので、
 *     題名かチャンネル名に弦楽器の名前があるものだけを付ける
 */
function lacksStrings(videoTitle: string, channelTitle: string, w: WorkQuery): boolean {
  if (STRING_WORD_RE.test(videoTitle) || STRING_WORD_RE.test(channelTitle)) return false;
  const own = normalize(w.title.en);
  if (/(?:^| )version for (?:violin|viola|cello)/.test(own)) return true;
  return (WIND_RE.test(normalize(channelTitle)) || WIND_JA.test(channelTitle)) && !WIND_RE.test(own);
}

/**
 * もとは別の楽器の曲で、ヴァイオリンのほかにチェロ・クラリネットなどでもよく弾かれる作品（2026-12-30）。題名に楽器が書かれない動画は
 * どの楽器か分からない（シューマンの 3 つのロマンスに、チェロの演奏が付いた）ので、題名に「ヴァイオリン」があるものだけを付ける
 */
const VIOLIN_NAMED_ONLY = new Set(["schumann-three-romances"]);
// 正規化した題名（í → i）に当てる。violoncelle・violonchelo（チェロ）と、奏者の violinist・violoniste は除く
const VIOLIN_WORD_RE = /violin(?!ist)|violon(?!c|ist)|ヴァイオリン|バイオリン/;

export function isForeignInstrument(videoTitle: string, channelTitle: string, w: WorkQuery): boolean {
  if (!w.scoring || w.scoring === "piano") return false;
  if (VIOLIN_NAMED_ONLY.has(w.id) && !VIOLIN_WORD_RE.test(normalize(videoTitle))) return true;
  if (lacksStrings(videoTitle, channelTitle, w)) return true;
  const n = normalize(videoTitle);
  if (CHAMBER_NAME.test(normalize(w.title.en)) && (ORCHESTRATED_RE.test(n) || ORCHESTRATED_JA.test(videoTitle))) return true;
  if (isWindVersion(videoTitle, w)) return true;
  const m = FOREIGN_RE.exec(n);
  if (FOREIGN_JA.test(videoTitle) && !PAIR_RE.test(videoTitle)) return true;
  if (m && !PAIR_RE.test(videoTitle) && !normalize(w.title.en).includes(m[1])) return true;
  return PIANO_SOLO_RE.test(n) || PIANO_ARR_RE.test(n) || PIANO_CHANNELS.has(normalize(channelTitle));
}

/**
 * この動画（題名とチャンネル名）を作品に付けてよいか。候補の選別と、保存済みの動画の見直し（pickDue）で同じ基準を使う
 */
export function fitsWork(videoTitle: string, channelTitle: string, w: WorkQuery): boolean {
  const { match, conflict } = compareWork(videoTitle, w);
  return match && !conflict && !hasTalkWord(videoTitle) && !isTalkChannel(channelTitle) && !isBackground(videoTitle) && !isAccompanimentOnly(videoTitle, channelTitle) && !isNamesake(videoTitle, w) && !isForeignInstrument(videoTitle, channelTitle, w);
}

/** 題名に作品が入っているか（別の作品と分かるものは false） */
export function matchesWork(videoTitle: string, w: WorkQuery): boolean {
  return compareWork(videoTitle, w).match;
}

/** 作曲家の名前の候補（姓・短い名前・原語・日本語・別名） */
export function composerNames(w: WorkQuery): string[] {
  const last = (s?: string) => (s ? s.trim().split(/\s+/).pop() : undefined);
  const names = [w.composer.short, last(w.composer.en), last(w.composer.original), w.composer.shortJa, ...(w.composer.aliases ?? [])];
  return [...new Set(names.filter((x): x is string => !!x).map(compact).filter((x) => x.length >= 3 || /[^\x00-\x7f]/.test(x)))];
}

export function mentionsComposer(text: string, w: WorkQuery): boolean {
  const c = compact(text);
  return composerNames(w).some((name) => c.includes(name));
}

// ── 不適切な動画の語 ───────────────────────────────────────
// 演奏ではない・別の楽器の編曲・教材などの動画（題名で判定。大文字小文字・アクセントは区別しない）
const BAD_WORDS = [
  "cover", "tutorial", "karaoke", "reaction", "react", "game", "gameplay", "minecraft", "midi", "synthesia", "piano tutorial",
  "lesson", "how to play", "play along", "playalong", "backing track", "accompaniment track", "8 bit", "8bit", "ringtone",
  "slowed", "sped up", "nightcore", "remix", "trap", "lofi", "lo fi", "meme", "fortnite", "roblox", "ai cover",
  "弾いてみた", "ひいてみた", "演奏してみた", "歌ってみた", "カラオケ", "伴奏音源", "マイクラ", "ゲーム", "解説", "レッスン",
];
const BAD_RE = new RegExp(`(^|[^\\p{L}\\p{N}])(${BAD_WORDS.map((w) => normalize(w).replace(/\s+/g, "\\s*")).join("|")})(?=$|[^\\p{L}\\p{N}])`, "u");
// 日本語の語は前後が文字でも当てる（日本語は語の区切りに空白を使わないため）
const BAD_JA = BAD_WORDS.filter((w) => /[^\x00-\x7f]/.test(w)).map(normalize);

export function hasBadWord(title: string): boolean {
  const n = normalize(title);
  return BAD_RE.test(n) || BAD_JA.some((w) => n.includes(w));
}

// ── 話す動画（2026-12-13 運営者の指示：純粋な音楽動画だけにする） ─────────────
// 英語の複数形（lessons・interviews など）は語のあとの s / es で当てる。曲名に出る語（Introduction・Story・Legend など）は入れない。作品の題名に当たらないことは単体テストで全作品を確かめる
const TALK_WORDS = [
  // 英語
  "talk", "talks", "podcast", "interview", "lecture", "masterclass", "master class", "analysis", "analyse", "analyze", "analysing", "analyzing",
  "analyzed", "explained", "explains", "explanation", "documentary", "documentaries", "review", "vlog", "commentary", "q a", "discussion", "webinar",
  "pre concert", "behind the scenes", "making of", "unboxing", "tips", "trailer", "teaser", "reacts", "breakdown", "lesson", "tutorial",
  "how to", "in conversation", "conversation", "speech",
  // 2026-12-22 の検査で残っていたもの（指揮者の講座・聴き比べの話・弓の使い方の講座・話の入った演奏）
  "interpretation class", "performer comments", "greatest recordings", "best recordings", "if i could choose", "bow technique", "funniest", "recommendation",
  // ドイツ語・フランス語（アクセントを外した形。題名も normalize でアクセントを外してから照合する）
  "gesprach", "einfuhrung", "werkeinfuhrung", "vortrag", "vortrage", "erklarung", "analyse", "meisterkurs", "dokumentation", "erklart",
  "entretien", "conference", "explication", "lecon", "documentaire", "presentation",
  // 日本語（前後が文字でも当てる）。曲名・楽章名・団体名に出る語（ラジオ・特集・比較・お話・語り・生配信）は入れない
  "トーク", "対談", "インタビュー", "講座", "講義", "講演", "レクチャー", "授業", "解説", "紹介", "語る", "語ります", "雑談", "お話し",
  "お話会", "マスタークラス", "練習法", "弾き方", "コツ", "考察", "聴きどころ", "喋", "しゃべ", "ポッドキャスト", "レビュー", "分析", "予告",
  "メイキング", "ドキュメンタリー", "対話", "質問", "レッスン",
];
const TALK_RE = new RegExp(`(^|[^\\p{L}\\p{N}])(${TALK_WORDS.filter((w) => /^[\x00-\x7f]+$/.test(w)).map((w) => normalize(w).replace(/\s+/g, "\\s*")).join("|")})(?:s|es)?(?=$|[^\\p{L}\\p{N}])`, "u");
const TALK_JA = TALK_WORDS.filter((w) => /[^\x00-\x7f]/.test(w)).map(normalize);
/** 話すのが中心になりやすい YouTube の分類（ハウツー・ニュース・科学と技術）。教育（27）は音楽大学などが演奏の録画を上げることがあるので外さず、点を下げる */
const TALK_CATEGORIES = new Set(["25", "26", "28"]);
const EDUCATION_CATEGORY = "27";
export const MUSIC_CATEGORY = "10";

/** 話す動画だけのチャンネル（題名に話す動画の語が出ないことがある） */
const TALK_CHANNEL_RE = /(?:^| )(dave hurwitz|richard atkinson)(?= |$)/;
export const isTalkChannel = (channelTitle: string): boolean => TALK_CHANNEL_RE.test(normalize(channelTitle));

/** 題名だけで話す動画と分かるか（保存済みの動画の見直しにも使う） */
export function hasTalkWord(title: string): boolean {
  const n = normalize(title);
  return TALK_RE.test(n) || TALK_JA.some((w) => n.includes(w));
}

/** 話す動画（トーク・解説・講座など）か。題名の語か、話すのが中心の分類で判定する */
export function isTalkVideo(c: Pick<Candidate, "title" | "categoryId"> & { channelTitle?: string }): boolean {
  return hasTalkWord(c.title) || TALK_CATEGORIES.has(c.categoryId) || isTalkChannel(c.channelTitle ?? "");
}

// ── 全曲の演奏か、一部の楽章だけか（2026-12-26 運営者の指示：全楽章を弾いている動画を優先する） ─────────────
// 長さ（作品ごとの下限 w.whole）と、題名の楽章の印（「III. Notturno」「1st mov.」「第2楽章」「1. Satz」「Mvt. 2」）で見分ける。
// 1 つの楽章の印があれば、長くても一部とみる（協奏曲の第1楽章は 20 分を超えることがある）。
// 並べる順に使うだけで、候補からは外さない（全曲の動画が無い作品から、今ある動画を消さない）

/** 題名の楽章の印。part: 1 つの楽章・抜粋と分かる / several: 楽章が 2 つ以上並んでいる・全楽章と書いてある / word: 番号は無いが、速さの言葉や楽章の名前がある / none */
export type PartMark = "part" | "several" | "word" | "none";

const MOV = "(?:mvts?|movts?|movs?|mvmts?|movements?|movments?|mouvements?|satz|satze)";
const ORDINALS: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, last: 9, final: 9 };
const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15 };
const ROMAN_NUM = "(?:XV|XIV|XI{0,3}|IX|IV|VI{0,3}|V|I{1,3}|X)";
const KANJI = "一二三四五六七";
/** 番号の前にあると、楽章ではなく作品や巻の番号になる語（「Suite III」「Sonata II」「Hob. III」） */
const NOT_MOVEMENT_BEFORE = /(?:suites?|sonatas?|sonate|concertos?|concerti|konzert|partitas?|quartets?|trios?|violins?|violine|violas?|cellos?|vln?|vn|book|vol|volume|heft|band|livre|series|serie|act|hob|h|no|nr|op)[.\s]*$/i;
/** 「1.」の続きにあると、楽章ではなく作品の番号や日付になる語 */
const NOT_MOVEMENT_AFTER = /(?:konzert|sonate|sonatine|sinfonie|symphonie|suite|partita|quartett|quintett|trio|satz)$|^(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)$/i;
/** 楽章の名前・速さの言葉（作品の曲名にある語は除いて使う） */
const MOVEMENT_WORDS = new Set([
  "allegro", "allegretto", "andante", "andantino", "adagio", "adagietto", "largo", "larghetto", "lento", "grave", "presto", "prestissimo", "vivace", "moderato",
  "scherzo", "menuetto", "menuett", "menuet", "minuet", "minuetto", "rondo", "rondeau", "finale", "nocturne", "notturno", "cavatina", "fuga", "fugue", "fuge",
  "prelude", "preludio", "praeludium", "praludium", "allemande", "courante", "sarabande", "gavotte", "bourree", "gigue", "siciliana", "loure", "ciaccona", "chaconne",
  "romanze", "elegia", "canzonetta", "intermezzo", "dankgesang", "traumerei",
]);
/** 「I.」「V.」が人の名前の頭文字（V. Repin）でなく楽章の番号のときに、続きに出る語 */
const TEMPO_MORE = new Set(["molto", "poco", "un", "con", "sostenuto", "maestoso", "mit", "nicht", "bewegt", "lebhaft", "langsam", "rasch", "schnell", "pezzo", "tempo", "tema", "theme", "thema", "pastorale", "marcia", "marsch", "waltz", "valse", "walzer", "toccata", "tranquillo", "animato", "quasi", "introduction", "introduzione", "variations", "variationen", "jig", "basse", "assai", "comodo", "andantino"]);
/** コンクールの題名の「Finale」は決勝のこと */
const CONTEST_RE = /(?:^| )(?:competition|concours|concurso|concorso|wettbewerb|contest)(?= |$)/;
const WORD_JA = /ノクターン|夜想曲|フィナーレ|メヌエット|スケルツォ|アダージョ|アレグロ|アンダンテ|ラルゴ|プレスト|ロンド|プレリュード|前奏曲|トロイメライ|シャコンヌ|フーガ/;
const FULL_RE = new RegExp(`(?:^| )(?:complete|entire|integral|integrale|completo|completa|gesamt|all (?:\\w+ )?${MOV}|full(?! (?:hd|uhd|score|orchestra|screen|orchestral|version score)))(?= |$)`);
const FULL_JA = /全\s*[0-9一二三四五六七]?\s*楽章|全曲|全乐章|全樂章|전\s*악장/;
const EXCERPT_RE = /(?:^| )(?:excerpts?|extraits?|ausschnitte?|highlights?|snippet|(?:1st|2nd|3rd|first|second|third) part|(?:part|pt|teil|partie) (?:\d|i{1,3}|iv|one|two|three))(?= |$)/;
const EXCERPT_JA = /抜粋|前半|後半/;

/** 「Menuetto I-II」「Bourrée I & II」の舞曲の番号（楽章の番号ではない） */
const DANCE_NUM_RE = new RegExp(`((?:menuett?o?|minuett?o?|bourr[ée]e?|gavotte?|passepied|gigue|trio)s?)\\s+I{1,3}(?:\\s*(?:[-–—/&,]|and|und|et|e)\\s*I{1,3})?(?![\\p{L}\\p{N}])`, "giu");

export function partMark(title: string, w: WorkQuery): PartMark {
  const raw = title.normalize("NFKC").replace(DANCE_NUM_RE, "$1");
  const n = normalize(title);
  // 「No. 4, Mvt. 1」「No.2 3rd mov.」「op.55-6 1st mvt.」の作品の番号・枝番を、楽章の番号と読まない
  const mv = n.replace(/(^| )(?:nos?|nr|n|op|opus|k|kv|d|bwv|rv|wv|number) \d+[a-z]?(?: \d+(?= \d(?:st|nd|rd|th|er|re|eme|e) ))?(?= |$)/g, "$1#");
  const found = new Set<number>();
  let range = false;

  // 「1st mov.」「2nd & 3rd movements」「first movement」「1. Satz」「1er mouvement」「3 mov」
  const ord = "(\\d)(?:st|nd|rd|th|er|re|eme|e)?|(first|second|third|fourth|fifth|sixth|last|final)";
  for (const m of mv.matchAll(new RegExp(`(?:^| )(?:${ord})(?: (?:and |und |et )?(?:${ord}))? (${MOV})(?= |$)`, "g"))) {
    // 「in 4 movements」は楽章の数
    if (m[1] && !m[3] && !m[4] && /^(?:movements|mouvements|satze)$/.test(m[5]) && !/(?:^| )\d(?:st|nd|rd|th|er|re|eme|e) /.test(m[0])) {
      range = true;
      continue;
    }
    for (const x of [m[1], m[3]]) if (x) found.add(Number(x));
    for (const x of [m[2], m[4]]) if (x) found.add(ORDINALS[x]);
  }
  // 「Mvt. 2」「Movement III」「mov. 1-3」
  for (const m of mv.matchAll(new RegExp(`(?:^| )${MOV} (\\d|i{1,3}|iv|vi{0,3})((?: (?:and |to )?(?:\\d|i{1,3}|iv|vi{0,3}))*)(?= |$)`, "g"))) {
    found.add(/\d/.test(m[1]) ? Number(m[1]) : (ROMAN[m[1].toUpperCase()] ?? 0));
    if (m[2]) range = true;
  }
  // 「第2楽章」「第一楽章」「1악장」「第1〜3楽章」
  if (new RegExp(`[0-9${KANJI}]\\s*[-–—~〜・、,&と]\\s*第?\\s*[0-9${KANJI}]\\s*(?:楽章|乐章|樂章|악장)`).test(raw)) range = true;
  else for (const m of raw.matchAll(new RegExp(`([0-9${KANJI}])\\s*(?:楽章|乐章|樂章|악장)`, "g"))) {
    if (!/全\s*$/.test(raw.slice(0, m.index))) found.add(/\d/.test(m[1]) ? Number(m[1]) : KANJI.indexOf(m[1]) + 1);
  }
  // 「III. Notturno」「IV - Allegro」「(II)」。範囲（I–IV）は 1 つの楽章ではない
  const romanRange = new RegExp(`(?<![\\p{L}\\p{N}])${ROMAN_NUM}\\s*[-–—~〜]\\s*${ROMAN_NUM}(?![\\p{L}\\p{N}])`, "u");
  if (romanRange.test(raw)) range = true;
  else for (const m of raw.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.])(${ROMAN_NUM})(?:\\s*[.:)\\]]|\\s+[-–—]|\\s*$)\\s*([^\\s]*)`, "gu"))) {
    const before = raw.slice(0, m.index);
    const rest = raw.slice(m.index + m[0].length - m[2].length).split(/[|/]/)[0];
    if (/^\d/.test(m[2]) || NOT_MOVEMENT_BEFORE.test(before)) continue;
    if (/^[IVX]$/.test(m[1]) && m[2] && !/:\s*$/.test(before)) {
      const words = normalize(rest).split(" ");
      if (!words.some((x) => MOVEMENT_WORDS.has(x) || TEMPO_MORE.has(x))) continue;
    }
    found.add(ROMAN[m[1]]);
  }
  // 「II, III & IV」と番号だけが並ぶもの
  for (const m of raw.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.])${ROMAN_NUM}(?:\\s*,\\s*${ROMAN_NUM})*\\s*(?:&|,|and|und|et|と)\\s*${ROMAN_NUM}(?![\\p{L}\\p{N}])`, "gu"))) {
    if (!NOT_MOVEMENT_BEFORE.test(raw.slice(0, m.index))) for (const x of m[0].matchAll(new RegExp(`(?<![A-Za-z])${ROMAN_NUM}(?![A-Za-z])`, "g"))) found.add(ROMAN[x[0]]);
  }
  // 「Op. 73: 1. Allegro moderato」。「1. Violinkonzert」は作品の番号、「5. Mai 2019」は日付
  const arabic = [...raw.matchAll(/(^|[\s:\-–—|)\]"”,;/・])(\d)\.\s*(\p{L}+)/gu)].filter((m) => !NOT_MOVEMENT_AFTER.test(m[3]));
  const nums = new Set(arabic.map((m) => Number(m[2])));
  // 「1. Allegro, 2. Andante, 3. Rondo」と並んでいれば、全部を数える。1 つだけなら、区切りの記号のすぐ後ろにあるときだけ楽章の番号とみる
  if (nums.has(1) && nums.has(2)) for (const x of nums) found.add(x);
  else for (const m of raw.matchAll(/[:\-–—|)\]"”]\s*(\d)\.\s*(\p{L}+)/gu)) if (!NOT_MOVEMENT_AFTER.test(m[2])) found.add(Number(m[1]));

  // 「II, III & IV」「Mov. 3-4/4」のように第1楽章の無い並びは、全曲ではない
  if (found.size >= 1 && (range || found.size >= 2) && !found.has(1)) return "part";
  if (range || found.size >= 2) return "several";
  if (found.size === 1 || EXCERPT_RE.test(n) || EXCERPT_JA.test(raw)) return "part";
  if (FULL_RE.test(n) || FULL_JA.test(raw)) return "several";
  const own = new Set([w.title.en, w.title.original ?? ""].flatMap((t) => normalize(t).split(" ")));
  // 速さの言葉が 3 種類以上並ぶ題名は、全部の楽章を書いたものとみて、長さで決める
  const words = new Set(n.split(" ").filter((x) => MOVEMENT_WORDS.has(x) && !own.has(x) && !(x === "finale" && CONTEST_RE.test(n))));
  if (words.size >= 3) return "none";
  if (words.size > 0 || (WORD_JA.test(raw) && !WORD_JA.test(w.title.ja ?? ""))) return "word";
  return "none";
}

/** whole: 全曲（1 つの楽章・小品だけの作品はいつもこれ） / item: 曲集の中の 1 曲を通した演奏 / part: 一部の楽章だけ・短い */
export type Coverage = "whole" | "item" | "part";
const TIER: Record<Coverage, number> = { whole: 2, item: 1, part: 0 };
/** 全曲というだけで先に出すのに要る点数（再生 300 回ほど）。ほとんど再生されていない動画を、名の知れた演奏より先にしない */
export const WHOLE_MIN_SCORE = 3.5;

/** 同じ曲をくり返す動画（長くても、全曲を弾いているとは限らない） */
const LOOP_RE = /(?:^| )(?:loop|looped|extended)(?= |$)/;
// 「hr」は書かない（「op. 104 ∙ hr-Sinfonieorchester」に当たる）
const HOURS_RE = /(?:^| )(?:\d+|one) ?hours?(?= |$)/;
const LOOP_JA = /耐久|作業用|(?<!グ)ループ/;

function isLoop(title: string): boolean {
  const raw = title.normalize("NFKC");
  const n = normalize(title);
  if (LOOP_RE.test(n) || LOOP_JA.test(raw)) return true;
  // 「無伴奏チェロ組曲 全曲 2時間」「Complete Cello Suites (2 hours)」はくり返しではない
  return (HOURS_RE.test(n) || /\d\s*時間/.test(raw)) && !FULL_JA.test(raw) && !FULL_RE.test(n);
}

/** 聞き流し用にくり返す動画（2026-12-26。ショパンの夜想曲 Op.9 に「Nocturne Op.9 No2 (60 min) … Studying」が付いた）。演奏を見せる動画ではないので候補から外す */
// 「relaxing」「癒し」「concentration」だけでは普通の演奏の題名にもあるので見ない（「concentration camp」「癒しのヴァイオリン」）
const BACKGROUND_RE = /(?:^| )(?:studying|study music|for (?:study|sleep|sleeping|relaxation|concentration)|background music|sleep music|deep sleep|bgm)(?= |$)/;
const BACKGROUND_JA = /睡眠用|勉強用|作業用|聞き流し|聴き流し/;

export function isBackground(title: string): boolean {
  return isLoop(title) || BACKGROUND_RE.test(normalize(title)) || BACKGROUND_JA.test(title.normalize("NFKC"));
}

/** 独奏の入っていない伴奏だけの動画（2026-12-29。「Piano Accompaniment」が 3 本付いた）。「with piano accompaniment」は独奏のある演奏 */
const ACCOMPANIMENT_RE = /(?:^| )(?<!(?:^| )(?:with|w|and|mit|avec) )(?:(?:piano|orchestral|orchestra) accompaniment|accompaniment only|only accompaniment|karaoke|backing track|minus one|play ?along)(?= |$)/;
const ACCOMPANIMENT_JA = /伴奏のみ|伴奏だけ|伴奏音源|カラオケ|(?:練習|合わせ)用\s*(?:ピアノ)?伴奏/;
export function isAccompanimentOnly(title: string, channelTitle = ""): boolean {
  return ACCOMPANIMENT_RE.test(normalize(title)) || ACCOMPANIMENT_JA.test(title.normalize("NFKC")) || /^piano accompaniment/.test(normalize(channelTitle));
}

/** 同じ姓の別の作曲家（2026-12-29。フェリックス・メンデルスゾーンの四重奏曲に、姉のファニー・ヘンゼルの四重奏曲が付いた） */
const NAMESAKES: [string, RegExp][] = [
  ["mendelssohn", /(?:^| )(?:fanny|hensel)(?= |$)|ファニー|ヘンゼル/],
  ["schumann", /(?:^| )clara (?:wieck )?schumann(?= |$)|クララ・?シューマン/],
  ["mozart", /(?:^| )(?:leopold|franz xaver) mozart(?! (?:international )?(?:violin )?(?:competition|wettbewerb))(?= |$)|レオポルト/],
  ["haydn", /(?:^| )(?:johann )?michael haydn(?= |$)|ミヒャエル・?ハイドン/],
  ["bach", /(?:^| )(?:c p e|cpe|j c|jc|w f|wf|johann christian|carl philipp emanuel|wilhelm friedemann) bach(?= |$)/],
];
function isNamesake(title: string, w: WorkQuery): boolean {
  const n = normalize(title);
  const own = normalize([w.composer.en, w.composer.original ?? "", w.title.en].join(" "));
  return NAMESAKES.some(([name, re]) => own.split(" ").includes(name) && !re.test(own) && (re.test(n) || re.test(title)));
}

/** 動画が作品のどこまでを弾いているか */
export function coverageOf(videoTitle: string, durationSec: number, w: WorkQuery): Coverage {
  if (!w.whole) return "whole";
  const mark = partMark(videoTitle, w);
  if (mark === "part" || isLoop(videoTitle)) return "part";
  // 楽章の名前だけが付いた題名（「Heiliger Dankgesang」「Chaconne」）は、長い 1 つの楽章かもしれないので、下限の 1.5 倍（曲集の中の 1 曲は 2 倍）を求める
  if (durationSec >= w.whole.minSec * (mark === "word" ? 1.5 : 1)) return "whole";
  return w.whole.itemSec && durationSec >= w.whole.itemSec * (mark === "word" ? 2 : 1) ? "item" : "part";
}

/** 長さの分からない動画（保存済みの動画は長さを持たない）が、題名だけで一部の楽章と分かるか */
export function isPartByTitle(videoTitle: string, w: WorkQuery): boolean {
  if (!w.whole) return false;
  const mark = partMark(videoTitle, w);
  return mark === "part" || mark === "word";
}

// ── 公式らしいチャンネル ─────────────────────────────────────
const OFFICIAL_RE =
  /\b(orchestra|orchester|orchestre|orquesta|orchestra|philharmoni\w*|symphon\w*|sinfoni\w*|ensemble|quartet\w*|quartett|quatuor|cuarteto|chamber|kammer\w*|records|recordings|classics|classical|deutsche grammophon|decca|warner|naxos|sony|harmonia mundi|bis records|chandos|hyperion|alpha classics|erato|ecm|medici|arte concert|official|vevo|festival|conservator\w*|hochschule|academy|akademie|radio|wiener|berliner|london)\b|交響楽団|管弦楽団|フィルハーモニー|弦楽四重奏団|合奏団|室内管弦楽団|公式|レーベル|音楽大学/;

/** 「- Topic」チャンネル（YouTube が自動で作るアーティスト・レーベルの公式音源のチャンネル） */
export const isTopicChannel = (channelTitle: string): boolean => /\s-\s(Topic|トピック)$/i.test(channelTitle.trim());

export function sourceFlags(c: Candidate): SourceFlag[] {
  const flags: SourceFlag[] = [];
  if (isTopicChannel(c.channelTitle)) flags.push("topic");
  if (c.licensedContent) flags.push("licensed");
  if (!isTopicChannel(c.channelTitle) && (OFFICIAL_RE.test(c.channelTitle.toLowerCase()) || OFFICIAL_RE.test(c.channelDescription.slice(0, 500).toLowerCase()))) {
    flags.push("official_channel");
  }
  return flags;
}

// ── 除外と点数 ───────────────────────────────────────────
export const MIN_DURATION_SEC = 90;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** 使えない動画の理由（使えるなら null） */
export function exclusionReason(c: Candidate, blocked: ReadonlySet<string>): string | null {
  if (!VIDEO_ID.test(c.videoId)) return "invalid_id";
  if (blocked.has(c.videoId)) return "blocked";
  if (!c.embeddable) return "not_embeddable";
  if (c.ageRestricted) return "age_restricted";
  if (c.live) return "live";
  if (!c.public) return "not_public";
  if (c.durationSec <= 0) return "no_duration";
  if (isTalkVideo(c)) return "talk";
  return null;
}

/** ISO 8601 の長さ（PT1H2M3S）を秒に。読めなければ 0 */
export function parseDuration(iso: string): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? "");
  if (!m) return 0;
  const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

export function popularityTerm(views: number): number {
  return Math.log10(Math.max(0, views) + 1);
}

/** 高評価の割合の項（0〜3）。再生 100 回未満・高評価が非公開は中立の 1 */
export function likeTerm(views: number, likes: number | null): number {
  if (likes == null || views < 100) return 1;
  const ratio = Math.max(0, likes) / views;
  return 3 * Math.min(ratio, 0.04) / 0.04;
}

export function scoreCandidate(w: WorkQuery, c: Candidate): { score: number; flags: SourceFlag[]; workMatch: boolean; workConflict: boolean; composerMatch: boolean } {
  const flags = sourceFlags(c);
  let score = popularityTerm(c.views) + likeTerm(c.views, c.likes);
  if (flags.includes("topic")) score += 2.5;
  if (flags.includes("licensed")) score += 1;
  if (flags.includes("official_channel")) score += 1.5;

  const { match: workMatch, conflict: workConflict } = compareWork(c.title, w);
  const inTitle = mentionsComposer(c.title, w);
  // 「- Topic」の動画は題名に作曲家が無く、説明文（Provided to YouTube by …）にだけ書かれることが多い
  const inDescription = !inTitle && mentionsComposer(c.description.slice(0, 1500), w);
  if (!workMatch) score -= 3;
  if (!inTitle) score -= inDescription ? 1 : 3;
  if (c.durationSec < MIN_DURATION_SEC) score -= 8;
  if (c.durationSec > 3 * 3600) score -= 2;
  if (hasBadWord(c.title)) score -= 10;
  if (c.categoryId === EDUCATION_CATEGORY) score -= 4;
  else if (c.categoryId && c.categoryId !== MUSIC_CATEGORY) score -= 1.5;
  return { score: Math.round(score * 1000) / 1000, flags, workMatch, workConflict, composerMatch: inTitle || inDescription };
}

/**
 * 候補を並べて上位を返す（1 本目を表示、残りは予備）。楽章が複数ある作品は全曲の演奏を先にする。除外した動画・題名に作品が無い動画・作曲家の分からない動画・
 * 点数が下限（minScore）に届かない動画は入れない（全曲の演奏でも同じ）。同じ点数なら再生回数の多い順
 */
export function rankCandidates(w: WorkQuery, cands: Candidate[], blocked: Iterable<string> = [], keep = 3, minScore = 2): Ranked[] {
  const block = new Set(blocked);
  const seen = new Set<string>();
  const scored: (Ranked & { views: number })[] = [];
  for (const c of cands) {
    if (seen.has(c.videoId)) continue;
    seen.add(c.videoId);
    if (exclusionReason(c, block)) continue;
    const s = scoreCandidate(w, c);
    // 別の作品と分かる動画（番号の食い違い）は、再生回数が多くても予備にも入れない
    if (s.workConflict) continue;
    // 作曲家だけが合う動画（同じ作曲家の別の曲）は出さない（2026-12-22。違う曲を出すより、出さない方がよい）
    if (!fitsWork(c.title, c.channelTitle, w)) continue;
    // 作曲家が題名にも説明文にも無い動画は、作曲家ごとの番号（BWV・K. など。Op. は作曲家をまたいで重なる）が合うときだけ（ストラヴィンスキーの「プルチネッラ」など、同じ名前の別の曲を選ばない）
    if (!s.composerMatch && catalogStatus(normalize(c.title), { ...w, catalog: w.catalog.filter((x) => x.type !== "op" && x.type !== "woo") }) !== "match") continue;
    if (s.score < minScore) continue;
    scored.push({ videoId: c.videoId, title: c.title.slice(0, 300), channelTitle: c.channelTitle.slice(0, 200), score: s.score, flags: s.flags, coverage: coverageOf(c.title, c.durationSec, w), views: c.views });
  }
  // 全曲の演奏を先に並べ、その中で点数の順にする（全曲が無ければ、一部の楽章の動画が今までどおり 1 本目になる）
  const tier = (r: Ranked) => (r.score >= WHOLE_MIN_SCORE ? TIER[r.coverage] : 0);
  scored.sort((a, b) => tier(b) - tier(a) || b.score - a.score || b.views - a.views);
  return scored.slice(0, keep).map(({ views: _views, ...r }) => r);
}

/** search.list の q（作曲家・曲名・作品番号。曲名に作品番号が入っていれば重ねない） */
export function buildSearchQuery(w: WorkQuery): string {
  const composer = w.composer.short || w.composer.en.split(/\s+/).pop() || w.composer.en;
  const parts = [composer, w.title.en];
  const cat = w.catalog[0] ? catalogText(w.catalog[0]) : "";
  if (cat && !hasCatalog(normalize(w.title.en), w.catalog)) parts.push(cat);
  if (VIOLIN_NAMED_ONLY.has(w.id)) parts.push("violin"); // オーボエ・チェロの演奏が上位を占めて、合う動画が残らないのを防ぐ
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 200);
}

/**
 * 1 回目の検索に全曲の動画が無かったときの、2 回目の検索（全曲と分かる語を足し、長い作品は 20 分を超える動画だけにする）。
 * 楽章ごとに分かれた公式音源が検索の上位を占める作品で、全曲の動画を拾うため
 */
export function buildWholeSearch(w: WorkQuery): { q: string; videoDuration?: "long" } {
  const q = `${buildSearchQuery(w).slice(0, 190)} complete`;
  return w.whole && w.whole.minSec >= 17 * 60 ? { q, videoDuration: "long" } : { q };
}

// ── 1 日分の対象の選び方 ─────────────────────────────────────
export const REFRESH_DAYS = 25; // YouTube API サービスの規約（保存した情報は 30 日以内に更新する）より早めに検索し直す
export const MAX_AGE_DAYS = 30; // これより古い情報は公開しない・消す

export type StoredState = { work_id: string; checked_at: string | null; admin_blocked: boolean; admin_pinned_video_id: string | null; pinned_checked_at: string | null; title?: string | null; channel_title?: string | null; video_id?: string | null };

/** 全曲を優先する選び方を直した日時。これより前に選んだ動画だけを、一度だけ見直す（全曲が見つからなかった作品を毎日は検索しない）。
 * 2026-12-29: 「II, III & IV」などを全曲と読み違えた分を選び直すため、最初の選び直し（12/26〜12/28 日本時間）が終わった後の日時に進めた。
 * これより後に古い選び方で選ばれた動画は見直しに入らないので、本番への反映が 2027-01-07（25 日ごとの選び直しが始まる頃）より遅れるときは、反映の直前の日時に直す */
export const WHOLE_SINCE = "2026-12-28T00:00:00Z";

const beforeWhole = (w: WorkQuery, r: StoredState): boolean => !!w.whole && !!r.title && !!r.checked_at && Date.parse(r.checked_at) < Date.parse(WHOLE_SINCE);

/** 長さを調べる動画（全曲を優先する前に選び、題名だけでは一部の楽章と分からないもの）。保存した動画は長さを持たないので、videos.list（50 本で 1 単位）で調べる */
export function pickForDuration(works: WorkQuery[], rows: StoredState[]): string[] {
  const byId = new Map(rows.map((r) => [r.work_id, r]));
  const out = new Set<string>();
  for (const w of works) {
    const r = byId.get(w.id);
    if (!r || r.admin_blocked || r.admin_pinned_video_id || !r.video_id) continue;
    if (beforeWhole(w, r) && !isPartByTitle(r.title!, w)) out.add(r.video_id);
  }
  return [...out];
}

/** 保存済みの動画が全曲でないか */
function isPartStored(w: WorkQuery, r: StoredState, durations: ReadonlyMap<string, number>): boolean {
  const sec = r.video_id ? durations.get(r.video_id) : undefined;
  return sec != null ? coverageOf(r.title!, sec, w) !== "whole" : isPartByTitle(r.title!, w);
}

/**
 * 今日検索する作品（未確認 → 一部の楽章だけの動画 → 確認が古い順）と、固定した動画の情報を取り直す作品を選ぶ。
 * 動画を止めた作品は検索しない。固定した作品は検索せず、videos.list（1 単位）で題名だけ取り直す。
 * 決めた動画（pick）のある作品は picked に入れる。付けられなかったとき（消えた・止めた）だけ検索に回すので、search にも残す
 * 全曲を優先する前（WHOLE_SINCE）に選んだ一部の楽章だけの動画も選び直す（durations は pickForDuration の動画の長さ。分からない動画は題名だけで決める）
 */
export function pickDue(works: WorkQuery[], rows: StoredState[], now: Date, limit: number, durations: ReadonlyMap<string, number> = new Map()): { search: WorkQuery[]; pinned: { work: WorkQuery; videoId: string }[]; picked: { work: WorkQuery; videoId: string }[] } {
  const byId = new Map(rows.map((r) => [r.work_id, r]));
  const cutoff = now.getTime() - REFRESH_DAYS * 864e5;
  const old = (iso: string | null) => !iso || Date.parse(iso) < cutoff;
  const due: { w: WorkQuery; at: number; pri: number }[] = [];
  const pinned: { work: WorkQuery; videoId: string }[] = [];
  const picked: { work: WorkQuery; videoId: string }[] = [];
  for (const w of works) {
    const r = byId.get(w.id);
    if (r?.admin_blocked) continue;
    if (r?.admin_pinned_video_id) {
      if (old(r.pinned_checked_at)) pinned.push({ work: w, videoId: r.admin_pinned_video_id });
      continue;
    }
    if (w.pick) {
      // 決めた動画が付いていて新しければ、題名の基準では見直さない（「Polichinelle」のように、サイトの曲名と違う題名のことがある）
      if (r?.video_id === w.pick && !old(r.checked_at)) continue;
      picked.push({ work: w, videoId: w.pick });
    }
    // 保存済みの動画が今の基準に合わない（別の曲・話す動画・別の楽器の編曲）なら、未確認より先に選び直す。
    // 選び直した結果も同じ基準を通るので、同じ作品が毎日選び直されることはない
    if (r?.title && !fitsWork(r.title, r.channel_title ?? "", w)) due.push({ w, at: 0, pri: 0 });
    else if (r && beforeWhole(w, r) && isPartStored(w, r, durations)) due.push({ w, at: 0, pri: 2 });
    else if (!r || old(r.checked_at)) due.push({ w, at: r?.checked_at ? Date.parse(r.checked_at) : 0, pri: r?.checked_at ? 3 : 1 });
  }
  due.sort((a, b) => a.pri - b.pri || a.at - b.at || a.w.id.localeCompare(b.w.id));
  return { search: due.slice(0, Math.max(0, limit)).map((d) => d.w), pinned, picked };
}

/** /data/work-videos.json の検査。形の違う行は捨てる */
export function parseWorkList(v: unknown, max = 5000): WorkQuery[] {
  const list = (v && typeof v === "object" && Array.isArray((v as { works?: unknown }).works) ? (v as { works: unknown[] }).works : []) as unknown[];
  const str = (x: unknown, n = 300) => (typeof x === "string" && x.trim() ? x.trim().slice(0, n) : undefined);
  const out: WorkQuery[] = [];
  for (const raw of list.slice(0, max)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const c = (r.composer ?? {}) as Record<string, unknown>;
    const t = (r.title ?? {}) as Record<string, unknown>;
    const id = str(r.id, 81);
    const en = str(c.en);
    const titleEn = str(t.en);
    if (!id || !/^[a-z0-9][a-z0-9-]{1,80}$/.test(id) || !en || !titleEn) continue;
    const wh = (r.whole ?? {}) as Record<string, unknown>;
    const sec = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 && x < 86400 ? x : undefined);
    const minSec = sec(wh.minSec);
    out.push({
      id,
      composer: {
        en,
        short: str(c.short),
        original: str(c.original),
        ja: str(c.ja),
        shortJa: str(c.shortJa),
        aliases: Array.isArray(c.aliases) ? c.aliases.map((a) => str(a, 80)).filter((a): a is string => !!a).slice(0, 10) : undefined,
      },
      title: { en: titleEn, ja: str(t.ja), original: str(t.original) },
      catalog: Array.isArray(r.catalog)
        ? (r.catalog as unknown[]).flatMap((x) => {
            const o = (x ?? {}) as Record<string, unknown>;
            const type = str(o.type, 10);
            const value = str(o.value, 40);
            return type && value ? [{ type, value }] : [];
          }).slice(0, 5)
        : [],
      scoring: str(r.scoring, 40),
      whole: minSec ? { minSec, itemSec: sec(wh.itemSec) } : undefined,
      pick: typeof r.pick === "string" && /^[A-Za-z0-9_-]{11}$/.test(r.pick) ? r.pick : undefined,
    });
  }
  // 同じ作曲家・曲種・調の作品が 2 つ以上あれば印を付ける
  const kinds = new Map<string, number>();
  const kindOf = (w: WorkQuery): string | null => {
    const key = keysIn(w.title.en)[0];
    const form = unify(normalize(w.title.en).split(" ")).filter((x) => FORM.has(x)).sort().join(" ");
    return key && form ? `${normalize(w.composer.en)}|${form}|${key}` : null;
  };
  for (const w of out) {
    const k = kindOf(w);
    if (k) kinds.set(k, (kinds.get(k) ?? 0) + 1);
  }
  for (const w of out) {
    const k = kindOf(w);
    if (k && kinds.get(k)! > 1) w.twin = true;
  }
  return out;
}

/** YouTube の videos.list の 1 件を Candidate に（チャンネルの説明は channels.list から別に渡す） */
// deno-lint-ignore no-explicit-any
export function toCandidate(item: any, channelDescription = ""): Candidate | null {
  if (!item || typeof item.id !== "string") return null;
  const sn = item.snippet ?? {};
  const cd = item.contentDetails ?? {};
  const st = item.statistics ?? {};
  const status = item.status ?? {};
  const num = (x: unknown) => (typeof x === "string" || typeof x === "number") && Number.isFinite(Number(x)) ? Number(x) : null;
  return {
    videoId: item.id,
    title: String(sn.title ?? ""),
    description: String(sn.description ?? ""),
    channelId: String(sn.channelId ?? ""),
    channelTitle: String(sn.channelTitle ?? ""),
    channelDescription,
    durationSec: parseDuration(String(cd.duration ?? "")),
    views: num(st.viewCount) ?? 0,
    likes: num(st.likeCount),
    licensedContent: cd.licensedContent === true,
    // status が無い応答（part に status を入れなかった）では埋め込み可否が分からないので、使えないものとして扱う
    embeddable: status.embeddable === true,
    ageRestricted: cd.contentRating?.ytRating === "ytAgeRestricted",
    live: (sn.liveBroadcastContent ?? "none") !== "none",
    public: status.privacyStatus === "public" && (status.uploadStatus ?? "processed") === "processed",
    categoryId: typeof sn.categoryId === "string" ? sn.categoryId : "",
  };
}
