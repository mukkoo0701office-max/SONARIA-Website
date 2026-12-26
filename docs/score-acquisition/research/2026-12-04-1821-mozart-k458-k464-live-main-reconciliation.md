# SONARIA score candidate audit — 2026-12-04 18:21 JST

## Scope and safeguards
Metadata-only review. No PDFs downloaded, rights changed, files published or main pushed. Existing PR #10 was found by an open-state GitHub PR search; branch `coordination/gpt-claude-score-queue` reused. This is an independent audit record; `queue.json` and its cursor were not overwritten while Claude may edit them.

## Sources and current snapshots
- Main catalog: `frontend/src/data/scores/catalog.json`, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, 203 works.
- Collection branch catalog: same path, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`, 156 works.
- Collection branch queue: `docs/score-acquisition/queue.json`, blob SHA `9bc90127df16664f3bdf50acd22d1fceef83931c`, 196 candidates.
- Cursor: Mozart / string_quartet / next K.458 (unchanged).
- GitHub main and branch are *not* the deployed site. No canonical production URL is defined in `frontend/next.config.ts`: `NEXT_PUBLIC_SITE_URL` defaults to empty. Preview is `https://mukkoo0701office-max.github.io/SONARIA-Website/`, but live listing/detail/PDF responses were not verified this run. Published/unpublished status must remain unknown.

## Edition metadata, independent IMSLP page review
Sources:
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)

Both are for two violins, viola and cello, four movements each.

| Work | File ID | Type | Publisher/editor | Assessment |
|---|---|---|---|---|
| K.458 | #64140 | complete score | Breitkopf & Härtel, 1882, Mozarts Werke Serie XIV editors (individual attribution not specified), plate W.A.M. 458 | Historical published score; PDF and same-edition parts unverified |
| K.458 | #428115 | complete score | Johann André, c.1824, plate 4783; editor not stated | Historical alternate; PDF unverified |
| K.458 | #01797 | complete score | Feldmahler-hosted scan; publisher/editor not established in listing | Attribution uncertain; PDF unverified |
| K.458 | #805769 | autograph score | Mozart manuscript, 1784 | Manuscript reference; readability and completeness unverified |
| K.464 | #64141 | complete score | Breitkopf & Härtel, 1882, Mozarts Werke Serie XIV editors (individual attribution not specified), plate W.A.M. 464 | Historical published score; PDF and same-edition parts unverified |
| K.464 | #428116 | complete score | Johann André, c.1824, plate 4785; editor not stated | Historical alternate; PDF unverified |
| K.464 | #01798 | complete score | Feldmahler-hosted scan; publisher/editor not established in listing | Attribution uncertain; PDF unverified |
| K.464 | #838480 | autograph score | Mozart manuscript, 1785 | Manuscript reference; PDF unverified |
| K.464 | #482555 | complete score | Bärenreiter, 1962, Ludwig Finscher, plate BA 4530 | Scholarly edition, **not Gory**; Japan republication rights unverified |

The previously identified Peters/Moser–Becker separate parts K.458 #01870–01873 and K.464 #01874–01877 are different editions from the Breitkopf scores. Do not copy these into Breitkopf's same-edition `part_inventory` or call them a complete matching set without an edition-specific record. IMSLP listing was not independently rechecked for these eight IDs in this run.

## Catalog and duplication
- Main catalog: K.465 `mozart-string-quartet-dissonance`, catalog K.465, assets violin1/violin2/viola/cello.
- Collection branch catalog: same K.465 entry and four parts. Work-level duplicate of existing queue candidate, **not** proof of identical edition or PDF.
- K.458/K.464: neither found as a Mozart quartet work in either parsed catalog snapshot. This does **not** establish nonpublication on the live site, or exclude aliases outside the identified work set.
- Main has 47 more work records than the collection branch. No causal attribution to Claude without commit diff and edition/asset comparison.
- No new candidate added: K.458, K.464 and K.465 already exist in queue.

## Next safe action
Recheck IMSLP individual part listings, compare their publisher/editor/plate with scores, inspect catalog edition IDs and SHA-256 metadata (without downloading PDFs), then add new evidence to existing queue records with fresh blob SHA and conflict-aware merge. Keep cursor at K.458 until the current work is fully audited. Live production reconciliation is **incomplete**, not a negative publication finding. All rights and PDF quality remain unapproved/unverified.
