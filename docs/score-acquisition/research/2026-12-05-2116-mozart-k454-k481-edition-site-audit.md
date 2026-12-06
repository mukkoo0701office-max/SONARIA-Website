# SONARIA candidate-only audit — Mozart K.454 and K.481
Checked: 2026-12-05 21:16–21:20 JST. No PDFs fetched, no rights/quality approval, no publication.

## Repository snapshots and site distinction
- main HEAD at check: `f3d67232a4a6f61cf62e3454ce5f7d392dc0d225` (merged PR #112, Haydn/Mozart string quartets). This differs from previous audit's `3ceda6bb`.
- existing PR #10: open, branch `coordination/gpt-claude-score-queue`, head before this audit `a94b92a7e15cad2ee391599b5887b9b03f84ec53`.
- PR queue: 196 entries; both K.454 and K.481 already registered as Breitkopf 1879 candidates. **No duplicate work records created**.
- cursor still points to Mozart string quartet K.590, despite subsequent violin sonata research. Do not change cursor without reconciling the stage/previous reports.
- main `frontend/src/data/scores/catalog.json` and `frontend/src/data/works.ts` fetched at check. Literal `K.454` and `K.481` not found; this does **not** exclude aliases, edition matches, or external PDF references. Complete work/edition/hash comparison pending.
- main `frontend/next.config.ts` documents GitHub Pages preview base path `/SONARIA-Website` and Sakura production without basePath. Production URL not identified from this config. Preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` inaccessible at check; live listings/detail pages, PDF references, and differences from main **not verified**.
- Latest main has merged score-related PR #112; do not infer which works were published from the PR title. Needs precise catalog delta review.

## Source pages (IMSLP metadata only)
- K.454: https://imslp.org/wiki/Violin_Sonata_K.454_(Mozart,_Wolfgang_Amadeus) ; B-flat major, violin and piano, three movements.
  - Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke XVIII, Bd.2 No.40: complete piano/violin score **#63113** (22 pp), separate violin part **#63114** (8 pp). Series editors Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee; exact individual editor unspecified. Original grayscale converted to monochrome according to IMSLP metadata. Historically reputable edition, PDF legibility and completeness not tested.
  - C.F. Peters, Leipzig, ca.1887, Friedrich Hermann: score **#90993** (18 pp), violin **#91030** (7 pp); metadata notes color scan converted to monochrome. Need confirm actual monochrome and page content.
  - G. Schirmer 1906 or Peters 1912 alternatives require separate set/rights checks; Peters 1912 score #00993 edited by Schnabel/Flesch, independent violin part not established.
  - Bärenreiter Neue Mozart-Ausgabe 1965, Eduard Reeser: score **#468323**, violin **#468324**, region-specific rights restrictions shown on IMSLP; **not approved**.
- K.481: https://imslp.org/wiki/Violin_Sonata_in_E-flat_major,_K.481_(Mozart,_Wolfgang_Amadeus) ; E-flat major, violin and piano, three movements.
  - Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke XVIII Bd.2 No.41: complete score **#63115** (20 pp), separate violin part **#63116** (6 pp). Series editors as above, individual editor unknown; monochrome scan per IMSLP. Historical edition, contents unverified.
  - C.F. Peters, Leipzig, ca.1887, Friedrich Hermann: score **#90994** (16 pp), violin **#91031** (5 pp); metadata color scan converted to monochrome.
  - G. Schirmer, New York, 1906, Henry Schradieck / Alexander Rihm: score and violin part together **#86889** (29 pp), actual part scope not inspected.
  - C.F. Peters 1912, Artur Schnabel / Carl Flesch: score **#00994**; separate violin part not identified.
  - Bärenreiter NMA 1965, Eduard Reeser: score **#468326**, violin **#468327**, territory-specific rights unverified; **not approved**.

## Inventory / verification
- For both existing Breitkopf candidates, metadata identifies one score and one independent violin part; piano is represented in the complete score. Matching edition is plausible by the shared series but actual musical/page match **unverified**. `set_completeness=unverified`.
- All PDFs uninspected, page-level legibility unknown, no SHA-256 dedup, no legal clearance. IMSLP 'Public Domain' labels are not SONARIA reuse authorization.
- Alternative editions are research evidence, **not** additional approved queue entries. Recheck publisher/editor, work identity, movement coverage, monochrome quality, and rights before selecting.
- Queue not overwritten because other agents may edit it. Research record only, no cursor/status mutation.

Next: reconcile main catalog after #112 with queue by canonical work IDs/aliases and PDF hashes; verify live production URL; proceed to next unreviewed Mozart violin sonatas after ordering audit.
