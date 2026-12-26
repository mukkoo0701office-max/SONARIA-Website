# SONARIA IMSLP candidate audit — 2026-12-04 12:18 JST

## Scope and boundaries
Candidate research only. No PDFs downloaded, no rights approval, no quality approval, no public deployment. Existing PR #10 and its branch reused; main untouched. Reference documents: CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md and queue.json on the working branch. Research cursor remains Mozart/string_quartet, next K.458. No new candidate record, because both works already exist in queue.

## K.458 — String Quartet No.17, B-flat major (2 violins, viola, cello)
Primary IMSLP page: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Mozarts Werke, 1882: complete score #64140; individual editor not firmly attributed; the matching Breitkopf parts have NOT been identified.
- C.F. Peters, Quartette Band 1 No.4, plate 6686, ca.1882, editors Andreas Moser and Hugo Becker: Violin I #01870 (8 pp), Violin II #01871 (7 pp), Viola #01872 (6 pp), Cello #01873 (6 pp). Four distinct part IDs confirmed in IMSLP listing. These are NOT Breitkopf parts.
- Artaria first edition, Vienna ca.1785, plate 59: an additional historical parts set appears in IMSLP; do not infer PDF quality or compatibility with Breitkopf.
- Johann/Jean André, 1824: score #428115, an alternative historical edition.
- Editor reliability: identifiable historic publishing series and named Peters editors, but editorial variants and scan quality are uninspected. IMSLP listing is metadata evidence only.

## K.464 — String Quartet No.18, A major (2 violins, viola, cello)
Primary IMSLP page: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Mozarts Werke Serie XIV, 1882, plate W.A.M.464: score #64141 (18 pp), series editors listed, individual attribution uncertain; matching Breitkopf parts not identified.
- C.F. Peters, Quartette Band 1 No.5, plate 6686, ca.1882, editors Andreas Moser and Hugo Becker: Violin I #01874 (9 pp), Violin II #01875 (8 pp), Viola #01876 (8 pp), Cello #01877 (8 pp).
- Artaria first edition, Vienna 1785, plate 59: independent parts set (e.g. cello #33168); not interchangeable as a verified same-edition set with Breitkopf.
- Johann André, 1824: score #428116, independent historical edition.
- Reliability: historic edition metadata identifiable; score/parts edition mismatch remains. No PDF page inspection.

## Three-way catalog/queue reconciliation
Checked at 2026-12-04 12:18 JST (metadata and repository reads; live site not verified):
- GitHub main: frontend/src/data/scores/catalog.json, blob SHA 4cd09cd46263fbaaf53282aadfb22151c0821d2b; 203 work records.
- PR #10 branch: same catalog path, blob SHA df20cbef1ccde3abdba50049318622dfdf6be761; 156 work records.
- PR branch queue.json: blob SHA 9bc90127df16664f3bdf50acd22d1fceef83931c; 196 candidates; cursor still before K.458.
- Queue contains K.458, K.464, K.465, so do not add duplicate candidate records.
- Main and PR catalogs contain K.465 under id mozart-string-quartet-dissonance, K catalog value 465; four assets violin1, violin2, viola, cello. This is a WORK-level overlap with the queue K.465 candidate; edition/PDF equivalence cannot be established from metadata. Do not claim it is uncollected.
- No matching K.458/K.464 catalog K-number entry found by structured composer+catalog check. Alias/title/other registration paths and live publishing remain unverified.
- Main vs PR catalog counts differ; these are different snapshots and must not be conflated. Full changed-work and asset SHA diff remains pending.

## Production website check
Repository instructions identify Sakura hosting as production and GitHub Pages as preview; no verified canonical Sakura production URL was established in this audit. No live score list/detail/PDF checks completed. Mark LIVE SITE RECONCILIATION INCOMPLETE; do not infer published/unpublished status from GitHub catalogs.

## Next actions
1. Re-fetch queue.json latest blob SHA and safely enrich existing K.458 and K.464 records with Peters four-part IDs as ALTERNATE edition metadata, not as Breitkopf same-edition parts; avoid destructive replacement of Claude's work.
2. Identify a same-edition score for Peters parts, or retain explicit edition mismatch; inspect PDFs only in Claude's separately authorized workflow.
3. Establish canonical production URL from deployment configuration; compare published score pages, per-part URLs and asset hashes with latest main and PR.
4. Verify rights separately for Japan and other territories; no approval, download, or publication in this audit.
