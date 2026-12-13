# SONARIA IMSLP / catalog audit — 2026-12-04 10:17 JST

## Scope and safety
Mozart string quartets K.458 and K.464 (already present in queue; **0 new works**). Primary-source IMSLP metadata only. No PDF downloaded, quality passed, rights approved, or publication performed. All rights remain unknown; set completeness unverified. Work/edition/PDF hash equivalence is not established.

## Source verification (2026-12-04 10:17–10:25 JST)
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
  - Original instrumentation: violin I, violin II, viola, cello; four movements.
  - Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M. 458; complete score **IMSLP #64140**, 16 pp. Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; exact individual editor not specified.
  - Johann/Jean André, Offenbach, circa 1824, plate 4783, complete score **#428115**, 29 pp.
  - Autograph manuscript complete score **#805769** (22 pp); manuscript is not a standard printed part set.
  - Bärenreiter Neue Mozart-Ausgabe / Ludwig Finscher, 1962, score **#482550** (28 pp); modern scholarly edition, independent rights review necessary.
- K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)
  - Original instrumentation: violin I, violin II, viola, cello; four movements.
  - Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M. 464; complete score **#64141**, 18 pp; Series XIV editors as above, no individual attribution.
  - Johann André, Offenbach, circa 1824, plate 4785, complete score **#428116**, 32 pp.
  - Autograph complete score **#838480** (24 pp).
  - Bärenreiter Neue Mozart-Ausgabe / Ludwig Finscher, 1962, score **#482555** (34 pp); modern scholarly edition, independent rights review necessary.
- For both works the same-edition four separate original-instrument parts for the selected Breitkopf score remain **unverified**. Do not combine the Breitkopf score with Peters/Artaria/Gory parts as a matching edition. Prior research mentions K.464 Peters #01874–01877 and Artaria #33165–33168; those numbers were **not reverified in this run** and must remain unconfirmed. K.458 Peters cello file ID likewise remains unknown. Do not label the set complete.
- Relative suitability: historical Breitkopf scores are clear publisher/plate metadata candidates; André is an alternate historical score; NMA/Finscher is a modern critical reference subject to additional rights review; autograph is source comparison, not performance parts. All PDF readability, completeness and score-part matching unverified.

## Repository snapshots / duplicate checks
- main branch commit at check: `a8ad93cb6c2d480defb17a0a292ab0a0b8aa1994` (GitHub branch API; check time 2026-12-04 10:17–10:25 JST). Catalog: `frontend/src/data/scores/catalog.json`, blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, **203 works**. Literal catalog search for `K.458` and `K.464` returned no matches. This is **not** proof of non-publication, as alternate identifiers may exist.
- Working PR #10, branch `coordination/gpt-claude-score-queue`, open, head at check `548a2be4196f5f5e51ac377d2688e78bed3154e2`. PR catalog blob `df20cbef1ccde3abdba50049318622dfdf6be761`, **156 works**; literal K.458/K.464 strings absent. Both K.458 and K.464 are **already present** in `docs/score-acquisition/queue.json`, **196 items**; do not add duplicates.
- Queue cursor: Mozart/string_quartet, last_work `K.428/421b metadata audited; next K.458`. Keep unchanged until original part identification / publication reconciliation is complete.
- Main and PR catalogs differ (203 vs 156); no destructive reconciliation or queue status change. PDF references/hashes and Claude's publication replacements have not been fully compared.
- Production: `frontend/next.config.ts` has `NEXT_PUBLIC_SITE_URL` default empty and describes Sakura static production, GitHub Pages preview base path. The canonical production URL was **not established**. No live published page or PDF was verified. Publication reconciliation **incomplete**, no published/unpublished conclusion.
- GitHub Pages preview expected from config: `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` (inferred preview path, not a confirmed production URL).

## Next actions for Claude / next GPT audit
1. On IMSLP K.458 and K.464 primary pages, identify each violin I/II, viola, cello original-ensemble part with exact ID, publisher/editor and scan group, including K.458 cello; do not confuse with arrangements.
2. Cross-check same-edition score and parts, plate numbers, movement coverage, legibility, copyright/republication permissions in Japan, and PDF SHA; no automatic rights approvals.
3. Resolve official production URL from deploy config, then compare actual public catalog and PDFs with main and PR before updating published status.
4. Retain queue count and cursor unless confirmed findings justify an atomic non-destructive update.
