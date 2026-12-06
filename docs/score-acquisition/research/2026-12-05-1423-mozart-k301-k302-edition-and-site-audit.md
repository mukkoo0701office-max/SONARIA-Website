# SONARIA Mozart K.301 / K.302 edition and deployment audit — 2026-12-05 14:23 JST

## Scope and safety
Candidate research only. No PDFs downloaded, no rights or quality approval, no publication, no main push. Compared CLAUDE.md and docs/workflow.md on main with docs/score-acquisition/README.md and queue.json on PR #10. PR head before writing: 615aa6e234b00f6f8e5918360fe8e9479d1c91d7; base: 2305de2053711364e525adf88c70c3e8f7f50af3. Main and PR are distinct snapshots.

## Queue and cursor
queue.json on PR #10 contains 196 items. Existing records `mozart-violin-sonata-k301-breitkopf-1879` and `mozart-violin-sonata-k302-breitkopf-1879` already contain Breitkopf score/violin metadata; do not create duplicate works or editions. Cursor still says Mozart string_quartet K.590 and is not synchronized with ongoing violin-sonata research. Preserve it pending coordination with Claude. K.296 is also already queued and should be checked for ordering before treating K.301 as next unprocessed work.

## IMSLP source: K.301/293a (G major, violin + piano; 2 movements)
Work page: https://imslp.org/wiki/Violin_Sonata_K.301_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, Mozarts Werke Serie XVIII Bd.2 No.25, plate W.A.M. 301: complete score #63022 (14 pp), separate violin #63023 (4 pp). Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual responsibility unspecified. Metadata indicates monochrome conversion from grayscale; PDF not examined. Same-edition grouping on IMSLP, not independently collated.
- C.F. Peters, Leipzig ca.1887, plate 6952, editor Friedrich Hermann: complete score #90918 (11 pp), violin #91021 (4 pp). IMSLP describes **color scan**: exclude from SONARIA preferred monochrome acquisition until verified otherwise; preserve as edition comparison only.
- C.F. Peters ca.1891, Sonatinen Album No.6, plate 7931, editor Friedrich Hermann: combined score + violin #42373 (20 pp). Actual coverage and black/white quality unverified.
- G. Schirmer 1906, plate 17358, editors Henry Schradieck and Alexander Rihm: combined score + violin #86877 (18 pp). Edition alternative; actual quality unverified.
- Bärenreiter / Neue Mozart-Ausgabe, editor Eduard Reeser: score #467445 and violin #467446, EU-labeled scans. Rights jurisdiction, image reuse and distribution NOT cleared; research reference only.

## IMSLP source: K.302/293b (E-flat major, violin + piano; 2 movements)
Work page: https://imslp.org/wiki/Violin_Sonata_K.302_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, Mozarts Werke Serie XVIII Bd.2 No.26, plate W.A.M. 302: complete score #63025 (12 pp), separate violin #63026 (3 pp). Same series editors, individual editor unspecified. Same-edition metadata only, PDF not inspected.
- C.F. Peters ca.1887, Friedrich Hermann: complete score #90917, violin #91020. Metadata only; inspect scan color, movements and edition alignment before consideration.
- Neue Mozart-Ausgabe, Eduard Reeser, vol.1 pp.78–87, scholarly comparison source; exact file IDs and distribution rights for K.302 not revalidated this run. https://imslp.org/wiki/Neue_Mozart-Ausgabe

## Quality / inventory
For both works, piano material is in the complete score; independent piano part not identified and may not be required. Score and violin files are separately listed but **set completeness remains unverified** until page-by-page inspection. No new item added: both already present in queue. No rights_status, status or cursor changed. Duplicate PDFs and alias matching against deployed inventory remain unresolved. Edition reliability: historical scholarly publication gives provenance, not a guarantee of textual fidelity or legibility; NMA is a critical comparison reference, not automatically distributable.

## Three-way site / repository reconciliation
- main: read CLAUDE.md, docs/workflow.md, frontend/next.config.ts. The configuration says GitHub Pages is a preview at https://mukkoo0701office-max.github.io/SONARIA-Website/ and production is Sakura static hosting with NEXT_PUBLIC_SITE_URL default empty. No definitive production domain established by these reads. No main catalog or PDF asset inventory successfully enumerated in this run.
- PR #10: head 615aa6e234b00f6f8e5918360fe8e9479d1c91d7 at start; queue.json fetched separately (196 candidates). Existing K.301/K.302 items confirmed, not assumed to be deployed.
- public preview: attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; inaccessible from research tool. Site listing, detail pages, PDF references and publication status **not verified**. Do not infer absence or presence from this failure.
- Main GitHub code search for IMSLP IDs #62273 and #63022 returned no results, which is **not** proof of absence; earlier #62273 discrepancy requires independent file-level resolution.
- Claude's changes to public additions/deletions/replacements and Work/Edition/ScoreAsset status cannot be certified without complete main and deployed catalogs. Keep duplication status unknown.

## Next action
Resolve K.296 vs K.301 catalogue ordering, compare existing queue K.6–K.31 research records with main assets, then inspect K.303 or K.302 further. Coordinate queue cursor update only after a fresh SHA and full three-way catalog reconciliation. No PDF acquisition or publication.
