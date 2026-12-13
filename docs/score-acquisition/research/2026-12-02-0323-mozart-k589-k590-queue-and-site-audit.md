# SONARIA score acquisition — K.589/K.590 inventory and site reconciliation
Checked: 2026-12-02 03:23 JST (research window; no PDF download)

## Source refs and safeguards
- PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 ; open at read time; head SHA c9d79c00f2c6de94cf3d0011fd2d916f6a22a146
- main: CLAUDE.md blob 419efc25bc357971e7d35d6412e898a36da7c71a; docs/workflow.md blob 7f310350e1229643ed4eaf14e6ee97982df60937
- PR README blob 82a541a49bdbb37590968cdf84f33f00381ea4bd; queue.json blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce (fetch_file returned empty; fetch_blob recovered full 1,067,404 characters)
- queue: 196 items; cursor Mozart/string_quartet, last_work "K.428/421b metadata audited; next K.458". Both K.589 and K.590 already have Breitkopf 1882 research_needed records. No new queue records; do not advance cursor over K.458 without reconciliation.
- This file is research-only; no rights approval, PDF download, publication, or status changes.

## Work / edition / individual part audit (IMSLP listing only)
Both works are original quartets for violin I, violin II, viola, cello; four movements. The listed scans have NOT been opened or verified for page completeness, legibility, matching engraving, or Japanese/overseas redistribution rights.

### Mozart String Quartet No.22 in B-flat major K.589
Work URL: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major%2C_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, Bd.2 No.22, plate W.A.M.589; complete score IMSLP #64148 (16 pp). Series editors listed: Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; exact individual editor unknown. Historical complete-score edition, not PDF quality-verified.
- Bärenreiter-Verlag, Kassel 1961, Neue Mozart-Ausgabe VIII/20, Ludwig Finscher editor, score #484902 (28 pp); separate #484903 is explicitly a **one-page fragment**, not a substitute complete score. Scholarly edition metadata, rights not approved.
- Peters / Moser-Becker individual parts reported in previous audit: violin I #01890, violin II #01891, viola #01892, cello #01893. **Not reverified in this run**; publisher and each ID must be checked against IMSLP page before candidate promotion. They must not be silently paired as the same edition with Breitkopf score.
- Score identified from current listing: #64148, #484902; part inventory for this run: violin I unverified; violin II unverified; viola unverified; cello unverified. set_completeness=unverified; score_part_edition_match=unknown.

### Mozart String Quartet No.23 in F major K.590
Work URL: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, Bd.2 No.23, plate W.A.M.590; complete score #64149 (20 pp). Series editors listed above, exact individual editor unspecified. Historical edition, PDF quality not verified.
- Bärenreiter-Verlag, Kassel 1961, Neue Mozart-Ausgabe VIII/20, Ludwig Finscher editor; complete score #484904 (36 pp). Scholarly/critical edition; jurisdiction-specific rights review required.
- Mozart autograph/holograph manuscript, n.d., complete score #641159 (26 pp), not an engraved performance edition.
- Peters / Moser-Becker individual parts previously reported: violin I #01894, violin II #01895, viola #01896, cello #01897. **Not reverified this run**; must not imply a complete same-edition set.
- Score identified: #64149, #484904, #641159; part inventory for this run: all four unverified; set_completeness=unverified; score_part_edition_match=unknown.

## Cross-source reconciliation (distinct states)
- main frontend/src/data/scores/catalog.json blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b: 203 works. No Mozart K.589 or K.590 catalog identifier found by catalog/id inspection.
- PR branch frontend/src/data/scores/catalog.json blob df20cbef1ccde3abdba50049318622dfdf6be761: 156 works. No Mozart K.589 or K.590 catalog identifier found by catalog/id inspection.
- This is a catalog-level observation only; other data sources and static PDF references were not exhaustively searched. Not proof that the works are unpublished.
- Deployment config main frontend/next.config.ts blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc: Next.js static export; GitHub Pages preview path, production Sakura host domain not specified by this file.
- Preview https://mukkoo0701office-max.github.io/SONARIA-Website/ could not be accessed by the web reader at check time. **Public site reconciliation incomplete**, no live score/edition/PDF or Claude publishing/deletion conclusions.
- Main and branch catalog differ (203 vs 156); do not assume branch catalog is live. Latest work status and PDF assets need dedicated inspection against canonical deployed site.

## Next actions
1. Reconcile queue cursor K.458 and existing K.589/K.590 records against main catalog, PR catalog, and actual production deployment before editing queue statuses.
2. Recheck each historical Peters part ID on IMSLP; locate same-edition score and all four parts or mark cross-edition mismatch explicitly.
3. Continue orderly Mozart quartet backfill; no duplicate candidate for K.589/K.590.
4. Claude to inspect physical PDFs and rights separately; no approval implied by IMSLP public-domain labels.
