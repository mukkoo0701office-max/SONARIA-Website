// 作品ページの演奏動画（YouTube）の選び方の単体テスト（supabase/functions/_shared/youtube.ts）と、公開 RPC の応答の検査（src/lib/workVideo.ts）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildSearchQuery,
  buildWholeSearch,
  catalogText,
  coverageOf,
  isPartByTitle,
  partMark,
  pickForDuration,
  WHOLE_SINCE,
  exclusionReason,
  hasBadWord,
  hasTalkWord,
  isTalkVideo,
  isTalkChannel,
  isForeignInstrument,
  fitsWork,
  keysIn,
  hasCatalog,
  catalogStatus,
  compareWork,
  numbersIn,
  parseCatalog,
  titleTokens,
  normalize,
  isTopicChannel,
  likeTerm,
  matchesWork,
  mentionsComposer,
  parseDuration,
  parseWorkList,
  pickDue,
  popularityTerm,
  rankCandidates,
  scoreCandidate,
  toCandidate,
} from "../../supabase/functions/_shared/youtube.ts";
import { collectionSize, performanceWhole } from "../src/lib/performanceParts.ts";
import { parseWorkVideo, thumbnailUrl, embedUrl, watchUrl } from "../src/lib/workVideo.ts";
import { WORK_VIDEO_PICKS } from "../src/data/scores/workVideoPicks.ts";

const beethoven = {
  id: "beethoven-string-quartet-op18-1",
  composer: { en: "Ludwig van Beethoven", short: "Beethoven", original: "Ludwig van Beethoven", ja: "ルートヴィヒ・ヴァン・ベートーヴェン", shortJa: "ベートーヴェン", aliases: ["ベートーベン"] },
  title: { en: "String Quartet No. 1 in F major", ja: "弦楽四重奏曲第1番 ヘ長調" },
  catalog: [{ type: "op", value: "18-1" }],
};
const dvorak = {
  id: "dvorak-string-quartet-12",
  composer: { en: "Antonín Dvořák", short: "Dvořák", original: "Antonín Dvořák" },
  title: { en: "String Quartet No. 12 in F major \"American\"" },
  catalog: [{ type: "op", value: "96" }],
};

const base = {
  videoId: "AAAAAAAAAAA",
  title: "Beethoven: String Quartet No. 1 in F major, Op. 18 No. 1",
  description: "",
  channelId: "UC1",
  channelTitle: "Some Channel",
  channelDescription: "",
  durationSec: 1800,
  views: 100000,
  likes: 2000,
  licensedContent: false,
  embeddable: true,
  ageRestricted: false,
  live: false,
  public: true,
};
const cand = (over) => ({ ...base, ...over });

test("作品番号: 検索語の形と、題名の照合（Op.18 が Op.180 に当たらない）", () => {
  assert.equal(catalogText({ type: "op", value: "18-1" }), "Op. 18 No. 1");
  assert.equal(catalogText({ type: "bwv", value: "1007–1012" }), "BWV 1007");
  assert.equal(catalogText({ type: "op", value: "32, 73" }), "Op. 32");
  assert.ok(hasCatalog(normalize("Op. 18 No. 1"), beethoven.catalog));
  assert.ok(hasCatalog(normalize("Opus 18/1"), beethoven.catalog));
  assert.ok(!hasCatalog(normalize("Op. 180"), beethoven.catalog));
  assert.ok(hasCatalog(normalize("Mozart KV 525"), [{ type: "k", value: "525" }]));
  assert.ok(hasCatalog(normalize("Mozart K.525"), [{ type: "k", value: "525" }]));
  // 「Book 525」の k で当たらない
  assert.ok(!hasCatalog(normalize("Book 525"), [{ type: "k", value: "525" }]));
});

test("検索語: 作曲家（短い名前）・曲名・作品番号", () => {
  assert.equal(buildSearchQuery(beethoven), "Beethoven String Quartet No. 1 in F major Op. 18 No. 1");
  // 曲名に作品番号が入っていれば重ねない
  assert.equal(buildSearchQuery({ ...beethoven, title: { en: "String Quartet Op. 18 No. 1" } }), "Beethoven String Quartet Op. 18 No. 1");
});

test("曲名・作曲家の照合: アクセント記号・日本語・説明文", () => {
  assert.ok(matchesWork("Dvorak - American Quartet (String Quartet No.12 in F major)", dvorak));
  assert.ok(mentionsComposer("DVORAK American", dvorak));
  assert.ok(matchesWork("ベートーヴェン 弦楽四重奏曲第1番", beethoven));
  assert.ok(mentionsComposer("ベートーベン 弦楽四重奏曲", beethoven));
  assert.ok(!matchesWork("Beethoven Symphony No. 5", beethoven));
  // 濁点を落とさない（ブラームス が フラームス にならない）
  assert.equal(normalize("ブラームス Dvořák"), "ブラームス dvorak");
});

test("不適切な語: cover・弾いてみた・Synthesia など。演奏の題名には当たらない", () => {
  for (const t of ["Beethoven Op.18 piano tutorial", "【弾いてみた】ベートーヴェン", "Synthesia - Beethoven", "Beethoven MIDI", "Beethoven (cover)", "Beethoven karaoke", "REACTION to Beethoven"]) {
    assert.ok(hasBadWord(t), t);
  }
  for (const t of ["Beethoven: String Quartet Op. 18 No. 1 – Discovery Quartet", "Coverdale Ensemble plays Beethoven", "Emerson String Quartet"]) {
    assert.ok(!hasBadWord(t), t);
  }
});

test("長さ・人気・評価の項", () => {
  assert.equal(parseDuration("PT1H2M3S"), 3723);
  assert.equal(parseDuration("PT45S"), 45);
  assert.equal(parseDuration("P0D"), 0);
  assert.equal(parseDuration("junk"), 0);
  assert.equal(popularityTerm(999999), 6);
  assert.equal(likeTerm(10000, 400), 3);
  assert.equal(likeTerm(10000, 800), 3, "4% を超えても 3 で頭打ち");
  assert.equal(likeTerm(10000, 200), 1.5);
  assert.equal(likeTerm(50, 50), 1, "再生 100 回未満は中立");
  assert.equal(likeTerm(10000, null), 1, "高評価が非公開は中立");
  // 再生回数が 100 倍でも、人気の項は 2 しか増えない（評価の項の幅 0〜3 と同じくらい）
  assert.ok(Math.abs(popularityTerm(10_000_000) - popularityTerm(100_000) - 2) < 1e-4);
});

test("公式の印: Topic チャンネル・権利つき・オーケストラやレーベル", () => {
  assert.ok(isTopicChannel("Emerson String Quartet - Topic"));
  assert.ok(!isTopicChannel("Topic Music"));
  assert.deepEqual(scoreCandidate(beethoven, cand({ channelTitle: "Emerson String Quartet - Topic", licensedContent: true })).flags, ["topic", "licensed"]);
  assert.deepEqual(scoreCandidate(beethoven, cand({ channelTitle: "Deutsche Grammophon" })).flags, ["official_channel"]);
  assert.deepEqual(scoreCandidate(beethoven, cand({ channelTitle: "taro", channelDescription: "Official channel of the Tokyo String Quartet" })).flags, ["official_channel"]);
  assert.deepEqual(scoreCandidate(beethoven, cand({ channelTitle: "taro" })).flags, []);
});

test("除外: 埋め込み不可・年齢制限・ライブ・非公開・止めた動画", () => {
  const none = new Set();
  assert.equal(exclusionReason(cand({}), none), null);
  assert.equal(exclusionReason(cand({ embeddable: false }), none), "not_embeddable");
  assert.equal(exclusionReason(cand({ ageRestricted: true }), none), "age_restricted");
  assert.equal(exclusionReason(cand({ live: true }), none), "live");
  assert.equal(exclusionReason(cand({ public: false }), none), "not_public");
  assert.equal(exclusionReason(cand({}), new Set(["AAAAAAAAAAA"])), "blocked");
  assert.equal(exclusionReason(cand({ videoId: "short" }), none), "invalid_id");
});

test("並べ替え: 公式の音源が上・カバーと短い切り抜きと無関係な動画は入らない・上位 3 本", () => {
  const list = [
    cand({ videoId: "COVER000000", title: "Beethoven Op. 18 No. 1 piano cover", views: 5_000_000, likes: 200_000 }),
    cand({ videoId: "TOPIC000000", title: "String Quartet No. 1 in F Major, Op. 18 No. 1: I. Allegro con brio", channelTitle: "Alban Berg Quartett - Topic", description: "Provided to YouTube by Warner Classics · Ludwig van Beethoven", views: 80_000, likes: 900, licensedContent: true }),
    cand({ videoId: "SHORT000000", title: "Beethoven Op.18 No.1 #shorts", durationSec: 45, views: 900_000, likes: 40_000 }),
    cand({ videoId: "OTHER000000", title: "Relaxing rain sounds", views: 9_000_000, likes: 100_000 }),
    cand({ videoId: "LIVE0000000", title: "Beethoven Op. 18 No. 1 LIVE", live: true, views: 1_000_000 }),
    cand({ videoId: "PLAIN000000", views: 30_000, likes: 600 }),
    cand({ videoId: "PLAIN000000", views: 30_000, likes: 600 }), // 重複は 1 本に
    cand({ videoId: "BLOCKED0000", views: 10_000_000, likes: 500_000, channelTitle: "Vienna Philharmonic" }),
  ];
  const ranked = rankCandidates(beethoven, list, ["BLOCKED0000"]);
  assert.deepEqual(ranked.map((r) => r.videoId), ["TOPIC000000", "PLAIN000000"]);
  assert.deepEqual(ranked[0].flags, ["topic", "licensed"]);
  assert.ok(!ranked.some((r) => ["OTHER000000", "LIVE0000000", "BLOCKED0000"].includes(r.videoId)));
  // 再生回数の多いカバー・短い切り抜きは下限に届かず、予備にも入らない
  assert.ok(scoreCandidate(beethoven, list[0]).score < 2);
  assert.ok(scoreCandidate(beethoven, list[2]).score < 2);
  // 上位 3 本で切る
  const many = ["V1", "V2", "V3", "V4"].map((v, i) => cand({ videoId: `${v}000000000`, views: 1000 * (i + 1) }));
  assert.deepEqual(rankCandidates(beethoven, many).map((r) => r.videoId), ["V4000000000", "V3000000000", "V2000000000"]);
});

