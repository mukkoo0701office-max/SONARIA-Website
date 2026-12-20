// 事業の数字のまとめ（functions/metrics-summary）の認証の条件と期間の単体テスト: node --experimental-strip-types --test supabase/tests/metricsAuth.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkClaims, METRICS_AUDIENCE, OIDC_ISSUER, periods } from "../functions/_shared/metricsAuth.ts";

const REPO = "mukkoo0701office-max/claude-hub";
const WF = ".github/workflows/straura-report.yml";
const NOW = 1_800_000_000;
const RID = "1490486590";
const OID = "265386353";
const ok = {
  iss: OIDC_ISSUER,
  aud: METRICS_AUDIENCE,
  exp: NOW + 300,
  nbf: NOW - 10,
  iat: NOW - 10,
  repository: REPO,
  repository_id: RID,
  repository_owner_id: OID,
  ref: "refs/heads/main",
  workflow_ref: `${REPO}/${WF}@refs/heads/main`,
  event_name: "schedule",
};

test("claude-hub の main の定期報告のトークンは通る", () => {
  assert.equal(checkClaims(ok, NOW, REPO, WF, RID, OID), null);
  assert.equal(checkClaims({ ...ok, event_name: "workflow_dispatch" }, NOW, REPO, WF, RID, OID), null);
  assert.equal(checkClaims({ ...ok, aud: ["x", METRICS_AUDIENCE] }, NOW, REPO, WF, RID, OID), null);
});

test("ほかのリポジトリ・ブランチ・ワークフロー・きっかけは通らない", () => {
  assert.equal(checkClaims({ ...ok, iss: "https://example.com" }, NOW, REPO, WF, RID, OID), "iss");
  assert.equal(checkClaims({ ...ok, aud: "other" }, NOW, REPO, WF, RID, OID), "aud");
  assert.equal(checkClaims({ ...ok, exp: NOW }, NOW, REPO, WF, RID, OID), "exp");
  assert.equal(checkClaims({ ...ok, nbf: NOW + 3600 }, NOW, REPO, WF, RID, OID), "nbf");
  assert.equal(checkClaims({ ...ok, repository: "someone/claude-hub" }, NOW, REPO, WF, RID, OID), "repository");
  assert.equal(checkClaims({ ...ok, ref: "refs/heads/feature" }, NOW, REPO, WF, RID, OID), "ref");
  assert.equal(checkClaims({ ...ok, ref: "refs/pull/1/merge" }, NOW, REPO, WF, RID, OID), "ref");
  assert.equal(checkClaims({ ...ok, workflow_ref: `${REPO}/.github/workflows/other.yml@refs/heads/main` }, NOW, REPO, WF, RID, OID), "workflow_ref");
  assert.equal(checkClaims({ ...ok, workflow_ref: `${REPO}/${WF}@refs/heads/feature` }, NOW, REPO, WF, RID, OID), "workflow_ref");
  assert.equal(checkClaims({ ...ok, event_name: "pull_request" }, NOW, REPO, WF, RID, OID), "event_name");
  assert.equal(checkClaims({ ...ok, event_name: "push" }, NOW, REPO, WF, RID, OID), "event_name");
  assert.equal(checkClaims(ok, NOW, "", WF, RID, OID), "repository");
  assert.equal(checkClaims({ ...ok, repository_id: "1" }, NOW, REPO, WF, RID, OID), "repository_id");
  assert.equal(checkClaims({ ...ok, repository_owner_id: "2" }, NOW, REPO, WF, RID, OID), "repository_owner_id");
});

test("期間と前の期間", () => {
  assert.deepEqual(periods("2026-12-14", "2026-12-20"), { cur: ["2026-12-14", "2026-12-20"], prev: ["2026-12-07", "2026-12-13"], days: 7 });
  assert.deepEqual(periods("2026-11-01", "2026-11-30"), { cur: ["2026-11-01", "2026-11-30"], prev: ["2026-10-02", "2026-10-31"], days: 30 });
  assert.equal(periods("2026-12-20", "2026-12-14"), null);
  assert.equal(periods("2026-02-30", "2026-03-01"), null);
  assert.equal(periods("2026-01-01", "2026-12-31"), null); // 長すぎる
  assert.equal(periods("12/14", "2026-12-20"), null);
});
