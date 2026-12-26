# Mozart K.159 / K.160 source audit — 2026-12-01 01:22 JST

Status: research only; no PDF fetched, no rights approval, no publication.

## Repository context
- PR #10 open, head `coordination/gpt-claude-score-queue` at start `9a38da7cf92e19c37275a81d671abcabc87617fb`; base main `2305de2053711364e525adf88c70c3e8f7f50af3` (PR metadata at inspection).
- Read CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md.
- queue.json contents API returned empty text (blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`), but Git blob retrieval returned 1,067,404 characters. Cursor in blob: Mozart/string_quartet, last_work "K.428/421b metadata audited; next K.458". Full item-level deduplication not performed in this run; these are supplementary notes, **not new queue candidates**. Do not advance cursor until pending K.458 reconciliation.
- main frontend/next.config.ts has `NEXT_PUBLIC_SITE_URL` default empty and `NEXT_PUBLIC_INDEXABLE` default 0. GitHub Pages preview basePath `/SONARIA-Website` is mentioned but this is not a confirmed production URL. Live site not accessed/verified. Main catalog, PR catalog, live score detail pages, PDF references and Claude change attribution remain **unreconciled**. No claim of absent/published works.

## Primary source (IMSLP metadata, no PDFs downloaded)
- K.159: https://imslp.org/wiki/String_Quartet_No.6_K.159_(Mozart,_Wolfgang_Amadeus)
- K.160/159a: https://imslp.org/wiki/String_Quartet_No.7_K.160_(Mozart,_Wolfgang_Amadeus)
- Instrumentation for both: violin I, violin II, viola, cello.
- K.159: holograph manuscript complete score #972091 (1773, Staatsbibliothek zu Berlin); Breitkopf & Härtel 1881 complete score #64126 (Mozarts Werke Serie XIV, series editors Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee; exact responsible editor unspecified); Bärenreiter NMA 1966 complete score #481962 (Karl Heinz Füssl, Wolfgang Plath, Wolfgang Rehm); Gory 2010 score #53402 and parts Vn1 #53403, Vn2 #53404, Va #53405, Vc #53406, CC BY 3.0; C.F. Peters ca.1890 parts #01826, #01827, #01828, #01829 (Andreas Moser / Hugo Becker).
- K.160/159a: holograph complete score #972092 (1773, Berlin); Breitkopf & Härtel 1881 complete score #64127 (same series editorial collective; exact editor unspecified); Bärenreiter NMA 1966 complete score #481968 (Füssl, Plath, Rehm); Gory 2010 complete score #53407 and part IDs #53408–#53411 **require individual verification before recording as confirmed**.
- Reliability: original manuscript offers source evidence but handwriting legibility and part extraction are untested; Breitkopf historic print has established bibliographic metadata but may contain editorial intervention; NMA scholarly edition is a useful comparator, but its copyright is jurisdiction-dependent; Gory typesetting is clearly attributed but editorial accuracy unverified. Metadata-only same-edition pairing for K.159 Gory is plausible; `set_completeness=unverified`, `score_part_edition_match=unknown` until actual contents checked.
- Unverified: scan completeness, page order, movements, monochrome, notation standards, printed part edition matching, SHA-256 deduplication, Japanese and overseas redistribution rights, published SONARIA asset equivalence. No `rights_status` changed.

## Follow-up
1. Reconcile K.458 pending cursor with main and live production URL before advancing.
2. Compare K.159 and K.160 candidate edition IDs against complete parsed queue records and site Work/Edition/ScoreAsset records; do not create duplicate works or editions.
3. Verify K.160 Gory individual part identifiers, and both works' actual score/part content, via Claude's permitted review process.
