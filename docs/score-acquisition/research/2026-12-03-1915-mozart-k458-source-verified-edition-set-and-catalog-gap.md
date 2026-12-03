# Mozart K.458 — source-verified edition/set reconciliation (2026-12-03 19:15 JST)

## Scope and sources
- Read `CLAUDE.md`, `docs/workflow.md` on main; `docs/score-acquisition/README.md` and `queue.json` on the existing PR branch.
- IMSLP source opened 2026-12-03 JST: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- Main `frontend/src/data/scores/catalog.json`: 203 works, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`; PR branch: 156 works, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`. Counts are metadata, not proof of live publication. Work/edition/hash exhaustive matching not performed.
- PR queue: 196 records, blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`; existing K.458 record `mozart-string-quartet-no17-k458-breitkopf-1882`. Cursor still K.428 audited → next K.458. No new duplicate work record is justified.
- `frontend/next.config.ts` defines a GitHub Pages preview base path `/SONARIA-Website` and `NEXT_PUBLIC_SITE_URL` from environment; production domain cannot be established from this file. Live score listing/detail and PDF HTTP verification: **not completed**. Do not infer published/unpublished status.

## K.458 original quartet (2 violins, viola, cello; four movements): edition matrix
All IMSLP IDs and publisher/editor metadata below were checked against the **live IMSLP work page**, not PDF contents.

| Edition / source | Full score | Violin I | Violin II | Viola | Cello | Editorial / provenance |
|---|---|---|---|---|---|---|
| Artaria & Co. first edition, Vienna c.1785, plate 59 | not identified | #33157 | #33158 | #33159 | #33160 | First edition; parts-only set; original scan not checked |
| C.F. Peters, Leipzig c.1882, plate 6686 | not identified | #01870 | #01871 | #01872 | #01873 | Andreas Moser and Hugo Becker; complete set as IMSLP listings, content uninspected |
| Gory, 2010 | #53458 | #53459 | #53460 | #53461 | #53462 | Editor Gory, CC BY 3.0 indicated by IMSLP; same-edition score + parts metadata, actual completeness unverified |
| Rick Henry, 2016 | #438310 | #438311 | #438312 | #438313 | #438314 | Typeset from Artaria first edition; CC BY-NC-SA 4.0; **noncommercial condition**, hold for commercial redistribution review |
| Breitkopf & Härtel, 1882, plate W.A.M. 458 | #64140 | unknown | unknown | unknown | unknown | Mozarts Werke Serie XIV; series editors Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee (specific attribution uncertain); 600dpi monochrome conversion from 300dpi grayscale |
| Johann/Jean André, Offenbach c.1824, plate 4783 | #428115 | unknown | unknown | unknown | unknown | historical complete score; edition-matched parts not identified |
| A. Payne's Musikverlag, Leipzig, plate 34 | #178854 | unknown | unknown | unknown | unknown | historical score; editor unknown |
| Bärenreiter NMA, Kassel 1962, BA 4530 | #482550 | unknown | unknown | unknown | unknown | Ludwig Finscher; scholarly urtext; edition-specific legal status needs review |
| Mozart holograph, 1784 | #805769 | not applicable | not applicable | not applicable | not applicable | manuscript, not a printable matched part set |
| Bärenreiter fragment | #482551 fragment only | not applicable | not applicable | not applicable | not applicable | one page; **not a complete score** |

## Assessment
- Strongest **metadata-level matched sets**: Gory and Rick Henry. Rick Henry's noncommercial licence makes it a poor default for a commercial service. Gory's licence is indicated, **not** a completed Japan reuse-rights review.
- Historical first edition and Peters provide four separately identified parts, but no confirmed same-edition full score. Never pair them with Breitkopf or Bärenreiter as a same-edition set.
- Main and PR catalog have a significant 203 vs 156 work divergence. The main catalog's K.458 work/edition and file hash equivalence, actual deployed catalog, and any Claude changes are **not fully reconciled**; do not change published state or advance cursor.
- Verify original PDF content, full movements, page order, legibility, scan color, individual part identity, edition equality, copyright and Japanese republication permissions, work/edition/asset hashes, and live-site links before marking anything complete.
- No PDF downloads, rights approvals, public publishing, deletion, or direct push to main. Research note only; queue unchanged to avoid concurrent edits.
