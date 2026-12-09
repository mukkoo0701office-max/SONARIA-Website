# SONARIA score candidate audit — 2026-12-04 22:16 JST

Status: research only. No PDF download, rights approval, quality approval, publication or main push.

## Sources and inventory snapshots
- IMSLP K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus) (accessed 2026-12-04 ~22:16 JST)
- IMSLP K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus) (same)
- GitHub main catalog: frontend/src/data/scores/catalog.json, blob SHA 4cd09cd46263fbaaf53282aadfb22151c0821d2b; 203 works
- GitHub coordination/gpt-claude-score-queue catalog: same path, blob SHA df20cbef1ccde3abdba50049318622dfdf6be761; 156 works
- Work queue on coordination branch: docs/score-acquisition/queue.json, blob SHA 9bc90127df16664f3bdf50acd22d1fceef83931c; 196 items. Cursor Mozart/string_quartet, K.428 audited; next K.458.
- K.458 and K.464 already have candidate IDs in queue; do not duplicate them. Both catalog snapshots have K.465 (mozart-string-quartet-dissonance) with old-site edition and 4 part asset references; K.458 and K.464 absent by catalog identifier/number comparison. This does NOT establish published-site absence or edition/PDF identity.
- Production site URL remains unspecified in frontend/next.config.ts (NEXT_PUBLIC_SITE_URL defaults to empty). GitHub Pages preview attempted at https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ but was inaccessible. Live score list/detail/PDF and Claude additions/removals/replacements: NOT RECONCILED.
- PR #10 open/merged status not verified by available read/search; no new PR created. This record is appended to existing coordination branch only.

## Original scoring and edition metadata (IMSLP page listings, NOT PDF verification)
Both K.458 and K.464: string quartet, violin 1, violin 2, viola, cello; four movements.

| Work | Edition / editor | Score IMSLP file | Vn1 | Vn2 | Va | Vc | Evidence and assessment |
|---|---|---:|---:|---:|---:|---:|---|
| K.458 | Gory (editor and publisher), 2010, CC BY 3.0 shown | 53458 | 53459 | 53460 | 53461 | 53462 | Matched publisher/editor listing, typeset, 38pp score; 14/13/13/11pp parts. Same-edition *metadata candidate*, PDF content uninspected. |
| K.464 | Gory (editor and publisher), 2010, CC BY 3.0 shown | 53463 | 53464 | 53465 | 53466 | 53467 | Matched publisher/editor listing, typeset, 43pp score; 16/16/14/14pp parts. Same-edition *metadata candidate*, PDF content uninspected. |
| K.458 | Breitkopf & Härtel, Mozarts Werke Serie XIV, 1882; series editors, individual attribution unspecified | 64140 | unknown | unknown | unknown | unknown | Historic printed score (16pp), plate W.A.M.458. Same-edition parts not identified. |
| K.464 | Breitkopf & Härtel, Mozarts Werke Serie XIV, 1882; series editors, individual attribution unspecified | 64141 | unknown | unknown | unknown | unknown | Historic printed score (18pp), plate W.A.M.464. Same-edition parts not identified. |
| K.458 | C.F. Peters, Andreas Moser / Hugo Becker, ca.1882, plate 6686 | unknown | 01870 | 01871 | 01872 | 01873 | Four parts listed; same-edition score not identified. Do not pair as same edition with Breitkopf. |
| K.464 | C.F. Peters, Andreas Moser / Hugo Becker, ca.1882, plate 6686 | unknown | 01874 | 01875 | 01876 | 01877 | Four parts listed; same-edition score not identified. |
| K.458 | Artaria first edition, ca.1785, plate 59 | unknown | 33157 | 33158 | 33159 | 33160 | Historical parts, PDF completeness uninspected. |
| K.464 | Artaria first edition, ca.1785, plate 59 | unknown | 33165 | 33166 | 33167 | 33168 | Historical parts, PDF completeness uninspected. |
| K.458 | Bärenreiter Neue Mozart-Ausgabe, Ludwig Finscher, 1962 | 482550 | unknown | unknown | unknown | unknown | Critical edition; independent rights review essential. |
| K.464 | Bärenreiter Neue Mozart-Ausgabe, Ludwig Finscher, 1962 | 482555 | unknown | unknown | unknown | unknown | **Not Gory**; critical edition; independent rights review essential. |

Additional historical André score IDs: K.458 #428115, K.464 #428116 (1824). Scan uploader is not necessarily publisher/editor. Source page labels alone cannot establish musical accuracy, scan completeness or legal republication. K.458 Rick Henry typeset score #438310 and parts #438311-438314 have CC BY-NC-SA 4.0 listing: commercial use NOT approved.

## Duplicate/next-step control
- New Work records: 0; existing Work candidates audited: 2; Gory score IDs reconfirmed: 2; Gory individual part IDs reconfirmed: 8; historical alternatives noted, not inserted as duplicate Work records.
- Queue cursor unchanged, because source metadata audit is not full inventory/site reconciliation. Do not assert K.458/K.464 are unpublished until production pages and PDF references can be inspected.
- Work/Edition/ScoreAsset identity and SHA256 comparison unresolved; K.465 exists in both catalogs and requires edition/hash verification before any additional edition is added.
- Next: update the existing K.458/K.464 queue entries via SHA-guarded merge when competing edits are known; reconcile actual deployed production URL, catalog changes and asset references first.
- Rights: UNKNOWN for Japanese republication for all listed editions, including CC BY. Quality: UNVERIFIED. Access to source PDF: NOT ATTEMPTED. Publication: NOT AUTHORIZED.
