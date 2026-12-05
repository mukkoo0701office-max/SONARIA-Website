# SONARIA score candidate audit — 2026-12-04 23:23 JST

## Scope and repository state
- PR: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 (open, unmerged at read); branch: coordination/gpt-claude-score-queue; branch HEAD before write: f8e9b516a8981256843478fdfde06d53ec0a8f72; main HEAD from PR metadata: 2305de2053711364e525adf88c70c3e8f7f50af3.
- Read: CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md, docs/score-acquisition/queue.json, frontend/next.config.ts from PR branch.
- Queue: 196 items; cursor Mozart/string_quartet, last_work "K.428/421b metadata audited; next K.458". **Cursor is stale relative to repeated research on K.458 and K.464; not advanced** because publication/catalog reconciliation remains incomplete.
- Existing queue IDs: mozart-string-quartet-no17-k458-breitkopf-1882, mozart-string-quartet-no18-k464-breitkopf-1882, mozart-string-quartet-no19-k465-breitkopf-1882. Do not create duplicates or silently change edition identity.

## IMSLP metadata recheck (no PDFs downloaded)
Primary pages:
- K.458 https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- K.464 https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29

| Work | Edition | Score IMSLP # | Vn I | Vn II | Viola | Cello | Publisher/editor | Evidence/limitations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K.458 | Gory (2010) | 53458 | 53459 | 53460 | 53461 | 53462 | Gory / Gory | IMSLP page metadata identifies score and parts, CC BY 3.0 claim; PDF contents, attribution, Japanese redistribution rights unverified |
| K.464 | Gory (2010) | 53463 | 53464 | 53465 | 53466 | 53467 | Gory / Gory | IMSLP page metadata identifies score and parts, CC BY 3.0 claim; PDF contents, attribution, Japanese redistribution rights unverified |
| K.458 | Breitkopf & Härtel (1882) | 64140 | unknown | unknown | unknown | unknown | Breitkopf & Härtel / individual editor unresolved | Historical score candidate already in queue; matching edition parts unverified |
| K.464 | Breitkopf & Härtel (1882) | 64141 | unknown | unknown | unknown | unknown | Breitkopf & Härtel / individual editor unresolved | Historical score candidate already in queue; matching edition parts unverified |

Instrumentation for both: violin I, violin II, viola, cello. Metadata suggests Gory score/parts same edition, **not** verified complete set. Do not attach Gory parts to Breitkopf records as if they were matching. Historical editions may be preferable for engraving reliability; Gory's digital edition has a matching inventory but requires musical and editorial quality review. All rights_status remain unknown; statuses research_needed; no quality approval.

## Site / main / PR reconciliation
- PR branch: checked at 2026-12-04 23:23 JST; queue is 196 candidates. Queue already has K.458, K.464, K.465; no new work candidate.
- main: PR metadata reports base SHA 2305de2053711364e525adf88c70c3e8f7f50af3; independent latest main catalog enumeration and PDF links **not completed** this run. Do not infer any new listing/deletion from earlier count reports.
- Site: frontend/next.config.ts defaults NEXT_PUBLIC_SITE_URL to empty and NEXT_PUBLIC_INDEXABLE=0; preview path is configured via NEXT_PUBLIC_BASE_PATH. Attempt to open https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ failed; actual production URL not established. Public catalog/detail/PDF checks **incomplete**, no publication status inferred.
- Existing queue edition/file duplication: K.458 and K.464 Breitkopf candidates already exist; Gory is distinct edition, documented here rather than added as an unverified duplicate work record. K.465's catalog and PDF hash identity remain unverified.
- Next: resolve production URL/deploy config; locate current main catalog data and compare Work/Edition/ScoreAsset identifiers, PDF references and all four parts. If safely confirmed absent, add Gory as separate edition candidates via optimistic SHA update of queue.json; do not overwrite Claude changes. Only advance cursor after reconciliation.

No PDF acquisition, rights approval, publication, direct main push, or destructive modification performed.
