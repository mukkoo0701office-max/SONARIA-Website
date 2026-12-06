# Mozart K.458: edition alternatives and publication-state audit — 2026-12-03 15:24 JST

## Scope and provenance
- Main: `CLAUDE.md` blob 23c048a84077d05ca19a8d48b8d9f5a0ba51d684; `docs/workflow.md` blob 7f310350e1229643ed4eaf14e6ee97982df60937; `frontend/src/data/scores/catalog.json` blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b (203 works per earlier audit; catalog content fetched in this run, full work-level comparison not completed).
- PR #10 open, head `coordination/gpt-claude-score-queue` at 9e24b3a65bb01c2d8175c7c7dee5f3a29986383d at beginning of run.
- Queue blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce; 196 candidates; cursor Mozart/string_quartet, K.428 audited → K.458. Existing candidate `mozart-string-quartet-no17-k458-breitkopf-1882`. No duplicate added.
- Site: `frontend/next.config.ts` points to GitHub Pages preview with `/SONARIA-Website` basePath and Sakura production with blank basePath; `NEXT_PUBLIC_SITE_URL` defaults empty. Attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; inaccessible from research client. Legacy https://www.mukkoo0701music.jp/ accessible but not proof of new SONARIA deployment. Production URL unestablished. **Live score list, detail pages, PDF targets and latest Claude changes not reconciled**. Do not assert absent/present in production.

## K.458 (Mozart String Quartet No.17, B-flat major; 2 violins, viola, cello)
Primary IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV Bd.2 No.17, plate W.A.M.458, **complete score #64140**, 16 pages, 300dpi grayscale converted to 600dpi monochrome. Series editors listed as Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; **specific responsible editor not identified**. This is an established historic edition by source metadata, not PDF quality approval.
- A. Payne's Musikverlag, Leipzig, n.d., plate 34, **complete score #178854**, 36 pages, scanned in Sibley Mirroring Project. Editor unknown; distinguish from Breitkopf edition. This is an alternative edition, not a duplicate file or validated part set.
- Bärenreiter Neue Mozart-Ausgabe, Ludwig Finscher, **complete score #482550**, 28 pages (source identifies the scan; legal status and commentary rights require separate review).
- Existing queue K.458 candidate already represents the work. Do not create a second work candidate. The four part files associated in earlier research with Artaria #33157–#33160 and Peters #01870–#01873 need **edition-group attribution and score/part matching checked at source before promoting**. Gory #53458 score and #53459–#53462 parts previously reported; source attribution and complete four-part coverage should be rechecked.
- No PDF opened, downloaded, verified, or published; no rights decision.

## K.464 next-edition crosscheck (not new candidate)
Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel 1882 score #64141, 18 pages; same Serie XIV collective editors, precise individual editor unknown.
- Bärenreiter / Ludwig Finscher 1962 NMA score #482555, 34 pages, 600dpi scan; scholarly edition rights must be checked separately.
- Gory 2010 score #53463 and parts Vn1 #53464, Vn2 #53465, Va #53466, Vc #53467. IMSLP marks CC BY 3.0, but this alone does not constitute SONARIA's redistribution approval.
- Part scans #33165–#33168 and Peters/Moser-Becker group require careful metadata grouping; do not conflate Artaria first publication of the *work* with attribution of every part scan. No PDF verification.

## Decision and follow-up
- New work candidates: 0. Existing candidates considered: 2. Additional edition alternative identified: K.458 A. Payne #178854 (research-only).
- Queue cursor unchanged pending full edition/asset and live-site reconciliation; no destructive edits to Claude-owned files.
- Required next: retrieve current main catalog full data and PR catalog, compare exact work IDs/edition IDs/PDF SHA and remote URLs; resolve deployed production URL and test it; verify all four K.458 parts on IMSLP, then cautiously update the existing candidate with current blob SHA.
- All statuses research-only, rights unknown, quality unchecked, not approved for publishing.
