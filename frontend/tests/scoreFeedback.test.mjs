// 楽譜の作品ページの「役に立った」とコメント（決定 0032）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMMENT_BODY_MAX, COMMENT_NAME_MAX, COMMENT_PAGE, loadComments, loadFeedback, parseComments, parseFeedback, sendComment, setHelpful } from "../src/lib/scoreFeedback.ts";
import { SF_BODY_MAX, SF_NAME_MAX } from "../../supabase/functions/_shared/scoreFeedback.ts";
import { getDictionary } from "../src/data/dictionaries/index.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sql = read("../../supabase/migrations/20261224000047_score_feedback.sql");

test("字数・1 回に読む件数が、受け口・データベースとそろっている", () => {
  assert.equal(COMMENT_BODY_MAX, SF_BODY_MAX);
  assert.equal(COMMENT_NAME_MAX, SF_NAME_MAX);
  assert.match(sql, new RegExp(`char_length\\(body\\) between 1 and ${COMMENT_BODY_MAX}\\)`));
  assert.match(sql, new RegExp(`char_length\\(display_name\\) between 1 and ${COMMENT_NAME_MAX}\\)`));
  assert.match(sql, new RegExp(`limit ${COMMENT_PAGE}\\n`));
});

test("数の応答の形が違えば null（欄を出さない）", () => {
  assert.deepEqual(parseFeedback({ helpful: 3, comments: 0, mode: "review" }), { helpful: 3, comments: 0, mode: "review" });
  for (const v of [null, [], {}, { helpful: -1, comments: 0, mode: "review" }, { helpful: 1.5, comments: 0, mode: "review" }, { helpful: "3", comments: 0, mode: "review" }, { helpful: 1, comments: 1, mode: "x" }]) assert.equal(parseFeedback(v), null);
});

test("コメントの応答の形が違えば null。名前の無いものは null にする", () => {
  const c = { id: "a", name: null, body: "x", locale: "ja", created_at: "2026-12-24T00:00:00Z" };
  assert.deepEqual(parseComments([c]), [{ id: "a", name: null, body: "x", locale: "ja", createdAt: c.created_at }]);
  assert.equal(parseComments([{ ...c, created_at: "x" }]), null);
  assert.equal(parseComments({}), null);
});

test("つながっていないビルドでは、数を出さず、送れたとも言わない", async () => {
  assert.equal(await loadFeedback("haydn-op64-5"), null);
  assert.equal(await loadComments("haydn-op64-5"), null);
  assert.deepEqual(await setHelpful("haydn-op64-5", true), { ok: false, reason: "failed" });
  assert.deepEqual(await sendComment({ work: "haydn-op64-5", name: "", body: "x", locale: "ja", website: "" }), { status: "error", error: "failed" });
});

test("書く欄からの「コメントの決まり」のリンクが、利用条件のページの 5 番目の見出しに合っている（6 言語）", () => {
  assert.match(read("../src/components/library/ScoreComments.tsx"), /RULES_SECTION = "section-5"/);
  for (const l of ["ja", "en", "de", "fr", "es", "it"]) {
    const d = getDictionary(l);
    const s = d.contentPages.scoreTerms.sections[4];
    assert.match(s.heading, /^5\. /, l);
    assert.ok(s.heading.includes(d.library.work.feedback.helpful), `${l}: ボタンと同じ言葉で書く`);
  }
});

test("1 件・複数の書き分け（6 言語で数が入る）", () => {
  for (const l of ["ja", "en", "de", "fr", "es", "it"]) {
    const t = getDictionary(l).library.work.feedback;
    for (const n of [1, 12]) for (const f of [t.commentsLink, t.showAll, t.helpfulCount]) assert.match(f(n), new RegExp(String(n)), l);
  }
  assert.equal(getDictionary("ja").library.work.feedback.showAll(3), "全3件のコメントを表示");
});
