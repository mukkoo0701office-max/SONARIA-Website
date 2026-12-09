# SONARIA score source/main/preview audit — 2026-12-06 14:23 JST

## Read-only snapshots and scope
- GitHub PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 ; state **open**, head before this note `c6fc3328a22a41cb8a8c83356d5f080e0bcf88db`; branch `coordination/gpt-claude-score-queue`.
- GitHub main catalog: `frontend/src/data/scores/catalog.json`, blob `9db59f8cd6fdcc6304b098468d02c4d1dc98de18`, 302 works; branch catalog blob `df20cbef1ccde3abdba50049318622dfdf6be761`, 156 works. **Do not replace either catalog.**
- Preview URL from `frontend/next.config.ts`: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ . Attempted direct access 2026-12-06 14:23 JST; inaccessible. Preview detail pages, live publication and live PDF links **not verified**. Production Sakura domain not independently verified.
- Queue `docs/score-acquisition/queue.json`: 196 entries; cursor remains Mozart/string_quartet K.590, note says next Mozart violin-sonata inventory. No queue mutation; avoid collisions with Claude.
- `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md` reviewed. Research only; no PDF acquisition, rights approval, status change or deployment.

## Important correction: Beethoven Große Fuge Op.133
IMSLP work URL: https://imslp.org/wiki/Gro%C3%9Fe_Fuge_%28Beethoven%2C_Ludwig_van%29
- Artaria, Vienna 1827, first-edition score **#51361**, plate M.A.876; four-part printing plate M.A.877. Named editor: not identified.
- **Metadata discrepancy**: IMSLP indexed result currently describes **#51362 as Violin 1, 10 pages**, while a different indexed version of the same IMSLP work page describes **#51362 as Complete Parts, 34 pages**. This is an unresolved, consequential contradiction, not proof of either inventory type. **Do not mark violin 1 complete or bundle complete** until the live file page and PDF are checked.
- IMSLP current indexed individual parts: violin II **#1007097** (9 pages), viola **#1007098** (9 pages), cello **#1007099** (9 pages); listed as Artaria first edition. The violin I attribution of #51362 is **disputed**. Do not assume all four separate files are mutually complete.
- Existing queue record `beethoven-op133-breitkopf-score-artaria-parts` has Breitkopf & Härtel 1863 score **#978499** and Artaria parts; this is a **mixed-edition set**, not an approved matching set. Artaria score #51361 is an alternative but full PDF comparison is outstanding.
- Main catalog: no exact Op.133 work match by catalog number in 302-work inventory; aliases, Op.130 finale, and PDF SHA-256 duplicate matching remain **unverified**. Queue already has Op.133; **0 new candidates**.
- Source listing also shows historical Artaria parts and other publishers; publisher provenance is bibliographic only. Neither original work identity, complete movements, scanning integrity, Japan reuse rights nor quality is approved.

## Mozart Violin Sonata in C, K.296 — transition audit
IMSLP: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.296_%28Mozart%2C_Wolfgang_Amadeus%29
Original scoring violin and piano, three movements.
- Breitkopf & Härtel, Leipzig 1879, `Mozarts Werke` Serie XVIII, complete keyboard+violin score **#63018** (18 pp) and separate violin **#63019** (6 pp). Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; **individual editor unassigned**. Listed as grayscale converted to monochrome. Standalone piano part not identified; keyboard is present in score.
- Pleyel, Paris c.1815, plate 202, score **#835028** (18 pp), violin **#835029** (4 pp). Editor unlisted; original historical engraving vs modern edition not inspected.
- C.F. Peters, Leipzig c.1887, plate 6952, editor Friedrich Hermann, score **#90920** (11 pp), violin **#91023** (4 pp). Monochrome conversion reported. Edition is editorial rather than source autograph.
- G. Schirmer, New York 1906, plate 17358, editors Henry Schradieck and Alexander Rihm, combined score+part **#86876** (23 pp). Check independent part layout.
- Modern Bärenreiter 1964 Eduard Reeser **#467477/#467478** has jurisdiction/edition-rights questions; **exclude from preferred candidate until explicit legal review**.
- Main already includes `mozart-violin-sonata-k296` with score/part edition `imslp-63018`; queue already includes `mozart-violin-sonata-k296-breitkopf-1879`. Thus **0 new candidates**; this work is not confirmed missing from SONARIA. Main and PR catalogs differ, so branch absence is not evidence of main absence.
- No PDF inspected, no SHA matching, no rights decision. Candidate record remains research_needed; avoid creating duplicate works/editions.

## Next
Advance to the next Mozart violin sonata in catalogue order only after checking queue entries and main catalog; do not change cursor without a coherent queue update. Recheck #51362 metadata against the actual IMSLP file page before declaring a complete Op.133 Artaria set. Preserve Claude's catalog and queue edits.
