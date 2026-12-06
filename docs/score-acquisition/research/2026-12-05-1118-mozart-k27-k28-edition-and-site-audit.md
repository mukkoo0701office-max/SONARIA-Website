# Mozart violin sonatas K.27–K.28: source and catalog audit (2026-12-05 11:18 JST)

## Scope and safeguards
Metadata research only. No PDF retrieval, rights approval, publication, deletion, or main push. Both works already exist in queue.json (196 items at read; queue blob c042a4696cfcf5638223b4649c62d043a4fdd5e2); do not create duplicate work candidates. Cursor still says K.590 / Mozart string quartet, despite subsequent independent research notes; cursor not advanced without reconciliation.

## K.27, G major, Op.4 No.2, violin and piano
Source: https://imslp.org/wiki/Violin_Sonata_in_G_major%2C_K.27_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII Bd.1 No.12, plate W.A.M.27. Complete score IMSLP #62267 (6 pp); violin part #62268 (2 pp). Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; exact individual editor unspecified. Historical edition, publisher and matching part listing verified on IMSLP page; PDF integrity, note quality, and edition match by page inspection unverified.
- Alternate score #467413 and violin part #467414, EU-labelled scans. Relationship to Breitkopf edition and country restrictions unverified; do not mix by assumption.
- Bärenreiter Neue Mozart-Ausgabe, volume 1 (1964), editor Eduard Reeser, includes K.27 pp.40–44; independent file and violin-part mapping not verified. Source: https://imslp.org/wiki/Mozart%2C_Neue_Mozart-Ausgabe
- Missing verification: actual piano score completeness, both movements, exact edition identity, PDF hashes, Japan redistribution rights. IMSLP PD tag does not approve SONARIA redistribution.

## K.28, C major, Op.4 No.3, violin and piano
Source: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.28_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII Bd.1 No.13, plate W.A.M.28. Complete score #62269 (6 pp), violin part #62270 (2 pp). Same five series editors; individual editor unspecified. Historical edition; metadata verified, actual PDF and two-movement coverage unverified.
- Alternate score #467416 and violin part #467417, EU-labelled scans. Same-edition match with Breitkopf files not established.
- Bärenreiter Neue Mozart-Ausgabe, 1964, editor Eduard Reeser, complete score #422012 (5 pp), no matching violin part identified. IMSLP notes differing first-movement tempo indication (early edition Allegro maestoso vs Breitkopf Allegro moderato), so editorial variants require review. Country-specific reuse rights unknown.
- Missing verification: original-source tempo, score/part matching, all pages, quality, hashes, Japan redistribution rights.

## Repository and public-site reconciliation
Read branch `coordination/gpt-claude-score-queue` docs: CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md, queue.json; read catalog at main and branch.
- main catalog: frontend/src/data/scores/catalog.json blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b; 203 works. PR branch catalog blob df20cbef1ccde3abdba50049318622dfdf6be761; 156 works. No matching K.26/K.27/K.28 string found in parsed work objects; this does NOT establish absence because aliases, alternative identifiers, edition references and PDF hashes were not exhaustively compared.
- Branch next.config.ts blob 3e203c0434541f984fef367bfa9dce69bf5fa1c5: production NEXT_PUBLIC_SITE_URL default blank; preview basePath /SONARIA-Website. Preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible at check; canonical production URL not established. Live score pages and PDF links unverified. Do not infer published/unpublished.
- PR #10 https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 was open on 2026-12-05. No existing queue items, rights flags, publication statuses or cursor modified.

## Next
Reconcile K.6–K.28 independent research with queue records after current Claude edits; verify work/edition/asset identity against main, PR and accessible deployed site; then continue K.29. Keep rights_status unknown and set_completeness unverified until actual checks.
