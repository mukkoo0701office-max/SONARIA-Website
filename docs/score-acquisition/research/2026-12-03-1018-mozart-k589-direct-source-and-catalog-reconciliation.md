# Mozart K.589 — direct IMSLP metadata and catalog reconciliation
Checked: 2026-12-03 10:18–10:25 JST (research session). No PDF downloaded.

## Source
Canonical IMSLP work page: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major,_K.589_(Mozart,_Wolfgang_Amadeus)
Original scoring: two violins, viola, cello; four movements. Source page checked directly, metadata only.

## Edition and individual asset inventory
- Johann André, Offenbach, ca.1824, plate 4789: complete score #428121 (28 pages). Editor unspecified.
- Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M.589: complete score #64148 (16 pages). Series editors listed as Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff and Paul Waldersee; exact individual editor unspecified. IMSLP states converted from grayscale to 600dpi monochrome. Additional complete score #01802, edition attribution needs independent inspection.
- Bärenreiter, 1961, Neue Mozart-Ausgabe, Ludwig Finscher: score #484902 (28 pages), separate fragment #484903 (one page; not a complete score). Modern scholarly edition; Japanese republication rights NOT verified.
- C.F. Peters, Leipzig, ca.1882, plate 6686, Andreas Moser / Hugo Becker: violin I #01890, violin II #01891, viola #01892, cello #01893. Separate parts listed; each 6 pages. These parts are NOT the same edition as Breitkopf score #64148.
- Gory, 2010, editor Gory, CC BY 3.0 as listed on IMSLP: score #53483; violin I #53484; violin II #53485; viola #53486; cello #53487. All five files listed on source page. License conditions, attribution requirements, file contents and Japanese reuse rights NOT approved or verified.

## Duplicate and catalog check
- Existing queue item: mozart-string-quartet-no22-k589-breitkopf-1882. Do NOT add a duplicate work/edition. Existing queue metadata already identifies Breitkopf #64148 and Peters parts #01890–#01893. New Gory metadata is research only, not an approved new queue item.
- main frontend/src/data/scores/catalog.json: 203 works at read time; no exact Mozart K.589 work ID/catalog match observed.
- coordination/gpt-claude-score-queue frontend/src/data/scores/catalog.json: 156 works at read time; no exact Mozart K.589 match observed. Different branches must not be treated as current live publication state.
- Official production URL not established from reviewed configuration; GitHub Pages preview not verified in this run. Published site, detail page, and PDF links therefore NOT reconciled. Do not infer unpublished status.
- queue cursor stays Mozart / string_quartet / after K.428, next K.458; 196 queue items. No cursor advancement.

## Outstanding checks and safety
- Verify page-by-page completeness, score/part movement alignment, exact edition matches, print legibility, black-and-white standard notation, duplicate PDF hashes, and all rights (especially Japan) before Claude work.
- The Peters parts vs Breitkopf score are explicitly different editions; never mark same_edition or complete_verified.
- Check main changes/Claude additions and published site before any queue status change.
- Research-only addition; no PDF acquisition, no rights-status change, no publication, no main push.
