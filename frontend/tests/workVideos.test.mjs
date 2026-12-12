// 作品ページの演奏動画（YouTube）の選び方の単体テスト（supabase/functions/_shared/youtube.ts）と、公開 RPC の応答の検査（src/lib/workVideo.ts）
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchQuery,
  catalogText,
  exclusionReason,
  hasBadWord,
  hasCatalog,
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
import { parseWorkVideo, thumbnailUrl, embedUrl, watchUrl } from "../src/lib/workVideo.ts";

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
