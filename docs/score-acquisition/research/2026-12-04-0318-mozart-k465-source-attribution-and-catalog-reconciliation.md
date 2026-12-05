# SONARIA score acquisition — Mozart K.465 source attribution and catalog reconciliation
Date: 2026-12-04 03:18 JST. Research-only; no PDF downloaded, no rights or quality approval, no publication.

## References and branch boundaries
- GitHub main: CLAUDE.md, docs/workflow.md, frontend/next.config.ts, frontend/src/data/scores/catalog.json (203 works at fetch).
- Working branch coordination/gpt-claude-score-queue: docs/score-acquisition/README.md, docs/score-acquisition/queue.json (196 items), frontend/src/data/scores/catalog.json (156 works at fetch).
- Existing PR #10 confirmed OPEN via GitHub issue metadata; re-use this branch.
- Queue cursor: Mozart / string_quartet / "K.428/421b metadata audited; next K.458". **Do not advance**: K.458 onward remain incompletely reconciled.
- Public GitHub Pages preview derived from next.config.ts: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — fetch unsuccessful at this run; production Sakura URL not established. Public site status and live PDF links NOT verified. Main and PR catalogs are not evidence of public availability.

## K.465: source metadata verified against IMSLP (2026-12-04)
Work: Mozart, String Quartet No.19 in C major, K.465, four movements, original forces violin I, violin II, viola, cello.
Source: https://imslp.org/wiki/String_Quartet_No.19_in_C_major%2C_K.465_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition/source | Publisher/editor | Full score IMSLP ID | Violin I / II / viola / cello IDs | Caveat |
|---|---|---|---|---|
| First edition (ca.1785) | Artaria & Co., plate 59 | not identified | 33169 / 33170 / 33171 / 33172 | Parts are not the same edition as Breitkopf score |
| Peters (ca.1882) | C.F. Peters, plate 6686; Andreas Moser, Hugo Becker | not identified | 01878 / 01879 / 01880 / 01881 | Do NOT misattribute 251346–251349 to Peters |
| Bärenreiter (1962) | Bärenreiter, plate BA 4750; Ludwig Finscher | 482556 (NMA score, BA 4530) | 251346 / 251347 / 251348 / 251349 | Critical-edition and territorial rights require review; score and parts plate differ |
| Gory (2010) | Gory, editor/typesetter | 53468 | 53469 / 53470 / 53471 / 53472 | IMSLP lists CC BY 3.0; verify attribution, full content, and local rights |
| Breitkopf & Härtel (1882) | Mozarts Werke Serie XIV; series editors incl. Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee | 64142 | not identified for same edition | 600dpi monochrome conversion noted by IMSLP; PDF not inspected |
| Johann André (1824) | Johann André, plate 4786 | 428117 | not identified | Separate historical edition |
| Autograph | Holograph (1785) | 838487 | not applicable | Manuscript, not a practical typeset edition |

**Critical correction**: IMSLP lists #251346–#251349 directly under Ludwig Finscher / Bärenreiter-Verlag (1962), not C.F. Peters. The Peters four-part set is #01878–#01881. Previous research notes conflict on this point; use the live IMSLP source and do not infer equivalence of scans.

## Queue and catalog reconciliation
- Existing queue record: `mozart-string-quartet-no19-k465-breitkopf-1882`, `status=research_needed`, `score_inventory.imslp_file_id=64142`, `part_inventory` = Artaria 33169–33172. These **are different editions**; do not treat as a complete matching-edition set.
- K.458 and K.464 already have queue records; do not add duplicates. K.465 is present in main and working PR catalog under `mozart-string-quartet-dissonance`; PDF path/hash differences require separate comparison and cannot prove a live change.
- Neither the main catalog count nor PR catalog count proves deployment. Publication URL, PDF content/hashes, exact edition matching, page completeness and image quality remain unverified.
- Candidate additions: 0; existing works audited: 1; source edition families compared: 6 plus autograph; score IDs identified: 5 (including autograph); complete four-part sets listed: 4 (Artaria, Peters, Bärenreiter, Gory), **none PDF-verified**.
- Keep `rights_status` unchanged, no `complete_verified`, no `published`.

## Next action
After checking the latest blob SHA and Claude edits, reconcile K.465 `score_part_edition_match` as different_edition with source evidence; avoid destructive queue rewrite. Recheck K.458 and K.464, then proceed to next unregistered quartet only after main, PR and public-site comparisons can support a non-duplicate finding.
