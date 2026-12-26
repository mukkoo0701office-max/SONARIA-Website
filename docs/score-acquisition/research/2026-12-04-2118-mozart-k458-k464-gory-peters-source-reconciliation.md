# Mozart K.458 / K.464 — edition and catalog reconciliation (2026-12-04 21:18 JST)

Status: research only. No PDF downloaded, rights approved, quality certified, or work published.

## Source and repository snapshots
- IMSLP K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus) (page checked 2026-12-04 21:18 JST)
- IMSLP K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus) (page checked 2026-12-04 21:18 JST)
- GitHub main catalog frontend/src/data/scores/catalog.json blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b; 203 works, K.465 catalog entry with four old-site PDF references, no K.458/K.464 catalog matches by K-number.
- GitHub collection branch catalog blob df20cbef1ccde3abdba50049318622dfdf6be761; 156 works, same K.465 work entry.
- Collection queue blob 9bc90127df16664f3bdf50acd22d1fceef83931c; 196 entries; cursor Mozart/string_quartet, next K.458. Existing K.458 and K.464 Breitkopf records and K.465 record already present. No new Work entries to avoid duplication.
- Public production website: NOT VERIFIED. frontend/next.config.ts has NEXT_PUBLIC_SITE_URL default empty; deployment hostname not confirmed. Public site vs main differences cannot be inferred. Site PDF references and real live pages not tested.
- PR #10 open/merged state: NOT VERIFIED via available PR metadata endpoint; collection branch exists and is readable. Do not infer open status from branch existence.

## Editions: primary IMSLP metadata, no PDF inspection
Both are original string quartets for violin I, violin II, viola and cello, four movements.

| Work | Edition, publisher / editor | Score IMSLP # | Violin I | Violin II | Viola | Cello | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K.458 | Gory (2010), editor/publisher Gory, CC BY 3.0 listed | 53458 | 53459 | 53460 | 53461 | 53462 | same publisher/editor metadata, completeness unverified |
| K.464 | Gory (2010), editor/publisher Gory, CC BY 3.0 listed | 53463 | 53464 | 53465 | 53466 | 53467 | same publisher/editor metadata, completeness unverified |
| K.458 | C.F. Peters (ca.1882), editors Andreas Moser and Hugo Becker | not identified | 01870 | 01871 | 01872 | 01873 | four parts listed; matching score unidentified |
| K.464 | C.F. Peters (ca.1882), editors Andreas Moser and Hugo Becker | not identified | 01874 | 01875 | 01876 | 01877 | four parts listed; matching score unidentified |
| K.458 | Breitkopf & Härtel (1882), Mozarts Werke Series XIV editors, individual attribution unspecified | 64140 | unknown | unknown | unknown | unknown | complete score listed; same-edition parts not found |
| K.464 | Breitkopf & Härtel (1882), Mozarts Werke Series XIV editors, individual attribution unspecified | 64141 | unknown | unknown | unknown | unknown | complete score listed; same-edition parts not found |

Additional source alternatives: K.458 autograph #805769; Johann André (1824) score #428115; Artaria first-edition parts #33157-33160. K.464 autograph #838480; Johann André (1824) score #428116; Artaria parts #33165-33168; Bärenreiter/Finscher (1962) score #482555. K.458 Bärenreiter/Finscher #482550. None is automatically interchangeable with a different publisher's parts. K.458 Rick Henry score #438310 and parts #438311-438314 carry CC BY-NC-SA 4.0 per IMSLP; commercial reuse must not be presumed.

## Evaluation and next steps
- Gory score/part pairs: **same-edition metadata indicated**, NOT complete_verified; PDF content, movement coverage, legibility, editorial quality, score-to-part alignment, credit requirements, original source/license provenance and Japan redistribution rights all pending. Modern typeset is not automatically preferable to established historical editions.
- Peters parts: four instrument-specific files identified for each work; PDF content and movement coverage unchecked; score missing for same edition.
- Breitkopf: historic 1882 complete scores listed; editor collective only, no same-edition part set confirmed.
- K.465 exists in main and PR catalog as old-site assets; Work-level duplication confirmed, Edition/PDF SHA duplication with queued K.465 not verified. Do not add K.465 as new Work.
- Main and branch catalog count gap 47 works; do not attribute to Claude without commit-level comparison. Live production status and published PDFs unknown.
- Existing queue entries remain unchanged due to concurrent-edit risk; next safe action is an optimistic-SHA update of existing K.458/K.464 entries with edition-specific inventory, retaining the current primary Breitkopf edition, or distinct Gory edition candidates after checking schema and duplicates. Do not move cursor until actual queue update and audit completion.
- Rights_status stays unknown, candidate/research_needed stays unchanged; no download, deployment or main push.
