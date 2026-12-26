# 2026-12-03 07:19 JST — Mozart K.458 / K.464 source metadata reconciliation

## Scope and snapshots
- Main: CLAUDE.md, docs/workflow.md, frontend/next.config.ts fetched on 2026-12-03 JST. Main snapshot PR base SHA `2305de2053711364e525adf88c70c3e8f7f50af3` (PR metadata; main may have moved independently).
- Work PR #10: `coordination/gpt-claude-score-queue`, head SHA before write `319355f42e72ad4b6ccfe9cfc4d395ce52dd7b76`. README and queue.json fetched. Queue contains 196 items; cursor Mozart/string_quartet, next K.458. Existing K.458, K.464, K.465 entries: avoid duplicate work candidates.
- Live GitHub Pages probe: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible via retrieval tool on 2026-12-03. Production domain not established from frontend/next.config.ts (NEXT_PUBLIC_SITE_URL default empty). No claims about published inventory.
- Site catalog/PDF links: not fully reconciled against latest main or live deployment. No Claude publication/change inference.

## Direct IMSLP evidence (metadata only, no PDF fetched)
Sources:
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29

### K.458 (string quartet: violin I, violin II, viola, cello)
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, editorial collective (individual editor not specified): complete score IMSLP #64140, 16pp, metadata says monochrome conversion. Historical printed edition, promising candidate for comparison, not quality-approved.
- A. Payne's Musikverlag, undated: score #178854, 36pp. Separate historical score edition; do not call it Bärenreiter.
- Bärenreiter-Verlag / Ludwig Finscher, Neue Mozart-Ausgabe 1962: score #482550, 28pp; #482551 is **fragment**, not complete score. Scholarly edition but Japan redistribution and protected editorial additions require separate examination.
- Artaria & Co., Vienna c.1785, plate 59: violin I #33157, violin II #33158, viola #33159, cello #33160. IMSLP explicitly groups as first-edition parts. No same-edition full score identified.
- C.F. Peters, Moser/Becker, c.1882: violin I #01870, violin II #01871, viola #01872, cello #01873. No same-edition full score identified.
- Gory, 2010, CC BY 3.0 per IMSLP: score #53458, violin I #53459, violin II #53460, viola #53461, cello #53462. Same publisher metadata, but page-by-page completeness and licence obligations not checked.
- Correction: #482550 is **Bärenreiter/Finscher**, NOT Gory. #53458 is Gory. Prior summaries sometimes confused the grouping.

### K.464 (same quartet instrumentation)
- Breitkopf & Härtel 1882, Mozarts Werke Serie XIV: score #64141, 18pp, historical edition.
- Bärenreiter / Finscher, Neue Mozart-Ausgabe 1962: score #482555, 34pp; rights need review.
- Artaria & Co., Vienna 1785, plate 59: first-edition violin I #33165, violin II #33166, viola #33167, cello #33168. IMSLP **explicitly attributes these four to Artaria**, resolving earlier uncertainty.
- C.F. Peters / Andreas Moser and Hugo Becker, c.1882, plate 6686: violin I #01874, violin II #01875, viola #01876, cello #01877. All four IDs directly listed.
- Gory 2010, CC BY 3.0 per IMSLP: score #53463, violin I #53464, violin II #53465, viola #53466, cello #53467.
- No same-edition full score identified for the Artaria/Peters sets; do not conflate these parts with Breitkopf or Bärenreiter scores.

## Reconciliation and safeguards
- Existing queue work entries: K.458 and K.464 already present; **0 new work candidates**. This is an evidence correction/enrichment note only; queue cursor remains K.458 until verified site/main/PR work-and-edition reconciliation.
- Identified in this pass: 2 existing works re-audited, 7 score IDs (K.458: #64140, #178854, #482550, #53458; K.464: #64141, #482555, #53463), 24 part IDs (three four-part sets for each work), all **IMSLP metadata only**. Full score/part edition match and physical PDF completeness unverified.
- Distinguish **publisher reputation** from **file quality**, and IMSLP country-specific rights tags from authorization to republish in Japan.
- Outstanding: locate actual main work/edition/asset catalog and site PDF references; compare against PR queue and live site; resolve publication state without inference; check each part and all movements via Claude's separate authorized workflow.
- No PDFs downloaded; no rights status or approval changed; no deployment or main push. README/CLAUDE.md policy discrepancy noted: stricter research-only no-publish rule applied.
