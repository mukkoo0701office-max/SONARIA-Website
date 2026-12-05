# Mozart K.499 / K.575 IMSLP metadata audit — 2026-12-02 00:21 JST

## Scope and repository reconciliation
- Read main CLAUDE.md (blob 419efc25bc357971e7d35d6412e898a36da7c71a) and docs/workflow.md (7f310350e1229643ed4eaf14e6ee97982df60937).
- Read working branch docs/score-acquisition/README.md (82a541a49bdbb37590968cdf84f33f00381ea4bd), queue.json through blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce (contents endpoint returned empty). 196 items. Cursor remains Mozart/string_quartet, K.428 audited, next K.458.
- Both K.499 and K.575 already exist in the queue, IDs mozart-string-quartet-no20-k499-breitkopf-1882 and mozart-string-quartet-no21-k575-breitkopf-1882. DO NOT add duplicates. Existing K.458/K.464/K.465 also present. No cursor advancement because site/main and intervening work status not fully reconciled.
- PR #10 was found in the open PR list; use existing coordination/gpt-claude-score-queue branch. This document is metadata-only; no edits to queue.json or Claude files.
- Production site: CLAUDE.md indicates Sakura rental hosting and GitHub Pages preview at /SONARIA-Website; production domain not established. Public live pages, main catalog data, page-specific PDF links, and latest Claude publication changes NOT verified in this run. Do not infer absence or publication. Main's queue.json is absent (404), whereas the working PR has it.
- Caution: CLAUDE.md contains a 2026-11-28 policy sentence about pending editions being visible, but this acquisition task explicitly forbids publication and approval; no publishing actions undertaken.

## K.499 (String Quartet No.20 in D major, Hoffmeister)
- IMSLP verified page: https://imslp.org/wiki/String_Quartet_No.20_K.499_%28Mozart%2C_Wolfgang_Amadeus%29
- Original instrumentation: violin I, violin II, viola, cello; 4 movements.
- Historical score: #64144 (also #01800 scan), Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV Bd.2 No.20; editorial collective of Serie XIV (individual editor unspecified). Historic complete score listing, 20 pp. Good bibliographic baseline; PDF not inspected.
- Matching-publisher parts: #422970 violin I, #422971 violin II, #422972 viola, #422973 cello; Breitkopf & Härtel 1882 plate W.A.M.499, IMSLP metadata only. Whether exact printing/engraving matches score #64144 needs PDF comparison.
- Alternative historical parts: T. Monzani, London, circa 1798 (date uncertain), #248838 / #248839 / #248840 / #248841 respectively; different edition from Breitkopf score. Editor not identified.
- Alternative critical score: Bärenreiter, Neue Mozart-Ausgabe, 1961, Ludwig Finscher, #484899; 34 pp; scholarly edition, not automatically cleared for Japan republication. Front matter #484898 is separate and not an acceptable substitute for music score.
- Reliability: historical publisher provenance and critical editorial attribution identifiable from IMSLP; actual pages, movements, legibility, score/part compatibility, Japanese rights and scan rights UNVERIFIED.

## K.575 (String Quartet No.21 in D major, Prussian No.1)
- IMSLP verified page: https://imslp.org/wiki/String_Quartet_No.21_K.575_%28Mozart%2C_Wolfgang_Amadeus%29
- Original instrumentation: violin I, violin II, viola, cello; 4 movements.
- Historical score: #64145 (also #01801 scan), Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV Bd.2 No.21, editorial collective (individual editor unspecified), 16 pp. Historical source; PDF not inspected.
- Peters parts: #01886 violin I, #01887 violin II, #01888 viola, #01889 cello; C.F. Peters, ca.1882, editors Andreas Moser and Hugo Becker, Quartette Band 1 No.8. These are DIFFERENT EDITION from Breitkopf score, not a verified matched set.
- Alternative historic score: Johann André, Offenbach, ca.1824, #428118 (26 pp), editor unspecified.
- Critical score: Bärenreiter NMA 1961, Ludwig Finscher, #484900 (28 pp); #484901 is explicitly a fragment, NOT a complete score. Rights and PDF contents not approved.
- Reliability: historical publisher and editor metadata present, but score/parts mismatch and PDF integrity remain unverified.

## Actions and follow-up
- New work/edition queue entries: 0 (both works already in queue). Existing works researched: 2. Historical score files identified: 2 principal (#64144, #64145), plus alternate scans/editions. Four instrument-specific parts identified per work (8 principal IDs). Additional alternative part set for K.499 (4 IDs).
- Missing checks: full PDF completeness, same-edition score/parts comparison, site/main catalog and PDF reference reconciliation, file SHA-256 duplicate check, Japanese redistribution rights, publication permission.
- Next: resolve main catalog path and production URL, check K.458–K.575 statuses against live/main, then audit K.589/K.590 without duplicate queue entries. Preserve queue cursor until reconciled.
- No PDFs downloaded; no rights approval; no public deployment; no main push.