test("作品番号の枝番・別の番号: Op.18-1 に Op.18 No.4 と Op.131 を選ばない（検品の再現）", () => {
  const list = [
    cand({ videoId: "OP18NO10000", title: "Beethoven: String Quartet Op. 18 No. 1 in F major", views: 50_000, likes: 800 }),
    cand({ videoId: "OP18NO40000", title: "Beethoven: String Quartet Op. 18 No. 4 in C minor", views: 2_000_000, likes: 40_000 }),
    cand({ videoId: "OP131000000", title: "Beethoven: String Quartet No. 14 in C-sharp minor, Op. 131", views: 3_000_000, likes: 60_000 }),
  ];
  const ranked = rankCandidates(beethoven, list);
  assert.equal(ranked[0].videoId, "OP18NO10000");
  assert.deepEqual(ranked.map((r) => r.videoId), ["OP18NO10000"], "別の作品は予備にも入らない");
  // 照合の内訳
  assert.equal(catalogStatus(normalize("Op. 18 No. 1"), beethoven), "match");
  assert.equal(catalogStatus(normalize("Opus 18/1"), beethoven), "match");
  assert.equal(catalogStatus(normalize("Op.18 Nr.1"), beethoven), "match");
  assert.equal(catalogStatus(normalize("Op. 18, n. 1"), beethoven), "match");
  assert.equal(catalogStatus(normalize("弦楽四重奏曲第1番 Op.18-1"), beethoven), "match");
  assert.equal(catalogStatus(normalize("Op. 18 No. 4"), beethoven), "mismatch");
  assert.equal(catalogStatus(normalize("Op. 131"), beethoven), "mismatch");
  assert.equal(catalogStatus(normalize("Beethoven Op. 18"), beethoven), "mismatch", "枝番が無いと 6 曲のどれか分からないので外す");
  assert.equal(catalogStatus(normalize("Beethoven String Quartet"), beethoven), "none");
  assert.equal(compareWork("Beethoven String Quartet No. 4 in C minor", beethoven).conflict, true);
});

test("作品そのものの番号: 交響曲第5番の作品に第7番の動画を選ばない", () => {
  const fifth = {
    id: "beethoven-symphony-5",
    composer: { en: "Ludwig van Beethoven", short: "Beethoven", shortJa: "ベートーヴェン" },
    title: { en: "Symphony No. 5 in C minor", ja: "交響曲第5番 ハ短調" },
    catalog: [{ type: "op", value: "67" }],
  };
  assert.deepEqual(numbersIn(normalize("ベートーヴェン 交響曲第7番")), [7]);
  assert.equal(compareWork("ベートーヴェン 交響曲第7番 イ長調", fifth).conflict, true);
  assert.equal(compareWork("ベートーヴェン 交響曲第5番「運命」", fifth).match, true);
  assert.equal(compareWork("Beethoven Symphony No. 7 in A major, Op. 92", fifth).conflict, true);
  const ranked = rankCandidates(fifth, [
    cand({ videoId: "SEVENTH0000", title: "ベートーヴェン 交響曲第7番 イ長調 Op.92", views: 5_000_000, likes: 80_000 }),
    cand({ videoId: "FIFTH000000", title: "ベートーヴェン 交響曲第5番 ハ短調 Op.67", views: 100_000, likes: 2_000 }),
  ]);
  assert.deepEqual(ranked.map((r) => r.videoId), ["FIFTH000000"]);
  // 枝番のある作品は、作品そのものの番号（第7番）が出ていれば一致（Op.59-1 = 弦楽四重奏曲第7番）
  const razumovsky = { ...beethoven, id: "b-59-1", title: { en: "String Quartet No. 7 in F major" }, catalog: [{ type: "op", value: "59-1" }] };
  assert.equal(catalogStatus(normalize("String Quartet No. 7, Op. 59"), razumovsky), "match");
  assert.equal(compareWork("String Quartet Op. 59 No. 1", razumovsky).match, true);
  assert.equal(compareWork("String Quartet No. 8, Op. 59 No. 2", razumovsky).conflict, true);
});

test("番号の範囲・複数の番号: 範囲の中なら一致、外なら別の作品", () => {
  const suites = { id: "bach-cello-suites", composer: { en: "Johann Sebastian Bach", short: "Bach" }, title: { en: "Six Cello Suites" }, catalog: [{ type: "bwv", value: "1007–1012" }] };
  assert.deepEqual(parseCatalog(suites.catalog), [{ type: "bwv", lo: 1007, hi: 1012, sub: null, group: null }]);
  assert.equal(compareWork("Bach: Cello Suite No. 1 in G major, BWV 1007", suites).match, true);
  assert.equal(compareWork("Bach: Cello Suite No. 6 in D major, BWV 1012", suites).match, true);
  assert.equal(compareWork("Bach: Concerto for Two Violins, BWV 1043", suites).conflict, true);
  const ranked = rankCandidates(suites, [
    cand({ videoId: "BWV10430000", title: "Bach: Concerto for Two Violins BWV 1043", views: 9_000_000, likes: 100_000 }),
    cand({ videoId: "BWV10070000", title: "Bach: Cello Suite No. 1 BWV 1007", views: 200_000, likes: 3_000 }),
  ]);
  assert.deepEqual(ranked.map((r) => r.videoId), ["BWV10070000"]);
  const pair = { ...beethoven, id: "x", title: { en: "Romances" }, catalog: [{ type: "op", value: "40, 50" }] };
  assert.equal(catalogStatus(normalize("Romance Op. 50"), pair), "match");
  assert.equal(catalogStatus(normalize("Romance Op. 40"), pair), "match");
  assert.equal(catalogStatus(normalize("Romance Op. 61"), pair), "mismatch");
  // Hob. は群と番号の組で
  const hob = { ...beethoven, id: "h", title: { en: "String Quartet" }, catalog: [{ type: "hob", value: "III:37" }] };
  assert.equal(catalogStatus(normalize("Haydn Hob. III:37"), hob), "match");
  assert.equal(catalogStatus(normalize("Haydn Hob. III:38"), hob), "mismatch");
  // 番号の数字を語として残す
  assert.deepEqual(titleTokens("String Quartet No. 12 in F major"), ["string", "quartet", "12"]);
});

test("候補が無い・全部除外なら空", () => {
  assert.deepEqual(rankCandidates(beethoven, []), []);
  assert.deepEqual(rankCandidates(beethoven, [cand({ embeddable: false })]), []);
});

test("YouTube の応答から Candidate へ（status が無ければ埋め込み不可として扱う）", () => {
  const item = {
    id: "AAAAAAAAAAA",
    snippet: { title: "T", description: "D", channelId: "UC1", channelTitle: "C", liveBroadcastContent: "none" },
    contentDetails: { duration: "PT10M", licensedContent: true, contentRating: {} },
    statistics: { viewCount: "1234", likeCount: "12" },
    status: { embeddable: true, privacyStatus: "public", uploadStatus: "processed" },
  };
  const c = toCandidate(item, "desc");
  assert.equal(c.durationSec, 600);
  assert.equal(c.views, 1234);
  assert.equal(c.likes, 12);
  assert.equal(c.embeddable, true);
  assert.equal(c.public, true);
  assert.equal(c.channelDescription, "desc");
  assert.equal(toCandidate({ ...item, status: undefined }).embeddable, false);
  assert.equal(toCandidate({ ...item, statistics: { viewCount: "5" } }).likes, null);
  assert.equal(toCandidate({ ...item, contentDetails: { ...item.contentDetails, contentRating: { ytRating: "ytAgeRestricted" } } }).ageRestricted, true);
  assert.equal(toCandidate({ ...item, snippet: { ...item.snippet, liveBroadcastContent: "upcoming" } }).live, true);
  assert.equal(toCandidate(null), null);
});

test("1 日分の対象: 未確認 → 古い順・止めた作品は除く・固定は検索しない・上限で切る", () => {
  const w = (id) => ({ ...beethoven, id });
  const works = ["a1", "a2", "a3", "a4", "a5", "a6"].map(w);
  const now = new Date("2026-12-12T00:00:00Z");
  const day = (n) => new Date(now.getTime() - n * 864e5).toISOString();
  const rows = [
    { work_id: "a1", checked_at: day(26), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null },
    { work_id: "a2", checked_at: day(3), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null },
    { work_id: "a3", checked_at: day(40), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null },
    { work_id: "a4", checked_at: null, admin_blocked: true, admin_pinned_video_id: null, pinned_checked_at: null },
    { work_id: "a5", checked_at: day(40), admin_blocked: false, admin_pinned_video_id: "PPPPPPPPPPP", pinned_checked_at: null },
  ];
  const due = pickDue(works, rows, now, 10);
  assert.deepEqual(due.search.map((x) => x.id), ["a6", "a3", "a1"]);
  assert.deepEqual(due.pinned.map((x) => x.videoId), ["PPPPPPPPPPP"]);
  assert.deepEqual(pickDue(works, rows, now, 2).search.map((x) => x.id), ["a6", "a3"]);
  assert.deepEqual(pickDue(works, rows, now, 0).search, []);
});

test("作品の一覧の検査: 形の違う行は捨てる", () => {
  const list = parseWorkList({
    works: [
      { id: "ok-1", composer: { en: "A B", short: "B", original: null }, title: { en: "Sonata", ja: "ソナタ" }, catalog: [{ type: "op", value: "1" }, { bad: 1 }] },
      { id: "Bad ID", composer: { en: "A" }, title: { en: "x" } },
      { id: "no-title", composer: { en: "A" }, title: {} },
      null,
    ],
  });
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].catalog, [{ type: "op", value: "1" }]);
  assert.equal(list[0].composer.original, undefined);
  assert.deepEqual(parseWorkList(null), []);
});

test("公開 RPC の応答の検査と URL", () => {
  assert.deepEqual(parseWorkVideo({ video_id: "AAAAAAAAAAA", title: "T", channel_title: "C" }), { videoId: "AAAAAAAAAAA", title: "T", channelTitle: "C" });
  assert.deepEqual(parseWorkVideo({ video_id: "AAAAAAAAAAA", title: null, channel_title: null }), { videoId: "AAAAAAAAAAA", title: null, channelTitle: null });
  assert.equal(parseWorkVideo(null), null);
  assert.equal(parseWorkVideo({ video_id: "../evil" }), null);
  assert.equal(parseWorkVideo({ video_id: "AAAAAAAAAAA\"><x" }), null);
  assert.equal(thumbnailUrl("AAAAAAAAAAA"), "https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg");
  assert.equal(embedUrl("AAAAAAAAAAA"), "https://www.youtube-nocookie.com/embed/AAAAAAAAAAA?autoplay=1&rel=0");
  assert.equal(watchUrl("AAAAAAAAAAA"), "https://www.youtube.com/watch?v=AAAAAAAAAAA");
});

// 2026-12-13 運営者の指示「譜面ページに貼る YouTube は純粋な音楽動画だけ。喋り・トークはいらん」
test("話す動画は候補にしない（題名の語・分類）", () => {
  for (const t of [
    "Beethoven String Quartet Op. 18 No. 1 | Talk with the Artists",
    "Beethoven Op.18 No.1 Analysis",
    "ベートーヴェン 弦楽四重奏曲 第1番 解説",
    "ベートーヴェン 弦楽四重奏曲 Op.18-1 について語る",
    "Beethoven Op. 18 No. 1 - Masterclass",
    "Beethoven String Quartet Op.18 No.1 Podcast",
    "【対談】ベートーヴェン 弦楽四重奏曲 Op.18-1",
    "Beethoven Op.18 No.1 Interview",
    "Beethoven: Streichquartett op. 18 Nr. 1 – Werkeinführung",
    "Beethoven Op. 18 No. 1 im Gespräch",
    "Beethoven Quatuor op. 18 n° 1 : leçon",
    "Beethoven Quatuor op. 18 n° 1 — entretien",
    "Beethoven Op.18 No.1 in conversation",
    "Beethoven explains Op. 18",
    "ベートーヴェン Op.18-1 レクチャーコンサート",
    "ベートーヴェン Op.18-1 の聴きどころ",
    "ベートーヴェン Op.18-1 講演",
    "ベートーヴェン Op.18-1 を考察",
    "Beethoven Op.18 No.1 Lessons",
    "Beethoven Op.18 No.1 Interviews",
    "Masterclasses: Beethoven Op. 18 No. 1",
    "Beethoven Op.18 Documentaries",
    "Beethoven Op. 18 – Vorträge",
  ]) {
    assert.ok(hasTalkWord(t), t);
    assert.deepEqual(rankCandidates(beethoven, [cand({ title: t })]), [], t);
  }
  assert.ok(isTalkVideo({ title: "Beethoven String Quartet Op. 18 No. 1", categoryId: "26" }));
  assert.ok(!isTalkVideo({ title: "Beethoven String Quartet Op. 18 No. 1", categoryId: "27" }));
  assert.ok(!isTalkVideo({ title: "Beethoven String Quartet Op. 18 No. 1", categoryId: "10" }));
  assert.deepEqual(rankCandidates(beethoven, [cand({ categoryId: "26" })]), []);
});

