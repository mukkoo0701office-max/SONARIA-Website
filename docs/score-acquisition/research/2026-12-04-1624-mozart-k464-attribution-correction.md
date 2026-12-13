# Mozart K.464 attribution correction and catalog audit — 2026-12-04 16:24 JST

## Critical correction to previous 15:23 report
IMSLP #482555 is **NOT Gory**. It is **Bärenreiter-Verlag, Kassel (1962), Neue Mozart-Ausgabe, Ludwig Finscher (editor), plate BA 4530**, 34-page complete score. The prior report claiming #482555 was Gory is false and must not be propagated to the queue. Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)

Gory's score for K.464 is **#53463** (2010; editor Gory, CC BY 3.0 stated on IMSLP), with parts #53464–#53467 as listed on IMSLP. These are separate from Bärenreiter #482555 and Breitkopf #64141. IMSLP CC license labeling does not constitute SONARIA's Japanese redistribution approval.

## Verified source listing (metadata only; no PDF retrieved)
- K.458: Breitkopf & Härtel (1882) score #64140; C.F. Peters, Moser/Becker, ca.1882, individual parts Vn I #01870, Vn II #01871, Va #01872, Vc #01873. Source: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- K.464: Breitkopf & Härtel (1882) score #64141; Bärenreiter/Finscher (1962) score #482555; Gory (2010) score #53463 and parts #53464–#53467; Artaria (1785) parts #33165–#33168; C.F. Peters, Moser/Becker, ca.1882, parts #01874–#01877. Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)
- Both works: string quartet (2 violins, viola, cello). Different publisher editions are not interchangeable as a verified matched set.
- Quality of PDF contents, missing movements/pages, same-edition compatibility and Japanese reuse rights: **unverified**. No approval.

## Queue and catalog comparison
- queue.json: 196 entries; cursor Mozart/string_quartet, K.428 audited; next K.458. Both K.458 and K.464 already have Breitkopf candidate records, so do not add duplicate works.
- Main catalog: 203 works; PR branch catalog: 156 works, as fetched 2026-12-04 16:24 JST. K.465 appears in main catalog; edition/PDF hash match against candidate not established. The counts alone do not establish publication changes.
- Existing queue K.464 edition_comparison incorrectly attributes #482555 to Bärenreiter? That attribution is **correct**; retain it. Previous narrative correction should be reversed.
- Main and PR catalog were read separately; production domain cannot be established from frontend/next.config.ts (NEXT_PUBLIC_SITE_URL defaults to empty). Live site list, detail pages, and PDF links were not verified. No live publication conclusion.

## Next actions
1. Reconcile this correction with earlier research notes and avoid reintroducing the false Gory attribution.
2. Match candidate work and edition identifiers with main catalog assets by normalized work IDs, publisher, plate, and SHA-256 before modifying status.
3. Locate confirmed production URL via deployment settings, then compare live listings and asset URLs.
4. Continue queue cursor K.458 after verified same-edition set checks. No PDF download, rights changes, publishing, main push, or cursor advancement in this audit.
