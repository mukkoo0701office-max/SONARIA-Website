# Mozart K.464: first-edition attribution and edition-level audit (2026-12-03 05:23 JST)

## Sources and repository snapshots
- IMSLP work page: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29 (source listing checked 2026-12-03 JST)
- Comparison K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- main: `2305de2053711364e525adf88c70c3e8f7f50af3` (PR base snapshot, NOT necessarily current main head; CLAUDE.md, docs/workflow.md and frontend/next.config.ts separately fetched from main)
- working PR #10: `01ffca960143f0b781d7538321ee328d1e998194` at initial inspection; branch `coordination/gpt-claude-score-queue`; https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10
- queue.json blob SHA at read: `3d321923ef5dc499fa70bdc2290999cb30dab8ce`; cursor Mozart/string_quartet, next K.458. Do not advance without work/edition/site reconciliation.
- Public preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible via web retrieval on this run. Production domain not established: NEXT_PUBLIC_SITE_URL defaults to empty in frontend/next.config.ts. This is NOT proof that the site or assets are absent.
- Search of GitHub default-branch code index for `catalog.json`, `K.458`, and `NEXT_PUBLIC_SITE_URL` returned no matches; code index search alone does not establish catalog absence. Full current main catalog, all PDF references, and PR catalog were not reconciled. Published status unknown.

## Verified IMSLP listing metadata: Mozart String Quartet No.18 A major K.464
Original instrumentation: violin I, violin II, viola, cello. Four movements per IMSLP work description.

| Source/edition | Complete score | Vn I | Vn II | Viola | Cello | Publisher/editor and interpretation |
|---|---|---|---|---|---|---|
| First edition (parts) | not identified for same edition | #33165 | #33166 | #33167 | #33168 | Vienna: Artaria & Co., n.d. [1785], plate 59; IMSLP labels 'First edition'. Previously described as publisher unknown: **correct this metadata attribution**. |
| Peters/Moser-Becker (parts) | not identified for same edition | #01874 | #01875 | #01876 | #01877 | Leipzig: C.F. Peters No.16, ca.1882, plate 6686; editors Andreas Moser and Hugo Becker |
| Gory (typeset) | #53463 | #53464 | #53465 | #53466 | #53467 | Gory, 2010, CC BY 3.0 as labeled by IMSLP; metadata-level score and four-part set |
| Breitkopf & Härtel historical score | #64141 | unknown | unknown | unknown | unknown | Leipzig 1882, Mozarts Werke Serie XIV, editorial group (individual editor unspecified); 600dpi monochrome conversion listed |
| Bärenreiter scholarly score | #482555 | unknown | unknown | unknown | unknown | Neue Mozart-Ausgabe, Ludwig Finscher, 1962; scholarly/urtext; edition-specific legal review required |
| Johann André historical score | #428116 | unknown | unknown | unknown | unknown | Offenbach 1824, plate 4785 |
| Mozart autograph | #838480 | n/a | n/a | n/a | n/a | Manuscript dated 1785, reference only |

All file numbers are IMSLP listing identifiers, not PDF downloads or verified assets. Do not pair historical scores with different-edition parts as if identical. Artaria part scans are metadata-identified but have **no confirmed same-edition score**. Gory score and four parts appear as one editor's set on the page, but no PDF inspection confirms page completeness or matching notation. A scholarly label is not automatic permission for Japanese redistribution.

## K.458 comparison for metadata continuity
Artaria first-edition parts #33157–#33160 (Vienna ca.1785 plate 59), Peters/Moser-Becker parts #01870–#01873, Gory score #53458 and parts #53459–#53462. Historical Breitkopf & Härtel score #64140; Bärenreiter/Finscher score #482550; A. Payne's Musikverlag score #178854. These are **separate editions**; do not merge. K.458 is already in the candidate research stream, so no duplicate item created.

## Queue and site disposition
- New work candidates: **0**. Existing K.458 and K.464 research only; avoid duplicating existing queue items.
- Newly clarified K.464 Artaria four-part publisher attribution: **4 part identifiers**.
- Historical scores explicitly identified for K.464: **4** (#64141, #482555, #428116, #838480), plus Gory #53463.
- Candidate status: research_needed / edition metadata only; all PDF contents, complete movements, image quality, exact edition matches, Japanese redistribution rights and website inclusion remain **unverified**.
- queue.json deliberately unchanged to avoid overwriting Claude edits and unverified site inventory; cursor remains K.458.
- Follow-up: locate authoritative main Work/Edition/ScoreAsset catalog and deploy URL, compare live vs main vs PR at asset level, then safely update existing K.464 record using current blob SHA. No rights status or publication changes.

No PDF fetched, rights approval issued, or deployment performed.