test("演奏の題名は話す動画にしない（全作品の曲名で確かめる）", async () => {
  const { readFile } = await import("node:fs/promises");
  const raw = JSON.parse(await readFile(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const works = Array.isArray(raw) ? raw : raw.works;
  const titles = works.flatMap((w) => Object.values(w.title ?? {}).filter((x) => typeof x === "string"));
  assert.ok(titles.length > 300);
  const hit = titles.filter((t) => hasTalkWord(t));
  assert.deepEqual(hit, []);
  for (const t of [
    "Beethoven - String Quartet No. 1 in F major, Op. 18 No. 1 (Full)",
    "ベートーヴェン 弦楽四重奏曲第1番 ヘ長調 Op.18-1 全楽章",
    "Saint-Saëns: Introduction and Rondo Capriccioso",
    "ラジオ・フランス・フィルハーモニー管弦楽団 ベートーヴェン 交響曲第7番",
    "NHK音楽祭 ベートーヴェン特集 交響曲第5番",
    "聴き比べ ベートーヴェン 弦楽四重奏曲 Op.18-1",
    "シューマン 子供の情景 Op.15 第2曲 珍しいお話",
    "R. シュトラウス ツァラトゥストラはかく語りき Op.30",
    "【生配信】定期演奏会 ベートーヴェン 交響曲第9番",
    "Radio-Sinfonieorchester Stuttgart - Beethoven Symphony No. 7",
    "Mozart: Eine kleine Nachtmusik K. 525 - Wiener Philharmoniker",
  ]) {
    assert.ok(!hasTalkWord(t), t);
  }
});

test("分類が音楽でない動画は少し下げる・教育は大きく下げる（同じ条件なら音楽を選ぶ）", () => {
  const music = scoreCandidate(beethoven, cand({ categoryId: "10" })).score;
  const other = scoreCandidate(beethoven, cand({ categoryId: "24" })).score;
  assert.equal(Math.round((music - other) * 10) / 10, 1.5);
  const edu = scoreCandidate(beethoven, cand({ categoryId: "27" })).score;
  assert.equal(Math.round((music - edu) * 10) / 10, 4);
  assert.equal(scoreCandidate(beethoven, cand({ categoryId: "" })).score, music);
});

test("保存済みの動画が話す動画なら、未確認より先に選び直す", () => {
  const w = (id) => ({ ...beethoven, id });
  const works = ["b1", "b2", "b3"].map(w);
  const now = new Date("2026-12-13T00:00:00Z");
  const rows = [
    { work_id: "b1", checked_at: now.toISOString(), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title: "Beethoven Op. 18 No. 1" },
    { work_id: "b2", checked_at: now.toISOString(), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title: "ベートーヴェン Op.18-1 解説" },
  ];
  assert.deepEqual(pickDue(works, rows, now, 10).search.map((x) => x.id), ["b2", "b3"]);
});

// ── 2026-12-22 の全作品の検査で見つかった取り違え ─────────────────────
const work = (over) => ({ id: "x", composer: { en: "X" }, title: { en: "X" }, catalog: [], ...over });
const COMPOSER = {
  haydn: { en: "Joseph Haydn", short: "Haydn" },
  kreisler: { en: "Fritz Kreisler", short: "Kreisler" },
  mendelssohn: { en: "Felix Mendelssohn", short: "Mendelssohn" },
  mozart: { en: "Wolfgang Amadeus Mozart", short: "Mozart" },
  popper: { en: "David Popper", short: "Popper" },
};

test("調の読み取り（英語・ドイツ語・日本語。♭・♯ の記号も）", () => {
  assert.deepEqual(keysIn("String Quartet No. 4 in E minor"), ["4m"]);
  assert.deepEqual(keysIn("Streichquartett Es-Dur"), ["3M"]);
  assert.deepEqual(keysIn("Klavierkonzert h-Moll"), ["11m"]);
  assert.deepEqual(keysIn("Sonata in B♭ major"), ["10M"]);
  assert.deepEqual(keysIn("Sonate in B-Dur"), ["10M"]);
  assert.deepEqual(keysIn("弦楽四重奏曲第1番 変ロ長調"), ["10M"]);
  assert.deepEqual(keysIn("協奏曲 嬰ヘ短調"), ["6m"]);
  assert.deepEqual(keysIn("Suite for cello"), []);
});

test("弦楽のための交響曲は、弦楽と分かる題名なら選ぶ", () => {
  const w = work({ composer: COMPOSER.mendelssohn, title: { en: "String Symphony No. 10 in B minor, MWV N 10", original: "Sinfonie für Streicher Nr. 10 h-Moll MWV N 10" }, catalog: [{ type: "other", value: "MWV N 10" }] });
  assert.ok(fitsWork("Mendelssohn: String Symphony No. 10", "", w));
  assert.ok(fitsWork("Mendelssohn: Sinfonie für Streicher Nr. 10 h-Moll", "", w));
  assert.ok(!fitsWork("Mendelssohn: String Symphony No. 9", "", w));
});

test("同じ作曲家の別の曲は、題名に作曲家がいても選ばない", () => {
  const cases = [
    [work({ composer: COMPOSER.haydn, title: { en: "8 Sonatas for Cello and Piano (arr. Grützmacher)" } }), "Haydn: 2. Cellokonzert D-Dur ∙ hr-Sinfonieorchester ∙ Steven Isserlis"],
    [work({ composer: COMPOSER.kreisler, title: { en: "Pulcinella" } }), "Kohán plays - Kreisler - Liebesleid (Love's Sorrow) / Shota Kaya - piano"],
    [work({ composer: COMPOSER.kreisler, title: { en: "Romance" } }), "Liebesleid (Love's Sorrow) - Kreisler (arr. Rachmaninoff)"],
    [work({ composer: COMPOSER.mendelssohn, title: { en: "String Symphony No. 3 in E minor, MWV N 3", original: "Sinfonie für Streicher Nr. 3 e-Moll MWV N 3" }, catalog: [{ type: "other", value: "MWV N 3" }] }), "Mendelssohn: 3. Sinfonie (»Schottische«) ∙ hr-Sinfonieorchester"],
    [work({ composer: COMPOSER.mendelssohn, title: { en: "String Symphony No. 4 in C minor, MWV N 4", original: "Sinfonie für Streicher Nr. 4 c-Moll MWV N 4" }, catalog: [{ type: "other", value: "MWV N 4" }] }), "Mendelssohn: Symphony No. 4 \"Italian\" / Berliner Philharmoniker"],
    [work({ composer: COMPOSER.popper, title: { en: "Cello Concertos Nos. 1, 2, 3 and 5" } }), "Popper: Hungarian Rhapsody - Kian Soltani & Zagreb Soloists"],
    // 番号も調も無い「ヴァイオリン・ソナタ」は、どのソナタか分からない
    [work({ composer: COMPOSER.mozart, title: { en: "Violin Sonata in D major, K. 7" }, catalog: [{ type: "k", value: "7" }] }), "David Garrett Sonata for Violin and Piano by W.A.Mozart"],
    // 楽器の組が違う二重奏
    [work({ composer: beethoven.composer, title: { en: "Duo for Violin and Cello" } }), "Beethoven - Eyeglasses Duo for Viola and Cello"],
    // 番号も調も無い二重奏曲は、どの曲か分からない（別の小品の編曲）
    [work({ composer: beethoven.composer, title: { en: "Duo for Violin and Cello", original: "Duo für Violine und Violoncello" } }), "Beethoven Violin & Cello Duet - Rage Over a Lost Penny"],
    // 番号は同じでも調が違う
    [work({ composer: COMPOSER.mendelssohn, title: { en: "String Quartet No. 4 in E minor" }, catalog: [{ type: "op", value: "44-2" }] }), "Felix Mendelssohn: String Quartet No. 4 in A minor / Schumann Quartett"],
  ];
  for (const [w, title] of cases) {
    assert.ok(!fitsWork(title, "", w), title);
    assert.deepEqual(rankCandidates(w, [cand({ title })]), [], title);
  }
});

test("正しい曲は、書き方が違っても外さない", () => {
  const cases = [
    [work({ composer: { en: "Max Bruch" }, title: { en: "Violin Concerto No. 1 in G minor" }, catalog: [{ type: "op", value: "26" }] }), "Bruch: 1. Violinkonzert ∙ hr-Sinfonieorchester ∙ Hilary Hahn"],
    [work({ composer: { en: "Charles de Bériot" }, title: { en: "Violin Concerto No. 9 in A minor" }, catalog: [{ type: "op", value: "104" }] }), "Ria Kang (8) - de Bériot Concerto No. 9 in A minor, 1st Movement"],
    [work({ composer: { en: "Georg Goltermann" }, title: { en: "Cello Concertos Nos. 1–6" } }), "G.Goltermann Cello Concerto No.1 in A minor, op.14 1st mov"],
    [work({ composer: COMPOSER.popper, title: { en: "Cello Concertos Nos. 1, 2, 3 and 5" } }), "Popper: Cello Concerto No. 2 in E minor, Op. 24"],
    [work({ composer: { en: "César Franck" }, title: { en: "Violin Sonata in A major" } }), "César Franck - Janine Jansen, Kathryn Stott - Sonata for Violin and Piano in A major"],
    [work({ composer: beethoven.composer, title: { en: "Duo for Violin and Cello" } }), "Beethoven: Duo No. 1 for Violin and Cello, WoO 27"],
    [work({ composer: COMPOSER.mozart, title: { en: "String Quartet No. 14 in G major \"Spring\"" }, catalog: [{ type: "k", value: "387" }] }), "Mozart: String Quartet No. 14, Spring | Gewandhaus Quartet"],
    [work({ composer: COMPOSER.kreisler, title: { en: "Romance" } }), "Kreisler: Romance, Op. 4"],
  ];
  for (const [w, title] of cases) assert.ok(fitsWork(title, "", w), title);
  // 曲集に無い番号は別の曲
  assert.ok(!fitsWork("Popper: Cello Concerto No. 4 in B minor", "", cases[3][0]));
});

test("話す動画: 講座・聴き比べの話・話の入った演奏と、話すだけのチャンネル", () => {
  for (const t of [
    "Elgar: Cello Concerto - 1st movement (Benjamin Zander - Interpretation Class)",
    "The Greatest Recordings EVER! Handel: Concerti grossi, Op. 6",
    "Lindsay Quartet: Haydn - String Quartet in C major, Op 54 No 2 (with Performer Comments)",
    "Perfect Bow Technique: Sevcik’s Formula for violin, viola, cello",
  ]) assert.ok(hasTalkWord(t), t);
  assert.ok(isTalkChannel("The Ultimate Classical Music Guide by Dave Hurwitz"));
  assert.ok(!isTalkChannel("Emerson String Quartet - Topic"));
  assert.ok(isTalkVideo({ title: "Handel Op. 6", channelTitle: "The Ultimate Classical Music Guide by Dave Hurwitz", categoryId: "10" }));
});

test("別の楽器だけの編曲は外す。伴奏の編成の違い・ピアノの曲は外さない", () => {
  const vn = { ...work({ composer: COMPOSER.kreisler, title: { en: "Liebesleid" } }), scoring: "violin-piano" };
  assert.ok(isForeignInstrument("Liebesleid (Love's Sorrow) - Kreisler (arr. Rachmaninoff)", "Rousseau", vn));
  assert.ok(isForeignInstrument("Passacaglia – Handel/Halvorsen (Piano Solo)", "Someone", vn));
  assert.ok(isForeignInstrument("Fauré - Sicilienne op.78 arr. for Electric guitar and Soprano Sax", "Someone", vn));
  assert.ok(!isForeignInstrument("Kreisler: Liebesleid for violin and orchestra", "Berliner Philharmoniker - Topic", vn));
  assert.ok(!isForeignInstrument("Kreisler - Liebesleid (violin & piano)", "Itzhak Perlman - Topic", vn));
  assert.ok(!isForeignInstrument("Chopin - Ballade No. 1 in G Minor", "Rousseau", { ...vn, scoring: "piano" }));
  assert.ok(!isForeignInstrument("Kreisler: Liebesleid for Violin and Guitar", "Someone", vn));
  // 曲名に楽器の名前が入る作品でも、別の楽器だけの演奏は外す
  const suite = { ...work({ composer: { en: "J. S. Bach" }, title: { en: "Cello Suites" }, catalog: [{ type: "bwv", value: "1007–1012" }] }), scoring: "cello" };
  assert.ok(!fitsWork("Bach: Cello Suite No. 1 in G Major, BWV 1007 (Guitar)", "Someone", suite));
  assert.ok(isForeignInstrument("Mendelssohn Violin Concerto Electric Guitar", "Someone", vn));
  assert.ok(isForeignInstrument("Haydn: String Quartet Op. 76 No. 3 (Saxophone Quartet)", "Someone", { ...vn, scoring: "string-quartet" }));
  assert.ok(!isForeignInstrument("Bach Cello Suite No. 1 for Cello and Guitar", "Someone", suite));
  assert.ok(!isForeignInstrument("クライスラー 愛の悲しみ ヴァイオリンとギター", "Someone", vn));
  assert.ok(!fitsWork("バッハ 無伴奏チェロ組曲 第1番 BWV 1007 ギター", "Someone", suite));
  assert.ok(isForeignInstrument("Guitar, Cello Suite No. 1", "Someone", suite));
  assert.ok(!isForeignInstrument("愛の悲しみ ビオラとギター", "Someone", vn));
  assert.ok(!isForeignInstrument("愛の悲しみ ヴァイオリン＆ギター", "Someone", vn));
  assert.ok(!isForeignInstrument("Vitali: Chaconne for Strings and Organ", "Someone", vn));
  // ピアノのための編曲
  const jesu = work({ title: { en: "Jesu, Joy of Man’s Desiring (for strings)" }, catalog: [{ type: "bwv", value: "147" }], scoring: "string-orchestra" });
  assert.ok(isForeignInstrument("Daniil Trifonov – Bach: Cantata BWV 147: Jesu, Joy of Man’s Desiring (Transcr. Hess for Piano)", "Deutsche Grammophon - DG", jesu));
  assert.ok(!isForeignInstrument("Bach: Jesu, Joy of Man's Desiring (Arr. for Violin and Piano)", "Someone", jesu));
  assert.ok(!isForeignInstrument("Bach: Jesu, Joy of Man's Desiring (arr. Smith for Piano Trio)", "Someone", jesu));
  // 編成の無い古い一覧では判定しない
  assert.ok(!isForeignInstrument("Liebesleid", "Rousseau", { ...vn, scoring: undefined }));
});

test("保存済みの動画が今の基準に合わなければ選び直し、合っていれば選び直さない", () => {
  const w = { ...work({ composer: COMPOSER.kreisler, title: { en: "Romance" } }), id: "k1", scoring: "violin-piano" };
  const now = new Date("2026-12-22T00:00:00Z");
  const row = (title, channel_title) => [{ work_id: "k1", checked_at: now.toISOString(), admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title, channel_title }];
  assert.deepEqual(pickDue([w], row("Liebesleid - Kreisler", "Topic"), now, 10).search.map((x) => x.id), ["k1"]);
  assert.deepEqual(pickDue([w], row("Kreisler: Romance, Op. 4", "Topic"), now, 10).search, []);
  // 見つからなかった（題名なし）作品も、毎日は選び直さない
  assert.deepEqual(pickDue([w], row(null, null), now, 10).search, []);
});

test("別の作曲家の同じ名前の曲は選ばない（作曲家が題名にも説明文にも無いとき）", () => {
  const cases = [
    [work({ composer: COMPOSER.kreisler, title: { en: "Pulcinella" } }), "Stravinsky: Pulcinella Suite"],
    [work({ composer: beethoven.composer, title: { en: "Duo for Violin and Cello" } }), "Kodály: Duo for Violin and Cello, Op. 7"],
    [work({ composer: COMPOSER.haydn, title: { en: "8 Sonatas for Cello and Piano (arr. Grützmacher)" } }), "Shostakovich: Sonata for Cello and Piano"],
  ];
  for (const [w, title] of cases) {
    assert.deepEqual(rankCandidates(w, [cand({ title, views: 5_000_000, likes: 200_000, licensedContent: true })]), [], title);
    // 説明文に作曲家があれば候補に入る（レーベルの公式音源は題名に作曲家が無いことが多い）。種類と楽器の語だけの曲名は、題名に番号か調も要る
    const own = `${w.title.en.replace(/^8 | \(.*/g, "")}${w.title.en === "Pulcinella" ? "" : " No. 1"}`;
    assert.equal(rankCandidates(w, [cand({ title: own, description: `Composer: ${w.composer.en}` })]).length, 1, w.title.en);
  }
});

test("作曲家の分からない動画は、Op. の番号が同じだけでは選ばない（BWV などなら選ぶ）", () => {
  const op = work({ composer: { en: "Antonín Dvořák", short: "Dvořák" }, title: { en: "Romance" }, catalog: [{ type: "op", value: "11" }] });
  assert.deepEqual(rankCandidates(op, [cand({ title: "Romance, Op. 11", views: 5_000_000 })]), []);
  const bwv = work({ composer: { en: "Johann Sebastian Bach", short: "Bach" }, title: { en: "Violin Concerto No. 1 in A minor" }, catalog: [{ type: "bwv", value: "1041" }] });
  assert.equal(rankCandidates(bwv, [cand({ title: "Violin Concerto in A Minor, BWV 1041" })]).length, 1);
});

test("《四季》の別の季節・愛称の無い別の四重奏曲は選ばない", () => {
  const summer = work({ composer: { en: "Antonio Vivaldi" }, title: { en: "The Four Seasons: Summer", ja: "協奏曲集《四季》より「夏」" }, catalog: [{ type: "op", value: "8-2" }, { type: "rv", value: "315" }] });
  assert.ok(!fitsWork("Vivaldi: The Four Seasons – Winter", "", summer));
  assert.ok(!fitsWork("ヴィヴァルディ「四季」より「冬」", "", summer));
  assert.ok(fitsWork("Vivaldi: The Four Seasons – Summer (L'estate)", "", summer));
  assert.ok(!fitsWork("Vivaldi Four Seasons 冬", "", summer));
  assert.ok(fitsWork("Vivaldi Four Seasons 四季 春夏秋冬 全曲", "", summer));
  assert.ok(fitsWork("Vivaldi Four Seasons 四季 春・夏・秋・冬", "", summer));
  assert.ok(fitsWork("Vivaldi: The Four Seasons (complete)", "", summer));
  assert.ok(fitsWork("Vivaldi Four Seasons: Spring, Summer, Autumn, Winter", "", summer));
  const emperor = work({ composer: COMPOSER.haydn, title: { en: 'String Quartet in C major "Emperor"' }, catalog: [{ type: "op", value: "76-3" }] });
  assert.ok(!fitsWork("Haydn: String Quartet in C major", "", emperor));
  assert.ok(fitsWork("Haydn: String Quartet in C major, Emperor", "", emperor));
});

test("題名の書き方の違い（曲数・WAB などの番号・2 Violins）で正しい曲を外さない", () => {
  assert.deepEqual(numbersIn(normalize("6 Sonates pour deux violons, Op. 12")), []);
  assert.ok(fitsWork("Franck: Piano Quintet in F minor", "", work({ composer: { en: "César Franck" }, title: { en: "Piano Quintet in F minor, FWV 7" }, catalog: [{ type: "other", value: "FWV 7" }] })));
  assert.ok(fitsWork("Bach: Concerto for 2 Violins in D minor", "", work({ composer: { en: "J. S. Bach" }, title: { en: "Concerto for Two Violins in D minor" }, catalog: [{ type: "bwv", value: "1043" }] })));
});

// ── 2026-12-26 運営者の指示「できれば全楽章を弾いている YouTube の動画を優先的に貼る」 ────────────────
const borodin = work({
  id: "borodin-string-quartet-2",
  composer: { en: "Alexander Borodin", short: "Borodin" },
  title: { en: "String Quartet No. 2 in D major", ja: "弦楽四重奏曲第2番 ニ長調" },
  scoring: "string-quartet",
  whole: { minSec: 17 * 60 },
});

test("全曲の演奏を、再生回数の多い 1 つの楽章の公式音源より先にする（ボロディンの弦楽四重奏曲第2番）", () => {
  const list = [
    cand({ videoId: "NOTTURNO000", title: "Borodin: String Quartet No. 2 in D Major: III. Notturno. Andante", channelTitle: "Emerson String Quartet - Topic", licensedContent: true, durationSec: 510, views: 9_000_000, likes: 90_000 }),
    cand({ videoId: "WHOLE000000", title: "Alexander Borodin - String Quartet No. 2", channelTitle: "olla-vogala", durationSec: 1769, views: 2_000_000, likes: 20_000 }),
    cand({ videoId: "WHOLE200000", title: "Borodin String Quartet No.2 Esmé Quartet", channelTitle: "Esmé Quartet", durationSec: 1750, views: 165_000, likes: 2_500 }),
    cand({ videoId: "FIRST000000", title: "Borodin: Quartet No. 2 in D major for Strings, I. Allegro moderato", durationSec: 493, views: 601_000, likes: 8_000 }),
    cand({ videoId: "OTHERNO1000", title: "Alexander Borodin - String Quartet No. 1", durationSec: 2380, views: 5_000_000, likes: 90_000 }),
  ];
  const ranked = rankCandidates(borodin, list);
  assert.deepEqual(ranked.map((r) => [r.videoId, r.coverage]).slice(0, 2).map((x) => x[1]), ["whole", "whole"]);
  assert.ok(ranked.slice(0, 2).every((r) => r.videoId.startsWith("WHOLE")));
  assert.equal(ranked[2].videoId, "NOTTURNO000", "一部の楽章は予備に残る");
  assert.ok(!ranked.some((r) => r.videoId === "OTHERNO1000"), "全曲でも別の曲は選ばない");
  // 全曲の動画が無ければ、今までどおり一部の楽章の動画を出す
  assert.equal(rankCandidates(borodin, [list[0], list[3]])[0].videoId, "NOTTURNO000");
  // 長さの目安の無い一覧（古い一覧・小品）では、今までと同じ順
  assert.equal(rankCandidates({ ...borodin, whole: undefined }, list)[0].videoId, "NOTTURNO000");
  // ほとんど再生されていない全曲は、先にしない（予備には残る）
  const quiet = rankCandidates(borodin, [list[0], cand({ videoId: "QUIET000000", title: "Borodin String Quartet No. 2", durationSec: 1700, views: 40, likes: 2 })]);
  assert.deepEqual(quiet.map((r) => r.videoId), ["NOTTURNO000", "QUIET000000"]);
});

test("題名の楽章の印", () => {
  const w = { ...beethoven, whole: { minSec: 1000 } };
  for (const t of [
    "Haydn: String Quartet in C Major, Op. 54, No. 2 (Hob. III:57): II. Adagio",
    "Haydn: String Quartet in B Flat Major, Hob.III:67, (Op. 64 No. 3): 1. Vivace assai",
    "Haydn: String Quartet in F-Sharp Minor, Op. 50 No. 4: I. Spiritoso",
    "Haydn, String Quartet op. 71 no. 2, IV. Finale | Kitgut Quartet",
    "Glazunov: String Quintet in A Major, Op. 39: IV - Allegro Moderato",
    "Beethoven String Quartet Op. 18 No. 4, Mvt. 1 - Dover Quartet",
    "Seitz violin Concerto No.2 3rd mov. violin solo_Suzuki violin Vol.4",
    "Beethoven - Sonata No. 23 Appassionata 3rd Movement",
    "Mozart - Piano Sonata No. 16 in C Major, K.545 (1st Mvt)",
    "Schumann: Piano Trio No. 2 in F, Op. 80: 2. Mit innigem Ausdruck",
    "Beethoven: Streichquartett op. 18 Nr. 1, 2. Satz",
    "Ravel: Quatuor à cordes, 1er mouvement",
    "ベートーヴェン 弦楽四重奏曲第1番 第2楽章",
    "モーツァルト ヴァイオリン協奏曲第3番 第一楽章",
    "Kuhlau Sonatina Op.55 No.3 1악장",
    "Glenn Gould & Yehudi Menuhin - Beethoven, Sonata No. 10 in G major op. 96 - Part 1 (OFFICIAL)",
    "Beethoven: String Quartet Op. 18 No. 1 (excerpt)",
    "Beethoven Op. 18 No. 1, first movement (complete)",
    "Dvořák: American Quartet (II)",
  ]) assert.equal(partMark(t, w), "part", t);
  for (const t of [
    "Beethoven: String Quartet No. 1 in F major, Op. 18 No. 1 (Full)",
    "Kuhlau - Sonatina Op. 55, No. 1 - Complete",
    "ベートーヴェン 弦楽四重奏曲第1番 全楽章",
    "ベートーヴェン 弦楽四重奏曲第1番 全4楽章",
    "ベートーヴェン 弦楽四重奏曲第1番 第1〜4楽章",
    "Beethoven Op. 18 No. 1: I. Allegro II. Adagio III. Scherzo IV. Allegro",
    "Beethoven Op. 18 No. 1 (I-IV)",
    "Mozart: Piano Sonata K. 545: 1. Allegro, 2. Andante, 3. Rondo",
    "Beethoven Op. 18 No. 1, 1st & 2nd movements",
    "Beethoven Op. 18 No. 1 in 4 movements",
  ]) assert.equal(partMark(t, w), "several", t);
  for (const t of [
    "Bruch: 1. Violinkonzert ∙ hr-Sinfonieorchester ∙ Hilary Hahn",
    "Mozart: String Quartet No. 21, Prussian No. 1 | Gewandhaus Quartet",
    "Mozart - Sonata in A Major, K. 305 (Gil Shaham & Orli Shaham) | Violin Sonatas 1778 (5/6)",
    "J. Haydn - String Quartet Hob. III:77",
    "Dvořák - Streichquartett Nr. 13 G-Dur op. 106 I Isidore String Quartet",
    "V. Repin - Beethoven Violin Sonata",
    "Beethoven Streichquartett Op. 18 Nr. 1 - 5. Mai 2019",
    "Bach: 1. Cellosuite",
    "Beethoven Op. 18 No. 1 (Violin I: Taro, Violin II: Hanako)",
    "Beethoven String Quartet Op. 18 No. 1 - Allegro, Adagio, Scherzo, Presto",
    "Bach: Sonata I in G minor",
    "Beethoven String Quartet Op. 18 No. 1 Full HD",
  ]) assert.equal(partMark(t, w), "none", t);
  assert.equal(partMark("Mozart - Rondo Alla Turca (piano)", w), "word");
  // 作品の曲名にある語は、楽章の印とみない
  assert.equal(partMark("Chopin: Rondo in C major", work({ title: { en: "Rondo in C major" } })), "none");
});

test("全曲・曲集の 1 曲・一部の楽章を、長さと題名で見分ける", () => {
  assert.equal(coverageOf("Borodin: String Quartet No. 2", 1769, borodin), "whole");
  assert.equal(coverageOf("Borodin: String Quartet No. 2", 510, borodin), "part", "題名に印が無くても、短ければ一部");
  assert.equal(coverageOf("Borodin: String Quartet No. 2 - Nocturne", 510, borodin), "part");
  assert.equal(coverageOf("Borodin: String Quartet No. 2 with the famous Nocturne", 1769, borodin), "whole", "楽章の名前があっても、長ければ全曲");
  // くり返し再生の動画は、長くても全曲とみない
  for (const t of ["Borodin: String Quartet No. 2 [1 Hour]", "Borodin String Quartet No. 2 loop", "【作業用】ボロディン 弦楽四重奏曲第2番"]) assert.equal(coverageOf(t, 3600, borodin), "part", t);
  // 協奏曲の第1楽章は 20 分を超えることがある。印があれば長くても一部
  const brahms = work({ title: { en: "Violin Concerto in D major" }, whole: { minSec: 16 * 60 } });
  assert.equal(coverageOf("Brahms: Violin Concerto in D Major, Op. 77: I. Allegro non troppo", 1350, brahms), "part");
  // 曲集: 全曲 → 1 曲を通した演奏 → 1 つの楽章
  const suites = { ...work({ composer: { en: "J. S. Bach", short: "Bach" }, title: { en: "Cello Suites" }, catalog: [{ type: "bwv", value: "1007–1012" }] }), scoring: "cello", whole: { minSec: 94 * 60, itemSec: 12 * 60 } };
  const list = [
    cand({ videoId: "PRELUDE0000", title: "Bach: Cello Suite No. 1 in G Major, BWV 1007: I. Prélude", durationSec: 150, views: 90_000_000, likes: 900_000 }),
    cand({ videoId: "SUITE100000", title: "Bach: Cello Suite No. 1 in G Major, BWV 1007", durationSec: 1100, views: 3_000_000, likes: 40_000 }),
    cand({ videoId: "ALLSIX00000", title: "Bach: Cello Suites BWV 1007–1012", durationSec: 8000, views: 500_000, likes: 9_000 }),
  ];
  assert.deepEqual(rankCandidates(suites, list).map((r) => r.coverage), ["whole", "item", "part"]);
  assert.equal(rankCandidates(suites, list.slice(0, 2))[0].videoId, "SUITE100000");
  assert.equal(rankCandidates(suites, list.slice(0, 1))[0].videoId, "PRELUDE0000");
  // 小品・1 つの楽章だけの作品は見分けない（いつも全曲の扱い）
  assert.equal(coverageOf("Schubert: String Quartet No. 12 “Quartettsatz”: Allegro assai", 540, work({})), "whole");
  assert.ok(!isPartByTitle("Chopin: Fantaisie-Impromptu: Allegro agitato", work({})));
});

test("2 回目の検索: 全曲と分かる語を足し、長い作品は 20 分を超える動画だけにする", () => {
  assert.deepEqual(buildWholeSearch(borodin), { q: "Borodin String Quartet No. 2 in D major complete", videoDuration: "long" });
  assert.deepEqual(buildWholeSearch({ ...borodin, whole: { minSec: 600 } }), { q: "Borodin String Quartet No. 2 in D major complete" });
});

test("一部の楽章だけの保存済みの動画は、一度だけ選び直す", () => {
  const now = new Date(Date.parse(WHOLE_SINCE) + 864e5);
  const before = new Date(Date.parse(WHOLE_SINCE) - 864e5).toISOString();
  const row = (id, video_id, title, checked_at = before) => ({ work_id: id, video_id, checked_at, admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title, channel_title: "Emerson String Quartet - Topic" });
  const w = (id, over = {}) => ({ ...borodin, id, ...over });
  const works = [w("c1"), w("c2"), w("c3"), w("c4", { whole: undefined }), w("c5"), w("c6")];
  const rows = [
    row("c1", "AAAAAAAAAA1", "Borodin: String Quartet No. 2 in D Major: III. Notturno. Andante"),
    row("c2", "AAAAAAAAAA2", "Borodin: String Quartet No. 2"), // 全曲
    row("c3", "AAAAAAAAAA3", "Borodin: String Quartet No. 2 in D Major"), // 題名に印が無いが短い
    row("c4", "AAAAAAAAAA4", "Borodin: String Quartet No. 2 in D Major: III. Notturno. Andante"), // 長さの目安の無い作品
    row("c5", "AAAAAAAAAA5", "Borodin: String Quartet No. 2 in D Major: III. Notturno. Andante", now.toISOString()), // 新しい選び方で調べても全曲が無かった
  ];
  assert.deepEqual(pickForDuration(works, rows), ["AAAAAAAAAA2", "AAAAAAAAAA3"]);
  const sec = new Map([["AAAAAAAAAA2", 1760], ["AAAAAAAAAA3", 480]]);
  // 未確認の c6 → 一部の楽章だけの c1・c3
  assert.deepEqual(pickDue(works, rows, now, 10, sec).search.map((x) => x.id), ["c6", "c1", "c3"]);
  // 長さが分からなければ、題名だけで決める
  assert.deepEqual(pickDue(works, rows, now, 10).search.map((x) => x.id), ["c6", "c1"]);
  // 固定した動画・止めた作品は触らない
  assert.deepEqual(pickDue([works[0]], [{ ...rows[0], admin_pinned_video_id: "PPPPPPPPPPP", pinned_checked_at: now.toISOString() }], now, 10, sec).search, []);
  assert.deepEqual(pickForDuration([works[1]], [{ ...rows[1], admin_blocked: true }]), []);
});

test("全曲とみなす長さの目安: 全作品に当て、小品と 1 つの楽章だけの作品には付けない", async () => {
  const { readFile } = await import("node:fs/promises");
  const { works } = JSON.parse(await readFile(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const min = new Map(works.map((w) => [w.id, performanceWhole(w)]));
  assert.equal(min.get("borodin-string-quartet-2").minSec, 17 * 60);
  for (const id of ["schubert-string-quartet-12", "schubert-string-trio-d471", "mendelssohn-string-symphony-10", "accolay-violin-concerto-1", "kreisler-liebesleid", "chopin-ballade-1", "corelli-la-folia", "sevcik-violin-studies"]) {
    assert.ok(min.has(id), id);
    assert.equal(min.get(id), null, id);
  }
  for (const w of works) {
    const m = min.get(w.id);
    // 楽章の一覧がある作品と、曲種が四重奏曲・ソナタ・協奏曲・組曲・交響曲の作品は、上の 1 楽章だけの作品を除いて目安を持つ
    if (["chamber", "sonata", "concerto", "suite", "symphony"].includes(w.genre) && !["schubert-string-quartet-12", "schubert-string-trio-d471", "mendelssohn-string-symphony-10", "accolay-violin-concerto-1"].includes(w.id)) assert.ok(m, w.id);
    if (m?.itemSec) assert.ok(m.itemSec < m.minSec, w.id);
  }
  assert.ok(min.get("bach-cello-suites").itemSec);
  assert.equal(collectionSize("String Quartets, Op. 1, Nos. 4–6"), 3);
  assert.equal(collectionSize("Piano Trios Nos. 1 and 2"), 2);
  assert.equal(collectionSize("12 Concerti Grossi, Op. 6"), 12);
  assert.equal(collectionSize("Six Sonatas for Solo Violin"), 6);
  assert.equal(collectionSize("String Quartet No. 2 in D major"), 1);
  // 表に書いた ID が作品の一覧に無ければ、目安が当たっていない
  const src = await readFile(new URL("../src/lib/performanceParts.ts", import.meta.url), "utf8");
  const ids = [...src.matchAll(/^  "([a-z0-9-]+)"(?:,|:)/gm)].map((m) => m[1]);
  assert.ok(ids.length > 30);
  assert.deepEqual(ids.filter((id) => !min.has(id)), []);
});

test("作品の一覧の検査: 長さの目安を読む・形が違えば無し", () => {
  const item = (whole) => ({ id: "ok-1", composer: { en: "A B" }, title: { en: "Sonata" }, catalog: [], whole });
  const read = (whole) => parseWorkList({ works: [item(whole)] })[0].whole;
  assert.deepEqual(read({ minSec: 600, itemSec: 120 }), { minSec: 600, itemSec: 120 });
  assert.deepEqual(read({ minSec: 600 }), { minSec: 600, itemSec: undefined });
  for (const bad of [null, undefined, "x", { minSec: "600" }, { minSec: -1 }, { itemSec: 10 }]) assert.equal(read(bad), undefined);
});

test("番号の無い長い 1 つの楽章を、全曲とみない（検品の再現）", async () => {
  const { readFile } = await import("node:fs/promises");
  const { works } = JSON.parse(await readFile(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const of = (id) => {
    const w = works.find((x) => x.id === id);
    return { id, composer: { en: w.composerId }, title: w.title, catalog: w.catalog, scoring: w.scoring, whole: performanceWhole(w) };
  };
  for (const [id, title, min] of [
    ["beethoven-string-quartet-15", "Beethoven: String Quartet No. 15 in A minor, Op. 132 - Heiliger Dankgesang", 18],
    ["beethoven-violin-sonata-9", 'Beethoven: Violin Sonata No. 9 "Kreutzer" - Andante con variazioni', 17],
    ["mozart-violin-sonata-k526", "Mozart: Violin Sonata in A major, K. 526 - Andante", 10],
    ["bach-sonatas-and-partitas", "Bach: Partita No. 2, BWV 1004 - Chaconne", 15],
    ["bach-sonatas-and-partitas", "バッハ シャコンヌ パルティータ第2番 BWV 1004", 15],
    ["beethoven-string-quartet-13", "Beethoven: String Quartet No. 13, Op. 130 - Grosse Fuge", 19],
    ["beethoven-cello-sonata-2", "Beethoven: Cello Sonata No. 2 in G minor, Op. 5 No. 2", 17], // 題名に印の無い第1楽章
  ]) assert.equal(coverageOf(title, min * 60, of(id)), "part", id);
  // 全曲は落とさない（分は実際の演奏の長さ）
  for (const [id, min] of [["beethoven-string-quartet-15", 43], ["beethoven-violin-sonata-9", 33], ["mozart-violin-sonata-k526", 21], ["beethoven-cello-sonata-2", 26], ["beethoven-cello-sonata-4", 15], ["mozart-violin-sonata-k303", 10], ["kuhlau-sonatina-op55-1", 3.7], ["mozart-string-quartet-no11-k171", 14]]) {
    assert.equal(coverageOf("(complete)", min * 60, of(id)), "whole", id);
  }
  // 「H-Dur」「h-Moll」「グループ」「全曲 2時間」を、くり返し再生の印と読まない
  assert.equal(coverageOf("Brahms: Klaviertrio Nr. 1 H-Dur op. 8", 36 * 60, of("brahms-piano-trio-1")), "whole");
  assert.equal(coverageOf("Dvořák: Cellokonzert op. 104 h-Moll", 41 * 60, of("dvorak-cello-concerto")), "whole");
  for (const [id, title, min] of [
    ["bruch-violin-concerto-1", "Bruch: Violinkonzert Nr. 1 ∙ hr-Sinfonieorchester ∙ Hilary Hahn", 25],
    ["dvorak-cello-concerto", "Dvořák: Cellokonzert op. 104 ∙ hr-Sinfonieorchester", 41],
    ["elgar-cello-concerto", "Elgar: Cellokonzert e-Moll op. 85 ∙ hr-Sinfonieorchester", 29],
    ["tchaikovsky-violin-concerto", "Tchaikovsky: Violin Concerto - Queen Elisabeth Competition Finale", 35],
    ["mozart-piano-sonata-k331", 'Mozart: Piano Sonata No. 11 in A major, K. 331 "Alla Turca"', 17],
    ["bach-cello-suites", "Bach: Complete Cello Suites (2 hours)", 130],
  ]) assert.equal(coverageOf(title, min * 60, of(id)), "whole", title);
  assert.equal(coverageOf("Mozart - Turkish March 10 hours", 36000, of("mozart-piano-sonata-k331")), "part");
  assert.equal(coverageOf("Bach: Partita No. 2 in D minor with the Chaconne", 28 * 60, of("bach-sonatas-and-partitas")), "item");
  assert.equal(coverageOf("室内楽グループによるボロディン 弦楽四重奏曲第2番 全楽章", 29 * 60, borodin), "whole");
  assert.equal(coverageOf("バッハ 無伴奏チェロ組曲 全曲 2時間", 130 * 60, of("bach-cello-suites")), "whole");
  assert.equal(coverageOf("バッハ 無伴奏チェロ組曲 プレリュード 2時間", 130 * 60, of("bach-cello-suites")), "part");
  assert.equal(coverageOf("Bach: Partita No. 2 in D minor, BWV 1004", 1700, of("bach-sonatas-and-partitas")), "item");
});

test("管弦楽版・管楽器版・聞き流し用のくり返しは選ばない（2026-12-26 本番で見つかった動画）", () => {
  const q = (composer, en, ja, original, scoring, op, extra) => ({ id: "x", composer: { en: composer, short: composer, ja: extra }, title: { en, ja, original }, catalog: op ? [op] : [], scoring, whole: { minSec: 720 } });
  const op = (value) => ({ type: "op", value });
  const quartet = q("Brahms", "Piano Quartet No. 1 in G minor", "ピアノ四重奏曲第1番 ト短調", "Klavierquartett Nr. 1 g-Moll op. 25", "piano-quartet", op("25"));
  const violin8 = q("Beethoven", "Violin Sonata No. 8 in G major", "ヴァイオリン・ソナタ第8番 ト長調", "Violinsonate Nr. 8 G-Dur op. 30 Nr. 3", "violin-piano", op("30-3"));
  const viola = q("Brahms", "Viola Sonata in F minor, Op. 120 No. 1", "ヴィオラ・ソナタ第1番 ヘ短調 Op.120-1", undefined, "viola-piano", op("120-1"));
  const trio = q("Fauré", "Piano Trio in D minor, Op. 120", "ピアノ三重奏曲 ニ短調 Op.120", undefined, "piano-trio", op("120"));
  const nocturnes = q("Chopin", "3 Nocturnes, Op. 9", "3つの夜想曲 Op.9", "Trois Nocturnes op. 9", "piano", op("9"));
  const duos = q("Mozart", "12 Duos, K. 487", "12の二重奏曲 K.487", undefined, "string-duo", { type: "k", value: "487" });
  const zigeuner = q("Sarasate", "Zigeunerweisen, Op. 20", "ツィゴイネルワイゼン", undefined, "violin-piano", op("20"));
  const romances = q("Schumann", "3 Romances, Op. 94", "3つのロマンス Op.94", undefined, "violin-piano", op("94"));
  const thais = q("Massenet", "Méditation from Thaïs", "タイスの瞑想曲", undefined, "violin-piano");
  const cello = q("Grieg", "Cello Sonata in A minor, Op. 36", "チェロ・ソナタ イ短調 Op.36", undefined, "cello-piano", op("36"));
  const suites = q("Bach", "Cello Suite No. 6, BWV 1012", "無伴奏チェロ組曲第6番", undefined, "cello", { type: "bwv", value: "1012" });
  const air = q("Bach", "Air on the G String", "G線上のアリア", "Air (Orchestersuite Nr. 3 D-Dur BWV 1068)", "string-quartet", { type: "bwv", value: "1068" });
  const kleine = q("Mozart", "Eine kleine Nachtmusik, K. 525", "アイネ・クライネ・ナハトムジーク", undefined, "string-quartet", { type: "k", value: "525" });
  const maiden = q("Schubert", "String Quartet No. 14 in D minor", "弦楽四重奏曲第14番 ニ短調《死と乙女》", undefined, "string-quartet", { type: "d", value: "810" });
  const clarinetConcerto = q("Mozart", "Clarinet Concerto in A major, K. 622", "クラリネット協奏曲 イ長調", undefined, "solo-orchestra", { type: "k", value: "622" });
  const concerto = q("Brahms", "Violin Concerto in D major, Op. 77", "ヴァイオリン協奏曲 ニ長調", undefined, "solo-orchestra", op("77"));
  for (const [w, title] of [
    [quartet, "Brahms/Schönberg: Klavierquartett g-Moll für Orchester ∙ hr-Sinfonieorchester ∙ Christoph Eschenbach"],
    [quartet, "Brahms: Piano Quartet No. 1 in G minor, Op. 25 (orchestrated by Schoenberg)"],
    [quartet, "ブラームス ピアノ四重奏曲第1番 ト短調（管弦楽版）"],
    [violin8, "Beethoven Violin Sonata no. 8, op. 30 no. 3, for Flute and Piano. Emmanuel Pahud, Alessio Bax"],
    [viola, "Brahms: Clarinet Sonata No. 1 in F minor, Op. 120 No. 1"],
    [viola, "Brahms: Sonata for Clarinet and Piano No. 1 in F minor, Op. 120 No. 1"],
    [trio, "FAURE: Trio for Clarinet, Cello and Piano in D minor, Op. 120"],
    [duos, "Mozart: 12 Duets for clarinets, K.487 - I-VI - 1/2"],
    [duos, "Mozart: 12 Duos for 2 Horns, K. 487"],
    [duos, "Mozart: 12 Horn Duos, K. 487"],
    [duos, "Mozart: 12 Duos for two Basset Horns, K. 487"],
    [violin8, "Beethoven: Violin Sonata No. 8 in G major, Op. 30 No. 3 (flute version)"],
    [maiden, "シューベルト 弦楽四重奏曲第14番 ニ短調「死と乙女」管弦楽版"],
    [nocturnes, "CHOPIN - Nocturne Op.9 No2 (60 min) Piano Classical Music Concentration Studying Reading Background"],
    [nocturnes, "Chopin Nocturne Op. 9 No. 2 (1 HOUR)"],
    [thais, "【作業用】タイスの瞑想曲"],
  ]) {
    assert.equal(matchesWork(title, w), true, `作品は合う: ${title}`);
    assert.equal(fitsWork(title, "", w), false, title);
  }
  for (const [w, title] of [
    [quartet, "Brahms: Piano Quartet No. 1 in G minor, Op. 25"],
    [violin8, "Beethoven: Violin Sonata No. 8 in G major, Op. 30 No. 3"],
    [zigeuner, "サラサーテ：ツィゴイネルワイゼン（オーケストラ版）"],
    [zigeuner, "Sarasate: Zigeunerweisen, Op. 20 (orchestral version)"],
    [zigeuner, "音大生ユーチューバーが弾くツィゴイネルワイゼン"],
    [viola, "Brahms: Viola Sonata in F minor, Op. 120 No. 1 (Clarinet Sonata)"],
    [viola, "Brahms: Sonata for Viola and Piano, Op. 120 No. 1 (originally for Clarinet)"],
    [viola, "Brahms: Sonata for Clarinet or Viola and Piano, Op. 120 No. 1 (Version for Viola and Piano)"],
    [romances, "Schumann: 3 Romances for Oboe and Piano, Op. 94 (arr. for Violin and Piano)"],
    [trio, "Fauré: Piano Trio, Op. 120, for Violin (or Clarinet), Cello and Piano"],
    [cello, "Grieg: Sonata for Cello & Piano in A minor, Op. 36 / Ulrich Horn"],
    [suites, "Bach: Suite No. 6, BWV 1012, for Violoncello Piccolo"],
    [thais, "Thaïs: Méditation (Music by Jules Massenet)"],
    [thais, "【癒しのヴァイオリン】タイスの瞑想曲"],
    [nocturnes, "Chopin: 3 Nocturnes, Op. 9 (complete)"],
    [air, "Bach: Suite for Orchestra No. 3 in D major, BWV 1068: Air on the G String"],
    [air, "バッハ G線上のアリア（オーケストラ版）"],
    [kleine, "モーツァルト アイネ・クライネ・ナハトムジーク（オーケストラ版）"],
    [maiden, "シューベルト 弦楽四重奏曲第14番 ニ短調「死と乙女」（マーラー編曲・弦楽オーケストラ版）"],
    [maiden, "Schubert/Mahler: String Quartet No. 14 in D minor, D. 810, for String Orchestra"],
    [viola, "Brahms: Sonata for Clarinet (Viola) and Piano, Op. 120 No. 1"],
    [romances, "Schumann: 3 Romances, Op. 94 (originally composed for Oboe), violin & piano"],
    [clarinetConcerto, "Mozart: Clarinet Concerto in A major, K. 622"],
    [concerto, "Brahms: Concerto for Violin and Orchestra in D major, Op. 77"],
  ]) assert.equal(fitsWork(title, "", w), true, title);
  // ピアノ独奏のチャンネル（弦楽合奏の作品に付いた）。ピアノの作品では外さない
  assert.equal(fitsWork("Grieg - Two elegiac melodies, Op.34", "Chris Breemer", q("Grieg", "Two Elegiac Melodies, Op. 34", "2つの悲しい旋律 Op.34", undefined, "string-orchestra", op("34"))), false);
  assert.equal(fitsWork("Chopin: 3 Nocturnes, Op. 9", "Chris Breemer", nocturnes), true);
  // 保存済みの動画も、同じ基準で次の日の最初に選び直す
  const row = { work_id: "x", checked_at: "2026-12-25T20:24:00Z", admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title: "Brahms: Clarinet Sonata No. 1 in F minor, Op. 120 No. 1", channel_title: "a", video_id: "FxLlFqIyRZ0" };
  assert.equal(pickDue([viola], [row], new Date("2026-12-26T09:00:00Z"), 90).search.length, 1);
});

test("最後の点検で見つかった、合わない動画と全曲でない動画（2026-12-29）", () => {
  const q = (composer, en, ja, original, scoring, type, value) => ({ id: "x", composer: { en: composer, short: composer.split(" ").pop() }, title: { en, ja, original }, catalog: [{ type, value }], scoring, whole: { minSec: 240 } });
  const kuhlau4 = q("Friedrich Kuhlau", "Sonatina in F major, Op. 55 No. 4", "ソナチネ ヘ長調 Op.55-4", "Sonatine F-Dur op. 55 Nr. 4", "piano", "op", "55-4");
  const kuhlau6 = q("Friedrich Kuhlau", "Sonatina in C major, Op. 55 No. 6", "ソナチネ ハ長調 Op.55-6", "Sonatine C-Dur op. 55 Nr. 6", "piano", "op", "55-6");
  const mend1 = q("Felix Mendelssohn", "String Quartet No. 1 in E-flat major", "弦楽四重奏曲第1番 変ホ長調", "Streichquartett Nr. 1 Es-Dur op. 12", "string-quartet", "op", "12");
  const mend3 = q("Felix Mendelssohn", "String Quartet No. 3 in D major", "弦楽四重奏曲第3番 ニ長調", "Streichquartett Nr. 3 D-Dur op. 44 Nr. 1", "string-quartet", "op", "44-1");
  const mend5 = q("Felix Mendelssohn", "String Quartet No. 5 in E-flat major", "弦楽四重奏曲第5番 変ホ長調", "Streichquartett Nr. 5 Es-Dur op. 44 Nr. 3", "string-quartet", "op", "44-3");
  const beet7 = q("Ludwig van Beethoven", "String Quartet No. 7 in F major", "弦楽四重奏曲第7番 ヘ長調", "Streichquartett Nr. 7 F-Dur op. 59 Nr. 1", "string-quartet", "op", "59-1");
  const duos = q("Wolfgang Amadeus Mozart", "12 Duos (version for violin and viola)", "12の二重奏曲（ヴァイオリンとヴィオラ版）", "12 Duos KV 487 (496a)", "string-duo", "k", "487");
  const k526 = q("Wolfgang Amadeus Mozart", "Violin Sonata in A major, K. 526", "ヴァイオリン・ソナタ イ長調 K.526", undefined, "violin-piano", "k", "526");
  const romances = q("Robert Schumann", "3 Romances, Op. 94", "3つのロマンス Op.94", undefined, "violin-piano", "op", "94");
  const k6 = q("Wolfgang Amadeus Mozart", "Violin Sonata in C major, K. 6", "ヴァイオリン・ソナタ ハ長調 K.6", undefined, "violin-piano", "k", "6");
  for (const [w, title, channel = ""] of [
    [kuhlau4, "Kuhlau: Sonatine no.4 in C-Dur Op.55-1（Nagai)"],
    [kuhlau6, "Kuhlau: Sonatine no.6 in C-Dur Op.55-3（Nagai)"],
    [mend1, "Fanny Hensel Mendelssohn - String quartet in E-flat Major (Selini Quartet)"],
    [mend3, "Mendelssohn | Quartet no. 3 op. 44"],
    [mend3, "Mendelssohn: String Quartet Op. 44 No. 3"],
    [duos, "Mozart - KV 487 -12 DUETS FOR TWO FRENCH HORNS"],
    [k526, "Mozart, Violín Sonata no. 42, K 526 in A major | Piano Accompaniment", "Piano Accompaniment Concerts"],
    [romances, "Schumann - 3 Romances, Op.94 (piano accompaniment)", "Piano Accompaniment"],
    [romances, "シューマン 3つのロマンス Op.94 ピアノ伴奏のみ"],
  ]) assert.equal(fitsWork(title, channel, w), false, title);
  for (const [w, title, channel = ""] of [
    [kuhlau4, "Kuhlau: Sonatina in F major, Op. 55 No. 4"],
    [kuhlau6, "Kuhlau Sonatina Op.55-6 in C major"],
    [mend1, "Felix Mendelssohn: String Quartet No. 1 in E-flat major, Op. 12"],
    [mend3, "Mendelssohn: String Quartet No. 3 in D major, Op. 44"],
    [mend3, "Mendelssohn: String Quartet No. 3, Op. 44 No. 1"],
    [mend5, "Mendelssohn | Quartet no. 3 op. 44"],
    [mend5, "Mendelssohn: String Quartet No. 5, Op. 44/3"],
    [beet7, "Beethoven: String Quartet No. 7, Op. 59 \"Razumovsky\""],
    [beet7, "Beethoven Quartet Op. 59, No. 1"],
    [k526, "Mozart: Violin Sonata in A major, K. 526 (with piano accompaniment by Clara Haskil)"],
  ]) assert.equal(fitsWork(title, channel, w), true, title);
  // 第1楽章の無い並び・「1st part」は全曲ではない
  assert.equal(coverageOf("Mozart - Piano and Violin Sonata in C Major KV6 - Mov. 3-4/4", 400, k6), "part");
  assert.equal(coverageOf("Beethoven Quartet Op. 59, No. 1 - II, III & IV | live", 1500, beet7), "part");
  assert.equal(coverageOf("QUARTET CASALS. Beethoven Quartet op. 59 n.1 (1st part)", 1500, beet7), "part");
  assert.equal(coverageOf("Mozart: Violin Sonata K. 6 - I, II, III & IV", 700, k6), "whole");
  // 舞曲の番号（Menuetto I-II）を楽章の範囲と読まない
  for (const t of ["III. Menuetto I-II", "III. Menuetto I & II", "III. Menuett I / II", "IV. Bourrée I and II"]) assert.equal(coverageOf(`Mozart: Violin Sonata in C major, K. 6: ${t}`, 700, k6), "part", t);
  assert.equal(coverageOf("Mozart: Violin Sonata in C major, K. 6: I. Allegro, II. Andante, III. Menuetto I-II, IV. Allegro molto", 700, k6), "whole");
  assert.equal(coverageOf("Mozart: Violin Sonata in C major, K. 6 (I-IV)", 700, k6), "whole");
  assert.equal(coverageOf("Mozart: Violin Sonata K. 6, Mov. 1-4", 700, k6), "whole");
});

test("弦楽器の名前の無い管楽器の奏者・同じ調の兄弟の曲（2026-12-30）", () => {
  const raw = (id, composer, en, ja, scoring, type, value, original) => ({ id, composer: { en: composer }, title: { en, ja, original }, catalog: [{ type, value }], scoring, whole: { minSec: 240 } });
  const [duos, romances, mend1, mend5, mend3, popper] = parseWorkList({ works: [
    raw("duos", "Wolfgang Amadeus Mozart", "12 Duos (version for violin and viola)", "12の二重奏曲（ヴァイオリンとヴィオラ版）", "string-duo", "k", "487"),
    raw("romances", "Robert Schumann", "3 Romances, Op. 94", "3つのロマンス Op.94", "violin-piano", "op", "94"),
    raw("mend1", "Felix Mendelssohn", "String Quartet No. 1 in E-flat major", "弦楽四重奏曲第1番 変ホ長調", "string-quartet", "op", "12", "Streichquartett Nr. 1 Es-Dur op. 12"),
    raw("mend5", "Felix Mendelssohn", "String Quartet No. 5 in E-flat major", "弦楽四重奏曲第5番 変ホ長調", "string-quartet", "op", "44-3", "Streichquartett Nr. 5 Es-Dur op. 44 Nr. 3"),
    raw("mend3", "Felix Mendelssohn", "String Quartet No. 3 in D major", "弦楽四重奏曲第3番 ニ長調", "string-quartet", "op", "44-1", "Streichquartett Nr. 3 D-Dur op. 44 Nr. 1"),
    raw("popper", "Joseph Haydn", "Cello Concerto in C major (arr. Popper)", "チェロ協奏曲 ハ長調（ポッパー編）", "solo-orchestra", "hob", "VIIb:5"),
    raw("haydn1", "Joseph Haydn", "Cello Concerto No. 1 in C major", "チェロ協奏曲第1番 ハ長調", "solo-orchestra", "hob", "VIIb:1"),
  ] });
  assert.deepEqual([duos, romances, mend1, mend5, mend3, popper].map((w) => !!w.twin), [false, false, true, true, false, true]);
  for (const [w, title, channel] of [
    [duos, "12 Duos, K. 487: No. 5. Larghetto", "Norbert Hauptmann - Topic"],
    [romances, "Nitzan Haroz at CSU - Schumann Romances, op. 94", "Schwob Trombone Ensemble"],
    [mend1, "Felix Mendelssohn Bartholdy - Streichquartett Es-Dur | WDR Sinfonieorchester", "ARD Klassik"],
    [mend5, "Felix Mendelssohn Bartholdy - Streichquartett Es-Dur | WDR Sinfonieorchester", "ARD Klassik"],
  ]) assert.equal(fitsWork(title, channel, w), false, title);
  for (const [w, title, channel] of [
    [duos, "Mozart: 12 Duos for Violin and Viola, K. 487", "a"],
    [duos, "Mozart 12 Duos KV 487", "Duo Violin & Viola"],
    [romances, "Schumann: 3 Romances, Op. 94", "Itzhak Perlman - Topic"],
    [romances, "Schumann: Three Romances Op. 94 for violin and piano", "Flute and Strings"],
    [mend1, "Mendelssohn: String Quartet No. 1 in E-flat major", "a"],
    [mend1, "Mendelssohn: Streichquartett Es-Dur op. 12", "a"],
    [mend5, "Mendelssohn: String Quartet in E-flat major, Op. 44 No. 3", "a"],
    [mend3, "Mendelssohn: String Quartet in D major", "a"],
    [popper, "David Popper ((Haydn)) - Cello Concerto in C major (No. 5) (1894)", "a"],
  ]) assert.equal(fitsWork(title, channel, w), true, title);
});

test("同じ調の兄弟の曲は、日本語の愛称（括弧つき）でも見分ける・「op.55-6 1st mvt.」は第1楽章だけ（2026-12-30）", () => {
  const q = (id, en, ja, value) => ({ id, composer: { en: "Joseph Haydn", ja: "ヨーゼフ・ハイドン", shortJa: "ハイドン" }, title: { en, ja }, catalog: [{ type: "op", value }], scoring: "string-quartet", whole: { minSec: 780 } });
  const [lark, op765, emperor, bird] = parseWorkList({ works: [
    q("lark", "String Quartet in D major “The Lark”", "弦楽四重奏曲 ニ長調《ひばり》", "64-5"),
    q("op765", "String Quartet in D major, Op. 76 No. 5", "弦楽四重奏曲 ニ長調 Op.76-5", "76-5"),
    q("emperor", "String Quartet in C major “Emperor”", "弦楽四重奏曲 ハ長調《皇帝》", "76-3"),
    q("bird", "String Quartet in C major “The Bird”", "弦楽四重奏曲 ハ長調《鳥》", "33-3"),
  ] });
  assert.ok([lark, op765, emperor, bird].every((w) => w.twin));
  const larkTitle = "ハイドン：弦楽四重奏曲 ニ長調「ひばり」";
  const emperorTitle = "ハイドン 弦楽四重奏曲 ハ長調「皇帝」";
  assert.equal(fitsWork(larkTitle, "a", lark), true);
  assert.equal(fitsWork(larkTitle, "a", op765), false);
  assert.equal(fitsWork(emperorTitle, "a", emperor), true);
  assert.equal(fitsWork(emperorTitle, "a", bird), false);
  assert.equal(fitsWork("ハイドン 弦楽四重奏曲 ハ長調", "a", emperor), false);

  const [kuhlau] = parseWorkList({ works: [{ id: "kuhlau-sonatina", composer: { en: "Friedrich Kuhlau" }, title: { en: "Sonatina in C major, Op. 55 No. 6", ja: "ソナチネ ハ長調 Op.55-6" }, catalog: [{ type: "op", value: "55-6" }], scoring: "piano", whole: { minSec: 240 } }] });
  assert.equal(partMark("Kanon Takao played　Kuhlau Sonatina op.55-6 1st mvt.", kuhlau), partMark("Kuhlau Sonatina op. 55 no. 6 1st mvt.", kuhlau));
  assert.equal(partMark("Kuhlau Sonatina op.55-6 1st mvt.", kuhlau), "part");
  assert.equal(partMark("Kuhlau Sonatina op.55-6", kuhlau), partMark("Kuhlau Sonatina op. 55 no. 6", kuhlau));
});

test("シューマンの3つのロマンスは、題名にヴァイオリンがある動画だけ（2026-12-30）", () => {
  const raw = (id) => ({ id, composer: { en: "Robert Schumann", ja: "ロベルト・シューマン", shortJa: "シューマン" }, title: { en: "3 Romances", ja: "3つのロマンス", original: "Drei Romanzen op. 94" }, catalog: [{ type: "op", value: "94" }], scoring: "violin-piano", whole: { minSec: 240 } });
  const [w, other] = parseWorkList({ works: [raw("schumann-three-romances"), raw("another-romances")] });
  for (const [title, ok] of [
    ["Robert Schumann - Drei Romanzen, Op. 94", false],
    ["Nitzan Haroz at CSU - Schumann Romances, op. 94", false],
    ["Schumann: Three Romances, Op. 94 for cello and piano", false],
    ["Schumann: 3 Romances Op. 94 for violoncello and piano", false],
    ["Schumann Three Romances for violin and piano, Op. 94", true],
    ["Schumann - Three Romances for Violin and Piano Op.94 - LeBauer-Kuschnerova", true],
    ["シューマン 3つのロマンス Op.94（ヴァイオリンとピアノ）", true],
    ["Schumann: Drei Romanzen op. 94 für Violine und Klavier", true],
    ["Schumann: Drei Romanzen op. 94 pour violon et piano", true],
    ["Schumann: Drei Romanzen op. 94 para violín y piano", true],
    ["Schumann: Drei Romanzen op. 94 para violonchelo y piano", false],
    ["Schumann: Drei Romanzen op. 94 pour violoncelle et piano", false],
    ["Schumann: Drei Romanzen op. 94, violoniste", false],
  ]) assert.equal(fitsWork(title, "a", w), ok, title);
  assert.match(buildSearchQuery(w), / violin$/);
  assert.match(buildWholeSearch(w).q, / violin complete$/);
  assert.doesNotMatch(buildSearchQuery(other), /violin/);
  assert.equal(fitsWork("Robert Schumann - Drei Romanzen, Op. 94", "a", other), true);
});

test("作品ごとに決めた動画: 一覧の中身と、始まる秒（2026-12-31）", () => {
  const catalog = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));
  const ids = new Set(catalog.works.map((w) => w.id));
  for (const [work, p] of Object.entries(WORK_VIDEO_PICKS)) {
    assert.ok(ids.has(work), work);
    assert.match(p.id, /^[A-Za-z0-9_-]{11}$/, work);
    if (p.start !== undefined) assert.ok(Number.isInteger(p.start) && p.start > 0, work);
  }
  assert.equal(embedUrl("AAAAAAAAAAA", 1806), "https://www.youtube-nocookie.com/embed/AAAAAAAAAAA?autoplay=1&rel=0&start=1806");
  assert.equal(watchUrl("AAAAAAAAAAA", 1806), "https://www.youtube.com/watch?v=AAAAAAAAAAA&t=1806s");
});

test("作品ごとに決めた動画は、自動の検索より先に付ける。題名の基準では見直さず、管理画面の設定には負ける（2026-12-31）", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  const P = "PPPPPPPPPPP";
  const raw = (pick) => ({ works: [{ id: "k1", composer: { en: "Fritz Kreisler" }, title: { en: "Pulcinella", ja: "プルチネッラ" }, catalog: [], scoring: "violin-piano", pick }] });
  const [w] = parseWorkList(raw(P));
  assert.equal(w.pick, P);
  assert.equal(parseWorkList(raw("bad id"))[0].pick, undefined);
  const row = (x) => [{ work_id: "k1", checked_at: "2026-12-30T00:00:00Z", admin_blocked: false, admin_pinned_video_id: null, pinned_checked_at: null, title: "Polichinelle (Serenade)", channel_title: "a", video_id: P, ...x }];
  const ids = (d) => [d.picked.map((x) => x.videoId), d.search.map((x) => x.id)];
  assert.deepEqual(ids(pickDue([w], row({}), now, 10)), [[], []]); // 付いていて新しい
  assert.deepEqual(ids(pickDue([w], row({ video_id: "AAAAAAAAAAA", title: "Kreisler: Pulcinella" }), now, 10)), [[P], []]); // 別の動画 → 決めた動画に替える。検索は要らない
  assert.deepEqual(ids(pickDue([w], [], now, 10)), [[P], ["k1"]]); // まだ無い（付けられなければ検索する）
  assert.deepEqual(ids(pickDue([w], row({ checked_at: "2026-11-01T00:00:00Z" }), now, 10)), [[P], ["k1"]]); // 確認が古い
  assert.deepEqual(ids(pickDue([w], row({ video_id: null, title: null, admin_blocked: true }), now, 10)), [[], []]);
  const pinned = pickDue([w], row({ admin_pinned_video_id: "BBBBBBBBBBB" }), now, 10);
  assert.deepEqual([...ids(pinned), pinned.pinned.length], [[], [], 1]);
});
