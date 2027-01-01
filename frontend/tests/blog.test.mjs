// 管理人ブログのテスト（docs/decisions/0038）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { archiveOf, blogErrors, dateLabel, monthLabel, sortPosts } from "../src/lib/blog.ts";
import { samplePosts } from "../src/data/blog/samples.ts";

const post = (slug, date, extra = {}) => ({ slug, date, title: slug, summary: "説明", body: [{ paragraphs: ["本文"] }], ...extra });
const real = JSON.parse(readFileSync(new URL("../src/data/blog/posts.json", import.meta.url), "utf8")).posts;
const catalog = JSON.parse(readFileSync(new URL("../src/data/scores/catalog.json", import.meta.url), "utf8"));

test("新しい順に並び、年と月ごとにまとまる（記事の無い月は出ない）", () => {
  const posts = [post("a", "2026-12-28"), post("c", "2027-03-01"), post("b", "2027-01-31"), post("d", "2027-01-02")];
  assert.deepEqual(sortPosts(posts).map((p) => p.slug), ["c", "b", "d", "a"]);
  const years = archiveOf(posts);
  assert.deepEqual(years.map((y) => [y.year, y.count, y.months.map((m) => [m.id, m.posts.map((p) => p.slug)])]), [
    [2027, 3, [["2027-03", ["c"]], ["2027-01", ["b", "d"]]]],
    [2026, 1, [["2026-12", ["a"]]]],
  ]);
  assert.equal(monthLabel(years[0].months[1]), "2027年1月");
  assert.equal(dateLabel("2027-01-02"), "2027年1月2日");
  assert.deepEqual(sortPosts([post("z", "2027-01-01"), post("a", "2027-01-01")]).map((p) => p.slug), ["z", "a"]);
  assert.deepEqual(archiveOf([]), []);
});

test("記事のデータの誤りを見つける", () => {
  assert.deepEqual(blogErrors([post("ok", "2027-02-28", { updated: "2027-03-01" })]), []);
  for (const bad of [
    post("Bad_Slug", "2027-01-01"),
    post(undefined, "2027-01-01", { title: "題名" }),
    post("x", undefined),
    post("archive", "2027-01-01"),
    post("x", "2027-02-30"),
    post("x", "2027-1-1"),
    post("x", "2027-01-02", { updated: "2027-01-01" }),
    post("x", "2027-01-01", { title: " " }),
    post("x", "2027-01-01", { body: [] }),
    post("x", "2027-01-01", { body: [{ paragraphs: [""] }] }),
  ])
    assert.equal(blogErrors([bad]).length, 1, JSON.stringify(bad));
  assert.equal(blogErrors([post("same", "2027-01-01"), post("same", "2027-01-02")]).length, 1);
});

test("本物の記事：データが正しく、見本が混ざらず、楽譜の ID が実在する", () => {
  assert.deepEqual(blogErrors(real), []);
  const ids = new Set(catalog.works.map((w) => w.id));
  for (const p of real) {
    assert.ok(!p.slug.startsWith("sample-") && !p.title.startsWith("見本"), `${p.slug} は見本の記事です`);
    for (const id of p.works ?? []) assert.ok(ids.has(id), `${p.slug}: ${id} は作品にない`);
  }
});

test("見本の記事：題名と本文で見本と分かり、楽譜の ID が実在する", () => {
  assert.deepEqual(blogErrors(samplePosts), []);
  const ids = new Set(catalog.works.map((w) => w.id));
  for (const p of samplePosts) {
    assert.ok(p.title.startsWith("見本") && p.body[0].paragraphs[0].startsWith("見本"), p.slug);
    for (const id of p.works ?? []) assert.ok(ids.has(id), `${p.slug}: ${id} は作品にない`);
  }
});
