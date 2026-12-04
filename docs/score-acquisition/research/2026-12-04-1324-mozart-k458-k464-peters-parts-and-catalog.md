# Mozart K.458 / K.464 — IMSLP part inventory and SONARIA catalog reconciliation
Checked: 2026-12-04 13:24 JST (source web results and GitHub connector reads). Candidate research only; no PDF download, approval, or publication.

## Source metadata
- K.458 (String Quartet No.17 in B-flat major, 2 violins, viola, cello; four movements): https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
  - Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M. 458: score IMSLP #64140, 16 pp. Series editorial group named; individual editor attribution unresolved.
  - C.F. Peters, Leipzig, ca.1882, Quartette Band 1 No.4, plate 6686, editors Andreas Moser and Hugo Becker: Vn I #01870 (8 pp), Vn II #01871 (7 pp), viola #01872 (6 pp), cello #01873 (6 pp). Four distinct part entries verified from IMSLP metadata.
  - Jean/Johann André, Offenbach, ca.1824, plate 4783: score #428115 (29 pp). First-edition Artaria parts and 2010 Gory edition also listed; not matched to Breitkopf.
- K.464 (String Quartet No.18 in A major, 2 violins, viola, cello; four movements): https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
  - Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M. 464: score IMSLP #64141 (18 pp), individual editor attribution unresolved.
  - C.F. Peters, Leipzig, ca.1882, Quartette Band 1 No.5, plate 6686, editors Andreas Moser and Hugo Becker: Vn I #01874 (9 pp), Vn II #01875 (8 pp), viola #01876 (8 pp), cello #01877 (8 pp).
  - Artaria & Co., Vienna, first edition 1785, plate 59: parts #33165–#33168 (source metadata); Johann André, Offenbach, ca.1824, plate 4785: score #428116. Gory 2010 score/parts listed separately.

## Interpretation / reliability
- Historic publisher and plate numbers establish source identification, NOT matching score-to-parts editions. Breitkopf score and Peters parts are DIFFERENT editions; do not label complete matched edition.
- Peters four-part groups have metadata for all four instruments; no PDFs were inspected, so completeness, legibility, movement sequence, and musical accuracy are unverified.
- Gory and modern editions require separate editorial and licensing assessment. IMSLP public-domain labels do not constitute Japanese redistribution approval. Rights unknown; publish not approved.

## Inventory and duplication
- GitHub main catalog `frontend/src/data/scores/catalog.json`: 203 works, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`. No K.458 or K.464 catalog-number match in parsed Mozart string-quartet records; this does not prove absent from production.
- Working branch catalog: 156 works, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`. No K.458 or K.464 match by same method.
- K.465 exists in both catalogs as `mozart-string-quartet-dissonance`, K.465, with four old-site PDF asset references; edition-level identity not checked. Avoid duplicate Work and investigate existing edition before further K.465 candidate action.
- Queue blob SHA at check: `9bc90127df16664f3bdf50acd22d1fceef83931c`, 196 items. K.458 and K.464 candidate IDs already present, so **zero new candidate items**. Cursor remains Mozart/string_quartet, next K.458; no cursor advancement because full reconciliation incomplete.
- README at `docs/score-acquisition/README.md` returned 404 on main in this run; workflow and CLAUDE.md read on main.

## Deployment comparison limitations
- CLAUDE.md specifies Sakura production static hosting and GitHub Pages preview; production URL cannot be reliably determined from the files checked. No production page, detailed score page or live PDF HTTP validation completed. Public-site comparison: INCOMPLETE.
- main vs branch catalog difference: 203 vs 156 works; detailed diff and Claude's individual adds/removals/replacements not verified. Do not infer live publication status from either catalog.
- Follow-up: safely incorporate Peters part identifiers into K.458/K.464 queue entries after a fresh SHA check, identify same-edition score or parts, confirm real production URL and actual site assets, reconcile editions and cursor.
