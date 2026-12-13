# Mozart violin sonatas K.6–K.7: source inventory and reconciliation (2026-12-05 06:18 JST)

## Safety and repository baseline
- Branch: `coordination/gpt-claude-score-queue`; PR #10 was OPEN and not merged when checked. Existing queue blob SHA: `c042a4696cfcf5638223b4649c62d043a4fdd5e2`.
- Read CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md and queue.json from this branch. The queue has 196 items. Cursor still identifies K.590 as the last quartet and Mozart violin sonatas as the next stage.
- Existing records (do not duplicate): [{"id":"mozart-violin-sonata-k6-breitkopf-1879","opus":"K.6","status":"research_needed","existing_edition":"Breitkopf & Härtel"},{"id":"mozart-violin-sonata-k7-breitkopf-1879","opus":"K.7","status":"research_needed","existing_edition":"Breitkopf & Härtel"}].
- GitHub main score catalogue / deployed production website: **not independently resolved or fully fetched in this run**. GitHub code search for K.6 and score-catalog returned no results, which is NOT proof of absence. Published/registered status remains unknown. No main-to-PR catalogue difference or Claude additions/deletions is asserted.

## Source findings (IMSLP metadata only; no PDFs obtained)
### K.6, C major, violin and piano, four movements
- Work: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.6_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, Mozarts Werke Serie XVIII, Bd.1 No.1, plate W.A.M.6. Series editors Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee; exact editor of individual sonata unspecified. Complete score IMSLP #57710, violin part #57711; the score contains keyboard part. Same-edition pairing indicated by the source grouping, but actual pages and movements unverified.
- DALTORPS (Brian Cohn), 2009, after Breitkopf 1879: complete score #29017, violin part #29018, CC BY 3.0 shown. Distinct modern re-typesetting; do not conflate with original Breitkopf scans.
- First-edition Paris Mme Vendome [1764], complete parts #427829; verify whether keyboard and violin are both present before using.
- NMA / Bärenreiter, Eduard Reeser, modern critical edition: score #467399 and violin #467401; restricted jurisdiction/edition-rights assessment needed. Not an automatically acceptable substitute.

### K.7, D major, violin and piano, three movements
- Work: https://imslp.org/wiki/Violin_Sonata_in_D_major%2C_K.7_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, Mozarts Werke Serie XVIII, Bd.1 No.2, plate W.A.M.7. Series editors as above; individual editor not specified. Complete score #57712, violin part #57713. Same-edition metadata grouping; PDF uninspected.
- DALTORPS (Brian Cohn), 2009, after Breitkopf: complete score #30907 and violin part #30908; CC BY 3.0 shown. Distinct edition, inspect before selection.
- Neue Mozart-Ausgabe, Bärenreiter 1964, editor Eduard Reeser: score #467402, violin #467403, alternative DME score #421876. Modern critical edition; rights not approved.
- RSB 2011/2012: score #110589, piano part #259692, violin part #259693. Mixed file upload dates; confirm consistent edition, movements, and rights before treating as one set.

## Audit decisions
- 2 existing works reviewed; 0 new works inserted; 0 existing records destructively overwritten. Four principal Breitkopf/DALTORPS edition pairs identified plus alternatives. Existing queue cursor **not advanced** because live-site/main inventory and exact duplicate edition/PDF checks remain incomplete.
- Both works need keyboard material and violin part; a score including keyboard may satisfy the keyboard requirement, but a standalone violin part alone does not.
- Source URLs and IMSLP identifiers are metadata-level evidence only; publisher/editor attribution, movement completeness, scan legibility, score-part correspondence, SHA-256 duplicate checks, Japanese republication rights and modern edition rights remain unapproved or unverified.
- No PDF download, rights approval, public deployment, main push, or catalogue deletion performed.

## Next
Resolve the authoritative production URL from deployment config and inspect main's Work/Edition/ScoreAsset records and live pages/PDF references. Reconcile K.6–K.7 against aliases and file hashes, then update the existing queue and advance cursor safely before proceeding to K.8.
