# Mozart K.458 — first-edition parts and monochrome score audit (2026-12-03 02:19 JST)

Research-only. No PDFs downloaded, no copyright or quality approval, no publication.

## Repository and deployment reconciliation
- PR #10 OPEN, branch `coordination/gpt-claude-score-queue`, head observed `9e38b4650d59276d106183e02cf7ca44626266b0` before write.
- `queue.json` blob `3d321923ef5dc499fa70bdc2290999cb30dab8ce`; 196 existing entries according to previous audit; cursor Mozart / string_quartet / next K.458. Do not duplicate K.458 or advance cursor based on metadata only.
- main `frontend/src/data/scores/catalog.json` blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b` (prior catalog count 203); branch catalog count previously 156. These are separate snapshots; no full edition-level/PDF-asset diff in this run.
- main `frontend/next.config.ts` blob `764e9b2f6ab67645a38e9028e5c5cd4bd06468cc`: production `NEXT_PUBLIC_SITE_URL` fallback empty; canonical live URL not established. Preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` inaccessible to web check on 2026-12-03. Therefore public listing, detail pages, linked PDFs, and Claude's publication/deletion/replacement changes **not verified**; do not infer unpublished status.
- main `CLAUDE.md` and `docs/workflow.md`, branch `docs/score-acquisition/README.md` read. Their rights/publication policy differs: this research follows stricter no-download/no-rights-change/no-publication instruction.

## K.458 (Mozart String Quartet No.17 in B-flat major)
Source (live IMSLP metadata inspected 2026-12-03): https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Original instrumentation: violin I, violin II, viola, cello; 4 movements.

| Edition | Publisher/editor | Score | Violin I | Violin II | Viola | Cello | Assessment |
|---|---|---|---|---|---|---|---|
| First edition | Artaria & Co., Vienna ca.1785, plate 59; first edition | not identified | #33157 | #33158 | #33159 | #33160 | Early source, 4 original parts listed; no same-edition full score identified |
| Peters | C.F. Peters, Leipzig ca.1882, plate 6686; Andreas Moser / Hugo Becker | not identified | #01870 | #01871 | #01872 | #01873 | Historic edited performance parts; no matching score identified |
| Breitkopf & Härtel | Leipzig 1882, Mozarts Werke XIV, series editors (specific editor unknown) | #64140 | unknown | unknown | unknown | unknown | Historic collected score; IMSLP explicitly states scan converted to 600dpi monochrome |
| Gory | Gory, 2010, CC BY 3.0 displayed | #53458 | #53459 | #53460 | #53461 | #53462 | Metadata groups complete score and four parts under same editor; actual PDF completeness and engraving quality unverified |
| Rick Henry | Rick Henry, 2016, based on Artaria first edition; CC BY-NC-SA 4.0 displayed | #438310 | #438311 | #438312 | #438313 | #438314 | Complete metadata set; noncommercial condition requires review before any SONARIA commercial use |
| Bärenreiter | Neue Mozart-Ausgabe, 1962, Ludwig Finscher | #482550 | unknown | unknown | unknown | unknown | Scholarly edition; territorial/editorial rights unresolved; #482551 is **fragment**, not a full score |
| Johann André | Offenbach ca.1824, plate 4783; editor unknown | #428115 | unknown | unknown | unknown | unknown | Historical score, not verified to match Artaria/Peters parts |
| A. Payne's Musikverlag | Leipzig, plate 34, date/editor unknown | #178854 | unknown | unknown | unknown | unknown | Historical score, quality and matching parts unverified |

All IMSLP numbers refer to entries on the work page, not retrieved PDF files. A listing of all four parts is **not** proof of complete movements, monochrome readability, consistent editions, or rights clearance. `set_completeness=unverified`, `score_part_edition_match=unknown` until Claude independently examines PDF contents. Rights remain unknown/unapproved. Do not mix historical Breitkopf score with Peters/Artaria parts as a confirmed same-edition set.

## Next actions
1. Reconcile existing K.458 edition and part identifiers in queue and main's actual Work/Edition/ScoreAsset records without overwriting Claude's changes.
2. Compare K.458 Gory and Rick Henry same-edition sets against existing asset references and hashes when accessible; examine commercial-use restrictions separately.
3. Check official production deployment URL and live detail/PDF links; until reachable, report site comparison incomplete.
4. Advance to K.464 only after K.458 cursor/duplicate audit is integrated. No approvals or publication.
